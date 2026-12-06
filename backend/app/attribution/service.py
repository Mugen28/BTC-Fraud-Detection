"""Unified attribution service syncing public datasets into MixerRepository."""

from __future__ import annotations

import json
import logging
import time
from pathlib import Path
from typing import Any

import httpx

from app.attribution.arkm_importer import load_arkm_crawler_labels
from app.attribution.btc_sweeper import sweep_bitcoin_hot_wallets
from app.attribution.ofac import fetch_ofac_labels
from app.attribution.por_sources import fetch_okx_por_labels
from app.attribution.publicaml import (
    DEFAULT_PUBLICAML_COOLDOWN_SECONDS,
    PUBLICAML_V2_URL,
    PublicAMLRatelimitError,
    enrich_addresses_via_publicaml,
)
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
        publicaml_recheck_ttl_hours: int = 24,
        publicaml_cooldown_seconds: int = DEFAULT_PUBLICAML_COOLDOWN_SECONDS,
    ) -> None:
        self.repo = repo
        self.ttl_seconds = ttl_hours * 3600
        self.publicaml_url = publicaml_url
        self.publicaml_recheck_ttl_seconds = publicaml_recheck_ttl_hours * 3600
        self.publicaml_cooldown_seconds = publicaml_cooldown_seconds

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

            try:
                okx_por = await fetch_okx_por_labels(client)
                all_labels.extend(okx_por)
                stats["sources"]["okx_por"] = len(okx_por)
            except (httpx.HTTPError, ValueError) as exc:
                logger.warning("OKX PoR sync failed: %s", exc)
                stats["sources"]["okx_por_error"] = str(exc)

        upserted = await self.repo.upsert_labels(all_labels)
        await self.repo.set_meta("last_attribution_sync_ts", str(int(time.time())))
        stats["total_loaded"] = upserted
        stats["status"] = "completed"
        return stats

    async def _load_publicaml_checked_map(self, now: int) -> dict[str, int]:
        raw = await self.repo.get_meta("publicaml_checked_addrs")
        if not raw:
            return {}
        try:
            data = json.loads(raw)
        except ValueError:
            return {}
        if not isinstance(data, dict):
            return {}
        cutoff = now - self.publicaml_recheck_ttl_seconds
        fresh = {
            str(k): int(v)
            for k, v in data.items()
            if isinstance(v, (int, float)) and int(v) >= cutoff
        }
        return fresh

    async def _save_publicaml_checked_map(self, checked: dict[str, int]) -> None:
        # Keep most recent 2000 entries to prevent unbounded sync_meta growth
        if len(checked) > 2000:
            top = sorted(checked.items(), key=lambda kv: kv[1], reverse=True)[:2000]
            checked = dict(top)
        await self.repo.set_meta("publicaml_checked_addrs", json.dumps(checked))

    async def enrich_unknown_round_addresses(
        self,
        limit: int = 10,
        force: bool = False,
    ) -> dict[str, Any]:
        """Query keyless PublicAML v2 with 429 cooldown & negative-lookup caching."""
        now = int(time.time())
        if not force:
            cooldown_raw = await self.repo.get_meta("publicaml_cooldown_until")
            if cooldown_raw is not None:
                try:
                    cooldown_until = int(cooldown_raw)
                except ValueError:
                    cooldown_until = 0
                if cooldown_until > now:
                    return {
                        "status": "cooldown",
                        "retry_after_seconds": cooldown_until - now,
                        "queried": 0,
                        "labeled": 0,
                    }

        candidates = await self.repo.get_unlabeled_round_addresses(limit=max(limit * 4, 50))
        if not candidates:
            return {"status": "nothing_to_enrich", "queried": 0, "labeled": 0}

        checked_map = await self._load_publicaml_checked_map(now)
        if force:
            addrs = candidates[:limit]
        else:
            addrs = [a for a in candidates if a not in checked_map][:limit]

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
                    batch_size=10,
                )
        except PublicAMLRatelimitError as exc:
            cooldown_secs = max(self.publicaml_cooldown_seconds, exc.retry_after_seconds)
            await self.repo.set_meta("publicaml_cooldown_until", str(now + cooldown_secs))
            logger.warning(
                "PublicAML v2 rate-limited (HTTP 429); pausing enrichment for %ss",
                cooldown_secs,
            )
            return {
                "status": "rate_limited",
                "retry_after_seconds": cooldown_secs,
                "queried": len(addrs),
                "labeled": 0,
            }
        except (httpx.HTTPError, ValueError) as exc:
            logger.warning("PublicAML enrichment failed: %s", exc)
            return {"status": "error", "queried": len(addrs), "labeled": 0, "error": str(exc)}

        for addr in addrs:
            checked_map[addr] = now
        await self._save_publicaml_checked_map(checked_map)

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
