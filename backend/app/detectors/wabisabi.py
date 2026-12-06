"""Wasabi CoinJoin (WabiSabi / Wasabi 2.x) detector with false-positive guards."""

from __future__ import annotations

from collections import Counter

from app.detectors.analyzer import compute_output_metrics, median_anon_set
from app.detectors.base import DetectedRound, InputClassification, MixerType
from app.detectors.whirlpool import WHIRLPOOL_POOL_SATS
from app.ingestion.base import NormalizedTx

# Known Wasabi coordinator fee collector addresses (from GraphSense wasabi_collector.yaml)
WASABI_FEE_COLLECTORS = frozenset(
    {
        "bc1qs604c7jv6amk4cxqlnvuxv26hv3e48cds4m0ew",
        "bc1qa24tsgchvuxsaccp8vrnkfd85hrcpafg20kmjw",
    }
)

MODERN_SCRIPT_TYPES = frozenset(
    {
        "v0_p2wpkh",
        "v1_p2tr",
        "witness_v0_keyhash",
        "witness_v1_taproot",
        "p2wpkh",
        "p2tr",
        "unknown",
    }
)


def build_wabisabi_denominations(
    min_sats: int = 5_000,
    max_sats: int = 100_000_000_000,
) -> frozenset[int]:
    """Generate official WalletWasabi DenominationBuilder output values in satoshis.

    Union of {1*2^i, 1*3^i, 2*3^i, 1*10^i, 2*10^i, 5*10^i} within [min_sats, max_sats].
    """
    denoms: set[int] = set()
    for base, multipliers in ((2, (1,)), (3, (1, 2)), (10, (1, 2, 5))):
        for mult in multipliers:
            power = 1
            while True:
                val = mult * power
                if val > max_sats:
                    break
                if val >= min_sats:
                    denoms.add(val)
                power *= base
    return frozenset(denoms)


WABISABI_DENOMINATIONS: frozenset[int] = build_wabisabi_denominations()


class WabiSabiDetector:
    """Detects Wasabi 2.x WabiSabi CoinJoin rounds with crocs-muni false-positive filtering."""

    def __init__(
        self,
        min_inputs: int = 15,
        min_outputs: int = 20,
        min_std_denom_ratio: float = 0.65,
        min_shared_output_ratio: float = 0.50,
        max_address_reuse_ratio: float = 0.15,
    ) -> None:
        self.min_inputs = min_inputs
        self.min_outputs = min_outputs
        self.min_std_denom_ratio = min_std_denom_ratio
        self.min_shared_output_ratio = min_shared_output_ratio
        self.max_address_reuse_ratio = max_address_reuse_ratio

    def detect(self, tx: NormalizedTx) -> DetectedRound | None:
        """Return DetectedRound if tx matches WabiSabi topology & denomination distribution."""
        if tx.is_coinbase:
            return None

        n_in = len(tx.inputs)
        n_out = len(tx.outputs)
        if n_in < self.min_inputs or n_out < self.min_outputs:
            return None

        # Exclude 5x5 Whirlpool rounds explicitly
        if (
            n_in == 5
            and n_out == 5
            and len({o.value_sats for o in tx.outputs}) == 1
            and tx.outputs[0].value_sats in WHIRLPOOL_POOL_SATS
        ):
            return None

        spendable_outputs = [o for o in tx.outputs if o.value_sats > 0 and o.script_type != "nulldata"]
        if len(spendable_outputs) < self.min_outputs:
            return None

        # Guard 1: Address reuse & input-output overlap (filters exchange batch payouts)
        out_addrs = [o.address for o in spendable_outputs if o.address is not None]
        if len(out_addrs) < self.min_outputs:
            return None
        reuse_ratio = 1.0 - (len(set(out_addrs)) / len(out_addrs))
        if reuse_ratio > self.max_address_reuse_ratio:
            return None

        in_addrs = {i.address for i in tx.inputs if i.address is not None}
        overlap_ratio = len(in_addrs & set(out_addrs)) / len(out_addrs)
        if overlap_ratio > self.max_address_reuse_ratio:
            return None

        # Guard 2: Modern SegWit / Taproot profile check
        modern_out_count = sum(1 for o in spendable_outputs if o.script_type in MODERN_SCRIPT_TYPES)
        if (modern_out_count / len(spendable_outputs)) < 0.60:
            return None

        # Heuristic 1: Standard WabiSabi denomination coverage
        std_denom_count = sum(1 for o in spendable_outputs if o.value_sats in WABISABI_DENOMINATIONS)
        std_denom_ratio = std_denom_count / len(spendable_outputs)
        if std_denom_ratio < self.min_std_denom_ratio:
            return None

        # Heuristic 2: Multiple repeated output denominations (anonymity sets)
        counts = Counter(o.value_sats for o in spendable_outputs)
        repeated_denoms = [val for val, c in counts.items() if c >= 2]
        if len(repeated_denoms) < 3:
            return None

        shared_outputs = sum(c for c in counts.values() if c >= 2)
        shared_ratio = shared_outputs / len(spendable_outputs)
        if shared_ratio < self.min_shared_output_ratio:
            return None

        metrics = compute_output_metrics(tx.outputs)
        total_in = sum(i.value_sats for i in tx.inputs)
        total_out = sum(o.value_sats for o in tx.outputs)

        # Confidence scoring
        confidence = 0.72 + 0.18 * min(1.0, std_denom_ratio) + 0.08 * min(1.0, shared_ratio)
        if any(a in WASABI_FEE_COLLECTORS for a in out_addrs):
            confidence = min(0.99, confidence + 0.05)

        # Heuristic remix classification: input value is a standard WabiSabi denomination
        classifications = [
            InputClassification(vin=inp.vin, is_remix=inp.value_sats in WABISABI_DENOMINATIONS)
            for inp in tx.inputs
        ]

        return DetectedRound(
            txid=tx.txid,
            mixer_type=MixerType.WABISABI,
            block_height=tx.block_height,
            block_hash=tx.block_hash,
            timestamp=tx.timestamp,
            pool_size_sats=None,
            input_count=n_in,
            output_count=n_out,
            total_in_sats=total_in,
            total_out_sats=total_out,
            fee_sats=tx.fee_sats if tx.fee_sats > 0 else max(0, total_in - total_out),
            median_anon_set=median_anon_set(metrics),
            unique_output_count=sum(1 for m in metrics if m.is_unique_amount),
            confidence=round(min(0.99, confidence), 4),
            input_classifications=classifications,
            output_metrics=metrics,
        )
