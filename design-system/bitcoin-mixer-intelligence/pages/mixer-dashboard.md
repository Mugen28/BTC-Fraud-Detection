# Page Override: Mixer Intelligence Dashboard

Overrides [MASTER.md](../MASTER.md) for the Arkham-inspired Bitcoin Mixer Intelligence dashboard (`/`).

## Visual Identity (Arkham Intelligence Aesthetic)
- **Theme:** Deep Obsidian Dark Terminal (`#090D16` canvas, `#101624` cards/panels, `#161F30` elevated hover rows, `#1E293B` 1px hairline borders).
- **Typography:** `Inter` (body & headers) + `JetBrains Mono` / `Fira Code` (txids, addresses, BTC/sats amounts, `Δ AMOUNT`, timestamps) with `font-variant-numeric: tabular-nums`.
- **Semantic Accents:**
  - **Emerald Match (`#10B981` / `rgba(16,185,129,0.14)` bg):** Close `Δ AMOUNT` candidate withdrawals when a deposit is pinned.
  - **Amber / Bitcoin (`#F59E0B`):** Primary action, Wasabi WabiSabi accent, pinned row ring.
  - **Cyan / Whirlpool (`#38BDF8`):** Samourai Whirlpool pool accent, flow edges.
  - **Crimson Flagged (`#EF4444`):** Sanctioned / Hacker / Ransomware / Darknet flagged entities.
  - **Violet (`#8B5CF6`):** Unique-amount output warning badges (~2% identifiable outputs).

## Layout Structure
1. **Top Command Bar:** Logo + Mixer Switcher (`Wasabi CoinJoin (WabiSabi)` | `Samourai Whirlpool`), Live Sync Indicator (`Tip Block #...`, `Sync Now` button), Global Address/TxID/Entity Search, Custom Labels Manager trigger.
2. **KPI Strip (4–5 compact dense cards):**
   - Unspent Mixed BTC (+ live USD value & coin count)
   - Rounds (24h & 30d)
   - Volume In vs Out (BTC)
   - Anonymity Health (Median Anon Set & Unique Output %)
3. **Interactive Timeline Charts (ECharts with Brush Selection):**
   - Mixed Coins / Unspent Over Time (Area/Line)
   - Money In vs Money Out (Stacked/Grouped Bar)
   - Rounds per Day (Bar)
   - *Interaction:* Dragging (brush) across any chart filters the Deposits, Withdrawals, and Rounds tables below to that exact time window, with a clear `Reset Range` pill.
4. **Intelligence Split Row (Flagged Entries + Exit Destinations):**
   - **Flagged Entries:** Ranked table of flagged entities (`Lazarus Group`, `OFAC`, `Ransomwhere`, `Hack`, custom tags) showing BTC entered and rounds count; clicking filters deposits to that entity.
   - **Where Mixed Coins Come Out:** Horizontal stacked bar + breakdown (`Fresh / Unlabeled Wallets`, `Centralised Exchanges`, `Cross-Chain Swaps / Services`).
5. **Pin & Trace Workbench (Deposits ↔ Withdrawals):**
   - Left pane: **Deposits** (filterable by entity, flagged-only, address/txid). Clicking **Pin** highlights the deposit.
   - Right pane: **Withdrawals** — when a deposit is pinned, withdrawals automatically sort by combined **amount closeness (`Δ AMOUNT`)** and **time proximity (`Δ TIME`)**, highlighting strong matches in emerald green (`Δ AMOUNT`).
   - Action button on any row/pair opens the **Tracer Visualizer Drawer** (interactive node-edge graph: `Source Entity -> Input UTXO -> CoinJoin Round -> Candidate Outputs -> Exit Destination`).
6. **Mixing Rounds Explorer Table:** Paginated/filterable list of detected rounds with `TxID`, `Block / Time`, `Inputs / Outputs`, `Median Anon Set`, `Unique Outputs`, and `Volume (BTC)`.
