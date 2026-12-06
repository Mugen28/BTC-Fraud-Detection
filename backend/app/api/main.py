"""FastAPI application factory, provider wiring, and live background polling."""

from __future__ import annotations

import asyncio
import contextlib
import logging
from collections.abc import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.attribution.service import AttributionService
from app.config import Settings, get_settings
from app.db.repository import MixerRepository
from app.detectors import GenericCoinJoinCandidateDetector, WabiSabiDetector, WhirlpoolDetector
from app.ingestion import BitcoinRpcProvider, BlockchainProvider, MempoolEsploraProvider
from app.ingestion.sync_service import SyncService

logger = logging.getLogger(__name__)


def build_provider(settings: Settings) -> BlockchainProvider:
    """Instantiate the configured BlockchainProvider (public API or Bitcoin Core RPC)."""
    if settings.data_source == "bitcoin_rpc":
        return BitcoinRpcProvider(
            rpc_url=settings.bitcoin_rpc_url,
            rpc_user=settings.bitcoin_rpc_user,
            rpc_password=settings.bitcoin_rpc_password,
        )
    if settings.data_source == "esplora":
        return MempoolEsploraProvider(
            base_url=settings.esplora_api_base,
            fallback_url=settings.mempool_api_base,
            request_delay_seconds=settings.api_request_delay_seconds,
        )
    return MempoolEsploraProvider(
        base_url=settings.mempool_api_base,
        fallback_url=settings.esplora_api_base,
        request_delay_seconds=settings.api_request_delay_seconds,
    )


def create_app(
    settings: Settings | None = None,
    provider_override: BlockchainProvider | None = None,
) -> FastAPI:
    """Create configured FastAPI application with managed lifespan resources."""
    cfg = settings or get_settings()

    @contextlib.asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        repo = MixerRepository(cfg.resolved_db_path)
        await repo.connect()

        provider = provider_override or build_provider(cfg)
        attribution = AttributionService(
            repo,
            ttl_hours=cfg.attribution_sync_ttl_hours,
            publicaml_url=cfg.publicaml_api_url,
        )
        await attribution.ensure_seed_labels()
        if cfg.local_imports_dir:
            from pathlib import Path

            imports_path = Path(cfg.local_imports_dir)
            if imports_path.is_dir():
                await attribution.import_local_exports(imports_path)

        sync_service = SyncService(
            provider=provider,
            repo=repo,
            whirlpool_detector=WhirlpoolDetector(),
            wabisabi_detector=WabiSabiDetector(
                min_inputs=cfg.min_wabisabi_inputs,
                min_outputs=cfg.min_wabisabi_outputs,
            ),
            candidate_detector=GenericCoinJoinCandidateDetector(),
            attribution_service=attribution,
            initial_sync_blocks=cfg.initial_sync_blocks,
            enable_utxo_enrichment=cfg.enable_utxo_spent_enrichment,
            enable_new_mixer_discovery=cfg.enable_new_mixer_discovery,
            enable_cioh_clustering=cfg.enable_cioh_clustering,
            enable_publicaml_enrichment=cfg.enable_publicaml_enrichment,
            enable_premix_provenance=cfg.enable_premix_provenance,
            premix_max_hops=cfg.premix_max_hops,
            premix_checks_per_cycle=cfg.premix_checks_per_cycle,
            enable_gradual_backfill=cfg.enable_gradual_backfill,
            target_backfill_blocks=cfg.target_backfill_blocks,
            backfill_blocks_per_cycle=cfg.backfill_blocks_per_cycle,
        )

        app.state.settings = cfg
        app.state.repo = repo
        app.state.provider = provider
        app.state.attribution_service = attribution
        app.state.sync_service = sync_service

        bg_task: asyncio.Task[None] | None = None
        if cfg.enable_background_sync:

            async def _worker() -> None:
                if cfg.enable_public_attribution_sync:
                    await attribution.sync_public_datasets(force=False)
                while True:
                    await sync_service.sync_once()
                    await asyncio.sleep(max(10, cfg.live_poll_interval_seconds))

            bg_task = asyncio.create_task(_worker())

        try:
            yield
        finally:
            if bg_task is not None:
                bg_task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await bg_task
            await provider.close()
            await repo.close()

    app = FastAPI(
        title="Bitcoin Mixer Detection & Intelligence API",
        version="0.1.0",
        lifespan=lifespan,
    )

    origins = [o.strip() for o in cfg.cors_origins.split(",") if o.strip()]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins or ["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(router)
    return app


app = create_app()
