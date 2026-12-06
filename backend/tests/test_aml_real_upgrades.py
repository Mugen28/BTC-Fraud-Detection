"""Tests for AML_Real-inspired upgrades: OKX PoR, TagPacks, Change heuristic, Peel & Consolidations."""

from __future__ import annotations

import io
import zipfile
from pathlib import Path

import httpx
import respx
from fastapi.testclient import TestClient

from app.api.main import create_app
from app.attribution.clustering import CoSpendClusterer
from app.attribution.por_sources import OKX_POR_ARCHIVE_URL, fetch_okx_por_labels, parse_okx_por_zip
from app.attribution.premix_tracer import is_peel_step_tx
from app.attribution.tagpacks import TagPackSpec, parse_tagpack_yaml
from app.config import Settings
from app.db import MixerRepository
from app.ingestion.base import BlockchainProvider, NormalizedBlock, OutspendStatus, TxInput
from tests.conftest import make_tx


def _build_okx_zip(csv_text: str) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("okx_por_snapshot.csv", csv_text)
    return buf.getvalue()


@respx.mock
async def test_okx_por_parser_and_fetcher_extracts_verified_btc_only() -> None:
    csv_body = (
        "meta,OKX PoR Snapshot\n"
        "Network,Type,address,message,signature1\n"
        "Bitcoin,Non Staking,bc1qokxverified111111111111111111111,I am an OKX address,sig_abc\n"
        "Ethereum,Non Staking,0x1111111111111111111111111111111111111111,I am an OKX address,sig_eth\n"
        "Bitcoin,Non Staking,bc1qokxnosig111111111111111111111111,I am an OKX address,\n"
        "BTC,Non Staking,bc1qokxverified222222222222222222222,I am an OKX address,sig_xyz\n"
    )
    zip_payload = _build_okx_zip(csv_body)
    parsed = parse_okx_por_zip(zip_payload)
    assert len(parsed) == 2
    assert {row["address"] for row in parsed} == {
        "bc1qokxverified111111111111111111111",
        "bc1qokxverified222222222222222222222",
    }
    assert all(row["entity_name"] == "OKX" and row["source"] == "por/okx" for row in parsed)

    respx.get(OKX_POR_ARCHIVE_URL).mock(return_value=httpx.Response(200, content=zip_payload))
    async with httpx.AsyncClient() as client:
        fetched = await fetch_okx_por_labels(client)
    assert len(fetched) == 2


def test_walletexplorer_tagpack_flags_darknet_but_keeps_exchanges_unflagged() -> None:
    sample_yaml = """
currency: BTC
tags:
  - address: 1HuobiAddr11111111111111111111111111
    label: Huobi.com
    category: exchange
  - address: 1DarknetAddr11111111111111111111111
    label: Hydra Market
    category: darknet
"""
    spec = TagPackSpec("walletexplorer.yaml", "WalletExplorer Cluster", "service", False)
    rows = parse_tagpack_yaml(sample_yaml, spec)
    assert len(rows) == 2
    by_addr = {r["address"]: r for r in rows}
    assert by_addr["1HuobiAddr11111111111111111111111111"]["is_flagged"] is False
    assert by_addr["1DarknetAddr11111111111111111111111"]["is_flagged"] is True


async def test_conservative_change_heuristic_and_peel_step(repo: MixerRepository) -> None:
    await repo.upsert_labels(
        [
            {
                "address": "bc1qflagged_src_0000000000000000000",
                "entity_name": "Lazarus Group",
                "category": "sanction",
                "source": "seed/ofac",
                "is_flagged": True,
            }
        ]
    )

    # Clear change pattern: p2wpkh in -> 1 p2wpkh change (900k) + 1 p2tr payment (100k), also >=4x peel!
    tx_valid_change = make_tx(
        txid="tx_change_valid",
        inputs=[("bc1qflagged_src_0000000000000000000", 1_002_000, 0, "v0_p2wpkh")],
        outputs=[
            ("bc1qchange_same_script", 900_000, "v0_p2wpkh"),
            ("bc1ppayment_taproot", 100_000, "v1_p2tr"),
        ],
    )
    assert is_peel_step_tx(tx_valid_change) is True

    # Ambiguous tx: both outputs share v0_p2wpkh -> must NOT attribute change
    tx_ambiguous = make_tx(
        txid="tx_change_ambiguous",
        inputs=[("bc1qflagged_src_0000000000000000000", 1_002_000, 0, "v0_p2wpkh")],
        outputs=[
            ("bc1qambig_a", 600_000, "v0_p2wpkh"),
            ("bc1qambig_b", 400_000, "v0_p2wpkh"),
        ],
    )
    assert is_peel_step_tx(tx_ambiguous) is False

    clusterer = CoSpendClusterer(repo)
    block = NormalizedBlock(870800, "h870800", 1732680000, 2, [tx_valid_change, tx_ambiguous])
    added = await clusterer.expand_block(block, set())
    assert added == 1

    labels = await repo.get_labels_by_addresses(
        ["bc1qchange_same_script", "bc1ppayment_taproot", "bc1qambig_a", "bc1qambig_b"]
    )
    assert labels["bc1qchange_same_script"]["entity_name"] == "Lazarus Group"
    assert labels["bc1qchange_same_script"]["source"] == "heuristic/change_candidate"
    assert "bc1ppayment_taproot" not in labels
    assert "bc1qambig_a" not in labels


class ConsolidationMockProvider(BlockchainProvider):
    name = "mock"

    def __init__(self, blocks: dict[int, NormalizedBlock]) -> None:
        self.blocks = blocks

    async def get_tip_height(self) -> int:
        return max(self.blocks)

    async def get_block_at_height(self, height: int) -> NormalizedBlock:
        return self.blocks[height]

    async def get_outspend(self, txid: str, vout: int) -> OutspendStatus:
        return OutspendStatus(spent=False)

    async def get_btc_usd_price(self) -> float:
        return 97000.0


def test_postmix_consolidation_detected_and_exposed_via_api(tmp_path: Path) -> None:
    pool = 1_000_000
    wp_round = make_tx(
        txid="wp_round_consol",
        inputs=[(f"bc1qwpin_{i}", pool + (1000 if i == 0 else 0), 0, "v0_p2wpkh") for i in range(5)],
        outputs=[(f"bc1qwpout_{i}", pool, "v0_p2wpkh") for i in range(5)],
        block_height=870900,
        timestamp=1732690000,
    )
    consol_tx = make_tx(
        txid="spend_consol_tx",
        inputs=[
            ("bc1qwpout_0", pool, 0, "v0_p2wpkh"),
            ("bc1qwpout_1", pool, 0, "v0_p2wpkh"),
        ],
        outputs=[("bc1qokxdestination000000000000", 1_998_000, "v0_p2wpkh")],
        block_height=870901,
        timestamp=1732690600,
    )
    # Assign prev_txid & prev_vout matching wp_round outputs 0 and 1
    consol_tx = type(consol_tx)(
        txid=consol_tx.txid,
        block_height=consol_tx.block_height,
        block_hash=consol_tx.block_hash,
        timestamp=consol_tx.timestamp,
        fee_sats=consol_tx.fee_sats,
        vsize=consol_tx.vsize,
        inputs=[
            TxInput(0, "wp_round_consol", 0, "bc1qwpout_0", pool, "v0_p2wpkh"),
            TxInput(1, "wp_round_consol", 1, "bc1qwpout_1", pool, "v0_p2wpkh"),
        ],
        outputs=consol_tx.outputs,
    )

    cfg = Settings(
        database_path=str(tmp_path / "consol.db"),
        enable_background_sync=False,
        enable_public_attribution_sync=False,
        enable_publicaml_enrichment=False,
        enable_premix_provenance=False,
        enable_gradual_backfill=False,
        initial_sync_blocks=2,
    )
    app = create_app(
        settings=cfg,
        provider_override=ConsolidationMockProvider(
            blocks={
                870900: NormalizedBlock(870900, "h900", 1732690000, 1, [wp_round]),
                870901: NormalizedBlock(870901, "h901", 1732690600, 1, [consol_tx]),
            }
        ),
    )

    with TestClient(app) as client:
        lbl_res = client.post(
            "/api/labels",
            json={
                "address": "bc1qokxdestination000000000000",
                "entity_name": "OKX",
                "category": "exchange",
                "is_flagged": False,
            },
        )
        assert lbl_res.status_code == 201
        sync_res = client.post("/api/sync/trigger", json={"max_blocks": 2})
        assert sync_res.status_code == 200
        assert sync_res.json()["sync"]["consolidations_detected"] == 1

        res = client.get("/api/mixers/whirlpool/consolidations")
        assert res.status_code == 200
        items = res.json()["items"]
        assert len(items) == 1
        assert items[0]["spend_txid"] == "spend_consol_tx"
        assert items[0]["consolidated_input_count"] == 2
        assert items[0]["destination_entity"] == "OKX"
        assert items[0]["total_btc"] == 0.02


def test_patch_unflag_and_delete_label(tmp_path: Path) -> None:
    cfg = Settings(
        database_path=str(tmp_path / "labels_toggle.db"),
        enable_background_sync=False,
        enable_public_attribution_sync=False,
        enable_publicaml_enrichment=False,
        enable_premix_provenance=False,
        enable_gradual_backfill=False,
    )
    app = create_app(
        settings=cfg,
        provider_override=ConsolidationMockProvider(blocks={870900: NormalizedBlock(870900, "h900", 1732690000, 0, [])}),
    )
    addr = "bc1qcustomflagtest00000000000000"
    with TestClient(app) as client:
        res_create = client.post(
            "/api/labels",
            json={"address": addr, "entity_name": "test", "category": "hack", "is_flagged": True},
        )
        assert res_create.status_code == 201

        res_unflag = client.patch(f"/api/labels/{addr}", json={"is_flagged": False})
        assert res_unflag.status_code == 200
        assert res_unflag.json()["is_flagged"] is False

        listed = client.get(f"/api/labels?search={addr}&flagged_only=true").json()["items"]
        assert listed == []

        res_del = client.delete(f"/api/labels/{addr}")
        assert res_del.status_code == 200
        assert client.get(f"/api/labels?search={addr}").json()["items"] == []


def test_alerts_endpoint_aggregates_flagged_and_consolidation_findings(tmp_path: Path) -> None:
    pool = 1_000_000
    flagged_in = "bc1qal_in_flagged_0000000000"
    wp_round = make_tx(
        txid="wp_alert_round",
        inputs=[
            (flagged_in if i == 0 else f"bc1qal_in_{i}", pool + (1000 if i == 0 else 0), 0, "v0_p2wpkh")
            for i in range(5)
        ],
        outputs=[(f"bc1qal_out_{i}", pool, "v0_p2wpkh") for i in range(5)],
        block_height=870910,
        timestamp=1732691000,
    )
    consol_tx = make_tx(
        txid="spend_alert_consol",
        inputs=[("bc1qal_out_0", pool, 0, "v0_p2wpkh"), ("bc1qal_out_1", pool, 0, "v0_p2wpkh")],
        outputs=[("bc1qaldest00000000000000000000", 1_998_000, "v0_p2wpkh")],
        block_height=870911,
        timestamp=1732691600,
    )
    consol_tx = type(consol_tx)(
        txid=consol_tx.txid,
        block_height=consol_tx.block_height,
        block_hash=consol_tx.block_hash,
        timestamp=consol_tx.timestamp,
        fee_sats=consol_tx.fee_sats,
        vsize=consol_tx.vsize,
        inputs=[
            TxInput(0, "wp_alert_round", 0, "bc1qal_out_0", pool, "v0_p2wpkh"),
            TxInput(1, "wp_alert_round", 1, "bc1qal_out_1", pool, "v0_p2wpkh"),
        ],
        outputs=consol_tx.outputs,
    )
    cfg = Settings(
        database_path=str(tmp_path / "alerts.db"),
        enable_background_sync=False,
        enable_public_attribution_sync=False,
        enable_publicaml_enrichment=False,
        enable_premix_provenance=False,
        enable_gradual_backfill=False,
        initial_sync_blocks=2,
    )
    app = create_app(
        settings=cfg,
        provider_override=ConsolidationMockProvider(
            blocks={
                870910: NormalizedBlock(870910, "ha10", 1732691000, 1, [wp_round]),
                870911: NormalizedBlock(870911, "ha11", 1732691600, 1, [consol_tx]),
            }
        ),
    )

    with TestClient(app) as client:
        lbl = client.post(
            "/api/labels",
            json={
                "address": flagged_in,
                "entity_name": "Lazarus Group",
                "category": "sanction",
                "is_flagged": True,
            },
        )
        assert lbl.status_code == 201
        client.post("/api/sync/trigger", json={"max_blocks": 2})

        res = client.get("/api/alerts?mixer=whirlpool")
        assert res.status_code == 200
        body = res.json()
        kinds = {item["kind"] for item in body["items"]}
        assert "flagged_inflow" in kinds
        assert "postmix_consolidation" in kinds
        assert body["critical_count"] == 1
