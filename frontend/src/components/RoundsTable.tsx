"use client";

import { GitFork, Layers, MoreHorizontal } from "lucide-react";
import { CopyableText } from "@/components/CopyableText";
import { formatBtc, formatFullDateTime, formatRelativeTime, formatTimestamp, shortenHash } from "@/lib/format";
import type { MixingRound } from "@/lib/types";

interface RoundsTableProps {
  rounds: MixingRound[];
  onOpenTracer: (txid: string) => void;
}

export function RoundsTable({ rounds, onOpenTracer }: RoundsTableProps) {
  return (
    <section className="min-w-0 rounded-2xl border border-[#EAECEF] bg-white p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#111214]" strokeWidth={1.8} aria-hidden="true" />
          <h2 className="text-[15px] font-semibold tracking-tight text-[#111214]">
            Latest Mixing Rounds
          </h2>
        </div>
        <span className="font-mono-data text-xs text-[#6B7280]">
          {rounds.length} rounds
        </span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#EAECEF]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#EAECEF] bg-[#F9FAFB] text-[11px] font-medium text-[#6B7280]">
            <tr>
              <th className="px-4 py-3">Transaction ID</th>
              <th className="px-3 py-3">Block / Time</th>
              <th className="px-3 py-3 text-right">In / Out</th>
              <th className="px-3 py-3 text-right">Median Anon Set</th>
              <th className="px-3 py-3 text-right">Unique Outputs</th>
              <th className="px-3 py-3 text-right">Volume</th>
              <th className="px-3 py-3 text-right">Confidence</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {rounds.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-[#6B7280]">
                  No mixing rounds detected yet. Click Sync Live Now in the sidebar to scan recent blocks.
                </td>
              </tr>
            ) : (
              rounds.map((r) => (
                <tr key={r.txid} className="transition-colors hover:bg-[#FAFAFA]">
                  <td className="whitespace-nowrap px-4 py-3.5 font-mono-data font-medium text-[#111214]">
                    <div className="inline-flex items-center gap-1">
                      <a
                        href={`https://mempool.space/tx/${r.txid}`}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline"
                      >
                        {shortenHash(r.txid, 10, 8)}
                      </a>
                      <CopyableText value={r.txid} iconOnly />
                    </div>
                  </td>
                  <td
                    className="whitespace-nowrap px-3 py-3.5 font-mono-data text-[11px] text-[#6B7280]"
                    title={`Block: ${formatFullDateTime(r.timestamp)}${r.indexed_at ? ` | Indexed: ${formatFullDateTime(r.indexed_at)}` : ""}`}
                  >
                    <div>
                      #{r.block_height.toLocaleString()} · {formatTimestamp(r.timestamp)}
                    </div>
                    <div className="text-[10px] text-[#9CA3AF]">
                      {formatRelativeTime(r.timestamp)}
                      {r.indexed_at ? ` · indexed ${formatRelativeTime(r.indexed_at)}` : ""}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono-data text-[#111214]">
                    {r.input_count} → {r.output_count}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono-data font-semibold text-[#111214]">
                    {r.median_anon_set}x
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono-data text-[#6B7280]">
                    {r.unique_output_count}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono-data font-semibold text-[#111214]">
                    {formatBtc(r.total_out_btc, 4)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono-data font-medium text-emerald-600">
                    {Math.round(r.confidence * 100)}%
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenTracer(r.txid)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#EAECEF] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111214] transition-colors hover:bg-[#F3F4F6]"
                    >
                      <GitFork className="h-3 w-3" aria-hidden="true" />
                      <span>Trace</span>
                      <MoreHorizontal className="h-3 w-3 text-[#9CA3AF]" aria-hidden="true" />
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
