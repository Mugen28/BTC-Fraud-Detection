"use client";

import { Coins, Layers, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import { formatBtc, formatUsd } from "@/lib/format";
import type { MixerOverview } from "@/lib/types";

interface KpiStripProps {
  overview: MixerOverview | null;
  loading: boolean;
}

export function KpiStrip({ overview, loading }: KpiStripProps) {
  const cards = [
    {
      label: "Unspent Mixed BTC",
      value: overview ? formatBtc(overview.unspent_mixed_btc, 3) : "—",
      sub: overview
        ? `${formatUsd(overview.unspent_mixed_usd)} · ${overview.unspent_coin_count.toLocaleString()} UTXOs`
        : "Loading UTXO set...",
      icon: Coins,
      accent: "text-amber-400",
    },
    {
      label: "Mixing Rounds (24h / 30d)",
      value: overview
        ? `${overview.rounds_24h.toLocaleString()} / ${overview.rounds_30d.toLocaleString()}`
        : "—",
      sub: overview
        ? `${overview.total_rounds.toLocaleString()} indexed · ~${overview.avg_inputs_per_round} in / ${overview.avg_outputs_per_round} out`
        : "Loading round telemetry...",
      icon: Layers,
      accent: "text-sky-400",
    },
    {
      label: "Volume In vs Out (Total)",
      value: overview ? formatBtc(overview.total_in_btc, 2) : "—",
      sub: overview
        ? `Out: ${formatBtc(overview.total_out_btc, 2)} · 24h In: ${formatBtc(overview.in_24h_btc, 2)}`
        : "Calculating flows...",
      icon: TrendingUp,
      accent: "text-emerald-400",
    },
    {
      label: "Anonymity Set & Unique %",
      value: overview ? `${overview.avg_median_anon_set}x median` : "—",
      sub: overview
        ? `${overview.unique_output_pct.toFixed(2)}% unique outputs · ${overview.flagged_entity_count} flagged entities`
        : "Evaluating equal denominations...",
      icon: overview && overview.unique_output_pct > 0 ? Sparkles : ShieldCheck,
      accent: "text-violet-400",
    },
  ];

  return (
    <section aria-label="Mixer key metrics" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-slate-800/90 bg-[#101624] px-4 py-3.5 transition-colors duration-150 hover:border-slate-700"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                {card.label}
              </span>
              <Icon className={`h-4 w-4 ${card.accent}`} aria-hidden="true" />
            </div>
            <div className="mt-2 font-mono-data text-xl font-semibold tracking-tight text-slate-50">
              {loading && !overview ? (
                <span className="inline-block h-6 w-28 animate-pulse rounded bg-slate-800" />
              ) : (
                card.value
              )}
            </div>
            <p className="mt-1 truncate font-mono-data text-[11px] text-slate-400">{card.sub}</p>
          </div>
        );
      })}
    </section>
  );
}
