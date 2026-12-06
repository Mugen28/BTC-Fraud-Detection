"""Post-mix anonymity set metrics and Δ AMOUNT pin ranking math."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from statistics import median
from typing import Any

from app.detectors.base import OutputMetric
from app.ingestion.base import TxOutput


def compute_output_metrics(outputs: list[TxOutput]) -> list[OutputMetric]:
    """Calculate per-output anonymity set (equal-value count) and unique-amount flag."""
    counts = Counter(o.value_sats for o in outputs if o.value_sats > 0)
    return [
        OutputMetric(
            vout=o.vout,
            address=o.address,
            value_sats=o.value_sats,
            anon_set=counts.get(o.value_sats, 1) if o.value_sats > 0 else 1,
            is_unique_amount=(counts.get(o.value_sats, 0) == 1) if o.value_sats > 0 else False,
        )
        for o in outputs
    ]


def median_anon_set(metrics: list[OutputMetric]) -> float:
    """Return median anonymity set across positive-value outputs."""
    values = [m.anon_set for m in metrics if m.value_sats > 0]
    if not values:
        return 0.0
    return float(median(values))


@dataclass(frozen=True)
class RankedWithdrawal:
    """Withdrawal candidate scored against a pinned deposit."""

    round_txid: str
    vout: int
    address: str | None
    value_sats: int
    timestamp: int
    anon_set: int
    is_unique_amount: bool
    is_spent: bool
    exit_address: str | None
    exit_entity: str | None
    exit_category: str | None
    delta_amount_sats: int
    delta_amount_signed_sats: int
    delta_amount_pct: float
    delta_time_seconds: int
    is_close_amount: bool
    same_round: bool
    match_score: float


def rank_withdrawals_for_pin(
    pinned_value_sats: int,
    pinned_timestamp: int,
    pinned_round_txid: str,
    candidates: list[dict[str, Any]],
    close_pct_threshold: float = 0.02,
    time_scale_seconds: float = 3600.0,
) -> list[dict[str, Any]]:
    """Sort withdrawal rows by amount closeness (Δ AMOUNT) and timing proximity (Δ TIME).

    Lower match_score indicates a stronger lead. Close amount matches (<= 2% delta)
    are flagged with `is_close_amount=True` for green Δ AMOUNT highlighting.
    """
    denom = max(pinned_value_sats, 1)
    scored: list[dict[str, Any]] = []

    for row in candidates:
        val_out = int(row["value_sats"])
        ts_out = int(row["timestamp"])
        same_round = row["round_txid"] == pinned_round_txid

        signed_delta = val_out - pinned_value_sats
        abs_delta = abs(signed_delta)
        delta_pct = abs_delta / denom
        delta_time = abs(ts_out - pinned_timestamp)

        # Weight amount closeness heavily, then time proximity, preferring same round & unique outputs
        time_penalty = min(5.0, delta_time / max(time_scale_seconds, 1.0)) * 0.05
        round_penalty = 0.0 if same_round else 0.12
        uniqueness_bonus = -0.005 if row.get("is_unique_amount") else 0.0
        score = round(delta_pct + time_penalty + round_penalty + uniqueness_bonus, 6)

        enriched = dict(row)
        enriched.update(
            {
                "delta_amount_sats": abs_delta,
                "delta_amount_signed_sats": signed_delta,
                "delta_amount_pct": round(delta_pct * 100.0, 4),
                "delta_time_seconds": delta_time,
                "is_close_amount": delta_pct <= close_pct_threshold,
                "same_round": same_round,
                "match_score": score,
            }
        )
        scored.append(enriched)

    scored.sort(
        key=lambda r: (
            not r["same_round"],
            r["match_score"],
            r["delta_amount_sats"],
            r["delta_time_seconds"],
        )
    )
    return scored
