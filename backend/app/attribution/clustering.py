"""Conservative Common-Input-Ownership Heuristic (CIOH) co-spend clustering."""

from __future__ import annotations

from typing import Any

from app.db.repository import MixerRepository
from app.ingestion.base import NormalizedBlock


class CoSpendClusterer:
    """Expands known flagged entities via co-spent inputs in non-CoinJoin transactions."""

    def __init__(self, repo: MixerRepository, max_inputs_per_tx: int = 80) -> None:
        self.repo = repo
        self.max_inputs_per_tx = max_inputs_per_tx

    async def expand_block(
        self,
        block: NormalizedBlock,
        coinjoin_txids: set[str],
    ) -> int:
        """Propagate flagged labels across co-spent inputs of standard transactions.

        Strictly skips any CoinJoin or candidate CoinJoin txids to avoid cross-user contamination.
        """
        candidate_txs = [
            tx
            for tx in block.txs
            if not tx.is_coinbase
            and tx.txid not in coinjoin_txids
            and 2 <= len({inp.address for inp in tx.inputs if inp.address}) <= self.max_inputs_per_tx
        ]
        if not candidate_txs:
            return 0

        all_addrs = sorted(
            {inp.address for tx in candidate_txs for inp in tx.inputs if inp.address}
        )
        known_map = await self.repo.get_labels_by_addresses(all_addrs)
        if not known_map:
            return 0

        new_labels: list[dict[str, Any]] = []
        seen_new: set[str] = set()

        for tx in candidate_txs:
            tx_addrs = sorted({inp.address for inp in tx.inputs if inp.address})
            flagged_anchors = [
                known_map[a]
                for a in tx_addrs
                if a in known_map and bool(known_map[a].get("is_flagged"))
            ]
            if not flagged_anchors:
                continue

            # Only propagate if all flagged anchors in the tx agree on the same entity
            entities = {a["entity_name"] for a in flagged_anchors}
            if len(entities) != 1:
                continue
            anchor = flagged_anchors[0]

            for addr in tx_addrs:
                if addr in known_map or addr in seen_new:
                    continue
                seen_new.add(addr)
                new_labels.append(
                    {
                        "address": addr,
                        "entity_name": anchor["entity_name"],
                        "category": anchor["category"],
                        "source": "heuristic/cioh",
                        "confidence": "heuristic_cioh",
                        "is_flagged": True,
                        "notes": f"Co-spent with {anchor['address']} in tx {tx.txid[:16]}...",
                    }
                )

        return await self.repo.upsert_labels(new_labels)
