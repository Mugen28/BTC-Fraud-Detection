# Bitcoin Mixer Detection & Intelligence Platform

An Arkham-inspired, real-time Bitcoin CoinJoin detection, attribution, and post-mix tracing platform focused on **Wasabi CoinJoin (WabiSabi)** and **Samourai Whirlpool**.

## Key Capabilities

- **Live Pluggable Ingestion:**
  - Out-of-the-box async syncing via public Bitcoin APIs (**Mempool.space / Blockstream Esplora** REST + polling).
  - Clean provider interface (`BlockchainProvider`) with a ready adapter for **Bitcoin Core Full Node** (JSON-RPC).
- **Phase-1 Mixer Detectors:**
  - **Wasabi CoinJoin (WabiSabi):** Identifies coordinator-based multi-denomination CoinJoin rounds using official WabiSabi denomination math (`DenominationBuilder`: `2^i`, `3^i`, `2·3^i`, `10^i`, `2·10^i`, `5·10^i`), input/output thresholds, and `crocs-muni`-inspired false-positive filtering (address reuse & batch payout rejection).
  - **Samourai Whirlpool:** Detects fixed-denomination `5-in / 5-out` pool mixes (`0.5`, `0.05`, `0.01`, `0.001 BTC`), classifies **Premix (`Tx0`)** vs **Remix** inputs, and computes real-time anonymity sets.
- **Post-Mix Analytics & Arkham-Style Pinning:**
  - Tracks **Unspent Mixed BTC** (live UTXO spent status), **Median Anonymity Set** per round, and **Unique Output Amounts** (~2% easily traceable outputs).
  - **Pin Deposit → `Δ AMOUNT` Ranking:** Pin any deposit to sort candidate withdrawals by amount closeness (`Δ AMOUNT` highlighted in green) and time proximity (`Δ TIME`).
  - **Exit Destination Breakdown:** Classifies outgoing mixed UTXOs into Fresh/Unlabeled Wallets vs Known Centralised Exchanges & Swap Services.
- **Public Attribution & Flagged Entities:**
  - Automated ingestion from **OFAC Sanctioned Addresses** (`0xB10C/ofac-sanctioned-digital-currency-addresses`), **Ransomwhere** (`api.ransomwhe.re/export`), and **GraphSense TagPacks** (`graphsense/graphsense-tagpacks` — Lazarus, Hacks, Hydra, Exchanges, Wasabi/Samourai collectors).
  - Full support for adding custom flagged addresses/entities via UI & API.
- **Arkham-Style Dark Dashboard:**
  - Interactive ECharts timelines with drag-to-filter **Brush** selection, Flagged Entries panel, Pin & `Δ AMOUNT` workbench, Rounds explorer, and interactive **Tracer Flow Visualizer**.

## Quick Start (Local Development)

Run the single-command launcher to check/install Python & Node dependencies, initialize the database, run tests, and start both the FastAPI backend and Next.js dashboard:

```bash
chmod +x run.sh
./run.sh
```

- **Dashboard:** http://localhost:3000
- **Backend API & Docs:** http://localhost:8000/docs

### Useful Flags for `run.sh`

```bash
./run.sh --test-only    # Run backend + frontend test suites without starting servers
./run.sh --no-sync      # Start servers without triggering initial public API backfill
```

## Explainer Motion Graphic (`video/`)

A self-contained **Remotion** motion graphic (`1920×1080 @ 30fps`, 64s, 8 scenes) explaining both the backend pipeline (`BlockchainProvider`, `SyncService`, `WabiSabiDetector`, `WhirlpoolDetector`, 5 public attribution sources, `CoSpendClusterer (CIOH)`, `GenericCoinJoinCandidateDetector`) and the frontend dashboard (`Overview`, `Pin & Δ AMOUNT`, `Tracer Visualizer`, and audit timestamps) with **Persian (`dir="rtl"`, `Vazirmatn`) subtitles**.

```bash
cd video
npm install
npm test        # TypeScript check + subtitle bounds/RTL/no-emoji validation
npm run studio  # Open interactive Remotion Studio preview
npm run render  # Render MP4 to video/out/mixwatch-explainer.mp4
```

## Configuration

Copy `.env.example` to `.env` to customize settings (all defaults work out-of-the-box with zero API keys required):

- `DATA_SOURCE=mempool` (`mempool` | `esplora` | `bitcoin_rpc`)
- `MEMPOOL_API_BASE=https://mempool.space/api`
- `INITIAL_SYNC_BLOCKS=3` (fast startup near chain tip without hitting public API rate limits)
- `ENABLE_GRADUAL_BACKFILL=true` / `TARGET_BACKFILL_BLOCKS=120` / `BACKFILL_BLOCKS_PER_CYCLE=2` (politely steps backward on idle cycles)
- `ENABLE_PREMIX_PROVENANCE=true` / `PREMIX_MAX_HOPS=2` (traces 1–2 hops upstream of CoinJoin deposits with CoinJoin/batch guards)
- `LIVE_POLL_INTERVAL_SECONDS=60`
- `DATABASE_PATH=./data/mixer_intel.db` (SQLite storage designed for future ClickHouse migration)

## Documentation

- [Architecture Overview](docs/architecture.md)
- [Detection Heuristics & Post-Mix Math](docs/detection-heuristics.md)
- [API Endpoints & Public Datasets](docs/api-and-datasets.md)
- [Project Rules](AGENTS.md)
