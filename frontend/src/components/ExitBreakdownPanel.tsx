"use client";

import { ArrowUpRight, Landmark } from "lucide-react";
import { formatBtc } from "@/lib/format";
import type { ExitBreakdown } from "@/lib/types";

interface ExitBreakdownPanelProps {
  exits: ExitBreakdown | null;
}

const BUCKET_META: Record<
  string,
  { label: string; barColor: string; textColor: string }
> = {
  fresh_unlabeled: {
    label: "Fresh / Unlabeled Wallets",
    barColor: "bg-slate-500",
    textColor: "text-slate-300",
  },
  exchange: {
    label: "Centralised Exchanges",
    barColor: "bg-amber-400",
    textColor: "text-amber-300",
  },
  cross_chain_swap: {
    label: "Cross-Chain Swaps / DEX",
    barColor: "bg-sky-400",
    textColor: "text-sky-300",
  },
  other_labeled: {
    label: "Other Known Services",
    barColor: "bg-violet-400",
    textColor: "text-violet-300",
  },
};

export function ExitBreakdownPanel({ exits }: ExitBreakdownPanelProps) {
  const spentBuckets = (exits?.buckets || []).filter((b) => b.bucket !== "unspent");

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#101624] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Landmark className="h-4 w-4 text-sky-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-100">Where Mixed Coins Come Out</h2>
        </div>
        <span className="font-mono-data text-[11px] text-slate-400">
          Spent: {exits ? formatBtc(exits.spent_total_btc, 3) : "—"}
        </span>
      </div>

      {/* Stacked proportion bar */}
      <div className="mb-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-800/80">
        {spentBuckets.map((b) => {
          const meta = BUCKET_META[b.bucket] || BUCKET_META.fresh_unlabeled;
          if (b.spent_pct <= 0) return null;
          return (
            <div
              key={b.bucket}
              style={{ width: `${Math.max(2, b.spent_pct)}%` }}
              className={`${meta.barColor} transition-all duration-300`}
              title={`${meta.label}: ${b.spent_pct}% (${formatBtc(b.total_btc, 3)})`}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        {spentBuckets.map((b) => {
          const meta = BUCKET_META[b.bucket] || BUCKET_META.fresh_unlabeled;
          return (
            <div
              key={b.bucket}
              className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-[#090D16]/60 px-2.5 py-1.5"
            >
              <span className="flex items-center gap-1.5 text-[11px] text-slate-300">
                <span className={`h-2 w-2 rounded-full ${meta.barColor}`} />
                {meta.label}
              </span>
              <span className={`font-mono-data text-[11px] font-semibold ${meta.textColor}`}>
                {b.spent_pct.toFixed(1)}%
              </span>
            </div>
          );
        })}
      </div>

      {exits && exits.top_destinations.length > 0 && (
        <div className="mt-3 border-t border-slate-800/80 pt-2.5">
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Top Known Exit Points
          </p>
          <div className="flex flex-wrap gap-1.5">
            {exits.top_destinations.map((dest) => (
              <span
                key={`${dest.entity_name}-${dest.category}`}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-[#161F30] px-2 py-1 text-[11px] text-slate-200"
              >
                <ArrowUpRight className="h-3 w-3 text-amber-400" aria-hidden="true" />
                <span>{dest.entity_name}</span>
                <span className="font-mono-data text-slate-400">
                  ({formatBtc(dest.total_btc, 3)})
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
