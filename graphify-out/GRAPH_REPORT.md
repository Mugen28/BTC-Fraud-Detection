# Graph Report - bitcoin-mixer-detection  (2026-12-06)

## Corpus Check
- Corpus is ~28,777 words - fits in a single context window. You may not need a graph.

## Summary
- 581 nodes · 1409 edges · 24 communities (15 shown, 9 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 114 edges (avg confidence: 0.88)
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
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 22
- Community 23

## God Nodes (most connected - your core abstractions)
1. `MixerRepository` - 62 edges
2. `NormalizedBlock` - 29 edges
3. `NormalizedTx` - 27 edges
4. `BlockchainProvider` - 25 edges
5. `make_tx()` - 23 edges
6. `BitcoinRpcProvider` - 22 edges
7. `MempoolEsploraProvider` - 22 edges
8. `OutspendStatus` - 21 edges
9. `AttributionService` - 20 edges
10. `create_app()` - 18 edges

## Surprising Connections (you probably didn't know these)
- `build_provider()` --uses--> `Settings`  [INFERRED]
  backend/app/api/main.py → backend/app/config.py
- `CoSpendClusterer` --uses--> `NormalizedBlock`  [INFERRED]
  backend/app/attribution/clustering.py → backend/app/ingestion/base.py
- `AttributionService` --uses--> `MixerRepository`  [INFERRED]
  backend/app/attribution/service.py → backend/app/db/repository.py
- `SyncService` --uses--> `AttributionService`  [INFERRED]
  backend/app/ingestion/sync_service.py → backend/app/attribution/service.py
- `MixerRepository` --uses--> `DetectedRound`  [INFERRED]
  backend/app/db/repository.py → backend/app/detectors/base.py

## Import Cycles
- None detected.

## Communities (24 total, 9 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.07
Nodes (55): DashboardPage(), DiscoveryPanel(), DiscoveryPanelProps, KIND_LABELS, BUCKET_LABELS, ExitBreakdownPanel(), ExitBreakdownPanelProps, BUCKET_LABELS (+47 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (14): build_provider(), BlockchainProvider, NormalizedBlock, NormalizedTx, OutspendStatus, TxInput, TxOutput, BitcoinRpcProvider (+6 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (8): lifespan(), CoSpendClusterer, MixerRepository, SyncService, repo(), test_cioh_expands_standard_cospends_but_skips_coinjoins(), test_repository_persists_round_labels_and_queries(), test_sync_service_indexes_whirlpool_and_reconciles_spent()

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (19): compute_output_metrics(), median_anon_set(), RankedWithdrawal, DetectedRound, InputClassification, MixerType, OutputMetric, CandidateRound (+11 more)

### Community 4 - "Community 4"
Cohesion: 0.08
Nodes (24): create_label(), enrich_via_publicaml(), get_flagged_entries(), get_health(), get_mixer_charts(), get_mixer_exits(), get_mixer_overview(), get_tracer_graph() (+16 more)

### Community 5 - "Community 5"
Cohesion: 0.07
Nodes (8): create_app(), get_settings(), Settings, GenericCoinJoinCandidateDetector, MockChainProvider, test_full_api_lifecycle_pinning_tracer_and_labels(), test_discovery_api_lists_candidates_and_recurring_coordinators(), test_generic_detector_identifies_joinmarket_and_rejects_batch_payout()

### Community 6 - "Community 6"
Cohesion: 0.13
Nodes (21): devDependencies, jsdom@^25.0.1, tailwindcss@^4.0.0, @tailwindcss/postcss@^4.0.0, @testing-library/react@^16.1.0, @types/node@^22.10.2, @types/react@^19.0.2, @types/react-dom@^19.0.2 (+13 more)

### Community 7 - "Community 7"
Cohesion: 0.14
Nodes (5): enrich_addresses_via_publicaml(), parse_publicaml_entity(), test_attribution_syncs_ofac_ransomwhere_and_tagpacks(), test_parse_publicaml_v2_entity_sanction_and_cex(), test_publicaml_batch_enrichment_populates_unlabeled_addresses()

### Community 9 - "Community 9"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 10 - "Community 10"
Cohesion: 0.28
Nodes (7): _from_arkham_query_exports(), _from_crawler_sqlite(), _from_hot_and_swept_json(), _from_iranian_all_wallets(), load_arkm_crawler_labels(), _normalize_category(), test_arkm_crawler_importer_reads_json_sqlite_and_observations()

### Community 12 - "Community 12"
Cohesion: 0.27
Nodes (3): fetch_curated_tagpacks(), parse_tagpack_yaml(), TagPackSpec

### Community 13 - "Community 13"
Cohesion: 0.20
Nodes (6): nextConfig, next@^15.1.3, inter, jetbrainsMono, metadata, next

### Community 14 - "Community 14"
Cohesion: 0.25
Nodes (5): BACKEND_PORT, DATABASE_PATH, FRONTEND_PORT, NEXT_PUBLIC_API_URL, run.sh script

### Community 15 - "Community 15"
Cohesion: 0.29
Nodes (7): dependencies, echarts@^5.6.0, lucide-react@^0.468.0, react@^19.0.0, react-dom@^19.0.0, echarts, react-dom

### Community 16 - "Community 16"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test

## Knowledge Gaps
- **5 isolated node(s):** `bitcoin-mixer-intel`, `DATABASE_PATH`, `BACKEND_PORT`, `FRONTEND_PORT`, `NEXT_PUBLIC_API_URL`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 238 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `MixerRepository` connect `Community 2` to `Community 1`, `Community 3`, `Community 5`, `Community 7`, `Community 8`, `Community 10`, `Community 11`?**
  _High betweenness centrality (0.123) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `MixerRepository` (e.g. with `CoSpendClusterer` and `AttributionService`) actually correct?**
  _`MixerRepository` has 6 INFERRED edges - model-reasoned connections that need verification._
- **What connects `bitcoin-mixer-intel`, `DATABASE_PATH`, `BACKEND_PORT` to the rest of the system?**
  _5 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.07317073170731707 - nodes in this community are weakly interconnected._
- **Why does `NormalizedTx` connect `Community 1` to `Community 2`, `Community 3`, `Community 5`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `NormalizedBlock` (e.g. with `CoSpendClusterer` and `BitcoinRpcProvider`) actually correct?**
  _`NormalizedBlock` has 7 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.05809979494190021 - nodes in this community are weakly interconnected._