"""Importer for local arkm crawler Bitcoin wallet exports and Arkham observations."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any

BTC_CHAIN_NAMES = frozenset({"bitcoin", "btc", "xbt"})
ARKM_EXPORT_SUFFIXES = ("_search.json", "_entity.json", "_address.json", "_transfers.json")
FLAGGED_ARKM_TAGS = frozenset(
    {"hack", "hacker", "heist", "sanction", "sanctioned", "ransomware", "darknet", "scam", "exploit"}
)


def _normalize_category(raw_cat: str | None, entity_name: str) -> tuple[str, bool]:
    cat = (raw_cat or "").strip().lower()
    lower_name = entity_name.lower()
    if any(t in cat or t in lower_name for t in ("hack", "heist", "lazarus", "exploit")):
        return "hack", True
    if any(t in cat or t in lower_name for t in ("sanction", "ofac")):
        return "sanction", True
    if "ransom" in cat or "ransom" in lower_name:
        return "ransomware", True
    if "darknet" in cat or "hydra" in lower_name:
        return "darknet", True
    if "mixer" in cat or "coinjoin" in cat or "wasabi" in lower_name or "samourai" in lower_name:
        return "mixer", False
    if any(k in cat for k in ("cex", "exchange")) or "exchange" in lower_name:
        return "exchange", False
    if "swap" in cat or "bridge" in cat or "dex" in cat:
        return "swap", False
    return cat or "exchange", False


def _from_iranian_all_wallets(path: Path) -> list[dict[str, Any]]:
    if not path.is_file():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    labels: list[dict[str, Any]] = []
    targets = data.get("targets") if isinstance(data, dict) else {}
    if not isinstance(targets, dict):
        return []
    for target_key, info in targets.items():
        if not isinstance(info, dict):
            continue
        entity = str(info.get("entity_name") or info.get("display_name") or target_key).strip()
        for w in info.get("wallets") or []:
            if not isinstance(w, dict):
                continue
            if str(w.get("chain") or "").strip().lower() not in BTC_CHAIN_NAMES:
                continue
            addr = str(w.get("address") or "").strip()
            if not addr:
                continue
            labels.append(
                {
                    "address": addr,
                    "entity_name": entity,
                    "category": "exchange",
                    "source": "arkm-crawler/iranian-exchanges",
                    "confidence": "forensic",
                    "is_flagged": False,
                    "notes": str(w.get("label") or f"Imported from {path.name}"),
                }
            )
    return labels


def _from_hot_and_swept_json(path: Path, list_key: str) -> list[dict[str, Any]]:
    if not path.is_file():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    items = data.get(list_key) if isinstance(data, dict) else []
    if not isinstance(items, list):
        return []
    labels: list[dict[str, Any]] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        if str(item.get("chain") or "").strip().lower() not in BTC_CHAIN_NAMES:
            continue
        addr = str(item.get("address") or "").strip()
        if not addr:
            continue
        entity = str(
            item.get("exchange_name") or item.get("exchange_id") or item.get("entity") or "Exchange"
        ).strip()
        labels.append(
            {
                "address": addr,
                "entity_name": entity,
                "category": "exchange",
                "source": f"arkm-crawler/{path.name}",
                "confidence": "forensic",
                "is_flagged": False,
                "notes": str(item.get("role") or item.get("label") or path.name),
            }
        )
    return labels


def _from_crawler_sqlite(db_path: Path) -> list[dict[str, Any]]:
    if not db_path.is_file():
        return []
    labels: list[dict[str, Any]] = []
    con = sqlite3.connect(db_path)
    con.row_factory = sqlite3.Row
    try:
        tables = {
            r[0]
            for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
        }
        if "wallets" in tables:
            cols = {r[1] for r in con.execute("PRAGMA table_info(wallets)").fetchall()}
            entity_col = "exchange_id" if "exchange_id" in cols else ("entity" if "entity" in cols else None)
            if "address" in cols and "chain" in cols:
                sel_entity = entity_col or "'Unknown Exchange'"
                rows = con.execute(
                    f"SELECT address, chain, {sel_entity} AS entity FROM wallets "
                    "WHERE lower(trim(chain)) IN ('bitcoin', 'btc', 'xbt')"
                ).fetchall()
                for row in rows:
                    addr = str(row["address"] or "").strip()
                    if addr:
                        labels.append(
                            {
                                "address": addr,
                                "entity_name": str(row["entity"] or "Exchange").strip(),
                                "category": "exchange",
                                "source": "arkm-crawler/sqlite",
                                "confidence": "forensic",
                                "is_flagged": False,
                                "notes": "Imported from arkm crawler crawler_backup.db",
                            }
                        )
    finally:
        con.close()
    return labels


def _from_arkham_query_exports(directory: Path) -> list[dict[str, Any]]:
    """Safely extract BTC entity observations from saved Arkham JSON exports."""
    labels: list[dict[str, Any]] = []
    for path in sorted(directory.rglob("*.json")):
        if not path.name.endswith(ARKM_EXPORT_SUFFIXES):
            continue
        try:
            doc = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if not isinstance(doc, dict):
            continue

        candidates: list[tuple[dict[str, Any], str]] = []
        doc_chain = str(doc.get("chain") or "")
        if doc.get("address"):
            candidates.append((doc, doc_chain))
        if isinstance(doc.get("arkhamAddresses"), list):
            candidates.extend(
                (a, doc_chain) for a in doc["arkhamAddresses"] if isinstance(a, dict)
            )
        if isinstance(doc.get("transfers"), list):
            for tr in doc["transfers"]:
                if isinstance(tr, dict):
                    tr_chain = str(tr.get("chain") or doc_chain)
                    for key in ("fromAddress", "toAddress"):
                        if isinstance(tr.get(key), dict):
                            candidates.append((tr[key], tr_chain))

        for item, fallback_chain in candidates:
            chain = str(item.get("chain") or fallback_chain or "").strip().lower()
            if chain not in BTC_CHAIN_NAMES:
                continue
            addr = str(item.get("address") or "").strip()
            entity = item.get("arkhamEntity")
            if not addr or not isinstance(entity, dict):
                continue
            entity_name = str(entity.get("name") or entity.get("id") or "").strip()
            if not entity_name:
                continue
            cat, flagged = _normalize_category(entity.get("type"), entity_name)
            tags = entity.get("populatedTags") or entity.get("tags") or []
            if any(
                str((t.get("id") if isinstance(t, dict) else t) or "").lower() in FLAGGED_ARKM_TAGS
                for t in tags
            ):
                flagged = True
            labels.append(
                {
                    "address": addr,
                    "entity_name": entity_name,
                    "category": cat,
                    "source": "arkm-crawler/arkham-export",
                    "confidence": "forensic",
                    "is_flagged": flagged,
                    "notes": f"Arkham observation from {path.name}",
                }
            )
    return labels


def load_arkm_crawler_labels(output_dir: Path | str) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """Collect all Bitcoin labels from an arkm crawler output directory."""
    base = Path(output_dir).expanduser().resolve()
    if not base.exists():
        raise FileNotFoundError(f"arkm crawler directory not found: {base}")

    all_wallets = _from_iranian_all_wallets(base / "iranian_exchanges_all_wallets.json")
    hot_wallets = _from_hot_and_swept_json(base / "iranian_exchanges_hot_wallets.json", "hot_wallets")
    swept_wallets = _from_hot_and_swept_json(base / "onchain_swept_wallets.json", "wallets")
    sqlite_wallets = _from_crawler_sqlite(base / "crawler_backup.db")
    arkham_obs = _from_arkham_query_exports(base)

    # Deduplicate by address, keeping flagged/higher-priority entries
    by_addr: dict[str, dict[str, Any]] = {}
    for entry in all_wallets + hot_wallets + swept_wallets + sqlite_wallets + arkham_obs:
        addr = entry["address"]
        prev = by_addr.get(addr)
        if prev is None or (entry["is_flagged"] and not prev["is_flagged"]):
            by_addr[addr] = entry

    counts = {
        "iranian_exchanges_all_wallets": len(all_wallets),
        "hot_wallets": len(hot_wallets),
        "onchain_swept_wallets": len(swept_wallets),
        "crawler_backup_db": len(sqlite_wallets),
        "arkham_exports": len(arkham_obs),
        "unique_btc_addresses": len(by_addr),
    }
    return list(by_addr.values()), counts
