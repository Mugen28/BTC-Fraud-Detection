"""Bitcoin Core Full Node JSON-RPC ingestion provider."""

from __future__ import annotations

from typing import Any

import httpx

from app.ingestion.base import (
    BlockchainProvider,
    NormalizedBlock,
    NormalizedTx,
    OutspendStatus,
    TxInput,
    TxOutput,
)

SATOSHIS_PER_BTC = 100_000_000


def _btc_to_sats(value: float | str) -> int:
    return round(float(value) * SATOSHIS_PER_BTC)


class BitcoinRpcProvider(BlockchainProvider):
    """Pluggable adapter for a local or remote Bitcoin Core node (txindex=1 recommended)."""

    name = "bitcoin_rpc"

    def __init__(
        self,
        rpc_url: str = "http://127.0.0.1:8332",
        rpc_user: str = "bitcoin",
        rpc_password: str = "changeme",
        timeout_seconds: float = 30.0,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        self.rpc_url = rpc_url
        self._owns_client = client is None
        self._client = client or httpx.AsyncClient(
            auth=(rpc_user, rpc_password),
            timeout=timeout_seconds,
        )
        self._req_id = 0
        self._tx_cache: dict[str, dict[str, Any]] = {}

    async def close(self) -> None:
        if self._owns_client:
            await self._client.aclose()

    async def _rpc(self, method: str, params: list[Any] | None = None) -> Any:
        self._req_id += 1
        payload = {
            "jsonrpc": "2.0",
            "id": self._req_id,
            "method": method,
            "params": params or [],
        }
        resp = await self._client.post(self.rpc_url, json=payload)
        resp.raise_for_status()
        body = resp.json()
        if body.get("error"):
            raise RuntimeError(f"Bitcoin RPC error ({method}): {body['error']}")
        return body.get("result")

    async def get_tip_height(self) -> int:
        return int(await self._rpc("getblockcount"))

    async def get_block_at_height(self, height: int) -> NormalizedBlock:
        block_hash = str(await self._rpc("getblockhash", [height]))
        # verbosity=2 returns full decoded transactions; verbosity=3 includes prevouts on >=24.0
        block = await self._rpc("getblock", [block_hash, 2])
        timestamp = int(block.get("time", 0))
        raw_txs = block.get("tx") or []

        txs: list[NormalizedTx] = []
        for raw_tx in raw_txs:
            txs.append(await self._normalize_rpc_tx(raw_tx, height, block_hash, timestamp))

        return NormalizedBlock(
            height=height,
            block_hash=block_hash,
            timestamp=timestamp,
            tx_count=len(raw_txs),
            txs=txs,
        )

    async def get_outspend(self, txid: str, vout: int) -> OutspendStatus:
        # gettxout returns None if the UTXO is spent (or nonexistent)
        utxo = await self._rpc("gettxout", [txid, vout, False])
        return OutspendStatus(spent=utxo is None)

    async def get_btc_usd_price(self) -> float:
        return 0.0

    async def get_transaction(self, txid: str) -> NormalizedTx | None:
        clean = txid.strip()
        if not clean:
            return None
        try:
            raw = self._tx_cache.get(clean)
            if raw is None:
                raw = await self._rpc("getrawtransaction", [clean, True])
                if len(self._tx_cache) > 4096:
                    self._tx_cache.clear()
                self._tx_cache[clean] = raw
            return await self._normalize_rpc_tx(
                raw,
                block_height=0,
                block_hash=str(raw.get("blockhash") or ""),
                timestamp=int(raw.get("blocktime") or 0),
            )
        except (httpx.HTTPError, RuntimeError, ValueError):
            return None

    async def _get_prevout(self, prev_txid: str, prev_vout: int) -> tuple[str | None, int, str]:
        cached = self._tx_cache.get(prev_txid)
        if cached is None:
            cached = await self._rpc("getrawtransaction", [prev_txid, True])
            if len(self._tx_cache) > 4096:
                self._tx_cache.clear()
            self._tx_cache[prev_txid] = cached

        vouts = cached.get("vout") or []
        if prev_vout < len(vouts):
            out = vouts[prev_vout]
            spk = out.get("scriptPubKey") or {}
            addr = spk.get("address") or (spk.get("addresses") or [None])[0]
            return addr, _btc_to_sats(out.get("value", 0)), str(spk.get("type") or "unknown")
        return None, 0, "unknown"

    async def _normalize_rpc_tx(
        self,
        raw: dict[str, Any],
        block_height: int,
        block_hash: str,
        timestamp: int,
    ) -> NormalizedTx:
        inputs: list[TxInput] = []
        total_in = 0
        for idx, vin in enumerate(raw.get("vin") or []):
            if "coinbase" in vin:
                inputs.append(
                    TxInput(
                        vin=idx,
                        prev_txid="",
                        prev_vout=0,
                        address=None,
                        value_sats=0,
                        script_type="coinbase",
                        is_coinbase=True,
                    )
                )
                continue

            prev_txid = str(vin.get("txid") or "")
            prev_vout = int(vin.get("vout") or 0)
            prevout = vin.get("prevout")
            if isinstance(prevout, dict):
                spk = prevout.get("scriptPubKey") or {}
                addr = spk.get("address") or (spk.get("addresses") or [None])[0]
                val_sats = _btc_to_sats(prevout.get("value", 0))
                stype = str(spk.get("type") or "unknown")
            else:
                addr, val_sats, stype = await self._get_prevout(prev_txid, prev_vout)

            total_in += val_sats
            inputs.append(
                TxInput(
                    vin=idx,
                    prev_txid=prev_txid,
                    prev_vout=prev_vout,
                    address=addr,
                    value_sats=val_sats,
                    script_type=stype,
                    is_coinbase=False,
                )
            )

        outputs: list[TxOutput] = []
        total_out = 0
        for idx, vout in enumerate(raw.get("vout") or []):
            spk = vout.get("scriptPubKey") or {}
            addr = spk.get("address") or (spk.get("addresses") or [None])[0]
            val_sats = _btc_to_sats(vout.get("value", 0))
            total_out += val_sats
            outputs.append(
                TxOutput(
                    vout=idx,
                    address=addr,
                    value_sats=val_sats,
                    script_type=str(spk.get("type") or "unknown"),
                )
            )

        fee_sats = max(0, total_in - total_out) if total_in > 0 else 0
        return NormalizedTx(
            txid=str(raw.get("txid") or ""),
            block_height=block_height,
            block_hash=block_hash,
            timestamp=timestamp,
            fee_sats=fee_sats,
            vsize=int(raw.get("vsize") or raw.get("size") or 1),
            inputs=inputs,
            outputs=outputs,
        )
