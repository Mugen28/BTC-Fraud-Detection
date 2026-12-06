"""Live blockchain sync service orchestrating ingestion, detection, and UTXO spend updates."""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Any

import httpx

from app.attribution.clustering import CoSpendClusterer
from app.attribution.premix_tracer import PreMixProvenanceTracer
from app.attribution.service import AttributionService
from app.db.repository import MixerRepository
from app.detectors import GenericCoinJoinCandidateDetector, WabiSabiDetector, WhirlpoolDetector
from app.ingestion.base import BlockchainProvider, NormalizedBlock

logger = logging.getLogger(__name__)


class SyncService:
    """Fetches blocks from the active BlockchainProvider and runs CoinJoin detectors."""

    def __init__(
        self,
        provider: BlockchainProvider,
        repo: MixerRepository,
        whirlpool_detector: WhirlpoolDetector | None = None,
        wabisabi_detector: WabiSabiDetector | None = None,
        candidate_detector: GenericCoinJoinCandidateDetector | None = None,
        attribution_service: AttributionService | None = None,
        initial_sync_blocks: int = 12,
        enable_utxo_enrichment: bool = True,
        enable_new_mixer_discovery: bool = True,
        enable_cioh_clustering: bool = True,
        enable_publicaml_enrichment: bool = False,
        enable_premix_provenance: bool = True,
        premix_max_hops: int = 2,
        premix_checks_per_cycle: int = 8,
        enable_gradual_backfill: bool = True,
        target_backfill_blocks: int = 120,
        backfill_blocks_per_cycle: int = 2,
    ) -> None:
        self.provider = provider
        self.repo = repo
        self.whirlpool = whirlpool_detector or WhirlpoolDetector()
        self.wabisabi = wabisabi_detector or WabiSabiDetector()
        self.candidate_detector = candidate_detector or GenericCoinJoinCandidateDetector()
        self.attribution_service = attribution_service
        self.clusterer = CoSpendClusterer(repo)
        self.premix_tracer = PreMixProvenanceTracer(repo, provider, max_hops=premix_max_hops)
        self.initial_sync_blocks = initial_sync_blocks
        self.enable_utxo_enrichment = enable_utxo_enrichment
        self.enable_new_mixer_discovery = enable_new_mixer_discovery
        self.enable_cioh_clustering = enable_cioh_clustering
        self.enable_publicaml_enrichment = enable_publicaml_enrichment
        self.enable_premix_provenance = enable_premix_provenance
        self.premix_checks_per_cycle = premix_checks_per_cycle
        self.enable_gradual_backfill = enable_gradual_backfill
        self.target_backfill_blocks = target_backfill_blocks
        self.backfill_blocks_per_cycle = backfill_blocks_per_cycle
        self._sync_lock = asyncio.Lock()
        self.is_syncing = False
        self.last_error: str | None = None

    async def process_block(self, block: NormalizedBlock) -> dict[str, int]:
        """Run detectors, new-mixer discovery, CIOH clustering, and spent reconciliation."""
        wabisabi_found = 0
        whirlpool_found = 0
        candidates_found = 0
        coinjoin_txids: set[str] = set()

        for tx in block.txs:
            wp = self.whirlpool.detect(tx)
            if wp is not None:
                await self.repo.save_detected_round(wp, tx)
                coinjoin_txids.add(tx.txid)
                whirlpool_found += 1
                continue

            ws = self.wabisabi.detect(tx)
            if ws is not None:
                await self.repo.save_detected_round(ws, tx)
                coinjoin_txids.add(tx.txid)
                wabisabi_found += 1
                continue

            if self.enable_new_mixer_discovery:
                cand = self.candidate_detector.detect(tx)
                if cand is not None:
                    await self.repo.save_mixer_candidate(cand)
                    coinjoin_txids.add(tx.txid)
                    candidates_found += 1

        cioh_added = 0
        if self.enable_cioh_clustering:
            cioh_added = await self.clusterer.expand_block(block, coinjoin_txids)

        spent_updated = await self.repo.mark_spent_inputs_from_block_txs(block.txs)
        consolidations_found = await self.repo.record_postmix_consolidations_from_txs(
            block.txs,
            coinjoin_txids,
        )
        await self.repo.record_block(block.height, block.block_hash, block.timestamp, block.tx_count)

        return {
            "height": block.height,
            "tx_count": len(block.txs),
            "whirlpool_rounds": whirlpool_found,
            "wabisabi_rounds": wabisabi_found,
            "candidate_rounds": candidates_found,
            "cioh_labels_added": cioh_added,
            "spent_updated": spent_updated,
            "consolidations_detected": consolidations_found,
        }

    async def sync_once(self, max_blocks: int | None = None) -> dict[str, Any]:
        """Synchronize new blocks from tip and refresh BTC/USD price + unspent UTXOs."""
        async with self._sync_lock:
            self.is_syncing = True
            self.last_error = None
            try:
                tip_height = await self.provider.get_tip_height()
                await self.repo.set_meta("tip_height", str(tip_height))

                btc_usd = await self.provider.get_btc_usd_price()
                if btc_usd > 0:
                    await self.repo.set_meta("btc_usd_price", f"{btc_usd:.2f}")

                highest_indexed = await self.repo.get_highest_indexed_block()
                if highest_indexed is None:
                    start_height = max(0, tip_height - self.initial_sync_blocks + 1)
                else:
                    start_height = highest_indexed + 1

                if max_blocks is not None and (tip_height - start_height + 1) > max_blocks:
                    start_height = tip_height - max_blocks + 1

                processed_blocks: list[dict[str, int]] = []
                for h in range(start_height, tip_height + 1):
                    if await self.repo.is_block_indexed(h):
                        continue
                    block = await self.provider.get_block_at_height(h)
                    summary = await self.process_block(block)
                    processed_blocks.append(summary)

                backfill_processed: list[dict[str, int]] = []
                if (
                    self.enable_gradual_backfill
                    and max_blocks is None
                    and len(processed_blocks) == 0
                    and self.backfill_blocks_per_cycle > 0
                ):
                    backfill_processed = await self._step_backfill(
                        tip_height=tip_height,
                        blocks=self.backfill_blocks_per_cycle,
                        min_height_floor=max(0, tip_height - self.target_backfill_blocks + 1),
                    )

                outspends_checked = 0
                if self.enable_utxo_enrichment:
                    outspends_checked = await self._refresh_unspent_outputs(limit=25)

                premix_res = None
                if self.enable_premix_provenance:
                    premix_res = await self.premix_tracer.trace_recent_inputs(
                        limit=self.premix_checks_per_cycle,
                    )

                publicaml_res = None
                if self.enable_publicaml_enrichment and self.attribution_service is not None:
                    publicaml_res = await self.attribution_service.enrich_unknown_round_addresses(limit=10)

                all_processed = processed_blocks + backfill_processed
                await self.repo.set_meta("last_block_sync_ts", str(int(time.time())))
                return {
                    "status": "ok",
                    "tip_height": tip_height,
                    "blocks_processed": len(processed_blocks),
                    "backfill_blocks_processed": len(backfill_processed),
                    "whirlpool_rounds": sum(b["whirlpool_rounds"] for b in all_processed),
                    "wabisabi_rounds": sum(b["wabisabi_rounds"] for b in all_processed),
                    "candidate_rounds": sum(b["candidate_rounds"] for b in all_processed),
                    "cioh_labels_added": sum(b["cioh_labels_added"] for b in all_processed),
                    "consolidations_detected": sum(b.get("consolidations_detected", 0) for b in all_processed),
                    "outspends_checked": outspends_checked,
                    "premix": premix_res,
                    "publicaml": publicaml_res,
                }
            except Exception as exc:
                self.last_error = str(exc)
                logger.exception("Sync cycle failed")
                return {"status": "error", "error": str(exc)}
            finally:
                self.is_syncing = False

    async def _step_backfill(
        self,
        tip_height: int,
        blocks: int,
        min_height_floor: int = 0,
    ) -> list[dict[str, int]]:
        """Politely fetch up to `blocks` unindexed older blocks below lowest indexed height."""
        lowest = await self.repo.get_lowest_indexed_block()
        anchor = (lowest - 1) if lowest is not None else tip_height
        processed: list[dict[str, int]] = []
        cursor = anchor
        scanned = 0
        while cursor >= min_height_floor and len(processed) < blocks and scanned < blocks * 4:
            scanned += 1
            if not await self.repo.is_block_indexed(cursor):
                try:
                    block = await self.provider.get_block_at_height(cursor)
                    processed.append(await self.process_block(block))
                except (KeyError, httpx.HTTPError, ValueError) as exc:
                    logger.debug("Backfill stopped at height %s (%s)", cursor, exc)
                    break
            cursor -= 1
        return processed

    async def backfill_once(self, blocks: int = 10) -> dict[str, Any]:
        """Explicitly index up to `blocks` historical blocks older than the lowest indexed height."""
        async with self._sync_lock:
            self.is_syncing = True
            self.last_error = None
            try:
                tip_height = await self.provider.get_tip_height()
                processed = await self._step_backfill(
                    tip_height=tip_height,
                    blocks=max(1, blocks),
                    min_height_floor=0,
                )
                premix_res = None
                if self.enable_premix_provenance and processed:
                    premix_res = await self.premix_tracer.trace_recent_inputs(
                        limit=self.premix_checks_per_cycle,
                    )
                await self.repo.set_meta("last_block_sync_ts", str(int(time.time())))
                return {
                    "status": "ok",
                    "tip_height": tip_height,
                    "blocks_processed": len(processed),
                    "whirlpool_rounds": sum(b["whirlpool_rounds"] for b in processed),
                    "wabisabi_rounds": sum(b["wabisabi_rounds"] for b in processed),
                    "candidate_rounds": sum(b["candidate_rounds"] for b in processed),
                    "cioh_labels_added": sum(b["cioh_labels_added"] for b in processed),
                    "premix": premix_res,
                }
            except Exception as exc:
                self.last_error = str(exc)
                logger.exception("Backfill cycle failed")
                return {"status": "error", "error": str(exc)}
            finally:
                self.is_syncing = False

    async def _refresh_unspent_outputs(self, limit: int = 25) -> int:
        candidates = await self.repo.get_unspent_outputs_for_check(limit=limit)
        checked = 0
        for row in candidates:
            try:
                status = await self.provider.get_outspend(row["round_txid"], int(row["vout"]))
                checked += 1
                if status.spent:
                    await self.repo.update_output_outspend(
                        row["round_txid"],
                        int(row["vout"]),
                        status.spent_txid,
                        status.spent_height,
                        status.next_address,
                    )
            except (httpx.HTTPError, RuntimeError, ValueError) as exc:
                logger.debug("Outspend lookup failed for %s:%s (%s)", row["round_txid"], row["vout"], exc)
                continue
        return checked
