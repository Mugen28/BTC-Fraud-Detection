"use client";

import { Compass, PlusCircle, Radio } from "lucide-react";
import { CopyableText } from "@/components/CopyableText";
import { formatBtc, formatFullDateTime, formatRelativeTime, formatTimestamp, shortenHash } from "@/lib/format";
import type { CandidateRound, DiscoveredCoordinator } from "@/lib/types";

interface DiscoveryPanelProps {
  candidates: CandidateRound[];
  coordinators: DiscoveredCoordinator[];
  onPromoteCoordinator: (address: string, kind: string) => void;
}

const KIND_LABELS: Record<string, string> = {
  joinmarket_candidate: "JoinMarket",
  wabisabi_fork_candidate: "WabiSabi Fork",
  equal_output_coinjoin_candidate: "Equal-Output CoinJoin",
};

export function DiscoveryPanel({
  candidates,
  coordinators,
  onPromoteCoordinator,
}: DiscoveryPanelProps) {
  return (
    <div className="space-y-5">
      {/* Discovered Coordinator Fee Sinks */}
      <section className="rounded-2xl border border-[#EAECEF] bg-white p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-[#111214]" strokeWidth={1.8} aria-hidden="true" />
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-[#111214]">
                Discovered Coordinator Fee Sinks
              </h2>
              <p className="text-xs text-[#6B7280]">
                Addresses repeatedly receiving small fee-like outputs across multiple candidate CoinJoin rounds.
              </p>
            </div>
          </div>
          <span className="font-mono-data text-xs text-[#6B7280]">
            {coordinators.length} recurring
          </span>
        </div>

        {coordinators.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E5E7EB] bg-[#FAFAFA] py-8 text-center text-xs text-[#6B7280]">
            No recurring new coordinator fee sinks detected across ≥ 2 rounds yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#EAECEF]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EAECEF] bg-[#F9FAFB] text-[11px] font-medium text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Fee Sink Address</th>
                  <th className="px-3 py-3">Protocol Profile</th>
                  <th className="px-3 py-3 text-right">Rounds</th>
                  <th className="px-3 py-3 text-right">Total Volume</th>
                  <th className="px-3 py-3">Last Seen</th>
                  <th className="px-4 py-3 text-right">Label</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {coordinators.map((coord) => (
                  <tr key={`${coord.address}-${coord.candidate_kind}`} className="hover:bg-[#FAFAFA]">
                    <td className="px-4 py-3 font-mono-data font-medium text-[#111214]">
                      <CopyableText
                        value={coord.address}
                        head={12}
                        tail={8}
                        className="text-xs font-medium"
                      />
                    </td>
                    <td className="px-3 py-3 text-[#374151]">
                      {KIND_LABELS[coord.candidate_kind] || coord.candidate_kind}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-data font-semibold text-[#111214]">
                      {coord.round_count}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-data text-[#111214]">
                      {formatBtc(coord.total_volume_btc, 4)}
                    </td>
                    <td
                      className="whitespace-nowrap px-3 py-3 font-mono-data text-[11px] text-[#6B7280]"
                      title={formatFullDateTime(coord.last_seen_ts)}
                    >
                      {formatTimestamp(coord.last_seen_ts)}{" "}
                      <span className="text-[10px] text-[#9CA3AF]">
                        ({formatRelativeTime(coord.last_seen_ts)})
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {coord.entity_name ? (
                        <span className="rounded-md bg-[#F3F4F6] px-2 py-1 text-[11px] font-medium text-[#111214]">
                          {coord.entity_name}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onPromoteCoordinator(coord.address, coord.candidate_kind)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#111214] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#27272A]"
                        >
                          <PlusCircle className="h-3 w-3" aria-hidden="true" />
                          <span>Register Mixer</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Candidate CoinJoin Transactions */}
      <section className="rounded-2xl border border-[#EAECEF] bg-white p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#111214]" strokeWidth={1.8} aria-hidden="true" />
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-[#111214]">
                Emerging CoinJoin Candidates
              </h2>
              <p className="text-xs text-[#6B7280]">
                Multi-party equal-denomination transactions outside Phase-1 Wasabi &amp; Whirlpool rules.
              </p>
            </div>
          </div>
          <span className="font-mono-data text-xs text-[#6B7280]">
            {candidates.length} candidates
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#EAECEF]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EAECEF] bg-[#F9FAFB] text-[11px] font-medium text-[#6B7280]">
              <tr>
                <th className="px-4 py-3">Transaction ID</th>
                <th className="px-3 py-3">Detected Pattern</th>
                <th className="px-3 py-3">Block / Time</th>
                <th className="px-3 py-3 text-right">In / Out</th>
                <th className="px-3 py-3 text-right">Equal Ratio</th>
                <th className="px-3 py-3 text-right">Top Denom</th>
                <th className="px-4 py-3 text-right">Conf.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {candidates.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#6B7280]">
                    No emerging CoinJoin candidates found in indexed blocks yet.
                  </td>
                </tr>
              ) : (
                candidates.map((c) => (
                  <tr key={c.txid} className="hover:bg-[#FAFAFA]">
                    <td className="whitespace-nowrap px-4 py-3 font-mono-data font-medium text-[#111214]">
                      <div className="inline-flex items-center gap-1">
                        <a
                          href={`https://mempool.space/tx/${c.txid}`}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline"
                        >
                          {shortenHash(c.txid, 10, 8)}
                        </a>
                        <CopyableText value={c.txid} iconOnly />
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span className="rounded-md border border-[#EAECEF] bg-[#F7F8FA] px-2 py-0.5 text-[11px] font-medium text-[#111214]">
                        {KIND_LABELS[c.candidate_kind] || c.candidate_kind}
                      </span>
                    </td>
                    <td
                      className="whitespace-nowrap px-3 py-3 font-mono-data text-[11px] text-[#6B7280]"
                      title={`Block: ${formatFullDateTime(c.timestamp)}${c.discovered_at ? ` | Discovered: ${formatFullDateTime(c.discovered_at)}` : ""}`}
                    >
                      <div>
                        #{c.block_height.toLocaleString()} · {formatTimestamp(c.timestamp)}
                      </div>
                      <div className="text-[10px] text-[#9CA3AF]">
                        {formatRelativeTime(c.discovered_at || c.timestamp)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono-data text-[#111214]">
                      {c.input_count} → {c.output_count}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono-data text-[#111214]">
                      {Math.round(c.equal_output_ratio * 100)}%
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono-data font-medium text-[#111214]">
                      {formatBtc(c.top_denom_btc, 5)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono-data font-medium text-emerald-600">
                      {Math.round(c.confidence * 100)}%
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
