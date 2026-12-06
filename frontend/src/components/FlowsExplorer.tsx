"use client";

import { GitFork, Pin, PinOff, ShieldAlert, Sparkles } from "lucide-react";
import {
  formatBtc,
  formatDeltaAmount,
  formatDeltaDuration,
  formatTimestamp,
  shortenHash,
} from "@/lib/format";
import type { DepositItem, WithdrawalItem } from "@/lib/types";

interface FlowsExplorerProps {
  deposits: DepositItem[];
  withdrawals: WithdrawalItem[];
  pinnedDeposit: { txid: string; vin: number } | null;
  pinnedDetails: DepositItem | null;
  flaggedOnly: boolean;
  onToggleFlaggedOnly: (v: boolean) => void;
  onPinDeposit: (txid: string, vin: number) => void;
  onClearPin: () => void;
  onOpenTracer: (roundTxid: string, pinVin?: number | null) => void;
}

export function FlowsExplorer({
  deposits,
  withdrawals,
  pinnedDeposit,
  pinnedDetails,
  flaggedOnly,
  onToggleFlaggedOnly,
  onPinDeposit,
  onClearPin,
  onOpenTracer,
}: FlowsExplorerProps) {
  return (
    <section aria-label="Pin deposit and withdrawal correlation workbench" className="space-y-3">
      {pinnedDeposit && pinnedDetails && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-300">
              <Pin className="h-3 w-3" aria-hidden="true" />
              PINNED DEPOSIT
            </span>
            <span className="font-mono-data text-slate-100">
              {shortenHash(pinnedDetails.address, 10, 8)}
            </span>
            {pinnedDetails.entity_name && (
              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-medium text-rose-300">
                {pinnedDetails.entity_name}
              </span>
            )}
            <span className="font-mono-data font-semibold text-amber-300">
              {formatBtc(pinnedDetails.value_btc, 6)}
            </span>
            <span className="text-slate-400">
              Round {shortenHash(pinnedDetails.round_txid, 8, 6)} · {formatTimestamp(pinnedDetails.timestamp)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenTracer(pinnedDetails.round_txid, pinnedDetails.vin)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-300 transition-colors hover:bg-sky-500/25"
            >
              <GitFork className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Visualize Trace</span>
            </button>
            <button
              type="button"
              onClick={onClearPin}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-[#101624] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-slate-800"
            >
              <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unpin</span>
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* LEFT: DEPOSITS */}
        <div className="rounded-xl border border-slate-800/90 bg-[#101624] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Deposits (Inputs Entering Rounds)
              </h2>
              <p className="text-[11px] text-slate-400">
                Click Pin on any deposit to sort candidate withdrawals by Δ AMOUNT and timing.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-[#090D16] px-2.5 py-1 text-[11px] text-slate-300">
              <input
                type="checkbox"
                checked={flaggedOnly}
                onChange={(e) => onToggleFlaggedOnly(e.target.checked)}
                className="h-3.5 w-3.5 accent-rose-500"
              />
              <ShieldAlert className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
              <span>Flagged Only</span>
            </label>
          </div>

          <div className="max-h-[420px] overflow-x-auto overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#101624] text-[11px] uppercase text-slate-400">
                <tr className="border-b border-slate-800">
                  <th className="py-2 pr-2 font-medium">Time</th>
                  <th className="py-2 pr-2 font-medium">Source / Entity</th>
                  <th className="py-2 pr-2 text-right font-medium">Amount</th>
                  <th className="py-2 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {deposits.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      No matching deposits in this selection.
                    </td>
                  </tr>
                ) : (
                  deposits.map((dep) => {
                    const isPinned =
                      pinnedDeposit?.txid === dep.round_txid && pinnedDeposit?.vin === dep.vin;
                    return (
                      <tr
                        key={`${dep.round_txid}-${dep.vin}`}
                        className={`transition-colors ${
                          isPinned
                            ? "bg-amber-500/15 ring-1 ring-inset ring-amber-500/40"
                            : "hover:bg-[#161F30]"
                        }`}
                      >
                        <td className="whitespace-nowrap py-2 pr-2 font-mono-data text-[11px] text-slate-400">
                          {formatTimestamp(dep.timestamp)}
                        </td>
                        <td className="py-2 pr-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono-data text-[11px] text-slate-200">
                              {shortenHash(dep.address, 8, 6)}
                            </span>
                            {dep.entity_name && (
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                  dep.is_flagged
                                    ? "bg-rose-500/20 text-rose-300"
                                    : "bg-slate-800 text-slate-300"
                                }`}
                              >
                                {dep.entity_name}
                              </span>
                            )}
                            {dep.is_remix && (
                              <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300">
                                Remix
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap py-2 pr-2 text-right font-mono-data font-medium text-slate-100">
                          {formatBtc(dep.value_btc, 5)}
                        </td>
                        <td className="whitespace-nowrap py-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                isPinned ? onClearPin() : onPinDeposit(dep.round_txid, dep.vin)
                              }
                              className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                                isPinned
                                  ? "bg-amber-500 text-slate-950"
                                  : "border border-slate-700 bg-[#090D16] text-slate-200 hover:border-amber-500/60 hover:text-amber-300"
                              }`}
                            >
                              <Pin className="h-3 w-3" aria-hidden="true" />
                              <span>{isPinned ? "Pinned" : "Pin"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenTracer(dep.round_txid, dep.vin)}
                              title="Open Tracer Visualizer"
                              aria-label="Open Tracer Visualizer"
                              className="cursor-pointer rounded border border-slate-700 bg-[#090D16] p-1 text-slate-300 transition-colors hover:border-sky-500/60 hover:text-sky-300"
                            >
                              <GitFork className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* RIGHT: WITHDRAWALS (SORTED BY Δ AMOUNT WHEN PINNED) */}
        <div className="rounded-xl border border-slate-800/90 bg-[#101624] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Withdrawals (Outputs &amp; Δ AMOUNT Leads)
              </h2>
              <p className="text-[11px] text-slate-400">
                {pinnedDeposit
                  ? "Sorted by amount closeness (green Δ AMOUNT) and timing proximity."
                  : "Shows CoinJoin outputs, anonymity set size, and post-mix exit labels."}
              </p>
            </div>
          </div>

          <div className="max-h-[420px] overflow-x-auto overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#101624] text-[11px] uppercase text-slate-400">
                <tr className="border-b border-slate-800">
                  <th className="py-2 pr-2 font-medium">Output / Exit</th>
                  <th className="py-2 pr-2 text-right font-medium">Amount</th>
                  <th className="py-2 pr-2 text-right font-medium">Anon Set</th>
                  {pinnedDeposit ? (
                    <>
                      <th className="py-2 pr-2 text-right font-medium">Δ AMOUNT</th>
                      <th className="py-2 text-right font-medium">Δ TIME</th>
                    </>
                  ) : (
                    <th className="py-2 text-right font-medium">Status</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {withdrawals.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No withdrawal outputs indexed for this selection.
                    </td>
                  </tr>
                ) : (
                  withdrawals.map((w) => (
                    <tr
                      key={`${w.round_txid}-${w.vout}`}
                      className={`transition-colors hover:bg-[#161F30] ${
                        w.is_close_amount ? "bg-emerald-500/[0.06]" : ""
                      }`}
                    >
                      <td className="py-2 pr-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono-data text-[11px] text-slate-200">
                            {shortenHash(w.address, 8, 6)}
                          </span>
                          {w.is_unique_amount && (
                            <span
                              className="inline-flex items-center gap-0.5 rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-medium text-violet-300"
                              title="Unique output amount in this round (high traceability)"
                            >
                              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                              Unique
                            </span>
                          )}
                          {w.exit_entity && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                              → {w.exit_entity}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap py-2 pr-2 text-right font-mono-data font-medium text-slate-100">
                        {formatBtc(w.value_btc, 5)}
                      </td>
                      <td className="whitespace-nowrap py-2 pr-2 text-right font-mono-data text-slate-300">
                        {w.anon_set}x
                      </td>
                      {pinnedDeposit ? (
                        <>
                          <td className="whitespace-nowrap py-2 pr-2 text-right font-mono-data">
                            <span
                              className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                                w.is_close_amount
                                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                                  : "text-slate-400"
                              }`}
                            >
                              {formatDeltaAmount(w.delta_amount_signed_sats, w.delta_amount_pct)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap py-2 text-right font-mono-data text-[11px] text-slate-400">
                            {w.same_round ? (
                              <span className="text-sky-300">Same round</span>
                            ) : (
                              formatDeltaDuration(w.delta_time_seconds)
                            )}
                          </td>
                        </>
                      ) : (
                        <td className="whitespace-nowrap py-2 text-right font-mono-data text-[11px]">
                          {w.is_spent ? (
                            <span className="text-slate-300">
                              Spent {w.exit_address ? `(${shortenHash(w.exit_address, 5, 4)})` : ""}
                            </span>
                          ) : (
                            <span className="text-emerald-400">Unspent</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
