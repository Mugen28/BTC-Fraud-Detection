# Page Override: Mixer Intelligence Dashboard

Overrides [MASTER.md](../MASTER.md) for `/`.

## Layout Structure (1:1 Alignment with Reference Dashboard)
1. **Fixed Left Sidebar (`240px` desktop, drawer on mobile):**
   - Monochrome geometric logo + `MixWatch` title
   - Navigation list (`Overview`, `Wasabi (WabiSabi)`, `Samourai Whirlpool`, `Pin & Trace`, `Flagged Entities`, `Mixing Rounds`) with solid `#111214` active pill
   - Bottom `#111214` live-sync status card with white rounded icon box (`bg-white text-[#111214]`) and `Sync Live` button
2. **Top Search & Utility Header:**
   - Search bar with `⌘K` badge on left; notification/sync status button + `Labels` pill + active protocol pill on right
3. **Page Header + 3-Card KPI Strip:**
   - **Card 1 (`#111214` Hero Dark Card):** `Unspent Mixed BTC` + USD/UTXO subtext + white rounded-square monochrome icon box
   - **Card 2 (`#FFFFFF` Card):** `Mixing Rounds` + 24h/30d and in/out average
   - **Card 3 (`#FFFFFF` Card):** `Median Anonymity Set` + unique output % and flagged count
4. **2-Column Middle Section (`7/12` + `5/12`):**
   - **Left (`Flow Overtime`):** Single clean smooth dual-spline ECharts area/line chart (`Volume In` vs `Volume Out`) with continuous time-bucket padding, subtle horizontal dashed grid, clean white hover tooltip card, and `Hourly / Daily` toggle
   - **Right (`Flagged Entries` / `Exit Destinations`):** Clean list rows with `36x36` `#F3F4F6` monochrome icon boxes, entity name, round count, and status dot + BTC volume
5. **Full-Width Bottom Workbench (`Pin & Trace` / `Latest Mixing Rounds`):**
   - Header with monochrome toolbar buttons (`Flagged Only`, `Labels`, `Export CSV`)
   - Spacious light-mode tables with `Pin` (turns `#111214` when active), green `#ECFDF5` / `#059669` `Δ AMOUNT` highlights, and `Visualize` tracer drawer trigger
