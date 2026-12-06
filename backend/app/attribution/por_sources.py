"""Bounded public Proof-of-Reserves (PoR) exchange attribution importer."""

from __future__ import annotations

import csv
import io
import zipfile
from typing import Any

import httpx

OKX_POR_ARCHIVE_URL = "https://static.okx.com/cdn/okx/por/chain/por_csv_2026110100_V1.zip"
BTC_NETWORK_ALIASES = frozenset({"btc", "bitcoin", "xbt"})
MAX_POR_ZIP_BYTES = 32 * 1024 * 1024
MAX_POR_MEMBER_BYTES = 128 * 1024 * 1024
MAX_POR_ROWS = 250_000


def parse_okx_por_zip(
    zip_bytes: bytes,
    max_addresses: int = 2500,
) -> list[dict[str, Any]]:
    """Parse an OKX PoR ZIP/CSV archive safely and return normalized BTC exchange labels."""
    if len(zip_bytes) > MAX_POR_ZIP_BYTES:
        raise ValueError("OKX PoR archive exceeds safety size cap")

    labels: list[dict[str, Any]] = []
    seen_addrs: set[str] = set()

    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as archive:
        csv_members = [m for m in archive.infolist() if m.filename.lower().endswith(".csv")]
        if len(csv_members) != 1:
            raise ValueError(f"Expected 1 CSV member in OKX PoR ZIP, found {len(csv_members)}")
        member = csv_members[0]
        if member.flag_bits & 1:
            raise ValueError("Encrypted PoR archives are unsupported")
        if member.file_size > MAX_POR_MEMBER_BYTES:
            raise ValueError("Uncompressed OKX PoR CSV exceeds safety limit")

        header: list[str] | None = None
        with archive.open(member) as raw:
            reader = csv.reader(io.TextIOWrapper(raw, encoding="utf-8-sig", newline=""))
            for idx, fields in enumerate(reader):
                if idx >= MAX_POR_ROWS or len(labels) >= max_addresses:
                    break
                if "Network" in fields and "address" in fields:
                    header = fields
                    continue
                if not fields or header is None or len(fields) != len(header):
                    continue

                item = dict(zip(header, fields, strict=False))
                network = str(item.get("Network") or "").strip().lower()
                if network not in BTC_NETWORK_ALIASES:
                    continue
                if item.get("Type") not in (None, "", "Non Staking"):
                    continue
                stmt = str(item.get("message") or "").strip()
                sig = str(item.get("signature1") or "").strip()
                if stmt != "I am an OKX address" or not sig:
                    continue

                addr = str(item.get("address") or "").strip()
                if not addr or addr in seen_addrs:
                    continue
                seen_addrs.add(addr)
                labels.append(
                    {
                        "address": addr,
                        "entity_name": "OKX",
                        "category": "exchange",
                        "source": "por/okx",
                        "confidence": "authority_data",
                        "is_flagged": False,
                        "notes": f"OKX official Proof-of-Reserves ({member.filename})",
                    }
                )
    return labels


async def fetch_okx_por_labels(
    client: httpx.AsyncClient,
    url: str = OKX_POR_ARCHIVE_URL,
    max_addresses: int = 2500,
) -> list[dict[str, Any]]:
    """Download OKX official Proof-of-Reserves archive and extract BTC wallet labels."""
    resp = await client.get(url, follow_redirects=False)
    resp.raise_for_status()
    return parse_okx_por_zip(resp.content, max_addresses=max_addresses)
