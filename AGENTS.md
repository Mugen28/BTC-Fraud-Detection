# Project Rules — Bitcoin Mixer Detection & Intelligence Platform

These rules apply to all work in this repository.

## 1. Git Discipline
- Every logical change, feature, fix, test addition, or documentation update **must be committed** to Git with a descriptive [Conventional Commit](https://www.conventionalcommits.org/) message (e.g., `feat(detector): ...`, `fix(api): ...`, `test(whirlpool): ...`, `docs: ...`).
- Do not bundle unrelated changes into a single commit.
- Never commit secrets, `.env` credentials, API keys, or local database dumps.

## 2. Documentation Sync
- Documentation (`README.md`, architecture docs, API specs, detection heuristic docs in `docs/`) **must be updated** alongside any code, schema, configuration, or workflow changes.
- Every new module, heuristic, and configuration variable must be documented with its purpose, inputs/outputs, and limitations.

## 3. Codebase Knowledge Graph (`graphify`)
- Maintain an up-to-date `graphify` knowledge graph (`graphify-out/`) for this repository and query `graphify` MCP (or `graphify query`) before manual broad exploration once the graph exists.
- Re-run incremental updates (`graphify . --update`) after adding or refactoring modules so the graph stays accurate.

## 4. UI/UX Design Skill (`ui-ux-pro-max`)
- All frontend design, layout, visual hierarchy, and component polish **must follow** the `ui-ux-pro-max` skill (`https://github.com/nextlevelbuilder/ui-ux-pro-max-skill`) in addition to the target Arkham-style dark intelligence dashboard experience.
- Verify UI changes visually in a real browser (responsive layout, charts, tables, interactive pinning/tracing flows) before marking UI tasks complete.

## 5. Comprehensive Testing & Zero-Regression Gate
- **Every implemented feature and module must have automated tests** (unit tests for CoinJoin detectors, `Δ AMOUNT` / anonymity set math, and heuristics; integration tests with mocked/recorded API & RPC payloads for ingestion and APIs; end-to-end / component tests for the web UI).
- **Run tests at every step** after making changes and before committing. Never consider a step complete or commit code if tests fail.

## 6. Leverage Open-Source Tools & Public Data
- Before reimplementing complex Bitcoin/CoinJoin parsing, clustering heuristics, or entity attribution pipelines from scratch, search for and evaluate proven open-source libraries, tools, and public label datasets/APIs.
- Document any adopted open-source dependencies, licenses, and external API rate limits/constraints.

## 7. Architecture Scope & Priorities
- **Target Mixers (Phase 1):** Focus strictly on **Wasabi CoinJoin (WabiSabi)** and **Samourai Whirlpool**.
- **Data Sources:** Build a pluggable ingestion interface supporting **public Bitcoin APIs** (e.g., Mempool.space / Blockstream Esplora) immediately, with a clean adapter path for **Bitcoin Core Full Node** (RPC / ZMQ).
- **Attribution & Labels:** Integrate public entity/address label repositories and APIs alongside support for custom flagged entity lists.
- **Deployment Path:** Run cleanly on local development machines now, structured for production deployment as a live multi-service system on a server (e.g., Docker Compose / systemd).
