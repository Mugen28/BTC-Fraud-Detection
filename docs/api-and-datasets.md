# API Specification & Public Datasets

## 1. Public Datasets & Attribution Sources (`backend/app/attribution/`)

| Source | Type | URL / Repo | License / Notes |
| --- | --- | --- | --- |
| **Mempool.space API** | Live Bitcoin blocks & UTXOs | `https://mempool.space/api` | Public REST API; rate-limited; throttled via token bucket |
| **Blockstream Esplora** | Fallback Bitcoin API | `https://blockstream.info/api` | Same Esplora schema as Mempool.space |
| **0xB10C OFAC List** | Sanctioned BTC addresses | `https://raw.githubusercontent.com/0xB10C/ofac-sanctioned-digital-currency-addresses/lists/sanctioned_addresses_XBT.json` | Nightly automated extraction from US Treasury OFAC SDN |
| **Ransomwhere** | Ransomware BTC addresses | `https://api.ransomwhe.re/export` | Public crowdsourced ransomware tracker |
| **GraphSense TagPacks** | Hacks, darknet, mixers, exchanges | `https://github.com/graphsense/graphsense-tagpacks` | Curated YAML packs (`lazarus.yaml`, `binance_hack.yaml`, `hydra.yaml`, `wasabi_collector.yaml`, `samourai.yaml`, `exchange-wallets-*.yaml`) |

### Rate Limit & Offline Resilience
- Attribution syncers run asynchronously with timeout & error isolation. If an external source is temporarily unreachable, existing cached labels in SQLite plus built-in seed labels continue serving requests without interruption.

---

## 2. Backend REST API (`http://localhost:8000`)

All endpoints return JSON. Interactive OpenAPI docs are available at `/docs`.

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service health, active data source (`mempool` / `bitcoin_rpc`), latest indexed block, and sync status |
| `GET` | `/api/mixers/{mixer}/overview` | KPI metrics: unspent mixed BTC/USD/coins, 24h & 30d rounds, volume in/out, median anonymity set, unique output % |
| `GET` | `/api/mixers/{mixer}/charts` | Time-series buckets (`day` or `hour`): mixed coins over time, volume in vs out, rounds per day |
| `GET` | `/api/mixers/{mixer}/rounds` | Paginated mixing rounds with optional `start_ts`, `end_ts`, and `search` filters |
| `GET` | `/api/mixers/{mixer}/deposits` | Filterable deposits (inputs to rounds) with `entity`, `flagged_only`, `start_ts`, `end_ts`, `search` |
| `GET` | `/api/mixers/{mixer}/withdrawals` | Withdrawals (outputs from rounds) with optional `pin_txid` & `pin_vin` to rank by `Δ AMOUNT` and `Δ TIME` |
| `GET` | `/api/mixers/{mixer}/flagged` | Flagged Entries list: entities sending funds into mixer rounds, BTC volume, and round counts |
| `GET` | `/api/mixers/{mixer}/exits` | Exit breakdown: Fresh/Unlabeled Wallets vs Centralised Exchanges vs Cross-Chain Swaps / Services |
| `GET` | `/api/tracer/{txid}` | Graph payload (`nodes` + `edges`) around a CoinJoin round or pinned deposit for the Tracer Visualizer |
| `GET` | `/api/labels` | List/search attributed addresses and entities |
| `POST` | `/api/labels` | Add a custom address label / flagged entity |
| `DELETE` | `/api/labels/{address}` | Remove a custom address label |
| `POST` | `/api/sync/trigger` | Trigger an immediate incremental block + attribution sync |
