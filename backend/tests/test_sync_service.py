"""Integration tests for SyncService block processing and outspend reconciliation."""

from app.db import MixerRepository
from app.ingestion.base import BlockchainProvider, NormalizedBlock, OutspendStatus
from app.ingestion.sync_service import SyncService
from tests.conftest import make_tx


class FakeProvider(BlockchainProvider):
    name = "fake"

    def __init__(self, blocks: dict[int, NormalizedBlock], outspends: dict[tuple[str, int], OutspendStatus]) -> None:
        self.blocks = blocks
        self.outspends = outspends

    async def get_tip_height(self) -> int:
        return max(self.blocks)

    async def get_block_at_height(self, height: int) -> NormalizedBlock:
        return self.blocks[height]

    async def get_outspend(self, txid: str, vout: int) -> OutspendStatus:
        return self.outspends.get((txid, vout), OutspendStatus(spent=False))

    async def get_btc_usd_price(self) -> float:
        return 95000.0


async def test_sync_service_indexes_whirlpool_and_reconciles_spent(repo: MixerRepository) -> None:
    pool = 1_000_000
    wp_tx = make_tx(
        txid="wp_live_1",
        inputs=[(f"bc1qin{i}", pool + (1000 if i == 0 else 0), 0, "v0_p2wpkh") for i in range(5)],
        outputs=[(f"bc1qout{i}", pool, "v0_p2wpkh") for i in range(5)],
        block_height=870000,
        timestamp=1732600000,
    )
    block_0 = NormalizedBlock(870000, "h870000", 1732600000, 1, [wp_tx])

    provider = FakeProvider(
        blocks={870000: block_0},
        outspends={("wp_live_1", 0): OutspendStatus(spent=True, spent_txid="exit_tx", spent_height=870001, next_address="bc1qexit0")},
    )
    sync = SyncService(provider=provider, repo=repo, initial_sync_blocks=1, enable_utxo_enrichment=True)
    res = await sync.sync_once()

    assert res["status"] == "ok"
    assert res["blocks_processed"] == 1
    assert res["whirlpool_rounds"] == 1
    assert res["outspends_checked"] == 5

    overview = await repo.get_overview("whirlpool", now_ts=1732600100)
    assert overview["total_rounds"] == 1
    assert overview["unspent_coin_count"] == 4
    assert await repo.get_meta("btc_usd_price") == "95000.00"
