"""Mempool.space / Blockstream Esplora async blockchain provider."""

from __future__ import annotations

import asyncio
import logging
import time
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

logger = logging.getLogger(__name__)


class MempoolEsploraProvider(BlockchainProvider):
    """Async provider talking to Mempool.space or Blockstream Esplora REST APIs."""

    def __init__(
        self,
        base_url: str = "https://mempool.space/api",
        fallback_url: str | None = "https://blockstream.info/api",
        request_delay_seconds: float = 0.25,
        timeout_seconds: float = 20.0,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.fallback_url = fallback_url.rstrip("/") if fallback_url else None
        self.name = "mempool" if "mempool" in self.base_url else "esplora"
        self._delay = request_delay_seconds
        self._lock = asyncio.Lock()
        self._last_request_ts = 0.0
        self._tx_cache: dict[str, NormalizedTx] = {}
        self._owns_client = client is None
        self._client = client or httpx.AsyncClient(
            timeout=timeout_seconds,
            headers={"User-Agent": "bitcoin-mixer-intel/0.1"},
        )

    async def close(self) -> None:
        if self._owns_client:
            await self._client.aclose()

    async def _get_json(self, path: str) -> Any:
        text = await self._get_text(path)
        import json

        return json.loads(text)

    async def _get_text(self, path: str) -> str:
        bases = [self.base_url]
        if self.fallback_url and self.fallback_url != self.base_url:
            bases.append(self.fallback_url)

        last_err: Exception | None = None
        for base in bases:
            url = f"{base}{path}"
            for attempt in range(3):
                async with self._lock:
                    now = time.monotonic()
                    wait = self._delay - (now - self._last_request_ts)
                    if wait > 0:
                        await asyncio.sleep(wait)
                    self._last_request_ts = time.monotonic()

                try:
                    resp = await self._client.get(url)
                    if resp.status_code == 429:
                        backoff = 1.5 * (attempt + 1)
                        logger.warning("Rate-limited on %s; sleeping %.1fs", url, backoff)
                        await asyncio.sleep(backoff)
                        continue
                    resp.raise_for_status()
                    return resp.text
                except httpx.HTTPError as exc:
                    last_err = exc
                    if attempt < 2:
                        await asyncio.sleep(0.5 * (attempt + 1))
        assert last_err is not None
        raise last_err

    async def get_tip_height(self) -> int:
        raw = await self._get_text("/blocks/tip/height")
        return int(raw.strip())

    async def get_block_at_height(self, height: int) -> NormalizedBlock:
        block_hash = (await self._get_text(f"/block-height/{height}")).strip()
        meta = await self._get_json(f"/block/{block_hash}")
        tx_count = int(meta.get("tx_count", 0))
        timestamp = int(meta.get("timestamp", 0))

        txs: list[NormalizedTx] = []
        start_index = 0
        while start_index < tx_count:
            page = await self._get_json(f"/block/{block_hash}/txs/{start_index}")
            if not page:
                break
            for raw_tx in page:
                txs.append(self._normalize_tx(raw_tx, height, block_hash, timestamp))
            start_index += len(page)
            if len(page) < 25:
                break

        return NormalizedBlock(
            height=height,
            block_hash=block_hash,
            timestamp=timestamp,
            tx_count=tx_count,
            txs=txs,
        )

    async def get_outspend(self, txid: str, vout: int) -> OutspendStatus:
        data = await self._get_json(f"/tx/{txid}/outspend/{vout}")
        spent = bool(data.get("spent", False))
        if not spent:
            return OutspendStatus(spent=False)

        spent_txid = data.get("txid")
        spent_vin = data.get("vin")
        status_obj = data.get("status") or {}
        spent_height = status_obj.get("block_height")
        next_address: str | None = None

        if spent_txid:
            try:
                spent_tx = await self._get_json(f"/tx/{spent_txid}")
                vouts = spent_tx.get("vout") or []
                if vouts:
                    # Prefer largest output address as primary forward hop heuristic
                    best_out = max(vouts, key=lambda o: o.get("value", 0))
                    next_address = best_out.get("scriptpubkey_address")
            except httpx.HTTPError:
                next_address = None

        return OutspendStatus(
            spent=True,
            spent_txid=spent_txid,
            spent_vin=spent_vin,
            spent_height=spent_height,
            next_address=next_address,
        )

    async def get_btc_usd_price(self) -> float:
        try:
            async with self._lock:
                now = time.monotonic()
                wait = self._delay - (now - self._last_request_ts)
                if wait > 0:
                    await asyncio.sleep(wait)
                self._last_request_ts = time.monotonic()
            resp = await self._client.get(f"{self.base_url}/v1/prices")
            resp.raise_for_status()
            data = resp.json()
            return float(data.get("USD", 0.0))
        except (httpx.HTTPError, ValueError, TypeError):
            return 0.0

    async def get_transaction(self, txid: str) -> NormalizedTx | None:
        clean = txid.strip()
        if not clean:
            return None
        cached = self._tx_cache.get(clean)
        if cached is not None:
            return cached
        try:
            raw = await self._get_json(f"/tx/{clean}")
        except httpx.HTTPError:
            return None
        if not isinstance(raw, dict) or not raw.get("txid"):
            return None
        status = raw.get("status") or {}
        height = int(status.get("block_height") or 0)
        bhash = str(status.get("block_hash") or "")
        ts = int(status.get("block_time") or 0)
        normalized = self._normalize_tx(raw, height, bhash, ts)
        if len(self._tx_cache) >= 1024:
            self._tx_cache.clear()
        self._tx_cache[clean] = normalized
        return normalized

    @staticmethod
    def _normalize_tx(
        raw: dict[str, Any],
        block_height: int,
        block_hash: str,
        block_ts: int,
    ) -> NormalizedTx:
        status = raw.get("status") or {}
        ts = int(status.get("block_time") or block_ts or 0)
        weight = int(raw.get("weight") or 0)
        vsize = max(1, (weight + 3) // 4) if weight else int(raw.get("size") or 1)

        inputs: list[TxInput] = []
        for idx, vin in enumerate(raw.get("vin") or []):
            prevout = vin.get("prevout") or {}
            inputs.append(
                TxInput(
                    vin=idx,
                    prev_txid=str(vin.get("txid") or ""),
                    prev_vout=int(vin.get("vout") or 0),
                    address=prevout.get("scriptpubkey_address"),
                    value_sats=int(prevout.get("value") or 0),
                    script_type=str(prevout.get("scriptpubkey_type") or "unknown"),
                    is_coinbase=bool(vin.get("is_coinbase", False)),
                )
            )

        outputs: list[TxOutput] = []
        for idx, vout in enumerate(raw.get("vout") or []):
            outputs.append(
                TxOutput(
                    vout=idx,
                    address=vout.get("scriptpubkey_address"),
                    value_sats=int(vout.get("value") or 0),
                    script_type=str(vout.get("scriptpubkey_type") or "unknown"),
                )
            )

        return NormalizedTx(
            txid=str(raw.get("txid") or ""),
            block_height=block_height,
            block_hash=block_hash,
            timestamp=ts,
            fee_sats=int(raw.get("fee") or 0),
            vsize=vsize,
            inputs=inputs,
            outputs=outputs,
        )
