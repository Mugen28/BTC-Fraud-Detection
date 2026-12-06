"""Protocol-agnostic CoinJoin & new-mixer discovery heuristics."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass

from app.detectors.wabisabi import WABISABI_DENOMINATIONS
from app.ingestion.base import NormalizedTx


@dataclass(frozen=True)
class CandidateRound:
    """A transaction matching generic CoinJoin fingerprints outside known Phase-1 rules."""

    txid: str
    candidate_kind: str
    block_height: int
    timestamp: int
    input_count: int
    output_count: int
    equal_denom_count: int
    equal_output_ratio: float
    top_denom_sats: int
    total_out_sats: int
    fee_sink_address: str | None
    confidence: float


class GenericCoinJoinCandidateDetector:
    """Discovers emerging CoinJoin protocols, forks, and JoinMarket rounds."""

    def __init__(
        self,
        min_inputs: int = 5,
        min_outputs: int = 5,
        min_equal_output_ratio: float = 0.40,
        max_address_reuse_ratio: float = 0.15,
    ) -> None:
        self.min_inputs = min_inputs
        self.min_outputs = min_outputs
        self.min_equal_output_ratio = min_equal_output_ratio
        self.max_address_reuse_ratio = max_address_reuse_ratio

    def detect(self, tx: NormalizedTx) -> CandidateRound | None:
        """Identify candidate CoinJoin rounds and extract potential coordinator fee sinks."""
        if tx.is_coinbase:
            return None

        n_in = len(tx.inputs)
        spendable = [o for o in tx.outputs if o.value_sats > 0 and o.script_type != "nulldata"]
        n_out = len(spendable)
        if n_in < self.min_inputs or n_out < self.min_outputs:
            return None

        out_addrs = [o.address for o in spendable if o.address is not None]
        if len(out_addrs) < self.min_outputs:
            return None

        reuse_ratio = 1.0 - (len(set(out_addrs)) / len(out_addrs))
        if reuse_ratio > self.max_address_reuse_ratio:
            return None

        in_addrs = {i.address for i in tx.inputs if i.address is not None}
        if (len(in_addrs & set(out_addrs)) / len(out_addrs)) > self.max_address_reuse_ratio:
            return None

        counts = Counter(o.value_sats for o in spendable)
        repeated = [(val, cnt) for val, cnt in counts.items() if cnt >= 2]
        if not repeated:
            return None

        repeated.sort(key=lambda item: (-item[1], -item[0]))
        top_denom_sats, top_count = repeated[0]
        if len(repeated) == 1 and top_count < 3:
            return None

        equal_outputs_total = sum(cnt for _, cnt in repeated)
        equal_ratio = equal_outputs_total / n_out
        if equal_ratio < self.min_equal_output_ratio:
            return None

        std_ratio = sum(1 for o in spendable if o.value_sats in WABISABI_DENOMINATIONS) / n_out
        if len(repeated) == 1 and top_count >= 3 and n_out >= top_count * 1.5:
            kind = "joinmarket_candidate"
        elif len(repeated) >= 2 and std_ratio >= 0.50:
            kind = "wabisabi_fork_candidate"
        else:
            kind = "equal_output_coinjoin_candidate"

        total_out = sum(o.value_sats for o in spendable)
        # Candidate coordinator fee sink: smallest unique output (< 3% of total out and < 0.01 BTC)
        fee_sink_address: str | None = None
        unique_small = [
            o
            for o in spendable
            if counts[o.value_sats] == 1
            and o.address is not None
            and o.value_sats <= 1_000_000
            and o.value_sats < total_out * 0.03
        ]
        if unique_small:
            fee_sink_address = min(unique_small, key=lambda o: o.value_sats).address

        confidence = round(min(0.95, 0.55 + 0.35 * equal_ratio + 0.05 * min(2, len(repeated))), 4)
        return CandidateRound(
            txid=tx.txid,
            candidate_kind=kind,
            block_height=tx.block_height,
            timestamp=tx.timestamp,
            input_count=n_in,
            output_count=n_out,
            equal_denom_count=len(repeated),
            equal_output_ratio=round(equal_ratio, 4),
            top_denom_sats=top_denom_sats,
            total_out_sats=total_out,
            fee_sink_address=fee_sink_address,
            confidence=confidence,
        )
