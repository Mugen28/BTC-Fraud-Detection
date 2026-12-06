"use client";

import { ArrowUpRight, Landmark } from "lucide-react";
import { formatBtc } from "@/lib/format";
import type { ExitBreakdown } from "@/lib/types";

interface ExitBreakdownPanelProps {
  exits: ExitBreakdown | null;
}

const BUCKET_LABELS: Record<string, string> = {
  fresh_unlabeled: "Fresh / Unlabeled Wallets",
  exchange: "Centralised Exchanges",
  cross_chain_swap: "Cross-Chain Swaps / DEX",
  other_labeled: "Other Known Services",
};

export function ExitBreakdownPanel({ exits }: ExitBreakdownPanelProps) {
  const spentBuckets = (exits?.buckets || []).filter((b) => b.bucket !== "unspent");

  return (
    <div className="rounded-2xl border border-[#EAECEF] bg-white p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Landmark className="h-4 w-4 text-[#111214]" strokeWidth={1.8} aria-hidden="true" />
          <h2 className="text-[15px] font-semibold text-[#111214]">Where Mixed Coins Come Out</h2>
        </div>
        <span className="font-mono-data text-xs text-[#6B7280]">
          Spent: {exits ? formatBtc(exits.spent_total_btc, 3) : "—"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {spentBuckets.map((b) => (
          <div
            key={b.bucket}
            className="rounded-xl border border-[#EAECEF] bg-[#F7F8FA] px-3 py-2.5"
          >
            <p className="text-[11px] font-medium text-[#6B7280]">
              {BUCKET_LABELS[b.bucket] || b.bucket}
            </p>
            <p className="mt-1 font-mono-data text-base font-semibold text-[#111214]">
              {b.spent_pct.toFixed(1)}%
            </p>
            <p className="font-mono-data text-[11px] text-[#6B7280]">
              {formatBtc(b.total_btc, 4)}
            </p>
          </div>
        ))}
      </div>

      {exits && exits.top_destinations.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#F3F4F6] pt-3">
          {exits.top_destinations.map((dest) => (
            <span
              key={`${dest.entity_name}-${dest.category}`}
              className="inline-flex items-center gap-1 rounded-lg border border-[#EAECEF] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#111214]"
            >
              <ArrowUpRight className="h-3 w-3 text-[#111214]" aria-hidden="true" />
              <span>{dest.entity_name}</span>
              <span className="font-mono-data text-[#6B7280]">
                ({formatBtc(dest.total_btc, 3)})
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
