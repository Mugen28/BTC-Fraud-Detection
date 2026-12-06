export type MixerSlug = "wabisabi" | "whirlpool";

export interface HealthStatus {
  status: string;
  data_source: string;
  lowest_indexed_block?: number | null;
  highest_indexed_block: number | null;
  indexed_block_count?: number;
  tip_height: number | null;
  last_block_sync_ts: number | null;
  last_attribution_sync_ts?: number | null;
  is_syncing: boolean;
  last_sync_error: string | null;
  btc_usd_price: number;
  label_count: number;
}

export interface MixerOverview {
  mixer_type: MixerSlug;
  unspent_mixed_sats: number;
  unspent_mixed_btc: number;
  unspent_mixed_usd: number;
  unspent_coin_count: number;
  total_rounds: number;
  rounds_24h: number;
  rounds_30d: number;
  total_in_btc: number;
  total_out_btc: number;
  in_24h_btc: number;
  out_24h_btc: number;
  in_30d_btc: number;
  out_30d_btc: number;
  avg_median_anon_set: number;
  avg_inputs_per_round: number;
  avg_outputs_per_round: number;
  unique_output_pct: number;
  flagged_entity_count: number;
  btc_usd_price: number;
}

export interface ChartPoint {
  bucket_ts: number;
  rounds_count: number;
  volume_in_btc: number;
  volume_out_btc: number;
  mixed_coins_count: number;
  avg_anon_set: number;
  cumulative_mixed_btc: number;
}

export interface MixingRound {
  txid: string;
  mixer_type: MixerSlug;
  block_height: number;
  block_hash: string;
  timestamp: number;
  indexed_at?: number;
  pool_size_sats: number | null;
  pool_size_btc: number | null;
  input_count: number;
  output_count: number;
  total_in_btc: number;
  total_out_btc: number;
  fee_btc: number;
  median_anon_set: number;
  unique_output_count: number;
  confidence: number;
}

export interface DepositItem {
  round_txid: string;
  vin: number;
  prev_txid: string;
  prev_vout: number;
  address: string | null;
  value_sats: number;
  value_btc: number;
  is_remix: boolean;
  timestamp: number;
  block_height: number;
  indexed_at?: number;
  entity_name: string | null;
  entity_category: string | null;
  is_flagged: boolean;
}

export interface WithdrawalItem {
  round_txid: string;
  vout: number;
  address: string | null;
  value_sats: number;
  value_btc: number;
  anon_set: number;
  is_unique_amount: boolean;
  is_spent: boolean;
  spent_txid: string | null;
  spent_height: number | null;
  spent_at?: number | null;
  exit_address: string | null;
  exit_entity: string | null;
  exit_category: string | null;
  timestamp: number;
  block_height: number;
  indexed_at?: number;
  delta_amount_sats?: number;
  delta_amount_btc?: number;
  delta_amount_signed_sats?: number;
  delta_amount_pct?: number;
  delta_time_seconds?: number;
  is_close_amount?: boolean;
  same_round?: boolean;
  match_score?: number;
}

export interface FlaggedEntry {
  entity_name: string;
  category: string;
  source: string;
  rounds_count: number;
  deposit_count: number;
  total_sats: number;
  total_btc: number;
  first_seen_ts?: number;
  last_seen_ts: number;
}

export interface ExitBucket {
  bucket: "unspent" | "fresh_unlabeled" | "exchange" | "cross_chain_swap" | "other_labeled";
  coin_count: number;
  total_sats: number;
  total_btc: number;
  spent_pct: number;
}

export interface ExitBreakdown {
  mixer_type: MixerSlug;
  spent_total_sats: number;
  spent_total_btc: number;
  buckets: ExitBucket[];
  top_destinations: Array<{
    entity_name: string;
    category: string;
    coin_count: number;
    total_sats: number;
    total_btc: number;
  }>;
}

export interface TracerNode {
  id: string;
  kind: "input" | "round" | "output" | "exit";
  label: string;
  address?: string | null;
  entity_name?: string | null;
  category?: string;
  is_flagged?: boolean;
  is_pinned?: boolean;
  value_btc: number;
  anon_set?: number;
  is_unique_amount?: boolean;
  is_close_amount?: boolean;
  delta_amount_pct?: number | null;
  median_anon_set?: number;
}

export interface TracerEdge {
  id: string;
  source: string;
  target: string;
  value_btc: number;
  highlight: boolean;
}

export interface TracerGraph {
  round: MixingRound;
  nodes: TracerNode[];
  edges: TracerEdge[];
  truncated: boolean;
}

export interface AddressLabel {
  address: string;
  entity_name: string;
  category: string;
  source: string;
  confidence: string;
  is_flagged: boolean;
  notes: string | null;
  created_at?: number;
  updated_at: number;
}

export interface CandidateRound {
  txid: string;
  candidate_kind: string;
  block_height: number;
  timestamp: number;
  discovered_at?: number;
  input_count: number;
  output_count: number;
  equal_denom_count: number;
  equal_output_ratio: number;
  top_denom_sats: number;
  top_denom_btc: number;
  total_out_sats: number;
  total_out_btc: number;
  fee_sink_address: string | null;
  confidence: number;
}

export interface DiscoveredCoordinator {
  address: string;
  candidate_kind: string;
  round_count: number;
  total_volume_sats: number;
  total_volume_btc: number;
  last_seen_ts: number;
  entity_name: string | null;
  category: string | null;
}

export interface AlertItem {
  id: string;
  kind: "flagged_inflow" | "postmix_consolidation" | "coordinator_discovery" | "sync_warning";
  severity: "critical" | "high" | "warning" | "info";
  title: string;
  detail: string;
  timestamp: number;
  action_section: "overview" | "pin_trace" | "flagged" | "rounds" | "discovery";
  entity_name: string | null;
}
