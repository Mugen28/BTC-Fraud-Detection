"use client";

import { useCallback, useEffect, useState } from "react";
import { DiscoveryPanel } from "@/components/DiscoveryPanel";
import { ExitBreakdownPanel } from "@/components/ExitBreakdownPanel";
import { FlaggedEntriesPanel } from "@/components/FlaggedEntriesPanel";
import { FlowsExplorer } from "@/components/FlowsExplorer";
import { KpiStrip } from "@/components/KpiStrip";
import { LabelsManagerModal } from "@/components/LabelsManagerModal";
import { MixerCharts } from "@/components/MixerCharts";
import { RoundsTable } from "@/components/RoundsTable";
import { Sidebar, type NavSection } from "@/components/Sidebar";
import { TopNav } from "@/components/TopNav";
import { TracerDrawer } from "@/components/TracerDrawer";
import { api } from "@/lib/api";
import type {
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
  WithdrawalItem,
} from "@/lib/types";

export default function DashboardPage() {
  const [activeMixer, setActiveMixer] = useState<MixerSlug>("wabisabi");
  const [activeSection, setActiveSection] = useState<NavSection>("overview");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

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
  const [candidates, setCandidates] = useState<CandidateRound[]>([]);
  const [coordinators, setCoordinators] = useState<DiscoveredCoordinator[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [isSyncingNow, setIsSyncingNow] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [tracerTarget, setTracerTarget] = useState<{ txid: string; pinVin?: number | null } | null>(null);
  const [labelsModalOpen, setLabelsModalOpen] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      setApiError(null);
      const [h, ov, ch, rds, deps, wds, flg, ex, cands, coords, alrt] = await Promise.all([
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
        api.getDiscoveryCandidates(),
        api.getDiscoveredCoordinators(2),
        api.getAlerts(activeMixer, 25),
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
      setCandidates(cands.items);
      setCoordinators(coords.items);
      setAlerts(alrt.items);
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : "Unable to connect to backend API");
    } finally {
      setLoading(false);
    }
  }, [activeMixer, bucket, selectedRange, searchQuery, selectedEntity, flaggedOnly, pinnedDeposit]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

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

  const handleUnflagAddress = async (addr: string) => {
    await api.setLabelFlagged(addr, false);
    await loadAll();
  };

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

  const mixerDisplayName =
    activeMixer === "wabisabi" ? "Wasabi CoinJoin (WabiSabi)" : "Samourai Whirlpool";

  const sectionHeading =
    activeSection === "pin_trace"
      ? `${mixerDisplayName} — Pin & Trace`
      : activeSection === "flagged"
        ? `${mixerDisplayName} — Flagged Entities`
        : activeSection === "rounds"
          ? `${mixerDisplayName} — Mixing Rounds`
          : activeSection === "discovery"
            ? "New Mixer & Coordinator Discovery"
            : `${mixerDisplayName} Overview`;

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-[#F7F8FA] text-[#111214]">
      <Sidebar
        activeMixer={activeMixer}
        activeSection={activeSection}
        onSelectMixer={handleMixerChange}
        onSelectSection={setActiveSection}
        onOpenLabelsModal={() => setLabelsModalOpen(true)}
        health={health}
        isSyncingNow={isSyncingNow}
        onTriggerSync={handleTriggerSync}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex min-w-0 max-w-full flex-1 flex-col overflow-x-clip lg:pl-[248px]">
        <TopNav
          activeMixer={activeMixer}
          onSelectMixer={handleMixerChange}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          health={health}
          alerts={alerts}
          isSyncingNow={isSyncingNow}
          onSelectAlert={(alert) => {
            if (alert.entity_name) {
              setSelectedEntity(alert.entity_name);
            }
            setActiveSection(alert.action_section);
          }}
          onOpenLabelsModal={() => setLabelsModalOpen(true)}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onTriggerSync={handleTriggerSync}
        />

        <main className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 space-y-5 px-4 py-6 sm:px-6 lg:px-8">
          {/* Page Header matching "Welcome back, Cooper! / Here's your current sales overview" */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h1 className="break-words text-xl font-semibold tracking-tight text-[#111214] sm:text-2xl">
                {sectionHeading}
              </h1>
              <p className="mt-1 text-[13px] text-[#6B7280]">
                Live CoinJoin telemetry, anonymity sets, and post-mix Δ AMOUNT attribution.
              </p>
            </div>
          </div>

          {apiError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              Backend connection warning: {apiError}
            </div>
          )}

          {activeSection === "overview" && (
            <>
              <KpiStrip overview={overview} loading={loading} />

              <section className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-12">
                <div className="min-w-0 xl:col-span-7">
                  <MixerCharts
                    series={chartSeries}
                    bucket={bucket}
                    onBucketChange={setBucket}
                    selectedRange={selectedRange}
                    onRangeSelect={handleRangeSelect}
                  />
                </div>
                <div className="min-w-0 xl:col-span-5">
                  <FlaggedEntriesPanel
                    entries={flaggedEntries}
                    exits={exits}
                    selectedEntity={selectedEntity}
                    onSelectEntity={setSelectedEntity}
                    onViewAllFlagged={() => setActiveSection("flagged")}
                  />
                </div>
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
                onOpenLabelsModal={() => setLabelsModalOpen(true)}
                onUnflagAddress={handleUnflagAddress}
              />

              <RoundsTable rounds={rounds} onOpenTracer={(txid) => setTracerTarget({ txid })} />
            </>
          )}

          {activeSection === "pin_trace" && (
            <>
              <ExitBreakdownPanel exits={exits} />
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
                onOpenLabelsModal={() => setLabelsModalOpen(true)}
                onUnflagAddress={handleUnflagAddress}
              />
            </>
          )}

          {activeSection === "flagged" && (
            <>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <FlaggedEntriesPanel
                  entries={flaggedEntries}
                  exits={exits}
                  selectedEntity={selectedEntity}
                  onSelectEntity={setSelectedEntity}
                />
                <ExitBreakdownPanel exits={exits} />
              </div>
              <FlowsExplorer
                deposits={deposits}
                withdrawals={withdrawals}
                pinnedDeposit={pinnedDeposit}
                pinnedDetails={pinnedDetails}
                flaggedOnly={true}
                onToggleFlaggedOnly={setFlaggedOnly}
                onPinDeposit={(txid, vin) => setPinnedDeposit({ txid, vin })}
                onClearPin={() => {
                  setPinnedDeposit(null);
                  setPinnedDetails(null);
                }}
                onOpenTracer={(txid, pinVin) => setTracerTarget({ txid, pinVin })}
                onOpenLabelsModal={() => setLabelsModalOpen(true)}
                onUnflagAddress={handleUnflagAddress}
              />
            </>
          )}

          {activeSection === "rounds" && (
            <>
              <MixerCharts
                series={chartSeries}
                bucket={bucket}
                onBucketChange={setBucket}
                selectedRange={selectedRange}
                onRangeSelect={handleRangeSelect}
              />
              <RoundsTable rounds={rounds} onOpenTracer={(txid) => setTracerTarget({ txid })} />
            </>
          )}

          {activeSection === "discovery" && (
            <DiscoveryPanel
              candidates={candidates}
              coordinators={coordinators}
              onPromoteCoordinator={async (addr, kind) => {
                await api.createLabel({
                  address: addr,
                  entity_name: `Discovered Coordinator (${kind})`,
                  category: "mixer",
                  is_flagged: false,
                  notes: "Promoted from recurring fee-sink discovery",
                });
                await loadAll();
              }}
            />
          )}
        </main>
      </div>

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
