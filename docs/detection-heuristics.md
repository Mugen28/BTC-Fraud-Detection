# Detection Heuristics & Post-Mix Analysis

This document specifies the exact heuristics implemented for Phase-1 target mixers (**Samourai Whirlpool** and **Wasabi CoinJoin / WabiSabi**) and post-mix tracking, informed by open-source research (`WalletWasabi`, `crocs-muni/coinjoin-analysis`, `itas-hu/dumplings`).

---

## 1. Samourai Whirlpool (`backend/app/detectors/whirlpool.py`)

Samourai Whirlpool uses fixed-denomination pools and a strict `5-in / 5-out` CoinJoin topology.

### Supported Pool Sizes (Satoshis)
- `50_000_000` (`0.5 BTC`)
- `5_000_000` (`0.05 BTC`)
- `1_000_000` (`0.01 BTC`)
- `100_000` (`0.001 BTC`)

### Detection Rules
1. **Topology:** Exactly `5` inputs and `5` outputs (`len(vin) == 5 and len(vout) == 5`), excluding coinbase transactions.
2. **Equal Output Denomination:** All `5` outputs have the exact same value `P` matching one of the Whirlpool pool sizes.
3. **Input Validity:** Every input has value `>= P` and `<= P + MAX_WHIRLPOOL_INPUT_BUFFER` (to cover miner fee allowances from `Tx0`, typically within `P` to `P + 150_000` sats, or up to `1.15 * P` for small pools like `0.001 BTC`).
4. **No Output Address Reuse:** All 5 output addresses are distinct, and none appear in the input addresses.
5. **Input Classification (`Premix` vs `Remix`):**
   - **Remix input:** Input value equals `P` exactly (came from a prior Whirlpool mix output).
   - **Premix input:** Input value `> P` (came from a `Tx0` premix split).

### Anonymity Set
For a standard 5-output Whirlpool mix, each output has a base round anonymity set of `5` (and grows exponentially across remix hops).

---

## 2. Wasabi CoinJoin / WabiSabi (`backend/app/detectors/wabisabi.py`)

Wasabi 2.x (WabiSabi) uses flexible, credential-based multi-denomination CoinJoin rounds rather than a single fixed pool size.

### Official WabiSabi Standard Denominations
Derived directly from `WalletWasabi`'s `DenominationBuilder.CreateDenominations`:
Union of `{ 2^i, 3^i, 2·3^i, 10^i, 2·10^i, 5·10^i }` satoshis within `[5_000, 100_000_000_000]`.

### Detection Rules & False-Positive Guards (`crocs-muni` inspired)
1. **Scale Threshold:** Non-coinbase transaction with at least `MIN_WABISABI_INPUTS` (default `15`, covering post-zkSNACKs coordinators) and `MIN_WABISABI_OUTPUTS` (default `20`).
2. **Standard Denomination Ratio:** At least `65%` of outputs match the official WabiSabi standard denomination set (`DenominationBuilder` values).
3. **Equal-Output Clustering (Anonymity Structure):** Must contain multiple repeated output amounts (`>= 3` distinct denominations appearing `>= 2` times, and at least `50%` of outputs sharing an amount with at least one other output in the same tx).
4. **False-Positive Rejection (`crocs-muni/coinjoin-analysis`):**
   - **Address Reuse Guard:** Reject if output address reuse ratio or input-output address overlap exceeds `15%` (exchange batch payouts often reuse change/hot wallet addresses).
   - **OpReturn / Dust Spam Guard:** Reject if dominated by `OP_RETURN` or sub-dust outputs.
   - **SegWit / Taproot Script Profile:** WabiSabi inputs/outputs are predominantly `P2WPKH` (`v0_p2wpkh`) or `P2TR` (`v1_p2tr`). Bonus confidence if coordinator fee pattern or known Wasabi fee collector address appears.

---

## 3. Post-Mix Analytics & `Δ AMOUNT` Pinning (`backend/app/detectors/analyzer.py`)

### Round Metrics
- **Output Anonymity Set (`anon_set`):** Count of outputs in the same round sharing the exact same `value_sats`.
- **Median Anonymity Set:** Median of `anon_set` across all outputs in the round.
- **Unique Amount Outputs (`is_unique_amount`):** Outputs with `anon_set == 1` (no other output in the round shares that value — e.g., ~2% in Wasabi rounds).

### Pin Deposit & Withdrawal Ranking (`Δ AMOUNT` + `Δ TIME`)
When an investigator pins an input deposit `(txid, vin, value_in, time_in)`:
1. Candidate withdrawals are selected from the **same round** (exact structural candidate outputs) and optionally across **nearby rounds within a time window** (`±window_hours`, default `24h`).
2. For each candidate withdrawal `(out_txid, vout, value_out, time_out)`:
   - `delta_amount_sats = abs(value_out - value_in)`
   - `delta_amount_pct = delta_amount_sats / max(value_in, 1)`
   - `delta_time_seconds = abs(time_out - time_in)`
   - **Match Score (lower = stronger lead):** Weighted normalized combination of `delta_amount_pct`, `delta_time_seconds`, and a bonus if the output is `is_unique_amount` or shares the exact round.
   - **Green `Δ AMOUNT` Highlight:** Flagged `is_close_amount = True` when `delta_amount_pct <= 0.02` (within 2% of the pinned deposit, accounting for mining/coordinator fees).

### Limitations
- CoinJoin rounds intentionally break deterministic 1-to-1 links; `Δ AMOUNT` and `Δ TIME` provide probabilistic investigative leads, **not** cryptographic proof of ownership.
- Cross-round consolidation (post-mix merges) and multi-output decomposition in WabiSabi mean a single deposit may split into multiple standard denominations whose sum approximates `value_in - fee`.

---

## 4. New Mixer Discovery & CIOH Expansion (`discovery.py` & `clustering.py`)

### Protocol-Agnostic CoinJoin Candidate Detection (`GenericCoinJoinCandidateDetector`)
Transactions not matched by `WhirlpoolDetector` or `WabiSabiDetector` are evaluated for emerging CoinJoin structures:
- `input_count >= 5` and `spendable_outputs >= 5`, non-coinbase.
- Address reuse `< 15%` and input/output address overlap `< 15%`.
- At least `40%` of spendable outputs belong to equal-denomination clusters (`>= 3` outputs for single-denomination JoinMarket style, or `>= 2` repeated denominations).
- **Coordinator Fee Sink Discovery:** Extracts the smallest unique output (`<= 0.01 BTC` and `< 3%` of total output) as `fee_sink_address`; recurring sinks across multiple candidate rounds highlight potential new coordinators.

### Conservative Co-Spend Clustering (`CoSpendClusterer`)
- Applies the **Common-Input-Ownership Heuristic (CIOH)** strictly to **non-CoinJoin** multi-input transactions (`2 <= unique_inputs <= 80`) when all flagged anchors in the transaction agree on a single flagged entity.
- Applies a conservative **Same-Script-Family Change Candidate Heuristic** (`infer_same_family_change_output`, adapted from `AML_Real`) on non-CoinJoin `1-in / 2-out` transactions spending a known flagged address: attributes an unequal, non-reused output only when **strictly one** output matches the input's `script_type`.
- Never propagates labels across detected CoinJoin or candidate CoinJoin transactions.

### Post-Mix Consolidation & Peel-Step Patterns (`postmix_consolidations` & `is_peel_step_tx`)
- **Post-Mix Consolidation:** `MixerRepository.record_postmix_consolidations_from_txs` flags non-CoinJoin transactions whose inputs spend `>= 2` tracked `round_outputs` together, exposing anonymity-degrading merges via `GET /api/mixers/{mixer}/consolidations`.
- **Peel-Step Recognition:** `is_peel_step_tx` detects `1-in / 2-out` transfers with `max_out >= 4 * min_out` and `min_out > 546` sats along pre-mix chains.

### Bounded 1–2 Hop Pre-Mix Provenance Tracing (`PreMixProvenanceTracer`, `backend/app/attribution/premix_tracer.py`)
- Threat actors rarely move coins directly (`0-hop`) from a sanctioned/hacked address straight into a CoinJoin round. `PreMixProvenanceTracer` fetches up to `1–2` upstream funding transactions (`prev_txid`) behind recent unflagged `round_inputs` via `BlockchainProvider.get_transaction`.
- **False-Positive Guards:**
  - Stops and refuses taint propagation whenever an ancestor transaction is a coinbase reward, matches any CoinJoin detector (`Whirlpool`, `WabiSabi`, or `GenericCoinJoinCandidateDetector`), or distributes to `> 15` spendable outputs (exchange/batch payout filter).
  - For Hop-2 expansion, skips Hop-1 fan-ins exceeding `6` inputs and propagates only when all flagged ancestors identify a single consistent `(entity_name, category)`.
  - Persists checked `prev_txid` values in `sync_meta` (`premix_checked_txids`, 24h TTL) to prevent redundant API lookups.
- **Limitations:** Relies on `get_transaction` support from Mempool/Esplora or Bitcoin Core RPC (`txindex=1` or reachable prevouts) and marks propagated deposits with `confidence = "heuristic"` and `source = "premix/{hop}hop"`.
