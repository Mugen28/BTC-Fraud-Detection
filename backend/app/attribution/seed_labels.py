"""Built-in baseline and vendored BTC entity labels ensuring immediate attribution offline."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

_DATA_FILE = Path(__file__).resolve().parent / "data" / "known_btc_entities.json"

CORE_SEED_LABELS: list[dict[str, Any]] = [
    {
        "address": "bc1qs604c7jv6amk4cxqlnvuxv26hv3e48cds4m0ew",
        "entity_name": "Wasabi Fee Collector",
        "category": "coinjoin",
        "source": "seed/wasabi",
        "confidence": "forensic",
        "is_flagged": False,
        "notes": "Wasabi CoinJoin coordinator fee address",
    },
    {
        "address": "bc1qa24tsgchvuxsaccp8vrnkfd85hrcpafg20kmjw",
        "entity_name": "Wasabi Fee Collector",
        "category": "coinjoin",
        "source": "seed/wasabi",
        "confidence": "forensic",
        "is_flagged": False,
        "notes": "Wasabi CoinJoin coordinator fee address",
    },
    {
        "address": "134r8iHv69xdT6p5qVKTsHrcUEuBVZAYak",
        "entity_name": "Lazarus Group",
        "category": "sanction",
        "source": "seed/ofac",
        "confidence": "authority_data",
        "is_flagged": True,
        "notes": "OFAC Lazarus Group XBT address",
    },
    {
        "address": "34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo",
        "entity_name": "Binance Cold Wallet",
        "category": "exchange",
        "source": "seed/exchange",
        "confidence": "forensic",
        "is_flagged": False,
        "notes": "Known Binance reserve wallet",
    },
    {
        "address": "bc1qm34lsc65zpw79lxes69zkqmk6ee3ewf0j77s3h",
        "entity_name": "Binance Hot Wallet",
        "category": "exchange",
        "source": "seed/exchange",
        "confidence": "forensic",
        "is_flagged": False,
        "notes": "Known Binance hot wallet",
    },
]


def load_bundled_seed_labels() -> list[dict[str, Any]]:
    """Return core seed labels merged with vendored exchange/entity BTC labels."""
    by_addr: dict[str, dict[str, Any]] = {}
    if _DATA_FILE.is_file():
        loaded = json.loads(_DATA_FILE.read_text(encoding="utf-8"))
        if isinstance(loaded, list):
            for entry in loaded:
                if isinstance(entry, dict) and entry.get("address"):
                    by_addr[str(entry["address"]).strip()] = entry
    for item in CORE_SEED_LABELS:
        by_addr[str(item["address"]).strip()] = item
    return list(by_addr.values())


SEED_LABELS: list[dict[str, Any]] = load_bundled_seed_labels()
