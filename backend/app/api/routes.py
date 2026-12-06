"""FastAPI REST endpoints for mixer analytics, pinning, attribution, and tracer graph."""

from __future__ import annotations

import time
from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request

from app.api.schemas import (
    ArkmImportRequest,
    BackfillRequest,
    LabelCreateRequest,
    LabelFlagUpdateRequest,
    MixerSlug,
    PreMixTraceRequest,
    PublicAmlEnrichRequest,
    SyncTriggerRequest,
)
from app.detectors.analyzer import rank_withdrawals_for_pin

router = APIRouter(prefix="/api")

SATOSHIS_PER_BTC = 100_000_000


def _sats_to_btc(sats: int) -> float:
    return round(sats / SATOSHIS_PER_BTC, 8)


@router.get("/health")
async def get_health(request: Request) -> dict[str, Any]:
    """Return service status, data source adapter, sync progress, and label counts."""
    repo = request.app.state.repo
    sync_service = request.app.state.sync_service
    settings = request.app.state.settings

    lowest, highest, indexed_block_count = await repo.get_indexed_block_bounds()
    tip = await repo.get_meta("tip_height")
    last_sync = await repo.get_meta("last_block_sync_ts")
    last_attr_sync = await repo.get_meta("last_attribution_sync_ts")
    btc_usd = float(await repo.get_meta("btc_usd_price") or 0.0)
    label_count = await repo.count_labels()

    return {
        "status": "ok",
        "data_source": settings.data_source,
        "lowest_indexed_block": lowest,
        "highest_indexed_block": highest,
        "indexed_block_count": indexed_block_count,
        "tip_height": int(tip) if tip else None,
        "last_block_sync_ts": int(last_sync) if last_sync else None,
        "last_attribution_sync_ts": int(last_attr_sync) if last_attr_sync else None,
        "is_syncing": sync_service.is_syncing,
        "last_sync_error": sync_service.last_error,
        "btc_usd_price": btc_usd,
        "label_count": label_count,
    }


@router.get("/mixers/{mixer}/overview")
async def get_mixer_overview(mixer: MixerSlug, request: Request) -> dict[str, Any]:
    """Return Arkham-style KPI summary metrics for the selected mixer."""
    repo = request.app.state.repo
    overview = await repo.get_overview(mixer)
    btc_usd = float(await repo.get_meta("btc_usd_price") or 0.0)
    unspent_btc = _sats_to_btc(overview["unspent_mixed_sats"])
    overview.update(
        {
            "btc_usd_price": btc_usd,
            "unspent_mixed_btc": unspent_btc,
            "unspent_mixed_usd": round(unspent_btc * btc_usd, 2) if btc_usd else 0.0,
            "total_in_btc": _sats_to_btc(overview["total_in_sats"]),
            "total_out_btc": _sats_to_btc(overview["total_out_sats"]),
            "in_24h_btc": _sats_to_btc(overview["in_24h_sats"]),
            "out_24h_btc": _sats_to_btc(overview["out_24h_sats"]),
            "in_30d_btc": _sats_to_btc(overview["in_30d_sats"]),
            "out_30d_btc": _sats_to_btc(overview["out_30d_sats"]),
        }
    )
    return overview


@router.get("/mixers/{mixer}/charts")
async def get_mixer_charts(
    mixer: MixerSlug,
    request: Request,
    bucket: str = Query(default="hour", pattern="^(hour|day)$"),
    start_ts: int | None = Query(default=None),
    end_ts: int | None = Query(default=None),
) -> dict[str, Any]:
    """Return time-series buckets for volume in/out, rounds, and mixed coins."""
    repo = request.app.state.repo
    series = await repo.get_chart_series(mixer, bucket=bucket, start_ts=start_ts, end_ts=end_ts)
    for pt in series:
        pt["volume_in_btc"] = _sats_to_btc(pt["volume_in_sats"])
        pt["volume_out_btc"] = _sats_to_btc(pt["volume_out_sats"])
        pt["cumulative_mixed_btc"] = _sats_to_btc(pt["cumulative_mixed_sats"])
    return {"mixer_type": mixer, "bucket": bucket, "series": series}


@router.get("/mixers/{mixer}/rounds")
async def list_mixer_rounds(
    mixer: MixerSlug,
    request: Request,
    start_ts: int | None = Query(default=None),
    end_ts: int | None = Query(default=None),
    search: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> dict[str, Any]:
    """List detected CoinJoin rounds with optional time-range and tx/address search."""
    repo = request.app.state.repo
    items = await repo.list_rounds(
        mixer,
        start_ts=start_ts,
        end_ts=end_ts,
        search=search,
        limit=limit,
        offset=offset,
    )
    for row in items:
        row["total_in_btc"] = _sats_to_btc(row["total_in_sats"])
        row["total_out_btc"] = _sats_to_btc(row["total_out_sats"])
        row["fee_btc"] = _sats_to_btc(row["fee_sats"])
        row["pool_size_btc"] = _sats_to_btc(row["pool_size_sats"]) if row["pool_size_sats"] else None
    return {"mixer_type": mixer, "items": items}


@router.get("/mixers/{mixer}/deposits")
async def list_mixer_deposits(
    mixer: MixerSlug,
    request: Request,
    start_ts: int | None = Query(default=None),
    end_ts: int | None = Query(default=None),
    entity: str | None = Query(default=None),
    flagged_only: bool = Query(default=False),
    search: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=300),
    offset: int = Query(default=0, ge=0),
) -> dict[str, Any]:
    """List inputs (deposits) entering CoinJoin rounds with attribution tags."""
    repo = request.app.state.repo
    items = await repo.list_deposits(
        mixer,
        start_ts=start_ts,
        end_ts=end_ts,
        entity=entity,
        flagged_only=flagged_only,
        search=search,
        limit=limit,
        offset=offset,
    )
    for row in items:
        row["value_btc"] = _sats_to_btc(row["value_sats"])
        row["is_remix"] = bool(row["is_remix"])
        row["is_flagged"] = bool(row["is_flagged"])
    return {"mixer_type": mixer, "items": items}


@router.get("/mixers/{mixer}/withdrawals")
async def list_mixer_withdrawals(
    mixer: MixerSlug,
    request: Request,
    start_ts: int | None = Query(default=None),
    end_ts: int | None = Query(default=None),
    search: str | None = Query(default=None),
    pin_txid: str | None = Query(default=None),
    pin_vin: int | None = Query(default=None, ge=0),
    limit: int = Query(default=150, ge=1, le=300),
    offset: int = Query(default=0, ge=0),
) -> dict[str, Any]:
    """List outputs (withdrawals), optionally ranked by Δ AMOUNT & Δ TIME for a pinned deposit."""
    repo = request.app.state.repo
    pinned: dict[str, Any] | None = None

    if pin_txid is not None and pin_vin is not None:
        pinned = await repo.get_deposit(pin_txid, pin_vin)
        if pinned is None:
            raise HTTPException(status_code=404, detail="Pinned deposit not found")
        pinned["value_btc"] = _sats_to_btc(pinned["value_sats"])
        pinned["is_flagged"] = bool(pinned["is_flagged"])

        # Pull candidate outputs within +-24h (or exact round) for ranking
        window_start = start_ts if start_ts is not None else int(pinned["timestamp"]) - 86400
        window_end = end_ts if end_ts is not None else int(pinned["timestamp"]) + 86400
        candidates = await repo.list_withdrawals(
            mixer,
            start_ts=window_start,
            end_ts=window_end,
            search=search,
            limit=300,
            offset=0,
        )
        # Ensure outputs from the exact pinned round are always included
        if not any(c["round_txid"] == pin_txid for c in candidates):
            same_round_rows = await repo.list_withdrawals(mixer, round_txid=pin_txid, limit=300)
            candidates = same_round_rows + candidates

        ranked = rank_withdrawals_for_pin(
            pinned_value_sats=int(pinned["value_sats"]),
            pinned_timestamp=int(pinned["timestamp"]),
            pinned_round_txid=pin_txid,
            candidates=candidates,
        )
        items = ranked[offset : offset + limit]
    else:
        items = await repo.list_withdrawals(
            mixer,
            start_ts=start_ts,
            end_ts=end_ts,
            search=search,
            limit=limit,
            offset=offset,
        )

    for row in items:
        row["value_btc"] = _sats_to_btc(row["value_sats"])
        row["is_unique_amount"] = bool(row["is_unique_amount"])
        row["is_spent"] = bool(row["is_spent"])
        if "delta_amount_sats" in row:
            row["delta_amount_btc"] = _sats_to_btc(row["delta_amount_sats"])

    return {"mixer_type": mixer, "pinned": pinned, "items": items}


@router.get("/mixers/{mixer}/flagged")
async def get_flagged_entries(mixer: MixerSlug, request: Request) -> dict[str, Any]:
    """Return ranked flagged entities that entered mixer rounds."""
    repo = request.app.state.repo
    items = await repo.get_flagged_entries(mixer)
    for row in items:
        row["total_btc"] = _sats_to_btc(row["total_sats"])
    return {"mixer_type": mixer, "items": items}


@router.get("/mixers/{mixer}/exits")
async def get_mixer_exits(mixer: MixerSlug, request: Request) -> dict[str, Any]:
    """Return destination breakdown (Fresh/Unlabeled vs Exchanges vs Swaps)."""
    repo = request.app.state.repo
    data = await repo.get_exit_breakdown(mixer)
    data["spent_total_btc"] = _sats_to_btc(data["spent_total_sats"])
    for b in data["buckets"]:
        b["total_btc"] = _sats_to_btc(b["total_sats"])
    for d in data["top_destinations"]:
        d["total_btc"] = _sats_to_btc(d["total_sats"])
    return data


@router.get("/mixers/{mixer}/consolidations")
async def list_mixer_consolidations(
    mixer: MixerSlug,
    request: Request,
    limit: int = Query(default=100, ge=1, le=300),
) -> dict[str, Any]:
    """List post-mix consolidation spends linking >=2 outputs of CoinJoin rounds."""
    repo = request.app.state.repo
    items = await repo.list_postmix_consolidations(mixer, limit=limit)
    for item in items:
        item["total_btc"] = _sats_to_btc(item["total_sats"])
    return {"items": items}


@router.get("/tracer/{txid}")
async def get_tracer_graph(
    txid: str,
    request: Request,
    pin_vin: int | None = Query(default=None, ge=0),
) -> dict[str, Any]:
    """Build node-edge flow graph around a CoinJoin round for the Tracer Visualizer."""
    repo = request.app.state.repo
    data = await repo.get_round_tracer_data(txid)
    if data is None:
        raise HTTPException(status_code=404, detail="Mixing round not found")

    rnd = data["round"]
    inputs = data["inputs"]
    outputs = data["outputs"]

    pinned_input = None
    if pin_vin is not None:
        pinned_input = next((i for i in inputs if i["vin"] == pin_vin), None)

    if pinned_input is not None:
        outputs = rank_withdrawals_for_pin(
            pinned_value_sats=int(pinned_input["value_sats"]),
            pinned_timestamp=int(pinned_input["timestamp"]),
            pinned_round_txid=txid,
            candidates=outputs,
        )

    # Cap graph fan-out so massive WabiSabi rounds remain crisp and readable
    shown_inputs = inputs[:16]
    if pinned_input and pinned_input not in shown_inputs:
        shown_inputs = [pinned_input] + shown_inputs[:15]
    shown_outputs = outputs[:20]

    nodes: list[dict[str, Any]] = [
        {
            "id": f"round:{txid}",
            "kind": "round",
            "label": f"{str(rnd['mixer_type']).upper()} Round",
            "txid": txid,
            "mixer_type": rnd["mixer_type"],
            "value_btc": _sats_to_btc(rnd["total_out_sats"]),
            "median_anon_set": rnd["median_anon_set"],
        }
    ]
    edges: list[dict[str, Any]] = []

    for inp in shown_inputs:
        node_id = f"in:{inp['vin']}"
        is_pinned = pinned_input is not None and inp["vin"] == pinned_input["vin"]
        nodes.append(
            {
                "id": node_id,
                "kind": "input",
                "label": inp.get("entity_name") or (inp.get("address") or "Unknown")[:14] + "...",
                "address": inp.get("address"),
                "entity_name": inp.get("entity_name"),
                "is_flagged": bool(inp.get("is_flagged")),
                "is_pinned": is_pinned,
                "value_btc": _sats_to_btc(inp["value_sats"]),
            }
        )
        edges.append(
            {
                "id": f"e_in_{inp['vin']}",
                "source": node_id,
                "target": f"round:{txid}",
                "value_btc": _sats_to_btc(inp["value_sats"]),
                "highlight": is_pinned,
            }
        )

    for out in shown_outputs:
        node_id = f"out:{out['vout']}"
        is_close = bool(out.get("is_close_amount"))
        nodes.append(
            {
                "id": node_id,
                "kind": "output",
                "label": (out.get("address") or "Unknown")[:14] + "...",
                "address": out.get("address"),
                "value_btc": _sats_to_btc(out["value_sats"]),
                "anon_set": out["anon_set"],
                "is_unique_amount": bool(out["is_unique_amount"]),
                "is_close_amount": is_close,
                "delta_amount_pct": out.get("delta_amount_pct"),
            }
        )
        edges.append(
            {
                "id": f"e_out_{out['vout']}",
                "source": f"round:{txid}",
                "target": node_id,
                "value_btc": _sats_to_btc(out["value_sats"]),
                "highlight": is_close or bool(out["is_unique_amount"]),
            }
        )
        if out.get("is_spent") and out.get("exit_address"):
            exit_id = f"exit:{out['vout']}"
            nodes.append(
                {
                    "id": exit_id,
                    "kind": "exit",
                    "label": out.get("exit_entity") or out["exit_address"][:14] + "...",
                    "address": out["exit_address"],
                    "entity_name": out.get("exit_entity"),
                    "category": out.get("exit_category") or "fresh_unlabeled",
                    "value_btc": _sats_to_btc(out["value_sats"]),
                }
            )
            edges.append(
                {
                    "id": f"e_exit_{out['vout']}",
                    "source": node_id,
                    "target": exit_id,
                    "value_btc": _sats_to_btc(out["value_sats"]),
                    "highlight": bool(out.get("exit_entity")),
                }
            )

    return {
        "round": {
            **rnd,
            "total_in_btc": _sats_to_btc(rnd["total_in_sats"]),
            "total_out_btc": _sats_to_btc(rnd["total_out_sats"]),
        },
        "nodes": nodes,
        "edges": edges,
        "truncated": len(inputs) > len(shown_inputs) or len(outputs) > len(shown_outputs),
    }


@router.get("/labels")
async def list_labels(
    request: Request,
    search: str | None = Query(default=None),
    flagged_only: bool = Query(default=False),
    category: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
) -> dict[str, Any]:
    """List or search address/entity labels."""
    repo = request.app.state.repo
    items = await repo.list_labels(
        search=search,
        flagged_only=flagged_only,
        category=category,
        limit=limit,
        offset=offset,
    )
    for row in items:
        row["is_flagged"] = bool(row["is_flagged"])
    return {"items": items, "total": await repo.count_labels()}


@router.post("/labels", status_code=201)
async def create_label(payload: LabelCreateRequest, request: Request) -> dict[str, Any]:
    """Create or update a custom flagged entity / address label."""
    repo = request.app.state.repo
    await repo.upsert_labels(
        [
            {
                "address": payload.address,
                "entity_name": payload.entity_name,
                "category": payload.category,
                "source": "custom/manual",
                "confidence": "manual",
                "is_flagged": payload.is_flagged,
                "notes": payload.notes,
            }
        ]
    )
    return {"status": "saved", "address": payload.address}


@router.patch("/labels/{address}")
async def update_label_flag(
    address: str,
    payload: LabelFlagUpdateRequest,
    request: Request,
) -> dict[str, Any]:
    """Explicitly flag or unflag an existing address label."""
    repo = request.app.state.repo
    updated = await repo.set_label_flagged(address, payload.is_flagged)
    if not updated:
        raise HTTPException(status_code=404, detail="Address label not found")
    return {"status": "updated", "address": address, "is_flagged": payload.is_flagged}


@router.delete("/labels/{address}")
async def remove_label(address: str, request: Request) -> dict[str, Any]:
    """Delete an address label."""
    repo = request.app.state.repo
    deleted = await repo.delete_label(address)
    if not deleted:
        raise HTTPException(status_code=404, detail="Address label not found")
    return {"status": "deleted", "address": address}


@router.post("/sync/trigger")
async def trigger_sync(request: Request, payload: SyncTriggerRequest | None = None) -> dict[str, Any]:
    """Trigger an immediate block + attribution sync cycle."""
    req = payload or SyncTriggerRequest()
    sync_service = request.app.state.sync_service
    attribution = request.app.state.attribution_service

    attr_result = None
    if req.refresh_attribution:
        attr_result = await attribution.sync_public_datasets(force=True)

    sync_result = await sync_service.sync_once(max_blocks=req.max_blocks)
    return {"sync": sync_result, "attribution": attr_result}


@router.post("/sync/backfill")
async def trigger_backfill(
    request: Request,
    payload: BackfillRequest | None = None,
) -> dict[str, Any]:
    """Politely fetch and index historical blocks older than the lowest indexed height."""
    req = payload or BackfillRequest()
    sync_service = request.app.state.sync_service
    return await sync_service.backfill_once(blocks=req.blocks)


@router.post("/attribution/trace-premix")
async def trace_premix_provenance(
    request: Request,
    payload: PreMixTraceRequest | None = None,
) -> dict[str, Any]:
    """Trace 1-2 hops upstream of CoinJoin inputs to detect indirect flagged inflows."""
    req = payload or PreMixTraceRequest()
    sync_service = request.app.state.sync_service
    return await sync_service.premix_tracer.trace_recent_inputs(
        limit=req.limit,
        force=req.force,
    )


@router.get("/discovery/candidates")
async def list_discovery_candidates(
    request: Request,
    kind: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=300),
) -> dict[str, Any]:
    """List transactions flagged as emerging/new CoinJoin mixer candidates."""
    repo = request.app.state.repo
    items = await repo.list_mixer_candidates(kind=kind, limit=limit)
    for row in items:
        row["total_out_btc"] = _sats_to_btc(row["total_out_sats"])
        row["top_denom_btc"] = _sats_to_btc(row["top_denom_sats"])
    return {"items": items}


@router.get("/discovery/coordinators")
async def list_discovered_coordinators(
    request: Request,
    min_rounds: int = Query(default=2, ge=1, le=100),
) -> dict[str, Any]:
    """List recurring fee-sink addresses indicating potential new mixer coordinators."""
    repo = request.app.state.repo
    items = await repo.get_discovered_coordinators(min_rounds=min_rounds)
    for row in items:
        row["total_volume_btc"] = _sats_to_btc(row["total_volume_sats"])
    return {"items": items}


@router.get("/alerts")
async def list_live_alerts(
    request: Request,
    mixer: MixerSlug = "wabisabi",
    limit: int = Query(default=25, ge=1, le=100),
) -> dict[str, Any]:
    """Return prioritized real-time intelligence & operational alerts."""
    repo = request.app.state.repo
    sync_service = request.app.state.sync_service
    mixer_label = "Wasabi WabiSabi" if mixer == "wabisabi" else "Samourai Whirlpool"

    alerts: list[dict[str, Any]] = []

    flagged = await repo.get_flagged_entries(mixer)
    for row in flagged:
        cat = str(row["category"] or "flagged").lower()
        severity = "critical" if cat in ("sanction", "sanctions", "hack", "ransomware") else "high"
        btc_val = _sats_to_btc(int(row["total_sats"] or 0))
        alerts.append(
            {
                "id": f"flagged:{mixer}:{row['entity_name']}:{row['category']}",
                "kind": "flagged_inflow",
                "severity": severity,
                "title": f"{row['entity_name']} entered {mixer_label}",
                "detail": f"{btc_val:.5f} BTC across {row['rounds_count']} round(s) ({cat})",
                "timestamp": int(row["last_seen_ts"] or 0),
                "action_section": "flagged",
                "entity_name": str(row["entity_name"]),
            }
        )

    consolidations = await repo.list_postmix_consolidations(mixer, limit=15)
    for c in consolidations:
        btc_val = _sats_to_btc(int(c["total_sats"] or 0))
        dest = c.get("destination_entity") or (
            f"{str(c['destination_address'])[:10]}..." if c.get("destination_address") else "Unknown"
        )
        alerts.append(
            {
                "id": f"consol:{c['spend_txid']}",
                "kind": "postmix_consolidation",
                "severity": "warning",
                "title": f"Post-mix consolidation ({c['consolidated_input_count']} UTXOs merged)",
                "detail": f"{btc_val:.5f} BTC merged -> {dest}",
                "timestamp": int(c["timestamp"] or 0),
                "action_section": "rounds",
                "entity_name": None,
            }
        )

    coordinators = await repo.get_discovered_coordinators(min_rounds=2)
    for coord in coordinators[:10]:
        addr = str(coord["address"])
        alerts.append(
            {
                "id": f"coord:{addr}:{coord['candidate_kind']}",
                "kind": "coordinator_discovery",
                "severity": "info",
                "title": f"Recurring coordinator fee sink ({coord['candidate_kind']})",
                "detail": f"{addr[:10]}...{addr[-6:]} observed in {coord['round_count']} rounds",
                "timestamp": int(coord["last_seen_ts"] or 0),
                "action_section": "discovery",
                "entity_name": None,
            }
        )

    if sync_service.last_error:
        alerts.append(
            {
                "id": f"sync_err:{hash(sync_service.last_error)}",
                "kind": "sync_warning",
                "severity": "warning",
                "title": "Background sync warning",
                "detail": sync_service.last_error[:160],
                "timestamp": int(time.time()),
                "action_section": "overview",
                "entity_name": None,
            }
        )

    alerts.sort(key=lambda a: int(a["timestamp"]), reverse=True)
    sliced = alerts[:limit]
    critical_count = sum(1 for a in sliced if a["severity"] in ("critical", "high"))
    return {
        "items": sliced,
        "total": len(alerts),
        "critical_count": critical_count,
    }


@router.post("/attribution/enrich-publicaml")
async def enrich_via_publicaml(
    request: Request,
    payload: PublicAmlEnrichRequest | None = None,
) -> dict[str, Any]:
    """Enrich unlabeled round addresses using keyless PublicAML v2."""
    req = payload or PublicAmlEnrichRequest()
    attribution = request.app.state.attribution_service
    return await attribution.enrich_unknown_round_addresses(limit=req.limit)


@router.post("/attribution/sweep-exchanges")
async def sweep_exchanges(request: Request) -> dict[str, Any]:
    """Harvest inbound BTC depositor addresses flowing into curated exchange hot wallets."""
    settings = request.app.state.settings
    attribution = request.app.state.attribution_service
    return await attribution.sweep_exchange_hot_wallets(api_base=settings.mempool_api_base)


@router.post("/attribution/import-local")
async def import_local_exports(
    request: Request,
    payload: ArkmImportRequest | None = None,
) -> dict[str, Any]:
    """Import Bitcoin entity labels from local JSON/SQLite exports inside ./data/imports."""
    settings = request.app.state.settings
    attribution = request.app.state.attribution_service
    target_dir = (payload.directory if payload else None) or settings.local_imports_dir
    try:
        return await attribution.import_local_exports(target_dir)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
