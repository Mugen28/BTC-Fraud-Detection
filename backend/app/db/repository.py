"""Async SQLite repository encapsulating all mixer intelligence queries."""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

import aiosqlite

from app.db.schema import SCHEMA_SQL
from app.detectors.base import DetectedRound
from app.detectors.discovery import CandidateRound
from app.ingestion.base import NormalizedTx


class MixerRepository:
    """Data access layer for rounds, UTXO flows, labels, and sync checkpoints."""

    def __init__(self, db_path: Path | str) -> None:
        self.db_path = Path(db_path)
        self._conn: aiosqlite.Connection | None = None

    async def connect(self) -> None:
        """Open connection, ensure parent directory exists, and apply schema."""
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._conn = await aiosqlite.connect(self.db_path)
        self._conn.row_factory = aiosqlite.Row
        await self._conn.executescript(SCHEMA_SQL)
        await self._ensure_timestamp_columns()
        await self._conn.commit()

    async def _ensure_timestamp_columns(self) -> None:
        """Idempotently add audit timestamp columns to existing SQLite databases."""
        migrations = (
            ("mixer_rounds", "indexed_at", "INTEGER NOT NULL DEFAULT 0"),
            ("round_outputs", "spent_at", "INTEGER"),
            ("address_labels", "created_at", "INTEGER NOT NULL DEFAULT 0"),
            ("mixer_candidates", "discovered_at", "INTEGER NOT NULL DEFAULT 0"),
        )
        for table, column, col_def in migrations:
            async with self.conn.execute(f"PRAGMA table_info({table})") as cur:
                cols = {str(r["name"]) for r in await cur.fetchall()}
            if column not in cols:
                await self.conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_def}")

    async def close(self) -> None:
        """Close the SQLite connection."""
        if self._conn is not None:
            await self._conn.close()
            self._conn = None

    @property
    def conn(self) -> aiosqlite.Connection:
        if self._conn is None:
            raise RuntimeError("Repository is not connected")
        return self._conn

    async def set_meta(self, key: str, value: str) -> None:
        await self.conn.execute(
            """
            INSERT INTO sync_meta (key, value, updated_at)
            VALUES (?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
            """,
            (key, value, int(time.time())),
        )
        await self.conn.commit()

    async def get_meta(self, key: str) -> str | None:
        async with self.conn.execute("SELECT value FROM sync_meta WHERE key = ?", (key,)) as cur:
            row = await cur.fetchone()
            return str(row["value"]) if row else None

    async def record_block(self, height: int, block_hash: str, timestamp: int, tx_count: int) -> None:
        await self.conn.execute(
            """
            INSERT INTO blocks (height, block_hash, timestamp, tx_count, indexed_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(height) DO UPDATE SET
                block_hash = excluded.block_hash,
                timestamp = excluded.timestamp,
                tx_count = excluded.tx_count,
                indexed_at = excluded.indexed_at
            """,
            (height, block_hash, timestamp, tx_count, int(time.time())),
        )
        await self.conn.commit()

    async def get_highest_indexed_block(self) -> int | None:
        async with self.conn.execute("SELECT MAX(height) AS max_h FROM blocks") as cur:
            row = await cur.fetchone()
            return int(row["max_h"]) if row and row["max_h"] is not None else None

    async def get_lowest_indexed_block(self) -> int | None:
        async with self.conn.execute("SELECT MIN(height) AS min_h FROM blocks") as cur:
            row = await cur.fetchone()
            return int(row["min_h"]) if row and row["min_h"] is not None else None

    async def get_indexed_block_bounds(self) -> tuple[int | None, int | None, int]:
        async with self.conn.execute(
            "SELECT MIN(height) AS min_h, MAX(height) AS max_h, COUNT(*) AS cnt FROM blocks"
        ) as cur:
            row = await cur.fetchone()
            if not row:
                return None, None, 0
            min_h = int(row["min_h"]) if row["min_h"] is not None else None
            max_h = int(row["max_h"]) if row["max_h"] is not None else None
            return min_h, max_h, int(row["cnt"] or 0)

    async def is_block_indexed(self, height: int) -> bool:
        async with self.conn.execute("SELECT 1 FROM blocks WHERE height = ?", (height,)) as cur:
            return (await cur.fetchone()) is not None

    async def save_detected_round(self, detected: DetectedRound, tx: NormalizedTx) -> None:
        """Persist a detected CoinJoin round with all its inputs and output metrics."""
        now_ts = int(time.time())
        await self.conn.execute(
            """
            INSERT INTO mixer_rounds (
                txid, mixer_type, block_height, block_hash, timestamp,
                pool_size_sats, input_count, output_count,
                total_in_sats, total_out_sats, fee_sats,
                median_anon_set, unique_output_count, confidence, indexed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(txid) DO UPDATE SET
                median_anon_set = excluded.median_anon_set,
                unique_output_count = excluded.unique_output_count,
                confidence = excluded.confidence
            """,
            (
                detected.txid,
                str(detected.mixer_type),
                detected.block_height,
                detected.block_hash,
                detected.timestamp,
                detected.pool_size_sats,
                detected.input_count,
                detected.output_count,
                detected.total_in_sats,
                detected.total_out_sats,
                detected.fee_sats,
                detected.median_anon_set,
                detected.unique_output_count,
                detected.confidence,
                now_ts,
            ),
        )

        remix_map = {c.vin: int(c.is_remix) for c in detected.input_classifications}
        await self.conn.executemany(
            """
            INSERT INTO round_inputs (
                round_txid, vin, prev_txid, prev_vout, address, value_sats, is_remix, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(round_txid, vin) DO UPDATE SET
                address = excluded.address,
                value_sats = excluded.value_sats,
                is_remix = excluded.is_remix
            """,
            [
                (
                    detected.txid,
                    inp.vin,
                    inp.prev_txid,
                    inp.prev_vout,
                    inp.address,
                    inp.value_sats,
                    remix_map.get(inp.vin, 0),
                    detected.timestamp,
                )
                for inp in tx.inputs
            ],
        )

        await self.conn.executemany(
            """
            INSERT INTO round_outputs (
                round_txid, vout, address, value_sats, anon_set, is_unique_amount, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(round_txid, vout) DO UPDATE SET
                anon_set = excluded.anon_set,
                is_unique_amount = excluded.is_unique_amount
            """,
            [
                (
                    detected.txid,
                    m.vout,
                    m.address,
                    m.value_sats,
                    m.anon_set,
                    int(m.is_unique_amount),
                    detected.timestamp,
                )
                for m in detected.output_metrics
            ],
        )
        await self.conn.commit()

    async def mark_spent_inputs_from_block_txs(self, txs: list[NormalizedTx]) -> int:
        """Update existing round_outputs if any input in a new block spends them."""
        updates: list[tuple[str, int, int, str | None, str, int]] = []
        for tx in txs:
            if tx.is_coinbase:
                continue
            primary_exit = None
            if tx.outputs:
                best_out = max(tx.outputs, key=lambda o: o.value_sats)
                primary_exit = best_out.address
            for inp in tx.inputs:
                if inp.prev_txid:
                    updates.append(
                        (tx.txid, tx.block_height, tx.timestamp, primary_exit, inp.prev_txid, inp.prev_vout)
                    )

        if not updates:
            return 0

        cur = await self.conn.executemany(
            """
            UPDATE round_outputs
            SET is_spent = 1,
                spent_txid = ?,
                spent_height = ?,
                spent_at = ?,
                exit_address = COALESCE(?, exit_address)
            WHERE round_txid = ? AND vout = ? AND is_spent = 0
            """,
            updates,
        )
        await self.conn.commit()
        return cur.rowcount

    async def record_postmix_consolidations_from_txs(
        self,
        txs: list[NormalizedTx],
        coinjoin_txids: set[str],
    ) -> int:
        """Detect non-CoinJoin txs consolidating >=2 distinct post-mix CoinJoin outputs."""
        outpoints: list[tuple[str, int]] = []
        tx_by_id: dict[str, NormalizedTx] = {}
        for tx in txs:
            if tx.is_coinbase or tx.txid in coinjoin_txids or len(tx.inputs) < 2:
                continue
            tx_by_id[tx.txid] = tx
            for inp in tx.inputs:
                if inp.prev_txid:
                    outpoints.append((inp.prev_txid, inp.prev_vout))
        if not outpoints:
            return 0

        # Resolve which inputs correspond to tracked CoinJoin outputs
        matched: dict[tuple[str, int], tuple[str, int]] = {}
        for i in range(0, len(outpoints), 150):
            chunk = outpoints[i : i + 150]
            cond = " OR ".join("(ro.round_txid = ? AND ro.vout = ?)" for _ in chunk)
            params: list[Any] = []
            for rtx, rv in chunk:
                params.extend([rtx, rv])
            async with self.conn.execute(
                f"""
                SELECT ro.round_txid, ro.vout, ro.value_sats, mr.mixer_type
                FROM round_outputs ro
                JOIN mixer_rounds mr ON mr.txid = ro.round_txid
                WHERE {cond}
                """,
                params,
            ) as cur:
                for row in await cur.fetchall():
                    matched[(str(row["round_txid"]), int(row["vout"]))] = (
                        str(row["mixer_type"]),
                        int(row["value_sats"]),
                    )

        if not matched:
            return 0

        now_ts = int(time.time())
        inserts: list[tuple[Any, ...]] = []
        for spend_txid, tx in tx_by_id.items():
            hits = [
                (inp.prev_txid, *matched[(inp.prev_txid, inp.prev_vout)])
                for inp in tx.inputs
                if (inp.prev_txid, inp.prev_vout) in matched
            ]
            if len(hits) < 2:
                continue
            round_txids = sorted({h[0] for h in hits})
            mixer_type = hits[0][1]
            total_sats = sum(h[2] for h in hits)
            dest_addr = None
            if tx.outputs:
                best = max(tx.outputs, key=lambda o: o.value_sats)
                dest_addr = best.address
            inserts.append(
                (
                    spend_txid,
                    mixer_type,
                    tx.block_height,
                    tx.timestamp,
                    len(hits),
                    json.dumps(round_txids),
                    total_sats,
                    dest_addr,
                    now_ts,
                )
            )

        if not inserts:
            return 0

        await self.conn.executemany(
            """
            INSERT INTO postmix_consolidations (
                spend_txid, mixer_type, block_height, timestamp,
                consolidated_input_count, round_txids_json, total_sats,
                destination_address, detected_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(spend_txid) DO NOTHING
            """,
            inserts,
        )
        await self.conn.commit()
        return len(inserts)

    async def list_postmix_consolidations(
        self,
        mixer_type: str,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        """List detected post-mix consolidation spends that weaken CoinJoin anonymity."""
        async with self.conn.execute(
            """
            SELECT
                pc.spend_txid, pc.mixer_type, pc.block_height, pc.timestamp,
                pc.consolidated_input_count, pc.round_txids_json,
                pc.total_sats, pc.destination_address, pc.detected_at,
                al.entity_name AS destination_entity,
                al.category AS destination_category
            FROM postmix_consolidations pc
            LEFT JOIN address_labels al ON al.address = pc.destination_address
            WHERE pc.mixer_type = ?
            ORDER BY pc.timestamp DESC
            LIMIT ?
            """,
            (mixer_type, limit),
        ) as cur:
            rows = [dict(r) for r in await cur.fetchall()]
            for row in rows:
                try:
                    row["round_txids"] = json.loads(row.pop("round_txids_json", "[]"))
                except ValueError:
                    row["round_txids"] = []
            return rows

    async def get_unspent_outputs_for_check(self, limit: int = 100) -> list[dict[str, Any]]:
        async with self.conn.execute(
            """
            SELECT round_txid, vout, address, value_sats
            FROM round_outputs
            WHERE is_spent = 0 AND value_sats > 0
            ORDER BY timestamp DESC
            LIMIT ?
            """,
            (limit,),
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]

    async def update_output_outspend(
        self,
        round_txid: str,
        vout: int,
        spent_txid: str | None,
        spent_height: int | None,
        exit_address: str | None,
        spent_at: int | None = None,
    ) -> None:
        await self.conn.execute(
            """
            UPDATE round_outputs
            SET is_spent = 1,
                spent_txid = ?,
                spent_height = ?,
                spent_at = COALESCE(?, spent_at),
                exit_address = ?
            WHERE round_txid = ? AND vout = ?
            """,
            (spent_txid, spent_height, spent_at or int(time.time()), exit_address, round_txid, vout),
        )
        await self.conn.commit()

    async def upsert_labels(self, labels: list[dict[str, Any]]) -> int:
        if not labels:
            return 0
        now = int(time.time())
        rows = [
            (
                item["address"].strip(),
                item["entity_name"].strip(),
                item["category"].strip().lower(),
                item["source"].strip(),
                item.get("confidence", "community"),
                int(bool(item.get("is_flagged", False))),
                item.get("notes"),
                now,
                now,
            )
            for item in labels
            if item.get("address")
        ]
        await self.conn.executemany(
            """
            INSERT INTO address_labels (
                address, entity_name, category, source, confidence, is_flagged, notes, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(address) DO UPDATE SET
                entity_name = excluded.entity_name,
                category = excluded.category,
                source = excluded.source,
                confidence = excluded.confidence,
                is_flagged = MAX(address_labels.is_flagged, excluded.is_flagged),
                notes = COALESCE(excluded.notes, address_labels.notes),
                created_at = CASE
                    WHEN address_labels.created_at = 0 THEN excluded.created_at
                    ELSE address_labels.created_at
                END,
                updated_at = excluded.updated_at
            """,
            rows,
        )
        await self.conn.commit()
        return len(rows)

    async def set_label_flagged(self, address: str, is_flagged: bool) -> bool:
        """Explicitly set or clear the is_flagged bit on an existing address label."""
        cur = await self.conn.execute(
            "UPDATE address_labels SET is_flagged = ?, updated_at = ? WHERE address = ?",
            (int(bool(is_flagged)), int(time.time()), address.strip()),
        )
        await self.conn.commit()
        return cur.rowcount > 0

    async def delete_label(self, address: str) -> bool:
        cur = await self.conn.execute("DELETE FROM address_labels WHERE address = ?", (address.strip(),))
        await self.conn.commit()
        return cur.rowcount > 0

    async def list_labels(
        self,
        search: str | None = None,
        flagged_only: bool = False,
        category: str | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        clauses: list[str] = []
        params: list[Any] = []
        if flagged_only:
            clauses.append("is_flagged = 1")
        if category:
            clauses.append("category = ?")
            params.append(category.lower())
        if search:
            clauses.append("(address LIKE ? OR entity_name LIKE ? OR category LIKE ?)")
            q = f"%{search}%"
            params.extend([q, q, q])
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        params.extend([limit, offset])
        async with self.conn.execute(
            f"""
            SELECT
                address, entity_name, category, source, confidence, is_flagged, notes,
                CASE WHEN created_at = 0 THEN updated_at ELSE created_at END AS created_at,
                updated_at
            FROM address_labels
            {where}
            ORDER BY is_flagged DESC, updated_at DESC
            LIMIT ? OFFSET ?
            """,
            params,
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]

    async def count_labels(self) -> int:
        async with self.conn.execute("SELECT COUNT(*) AS cnt FROM address_labels") as cur:
            row = await cur.fetchone()
            return int(row["cnt"]) if row else 0

    async def get_labels_by_addresses(self, addresses: list[str]) -> dict[str, dict[str, Any]]:
        """Batch-fetch address_labels rows keyed by address."""
        clean = [a.strip() for a in dict.fromkeys(addresses) if a and a.strip()]
        if not clean:
            return {}
        result: dict[str, dict[str, Any]] = {}
        for i in range(0, len(clean), 200):
            chunk = clean[i : i + 200]
            placeholders = ",".join("?" for _ in chunk)
            async with self.conn.execute(
                f"SELECT * FROM address_labels WHERE address IN ({placeholders})",
                chunk,
            ) as cur:
                for row in await cur.fetchall():
                    result[str(row["address"])] = dict(row)
        return result

    async def get_unlabeled_round_addresses(self, limit: int = 50) -> list[str]:
        """Return recent input, output, or exit addresses from rounds missing attribution."""
        async with self.conn.execute(
            """
            SELECT addr FROM (
                SELECT ri.address AS addr, ri.timestamp AS ts FROM round_inputs ri
                UNION ALL
                SELECT ro.exit_address AS addr, ro.timestamp AS ts FROM round_outputs ro
                UNION ALL
                SELECT ro.address AS addr, ro.timestamp AS ts FROM round_outputs ro
            ) sub
            LEFT JOIN address_labels al ON al.address = sub.addr
            WHERE sub.addr IS NOT NULL AND al.address IS NULL
            GROUP BY sub.addr
            ORDER BY MAX(sub.ts) DESC
            LIMIT ?
            """,
            (limit,),
        ) as cur:
            return [str(r["addr"]) for r in await cur.fetchall()]

    async def get_unflagged_round_inputs_for_premix(self, limit: int = 40) -> list[dict[str, Any]]:
        """Return recent unflagged CoinJoin deposit inputs eligible for 1-2 hop pre-mix tracing."""
        async with self.conn.execute(
            """
            SELECT
                ri.round_txid,
                ri.vin,
                ri.prev_txid,
                ri.address,
                MAX(ri.timestamp) AS timestamp
            FROM round_inputs ri
            LEFT JOIN address_labels al ON al.address = ri.address
            WHERE ri.address IS NOT NULL
              AND ri.prev_txid IS NOT NULL
              AND ri.prev_txid != ''
              AND COALESCE(al.is_flagged, 0) = 0
            GROUP BY ri.address, ri.prev_txid
            ORDER BY MAX(ri.timestamp) DESC
            LIMIT ?
            """,
            (limit,),
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]

    async def save_mixer_candidate(self, candidate: CandidateRound) -> None:
        """Persist a newly discovered CoinJoin / mixer candidate transaction."""
        now_ts = int(time.time())
        await self.conn.execute(
            """
            INSERT INTO mixer_candidates (
                txid, candidate_kind, block_height, timestamp,
                input_count, output_count, equal_denom_count, equal_output_ratio,
                top_denom_sats, total_out_sats, fee_sink_address, confidence, discovered_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(txid) DO UPDATE SET
                candidate_kind = excluded.candidate_kind,
                equal_output_ratio = excluded.equal_output_ratio,
                confidence = excluded.confidence
            """,
            (
                candidate.txid,
                candidate.candidate_kind,
                candidate.block_height,
                candidate.timestamp,
                candidate.input_count,
                candidate.output_count,
                candidate.equal_denom_count,
                candidate.equal_output_ratio,
                candidate.top_denom_sats,
                candidate.total_out_sats,
                candidate.fee_sink_address,
                candidate.confidence,
                now_ts,
            ),
        )
        await self.conn.commit()

    async def list_mixer_candidates(
        self,
        kind: str | None = None,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        clauses = ["1=1"]
        params: list[Any] = []
        if kind:
            clauses.append("candidate_kind = ?")
            params.append(kind)
        params.append(limit)
        async with self.conn.execute(
            f"""
            SELECT * FROM mixer_candidates
            WHERE {' AND '.join(clauses)}
            ORDER BY timestamp DESC, confidence DESC
            LIMIT ?
            """,
            params,
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]

    async def get_discovered_coordinators(self, min_rounds: int = 2) -> list[dict[str, Any]]:
        """Aggregate recurring candidate fee-sink addresses indicating a coordinator."""
        async with self.conn.execute(
            """
            SELECT
                mc.fee_sink_address AS address,
                mc.candidate_kind,
                COUNT(*) AS round_count,
                SUM(mc.total_out_sats) AS total_volume_sats,
                MAX(mc.timestamp) AS last_seen_ts,
                al.entity_name,
                al.category
            FROM mixer_candidates mc
            LEFT JOIN address_labels al ON al.address = mc.fee_sink_address
            WHERE mc.fee_sink_address IS NOT NULL
            GROUP BY mc.fee_sink_address, mc.candidate_kind
            HAVING COUNT(*) >= ?
            ORDER BY round_count DESC, total_volume_sats DESC
            """,
            (min_rounds,),
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]

    async def get_overview(self, mixer_type: str, now_ts: int | None = None) -> dict[str, Any]:
        """Compute Arkham-style mixer KPI summary."""
        ref_ts = now_ts or int(time.time())
        ts_24h = ref_ts - 86400
        ts_30d = ref_ts - 30 * 86400

        async with self.conn.execute(
            """
            SELECT
                COUNT(*) AS total_rounds,
                COALESCE(SUM(CASE WHEN timestamp >= ? THEN 1 ELSE 0 END), 0) AS rounds_24h,
                COALESCE(SUM(CASE WHEN timestamp >= ? THEN 1 ELSE 0 END), 0) AS rounds_30d,
                COALESCE(SUM(total_in_sats), 0) AS total_in_sats,
                COALESCE(SUM(total_out_sats), 0) AS total_out_sats,
                COALESCE(SUM(CASE WHEN timestamp >= ? THEN total_in_sats ELSE 0 END), 0) AS in_24h_sats,
                COALESCE(SUM(CASE WHEN timestamp >= ? THEN total_out_sats ELSE 0 END), 0) AS out_24h_sats,
                COALESCE(SUM(CASE WHEN timestamp >= ? THEN total_in_sats ELSE 0 END), 0) AS in_30d_sats,
                COALESCE(SUM(CASE WHEN timestamp >= ? THEN total_out_sats ELSE 0 END), 0) AS out_30d_sats,
                COALESCE(AVG(median_anon_set), 0.0) AS avg_median_anon_set,
                COALESCE(AVG(input_count), 0.0) AS avg_inputs_per_round,
                COALESCE(AVG(output_count), 0.0) AS avg_outputs_per_round,
                COALESCE(SUM(unique_output_count), 0) AS total_unique_outputs,
                COALESCE(SUM(output_count), 0) AS total_outputs
            FROM mixer_rounds
            WHERE mixer_type = ?
            """,
            (ts_24h, ts_30d, ts_24h, ts_24h, ts_30d, ts_30d, mixer_type),
        ) as cur:
            round_row = dict(await cur.fetchone() or {})

        async with self.conn.execute(
            """
            SELECT
                COUNT(*) AS unspent_coin_count,
                COALESCE(SUM(ro.value_sats), 0) AS unspent_sats
            FROM round_outputs ro
            JOIN mixer_rounds mr ON mr.txid = ro.round_txid
            WHERE mr.mixer_type = ? AND ro.is_spent = 0 AND ro.value_sats > 0
            """,
            (mixer_type,),
        ) as cur:
            unspent_row = dict(await cur.fetchone() or {})

        async with self.conn.execute(
            """
            SELECT COUNT(DISTINCT al.entity_name) AS flagged_entity_count
            FROM round_inputs ri
            JOIN mixer_rounds mr ON mr.txid = ri.round_txid
            JOIN address_labels al ON al.address = ri.address
            WHERE mr.mixer_type = ? AND al.is_flagged = 1
            """,
            (mixer_type,),
        ) as cur:
            flagged_row = dict(await cur.fetchone() or {})

        total_outputs = int(round_row.get("total_outputs") or 0)
        unique_outputs = int(round_row.get("total_unique_outputs") or 0)
        unique_pct = round((unique_outputs / total_outputs) * 100.0, 2) if total_outputs else 0.0

        return {
            "mixer_type": mixer_type,
            "unspent_mixed_sats": int(unspent_row.get("unspent_sats") or 0),
            "unspent_coin_count": int(unspent_row.get("unspent_coin_count") or 0),
            "total_rounds": int(round_row.get("total_rounds") or 0),
            "rounds_24h": int(round_row.get("rounds_24h") or 0),
            "rounds_30d": int(round_row.get("rounds_30d") or 0),
            "total_in_sats": int(round_row.get("total_in_sats") or 0),
            "total_out_sats": int(round_row.get("total_out_sats") or 0),
            "in_24h_sats": int(round_row.get("in_24h_sats") or 0),
            "out_24h_sats": int(round_row.get("out_24h_sats") or 0),
            "in_30d_sats": int(round_row.get("in_30d_sats") or 0),
            "out_30d_sats": int(round_row.get("out_30d_sats") or 0),
            "avg_median_anon_set": round(float(round_row.get("avg_median_anon_set") or 0.0), 1),
            "avg_inputs_per_round": round(float(round_row.get("avg_inputs_per_round") or 0.0), 1),
            "avg_outputs_per_round": round(float(round_row.get("avg_outputs_per_round") or 0.0), 1),
            "unique_output_pct": unique_pct,
            "flagged_entity_count": int(flagged_row.get("flagged_entity_count") or 0),
        }

    async def get_chart_series(
        self,
        mixer_type: str,
        bucket: str = "hour",
        start_ts: int | None = None,
        end_ts: int | None = None,
    ) -> list[dict[str, Any]]:
        bucket_secs = 3600 if bucket == "hour" else 86400
        clauses = ["mr.mixer_type = ?"]
        params: list[Any] = [bucket_secs, bucket_secs, mixer_type]
        if start_ts is not None:
            clauses.append("mr.timestamp >= ?")
            params.append(start_ts)
        if end_ts is not None:
            clauses.append("mr.timestamp <= ?")
            params.append(end_ts)

        where = " AND ".join(clauses)
        async with self.conn.execute(
            f"""
            SELECT
                (mr.timestamp / ?) * ? AS bucket_ts,
                COUNT(*) AS rounds_count,
                COALESCE(SUM(mr.total_in_sats), 0) AS volume_in_sats,
                COALESCE(SUM(mr.total_out_sats), 0) AS volume_out_sats,
                COALESCE(SUM(mr.output_count), 0) AS mixed_coins_count,
                COALESCE(AVG(mr.median_anon_set), 0.0) AS avg_anon_set
            FROM mixer_rounds mr
            WHERE {where}
            GROUP BY bucket_ts
            ORDER BY bucket_ts ASC
            """,
            params,
        ) as cur:
            rows = [dict(r) for r in await cur.fetchall()]

        # Add cumulative unspent mixed sats approximation across buckets
        running_sats = 0
        for row in rows:
            running_sats += int(row["volume_out_sats"])
            row["cumulative_mixed_sats"] = running_sats
        return rows

    async def list_rounds(
        self,
        mixer_type: str,
        start_ts: int | None = None,
        end_ts: int | None = None,
        search: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        clauses = ["mixer_type = ?"]
        params: list[Any] = [mixer_type]
        if start_ts is not None:
            clauses.append("timestamp >= ?")
            params.append(start_ts)
        if end_ts is not None:
            clauses.append("timestamp <= ?")
            params.append(end_ts)
        if search:
            clauses.append(
                "(txid LIKE ? OR EXISTS (SELECT 1 FROM round_inputs ri WHERE ri.round_txid = mixer_rounds.txid AND ri.address LIKE ?)"
                " OR EXISTS (SELECT 1 FROM round_outputs ro WHERE ro.round_txid = mixer_rounds.txid AND ro.address LIKE ?))"
            )
            q = f"%{search}%"
            params.extend([q, q, q])
        where = " AND ".join(clauses)
        params.extend([limit, offset])
        async with self.conn.execute(
            f"""
            SELECT * FROM mixer_rounds
            WHERE {where}
            ORDER BY timestamp DESC, block_height DESC
            LIMIT ? OFFSET ?
            """,
            params,
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]

    async def list_deposits(
        self,
        mixer_type: str,
        start_ts: int | None = None,
        end_ts: int | None = None,
        entity: str | None = None,
        flagged_only: bool = False,
        search: str | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        clauses = ["mr.mixer_type = ?"]
        params: list[Any] = [mixer_type]
        if start_ts is not None:
            clauses.append("ri.timestamp >= ?")
            params.append(start_ts)
        if end_ts is not None:
            clauses.append("ri.timestamp <= ?")
            params.append(end_ts)
        if entity:
            clauses.append("al.entity_name = ?")
            params.append(entity)
        if flagged_only:
            clauses.append("COALESCE(al.is_flagged, 0) = 1")
        if search:
            clauses.append("(ri.round_txid LIKE ? OR ri.address LIKE ? OR al.entity_name LIKE ?)")
            q = f"%{search}%"
            params.extend([q, q, q])
        where = " AND ".join(clauses)
        params.extend([limit, offset])
        async with self.conn.execute(
            f"""
            SELECT
                ri.round_txid,
                ri.vin,
                ri.prev_txid,
                ri.prev_vout,
                ri.address,
                ri.value_sats,
                ri.is_remix,
                ri.timestamp,
                mr.block_height,
                mr.indexed_at,
                mr.mixer_type,
                al.entity_name,
                al.category AS entity_category,
                COALESCE(al.is_flagged, 0) AS is_flagged
            FROM round_inputs ri
            JOIN mixer_rounds mr ON mr.txid = ri.round_txid
            LEFT JOIN address_labels al ON al.address = ri.address
            WHERE {where}
            ORDER BY ri.timestamp DESC, ri.value_sats DESC
            LIMIT ? OFFSET ?
            """,
            params,
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]

    async def get_deposit(self, round_txid: str, vin: int) -> dict[str, Any] | None:
        async with self.conn.execute(
            """
            SELECT
                ri.*, mr.mixer_type, mr.block_height,
                al.entity_name, al.category AS entity_category,
                COALESCE(al.is_flagged, 0) AS is_flagged
            FROM round_inputs ri
            JOIN mixer_rounds mr ON mr.txid = ri.round_txid
            LEFT JOIN address_labels al ON al.address = ri.address
            WHERE ri.round_txid = ? AND ri.vin = ?
            """,
            (round_txid, vin),
        ) as cur:
            row = await cur.fetchone()
            return dict(row) if row else None

    async def list_withdrawals(
        self,
        mixer_type: str,
        start_ts: int | None = None,
        end_ts: int | None = None,
        search: str | None = None,
        round_txid: str | None = None,
        limit: int = 200,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        clauses = ["mr.mixer_type = ?", "ro.value_sats > 0"]
        params: list[Any] = [mixer_type]
        if round_txid:
            clauses.append("ro.round_txid = ?")
            params.append(round_txid)
        if start_ts is not None:
            clauses.append("ro.timestamp >= ?")
            params.append(start_ts)
        if end_ts is not None:
            clauses.append("ro.timestamp <= ?")
            params.append(end_ts)
        if search:
            clauses.append(
                "(ro.round_txid LIKE ? OR ro.address LIKE ? OR ro.exit_address LIKE ? OR al_exit.entity_name LIKE ?)"
            )
            q = f"%{search}%"
            params.extend([q, q, q, q])
        where = " AND ".join(clauses)
        params.extend([limit, offset])
        async with self.conn.execute(
            f"""
            SELECT
                ro.round_txid,
                ro.vout,
                ro.address,
                ro.value_sats,
                ro.anon_set,
                ro.is_unique_amount,
                ro.is_spent,
                ro.spent_txid,
                ro.spent_height,
                ro.spent_at,
                ro.exit_address,
                ro.timestamp,
                mr.block_height,
                mr.indexed_at,
                mr.mixer_type,
                COALESCE(al_exit.entity_name, al_out.entity_name) AS exit_entity,
                COALESCE(al_exit.category, al_out.category) AS exit_category
            FROM round_outputs ro
            JOIN mixer_rounds mr ON mr.txid = ro.round_txid
            LEFT JOIN address_labels al_out ON al_out.address = ro.address
            LEFT JOIN address_labels al_exit ON al_exit.address = ro.exit_address
            WHERE {where}
            ORDER BY ro.timestamp DESC, ro.value_sats DESC
            LIMIT ? OFFSET ?
            """,
            params,
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]

    async def get_flagged_entries(self, mixer_type: str) -> list[dict[str, Any]]:
        async with self.conn.execute(
            """
            SELECT
                al.entity_name,
                al.category,
                al.source,
                COUNT(DISTINCT ri.round_txid) AS rounds_count,
                COUNT(*) AS deposit_count,
                COALESCE(SUM(ri.value_sats), 0) AS total_sats,
                MIN(ri.timestamp) AS first_seen_ts,
                MAX(ri.timestamp) AS last_seen_ts
            FROM round_inputs ri
            JOIN mixer_rounds mr ON mr.txid = ri.round_txid
            JOIN address_labels al ON al.address = ri.address
            WHERE mr.mixer_type = ? AND al.is_flagged = 1
            GROUP BY al.entity_name, al.category, al.source
            ORDER BY total_sats DESC
            """,
            (mixer_type,),
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]

    async def get_exit_breakdown(self, mixer_type: str) -> dict[str, Any]:
        """Classify mixed outputs into Unspent, Fresh/Unlabeled, CEX, Swaps, and Other Labeled."""
        async with self.conn.execute(
            """
            SELECT
                CASE
                    WHEN ro.is_spent = 0 THEN 'unspent'
                    WHEN COALESCE(al_exit.category, al_out.category) IN ('exchange', 'cex') THEN 'exchange'
                    WHEN COALESCE(al_exit.category, al_out.category) IN ('swap', 'bridge', 'dex') THEN 'cross_chain_swap'
                    WHEN COALESCE(al_exit.entity_name, al_out.entity_name) IS NOT NULL THEN 'other_labeled'
                    ELSE 'fresh_unlabeled'
                END AS bucket,
                COUNT(*) AS coin_count,
                COALESCE(SUM(ro.value_sats), 0) AS total_sats
            FROM round_outputs ro
            JOIN mixer_rounds mr ON mr.txid = ro.round_txid
            LEFT JOIN address_labels al_out ON al_out.address = ro.address
            LEFT JOIN address_labels al_exit ON al_exit.address = ro.exit_address
            WHERE mr.mixer_type = ? AND ro.value_sats > 0
            GROUP BY bucket
            """,
            (mixer_type,),
        ) as cur:
            buckets = [dict(r) for r in await cur.fetchall()]

        async with self.conn.execute(
            """
            SELECT
                COALESCE(al_exit.entity_name, al_out.entity_name) AS entity_name,
                COALESCE(al_exit.category, al_out.category) AS category,
                COUNT(*) AS coin_count,
                COALESCE(SUM(ro.value_sats), 0) AS total_sats
            FROM round_outputs ro
            JOIN mixer_rounds mr ON mr.txid = ro.round_txid
            LEFT JOIN address_labels al_out ON al_out.address = ro.address
            LEFT JOIN address_labels al_exit ON al_exit.address = ro.exit_address
            WHERE mr.mixer_type = ? AND ro.is_spent = 1
              AND COALESCE(al_exit.entity_name, al_out.entity_name) IS NOT NULL
            GROUP BY 1, 2
            ORDER BY total_sats DESC
            LIMIT 15
            """,
            (mixer_type,),
        ) as cur:
            top_destinations = [dict(r) for r in await cur.fetchall()]

        spent_sats = sum(b["total_sats"] for b in buckets if b["bucket"] != "unspent")
        for b in buckets:
            if b["bucket"] != "unspent" and spent_sats > 0:
                b["spent_pct"] = round((b["total_sats"] / spent_sats) * 100.0, 2)
            else:
                b["spent_pct"] = 0.0

        return {
            "mixer_type": mixer_type,
            "spent_total_sats": spent_sats,
            "buckets": buckets,
            "top_destinations": top_destinations,
        }

    async def get_round_tracer_data(self, round_txid: str) -> dict[str, Any] | None:
        async with self.conn.execute("SELECT * FROM mixer_rounds WHERE txid = ?", (round_txid,)) as cur:
            round_row = await cur.fetchone()
            if not round_row:
                return None

        inputs = await self.list_deposits(
            mixer_type=str(round_row["mixer_type"]),
            search=round_txid,
            limit=300,
        )
        inputs = [i for i in inputs if i["round_txid"] == round_txid]

        outputs = await self.list_withdrawals(
            mixer_type=str(round_row["mixer_type"]),
            round_txid=round_txid,
            limit=300,
        )
        return {
            "round": dict(round_row),
            "inputs": inputs,
            "outputs": outputs,
        }
