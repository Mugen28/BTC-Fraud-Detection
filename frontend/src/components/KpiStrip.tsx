"use client";

import { Coins, Layers, ShieldCheck } from "lucide-react";
import { formatBtc, formatUsd } from "@/lib/format";
import type { MixerOverview } from "@/lib/types";

interface KpiStripProps {
  overview: MixerOverview | null;
  loading: boolean;
}

export function KpiStrip({ overview, loading }: KpiStripProps) {
  const unspentVal = overview ? formatBtc(overview.unspent_mixed_btc, 3) : "—";
  const roundsVal = overview
    ? `${overview.rounds_24h.toLocaleString()} / ${overview.total_rounds.toLocaleString()}`
    : "—";
  const anonVal = overview ? `${overview.avg_median_anon_set}x` : "—";

  return (
    <section
      aria-label="Mixer key metrics"
      className="grid grid-cols-1 gap-4 md:grid-cols-3"
    >
      {/* Card 1: Noir Hero Card (#111214) mirroring Avg. Order Value in reference */}
      <div className="min-w-0 rounded-2xl border border-[#111214] bg-[#111214] p-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] font-medium text-zinc-300">
            Unspent Mixed BTC
          </span>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#111214]">
            <Coins className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </div>
        </div>
        <div className="mt-3 font-mono-data text-[26px] font-semibold tracking-tight text-white">
          {loading && !overview ? (
            <span className="inline-block h-8 w-32 animate-pulse rounded bg-zinc-800" />
          ) : (
            unspentVal
          )}
        </div>
        <p className="mt-1.5 font-mono-data text-xs text-zinc-400">
          {overview ? (
            <>
              <span className="font-medium text-emerald-400">
                {formatUsd(overview.unspent_mixed_usd)}
              </span>{" "}
              across {overview.unspent_coin_count.toLocaleString()} unspent UTXOs
            </>
          ) : (
            "Loading unspent UTXO set..."
          )}
        </p>
      </div>

      {/* Card 2: White Card mirroring Total Orders */}
      <div className="rounded-2xl border border-[#EAECEF] bg-white p-5">
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] font-medium text-[#6B7280]">
            Mixing Rounds (24h / Total)
          </span>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EAECEF] bg-[#FAFAFA] text-[#111214]">
            <Layers className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          </div>
        </div>
        <div className="mt-3 font-mono-data text-[26px] font-semibold tracking-tight text-[#111214]">
          {loading && !overview ? (
            <span className="inline-block h-8 w-28 animate-pulse rounded bg-zinc-200" />
          ) : (
            roundsVal
          )}
        </div>
        <p className="mt-1.5 font-mono-data text-xs text-[#6B7280]">
          {overview ? (
            <>
              <span className="font-medium text-[#111214]">
                {formatBtc(overview.total_in_btc, 2)}
              </span>{" "}
              in · ~{overview.avg_inputs_per_round} in / {overview.avg_outputs_per_round} out
            </>
          ) : (
            "Loading round metrics..."
          )}
        </p>
      </div>

      {/* Card 3: White Card mirroring Lifetime Value */}
      <div className="rounded-2xl border border-[#EAECEF] bg-white p-5">
        <div className="flex items-start justify-between gap-3">
          <span className="text-[13px] font-medium text-[#6B7280]">
            Median Anonymity Set
          </span>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EAECEF] bg-[#FAFAFA] text-[#111214]">
            <ShieldCheck className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          </div>
        </div>
        <div className="mt-3 font-mono-data text-[26px] font-semibold tracking-tight text-[#111214]">
          {loading && !overview ? (
            <span className="inline-block h-8 w-20 animate-pulse rounded bg-zinc-200" />
          ) : (
            anonVal
          )}
        </div>
        <p className="mt-1.5 font-mono-data text-xs text-[#6B7280]">
          {overview ? (
            <>
              <span className="font-medium text-emerald-600">
                {overview.unique_output_pct.toFixed(2)}%
              </span>{" "}
              unique outputs · {overview.flagged_entity_count} flagged entities
            </>
          ) : (
            "Evaluating anonymity sets..."
          )}
        </p>
      </div>
    </section>
  );
}
