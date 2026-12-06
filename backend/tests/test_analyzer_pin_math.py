"""Unit tests for anonymity set math and Δ AMOUNT pin ranking."""

from app.detectors.analyzer import compute_output_metrics, median_anon_set, rank_withdrawals_for_pin
from app.ingestion.base import TxOutput


def test_compute_output_metrics_and_median() -> None:
    outputs = [
        TxOutput(0, "a0", 100_000, "v0_p2wpkh"),
        TxOutput(1, "a1", 100_000, "v0_p2wpkh"),
        TxOutput(2, "a2", 100_000, "v0_p2wpkh"),
        TxOutput(3, "a3", 50_000, "v0_p2wpkh"),
        TxOutput(4, "a4", 50_000, "v0_p2wpkh"),
        TxOutput(5, "a5", 17_777, "v0_p2wpkh"),  # unique
    ]
    metrics = compute_output_metrics(outputs)
    assert [m.anon_set for m in metrics] == [3, 3, 3, 2, 2, 1]
    assert [m.is_unique_amount for m in metrics] == [False, False, False, False, False, True]
    assert median_anon_set(metrics) == 2.5


def test_rank_withdrawals_for_pin_prioritizes_close_delta_amount_and_time() -> None:
    candidates = [
        {
            "round_txid": "round_1",
            "vout": 0,
            "address": "bc1qfar",
            "value_sats": 500_000,
            "timestamp": 1700000000,
            "anon_set": 10,
            "is_unique_amount": 0,
            "is_spent": 0,
            "exit_address": None,
            "exit_entity": None,
            "exit_category": None,
        },
        {
            "round_txid": "round_1",
            "vout": 1,
            "address": "bc1qclose",
            "value_sats": 995_000,  # within 0.5% of 1_000_000
            "timestamp": 1700000000,
            "anon_set": 1,
            "is_unique_amount": 1,
            "is_spent": 1,
            "exit_address": "bc1qex",
            "exit_entity": "Binance",
            "exit_category": "exchange",
        },
        {
            "round_txid": "round_2",
            "vout": 0,
            "address": "bc1qother_round",
            "value_sats": 998_000,
            "timestamp": 1700007200,  # 2h later, different round
            "anon_set": 5,
            "is_unique_amount": 0,
            "is_spent": 0,
            "exit_address": None,
            "exit_entity": None,
            "exit_category": None,
        },
    ]

    ranked = rank_withdrawals_for_pin(
        pinned_value_sats=1_000_000,
        pinned_timestamp=1700000000,
        pinned_round_txid="round_1",
        candidates=candidates,
    )

    assert ranked[0]["address"] == "bc1qclose"
    assert ranked[0]["is_close_amount"] is True
    assert ranked[0]["delta_amount_sats"] == 5_000
    assert ranked[0]["same_round"] is True

    # round_1 far amount should still rank ahead of cross-round or wait: let's check order
    far_row = next(r for r in ranked if r["address"] == "bc1qfar")
    assert far_row["is_close_amount"] is False

    other_row = next(r for r in ranked if r["address"] == "bc1qother_round")
    assert other_row["same_round"] is False
    assert other_row["is_close_amount"] is True
    assert other_row["delta_time_seconds"] == 7200
