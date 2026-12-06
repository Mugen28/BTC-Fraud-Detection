# System Architecture

## 1. High-Level Pipeline

```
+---------------------------+      +---------------------------+
|  Public Bitcoin APIs      |      |  Bitcoin Core Full Node   |
|  (Mempool.space / Esplora)|      |  (JSON-RPC Adapter)       |
+-------------+-------------+      +-------------+-------------+
              |                                  |
              +----------------+-----------------+
                               |
                               v
                 [ Pluggable Ingestion Layer ]
                 (BlockchainProvider interface)
                               |
                               v
                 [ CoinJoin Detection Engine ]
                 - Samourai Whirlpool Detector
                 - Wasabi WabiSabi Detector
                 - Anonymity Set & Unique Output Analyzer
                               |
              +----------------+-----------------+
              |                                  |
              v                                  v
  [ Attribution Engine ]              [ Storage Repository ]
  - OFAC (0xB10C)                     - SQLite (local async)
  - Ransomwhere API                   - ClickHouse-ready schema
  - GraphSense TagPacks
  - Custom Flagged Entities
              |                                  |
              +----------------+-----------------+
                               |
                               v
                   [ FastAPI REST Service ]
                               |
                               v
               [ Next.js Intelligence Dashboard ]
               - ECharts Brush Timelines
               - Pin Deposit -> Δ AMOUNT Ranker
               - Interactive Tracer Flow Graph
```

## 2. Pluggable Data Ingestion (`backend/app/ingestion/`)

All blockchain access flows through `BlockchainProvider` (`base.py`), which yields normalized `NormalizedBlock` and `NormalizedTx` models:

- **`MempoolEsploraProvider` (`mempool_api.py`):** Uses `mempool.space/api` (or any Esplora-compatible endpoint such as `blockstream.info/api`). Includes token-bucket rate limiting, exponential backoff on HTTP 429, and UTXO spent-status lookup (`/tx/{txid}/outspend/{vout}`).
- **`BitcoinRpcProvider` (`bitcoin_rpc.py`):** Connects to `bitcoind` (`verbosity=2` `getblock`, `getrawtransaction`, `gettxout` for unspent status) using basic auth JSON-RPC. Zero detector code changes are needed to switch from public APIs to a local full node.

## 3. Storage & Future ClickHouse Migration (`backend/app/db/`)

For frictionless local execution without Docker, persistence defaults to async **SQLite (`aiosqlite`)** with WAL mode enabled. All queries are encapsulated behind `MixerRepository`:

- `blocks`: Indexed block heights, hashes, timestamps, `indexed_at`.
- `mixer_rounds`: Detected WabiSabi and Whirlpool transactions (`txid`, `mixer_type`, `pool_size_sats`, `input_count`, `output_count`, `total_in_sats`, `total_out_sats`, `fee_sats`, `median_anon_set`, `unique_output_count`, `confidence`, `indexed_at`).
- `round_inputs`: Input UTXOs (`round_txid`, `vin`, `prev_txid`, `prev_vout`, `address`, `value_sats`, `is_remix`, `tx0_txid`, `timestamp`).
- `round_outputs`: Output UTXOs (`round_txid`, `vout`, `address`, `value_sats`, `anon_set`, `is_unique_amount`, `is_spent`, `spent_txid`, `spent_at`, `exit_address`, `exit_category`, `exit_entity`).
- `address_labels`: Attributed entities (`address`, `entity_name`, `category`, `source`, `confidence`, `is_flagged`, `created_at`, `updated_at`).
- `mixer_candidates`: Emerging CoinJoin / new-mixer candidate transactions (`txid`, `candidate_kind`, `fee_sink_address`, `timestamp`, `discovered_at`).
- `daily_metrics` / SQL views: Pre-aggregated time-series rollups matching ClickHouse `SummingMergeTree` / `ReplacingMergeTree` semantics for seamless future migration.

## 4. Background Sync Worker

On FastAPI startup (unless `ENABLE_BACKGROUND_SYNC=false`), `SyncService` runs an asyncio loop:
1. Syncs public attribution datasets (`OFAC`, `Ransomwhere`, `GraphSense TagPacks`) into `address_labels` (cached with configurable TTL).
2. Fetches the latest `INITIAL_SYNC_BLOCKS` from the tip if the DB is behind, runs Whirlpool, WabiSabi, and generic candidate detectors on every transaction, computes anonymity sets, runs `CoSpendClusterer`, and enriches input/output labels.
3. On idle poll cycles where zero new tip blocks appeared (`ENABLE_GRADUAL_BACKFILL=true`), politely steps downward behind `lowest_indexed_block` (`BACKFILL_BLOCKS_PER_CYCLE` blocks per cycle toward `TARGET_BACKFILL_BLOCKS`).
4. Runs `PreMixProvenanceTracer` (`ENABLE_PREMIX_PROVENANCE=true`) to inspect up to `PREMIX_MAX_HOPS` upstream transactions behind recent unflagged CoinJoin deposit inputs and refreshes `is_spent` / exit destination status on tracked unspent mixed outputs.
