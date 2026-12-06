"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw, Tags, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import { shortenHash } from "@/lib/format";
import type { AddressLabel } from "@/lib/types";

interface LabelsManagerModalProps {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}

export function LabelsManagerModal({ open, onClose, onChanged }: LabelsManagerModalProps) {
  const [labels, setLabels] = useState<AddressLabel[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [address, setAddress] = useState("");
  const [entityName, setEntityName] = useState("");
  const [category, setCategory] = useState("hack");
  const [isFlagged, setIsFlagged] = useState(true);
  const [syncingPublic, setSyncingPublic] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadLabels = useCallback(async () => {
    try {
      const res = await api.getLabels(search, false);
      setLabels(res.items);
      setTotal(res.total);
    } catch {
      // handled gracefully
    }
  }, [search]);

  useEffect(() => {
    if (open) loadLabels();
  }, [open, loadLabels]);

  if (!open) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!address.trim() || !entityName.trim()) return;
    setStatusMsg(null);
    await api.createLabel({
      address: address.trim(),
      entity_name: entityName.trim(),
      category,
      is_flagged: isFlagged,
    });
    setAddress("");
    setEntityName("");
    setStatusMsg("Custom address label saved.");
    await loadLabels();
    onChanged();
  };

  const handleDelete = async (addr: string) => {
    await api.deleteLabel(addr);
    await loadLabels();
    onChanged();
  };

  const handleRefreshPublic = async () => {
    setSyncingPublic(true);
    setStatusMsg(null);
    try {
      await api.triggerSync(1, true);
      setStatusMsg("Synced OFAC, Ransomwhere, and GraphSense TagPacks.");
      await loadLabels();
      onChanged();
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : "Public attribution sync failed.");
    } finally {
      setSyncingPublic(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Entity Labels and Public Datasets"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-800 bg-[#101624] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Tags className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-100">
              Entity Attribution &amp; Public Datasets ({total.toLocaleString()} addresses)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close labels modal"
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#090D16] p-3 text-xs">
            <p className="text-slate-300">
              Sources: <strong>0xB10C OFAC SDN</strong>, <strong>Ransomwhere</strong>,{" "}
              <strong>GraphSense TagPacks</strong> (Lazarus, Hacks, Hydra, Exchanges).
            </p>
            <button
              type="button"
              onClick={handleRefreshPublic}
              disabled={syncingPublic}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingPublic ? "animate-spin" : ""}`} aria-hidden="true" />
              <span>{syncingPublic ? "Fetching..." : "Refresh Public Lists"}</span>
            </button>
          </div>

          <form onSubmit={handleAdd} className="grid grid-cols-1 gap-2 rounded-xl border border-slate-800 bg-[#090D16] p-3 sm:grid-cols-12">
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Bitcoin address (bc1q... / 1... / 3...)"
              className="rounded-lg border border-slate-700 bg-[#101624] px-2.5 py-1.5 font-mono-data text-xs text-slate-100 placeholder:text-slate-500 sm:col-span-5"
            />
            <input
              type="text"
              required
              value={entityName}
              onChange={(e) => setEntityName(e.target.value)}
              placeholder="Entity name (e.g. Bitget Hacker)"
              className="rounded-lg border border-slate-700 bg-[#101624] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 sm:col-span-3"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Entity category"
              className="rounded-lg border border-slate-700 bg-[#101624] px-2 py-1.5 text-xs text-slate-100 sm:col-span-2"
            >
              <option value="hack">hack</option>
              <option value="sanction">sanction</option>
              <option value="ransomware">ransomware</option>
              <option value="darknet">darknet</option>
              <option value="exchange">exchange</option>
              <option value="swap">swap</option>
              <option value="custom">custom</option>
            </select>
            <button
              type="submit"
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
            <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] text-slate-300 sm:col-span-12">
              <input
                type="checkbox"
                checked={isFlagged}
                onChange={(e) => setIsFlagged(e.target.checked)}
                className="h-3.5 w-3.5 accent-rose-500"
              />
              <span>Flag as high-risk / illicit entity in Flagged Entries</span>
            </label>
          </form>

          {statusMsg && (
            <p className="text-xs text-emerald-400">{statusMsg}</p>
          )}

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter labels by address, entity, or category..."
            className="w-full rounded-lg border border-slate-800 bg-[#090D16] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
          />

          <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#101624] text-[11px] uppercase text-slate-400">
                <tr className="border-b border-slate-800">
                  <th className="px-3 py-2 font-medium">Address</th>
                  <th className="px-3 py-2 font-medium">Entity</th>
                  <th className="px-3 py-2 font-medium">Category</th>
                  <th className="px-3 py-2 font-medium">Source</th>
                  <th className="px-3 py-2 text-right font-medium">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {labels.map((lbl) => (
                  <tr key={lbl.address} className="hover:bg-[#161F30]">
                    <td className="px-3 py-2 font-mono-data text-[11px] text-slate-200">
                      {shortenHash(lbl.address, 10, 8)}
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-100">
                      {lbl.entity_name}
                      {lbl.is_flagged && (
                        <span className="ml-1.5 rounded bg-rose-500/20 px-1 py-0.5 text-[10px] text-rose-300">
                          FLAGGED
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-300">{lbl.category}</td>
                    <td className="px-3 py-2 text-[11px] text-slate-400">{lbl.source}</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(lbl.address)}
                        aria-label={`Delete label ${lbl.address}`}
                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
