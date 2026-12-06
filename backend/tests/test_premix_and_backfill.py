"""Tests for 1-2 hop Pre-Mix Provenance tracing and gradual historical Backfill."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.api.main import create_app
from app.attribution.premix_tracer import PreMixProvenanceTracer
from app.config import Settings
from app.db import MixerRepository
from app.detectors import WhirlpoolDetector
from app.ingestion.base import (
    BlockchainProvider,
    NormalizedBlock,
    NormalizedTx,
    OutspendStatus,
    TxInput,
)
from app.ingestion.sync_service import SyncService
from tests.conftest import make_tx


def _with_prev_txids(tx: NormalizedTx, prev_txids: list[str]) -> NormalizedTx:
    """Return a copy of NormalizedTx with explicit prev_txids assigned to inputs."""
    new_inputs = [
        TxInput(
            vin=inp.vin,
            prev_txid=prev_txids[idx] if idx < len(prev_txids) else inp.prev_txid,
            prev_vout=inp.prev_vout,
            address=inp.address,
            value_sats=inp.value_sats,
            script_type=inp.script_type,
            is_coinbase=inp.is_coinbase,
        )
        for idx, inp in enumerate(tx.inputs)
    ]
    return NormalizedTx(
        txid=tx.txid,
        block_height=tx.block_height,
        block_hash=tx.block_hash,
        timestamp=tx.timestamp,
        fee_sats=tx.fee_sats,
        vsize=tx.vsize,
        inputs=new_inputs,
        outputs=tx.outputs,
    )


class ProvenanceBackfillMockProvider(BlockchainProvider):
    name = "mock"

    def __init__(
        self,
        blocks: dict[int, NormalizedBlock],
        txs: dict[str, NormalizedTx],
    ) -> None:
        self.blocks = blocks
        self.txs = txs
        self.tx_calls: list[str] = []

    async def get_tip_height(self) -> int:
        return max(self.blocks)

    async def get_block_at_height(self, height: int) -> NormalizedBlock:
        return self.blocks[height]

    async def get_outspend(self, txid: str, vout: int) -> OutspendStatus:
        return OutspendStatus(spent=False)

    async def get_btc_usd_price(self) -> float:
        return 96500.0

    async def get_transaction(self, txid: str) -> NormalizedTx | None:
        self.tx_calls.append(txid)
        return self.txs.get(txid)


async def test_premix_tracer_propagates_two_hops_and_skips_unsafe_batch_or_coinjoin(
    repo: MixerRepository,
) -> None:
    await repo.upsert_labels(
        [
            {
                "address": "1LazarusOriginAddr11111111111111",
                "entity_name": "Lazarus Group",
                "category": "sanction",
                "source": "0xB10C/ofac-sdn",
                "confidence": "authority_data",
                "is_flagged": True,
            },
            {
                "address": "1BitgetHackAddr1111111111111111",
                "entity_name": "Bitget Hacker",
                "category": "hack",
                "source": "graphsense",
                "confidence": "forensic",
                "is_flagged": True,
            },
        ]
    )

    # Chain A (2-hop valid): Lazarus -> hop2_tx -> bc1qhop1_interm -> hop1_tx -> bc1qdeposit_2hop -> Whirlpool
    hop2_tx = make_tx(
        txid="gp_tx_lazarus",
        inputs=[("1LazarusOriginAddr11111111111111", 1_100_000, 0, "p2pkh")],
        outputs=[("bc1qhop1_interm", 1_050_000, "v0_p2wpkh")],
        block_height=870100,
    )
    hop1_tx = _with_prev_txids(
        make_tx(
            txid="parent_tx_lazarus",
            inputs=[("bc1qhop1_interm", 1_050_000, 0, "v0_p2wpkh")],
            outputs=[("bc1qdeposit_2hop", 1_020_000, "v0_p2wpkh")],
            block_height=870150,
        ),
        ["gp_tx_lazarus"],
    )

    # Chain B (Unsafe >15 outputs batch payout): BitgetHacker -> batch_tx -> bc1qbatch_recv -> Whirlpool
    batch_tx = make_tx(
        txid="parent_tx_batch",
        inputs=[("1BitgetHackAddr1111111111111111", 5_000_000, 0, "p2pkh")],
        outputs=[("bc1qbatch_recv", 1_020_000, "v0_p2wpkh")]
        + [(f"bc1qbatch_other_{i}", 100_000, "v0_p2wpkh") for i in range(18)],
        block_height=870160,
    )

    wp_tx = _with_prev_txids(
        make_tx(
            txid="wp_premix_test_tx",
            inputs=[
                ("bc1qdeposit_2hop", 1_020_000, 0, "v0_p2wpkh"),
                ("bc1qbatch_recv", 1_020_000, 1, "v0_p2wpkh"),
                ("bc1qclean_in_2", 1_000_000, 0, "v0_p2wpkh"),
                ("bc1qclean_in_3", 1_000_000, 0, "v0_p2wpkh"),
                ("bc1qclean_in_4", 1_000_000, 0, "v0_p2wpkh"),
            ],
            outputs=[(f"bc1qwp_out_{i}", 1_000_000, "v0_p2wpkh") for i in range(5)],
            block_height=870200,
        ),
        ["parent_tx_lazarus", "parent_tx_batch", "p2", "p3", "p4"],
    )
    det = WhirlpoolDetector().detect(wp_tx)
    assert det is not None
    await repo.save_detected_round(det, wp_tx)

    provider = ProvenanceBackfillMockProvider(
        blocks={870200: NormalizedBlock(870200, "h870200", 1732620000, 1, [wp_tx])},
        txs={
            "parent_tx_lazarus": hop1_tx,
            "gp_tx_lazarus": hop2_tx,
            "parent_tx_batch": batch_tx,
        },
    )
    tracer = PreMixProvenanceTracer(repo=repo, provider=provider, max_hops=2)
    res = await tracer.trace_recent_inputs(limit=10)
    assert res["status"] == "ok"
    assert res["checked"] == 5
    assert res["propagated"] == 1

    labels = await repo.get_labels_by_addresses(["bc1qdeposit_2hop", "bc1qbatch_recv"])
    assert labels["bc1qdeposit_2hop"]["entity_name"] == "Lazarus Group"
    assert labels["bc1qdeposit_2hop"]["source"] == "premix/2hop"
    assert labels["bc1qdeposit_2hop"]["is_flagged"] == 1
    assert "bc1qbatch_recv" not in labels

    # Second run respects checked-txid cache without refetching clean/processed prev_txids
    calls_before = len(provider.tx_calls)
    res2 = await tracer.trace_recent_inputs(limit=10)
    assert res2["status"] == "nothing_to_trace"
    assert len(provider.tx_calls) == calls_before


async def test_gradual_backfill_steps_backward_on_idle_sync(repo: MixerRepository) -> None:
    pool = 1_000_000
    blocks: dict[int, NormalizedBlock] = {}
    for h in (870098, 870099, 870100):
        tx = make_tx(
            txid=f"wp_bf_{h}",
            inputs=[(f"bc1qbf_in_{h}_{i}", pool + (2000 if i == 0 else 0), 0, "v0_p2wpkh") for i in range(5)],
            outputs=[(f"bc1qbf_out_{h}_{i}", pool, "v0_p2wpkh") for i in range(5)],
            block_height=h,
            timestamp=1732600000 + h,
        )
        blocks[h] = NormalizedBlock(h, f"hash_{h}", 1732600000 + h, 1, [tx])

    provider = ProvenanceBackfillMockProvider(blocks=blocks, txs={})
    sync = SyncService(
        provider=provider,
        repo=repo,
        initial_sync_blocks=1,
        enable_utxo_enrichment=False,
        enable_premix_provenance=False,
        enable_gradual_backfill=True,
        target_backfill_blocks=10,
        backfill_blocks_per_cycle=2,
    )

    # Cycle 1 indexes tip block 870100
    first = await sync.sync_once()
    assert first["blocks_processed"] == 1
    assert first["backfill_blocks_processed"] == 0

    # Cycle 2 is idle at tip -> politely backfills 870099 and 870098
    second = await sync.sync_once()
    assert second["blocks_processed"] == 0
    assert second["backfill_blocks_processed"] == 2
    assert second["whirlpool_rounds"] == 2

    low, high, count = await repo.get_indexed_block_bounds()
    assert low == 870098
    assert high == 870100
    assert count == 3


def test_backfill_and_premix_endpoints(tmp_path: Path) -> None:
    pool = 1_000_000
    b_old = NormalizedBlock(
        870499,
        "h870499",
        1732649900,
        1,
        [
            _with_prev_txids(
                make_tx(
                    txid="wp_api_bf",
                    inputs=[(f"bc1qapi_in_{i}", pool + 1000, 0, "v0_p2wpkh") for i in range(5)],
                    outputs=[(f"bc1qapi_out_{i}", pool, "v0_p2wpkh") for i in range(5)],
                    block_height=870499,
                    timestamp=1732649900,
                ),
                ["flagged_parent_api", "c1", "c2", "c3", "c4"],
            )
        ],
    )
    b_tip = NormalizedBlock(870500, "h870500", 1732650000, 0, [])
    parent_tx = make_tx(
        txid="flagged_parent_api",
        inputs=[("134r8iHv69xdT6p5qVKTsHrcUEuBVZAYak", 1_050_000, 0, "p2pkh")],
        outputs=[("bc1qapi_in_0", 1_001_000, "v0_p2wpkh")],
        block_height=870490,
    )

    cfg = Settings(
        database_path=str(tmp_path / "bf_api.db"),
        enable_background_sync=False,
        enable_public_attribution_sync=False,
        enable_publicaml_enrichment=False,
        initial_sync_blocks=1,
    )
    app = create_app(
        settings=cfg,
        provider_override=ProvenanceBackfillMockProvider(
            blocks={870499: b_old, 870500: b_tip},
            txs={"flagged_parent_api": parent_tx},
        ),
    )

    with TestClient(app) as client:
        client.post("/api/sync/trigger", json={"max_blocks": 1})
        bf_res = client.post("/api/sync/backfill", json={"blocks": 1})
        assert bf_res.status_code == 200
        assert bf_res.json()["blocks_processed"] == 1
        assert bf_res.json()["whirlpool_rounds"] == 1
        assert bf_res.json()["premix"]["propagated"] == 1

        pm_res = client.post("/api/attribution/trace-premix", json={"limit": 10, "force": True})
        assert pm_res.status_code == 200
        assert pm_res.json()["status"] in ("ok", "nothing_to_trace")

        health = client.get("/api/health").json()
        assert health["lowest_indexed_block"] == 870499
        assert health["highest_indexed_block"] == 870500
        assert health["indexed_block_count"] == 2

        flagged = client.get("/api/mixers/whirlpool/flagged").json()
        assert len(flagged["items"]) == 1
        assert flagged["items"][0]["entity_name"] == "Lazarus Group"
