"""Shared pytest fixtures for backend unit and integration tests."""

from __future__ import annotations

from pathlib import Path

import pytest

from app.db.repository import MixerRepository
from app.ingestion.base import NormalizedTx, TxInput, TxOutput


def make_tx(
    txid: str = "tx_default",
    inputs: list[tuple[str, int, int, str]] | None = None,
    outputs: list[tuple[str, int, str]] | None = None,
    block_height: int = 870000,
    timestamp: int = 1732600000,
    fee_sats: int = 1000,
) -> NormalizedTx:
    """Helper to construct NormalizedTx quickly in tests."""
    tx_inputs = [
        TxInput(
            vin=idx,
            prev_txid=f"prev_{idx}",
            prev_vout=0,
            address=addr,
            value_sats=val,
            script_type=stype,
            is_coinbase=False,
        )
        for idx, (addr, val, _, stype) in enumerate(inputs or [])
    ]
    tx_outputs = [
        TxOutput(
            vout=idx,
            address=addr,
            value_sats=val,
            script_type=stype,
        )
        for idx, (addr, val, stype) in enumerate(outputs or [])
    ]
    return NormalizedTx(
        txid=txid,
        block_height=block_height,
        block_hash="0000000000000000000abc",
        timestamp=timestamp,
        fee_sats=fee_sats,
        vsize=400,
        inputs=tx_inputs,
        outputs=tx_outputs,
    )


@pytest.fixture
async def repo(tmp_path: Path) -> MixerRepository:
    """Provide a connected temporary SQLite MixerRepository."""
    db_file = tmp_path / "test_mixer.db"
    repository = MixerRepository(db_file)
    await repository.connect()
    yield repository
    await repository.close()
