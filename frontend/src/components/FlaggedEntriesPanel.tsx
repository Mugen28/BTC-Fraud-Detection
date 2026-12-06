"use client";

import { useState } from "react";
import { ArrowUpRight, Landmark, ShieldAlert, X } from "lucide-react";
import { formatBtc, formatFullDateTime, formatRelativeTime, formatTimestamp } from "@/lib/format";
import type { ExitBreakdown, FlaggedEntry } from "@/lib/types";

interface IntelligenceSideCardProps {
  entries: FlaggedEntry[];
  exits: ExitBreakdown | null;
  selectedEntity: string | null;
  onSelectEntity: (entity: string | null) => void;
  onViewAllFlagged?: () => void;
}

const BUCKET_LABELS: Record<string, string> = {
  fresh_unlabeled: "Fresh / Unlabeled Wallets",
  exchange: "Centralised Exchanges",
  cross_chain_swap: "Cross-Chain Swaps / DEX",
  other_labeled: "Other Known Services",
};

export function FlaggedEntriesPanel({
  entries,
  exits,
  selectedEntity,
  onSelectEntity,
  onViewAllFlagged,
}: IntelligenceSideCardProps) {
  const [tab, setTab] = useState<"flagged" | "exits">("flagged");
  const spentBuckets = (exits?.buckets || []).filter((b) => b.bucket !== "unspent");

  return (
    <div className="flex h-full min-w-0 flex-col rounded-2xl border border-[#EAECEF] bg-white p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-xl border border-[#EAECEF] bg-[#F7F8FA] p-0.5">
          <button
            type="button"
            onClick={() => setTab("flagged")}
            className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              tab === "flagged"
                ? "bg-[#111214] text-white"
                : "text-[#6B7280] hover:text-[#111214]"
            }`}
          >
            Flagged Entries
          </button>
          <button
            type="button"
            onClick={() => setTab("exits")}
            className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              tab === "exits"
                ? "bg-[#111214] text-white"
                : "text-[#6B7280] hover:text-[#111214]"
            }`}
          >
            Exit Breakdown
          </button>
        </div>

        {selectedEntity ? (
          <button
            type="button"
            onClick={() => onSelectEntity(null)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#EAECEF] bg-[#F7F8FA] px-2.5 py-1 text-[11px] font-medium text-[#111214] hover:bg-[#EAECEF]"
          >
            <span>{selectedEntity}</span>
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        ) : (
          onViewAllFlagged && (
            <button
              type="button"
              onClick={onViewAllFlagged}
              className="cursor-pointer rounded-lg border border-[#EAECEF] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111214] transition-colors hover:bg-[#F7F8FA]"
            >
              View All
            </button>
          )
        )}
      </div>

      {tab === "flagged" ? (
        entries.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-[#E5E7EB] bg-[#FAFAFA] px-4 py-8 text-center text-xs text-[#6B7280]">
            No flagged entities detected entering indexed rounds yet.
          </div>
        ) : (
          <div className="flex-1 divide-y divide-[#F3F4F6] overflow-y-auto">
            {entries.slice(0, 6).map((item) => {
              const isActive = selectedEntity === item.entity_name;
              return (
                <button
                  key={`${item.entity_name}-${item.category}`}
                  type="button"
                  onClick={() => onSelectEntity(isActive ? null : item.entity_name)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 py-3 text-left transition-colors ${
                    isActive ? "bg-[#F7F8FA] px-2 -mx-2 rounded-xl" : "hover:bg-[#FAFAFA]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#EAECEF] bg-[#F7F8FA] text-[#111214]">
                      <ShieldAlert className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#111214]">
                        {item.entity_name}
                      </p>
                      <p className="font-mono-data text-[11px] text-[#6B7280]">
                        {item.rounds_count} round{item.rounds_count === 1 ? "" : "s"} · {item.deposit_count} deposits
                      </p>
                      <p
                        className="font-mono-data text-[10px] text-[#9CA3AF]"
                        title={formatFullDateTime(item.last_seen_ts)}
                      >
                        Last seen {formatTimestamp(item.last_seen_ts)} ({formatRelativeTime(item.last_seen_ts)})
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-rose-600">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                      <span className="capitalize">{item.category}</span>
                    </div>
                    <p className="mt-0.5 font-mono-data text-xs font-semibold text-[#111214]">
                      {formatBtc(item.total_btc, 4)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : (
        <div className="flex flex-1 flex-col justify-between space-y-3">
          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-[#6B7280]">
              <span>Spent Output Allocation</span>
              <span className="font-mono-data font-medium text-[#111214]">
                {exits ? formatBtc(exits.spent_total_btc, 4) : "—"}
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
              {spentBuckets.map((b, idx) => {
                if (b.spent_pct <= 0) return null;
                const shades = ["bg-[#111214]", "bg-[#4B5563]", "bg-[#9CA3AF]", "bg-[#D1D5DB]"];
                return (
                  <div
                    key={b.bucket}
                    style={{ width: `${Math.max(3, b.spent_pct)}%` }}
                    className={shades[idx % shades.length]}
                    title={`${BUCKET_LABELS[b.bucket] || b.bucket}: ${b.spent_pct}%`}
                  />
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-[#F3F4F6]">
            {spentBuckets.map((b) => (
              <div key={b.bucket} className="flex items-center justify-between py-2.5 text-xs">
                <span className="flex items-center gap-2 text-[#374151]">
                  <Landmark className="h-3.5 w-3.5 text-[#6B7280]" strokeWidth={1.8} aria-hidden="true" />
                  {BUCKET_LABELS[b.bucket] || b.bucket}
                </span>
                <span className="font-mono-data font-semibold text-[#111214]">
                  {b.spent_pct.toFixed(1)}% ({formatBtc(b.total_btc, 3)})
                </span>
              </div>
            ))}
          </div>

          {exits && exits.top_destinations.length > 0 && (
            <div className="border-t border-[#F3F4F6] pt-2.5">
              <p className="mb-1.5 text-[11px] font-medium text-[#6B7280]">Top Known Exit Services</p>
              <div className="flex flex-wrap gap-1.5">
                {exits.top_destinations.map((dest) => (
                  <span
                    key={`${dest.entity_name}-${dest.category}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#EAECEF] bg-[#F7F8FA] px-2 py-1 text-[11px] font-medium text-[#111214]"
                  >
                    <ArrowUpRight className="h-3 w-3 text-[#111214]" aria-hidden="true" />
                    <span>{dest.entity_name}</span>
                    <span className="font-mono-data text-[#6B7280]">
                      {formatBtc(dest.total_btc, 3)}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
