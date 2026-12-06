"""Ransomwhere public ransomware Bitcoin address dataset syncer."""

from __future__ import annotations

from typing import Any

import httpx

RANSOMWHERE_EXPORT_URL = "https://api.ransomwhe.re/export"


async def fetch_ransomwhere_labels(
    client: httpx.AsyncClient,
    url: str = RANSOMWHERE_EXPORT_URL,
) -> list[dict[str, Any]]:
    """Fetch and normalize Ransomwhere ransomware payment addresses."""
    resp = await client.get(url)
    resp.raise_for_status()
    payload = resp.json()
    records = payload.get("result") if isinstance(payload, dict) else None
    if not isinstance(records, list):
        return []

    labels: list[dict[str, Any]] = []
    for item in records:
        if not isinstance(item, dict):
            continue
        if str(item.get("blockchain", "bitcoin")).lower() not in ("bitcoin", "btc", ""):
            continue
        addr = str(item.get("address") or "").strip()
        if not addr:
            continue
        family = str(item.get("family") or "Ransomware Actor").strip()
        labels.append(
            {
                "address": addr,
                "entity_name": family,
                "category": "ransomware",
                "source": "ransomwhe.re",
                "confidence": "community",
                "is_flagged": True,
                "notes": "Ransomwhere public tracker",
            }
        )
    return labels
