"""Integration tests for MixerRepository persistence and analytics queries."""

from app.db import MixerRepository
from app.detectors import WhirlpoolDetector
from tests.conftest import make_tx


async def test_repository_persists_round_labels_and_queries(repo: MixerRepository) -> None:
    detector = WhirlpoolDetector()
    pool = 1_000_000
    tx = make_tx(
        txid="wp_round_repo",
        inputs=[
            ("bc1qhacker", pool + 2000, 0, "v0_p2wpkh"),
            ("bc1qin1", pool, 0, "v0_p2wpkh"),
            ("bc1qin2", pool, 0, "v0_p2wpkh"),
            ("bc1qin3", pool + 1000, 0, "v0_p2wpkh"),
            ("bc1qin4", pool, 0, "v0_p2wpkh"),
        ],
        outputs=[(f"bc1qout{i}", pool, "v0_p2wpkh") for i in range(5)],
        timestamp=1732600000,
    )
    detected = detector.detect(tx)
    assert detected is not None

    await repo.record_block(870000, "0000h", 1732600000, 1)
    await repo.save_detected_round(detected, tx)
    await repo.upsert_labels(
        [
            {
                "address": "bc1qhacker",
                "entity_name": "Bitget Hacker",
                "category": "hack",
                "source": "test",
                "is_flagged": True,
            },
            {
                "address": "bc1qbinance_hot",
                "entity_name": "Binance",
                "category": "exchange",
                "source": "test",
                "is_flagged": False,
            },
        ]
    )

    # Mark one output as spent to Binance and one spent to a fresh unlabeled address
    await repo.update_output_outspend("wp_round_repo", 0, "exit_tx_0", 870002, "bc1qbinance_hot")
    await repo.update_output_outspend("wp_round_repo", 1, "exit_tx_1", 870003, "bc1qfresh_wallet")

    overview = await repo.get_overview("whirlpool", now_ts=1732600500)
    assert overview["total_rounds"] == 1
    assert overview["unspent_coin_count"] == 3
    assert overview["unspent_mixed_sats"] == 3 * pool
    assert overview["flagged_entity_count"] == 1

    flagged = await repo.get_flagged_entries("whirlpool")
    assert len(flagged) == 1
    assert flagged[0]["entity_name"] == "Bitget Hacker"
    assert flagged[0]["total_sats"] == pool + 2000
    assert flagged[0]["first_seen_ts"] == 1732600000
    assert flagged[0]["last_seen_ts"] == 1732600000

    # Verify audit timestamps on rounds, outputs, and labels
    rounds = await repo.list_rounds("whirlpool")
    assert rounds[0]["indexed_at"] > 0

    withdrawals = await repo.list_withdrawals("whirlpool")
    spent_w = next(w for w in withdrawals if w["is_spent"])
    assert spent_w["spent_at"] > 0

    labels = await repo.list_labels(search="Bitget")
    assert labels[0]["created_at"] > 0
    assert labels[0]["updated_at"] >= labels[0]["created_at"]

    exits = await repo.get_exit_breakdown("whirlpool")
    assert exits["spent_total_sats"] == 2 * pool
    buckets = {b["bucket"]: b for b in exits["buckets"]}
    assert buckets["exchange"]["total_sats"] == pool
    assert buckets["fresh_unlabeled"]["total_sats"] == pool
    assert buckets["unspent"]["total_sats"] == 3 * pool
