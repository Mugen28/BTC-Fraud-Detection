"use client";

import { useCallback, useEffect, useState } from "react";
import { Flag, FlagOff, GitFork, Plus, Radar, RefreshCw, Sparkles, Tags, Trash2, X } from "lucide-react";
import { CopyableText } from "@/components/CopyableText";
import { api } from "@/lib/api";
import { formatFullDateTime, formatRelativeTime, formatTimestamp } from "@/lib/format";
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
  const [flaggedOnlyFilter, setFlaggedOnlyFilter] = useState(false);
  const [address, setAddress] = useState("");
  const [entityName, setEntityName] = useState("");
  const [category, setCategory] = useState("hack");
  const [isFlagged, setIsFlagged] = useState(true);
  const [syncingPublic, setSyncingPublic] = useState(false);
  const [enrichingAml, setEnrichingAml] = useState(false);
  const [sweepingExchanges, setSweepingExchanges] = useState(false);
  const [tracingPremix, setTracingPremix] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadLabels = useCallback(async () => {
    try {
      const res = await api.getLabels(search, flaggedOnlyFilter);
      setLabels(res.items);
      setTotal(res.total);
    } catch {
      // handled gracefully
    }
  }, [search, flaggedOnlyFilter]);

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
    setStatusMsg(null);
    await api.deleteLabel(addr);
    setStatusMsg(`Deleted label for ${addr}.`);
    await loadLabels();
    onChanged();
  };

  const handleToggleFlag = async (lbl: AddressLabel) => {
    setStatusMsg(null);
    const nextFlagged = !lbl.is_flagged;
    await api.setLabelFlagged(lbl.address, nextFlagged);
    setStatusMsg(nextFlagged ? `Flagged ${lbl.address}.` : `Unflagged ${lbl.address}.`);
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

  const handleEnrichPublicAml = async () => {
    setEnrichingAml(true);
    setStatusMsg(null);
    try {
      const res = await api.enrichPublicAml(50);
      if (res.status === "cooldown" || res.status === "rate_limited") {
        setStatusMsg("PublicAML v2 is in rate-limit cooldown. Will resume automatically later.");
      } else {
        setStatusMsg(`PublicAML checked ${res.queried} addresses, labeled ${res.labeled}.`);
      }
      await loadLabels();
      onChanged();
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : "PublicAML enrichment failed.");
    } finally {
      setEnrichingAml(false);
    }
  };

  const handleTracePremix = async () => {
    setTracingPremix(true);
    setStatusMsg(null);
    try {
      const res = await api.tracePremix(20, false);
      setStatusMsg(
        `Pre-mix trace checked ${res.checked} deposit inputs and propagated ${res.propagated} flagged label(s).`,
      );
      await loadLabels();
      onChanged();
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : "Pre-mix trace failed.");
    } finally {
      setTracingPremix(false);
    }
  };

  const handleSweepExchanges = async () => {
    setSweepingExchanges(true);
    setStatusMsg(null);
    try {
      const res = await api.sweepExchanges();
      setStatusMsg(`Swept exchange hot wallets: ${res.saved} inbound depositor BTC addresses saved.`);
      await loadLabels();
      onChanged();
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : "Exchange hot-wallet sweep failed.");
    } finally {
      setSweepingExchanges(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Entity Labels and Public Datasets"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-2xl border border-[#EAECEF] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EAECEF] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111214] text-white">
              <Tags className="h-4 w-4" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-semibold text-[#111214]">
              Entity Attribution &amp; Public Datasets ({total.toLocaleString()} addresses)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close labels modal"
            className="cursor-pointer rounded-xl border border-[#EAECEF] p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111214]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-6">
          <div className="space-y-3 rounded-xl border border-[#EAECEF] bg-[#F7F8FA] p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[#4B5563]">
                Built-in Sources: <strong className="text-[#111214]">Bundled Exchange Intel</strong>,{" "}
                <strong className="text-[#111214]">0xB10C OFAC</strong>,{" "}
                <strong className="text-[#111214]">Ransomwhere</strong>,{" "}
                <strong className="text-[#111214]">GraphSense</strong>,{" "}
                <strong className="text-[#111214]">PublicAML v2</strong>.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTracePremix}
                  disabled={tracingPremix}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#EAECEF] bg-white px-3 py-1.5 text-[11px] font-medium text-[#111214] hover:bg-[#F3F4F6] disabled:opacity-60"
                >
                  <GitFork className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tracingPremix ? "Tracing..." : "Trace Pre-Mix (1–2 Hop)"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSweepExchanges}
                  disabled={sweepingExchanges}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#EAECEF] bg-white px-3 py-1.5 text-[11px] font-medium text-[#111214] hover:bg-[#F3F4F6] disabled:opacity-60"
                >
                  <Radar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{sweepingExchanges ? "Sweeping..." : "Sweep Exchange Hot Wallets"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleEnrichPublicAml}
                  disabled={enrichingAml}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#EAECEF] bg-white px-3 py-1.5 text-[11px] font-medium text-[#111214] hover:bg-[#F3F4F6] disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{enrichingAml ? "Enriching..." : "Enrich Unknowns (PublicAML)"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleRefreshPublic}
                  disabled={syncingPublic}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#111214] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#27272A] disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncingPublic ? "animate-spin" : ""}`} aria-hidden="true" />
                  <span>{syncingPublic ? "Fetching..." : "Refresh Public Lists"}</span>
                </button>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleAdd}
            className="grid grid-cols-1 gap-2 rounded-xl border border-[#EAECEF] bg-[#FAFAFA] p-3.5 sm:grid-cols-12"
          >
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Bitcoin address (bc1q... / 1... / 3...)"
              className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 font-mono-data text-xs text-[#111214] placeholder:text-[#9CA3AF] sm:col-span-5"
            />
            <input
              type="text"
              required
              value={entityName}
              onChange={(e) => setEntityName(e.target.value)}
              placeholder="Entity name (e.g. Bitget Hacker)"
              className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#111214] placeholder:text-[#9CA3AF] sm:col-span-3"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Entity category"
              className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-xs text-[#111214] sm:col-span-2"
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
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#111214] px-3 py-2 text-xs font-medium text-white hover:bg-[#27272A] sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
            <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-[11px] text-[#4B5563] sm:col-span-12">
              <input
                type="checkbox"
                checked={isFlagged}
                onChange={(e) => setIsFlagged(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#111214]"
              />
              <span>Flag as high-risk / illicit entity in Flagged Entries</span>
            </label>
          </form>

          {statusMsg && <p className="text-xs font-medium text-emerald-600">{statusMsg}</p>}

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter labels by address, entity, or category..."
              className="min-w-0 flex-1 rounded-xl border border-[#EAECEF] bg-[#F7F8FA] px-3.5 py-2 text-xs text-[#111214] placeholder:text-[#9CA3AF]"
            />
            <button
              type="button"
              onClick={() => setFlaggedOnlyFilter((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                flaggedOnlyFilter
                  ? "border-[#111214] bg-[#111214] text-white"
                  : "border-[#EAECEF] bg-white text-[#4B5563] hover:bg-[#F3F4F6]"
              }`}
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Flagged Only</span>
            </button>
          </div>

          <div className="max-h-72 overflow-auto rounded-xl border border-[#EAECEF]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-20 border-b border-[#EAECEF] bg-[#F9FAFB] text-[11px] font-medium text-[#6B7280]">
                <tr>
                  <th className="px-3 py-2.5">Address</th>
                  <th className="px-3 py-2.5">Entity</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Source</th>
                  <th className="px-3 py-2.5">Added / Updated</th>
                  <th className="sticky right-0 z-30 bg-[#F9FAFB] px-3 py-2.5 text-right shadow-[-4px_0_8px_-6px_rgba(0,0,0,0.12)]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6] bg-white">
                {labels.map((lbl) => (
                  <tr key={lbl.address} className="group hover:bg-[#FAFAFA]">
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono-data text-[11px] text-[#111214]">
                      <CopyableText value={lbl.address} head={8} tail={6} className="text-[11px]" />
                    </td>
                    <td className="px-3 py-2.5 font-medium text-[#111214]">
                      <span>{lbl.entity_name}</span>
                      {lbl.is_flagged && (
                        <span className="ml-1.5 inline-block rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                          FLAGGED
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[#4B5563]">{lbl.category}</td>
                    <td
                      className="max-w-[140px] truncate px-3 py-2.5 text-[11px] text-[#6B7280]"
                      title={lbl.source}
                    >
                      {lbl.source}
                    </td>
                    <td
                      className="whitespace-nowrap px-3 py-2.5 font-mono-data text-[11px] text-[#6B7280]"
                      title={`Added: ${formatFullDateTime(lbl.created_at || lbl.updated_at)} | Updated: ${formatFullDateTime(lbl.updated_at)}`}
                    >
                      <div>{formatTimestamp(lbl.created_at || lbl.updated_at)}</div>
                      <div className="text-[10px] text-[#9CA3AF]">
                        {formatRelativeTime(lbl.updated_at)}
                      </div>
                    </td>
                    <td className="sticky right-0 z-10 whitespace-nowrap bg-white px-3 py-2.5 text-right shadow-[-4px_0_8px_-6px_rgba(0,0,0,0.12)] group-hover:bg-[#FAFAFA]">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleFlag(lbl)}
                          title={lbl.is_flagged ? "Unflag address" : "Flag address"}
                          aria-label={
                            lbl.is_flagged
                              ? `Unflag label ${lbl.address}`
                              : `Flag label ${lbl.address}`
                          }
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-medium transition-colors ${
                            lbl.is_flagged
                              ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                              : "border-[#EAECEF] bg-white text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111214]"
                          }`}
                        >
                          {lbl.is_flagged ? (
                            <>
                              <FlagOff className="h-3 w-3" aria-hidden="true" />
                              <span>Unflag</span>
                            </>
                          ) : (
                            <>
                              <Flag className="h-3 w-3" aria-hidden="true" />
                              <span>Flag</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(lbl.address)}
                          title="Delete label completely"
                          aria-label={`Delete label ${lbl.address}`}
                          className="cursor-pointer rounded-lg border border-transparent p-1.5 text-[#6B7280] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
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
