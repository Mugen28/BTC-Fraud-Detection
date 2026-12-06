"""Unit and integration tests for PublicAML v2 enrichment and arkm crawler importer."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

import httpx
import respx

from app.attribution.arkm_importer import load_arkm_crawler_labels
from app.attribution.btc_sweeper import RootHotWallet, sweep_bitcoin_hot_wallets
from app.attribution.publicaml import enrich_addresses_via_publicaml, parse_publicaml_entity
from app.attribution.seed_labels import load_bundled_seed_labels
from app.attribution.service import AttributionService
from app.db import MixerRepository
from app.detectors import WhirlpoolDetector
from tests.conftest import make_tx


def test_parse_publicaml_v2_entity_sanction_and_cex() -> None:
    sanctioned = parse_publicaml_entity(
        {
            "wallet_address": "134r8iHv69xdT6p5qVKTsHrcUEuBVZAYak",
            "axes": {
                "legal_status": {
                    "category": "sanction",
                    "confidence": 0.8,
                    "source": "ofac:sdn_advanced",
                    "designation": {"entity_name": "Tian Yinyin"},
                },
                "business": {
                    "category": "cex",
                    "brand": {"display_name": "CoinCola"},
                },
            },
            "risk": {"aml_score": 100.0},
        }
    )
    assert sanctioned is not None
    assert sanctioned["entity_name"] == "Tian Yinyin"
    assert sanctioned["category"] == "sanction"
    assert sanctioned["is_flagged"] is True

    cex = parse_publicaml_entity(
        {
            "wallet_address": "34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo",
            "axes": {
                "business": {
                    "category": "cex",
                    "confidence": 0.9,
                    "source": "por:binance",
                    "brand": {"display_name": "Binance"},
                }
            },
        }
    )
    assert cex is not None
    assert cex["entity_name"] == "Binance"
    assert cex["category"] == "exchange"
    assert cex["is_flagged"] is False


@respx.mock
async def test_publicaml_batch_enrichment_populates_unlabeled_addresses(
    repo: MixerRepository,
) -> None:
    respx.post("https://intelapi.publicaml.org/v2/enrich").mock(
        return_value=httpx.Response(
            200,
            json={
                "entities": [
                    {
                        "wallet_address": "bc1qunknown_cex",
                        "axes": {
                            "business": {
                                "category": "cex",
                                "brand": {"display_name": "Kraken"},
                            }
                        },
                    }
                ]
            },
        )
    )
    async with httpx.AsyncClient() as client:
        labels = await enrich_addresses_via_publicaml(client, ["bc1qunknown_cex", "bc1qno_match"])
    assert len(labels) == 1
    assert labels[0]["entity_name"] == "Kraken"
    await repo.upsert_labels(labels)
    fetched = await repo.get_labels_by_addresses(["bc1qunknown_cex"])
    assert fetched["bc1qunknown_cex"]["category"] == "exchange"


async def test_arkm_crawler_importer_reads_json_sqlite_and_observations(
    tmp_path: Path,
    repo: MixerRepository,
) -> None:
    # 1. iranian_exchanges_all_wallets.json
    (tmp_path / "iranian_exchanges_all_wallets.json").write_text(
        json.dumps(
            {
                "targets": {
                    "nobitex": {
                        "entity_name": "Nobitex",
                        "wallets": [
                            {"chain": "bitcoin", "address": "bc1qnobitexbtc000000000000000000", "label": "Hot"},
                            {"chain": "tron", "address": "TTronIgnored11111111111111111111"},
                        ],
                    }
                }
            }
        ),
        encoding="utf-8",
    )
    # 2. crawler_backup.db
    dbp = tmp_path / "crawler_backup.db"
    con = sqlite3.connect(dbp)
    con.execute("CREATE TABLE wallets (address TEXT, chain TEXT, exchange_id TEXT)")
    con.execute("INSERT INTO wallets VALUES ('bc1qwallexbtc00000000000000000000', 'bitcoin', 'Wallex')")
    con.commit()
    con.close()

    # 3. Arkham *_transfers.json export
    qdir = tmp_path / "queries"
    qdir.mkdir()
    (qdir / "lazarus_transfers.json").write_text(
        json.dumps(
            {
                "transfers": [
                    {
                        "chain": "bitcoin",
                        "fromAddress": {
                            "address": "1HackArkmObs111111111111111111111",
                            "arkhamEntity": {"name": "Lazarus Group", "type": "hack"},
                        },
                        "toAddress": {"address": "bc1qcounterparty_unlabeled"},
                    }
                ]
            }
        ),
        encoding="utf-8",
    )

    _labels, counts = load_arkm_crawler_labels(tmp_path)
    assert counts["iranian_exchanges_all_wallets"] == 1
    assert counts["crawler_backup_db"] == 1
    assert counts["arkham_exports"] == 1
    assert counts["unique_btc_addresses"] == 3

    svc = AttributionService(repo)
    res = await svc.import_local_exports(tmp_path)
    assert res["saved"] == 3
    by_addr = await repo.get_labels_by_addresses(
        ["bc1qnobitexbtc000000000000000000", "1HackArkmObs111111111111111111111"]
    )
    assert by_addr["bc1qnobitexbtc000000000000000000"]["entity_name"] == "Nobitex"
    assert by_addr["1HackArkmObs111111111111111111111"]["is_flagged"] == 1


def test_bundled_seed_labels_are_self_contained() -> None:
    bundled = load_bundled_seed_labels()
    assert len(bundled) >= 130
    addrs = {item["address"] for item in bundled}
    assert "bc1qgr3d2uwesguppck3mmdzk63p2n42788a87pczr" in addrs
    assert "134r8iHv69xdT6p5qVKTsHrcUEuBVZAYak" in addrs


@respx.mock
async def test_btc_sweeper_extracts_inbound_and_skips_self_spend() -> None:
    hot = "bc1qgr3d2uwesguppck3mmdzk63p2n42788a87pczr"
    respx.get(f"https://mempool.space/api/address/{hot}/txs").mock(
        return_value=httpx.Response(
            200,
            json=[
                {
                    "txid": "inbound_tx",
                    "vin": [{"prevout": {"scriptpubkey_address": "bc1qdepositor1"}}],
                    "vout": [{"scriptpubkey_address": hot, "value": 250_000}],
                },
                {
                    "txid": "self_change_tx",
                    "vin": [
                        {"prevout": {"scriptpubkey_address": hot}},
                        {"prevout": {"scriptpubkey_address": "bc1qco_ignored"}},
                    ],
                    "vout": [{"scriptpubkey_address": hot, "value": 100_000}],
                },
            ],
        )
    )
    async with httpx.AsyncClient() as client:
        labels, counts = await sweep_bitcoin_hot_wallets(
            client,
            api_base="https://mempool.space/api",
            targets=(RootHotWallet("Nobitex.ir", hot, "exchange"),),
        )
    assert counts["Nobitex.ir"] == 1
    assert len(labels) == 1
    assert labels[0]["address"] == "bc1qdepositor1"


@respx.mock
async def test_publicaml_429_triggers_cooldown_and_skips_repeat_calls(
    repo: MixerRepository,
) -> None:
    tx = make_tx(
        txid="wp_rate_limit_tx",
        inputs=[(f"bc1qwpin_rl_{i}", 1_010_000 if i == 0 else 1_000_000, i, "v0_p2wpkh") for i in range(5)],
        outputs=[(f"bc1qwpout_rl_{i}", 1_000_000, "v0_p2wpkh") for i in range(5)],
    )
    det = WhirlpoolDetector().detect(tx)
    assert det is not None
    await repo.save_detected_round(det, tx)

    route = respx.post("https://intelapi.publicaml.org/v2/enrich").mock(
        return_value=httpx.Response(429, headers={"Retry-After": "1200"})
    )
    svc = AttributionService(repo)
    first = await svc.enrich_unknown_round_addresses(limit=10)
    assert first["status"] == "rate_limited"
    assert first["retry_after_seconds"] == 1200
    assert route.call_count == 1

    # Next sync cycle stays in cooldown without hitting PublicAML again
    second = await svc.enrich_unknown_round_addresses(limit=10)
    assert second["status"] == "cooldown"
    assert second["queried"] == 0
    assert route.call_count == 1


@respx.mock
async def test_publicaml_negative_lookup_cache_prevents_recheck_spam(
    repo: MixerRepository,
) -> None:
    tx = make_tx(
        txid="wp_neg_cache_tx",
        inputs=[(f"bc1qwpin_nc_{i}", 1_010_000 if i == 0 else 1_000_000, i, "v0_p2wpkh") for i in range(5)],
        outputs=[(f"bc1qwpout_nc_{i}", 1_000_000, "v0_p2wpkh") for i in range(5)],
    )
    det = WhirlpoolDetector().detect(tx)
    assert det is not None
    await repo.save_detected_round(det, tx)

    route = respx.post("https://intelapi.publicaml.org/v2/enrich").mock(
        return_value=httpx.Response(200, json={"entities": []})
    )
    svc = AttributionService(repo)
    first = await svc.enrich_unknown_round_addresses(limit=10)
    assert first["status"] == "ok"
    assert first["queried"] == 10
    assert first["labeled"] == 0
    assert route.call_count == 1

    # Already checked within 24h -> skipped cleanly without hitting PublicAML
    second = await svc.enrich_unknown_round_addresses(limit=10)
    assert second["status"] == "nothing_to_enrich"
    assert second["queried"] == 0
    assert route.call_count == 1
