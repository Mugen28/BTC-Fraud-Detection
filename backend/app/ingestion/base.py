"""Abstract blockchain ingestion interfaces and normalized transaction models."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field


@dataclass(frozen=True)
class TxInput:
    """Normalized transaction input UTXO reference."""

    vin: int
    prev_txid: str
    prev_vout: int
    address: str | None
    value_sats: int
    script_type: str = "unknown"
    is_coinbase: bool = False


@dataclass(frozen=True)
class TxOutput:
    """Normalized transaction output UTXO."""

    vout: int
    address: str | None
    value_sats: int
    script_type: str = "unknown"


@dataclass(frozen=True)
class NormalizedTx:
    """Normalized Bitcoin transaction independent of upstream data source."""

    txid: str
    block_height: int
    block_hash: str
    timestamp: int
    fee_sats: int
    vsize: int
    inputs: list[TxInput] = field(default_factory=list)
    outputs: list[TxOutput] = field(default_factory=list)

    @property
    def is_coinbase(self) -> bool:
        """Return True when transaction is a coinbase reward tx."""
        return any(inp.is_coinbase for inp in self.inputs)


@dataclass(frozen=True)
class NormalizedBlock:
    """Normalized Bitcoin block containing transactions."""

    height: int
    block_hash: str
    timestamp: int
    tx_count: int
    txs: list[NormalizedTx] = field(default_factory=list)


@dataclass(frozen=True)
class OutspendStatus:
    """Spent state of a transaction output."""

    spent: bool
    spent_txid: str | None = None
    spent_vin: int | None = None
    spent_height: int | None = None
    next_address: str | None = None


class BlockchainProvider(ABC):
    """Pluggable interface for Mempool/Esplora APIs and Bitcoin Core RPC."""

    name: str = "abstract"

    @abstractmethod
    async def get_tip_height(self) -> int:
        """Return current best blockchain height."""

    @abstractmethod
    async def get_block_at_height(self, height: int) -> NormalizedBlock:
        """Fetch full block and normalized transactions for a given height."""

    @abstractmethod
    async def get_outspend(self, txid: str, vout: int) -> OutspendStatus:
        """Check whether an output UTXO has been spent and where it moved."""

    @abstractmethod
    async def get_btc_usd_price(self) -> float:
        """Return current BTC/USD spot price (or 0.0 if unavailable)."""

    async def get_transaction(self, txid: str) -> NormalizedTx | None:
        """Fetch and normalize a single historical transaction by txid (optional)."""
        return None

    async def close(self) -> None:
        """Release underlying HTTP/RPC client resources."""
        return
