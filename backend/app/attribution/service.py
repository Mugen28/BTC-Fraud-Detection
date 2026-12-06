"""Unified attribution service syncing public datasets into MixerRepository."""

from __future__ import annotations

import logging
import time
from pathlib import Path
from typing import Any

import httpx

from app.attribution.arkm_importer import load_arkm_crawler_labels
from app.attribution.btc_sweeper import sweep_bitcoin_hot_wallets
from app.attribution.ofac import fetch_ofac_labels
from app.attribution.publicaml import PUBLICAML_V2_URL, enrich_addresses_via_publicaml
from app.attribution.ransomwhere import fetch_ransomwhere_labels
from app.attribution.seed_labels import SEED_LABELS
from app.attribution.tagpacks import fetch_curated_tagpacks
from app.db.repository import MixerRepository

logger = logging.getLogger(__name__)


class AttributionService:
    """Syncs built-in seed labels and public OSINT repositories into SQLite."""

    def __init__(
        self,
        repo: MixerRepository,
        ttl_hours: int = 24,
        publicaml_url: str = PUBLICAML_V2_URL,
    ) -> None:
        self.repo = repo
        self.ttl_seconds = ttl_hours * 3600
        self.publicaml_url = publicaml_url

    async def ensure_seed_labels(self) -> int:
        """Insert baseline seed labels idempotently."""
        return await self.repo.upsert_labels(SEED_LABELS)

    async def should_sync_public(self) -> bool:
        last_sync = await self.repo.get_meta("last_attribution_sync_ts")
        if last_sync is None:
            return True
        return (int(time.time()) - int(last_sync)) >= self.ttl_seconds

    async def sync_public_datasets(self, force: bool = False) -> dict[str, Any]:
        """Fetch OFAC, Ransomwhere, and GraphSense TagPacks with error isolation."""
        seeded = await self.ensure_seed_labels()
        if not force and not await self.should_sync_public():
            return {"status": "skipped_fresh", "seeded": seeded, "total_loaded": 0}

        stats: dict[str, Any] = {"seeded": seeded, "sources": {}}
        all_labels: list[dict[str, Any]] = []

        async with httpx.AsyncClient(
            timeout=25.0,
            headers={"User-Agent": "bitcoin-mixer-intel/0.1"},
        ) as client:
            try:
                ofac = await fetch_ofac_labels(client)
                all_labels.extend(ofac)
                stats["sources"]["ofac"] = len(ofac)
            except (httpx.HTTPError, ValueError) as exc:
                logger.warning("OFAC attribution sync failed: %s", exc)
                stats["sources"]["ofac_error"] = str(exc)

            try:
                rw = await fetch_ransomwhere_labels(client)
                all_labels.extend(rw)
                stats["sources"]["ransomwhere"] = len(rw)
            except (httpx.HTTPError, ValueError) as exc:
                logger.warning("Ransomwhere attribution sync failed: %s", exc)
                stats["sources"]["ransomwhere_error"] = str(exc)

            try:
                tp_labels, tp_counts = await fetch_curated_tagpacks(client)
                all_labels.extend(tp_labels)
                stats["sources"]["tagpacks"] = tp_counts
            except (httpx.HTTPError, ValueError) as exc:
                logger.warning("GraphSense TagPacks sync failed: %s", exc)
                stats["sources"]["tagpacks_error"] = str(exc)

        upserted = await self.repo.upsert_labels(all_labels)
        await self.repo.set_meta("last_attribution_sync_ts", str(int(time.time())))
        stats["total_loaded"] = upserted
        stats["status"] = "completed"
        return stats

    async def enrich_unknown_round_addresses(self, limit: int = 50) -> dict[str, Any]:
        """Query keyless PublicAML v2 for unlabeled addresses seen in CoinJoin rounds."""
        addrs = await self.repo.get_unlabeled_round_addresses(limit=limit)
        if not addrs:
            return {"status": "nothing_to_enrich", "queried": 0, "labeled": 0}

        try:
            async with httpx.AsyncClient(
                timeout=20.0,
                headers={"User-Agent": "bitcoin-mixer-intel/0.1"},
            ) as client:
                labels = await enrich_addresses_via_publicaml(
                    client,
                    addrs,
                    url=self.publicaml_url,
                )
        except (httpx.HTTPError, ValueError) as exc:
            logger.warning("PublicAML enrichment failed: %s", exc)
            return {"status": "error", "queried": len(addrs), "labeled": 0, "error": str(exc)}

        saved = await self.repo.upsert_labels(labels)
        return {"status": "ok", "queried": len(addrs), "labeled": saved}

    async def import_local_exports(self, directory: Path | str) -> dict[str, Any]:
        """Import Bitcoin entity labels from local JSON/SQLite exports inside the project."""
        labels, counts = load_arkm_crawler_labels(directory)
        saved = await self.repo.upsert_labels(labels)
        return {"status": "ok", "saved": saved, "sources": counts}

    async def sweep_exchange_hot_wallets(
        self,
        api_base: str = "https://mempool.space/api",
    ) -> dict[str, Any]:
        """Harvest inbound depositor BTC addresses flowing into curated exchange hot wallets."""
        try:
            async with httpx.AsyncClient(
                timeout=20.0,
                headers={"User-Agent": "bitcoin-mixer-intel/0.1"},
            ) as client:
                labels, per_entity = await sweep_bitcoin_hot_wallets(client, api_base=api_base)
        except (httpx.HTTPError, ValueError) as exc:
            logger.warning("Exchange hot-wallet sweep failed: %s", exc)
            return {"status": "error", "saved": 0, "error": str(exc)}

        saved = await self.repo.upsert_labels(labels)
        return {"status": "ok", "saved": saved, "entities": per_entity}
