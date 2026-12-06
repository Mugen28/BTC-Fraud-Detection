"""Samourai Whirlpool CoinJoin detector (5-in / 5-out fixed pools)."""

from __future__ import annotations

from app.detectors.analyzer import compute_output_metrics, median_anon_set
from app.detectors.base import DetectedRound, InputClassification, MixerType
from app.ingestion.base import NormalizedTx

WHIRLPOOL_POOL_SATS: tuple[int, ...] = (
    50_000_000,  # 0.5 BTC
    5_000_000,   # 0.05 BTC
    1_000_000,   # 0.01 BTC
    100_000,     # 0.001 BTC
)


class WhirlpoolDetector:
    """Detects Samourai Whirlpool CoinJoin transactions and classifies Premix vs Remix inputs."""

    def detect(self, tx: NormalizedTx) -> DetectedRound | None:
        """Return DetectedRound if tx matches Whirlpool 5x5 structure, else None."""
        if tx.is_coinbase:
            return None
        if len(tx.inputs) != 5 or len(tx.outputs) != 5:
            return None

        out_values = {o.value_sats for o in tx.outputs}
        if len(out_values) != 1:
            return None

        pool_size = next(iter(out_values))
        if pool_size not in WHIRLPOOL_POOL_SATS:
            return None

        out_addrs = [o.address for o in tx.outputs]
        if any(a is None for a in out_addrs) or len(set(out_addrs)) != 5:
            return None

        in_addrs = {i.address for i in tx.inputs if i.address is not None}
        if in_addrs & set(out_addrs):
            return None

        max_input_allowed = pool_size + max(150_000, int(pool_size * 0.25))
        classifications: list[InputClassification] = []
        remix_count = 0
        premix_count = 0

        for inp in tx.inputs:
            if inp.value_sats < pool_size or inp.value_sats > max_input_allowed:
                return None
            is_remix = inp.value_sats == pool_size
            if is_remix:
                remix_count += 1
            else:
                premix_count += 1
            classifications.append(InputClassification(vin=inp.vin, is_remix=is_remix))

        metrics = compute_output_metrics(tx.outputs)
        total_in = sum(i.value_sats for i in tx.inputs)
        total_out = sum(o.value_sats for o in tx.outputs)
        confidence = 0.98 if (remix_count >= 1 and premix_count >= 1) else 0.90

        return DetectedRound(
            txid=tx.txid,
            mixer_type=MixerType.WHIRLPOOL,
            block_height=tx.block_height,
            block_hash=tx.block_hash,
            timestamp=tx.timestamp,
            pool_size_sats=pool_size,
            input_count=len(tx.inputs),
            output_count=len(tx.outputs),
            total_in_sats=total_in,
            total_out_sats=total_out,
            fee_sats=tx.fee_sats if tx.fee_sats > 0 else max(0, total_in - total_out),
            median_anon_set=median_anon_set(metrics),
            unique_output_count=sum(1 for m in metrics if m.is_unique_amount),
            confidence=confidence,
            input_classifications=classifications,
            output_metrics=metrics,
        )
