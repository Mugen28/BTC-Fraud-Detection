"use client";

import { GitFork, Layers } from "lucide-react";
import { formatBtc, formatTimestamp, shortenHash } from "@/lib/format";
import type { MixingRound } from "@/lib/types";

interface RoundsTableProps {
  rounds: MixingRound[];
  onOpenTracer: (txid: string) => void;
}

export function RoundsTable({ rounds, onOpenTracer }: RoundsTableProps) {
  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#101624] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-100">Detected Mixing Rounds</h2>
        </div>
        <span className="font-mono-data text-[11px] text-slate-400">
          {rounds.length} rounds shown
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
            <tr>
              <th className="py-2 pr-3 font-medium">Transaction ID</th>
              <th className="py-2 pr-3 font-medium">Block / Time</th>
              <th className="py-2 pr-3 text-right font-medium">In / Out</th>
              <th className="py-2 pr-3 text-right font-medium">Median Anon Set</th>
              <th className="py-2 pr-3 text-right font-medium">Unique Outputs</th>
              <th className="py-2 pr-3 text-right font-medium">Volume</th>
              <th className="py-2 pr-3 text-right font-medium">Conf.</th>
              <th className="py-2 text-right font-medium">Trace</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {rounds.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500">
                  No mixing rounds detected yet. Click Sync Live to scan recent mainnet blocks.
                </td>
              </tr>
            ) : (
              rounds.map((r) => (
                <tr key={r.txid} className="transition-colors hover:bg-[#161F30]">
                  <td className="whitespace-nowrap py-2.5 pr-3 font-mono-data text-sky-300">
                    <a
                      href={`https://mempool.space/tx/${r.txid}`}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:underline"
                    >
                      {shortenHash(r.txid, 10, 8)}
                    </a>
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3 font-mono-data text-[11px] text-slate-300">
                    #{r.block_height.toLocaleString()} · {formatTimestamp(r.timestamp)}
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono-data text-slate-200">
                    {r.input_count} → {r.output_count}
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono-data text-amber-300">
                    {r.median_anon_set}x
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono-data">
                    <span
                      className={
                        r.unique_output_count > 0 ? "text-violet-300" : "text-slate-400"
                      }
                    >
                      {r.unique_output_count}
                    </span>
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono-data font-medium text-slate-100">
                    {formatBtc(r.total_out_btc, 4)}
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono-data text-emerald-400">
                    {Math.round(r.confidence * 100)}%
                  </td>
                  <td className="whitespace-nowrap py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenTracer(r.txid)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-[#090D16] px-2 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-sky-500/60 hover:text-sky-300"
                    >
                      <GitFork className="h-3 w-3" aria-hidden="true" />
                      <span>Visualizer</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
