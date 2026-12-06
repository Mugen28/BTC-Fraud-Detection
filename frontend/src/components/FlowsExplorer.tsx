"use client";

import {
  Download,
  Filter,
  GitFork,
  Pin,
  PinOff,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { CopyableText } from "@/components/CopyableText";
import {
  formatBtc,
  formatDeltaAmount,
  formatDeltaDuration,
  formatFullDateTime,
  formatRelativeTime,
  formatTimestamp,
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
  onOpenLabelsModal?: () => void;
  onUnflagAddress?: (address: string) => void;
}

function exportFlowsCsv(deposits: DepositItem[], withdrawals: WithdrawalItem[], isPinned: boolean) {
  const headers = isPinned
    ? ["type", "round_txid", "address", "entity", "value_btc", "anon_set", "delta_amount_btc", "delta_time_s"]
    : ["type", "round_txid", "address", "entity", "value_btc", "timestamp"];

  const rows = isPinned
    ? withdrawals.map((w) => [
        "withdrawal",
        w.round_txid,
        w.address || "",
        w.exit_entity || "",
        w.value_btc,
        w.anon_set,
        w.delta_amount_btc ?? "",
        w.delta_time_seconds ?? "",
      ])
    : deposits.map((d) => [
        "deposit",
        d.round_txid,
        d.address || "",
        d.entity_name || "",
        d.value_btc,
        d.timestamp,
      ]);

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = isPinned ? "pinned-withdrawals-delta.csv" : "mixer-deposits.csv";
  a.click();
  URL.revokeObjectURL(url);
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
  onOpenLabelsModal,
  onUnflagAddress,
}: FlowsExplorerProps) {
  return (
    <section
      aria-label="Pin deposit and withdrawal correlation workbench"
      className="rounded-2xl border border-[#EAECEF] bg-white p-5"
    >
      {/* Toolbar header mirroring Latest Orders: Customize | Filter | Export */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-[#111214]">
            Pin &amp; Trace Flow Workbench
          </h2>
          <p className="text-xs text-[#6B7280]">
            Pin a deposit on the left to rank candidate withdrawals by Δ AMOUNT and timing on the right.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenLabelsModal && (
            <button
              type="button"
              onClick={onOpenLabelsModal}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#EAECEF] bg-white px-3 py-1.5 text-xs font-medium text-[#111214] transition-colors hover:bg-[#F7F8FA]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#111214]" strokeWidth={1.8} aria-hidden="true" />
              <span>Customize Labels</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleFlaggedOnly(!flaggedOnly)}
            aria-pressed={flaggedOnly}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
              flaggedOnly
                ? "border-[#111214] bg-[#111214] text-white"
                : "border-[#EAECEF] bg-white text-[#111214] hover:bg-[#F7F8FA]"
            }`}
          >
            <Filter className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
            <span>{flaggedOnly ? "Flagged Only: On" : "Filter Flagged"}</span>
          </button>
          <button
            type="button"
            onClick={() => exportFlowsCsv(deposits, withdrawals, Boolean(pinnedDeposit))}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#EAECEF] bg-white px-3 py-1.5 text-xs font-medium text-[#111214] transition-colors hover:bg-[#F7F8FA]"
          >
            <Download className="h-3.5 w-3.5 text-[#111214]" strokeWidth={1.8} aria-hidden="true" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {pinnedDeposit && pinnedDetails && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#111214] bg-[#111214] px-4 py-2.5 text-xs text-white">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-[#111214]">
              <Pin className="h-3 w-3" aria-hidden="true" />
              PINNED DEPOSIT
            </span>
            <CopyableText
              value={pinnedDetails.address}
              head={10}
              tail={8}
              variant="dark"
              className="text-xs"
            />
            {pinnedDetails.entity_name && (
              <span className="rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-medium text-white">
                {pinnedDetails.entity_name}
              </span>
            )}
            <span className="font-mono-data font-semibold text-emerald-400">
              {formatBtc(pinnedDetails.value_btc, 6)}
            </span>
            <span className="inline-flex items-center gap-1 text-zinc-400">
              <CopyableText
                value={pinnedDetails.round_txid}
                prefix="Round "
                head={8}
                tail={6}
                variant="dark"
                className="text-xs text-zinc-300"
              />
              <span>· {formatTimestamp(pinnedDetails.timestamp)}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenTracer(pinnedDetails.round_txid, pinnedDetails.vin)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111214] transition-colors hover:bg-zinc-200"
            >
              <GitFork className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Visualize Trace</span>
            </button>
            <button
              type="button"
              onClick={onClearPin}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-zinc-800"
            >
              <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unpin</span>
            </button>
          </div>
        </div>
      )}

      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
        {/* LEFT: DEPOSITS */}
        <div className="min-w-0 overflow-hidden rounded-xl border border-[#EAECEF]">
          <div className="border-b border-[#EAECEF] bg-[#F9FAFB] px-4 py-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#374151]">
              Deposits (Inputs Entering Rounds)
            </h3>
          </div>
          <div className="max-h-[380px] overflow-x-auto overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-[#EAECEF] bg-[#F9FAFB] text-[11px] font-medium text-[#6B7280]">
                <tr>
                  <th className="px-4 py-2.5">Time</th>
                  <th className="px-3 py-2.5">Source / Entity</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {deposits.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-[#6B7280]">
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
                          isPinned ? "bg-[#F3F4F6]" : "hover:bg-[#FAFAFA]"
                        }`}
                      >
                        <td
                          className="whitespace-nowrap px-4 py-3 font-mono-data text-[11px] text-[#6B7280]"
                          title={`Block: ${formatFullDateTime(dep.timestamp)}${dep.indexed_at ? ` | Indexed: ${formatFullDateTime(dep.indexed_at)}` : ""}`}
                        >
                          <div>{formatTimestamp(dep.timestamp)}</div>
                          <div className="text-[10px] text-[#9CA3AF]">
                            {formatRelativeTime(dep.timestamp)}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <CopyableText
                              value={dep.address}
                              head={8}
                              tail={6}
                              className="text-[11px] font-medium"
                            />
                            {dep.entity_name && (
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                  dep.is_flagged
                                    ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                                    : "bg-[#F3F4F6] text-[#374151]"
                                }`}
                              >
                                <span>{dep.entity_name}</span>
                                {dep.is_flagged && dep.address && onUnflagAddress && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onUnflagAddress(dep.address!);
                                    }}
                                    title={`Unflag ${dep.address}`}
                                    aria-label={`Unflag ${dep.address}`}
                                    className="cursor-pointer rounded p-0.5 text-rose-500 hover:bg-rose-200/70 hover:text-rose-800"
                                  >
                                    <X className="h-2.5 w-2.5" aria-hidden="true" />
                                  </button>
                                )}
                              </span>
                            )}
                            {dep.is_remix && (
                              <span className="rounded-md bg-[#F3F4F6] px-1.5 py-0.5 text-[10px] font-medium text-[#4B5563]">
                                Remix
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-mono-data font-semibold text-[#111214]">
                          {formatBtc(dep.value_btc, 5)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                isPinned ? onClearPin() : onPinDeposit(dep.round_txid, dep.vin)
                              }
                              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                isPinned
                                  ? "bg-[#111214] text-white"
                                  : "border border-[#EAECEF] bg-white text-[#111214] hover:bg-[#F3F4F6]"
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
                              className="cursor-pointer rounded-lg border border-[#EAECEF] bg-white p-1.5 text-[#111214] transition-colors hover:bg-[#F3F4F6]"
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

        {/* RIGHT: WITHDRAWALS */}
        <div className="min-w-0 overflow-hidden rounded-xl border border-[#EAECEF]">
          <div className="border-b border-[#EAECEF] bg-[#F9FAFB] px-4 py-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#374151]">
              Withdrawals {pinnedDeposit ? "(Sorted by Δ AMOUNT & Time)" : "(Outputs & Exits)"}
            </h3>
          </div>
          <div className="max-h-[380px] overflow-x-auto overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-[#EAECEF] bg-[#F9FAFB] text-[11px] font-medium text-[#6B7280]">
                <tr>
                  <th className="px-4 py-2.5">Output / Exit</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-3 py-2.5 text-right">Anon</th>
                  {pinnedDeposit ? (
                    <>
                      <th className="px-3 py-2.5 text-right">Δ AMOUNT</th>
                      <th className="px-4 py-2.5 text-right">Δ TIME</th>
                    </>
                  ) : (
                    <>
                      <th className="px-3 py-2.5">Time</th>
                      <th className="px-4 py-2.5 text-right">Status</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {withdrawals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#6B7280]">
                      No withdrawal outputs indexed for this selection.
                    </td>
                  </tr>
                ) : (
                  withdrawals.map((w) => (
                    <tr
                      key={`${w.round_txid}-${w.vout}`}
                      className={`transition-colors hover:bg-[#FAFAFA] ${
                        w.is_close_amount ? "bg-emerald-50/40" : ""
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CopyableText
                            value={w.address}
                            head={8}
                            tail={6}
                            className="text-[11px] font-medium"
                          />
                          {w.is_unique_amount && (
                            <span
                              className="inline-flex items-center gap-1 rounded-md border border-[#EAECEF] bg-[#F3F4F6] px-1.5 py-0.5 text-[10px] font-semibold text-[#111214]"
                              title="Unique output amount in this round"
                            >
                              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                              Unique
                            </span>
                          )}
                          {w.exit_entity && (
                            <span className="rounded-md bg-[#111214] px-1.5 py-0.5 text-[10px] font-medium text-white">
                              → {w.exit_entity}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-mono-data font-semibold text-[#111214]">
                        {formatBtc(w.value_btc, 5)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-mono-data text-[#6B7280]">
                        {w.anon_set}x
                      </td>
                      {pinnedDeposit ? (
                        <>
                          <td className="whitespace-nowrap px-3 py-3 text-right font-mono-data">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                w.is_close_amount
                                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                  : "text-[#6B7280]"
                              }`}
                            >
                              {formatDeltaAmount(w.delta_amount_signed_sats, w.delta_amount_pct)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono-data text-[11px] text-[#6B7280]">
                            {w.same_round ? (
                              <span className="font-semibold text-[#111214]">Same round</span>
                            ) : (
                              formatDeltaDuration(w.delta_time_seconds)
                            )}
                          </td>
                        </>
                      ) : (
                        <>
                          <td
                            className="whitespace-nowrap px-3 py-3 font-mono-data text-[11px] text-[#6B7280]"
                            title={
                              w.is_spent && w.spent_at
                                ? `Mix: ${formatFullDateTime(w.timestamp)} | Spent: ${formatFullDateTime(w.spent_at)}`
                                : `Mix: ${formatFullDateTime(w.timestamp)}`
                            }
                          >
                            <div>{formatTimestamp(w.spent_at || w.timestamp)}</div>
                            <div className="text-[10px] text-[#9CA3AF]">
                              {w.is_spent && w.spent_at ? "Spent " : ""}
                              {formatRelativeTime(w.spent_at || w.timestamp)}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono-data text-[11px]">
                            {w.is_spent ? (
                              <span className="inline-flex items-center justify-end gap-1 text-[#4B5563]">
                                <span>Spent</span>
                                {w.exit_address && (
                                  <CopyableText
                                    value={w.exit_address}
                                    prefix="("
                                    suffix=")"
                                    head={5}
                                    tail={4}
                                    className="text-[11px] text-[#4B5563]"
                                  />
                                )}
                              </span>
                            ) : (
                              <span className="font-medium text-emerald-600">Unspent</span>
                            )}
                          </td>
                        </>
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
