"""Pydantic request and response schemas for the REST API."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

MixerSlug = Literal["wabisabi", "whirlpool"]


class LabelCreateRequest(BaseModel):
    """Payload to create or update a custom entity/address attribution label."""

    address: str = Field(..., min_length=14, max_length=120)
    entity_name: str = Field(..., min_length=1, max_length=120)
    category: str = Field(default="custom", min_length=1, max_length=40)
    is_flagged: bool = True
    notes: str | None = Field(default=None, max_length=500)


class LabelFlagUpdateRequest(BaseModel):
    """Payload to toggle flagged state of an existing address label."""

    is_flagged: bool


class SyncTriggerRequest(BaseModel):
    """Optional parameters when manually triggering a sync cycle."""

    max_blocks: int = Field(default=3, ge=1, le=50)
    refresh_attribution: bool = False


class BackfillRequest(BaseModel):
    """Parameters for stepping historical block backfill backward."""

    blocks: int = Field(default=10, ge=1, le=200)


class PreMixTraceRequest(BaseModel):
    """Parameters for tracing 1-2 hop pre-mix provenance on recent CoinJoin inputs."""

    limit: int = Field(default=15, ge=1, le=100)
    force: bool = False


class PublicAmlEnrichRequest(BaseModel):
    """Parameters for triggering keyless PublicAML v2 enrichment."""

    limit: int = Field(default=50, ge=1, le=200)


class ArkmImportRequest(BaseModel):
    """Optional path override when importing arkm crawler outputs."""

    directory: str | None = None
