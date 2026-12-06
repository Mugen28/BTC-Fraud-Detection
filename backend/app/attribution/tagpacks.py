"""GraphSense TagPacks YAML syncer (hacks, darknet markets, exchanges, coinjoins)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import httpx
import yaml

GRAPHSENSE_RAW_BASE = "https://raw.githubusercontent.com/graphsense/graphsense-tagpacks/master/packs"


@dataclass(frozen=True)
class TagPackSpec:
    """Configuration describing a curated GraphSense TagPack file."""

    filename: str
    default_entity: str
    default_category: str
    is_flagged: bool


CURATED_TAGPACKS: tuple[TagPackSpec, ...] = (
    # Sanctions, Hacks, Ransomware & Darknet
    TagPackSpec("ofac.yaml", "OFAC Sanctioned Entity", "sanction", True),
    TagPackSpec("aidecisions_ofac.yaml", "OFAC Sanctioned Entity", "sanction", True),
    TagPackSpec("sinbad_io.yaml", "Sinbad.io Mixer (OFAC)", "sanction", True),
    TagPackSpec("blender_io.yaml", "Blender.io Mixer (OFAC)", "sanction", True),
    TagPackSpec("lazarus.yaml", "Lazarus Group", "sanction", True),
    TagPackSpec("lazarus2.yaml", "Lazarus Group", "sanction", True),
    TagPackSpec("aft-alqaeda-forfeit_vc.yaml", "Terrorist Financing Forfeit", "sanction", True),
    TagPackSpec("binance_hack.yaml", "Binance Hack", "hack", True),
    TagPackSpec("africrypt-hack.yaml", "Africrypt Hack", "hack", True),
    TagPackSpec("hydra.yaml", "Hydra Market", "darknet", True),
    TagPackSpec("hacks.yaml", "Known Hack Entity", "hack", True),
    TagPackSpec("ransomware.yaml", "Ransomware Actor", "ransomware", True),
    TagPackSpec("lockbit_tattoos.yaml", "LockBit Ransomware", "ransomware", True),
    TagPackSpec("electrum_phishing.yaml", "Electrum Phishing", "scam", True),
    TagPackSpec("sextortion_talos.yaml", "Talos Sextortion", "scam", True),
    TagPackSpec("twitter_hack_scam.yaml", "Twitter 2020 Hack Scam", "scam", True),
    # CoinJoin Coordinators & Research Mixer Catalogs
    TagPackSpec("wasabi_collector.yaml", "Wasabi Fee Collector", "coinjoin", False),
    TagPackSpec("samourai.yaml", "Samourai Coordinator", "coinjoin", False),
    TagPackSpec("coinjoin_bounty.yaml", "CoinJoin Research", "coinjoin", False),
    TagPackSpec("mixing_fc2021.yaml", "Bitcoin Mixing Service", "mixer", False),
    # Major Exchanges & WalletExplorer Cluster Map
    TagPackSpec("exchange-wallets-binance.yaml", "Binance", "exchange", False),
    TagPackSpec("exchange-wallets-okx.yaml", "OKX", "exchange", False),
    TagPackSpec("exchange-wallets-bybit.yaml", "Bybit", "exchange", False),
    TagPackSpec("exchange-wallets-kucoin.yaml", "KuCoin", "exchange", False),
    TagPackSpec("exchange-wallets-bitfinexcom.yaml", "Bitfinex", "exchange", False),
    TagPackSpec("exchange-wallets-cryptocom.yaml", "Crypto.com", "exchange", False),
    TagPackSpec("exchange-wallets-deribit.yaml", "Deribit", "exchange", False),
    TagPackSpec("exchange-wallets-huobi.yaml", "Huobi / HTX", "exchange", False),
    TagPackSpec("walletexplorer.yaml", "WalletExplorer Cluster", "service", False),
)

FLAGGED_TAGPACK_CATEGORIES = frozenset(
    {
        "sanction",
        "sanctions",
        "hack",
        "heist",
        "ransomware",
        "darknet",
        "darknet_market",
        "scam",
        "phishing",
        "sextortion",
        "terrorist_financing",
        "fraud",
    }
)


def parse_tagpack_yaml(raw_yaml: str, spec: TagPackSpec) -> list[dict[str, Any]]:
    """Parse a GraphSense TagPack YAML document into normalized BTC label dicts."""
    doc = yaml.safe_load(raw_yaml)
    if not isinstance(doc, dict):
        return []

    pack_currency = str(doc.get("currency") or "").upper()
    pack_label = str(doc.get("label") or spec.default_entity).strip()
    pack_abuse = doc.get("abuse")
    pack_category = str(doc.get("category") or spec.default_category).strip().lower()
    if pack_abuse and spec.is_flagged:
        pack_category = spec.default_category
    pack_confidence = str(doc.get("confidence") or "community")

    results: list[dict[str, Any]] = []
    for tag in doc.get("tags") or []:
        if not isinstance(tag, dict):
            continue
        currency = str(tag.get("currency") or pack_currency or "BTC").upper()
        if currency not in ("BTC", "XBT"):
            continue
        addr = str(tag.get("address") or "").strip()
        if not addr:
            continue
        entity = str(tag.get("label") or pack_label).strip()
        category = str(tag.get("category") or pack_category).strip().lower()
        if spec.is_flagged:
            category = spec.default_category
        is_flagged = spec.is_flagged or bool(tag.get("abuse")) or (category in FLAGGED_TAGPACK_CATEGORIES)
        results.append(
            {
                "address": addr,
                "entity_name": entity,
                "category": category,
                "source": f"graphsense/{spec.filename}",
                "confidence": str(tag.get("confidence") or pack_confidence),
                "is_flagged": is_flagged,
                "notes": doc.get("description"),
            }
        )
    return results


async def fetch_curated_tagpacks(
    client: httpx.AsyncClient,
    specs: tuple[TagPackSpec, ...] = CURATED_TAGPACKS,
    base_url: str = GRAPHSENSE_RAW_BASE,
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """Fetch curated GraphSense YAML packs with per-pack fault isolation."""
    all_labels: list[dict[str, Any]] = []
    counts: dict[str, int] = {}
    for spec in specs:
        try:
            resp = await client.get(f"{base_url}/{spec.filename}")
            resp.raise_for_status()
            parsed = parse_tagpack_yaml(resp.text, spec)
            all_labels.extend(parsed)
            counts[spec.filename] = len(parsed)
        except (httpx.HTTPError, yaml.YAMLError, ValueError):
            counts[spec.filename] = -1
    return all_labels, counts
