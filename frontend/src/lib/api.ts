import type {
  AddressLabel,
  AlertItem,
  CandidateRound,
  ChartPoint,
  DepositItem,
  DiscoveredCoordinator,
  ExitBreakdown,
  FlaggedEntry,
  HealthStatus,
  MixerOverview,
  MixerSlug,
  MixingRound,
  TracerGraph,
  WithdrawalItem,
} from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  return (await res.json()) as T;
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      qs.set(k, String(v));
    }
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export const api = {
  getHealth: () => fetchJson<HealthStatus>("/api/health"),

  getOverview: (mixer: MixerSlug) => fetchJson<MixerOverview>(`/api/mixers/${mixer}/overview`),

  getCharts: (mixer: MixerSlug, bucket: "hour" | "day" = "hour", startTs?: number | null, endTs?: number | null) =>
    fetchJson<{ mixer_type: MixerSlug; bucket: string; series: ChartPoint[] }>(
      `/api/mixers/${mixer}/charts${buildQuery({ bucket, start_ts: startTs, end_ts: endTs })}`,
    ),

  getRounds: (mixer: MixerSlug, params: { startTs?: number | null; endTs?: number | null; search?: string } = {}) =>
    fetchJson<{ items: MixingRound[] }>(
      `/api/mixers/${mixer}/rounds${buildQuery({
        start_ts: params.startTs,
        end_ts: params.endTs,
        search: params.search,
        limit: 50,
      })}`,
    ),

  getDeposits: (
    mixer: MixerSlug,
    params: {
      startTs?: number | null;
      endTs?: number | null;
      entity?: string | null;
      flaggedOnly?: boolean;
      search?: string;
    } = {},
  ) =>
    fetchJson<{ items: DepositItem[] }>(
      `/api/mixers/${mixer}/deposits${buildQuery({
        start_ts: params.startTs,
        end_ts: params.endTs,
        entity: params.entity,
        flagged_only: params.flaggedOnly || undefined,
        search: params.search,
        limit: 100,
      })}`,
    ),

  getWithdrawals: (
    mixer: MixerSlug,
    params: {
      startTs?: number | null;
      endTs?: number | null;
      search?: string;
      pinTxid?: string | null;
      pinVin?: number | null;
    } = {},
  ) =>
    fetchJson<{ pinned: DepositItem | null; items: WithdrawalItem[] }>(
      `/api/mixers/${mixer}/withdrawals${buildQuery({
        start_ts: params.startTs,
        end_ts: params.endTs,
        search: params.search,
        pin_txid: params.pinTxid,
        pin_vin: params.pinVin,
        limit: 120,
      })}`,
    ),

  getFlagged: (mixer: MixerSlug) => fetchJson<{ items: FlaggedEntry[] }>(`/api/mixers/${mixer}/flagged`),

  getExits: (mixer: MixerSlug) => fetchJson<ExitBreakdown>(`/api/mixers/${mixer}/exits`),

  getTracer: (txid: string, pinVin?: number | null) =>
    fetchJson<TracerGraph>(`/api/tracer/${txid}${buildQuery({ pin_vin: pinVin })}`),

  getLabels: (search = "", flaggedOnly = false) =>
    fetchJson<{ items: AddressLabel[]; total: number }>(
      `/api/labels${buildQuery({ search, flagged_only: flaggedOnly || undefined, limit: 100 })}`,
    ),

  createLabel: (payload: {
    address: string;
    entity_name: string;
    category: string;
    is_flagged: boolean;
    notes?: string;
  }) =>
    fetchJson<{ status: string; address: string }>("/api/labels", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteLabel: (address: string) =>
    fetchJson<{ status: string; address: string }>(`/api/labels/${encodeURIComponent(address)}`, {
      method: "DELETE",
    }),

  setLabelFlagged: (address: string, isFlagged: boolean) =>
    fetchJson<{ status: string; address: string; is_flagged: boolean }>(
      `/api/labels/${encodeURIComponent(address)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ is_flagged: isFlagged }),
      },
    ),

  triggerSync: (maxBlocks = 3, refreshAttribution = false) =>
    fetchJson<{ sync: Record<string, unknown>; attribution: Record<string, unknown> | null }>("/api/sync/trigger", {
      method: "POST",
      body: JSON.stringify({ max_blocks: maxBlocks, refresh_attribution: refreshAttribution }),
    }),

  triggerBackfill: (blocks = 10) =>
    fetchJson<{ status: string; blocks_processed: number; wabisabi_rounds: number; whirlpool_rounds: number }>(
      "/api/sync/backfill",
      {
        method: "POST",
        body: JSON.stringify({ blocks }),
      },
    ),

  tracePremix: (limit = 15, force = false) =>
    fetchJson<{ status: string; checked: number; propagated: number }>(
      "/api/attribution/trace-premix",
      {
        method: "POST",
        body: JSON.stringify({ limit, force }),
      },
    ),

  getDiscoveryCandidates: (kind?: string) =>
    fetchJson<{ items: CandidateRound[] }>(
      `/api/discovery/candidates${buildQuery({ kind, limit: 100 })}`,
    ),

  getDiscoveredCoordinators: (minRounds = 2) =>
    fetchJson<{ items: DiscoveredCoordinator[] }>(
      `/api/discovery/coordinators${buildQuery({ min_rounds: minRounds })}`,
    ),

  enrichPublicAml: (limit = 50) =>
    fetchJson<{ status: string; queried: number; labeled: number; error?: string }>(
      "/api/attribution/enrich-publicaml",
      {
        method: "POST",
        body: JSON.stringify({ limit }),
      },
    ),

  sweepExchanges: () =>
    fetchJson<{ status: string; saved: number; entities: Record<string, number> }>(
      "/api/attribution/sweep-exchanges",
      {
        method: "POST",
      },
    ),

  importLocalExports: (directory?: string) =>
    fetchJson<{ status: string; saved: number; sources: Record<string, number> }>(
      "/api/attribution/import-local",
      {
        method: "POST",
        body: JSON.stringify({ directory: directory || null }),
      },
    ),

  getAlerts: (mixer: MixerSlug, limit = 25) =>
    fetchJson<{ items: AlertItem[]; total: number; critical_count: number }>(
      `/api/alerts${buildQuery({ mixer, limit })}`,
    ),
};
