"use client";

import {
  Activity,
  Compass,
  Database,
  GitFork,
  Layers,
  LayoutGrid,
  RefreshCw,
  ShieldAlert,
  Shuffle,
  Tags,
  X,
} from "lucide-react";
import type { HealthStatus, MixerSlug } from "@/lib/types";
import { formatRelativeTime, formatTimestamp } from "@/lib/format";

export type NavSection =
  | "overview"
  | "pin_trace"
  | "flagged"
  | "rounds"
  | "discovery";

interface SidebarProps {
  activeMixer: MixerSlug;
  activeSection: NavSection;
  onSelectMixer: (mixer: MixerSlug) => void;
  onSelectSection: (section: NavSection) => void;
  onOpenLabelsModal: () => void;
  health: HealthStatus | null;
  isSyncingNow: boolean;
  onTriggerSync: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeMixer,
  activeSection,
  onSelectMixer,
  onSelectSection,
  onOpenLabelsModal,
  health,
  isSyncingNow,
  onTriggerSync,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const syncing = isSyncingNow || Boolean(health?.is_syncing);

  const navItems: Array<{
    id: string;
    label: string;
    icon: typeof LayoutGrid;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: "overview",
      label: "Overview",
      icon: LayoutGrid,
      active: activeSection === "overview",
      onClick: () => {
        onSelectSection("overview");
        onCloseMobile();
      },
    },
    {
      id: "pin_trace",
      label: "Pin & Trace",
      icon: GitFork,
      active: activeSection === "pin_trace",
      onClick: () => {
        onSelectSection("pin_trace");
        onCloseMobile();
      },
    },
    {
      id: "flagged",
      label: "Flagged Entities",
      icon: ShieldAlert,
      active: activeSection === "flagged",
      onClick: () => {
        onSelectSection("flagged");
        onCloseMobile();
      },
    },
    {
      id: "rounds",
      label: "Mixing Rounds",
      icon: Activity,
      active: activeSection === "rounds",
      onClick: () => {
        onSelectSection("rounds");
        onCloseMobile();
      },
    },
    {
      id: "discovery",
      label: "New Mixers",
      icon: Compass,
      active: activeSection === "discovery",
      onClick: () => {
        onSelectSection("discovery");
        onCloseMobile();
      },
    },
    {
      id: "labels",
      label: "Labels & Datasets",
      icon: Tags,
      active: false,
      onClick: () => {
        onOpenLabelsModal();
        onCloseMobile();
      },
    },
  ];

  const protocolItems: Array<{ id: MixerSlug; label: string; icon: typeof Shuffle }> = [
    { id: "wabisabi", label: "Wasabi (WabiSabi)", icon: Shuffle },
    { id: "whirlpool", label: "Samourai Whirlpool", icon: Layers },
  ];

  const content = (
    <div className="flex h-full flex-col justify-between bg-white px-4 py-5">
      <div>
        {/* Brand Header */}
        <div className="mb-7 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                d="M14 2C7.373 2 2 7.373 2 14C2 20.627 7.373 26 14 26V2Z"
                fill="#111214"
              />
              <path
                d="M17 6.5C21.142 7.82 24 10.67 24 14C24 17.33 21.142 20.18 17 21.5V6.5Z"
                fill="#111214"
              />
            </svg>
            <span className="text-[17px] font-semibold tracking-tight text-[#111214]">
              MixWatch
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="cursor-pointer rounded-lg p-1 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111214] lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Primary sidebar navigation" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111214] ${
                  item.active
                    ? "bg-[#111214] text-white"
                    : "text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111214]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${item.active ? "text-white" : "text-[#6B7280]"}`}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Target Protocol Selector */}
        <div className="mt-6 border-t border-[#F3F4F6] pt-4">
          <p className="mb-2 px-3.5 text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
            Target Mixers
          </p>
          <div className="space-y-1">
            {protocolItems.map((proto) => {
              const Icon = proto.icon;
              const selected = activeMixer === proto.id;
              return (
                <button
                  key={proto.id}
                  type="button"
                  onClick={() => {
                    onSelectMixer(proto.id);
                    onCloseMobile();
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2 text-left text-[12.5px] font-medium transition-colors ${
                    selected
                      ? "border border-[#EAECEF] bg-[#F7F8FA] text-[#111214]"
                      : "text-[#6B7280] hover:bg-[#FAFAFA] hover:text-[#111214]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-3.5 w-3.5 text-[#111214]" strokeWidth={1.8} aria-hidden="true" />
                    <span>{proto.label}</span>
                  </span>
                  {selected && <span className="h-1.5 w-1.5 rounded-full bg-[#111214]" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Monochrome Sync Card (mirrors screenshot's dark CTA card) */}
      <div className="mt-6 rounded-2xl bg-[#111214] p-4 text-white">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#111214]">
            <Database className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2 py-0.5 font-mono-data text-[10px] text-white/90">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                syncing ? "animate-pulse bg-white" : "bg-emerald-400"
              }`}
            />
            {health?.data_source?.toUpperCase() || "MEMPOOL"}
          </span>
        </div>

        <p className="text-sm font-semibold tracking-tight text-white">Live Mainnet Sync</p>
        <p className="mt-1 font-mono-data text-[11px] leading-relaxed text-zinc-400">
          {health?.highest_indexed_block
            ? health.lowest_indexed_block && health.indexed_block_count
              ? `Blocks #${health.lowest_indexed_block.toLocaleString()}–#${health.highest_indexed_block.toLocaleString()} (${health.indexed_block_count})`
              : `Indexed block #${health.highest_indexed_block.toLocaleString()}`
            : "Ready to index recent blocks"}
        </p>
        {health?.last_block_sync_ts && (
          <p
            className="mt-0.5 font-mono-data text-[10px] text-zinc-500"
            title={formatTimestamp(health.last_block_sync_ts)}
          >
            Last sync: {formatRelativeTime(health.last_block_sync_ts)}
          </p>
        )}

        <button
          type="button"
          onClick={onTriggerSync}
          disabled={syncing}
          className="mt-3.5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#27272A] px-3 py-2 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#3F3F46] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>{syncing ? "Syncing Blocks..." : "Sync Live Now"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        aria-label="Desktop navigation sidebar"
        className="hidden border-r border-[#EAECEF] bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[248px] lg:flex-col"
      >
        <div className="h-full overflow-y-auto">{content}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/30 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside className="relative z-10 h-full w-[260px] overflow-y-auto border-r border-[#EAECEF] bg-white shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
