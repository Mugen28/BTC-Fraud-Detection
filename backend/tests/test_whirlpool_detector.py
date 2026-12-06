"""Unit tests for Samourai Whirlpool CoinJoin detector."""

from app.detectors import MixerType, WhirlpoolDetector
from app.ingestion.base import NormalizedTx, TxInput, TxOutput
from tests.conftest import make_tx


def test_detects_valid_whirlpool_001_btc_mix_with_premix_and_remix() -> None:
    detector = WhirlpoolDetector()
    pool = 1_000_000  # 0.01 BTC
    tx = make_tx(
        txid="whirlpool_001",
        inputs=[
            ("bc1qin0", pool, 0, "v0_p2wpkh"),           # remix
            ("bc1qin1", pool, 0, "v0_p2wpkh"),           # remix
            ("bc1qin2", pool + 3_500, 0, "v0_p2wpkh"),   # premix
            ("bc1qin3", pool + 5_000, 0, "v0_p2wpkh"),   # premix
            ("bc1qin4", pool + 2_200, 0, "v0_p2wpkh"),   # premix
        ],
        outputs=[
            ("bc1qout0", pool, "v0_p2wpkh"),
            ("bc1qout1", pool, "v0_p2wpkh"),
            ("bc1qout2", pool, "v0_p2wpkh"),
            ("bc1qout3", pool, "v0_p2wpkh"),
            ("bc1qout4", pool, "v0_p2wpkh"),
        ],
    )

    result = detector.detect(tx)
    assert result is not None
    assert result.mixer_type == MixerType.WHIRLPOOL
    assert result.pool_size_sats == pool
    assert result.median_anon_set == 5.0
    assert result.unique_output_count == 0
    assert result.confidence == 0.98
    assert [c.is_remix for c in result.input_classifications] == [True, True, False, False, False]


def test_rejects_non_pool_denomination_or_wrong_arity() -> None:
    detector = WhirlpoolDetector()
    tx_bad_amount = make_tx(
        txid="bad_pool",
        inputs=[(f"bc1qin{i}", 2_000_000, 0, "v0_p2wpkh") for i in range(5)],
        outputs=[(f"bc1qout{i}", 2_000_000, "v0_p2wpkh") for i in range(5)],
    )
    assert detector.detect(tx_bad_amount) is None

    tx_wrong_count = make_tx(
        txid="wrong_count",
        inputs=[(f"bc1qin{i}", 1_000_000, 0, "v0_p2wpkh") for i in range(4)],
        outputs=[(f"bc1qout{i}", 1_000_000, "v0_p2wpkh") for i in range(5)],
    )
    assert detector.detect(tx_wrong_count) is None


def test_rejects_address_reuse_and_coinbase() -> None:
    detector = WhirlpoolDetector()
    pool = 5_000_000
    tx_reuse = make_tx(
        txid="reuse",
        inputs=[(f"bc1qin{i}", pool, 0, "v0_p2wpkh") for i in range(5)],
        outputs=[
            ("bc1qin0", pool, "v0_p2wpkh"),  # overlaps with input
            ("bc1qout1", pool, "v0_p2wpkh"),
            ("bc1qout2", pool, "v0_p2wpkh"),
            ("bc1qout3", pool, "v0_p2wpkh"),
            ("bc1qout4", pool, "v0_p2wpkh"),
        ],
    )
    assert detector.detect(tx_reuse) is None

    coinbase = NormalizedTx(
        txid="cb",
        block_height=1,
        block_hash="h",
        timestamp=1,
        fee_sats=0,
        vsize=100,
        inputs=[TxInput(0, "", 0, None, 0, "coinbase", is_coinbase=True)],
        outputs=[TxOutput(0, "bc1qout0", 1_000_000, "v0_p2wpkh")],
    )
    assert detector.detect(coinbase) is None
