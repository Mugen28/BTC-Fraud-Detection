# Graph Report - bitcoin-mixer-detection  (2026-12-06)

## Corpus Check
- Corpus is ~23,626 words - fits in a single context window. You may not need a graph.

## Summary
- 490 nodes · 1131 edges · 19 communities (14 shown, 5 thin omitted)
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
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 17
- Community 18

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

## Communities (19 total, 5 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.08
Nodes (49): DashboardPage(), BUCKET_LABELS, ExitBreakdownPanel(), ExitBreakdownPanelProps, BUCKET_LABELS, FlaggedEntriesPanel(), IntelligenceSideCardProps, exportFlowsCsv() (+41 more)

### Community 1 - "Community 1"
Cohesion: 0.05
Nodes (11): create_app(), get_settings(), Settings, BlockchainProvider, NormalizedBlock, OutspendStatus, SyncService, MockChainProvider (+3 more)

### Community 2 - "Community 2"
Cohesion: 0.07
Nodes (21): compute_output_metrics(), median_anon_set(), RankedWithdrawal, DetectedRound, InputClassification, MixerType, OutputMetric, build_wabisabi_denominations() (+13 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (7): fetch_ofac_labels(), fetch_ransomwhere_labels(), AttributionService, fetch_curated_tagpacks(), parse_tagpack_yaml(), TagPackSpec, test_attribution_syncs_ofac_ransomwhere_and_tagpacks()

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (4): lifespan(), MixerRepository, repo(), test_repository_persists_round_labels_and_queries()

### Community 5 - "Community 5"
Cohesion: 0.09
Nodes (18): create_label(), get_flagged_entries(), get_health(), get_mixer_charts(), get_mixer_exits(), get_mixer_overview(), get_tracer_graph(), list_labels() (+10 more)

### Community 6 - "Community 6"
Cohesion: 0.10
Nodes (6): build_provider(), BitcoinRpcProvider, _btc_to_sats(), MempoolEsploraProvider, test_bitcoin_rpc_provider_normalizes_block_and_prevouts(), test_mempool_provider_paginates_block_and_checks_outspend()

### Community 7 - "Community 7"
Cohesion: 0.13
Nodes (20): devDependencies, jsdom@^25.0.1, tailwindcss@^4.0.0, @tailwindcss/postcss@^4.0.0, @testing-library/react@^16.1.0, @types/node@^22.10.2, @types/react@^19.0.2, @types/react-dom@^19.0.2 (+12 more)

### Community 8 - "Community 8"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 9 - "Community 9"
Cohesion: 0.20
Nodes (6): nextConfig, next@^15.1.3, inter, jetbrainsMono, metadata, next

### Community 10 - "Community 10"
Cohesion: 0.25
Nodes (5): BACKEND_PORT, DATABASE_PATH, FRONTEND_PORT, NEXT_PUBLIC_API_URL, run.sh script

### Community 11 - "Community 11"
Cohesion: 0.29
Nodes (7): dependencies, echarts@^5.6.0, lucide-react@^0.468.0, react@^19.0.0, react-dom@^19.0.0, echarts, react-dom

### Community 12 - "Community 12"
Cohesion: 0.33
Nodes (4): @vitejs/plugin-react@^4.3.4, vitest@^2.1.8, @vitejs/plugin-react, vitest

### Community 13 - "Community 13"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test

## Knowledge Gaps
- **5 isolated node(s):** `bitcoin-mixer-intel`, `DATABASE_PATH`, `BACKEND_PORT`, `FRONTEND_PORT`, `NEXT_PUBLIC_API_URL`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 202 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `MixerRepository` connect `Community 4` to `Community 1`, `Community 2`, `Community 3`?**
  _High betweenness centrality (0.102) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `MixerRepository` (e.g. with `AttributionService` and `DetectedRound`) actually correct?**
  _`MixerRepository` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `bitcoin-mixer-intel`, `DATABASE_PATH`, `BACKEND_PORT` to the rest of the system?**
  _5 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.08257229832572298 - nodes in this community are weakly interconnected._
- **Why does `NormalizedTx` connect `Community 2` to `Community 1`, `Community 3`, `Community 4`, `Community 6`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `NormalizedTx` (e.g. with `MixerRepository` and `WabiSabiDetector`) actually correct?**
  _`NormalizedTx` has 5 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.054987212276214836 - nodes in this community are weakly interconnected._