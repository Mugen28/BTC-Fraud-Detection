"use client";

import { useCallback, useEffect, useState } from "react";
import { ExitBreakdownPanel } from "@/components/ExitBreakdownPanel";
import { FlaggedEntriesPanel } from "@/components/FlaggedEntriesPanel";
import { FlowsExplorer } from "@/components/FlowsExplorer";
import { KpiStrip } from "@/components/KpiStrip";
import { LabelsManagerModal } from "@/components/LabelsManagerModal";
import { MixerCharts } from "@/components/MixerCharts";
import { RoundsTable } from "@/components/RoundsTable";
import { TopNav } from "@/components/TopNav";
import { TracerDrawer } from "@/components/TracerDrawer";
import { api } from "@/lib/api";
import type {
  ChartPoint,
  DepositItem,
  ExitBreakdown,
  FlaggedEntry,
  HealthStatus,
  MixerOverview,
  MixerSlug,
  MixingRound,
  WithdrawalItem,
} from "@/lib/types";

export default function DashboardPage() {
  const [activeMixer, setActiveMixer] = useState<MixerSlug>("wabisabi");
  const [searchQuery, setSearchQuery] = useState("");
  const [bucket, setBucket] = useState<"hour" | "day">("hour");
  const [selectedRange, setSelectedRange] = useState<{ startTs: number | null; endTs: number | null }>({
    startTs: null,
    endTs: null,
  });
  const [selectedEntity, setSelectedEntity] = useState<string | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [pinnedDeposit, setPinnedDeposit] = useState<{ txid: string; vin: number } | null>(null);
  const [pinnedDetails, setPinnedDetails] = useState<DepositItem | null>(null);

  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [overview, setOverview] = useState<MixerOverview | null>(null);
  const [chartSeries, setChartSeries] = useState<ChartPoint[]>([]);
  const [rounds, setRounds] = useState<MixingRound[]>([]);
  const [deposits, setDeposits] = useState<DepositItem[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
  const [flaggedEntries, setFlaggedEntries] = useState<FlaggedEntry[]>([]);
  const [exits, setExits] = useState<ExitBreakdown | null>(null);

  const [loading, setLoading] = useState(true);
  const [isSyncingNow, setIsSyncingNow] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [tracerTarget, setTracerTarget] = useState<{ txid: string; pinVin?: number | null } | null>(null);
  const [labelsModalOpen, setLabelsModalOpen] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      setApiError(null);
      const [h, ov, ch, rds, deps, wds, flg, ex] = await Promise.all([
        api.getHealth(),
        api.getOverview(activeMixer),
        api.getCharts(activeMixer, bucket, selectedRange.startTs, selectedRange.endTs),
        api.getRounds(activeMixer, {
          startTs: selectedRange.startTs,
          endTs: selectedRange.endTs,
          search: searchQuery || undefined,
        }),
        api.getDeposits(activeMixer, {
          startTs: selectedRange.startTs,
          endTs: selectedRange.endTs,
          entity: selectedEntity,
          flaggedOnly,
          search: searchQuery || undefined,
        }),
        api.getWithdrawals(activeMixer, {
          startTs: selectedRange.startTs,
          endTs: selectedRange.endTs,
          search: searchQuery || undefined,
          pinTxid: pinnedDeposit?.txid,
          pinVin: pinnedDeposit?.vin,
        }),
        api.getFlagged(activeMixer),
        api.getExits(activeMixer),
      ]);

      setHealth(h);
      setOverview(ov);
      setChartSeries(ch.series);
      setRounds(rds.items);
      setDeposits(deps.items);
      setWithdrawals(wds.items);
      setPinnedDetails(wds.pinned);
      setFlaggedEntries(flg.items);
      setExits(ex);
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : "Unable to connect to backend API");
    } finally {
      setLoading(false);
    }
  }, [activeMixer, bucket, selectedRange, searchQuery, selectedEntity, flaggedOnly, pinnedDeposit]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Poll health & refresh dashboard smoothly every 20 seconds
  useEffect(() => {
    const id = setInterval(() => {
      loadAll();
    }, 20000);
    return () => clearInterval(id);
  }, [loadAll]);

  const handleMixerChange = (mixer: MixerSlug) => {
    setActiveMixer(mixer);
    setPinnedDeposit(null);
    setPinnedDetails(null);
    setSelectedEntity(null);
    setSelectedRange({ startTs: null, endTs: null });
  };

  const handleRangeSelect = useCallback((startTs: number | null, endTs: number | null) => {
    setSelectedRange({ startTs, endTs });
  }, []);

  const handleTriggerSync = async () => {
    setIsSyncingNow(true);
    try {
      await api.triggerSync(3, false);
      await loadAll();
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setIsSyncingNow(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-50">
      <TopNav
        activeMixer={activeMixer}
        onSelectMixer={handleMixerChange}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        health={health}
        isSyncingNow={isSyncingNow}
        onTriggerSync={handleTriggerSync}
        onOpenLabelsModal={() => setLabelsModalOpen(true)}
      />

      <main className="mx-auto max-w-[1600px] space-y-5 px-4 py-5 sm:px-6">
        {apiError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            Backend connection warning: {apiError}
          </div>
        )}

        <KpiStrip overview={overview} loading={loading} />

        <MixerCharts
          series={chartSeries}
          bucket={bucket}
          onBucketChange={setBucket}
          selectedRange={selectedRange}
          onRangeSelect={handleRangeSelect}
        />

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <FlaggedEntriesPanel
            entries={flaggedEntries}
            selectedEntity={selectedEntity}
            onSelectEntity={setSelectedEntity}
          />
          <ExitBreakdownPanel exits={exits} />
        </section>

        <FlowsExplorer
          deposits={deposits}
          withdrawals={withdrawals}
          pinnedDeposit={pinnedDeposit}
          pinnedDetails={pinnedDetails}
          flaggedOnly={flaggedOnly}
          onToggleFlaggedOnly={setFlaggedOnly}
          onPinDeposit={(txid, vin) => setPinnedDeposit({ txid, vin })}
          onClearPin={() => {
            setPinnedDeposit(null);
            setPinnedDetails(null);
          }}
          onOpenTracer={(txid, pinVin) => setTracerTarget({ txid, pinVin })}
        />

        <RoundsTable rounds={rounds} onOpenTracer={(txid) => setTracerTarget({ txid })} />
      </main>

      <TracerDrawer
        roundTxid={tracerTarget?.txid ?? null}
        pinVin={tracerTarget?.pinVin ?? null}
        onClose={() => setTracerTarget(null)}
      />

      <LabelsManagerModal
        open={labelsModalOpen}
        onClose={() => setLabelsModalOpen(false)}
        onChanged={loadAll}
      />
    </div>
  );
}
