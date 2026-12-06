"""Tests for public attribution syncers (OFAC, Ransomwhere, GraphSense TagPacks)."""

import httpx
import respx

from app.attribution.service import AttributionService
from app.db import MixerRepository


@respx.mock
async def test_attribution_syncs_ofac_ransomwhere_and_tagpacks(repo: MixerRepository) -> None:
    respx.get(
        "https://raw.githubusercontent.com/0xB10C/ofac-sanctioned-digital-currency-addresses/lists/sanctioned_addresses_XBT.json"
    ).mock(return_value=httpx.Response(200, json=["1OfacTestAddr1111111111111111111111"]))

    respx.get("https://api.ransomwhe.re/export").mock(
        return_value=httpx.Response(
            200,
            json={
                "result": [
                    {
                        "address": "bc1qransomtest0000000000000000000",
                        "blockchain": "bitcoin",
                        "family": "Conti",
                    },
                    {
                        "address": "0xethignored",
                        "blockchain": "ethereum",
                        "family": "Ignored",
                    },
                ]
            },
        )
    )

    respx.get(
        "https://raw.githubusercontent.com/graphsense/graphsense-tagpacks/master/packs/lazarus.yaml"
    ).mock(
        return_value=httpx.Response(
            200,
            text="""
title: OFAC Tagpack
label: Lazarus Group
abuse: sanction
tags:
- address: 1LazarusMockAddr11111111111111111
  currency: BTC
""",
        )
    )

    # All other tagpacks and PoR snapshot return 404 to test fault isolation
    respx.get(url__regex=r"https://raw\.githubusercontent\.com/graphsense/graphsense-tagpacks/master/packs/.*").mock(
        return_value=httpx.Response(404)
    )
    respx.get(url__regex=r"https://static\.okx\.com/cdn/okx/por/.*").mock(
        return_value=httpx.Response(404)
    )

    svc = AttributionService(repo)
    stats = await svc.sync_public_datasets(force=True)
    assert stats["status"] == "completed"
    assert stats["sources"]["ofac"] == 1
    assert stats["sources"]["ransomwhere"] == 1
    assert stats["sources"]["tagpacks"]["lazarus.yaml"] == 1

    flagged = await repo.list_labels(flagged_only=True, limit=50)
    addrs = {row["address"] for row in flagged}
    assert "1OfacTestAddr1111111111111111111111" in addrs
    assert "bc1qransomtest0000000000000000000" in addrs
    assert "1LazarusMockAddr11111111111111111" in addrs
