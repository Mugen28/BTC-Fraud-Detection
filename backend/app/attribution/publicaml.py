"""Keyless PublicAML v2 Bitcoin address enrichment client."""

from __future__ import annotations

from typing import Any

import httpx

PUBLICAML_V2_URL = "https://intelapi.publicaml.org/v2/enrich"

FLAGGED_CATEGORIES = frozenset(
    {
        "sanction",
        "sanctions",
        "hack",
        "heist",
        "ransomware",
        "darknet",
        "scam",
        "phishing",
        "exploit",
        "theft",
        "terrorist_financing",
    }
)


def parse_publicaml_entity(entity: dict[str, Any]) -> dict[str, Any] | None:
    """Normalize a PublicAML v2 entity record into an address_labels row."""
    addr = str(entity.get("wallet_address") or "").strip()
    if not addr:
        return None

    axes = entity.get("axes") or {}
    legal = axes.get("legal_status") or {}
    actor = axes.get("actor") or {}
    business = axes.get("business") or {}
    risk = entity.get("risk") or {}

    aml_score = float(risk.get("aml_score") or 0.0)
    legal_cat = str(legal.get("category") or "").strip().lower()
    actor_cat = str(actor.get("category") or "").strip().lower()
    biz_cat = str(business.get("category") or "").strip().lower()

    # Priority: legal sanctions -> threat actor -> business/service -> top-level label
    if legal_cat:
        designation = legal.get("designation") or {}
        entity_name = str(
            designation.get("entity_name") or entity.get("label") or "Sanctioned Entity"
        ).strip()
        category = legal_cat
        source = f"publicaml/{legal.get('source') or 'legal'}"
        confidence = str(legal.get("confidence") or "authority_data")
        is_flagged = True
    elif actor_cat:
        brand = actor.get("brand") or {}
        entity_name = str(
            brand.get("display_name") or actor.get("label") or entity.get("label") or actor_cat
        ).strip()
        category = actor_cat
        source = f"publicaml/{actor.get('source') or 'actor'}"
        confidence = str(actor.get("confidence") or "forensic")
        is_flagged = actor_cat in FLAGGED_CATEGORIES or aml_score >= 70.0
    elif biz_cat:
        brand = business.get("brand") or {}
        entity_name = str(
            brand.get("display_name") or entity.get("label") or biz_cat.upper()
        ).strip()
        category = "exchange" if biz_cat == "cex" else biz_cat
        source = f"publicaml/{business.get('source') or 'business'}"
        confidence = str(business.get("confidence") or "community")
        is_flagged = biz_cat in FLAGGED_CATEGORIES or aml_score >= 80.0
    elif entity.get("label"):
        entity_name = str(entity["label"]).strip()
        category = "high_risk" if aml_score >= 70.0 else "service"
        source = "publicaml/label"
        confidence = "community"
        is_flagged = aml_score >= 70.0
    elif aml_score >= 70.0:
        entity_name = f"High Risk Entity (AML {int(aml_score)})"
        category = "high_risk"
        source = "publicaml/risk"
        confidence = "heuristic"
        is_flagged = True
    else:
        return None

    return {
        "address": addr,
        "entity_name": entity_name,
        "category": category,
        "source": source,
        "confidence": confidence,
        "is_flagged": is_flagged,
        "notes": f"PublicAML AML score: {aml_score:.1f}" if aml_score else "PublicAML v2 attribution",
    }


async def enrich_addresses_via_publicaml(
    client: httpx.AsyncClient,
    addresses: list[str],
    url: str = PUBLICAML_V2_URL,
    batch_size: int = 25,
) -> list[dict[str, Any]]:
    """Query PublicAML v2 in batches for BTC addresses and return normalized labels."""
    unique_addrs = [a.strip() for a in dict.fromkeys(addresses) if a and a.strip()]
    if not unique_addrs:
        return []

    results: list[dict[str, Any]] = []
    for i in range(0, len(unique_addrs), batch_size):
        chunk = unique_addrs[i : i + batch_size]
        payload = {
            "addresses": [{"wallet_address": addr, "chain": "BTC"} for addr in chunk]
        }
        resp = await client.post(url, json=payload)
        resp.raise_for_status()
        body = resp.json()
        for ent in body.get("entities") or []:
            if isinstance(ent, dict):
                parsed = parse_publicaml_entity(ent)
                if parsed is not None:
                    results.append(parsed)
    return results
