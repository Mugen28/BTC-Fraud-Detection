"use client";

import { Activity, Database, RefreshCw, Search, ShieldAlert, Tags } from "lucide-react";
import type { HealthStatus, MixerSlug } from "@/lib/types";

interface TopNavProps {
  activeMixer: MixerSlug;
  onSelectMixer: (mixer: MixerSlug) => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  health: HealthStatus | null;
  isSyncingNow: boolean;
  onTriggerSync: () => void;
  onOpenLabelsModal: () => void;
}

export function TopNav({
  activeMixer,
  onSelectMixer,
  searchQuery,
  onSearchChange,
  health,
  isSyncingNow,
  onTriggerSync,
  onOpenLabelsModal,
}: TopNavProps) {
  const syncing = isSyncingNow || Boolean(health?.is_syncing);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#090D16]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-slate-100 sm:text-base">
                BTC Mixer Intelligence
              </h1>
              <p className="text-[11px] text-slate-400">
                CoinJoin Forensic &amp; Attribution Terminal
              </p>
            </div>
          </div>

          <nav
            aria-label="Mixer protocol selector"
            className="flex items-center rounded-lg border border-slate-800 bg-[#101624] p-1"
          >
            <button
              type="button"
              onClick={() => onSelectMixer("wabisabi")}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                activeMixer === "wabisabi"
                  ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Wasabi CoinJoin (WabiSabi)
            </button>
            <button
              type="button"
              onClick={() => onSelectMixer("whirlpool")}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                activeMixer === "whirlpool"
                  ? "bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Samourai Whirlpool
            </button>
          </nav>
        </div>

        <div className="flex flex-1 flex-wrap items-center justify-end gap-2.5 sm:flex-initial">
          <div className="relative min-w-[220px] flex-1 sm:w-64 sm:flex-initial">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search address, txid, entity..."
              aria-label="Search address, txid, or entity"
              className="w-full rounded-lg border border-slate-800 bg-[#101624] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 transition-colors focus:border-amber-500/60 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div
            className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-[#101624] px-2.5 py-1.5 text-[11px] text-slate-300 lg:flex"
            title="Active blockchain data source and tip block"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                syncing ? "animate-pulse bg-amber-400" : "bg-emerald-400"
              }`}
            />
            <Database className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span className="font-mono-data uppercase">{health?.data_source || "mempool"}</span>
            <span className="text-slate-600">|</span>
            <Activity className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span className="font-mono-data">
              {health?.highest_indexed_block ? `#${health.highest_indexed_block.toLocaleString()}` : "Syncing..."}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenLabelsModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#101624] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors duration-150 hover:border-slate-600 hover:bg-[#161F30] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <Tags className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>Labels</span>
            {health?.label_count !== undefined && (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-data text-[10px] text-slate-300">
                {health.label_count.toLocaleString()}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onTriggerSync}
            disabled={syncing}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors duration-150 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>{syncing ? "Syncing" : "Sync Live"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
