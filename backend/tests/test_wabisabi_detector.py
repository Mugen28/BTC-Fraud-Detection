"""Unit tests for Wasabi WabiSabi CoinJoin detector and false-positive guards."""

from app.detectors import WABISABI_DENOMINATIONS, MixerType, WabiSabiDetector
from app.detectors.wabisabi import WASABI_FEE_COLLECTORS
from tests.conftest import make_tx


def test_denomination_builder_includes_expected_powers() -> None:
    # Powers of 2, 3, 2*3, 10, 2*10, 5*10
    assert 8192 in WABISABI_DENOMINATIONS      # 2^13
    assert 59049 in WABISABI_DENOMINATIONS     # 3^10
    assert 118098 in WABISABI_DENOMINATIONS    # 2 * 3^10
    assert 100_000 in WABISABI_DENOMINATIONS   # 10^5
    assert 200_000 in WABISABI_DENOMINATIONS   # 2 * 10^5
    assert 500_000 in WABISABI_DENOMINATIONS   # 5 * 10^5
    assert 1000 not in WABISABI_DENOMINATIONS  # below 5000 min


def test_detects_wabisabi_round_and_computes_unique_outputs() -> None:
    detector = WabiSabiDetector()
    inputs = [(f"bc1qin{i}", 100_000 + (i % 3) * 50_000, 0, "v0_p2wpkh") for i in range(18)]

    # 24 outputs: repeated standard denominations + 2 unique non-standard amounts (change)
    outputs = (
        [(f"bc1qa_{i}", 100_000, "v0_p2wpkh") for i in range(8)]
        + [(f"bc1qb_{i}", 50_000, "v0_p2wpkh") for i in range(8)]
        + [(f"bc1qc_{i}", 20_000, "v1_p2tr") for i in range(6)]
        + [("bc1quniq0", 73_421, "v0_p2wpkh"), ("bc1quniq1", 19_877, "v1_p2tr")]
    )
    tx = make_tx(txid="wabisabi_round_1", inputs=inputs, outputs=outputs)

    result = detector.detect(tx)
    assert result is not None
    assert result.mixer_type == MixerType.WABISABI
    assert result.input_count == 18
    assert result.output_count == 24
    assert result.unique_output_count == 2
    assert result.median_anon_set == 8.0


def test_boosts_confidence_when_wasabi_fee_collector_present() -> None:
    detector = WabiSabiDetector()
    collector = next(iter(WASABI_FEE_COLLECTORS))
    inputs = [(f"bc1qin{i}", 100_000, 0, "v0_p2wpkh") for i in range(16)]
    outputs = (
        [(f"bc1qa_{i}", 100_000, "v0_p2wpkh") for i in range(7)]
        + [(f"bc1qb_{i}", 50_000, "v0_p2wpkh") for i in range(7)]
        + [(f"bc1qc_{i}", 20_000, "v0_p2wpkh") for i in range(6)]
        + [(collector, 13_337, "v0_p2wpkh")]
    )
    tx = make_tx(txid="wabisabi_fee", inputs=inputs, outputs=outputs)
    result = detector.detect(tx)
    assert result is not None
    assert result.confidence >= 0.95


def test_rejects_exchange_batch_payout_with_address_reuse_or_random_amounts() -> None:
    detector = WabiSabiDetector()
    inputs = [(f"bc1qhot{i % 2}", 5_000_000, 0, "v0_p2wpkh") for i in range(16)]

    # Random non-standard payout amounts (false positive check)
    outputs_random = [(f"bc1quser_{i}", 42_100 + i * 137, "v0_p2wpkh") for i in range(25)]
    assert detector.detect(make_tx(txid="batch_random", inputs=inputs, outputs=outputs_random)) is None

    # Standard amounts but heavy address reuse (>15%)
    outputs_reuse = [
        ("bc1qsame_dest", 100_000, "v0_p2wpkh") for _ in range(10)
    ] + [(f"bc1qu_{i}", 50_000, "v0_p2wpkh") for i in range(15)]
    assert detector.detect(make_tx(txid="batch_reuse", inputs=inputs, outputs=outputs_reuse)) is None
