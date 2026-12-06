"""Tests for GenericCoinJoinCandidateDetector, coordinator discovery, and CIOH clustering."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.api.main import create_app
from app.attribution.clustering import CoSpendClusterer
from app.config import Settings
from app.db import MixerRepository
from app.detectors import GenericCoinJoinCandidateDetector
from app.ingestion.base import BlockchainProvider, NormalizedBlock, OutspendStatus
from tests.conftest import make_tx


def test_generic_detector_identifies_joinmarket_and_rejects_batch_payout() -> None:
    detector = GenericCoinJoinCandidateDetector()

    # JoinMarket-style tx: 6 inputs, 5 equal outputs (500k sats) + 5 change outputs + 1 small fee sink
    jm_tx = make_tx(
        txid="jm_tx_1",
        inputs=[(f"bc1qjmin{i}", 600_000, 0, "v0_p2wpkh") for i in range(6)],
        outputs=(
            [(f"bc1qjmeq{i}", 500_000, "v0_p2wpkh") for i in range(5)]
            + [(f"bc1qjmch{i}", 90_000 + i * 111, "v0_p2wpkh") for i in range(5)]
            + [("bc1qnewcoordfee000000000000000", 12_000, "v0_p2wpkh")]
        ),
    )
    res = detector.detect(jm_tx)
    assert res is not None
    assert res.candidate_kind == "joinmarket_candidate"
    assert res.fee_sink_address == "bc1qnewcoordfee000000000000000"

    # Exchange batch payout with heavy address reuse must be rejected
    batch_tx = make_tx(
        txid="batch_fp",
        inputs=[(f"bc1qhot{i % 2}", 500_000, 0, "v0_p2wpkh") for i in range(6)],
        outputs=[("bc1qsamedest", 100_000, "v0_p2wpkh") for _ in range(4)]
        + [(f"bc1quser{i}", 50_000 + i * 77, "v0_p2wpkh") for i in range(4)],
    )
    assert detector.detect(batch_tx) is None


async def test_cioh_expands_standard_cospends_but_skips_coinjoins(repo: MixerRepository) -> None:
    await repo.upsert_labels(
        [
            {
                "address": "1LazarusSeed11111111111111111111",
                "entity_name": "Lazarus Group",
                "category": "sanction",
                "source": "seed",
                "is_flagged": True,
            }
        ]
    )

    std_tx = make_tx(
        txid="std_cospend",
        inputs=[
            ("1LazarusSeed11111111111111111111", 500_000, 0, "p2pkh"),
            ("1SiblingHackerAddr1111111111111", 400_000, 0, "p2pkh"),
        ],
        outputs=[("bc1qdest", 890_000, "v0_p2wpkh")],
    )
    cj_tx = make_tx(
        txid="cj_no_propagate",
        inputs=[
            ("1LazarusSeed11111111111111111111", 100_000, 0, "v0_p2wpkh"),
            ("bc1qinnocent_user_input", 100_000, 0, "v0_p2wpkh"),
        ],
        outputs=[("bc1qout0", 100_000, "v0_p2wpkh"), ("bc1qout1", 99_000, "v0_p2wpkh")],
    )
    block = NormalizedBlock(870500, "h870500", 1732620000, 2, [std_tx, cj_tx])

    clusterer = CoSpendClusterer(repo)
    added = await clusterer.expand_block(block, coinjoin_txids={"cj_no_propagate"})
    assert added == 1

    labels = await repo.get_labels_by_addresses(
        ["1SiblingHackerAddr1111111111111", "bc1qinnocent_user_input"]
    )
    assert "1SiblingHackerAddr1111111111111" in labels
    assert labels["1SiblingHackerAddr1111111111111"]["entity_name"] == "Lazarus Group"
    assert "bc1qinnocent_user_input" not in labels


class DiscoveryMockProvider(BlockchainProvider):
    name = "mock"

    async def get_tip_height(self) -> int:
        return 870601

    async def get_block_at_height(self, height: int) -> NormalizedBlock:
        jm_tx = make_tx(
            txid=f"jm_block_{height}",
            inputs=[(f"bc1qin_{height}_{i}", 600_000, 0, "v0_p2wpkh") for i in range(6)],
            outputs=(
                [(f"bc1qeq_{height}_{i}", 500_000, "v0_p2wpkh") for i in range(5)]
                + [(f"bc1qch_{height}_{i}", 90_000 + i * 100, "v0_p2wpkh") for i in range(5)]
                + [("bc1qrecurring_coord_sink", 11_000, "v0_p2wpkh")]
            ),
            block_height=height,
            timestamp=1732630000 + height,
        )
        return NormalizedBlock(height, f"h{height}", 1732630000 + height, 1, [jm_tx])

    async def get_outspend(self, txid: str, vout: int) -> OutspendStatus:
        return OutspendStatus(spent=False)

    async def get_btc_usd_price(self) -> float:
        return 96000.0


def test_discovery_api_lists_candidates_and_recurring_coordinators(tmp_path: Path) -> None:
    cfg = Settings(
        database_path=str(tmp_path / "disc_test.db"),
        enable_background_sync=False,
        enable_public_attribution_sync=False,
        enable_publicaml_enrichment=False,
        initial_sync_blocks=2,
    )
    app = create_app(settings=cfg, provider_override=DiscoveryMockProvider())

    with TestClient(app) as client:
        r_sync = client.post("/api/sync/trigger", json={"max_blocks": 2})
        assert r_sync.status_code == 200
        assert r_sync.json()["sync"]["candidate_rounds"] == 2

        r_cand = client.get("/api/discovery/candidates")
        assert r_cand.status_code == 200
        assert len(r_cand.json()["items"]) == 2

        r_coord = client.get("/api/discovery/coordinators?min_rounds=2")
        assert r_coord.status_code == 200
        coords = r_coord.json()["items"]
        assert len(coords) == 1
        assert coords[0]["address"] == "bc1qrecurring_coord_sink"
        assert coords[0]["round_count"] == 2
