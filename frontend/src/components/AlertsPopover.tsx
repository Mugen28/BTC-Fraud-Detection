"use client";

import { AlertTriangle, Bell, CheckCheck, GitMerge, Radio, RefreshCw, ShieldAlert, X } from "lucide-react";
import { formatFullDateTime, formatRelativeTime, formatTimestamp } from "@/lib/format";
import type { AlertItem, HealthStatus } from "@/lib/types";

interface AlertsPopoverProps {
  open: boolean;
  alerts: AlertItem[];
  readIds: Set<string>;
  health: HealthStatus | null;
  isSyncingNow: boolean;
  onClose: () => void;
  onMarkAllRead: () => void;
  onSelectAlert: (alert: AlertItem) => void;
  onTriggerSync: () => void;
}

const SEVERITY_BADGES: Record<AlertItem["severity"], { label: string; cls: string }> = {
  critical: { label: "CRITICAL", cls: "bg-rose-50 text-rose-700 ring-1 ring-rose-200" },
  high: { label: "HIGH", cls: "bg-amber-50 text-amber-800 ring-1 ring-amber-200" },
  warning: { label: "WARN", cls: "bg-[#F3F4F6] text-[#111214]" },
  info: { label: "INFO", cls: "bg-[#F7F8FA] text-[#4B5563]" },
};

function alertIcon(kind: AlertItem["kind"]) {
  switch (kind) {
    case "flagged_inflow":
      return ShieldAlert;
    case "postmix_consolidation":
      return GitMerge;
    case "coordinator_discovery":
      return Radio;
    default:
      return AlertTriangle;
  }
}

export function AlertsPopover({
  open,
  alerts,
  readIds,
  health,
  isSyncingNow,
  onClose,
  onMarkAllRead,
  onSelectAlert,
  onTriggerSync,
}: AlertsPopoverProps) {
  if (!open) return null;

  const syncing = isSyncingNow || Boolean(health?.is_syncing);
  const unreadCount = alerts.filter((a) => !readIds.has(a.id)).length;

  return (
    <div
      role="dialog"
      aria-label="Live Intelligence Alerts"
      className="fixed inset-x-3 top-16 z-50 rounded-2xl border border-[#EAECEF] bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[420px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#EAECEF] px-4 py-3">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#111214]" strokeWidth={1.8} aria-hidden="true" />
          <span className="text-xs font-semibold text-[#111214]">Live Alerts</span>
          <span className="rounded-md bg-[#111214] px-1.5 py-0.5 font-mono-data text-[10px] font-semibold text-white">
            {unreadCount} unread
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#EAECEF] bg-white px-2 py-1 text-[10.5px] font-medium text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111214]"
            >
              <CheckCheck className="h-3 w-3" aria-hidden="true" />
              <span>Mark read</span>
            </button>
          )}
          <button
            type="button"
            onClick={onTriggerSync}
            disabled={syncing}
            title="Scan latest blocks now"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#111214] px-2 py-1 text-[10.5px] font-medium text-white hover:bg-[#27272A] disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>{syncing ? "Syncing" : "Scan"}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close alerts"
            className="cursor-pointer rounded-lg p-1 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111214]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Alert List */}
      <div className="max-h-[380px] overflow-y-auto divide-y divide-[#F3F4F6]">
        {alerts.length === 0 ? (
          <div className="space-y-2.5 px-5 py-8 text-center">
            <p className="text-xs font-medium text-[#111214]">No active security alerts yet.</p>
            <p className="text-[11px] leading-relaxed text-[#6B7280]">
              Flagged inflows, post-mix consolidations, and new coordinator discoveries appear here automatically.
            </p>
            <div className="pt-1 font-mono-data text-[10.5px] text-[#9CA3AF]">
              {health?.highest_indexed_block
                ? `Tip indexed at block #${health.highest_indexed_block.toLocaleString()}`
                : "Ready to sync mainnet blocks"}
            </div>
          </div>
        ) : (
          alerts.map((alert) => {
            const Icon = alertIcon(alert.kind);
            const badge = SEVERITY_BADGES[alert.severity];
            const unread = !readIds.has(alert.id);
            return (
              <button
                key={alert.id}
                type="button"
                onClick={() => onSelectAlert(alert)}
                className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F9FAFB] ${
                  unread ? "bg-white" : "bg-[#FAFAFA] opacity-75"
                }`}
              >
                <div
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    alert.severity === "critical"
                      ? "bg-rose-50 text-rose-700"
                      : "bg-[#F3F4F6] text-[#111214]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {unread && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#111214]" />}
                      <span className="truncate text-xs font-semibold text-[#111214]">
                        {alert.title}
                      </span>
                    </div>
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  <p className="mt-0.5 truncate font-mono-data text-[11px] text-[#4B5563]">
                    {alert.detail}
                  </p>

                  {alert.timestamp > 0 && (
                    <p
                      className="mt-1 font-mono-data text-[10px] text-[#9CA3AF]"
                      title={formatFullDateTime(alert.timestamp)}
                    >
                      {formatTimestamp(alert.timestamp)} · {formatRelativeTime(alert.timestamp)}
                    </p>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
