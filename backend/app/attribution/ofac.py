"""Public OFAC Bitcoin address list syncer (0xB10C/ofac-sanctioned-digital-currency-addresses)."""

from __future__ import annotations

from typing import Any

import httpx

OFAC_XBT_URL = (
    "https://raw.githubusercontent.com/0xB10C/ofac-sanctioned-digital-currency-addresses"
    "/lists/sanctioned_addresses_XBT.json"
)


async def fetch_ofac_labels(client: httpx.AsyncClient, url: str = OFAC_XBT_URL) -> list[dict[str, Any]]:
    """Fetch and normalize OFAC SDN Bitcoin addresses into label records."""
    resp = await client.get(url)
    resp.raise_for_status()
    addresses = resp.json()
    if not isinstance(addresses, list):
        return []
    return [
        {
            "address": str(addr).strip(),
            "entity_name": "OFAC Sanctioned Entity",
            "category": "sanction",
            "source": "0xB10C/ofac-sdn",
            "confidence": "authority_data",
            "is_flagged": True,
            "notes": "US Treasury OFAC SDN XBT List",
        }
        for addr in addresses
        if isinstance(addr, str) and addr.strip()
    ]
