"""Self-contained Bitcoin inbound deposit sweeper for curated exchange hot wallets."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import httpx


@dataclass(frozen=True)
class RootHotWallet:
    """Known exchange Bitcoin hot wallet used to harvest inbound deposit addresses."""

    entity_name: str
    address: str
    category: str = "exchange"


DEFAULT_ROOT_BTC_HOT_WALLETS: tuple[RootHotWallet, ...] = (
    RootHotWallet("Nobitex.ir", "bc1qgr3d2uwesguppck3mmdzk63p2n42788a87pczr", "exchange"),
    RootHotWallet("Binance", "bc1qm34lsc65zpw79lxes69zkqmk6ee3ewf0j77s3h", "exchange"),
)


async def sweep_bitcoin_hot_wallets(
    client: httpx.AsyncClient,
    api_base: str = "https://mempool.space/api",
    targets: tuple[RootHotWallet, ...] = DEFAULT_ROOT_BTC_HOT_WALLETS,
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """Inspect recent txs to root BTC hot wallets and extract inbound depositor addresses.

    Strictly skips self-spend/change transactions where the hot wallet appears in inputs.
    """
    base = api_base.rstrip("/")
    discovered: dict[str, dict[str, Any]] = {}
    per_entity_counts: dict[str, int] = {}

    for target in targets:
        count = 0
        resp = await client.get(f"{base}/address/{target.address}/txs")
        resp.raise_for_status()
        txs = resp.json()
        if not isinstance(txs, list):
            per_entity_counts[target.entity_name] = 0
            continue

        for tx in txs:
            if not isinstance(tx, dict):
                continue
            outputs = tx.get("vout") or []
            has_inbound_to_target = any(
                isinstance(o, dict)
                and o.get("scriptpubkey_address") == target.address
                and int(o.get("value") or 0) > 0
                for o in outputs
            )
            if not has_inbound_to_target:
                continue

            in_addrs = {
                str(vin["prevout"]["scriptpubkey_address"]).strip()
                for vin in (tx.get("vin") or [])
                if isinstance(vin, dict)
                and isinstance(vin.get("prevout"), dict)
                and vin["prevout"].get("scriptpubkey_address")
            }
            if not in_addrs or target.address in in_addrs:
                continue

            for vin_addr in sorted(in_addrs):
                if vin_addr not in discovered:
                    discovered[vin_addr] = {
                        "address": vin_addr,
                        "entity_name": target.entity_name,
                        "category": target.category,
                        "source": "onchain/hot-wallet-sweep",
                        "confidence": "heuristic",
                        "is_flagged": False,
                        "notes": f"Inbound deposit/sweep to {target.entity_name} ({target.address})",
                    }
                    count += 1
        per_entity_counts[target.entity_name] = count

    return list(discovered.values()), per_entity_counts
