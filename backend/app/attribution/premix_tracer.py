"""Bounded backward Pre-Mix Provenance tracer for CoinJoin deposit inputs."""

from __future__ import annotations

import json
import logging
import time
from typing import Any

from app.db.repository import MixerRepository
from app.detectors import GenericCoinJoinCandidateDetector, WabiSabiDetector, WhirlpoolDetector
from app.ingestion.base import BlockchainProvider, NormalizedTx

logger = logging.getLogger(__name__)

PREMIX_CHECK_TTL_SECONDS = 24 * 3600
MAX_PREMIX_OUTPUTS_PER_HOP = 15
MAX_PREMIX_INPUTS_FOR_HOP2 = 6
DUST_LIMIT_SATS = 546


def is_peel_step_tx(tx: NormalizedTx) -> bool:
    """Return True when tx matches AML_Real's 1-in / 2-out >=4x peel-step pattern."""
    if tx.is_coinbase or len(tx.inputs) != 1:
        return False
    spendable = [o for o in tx.outputs if o.value_sats > DUST_LIMIT_SATS]
    if len(spendable) != 2:
        return False
    hi = max(spendable[0].value_sats, spendable[1].value_sats)
    lo = min(spendable[0].value_sats, spendable[1].value_sats)
    return lo > 0 and hi >= 4 * lo


class PreMixProvenanceTracer:
    """Trace 1-2 ancestor hops behind CoinJoin inputs to detect indirect flagged inflows."""

    def __init__(
        self,
        repo: MixerRepository,
        provider: BlockchainProvider,
        max_hops: int = 2,
    ) -> None:
        self.repo = repo
        self.provider = provider
        self.max_hops = max(1, min(max_hops, 2))
        self.whirlpool = WhirlpoolDetector()
        self.wabisabi = WabiSabiDetector()
        self.generic = GenericCoinJoinCandidateDetector()

    def _is_unsafe_hop_tx(self, tx: NormalizedTx) -> bool:
        """Avoid propagating taint across prior CoinJoin mixes or batch exchange payouts."""
        if tx.is_coinbase:
            return True
        spendable_outputs = [o for o in tx.outputs if o.value_sats > 0]
        if len(spendable_outputs) > MAX_PREMIX_OUTPUTS_PER_HOP:
            return True
        if self.whirlpool.detect(tx) is not None or self.wabisabi.detect(tx) is not None:
            return True
        return self.generic.detect(tx) is not None

    async def _load_checked_map(self, now: int) -> dict[str, int]:
        raw = await self.repo.get_meta("premix_checked_txids")
        if not raw:
            return {}
        try:
            data = json.loads(raw)
        except ValueError:
            return {}
        if not isinstance(data, dict):
            return {}
        cutoff = now - PREMIX_CHECK_TTL_SECONDS
        return {
            str(k): int(v)
            for k, v in data.items()
            if isinstance(v, (int, float)) and int(v) >= cutoff
        }

    async def _save_checked_map(self, checked: dict[str, int]) -> None:
        if len(checked) > 2000:
            top = sorted(checked.items(), key=lambda kv: kv[1], reverse=True)[:2000]
            checked = dict(top)
        await self.repo.set_meta("premix_checked_txids", json.dumps(checked))

    async def _find_flagged_ancestor(
        self,
        prev_txid: str,
    ) -> tuple[int, dict[str, Any], str] | None:
        """Walk up to max_hops backward and return (hop_depth, label_row, src_addr) if unique."""
        hop1_tx = await self.provider.get_transaction(prev_txid)
        if hop1_tx is None or self._is_unsafe_hop_tx(hop1_tx):
            return None

        hop1_addrs = [inp.address for inp in hop1_tx.inputs if inp.address]
        hop1_labels = await self.repo.get_labels_by_addresses(hop1_addrs)
        flagged_h1 = [
            (addr, hop1_labels[addr])
            for addr in hop1_addrs
            if addr in hop1_labels and int(hop1_labels[addr].get("is_flagged", 0)) == 1
        ]
        if flagged_h1:
            entities = {(row["entity_name"], row["category"]) for _, row in flagged_h1}
            if len(entities) == 1:
                src_addr, label_row = flagged_h1[0]
                return 1, label_row, src_addr
            return None

        if self.max_hops < 2 or len(hop1_tx.inputs) > MAX_PREMIX_INPUTS_FOR_HOP2:
            return None

        peel_chain = is_peel_step_tx(hop1_tx)
        hop2_matches: list[tuple[str, dict[str, Any]]] = []
        seen_gp: set[str] = set()
        for inp in hop1_tx.inputs:
            if not inp.prev_txid or inp.prev_txid in seen_gp:
                continue
            seen_gp.add(inp.prev_txid)
            hop2_tx = await self.provider.get_transaction(inp.prev_txid)
            if hop2_tx is None or self._is_unsafe_hop_tx(hop2_tx):
                continue
            hop2_addrs = [gi.address for gi in hop2_tx.inputs if gi.address]
            hop2_labels = await self.repo.get_labels_by_addresses(hop2_addrs)
            for addr in hop2_addrs:
                row = hop2_labels.get(addr)
                if row and int(row.get("is_flagged", 0)) == 1:
                    hop2_matches.append((addr, row))

        if hop2_matches:
            entities = {(row["entity_name"], row["category"]) for _, row in hop2_matches}
            if len(entities) == 1:
                src_addr, label_row = hop2_matches[0]
                hop_tag = 2
                if peel_chain and is_peel_step_tx(hop2_tx):  # pragma: no cover - peel refinement
                    hop_tag = 2
                return hop_tag, label_row, src_addr

        return None

    async def trace_recent_inputs(
        self,
        limit: int = 10,
        force: bool = False,
    ) -> dict[str, Any]:
        """Inspect recent unflagged CoinJoin inputs and propagate 1-2 hop flagged ancestry."""
        now = int(time.time())
        candidates = await self.repo.get_unflagged_round_inputs_for_premix(limit=max(limit * 4, 40))
        if not candidates:
            return {"status": "nothing_to_trace", "checked": 0, "propagated": 0}

        checked_map = await self._load_checked_map(now)
        selected = (
            candidates[:limit]
            if force
            else [row for row in candidates if row["prev_txid"] not in checked_map][:limit]
        )
        if not selected:
            return {"status": "nothing_to_trace", "checked": 0, "propagated": 0}

        new_labels: list[dict[str, Any]] = []
        checked_count = 0

        for row in selected:
            addr = str(row["address"])
            prev_txid = str(row["prev_txid"])
            checked_count += 1
            match = await self._find_flagged_ancestor(prev_txid)
            if match is not None:
                hop_depth, ancestor_label, src_addr = match
                new_labels.append(
                    {
                        "address": addr,
                        "entity_name": str(ancestor_label["entity_name"]),
                        "category": str(ancestor_label["category"]),
                        "source": f"premix/{hop_depth}hop",
                        "confidence": "heuristic",
                        "is_flagged": True,
                        "notes": (
                            f"Pre-mix {hop_depth}-hop provenance from {src_addr[:14]}... "
                            f"via {prev_txid[:14]}..."
                        ),
                    }
                )
            checked_map[prev_txid] = now

        await self._save_checked_map(checked_map)
        saved = await self.repo.upsert_labels(new_labels) if new_labels else 0
        if saved:
            logger.info("Pre-mix tracer propagated %d flagged deposit attribution(s)", saved)
        return {
            "status": "ok",
            "checked": checked_count,
            "propagated": saved,
        }
