"""End-to-end FastAPI integration tests covering all REST endpoints."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.api.main import create_app
from app.config import Settings
from app.ingestion.base import BlockchainProvider, NormalizedBlock, OutspendStatus
from tests.conftest import make_tx


class MockChainProvider(BlockchainProvider):
    """Deterministic blockchain provider with both WabiSabi and Whirlpool rounds."""

    name = "mock"

    def __init__(self) -> None:
        ws_inputs = [
            ("134r8iHv69xdT6p5qVKTsHrcUEuBVZAYak", 205_000, 0, "v0_p2wpkh"),  # Lazarus seed
        ] + [(f"bc1qwsin{i}", 100_000 + (i % 3) * 50_000, 0, "v0_p2wpkh") for i in range(1, 18)]

        ws_outputs = (
            [(f"bc1qws_a_{i}", 100_000, "v0_p2wpkh") for i in range(8)]
            + [(f"bc1qws_b_{i}", 50_000, "v0_p2wpkh") for i in range(8)]
            + [(f"bc1qws_c_{i}", 20_000, "v1_p2tr") for i in range(5)]
            + [("bc1qws_match", 202_500, "v0_p2wpkh")]  # unique amount very close to Lazarus 205,000 input!
        )

        ws_tx = make_tx(
            txid="wabisabi_tx_1",
            inputs=ws_inputs,
            outputs=ws_outputs,
            block_height=870100,
            timestamp=1732610000,
        )

        wp_tx = make_tx(
            txid="whirlpool_tx_1",
            inputs=[
                ("bc1qwp_in0", 1_003_000, 0, "v0_p2wpkh"),
                ("bc1qwp_in1", 1_000_000, 0, "v0_p2wpkh"),
                ("bc1qwp_in2", 1_000_000, 0, "v0_p2wpkh"),
                ("bc1qwp_in3", 1_002_000, 0, "v0_p2wpkh"),
                ("bc1qwp_in4", 1_000_000, 0, "v0_p2wpkh"),
            ],
            outputs=[(f"bc1qwp_out{i}", 1_000_000, "v0_p2wpkh") for i in range(5)],
            block_height=870100,
            timestamp=1732610000,
        )

        self._block = NormalizedBlock(870100, "h870100", 1732610000, 2, [ws_tx, wp_tx])

    async def get_tip_height(self) -> int:
        return 870100

    async def get_block_at_height(self, height: int) -> NormalizedBlock:
        return self._block

    async def get_outspend(self, txid: str, vout: int) -> OutspendStatus:
        # Mark unique WabiSabi output (vout 21) as spent to Binance Hot Wallet
        if txid == "wabisabi_tx_1" and vout == 21:
            return OutspendStatus(
                spent=True,
                spent_txid="exit_binance_1",
                spent_height=870102,
                next_address="bc1qm34lsc65zpw79lxes69zkqmk6ee3ewf0j77s3h",
            )
        return OutspendStatus(spent=False)

    async def get_btc_usd_price(self) -> float:
        return 96000.0


def test_full_api_lifecycle_pinning_tracer_and_labels(tmp_path: Path) -> None:
    cfg = Settings(
        database_path=str(tmp_path / "api_test.db"),
        enable_background_sync=False,
        enable_public_attribution_sync=False,
        initial_sync_blocks=1,
    )
    app = create_app(settings=cfg, provider_override=MockChainProvider())

    with TestClient(app) as client:
        # 1. Health & trigger sync
        r_health = client.get("/api/health")
        assert r_health.status_code == 200
        assert r_health.json()["status"] == "ok"

        r_sync = client.post("/api/sync/trigger", json={"max_blocks": 1})
        assert r_sync.status_code == 200
        sync_data = r_sync.json()["sync"]
        assert sync_data["wabisabi_rounds"] == 1
        assert sync_data["whirlpool_rounds"] == 1

        # 2. Overview & Charts
        r_over = client.get("/api/mixers/wabisabi/overview")
        assert r_over.status_code == 200
        over = r_over.json()
        assert over["total_rounds"] == 1
        assert over["flagged_entity_count"] == 1
        assert over["btc_usd_price"] == 96000.0
        assert over["unspent_mixed_usd"] > 0

        r_charts = client.get("/api/mixers/wabisabi/charts?bucket=hour")
        assert r_charts.status_code == 200
        assert len(r_charts.json()["series"]) == 1

        # 3. Rounds & Flagged Entries
        r_rounds = client.get("/api/mixers/wabisabi/rounds")
        assert r_rounds.status_code == 200
        assert r_rounds.json()["items"][0]["txid"] == "wabisabi_tx_1"

        r_flagged = client.get("/api/mixers/wabisabi/flagged")
        assert r_flagged.status_code == 200
        flagged = r_flagged.json()["items"]
        assert len(flagged) == 1
        assert flagged[0]["entity_name"] == "Lazarus Group"

        # 4. Deposits & Pin-a-Deposit Δ AMOUNT Ranking
        r_deps = client.get("/api/mixers/wabisabi/deposits?flagged_only=true")
        assert r_deps.status_code == 200
        deps = r_deps.json()["items"]
        assert len(deps) == 1
        assert deps[0]["vin"] == 0

        r_pin = client.get("/api/mixers/wabisabi/withdrawals?pin_txid=wabisabi_tx_1&pin_vin=0")
        assert r_pin.status_code == 200
        pin_body = r_pin.json()
        assert pin_body["pinned"]["entity_name"] == "Lazarus Group"
        top_candidate = pin_body["items"][0]
        assert top_candidate["address"] == "bc1qws_match"
        assert top_candidate["is_close_amount"] is True
        assert top_candidate["delta_amount_sats"] == 2500
        assert top_candidate["exit_entity"] == "Binance Hot Wallet"

        # 5. Exits & Tracer Graph
        r_exits = client.get("/api/mixers/wabisabi/exits")
        assert r_exits.status_code == 200
        assert r_exits.json()["top_destinations"][0]["entity_name"] == "Binance Hot Wallet"

        r_tracer = client.get("/api/tracer/wabisabi_tx_1?pin_vin=0")
        assert r_tracer.status_code == 200
        tracer = r_tracer.json()
        assert any(n["kind"] == "exit" and n["entity_name"] == "Binance Hot Wallet" for n in tracer["nodes"])

        # 6. Custom Labels CRUD
        r_post_lbl = client.post(
            "/api/labels",
            json={
                "address": "bc1qcustomflagged000000000000000000",
                "entity_name": "Bitget Hacker",
                "category": "hack",
                "is_flagged": True,
            },
        )
        assert r_post_lbl.status_code == 201
        r_list_lbl = client.get("/api/labels?search=Bitget")
        assert r_list_lbl.status_code == 200
        assert len(r_list_lbl.json()["items"]) == 1

        r_del_lbl = client.delete("/api/labels/bc1qcustomflagged000000000000000000")
        assert r_del_lbl.status_code == 200
