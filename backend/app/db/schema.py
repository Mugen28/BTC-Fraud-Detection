"""SQLite schema definitions structured cleanly for future ClickHouse migration."""

SCHEMA_SQL = """
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS blocks (
    height INTEGER PRIMARY KEY,
    block_hash TEXT NOT NULL,
    timestamp INTEGER NOT NULL,
    tx_count INTEGER NOT NULL,
    indexed_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mixer_rounds (
    txid TEXT PRIMARY KEY,
    mixer_type TEXT NOT NULL,
    block_height INTEGER NOT NULL,
    block_hash TEXT NOT NULL,
    timestamp INTEGER NOT NULL,
    pool_size_sats INTEGER,
    input_count INTEGER NOT NULL,
    output_count INTEGER NOT NULL,
    total_in_sats INTEGER NOT NULL,
    total_out_sats INTEGER NOT NULL,
    fee_sats INTEGER NOT NULL,
    median_anon_set REAL NOT NULL,
    unique_output_count INTEGER NOT NULL,
    confidence REAL NOT NULL,
    indexed_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_rounds_mixer_ts ON mixer_rounds (mixer_type, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_rounds_height ON mixer_rounds (block_height DESC);

CREATE TABLE IF NOT EXISTS round_inputs (
    round_txid TEXT NOT NULL,
    vin INTEGER NOT NULL,
    prev_txid TEXT NOT NULL,
    prev_vout INTEGER NOT NULL,
    address TEXT,
    value_sats INTEGER NOT NULL,
    is_remix INTEGER NOT NULL DEFAULT 0,
    timestamp INTEGER NOT NULL,
    PRIMARY KEY (round_txid, vin),
    FOREIGN KEY (round_txid) REFERENCES mixer_rounds(txid) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_inputs_addr ON round_inputs (address);
CREATE INDEX IF NOT EXISTS idx_inputs_ts ON round_inputs (timestamp DESC);

CREATE TABLE IF NOT EXISTS round_outputs (
    round_txid TEXT NOT NULL,
    vout INTEGER NOT NULL,
    address TEXT,
    value_sats INTEGER NOT NULL,
    anon_set INTEGER NOT NULL,
    is_unique_amount INTEGER NOT NULL DEFAULT 0,
    is_spent INTEGER NOT NULL DEFAULT 0,
    spent_txid TEXT,
    spent_height INTEGER,
    spent_at INTEGER,
    exit_address TEXT,
    timestamp INTEGER NOT NULL,
    PRIMARY KEY (round_txid, vout),
    FOREIGN KEY (round_txid) REFERENCES mixer_rounds(txid) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_outputs_addr ON round_outputs (address);
CREATE INDEX IF NOT EXISTS idx_outputs_spent ON round_outputs (is_spent, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_outputs_exit_addr ON round_outputs (exit_address);

CREATE TABLE IF NOT EXISTS address_labels (
    address TEXT PRIMARY KEY,
    entity_name TEXT NOT NULL,
    category TEXT NOT NULL,
    source TEXT NOT NULL,
    confidence TEXT NOT NULL DEFAULT 'community',
    is_flagged INTEGER NOT NULL DEFAULT 0,
    notes TEXT,
    created_at INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_labels_flagged ON address_labels (is_flagged, entity_name);
CREATE INDEX IF NOT EXISTS idx_labels_category ON address_labels (category);

CREATE TABLE IF NOT EXISTS mixer_candidates (
    txid TEXT PRIMARY KEY,
    candidate_kind TEXT NOT NULL,
    block_height INTEGER NOT NULL,
    timestamp INTEGER NOT NULL,
    input_count INTEGER NOT NULL,
    output_count INTEGER NOT NULL,
    equal_denom_count INTEGER NOT NULL,
    equal_output_ratio REAL NOT NULL,
    top_denom_sats INTEGER NOT NULL,
    total_out_sats INTEGER NOT NULL,
    fee_sink_address TEXT,
    confidence REAL NOT NULL,
    discovered_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_candidates_ts ON mixer_candidates (timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_candidates_fee_sink ON mixer_candidates (fee_sink_address);

CREATE TABLE IF NOT EXISTS postmix_consolidations (
    spend_txid TEXT PRIMARY KEY,
    mixer_type TEXT NOT NULL,
    block_height INTEGER NOT NULL,
    timestamp INTEGER NOT NULL,
    consolidated_input_count INTEGER NOT NULL,
    round_txids_json TEXT NOT NULL,
    total_sats INTEGER NOT NULL,
    destination_address TEXT,
    detected_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_consolidations_mixer_ts ON postmix_consolidations (mixer_type, timestamp DESC);

CREATE TABLE IF NOT EXISTS sync_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
);
"""
