"""Built-in baseline labels ensuring immediate attribution even offline."""

SEED_LABELS: list[dict[str, object]] = [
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
