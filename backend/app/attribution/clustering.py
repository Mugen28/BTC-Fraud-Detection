"""Conservative Common-Input-Ownership Heuristic (CIOH) co-spend clustering."""

from __future__ import annotations

from typing import Any

from app.db.repository import MixerRepository
from app.ingestion.base import NormalizedBlock, NormalizedTx


def infer_same_family_change_output(
    tx: NormalizedTx,
    input_label: dict[str, Any],
) -> tuple[str, str] | None:
    """Conservative 1-in/2-out change heuristic adapted from AML_Real CLUSTERING spec.

    Requires distinct spendable outputs of unequal value (no equal-output CoinJoin ambiguity)
    where exactly ONE output matches the input's non-unknown script_type.
    """
    if tx.is_coinbase or len(tx.inputs) != 1:
        return None
    inp = tx.inputs[0]
    in_addr = inp.address
    in_script = (inp.script_type or "").strip().lower()
    if not in_addr or not in_script or in_script == "unknown":
        return None

    spendable = [o for o in tx.outputs if o.value_sats > 0 and o.address]
    if len(spendable) != 2:
        return None
    out_a, out_b = spendable[0], spendable[1]
    if not out_a.address or not out_b.address:
        return None
    if out_a.address == out_b.address or out_a.address == in_addr or out_b.address == in_addr:
        return None
    # Suppress equal-output collaborative transactions
    if out_a.value_sats == out_b.value_sats:
        return None

    sa = (out_a.script_type or "").strip().lower()
    sb = (out_b.script_type or "").strip().lower()
    if sa in ("", "unknown") or sb in ("", "unknown"):
        return None

    match_a = sa == in_script
    match_b = sb == in_script
    if match_a == match_b:
        return None

    change_addr = out_a.address if match_a else out_b.address
    return change_addr, str(input_label["address"])


class CoSpendClusterer:
    """Expands known flagged entities via co-spent inputs and conservative change heuristics."""

    def __init__(self, repo: MixerRepository, max_inputs_per_tx: int = 80) -> None:
        self.repo = repo
        self.max_inputs_per_tx = max_inputs_per_tx

    async def expand_block(
        self,
        block: NormalizedBlock,
        coinjoin_txids: set[str],
    ) -> int:
        """Propagate flagged labels across non-CoinJoin co-spent inputs & 1-in/2-out change outputs.

        Strictly skips any CoinJoin or candidate CoinJoin txids to avoid cross-user contamination.
        """
        non_cj_txs = [
            tx
            for tx in block.txs
            if not tx.is_coinbase and tx.txid not in coinjoin_txids
        ]
        co_spend_txs = [
            tx
            for tx in non_cj_txs
            if 2 <= len({inp.address for inp in tx.inputs if inp.address}) <= self.max_inputs_per_tx
        ]
        single_in_txs = [tx for tx in non_cj_txs if len(tx.inputs) == 1]

        all_addrs = sorted(
            {
                *(inp.address for tx in co_spend_txs for inp in tx.inputs if inp.address),
                *(inp.address for tx in single_in_txs for inp in tx.inputs if inp.address),
                *(
                    out.address
                    for tx in single_in_txs
                    for out in tx.outputs
                    if out.address
                ),
            }
        )
        if not all_addrs:
            return 0

        known_map = await self.repo.get_labels_by_addresses(all_addrs)
        if not known_map:
            return 0

        new_labels: list[dict[str, Any]] = []
        seen_new: set[str] = set()

        for tx in co_spend_txs:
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

        for tx in single_in_txs:
            in_addr = tx.inputs[0].address
            if not in_addr or in_addr not in known_map:
                continue
            anchor = known_map[in_addr]
            if not bool(anchor.get("is_flagged")):
                continue
            inferred = infer_same_family_change_output(tx, anchor)
            if inferred is None:
                continue
            change_addr, src_addr = inferred
            if change_addr in known_map or change_addr in seen_new:
                continue
            seen_new.add(change_addr)
            new_labels.append(
                {
                    "address": change_addr,
                    "entity_name": anchor["entity_name"],
                    "category": anchor["category"],
                    "source": "heuristic/change_candidate",
                    "confidence": "heuristic",
                    "is_flagged": True,
                    "notes": f"Same-script-family change from {src_addr} in tx {tx.txid[:16]}...",
                }
            )

        return await self.repo.upsert_labels(new_labels)
