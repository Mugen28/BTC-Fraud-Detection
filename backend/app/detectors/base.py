"""Core detection result models for CoinJoin mixers."""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum


class MixerType(StrEnum):
    """Supported Phase-1 Bitcoin CoinJoin protocols."""

    WABISABI = "wabisabi"
    WHIRLPOOL = "whirlpool"


@dataclass(frozen=True)
class InputClassification:
    """Per-input metadata computed during detection."""

    vin: int
    is_remix: bool = False


@dataclass(frozen=True)
class OutputMetric:
    """Anonymity set and uniqueness metrics for a CoinJoin output."""

    vout: int
    address: str | None
    value_sats: int
    anon_set: int
    is_unique_amount: bool


@dataclass(frozen=True)
class DetectedRound:
    """A verified CoinJoin mixing round with computed metrics."""

    txid: str
    mixer_type: MixerType
    block_height: int
    block_hash: str
    timestamp: int
    pool_size_sats: int | None
    input_count: int
    output_count: int
    total_in_sats: int
    total_out_sats: int
    fee_sats: int
    median_anon_set: float
    unique_output_count: int
    confidence: float
    input_classifications: list[InputClassification] = field(default_factory=list)
    output_metrics: list[OutputMetric] = field(default_factory=list)
