# API Specification & Public Datasets

## 1. Public Datasets & Attribution Sources (`backend/app/attribution/`)

| Source | Type | URL / Repo | License / Notes |
| --- | --- | --- | --- |
| **Mempool.space API** | Live Bitcoin blocks & UTXOs | `https://mempool.space/api` | Public REST API; rate-limited; throttled via token bucket |
| **Blockstream Esplora** | Fallback Bitcoin API | `https://blockstream.info/api` | Same Esplora schema as Mempool.space |
| **0xB10C OFAC List** | Sanctioned BTC addresses | `https://raw.githubusercontent.com/0xB10C/ofac-sanctioned-digital-currency-addresses/lists/sanctioned_addresses_XBT.json` | Nightly automated extraction from US Treasury OFAC SDN |
| **Ransomwhere** | Ransomware BTC addresses | `https://api.ransomwhe.re/export` | Public crowdsourced ransomware tracker |
| **GraphSense TagPacks** | Hacks, darknet, mixers, exchanges, WalletExplorer | `https://github.com/graphsense/graphsense-tagpacks` | Curated YAML packs (`ofac.yaml`, `sinbad_io.yaml`, `blender_io.yaml`, `lazarus.yaml`, `hydra.yaml`, `ransomware.yaml`, `lockbit_tattoos.yaml`, `walletexplorer.yaml`, `exchange-wallets-*.yaml`, etc.) |
| **OKX Proof-of-Reserves** | Official exchange PoR BTC custody wallets | `https://static.okx.com/cdn/okx/por/chain/...zip` | Bounded ZIP/CSV parser verifying OKX custody message + non-empty signature (`por/okx`) |
| **PublicAML v2** | Keyless BTC AML & brand enrichment | `https://intelapi.publicaml.org/v2/enrich` | Free, keyless REST API returning `axes.legal_status`, `axes.actor`, `axes.business` (`cex`, `mixer`), and risk scores |
| **Bundled Exchange Intel** | Self-contained curated BTC entity dataset | `backend/app/attribution/data/known_btc_entities.json` | 130+ verified BTC addresses (Nobitex.ir, Bitbargain, ChangeNOW, OKX, BitMEX, CoinEx, Poolin, etc.) seeded offline |
| **BTC Hot-Wallet Sweeper** | Live inbound depositor harvester | `backend/app/attribution/btc_sweeper.py` | Discovers user deposit/sweep BTC wallets feeding curated exchange hot wallets via Mempool/Esplora |

### Rate Limit & Offline Resilience
- Attribution syncers run asynchronously with timeout & error isolation. If an external source is temporarily unreachable, existing cached labels in SQLite plus built-in seed labels continue serving requests without interruption.
- **PublicAML v2 Guardrails:** Batches at most `10` addresses per request (`1.0s` delay between batches), caches empty lookup results in `sync_meta` (`publicaml_checked_addrs`, 24h TTL) so unknown addresses are not re-queried on every poll, and enters a cooldown window (`publicaml_cooldown_until`, respecting `Retry-After`, default `900s`) automatically on HTTP `429`.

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
| `GET` | `/api/mixers/{mixer}/consolidations` | Post-mix consolidation transactions spending >=2 tracked CoinJoin outputs together |
| `GET` | `/api/tracer/{txid}` | Graph payload (`nodes` + `edges`) around a CoinJoin round or pinned deposit for the Tracer Visualizer |
| `GET` | `/api/labels` | List/search attributed addresses and entities |
| `POST` | `/api/labels` | Add a custom address label / flagged entity |
| `PATCH` | `/api/labels/{address}` | Toggle `is_flagged` state (`flag` / `unflag`) on an existing label |
| `DELETE` | `/api/labels/{address}` | Remove an address label completely |
| `POST` | `/api/sync/trigger` | Trigger an immediate incremental block + attribution sync |
| `POST` | `/api/sync/backfill` | Politely step historical block indexing downward (`blocks` older than `lowest_indexed_block`) |
| `GET` | `/api/discovery/candidates` | List emerging/new CoinJoin candidates outside Wasabi & Whirlpool rules |
| `GET` | `/api/discovery/coordinators` | List recurring fee-sink addresses indicating potential new mixer coordinators |
| `GET` | `/api/alerts` | Real-time security alerts (flagged inflows, post-mix consolidations, coordinator sinks, sync warnings) |
| `POST` | `/api/attribution/enrich-publicaml` | Query keyless PublicAML v2 for unlabeled addresses seen in rounds |
| `POST` | `/api/attribution/trace-premix` | Trace 1–2 upstream funding hops behind recent unflagged CoinJoin inputs |
| `POST` | `/api/attribution/sweep-exchanges` | Harvest inbound BTC depositor wallets flowing into curated exchange hot wallets |
| `POST` | `/api/attribution/import-local` | Import optional JSON/SQLite label exports from `./data/imports` |
