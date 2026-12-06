"""Application settings loaded from environment variables or .env."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration for ingestion, detection, attribution, and API."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    data_source: Literal["mempool", "esplora", "bitcoin_rpc"] = "mempool"
    mempool_api_base: str = "https://mempool.space/api"
    esplora_api_base: str = "https://blockstream.info/api"

    bitcoin_rpc_url: str = "http://127.0.0.1:8332"
    bitcoin_rpc_user: str = "bitcoin"
    bitcoin_rpc_password: str = "changeme"

    database_path: str = "./data/mixer_intel.db"

    enable_background_sync: bool = True
    initial_sync_blocks: int = 3
    live_poll_interval_seconds: int = 60
    api_request_delay_seconds: float = 0.12
    enable_utxo_spent_enrichment: bool = True

    enable_public_attribution_sync: bool = True
    attribution_sync_ttl_hours: int = 24
    enable_publicaml_enrichment: bool = True
    publicaml_api_url: str = "https://intelapi.publicaml.org/v2/enrich"
    local_imports_dir: str = "./data/imports"
    enable_cioh_clustering: bool = True
    enable_new_mixer_discovery: bool = True
    enable_premix_provenance: bool = True
    premix_max_hops: int = 2
    premix_checks_per_cycle: int = 8
    enable_gradual_backfill: bool = True
    target_backfill_blocks: int = 120
    backfill_blocks_per_cycle: int = 2

    min_wabisabi_inputs: int = 15
    min_wabisabi_outputs: int = 20

    backend_port: int = 8000
    frontend_port: int = 3000
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    @property
    def resolved_db_path(self) -> Path:
        """Return resolved Path to the SQLite database file."""
        return Path(self.database_path).expanduser().resolve()


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
