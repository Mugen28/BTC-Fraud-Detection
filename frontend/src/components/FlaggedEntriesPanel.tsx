"use client";

import { AlertTriangle, Filter, X } from "lucide-react";
import { formatBtc } from "@/lib/format";
import type { FlaggedEntry } from "@/lib/types";

interface FlaggedEntriesPanelProps {
  entries: FlaggedEntry[];
  selectedEntity: string | null;
  onSelectEntity: (entity: string | null) => void;
}

export function FlaggedEntriesPanel({
  entries,
  selectedEntity,
  onSelectEntity,
}: FlaggedEntriesPanelProps) {
  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#101624] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-100">Flagged Entries</h2>
        </div>
        {selectedEntity && (
          <button
            type="button"
            onClick={() => onSelectEntity(null)}
            className="inline-flex cursor-pointer items-center gap-1 rounded bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-300 ring-1 ring-rose-500/30 hover:bg-rose-500/25"
          >
            <span>{selectedEntity}</span>
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 px-3 py-6 text-center text-xs text-slate-500">
          No flagged entities detected entering indexed rounds yet. Sync public OFAC/Ransomwhere/GraphSense labels or add custom targets.
        </div>
      ) : (
        <div className="max-h-60 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[#101624] text-[11px] uppercase text-slate-400">
              <tr className="border-b border-slate-800">
                <th className="py-2 pr-2 font-medium">Entity</th>
                <th className="py-2 pr-2 font-medium">Category</th>
                <th className="py-2 pr-2 text-right font-medium">Rounds</th>
                <th className="py-2 text-right font-medium">Volume</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {entries.map((item) => {
                const isActive = selectedEntity === item.entity_name;
                return (
                  <tr
                    key={`${item.entity_name}-${item.category}`}
                    onClick={() => onSelectEntity(isActive ? null : item.entity_name)}
                    className={`cursor-pointer transition-colors ${
                      isActive ? "bg-rose-500/10" : "hover:bg-[#161F30]"
                    }`}
                  >
                    <td className="py-2 pr-2 font-medium text-slate-100">
                      <span className="inline-flex items-center gap-1.5">
                        <Filter className="h-3 w-3 text-slate-500" aria-hidden="true" />
                        {item.entity_name}
                      </span>
                    </td>
                    <td className="py-2 pr-2">
                      <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium uppercase text-rose-300">
                        {item.category}
                      </span>
                    </td>
                    <td className="py-2 pr-2 text-right font-mono-data text-slate-300">
                      {item.rounds_count}
                    </td>
                    <td className="py-2 text-right font-mono-data font-medium text-rose-300">
                      {formatBtc(item.total_btc, 4)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
