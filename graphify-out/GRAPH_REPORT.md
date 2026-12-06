# Graph Report - bitcoin-mixer-detection  (2026-12-06)

## Corpus Check
- Corpus is ~22,964 words - fits in a single context window. You may not need a graph.

## Summary
- 483 nodes · 1109 edges · 25 communities (15 shown, 10 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 87 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 20
- Community 23
- Community 24

## God Nodes (most connected - your core abstractions)
1. `MixerRepository` - 48 edges
2. `NormalizedTx` - 24 edges
3. `BlockchainProvider` - 23 edges
4. `NormalizedBlock` - 22 edges
5. `BitcoinRpcProvider` - 22 edges
6. `MempoolEsploraProvider` - 22 edges
7. `make_tx()` - 19 edges
8. `WhirlpoolDetector` - 18 edges
9. `OutspendStatus` - 18 edges
10. `WabiSabiDetector` - 17 edges

## Surprising Connections (you probably didn't know these)
- `build_provider()` --uses--> `Settings`  [INFERRED]
  backend/app/api/main.py → backend/app/config.py
- `AttributionService` --uses--> `MixerRepository`  [INFERRED]
  backend/app/attribution/service.py → backend/app/db/repository.py
- `MixerRepository` --uses--> `DetectedRound`  [INFERRED]
  backend/app/db/repository.py → backend/app/detectors/base.py
- `MixerRepository` --uses--> `NormalizedTx`  [INFERRED]
  backend/app/db/repository.py → backend/app/ingestion/base.py
- `SyncService` --uses--> `MixerRepository`  [INFERRED]
  backend/app/ingestion/sync_service.py → backend/app/db/repository.py

## Import Cycles
- None detected.

## Communities (25 total, 10 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.07
Nodes (22): compute_output_metrics(), median_anon_set(), rank_withdrawals_for_pin(), RankedWithdrawal, DetectedRound, InputClassification, MixerType, OutputMetric (+14 more)

### Community 1 - "Community 1"
Cohesion: 0.09
Nodes (43): DashboardPage(), BUCKET_META, ExitBreakdownPanel(), ExitBreakdownPanelProps, FlaggedEntriesPanel(), FlaggedEntriesPanelProps, FlowsExplorer(), FlowsExplorerProps (+35 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (4): lifespan(), MixerRepository, repo(), test_repository_persists_round_labels_and_queries()

### Community 3 - "Community 3"
Cohesion: 0.08
Nodes (9): BlockchainProvider, NormalizedBlock, OutspendStatus, TxInput, SyncService, MockChainProvider, test_full_api_lifecycle_pinning_tracer_and_labels(), FakeProvider (+1 more)

### Community 4 - "Community 4"
Cohesion: 0.11
Nodes (16): create_label(), get_flagged_entries(), get_health(), get_mixer_charts(), get_mixer_exits(), get_mixer_overview(), get_tracer_graph(), list_labels() (+8 more)

### Community 5 - "Community 5"
Cohesion: 0.10
Nodes (6): build_provider(), BitcoinRpcProvider, _btc_to_sats(), MempoolEsploraProvider, test_bitcoin_rpc_provider_normalizes_block_and_prevouts(), test_mempool_provider_paginates_block_and_checks_outspend()

### Community 6 - "Community 6"
Cohesion: 0.13
Nodes (20): devDependencies, jsdom@^25.0.1, tailwindcss@^4.0.0, @tailwindcss/postcss@^4.0.0, @testing-library/react@^16.1.0, @types/node@^22.10.2, @types/react@^19.0.2, @types/react-dom@^19.0.2 (+12 more)

### Community 8 - "Community 8"
Cohesion: 0.15
Nodes (3): create_app(), get_settings(), Settings

### Community 9 - "Community 9"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 11 - "Community 11"
Cohesion: 0.27
Nodes (3): fetch_curated_tagpacks(), parse_tagpack_yaml(), TagPackSpec

### Community 12 - "Community 12"
Cohesion: 0.20
Nodes (6): nextConfig, next@^15.1.3, inter, jetbrainsMono, metadata, next

### Community 13 - "Community 13"
Cohesion: 0.25
Nodes (5): BACKEND_PORT, DATABASE_PATH, FRONTEND_PORT, NEXT_PUBLIC_API_URL, run.sh script

### Community 14 - "Community 14"
Cohesion: 0.29
Nodes (7): dependencies, echarts@^5.6.0, lucide-react@^0.468.0, react@^19.0.0, react-dom@^19.0.0, echarts, react-dom

### Community 15 - "Community 15"
Cohesion: 0.33
Nodes (4): @vitejs/plugin-react@^4.3.4, vitest@^2.1.8, @vitejs/plugin-react, vitest

### Community 16 - "Community 16"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test

## Knowledge Gaps
- **5 isolated node(s):** `bitcoin-mixer-intel`, `DATABASE_PATH`, `BACKEND_PORT`, `FRONTEND_PORT`, `NEXT_PUBLIC_API_URL`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 201 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `MixerRepository` connect `Community 2` to `Community 0`, `Community 3`, `Community 7`, `Community 8`, `Community 10`?**
  _High betweenness centrality (0.105) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `MixerRepository` (e.g. with `AttributionService` and `DetectedRound`) actually correct?**
  _`MixerRepository` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `bitcoin-mixer-intel`, `DATABASE_PATH`, `BACKEND_PORT` to the rest of the system?**
  _5 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.07272727272727272 - nodes in this community are weakly interconnected._
- **Why does `NormalizedTx` connect `Community 0` to `Community 2`, `Community 3`, `Community 5`, `Community 7`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `NormalizedTx` (e.g. with `MixerRepository` and `WabiSabiDetector`) actually correct?**
  _`NormalizedTx` has 5 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._