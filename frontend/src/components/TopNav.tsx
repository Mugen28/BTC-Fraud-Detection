"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Menu, Search, Tags } from "lucide-react";
import { AlertsPopover } from "@/components/AlertsPopover";
import type { AlertItem, HealthStatus, MixerSlug } from "@/lib/types";

interface TopNavProps {
  activeMixer: MixerSlug;
  onSelectMixer: (mixer: MixerSlug) => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  health: HealthStatus | null;
  alerts: AlertItem[];
  isSyncingNow: boolean;
  onSelectAlert: (alert: AlertItem) => void;
  onOpenLabelsModal: () => void;
  onOpenMobileSidebar: () => void;
  onTriggerSync: () => void;
}

export function TopNav({
  activeMixer,
  onSelectMixer,
  searchQuery,
  onSearchChange,
  health,
  alerts,
  isSyncingNow,
  onSelectAlert,
  onOpenLabelsModal,
  onOpenMobileSidebar,
  onTriggerSync,
}: TopNavProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const alertsWrapRef = useRef<HTMLDivElement | null>(null);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [readAlertIds, setReadAlertIds] = useState<Set<string>>(() => new Set());

  const unreadAlerts = alerts.filter((a) => !readAlertIds.has(a.id));
  const hasCritical = unreadAlerts.some(
    (a) => a.severity === "critical" || a.severity === "high",
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === "Escape") {
        setAlertsOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (alertsWrapRef.current && !alertsWrapRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleMarkAllRead = () => {
    setReadAlertIds(new Set(alerts.map((a) => a.id)));
  };

  const handleAlertClick = (alert: AlertItem) => {
    setReadAlertIds((prev) => new Set([...prev, alert.id]));
    setAlertsOpen(false);
    onSelectAlert(alert);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#EAECEF] bg-white/95 backdrop-blur-xs">
      <div className="flex items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation menu"
            className="shrink-0 cursor-pointer rounded-xl border border-[#EAECEF] bg-white p-2 text-[#111214] hover:bg-[#F3F4F6] lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Search box matching screenshot's Search... ⌘K input */}
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search address, txid..."
              aria-label="Search address, txid, or entity"
              className="w-full min-w-0 rounded-xl border border-[#EAECEF] bg-[#F7F8FA] py-2 pl-9 pr-3 text-xs text-[#111214] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111214] focus:bg-white focus:outline-none sm:pr-12"
            />
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-[#E5E7EB] bg-white px-1.5 py-0.5 font-mono-data text-[10px] font-medium text-[#6B7280] sm:inline-block">
              ⌘K
            </kbd>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {/* Clean monochrome mixer toggle */}
          <div
            role="group"
            aria-label="Active mixer protocol"
            className="hidden items-center rounded-xl border border-[#EAECEF] bg-[#F7F8FA] p-0.5 sm:flex"
          >
            <button
              type="button"
              onClick={() => onSelectMixer("wabisabi")}
              className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                activeMixer === "wabisabi"
                  ? "bg-[#111214] text-white"
                  : "text-[#6B7280] hover:text-[#111214]"
              }`}
            >
              Wasabi
            </button>
            <button
              type="button"
              onClick={() => onSelectMixer("whirlpool")}
              className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                activeMixer === "whirlpool"
                  ? "bg-[#111214] text-white"
                  : "text-[#6B7280] hover:text-[#111214]"
              }`}
            >
              Whirlpool
            </button>
          </div>

          <div ref={alertsWrapRef} className="relative">
            <button
              type="button"
              onClick={() => setAlertsOpen((prev) => !prev)}
              title="View live security and mixer alerts"
              aria-label="Open live alerts"
              aria-expanded={alertsOpen}
              aria-haspopup="dialog"
              className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                alertsOpen
                  ? "border-[#111214] bg-[#111214] text-white"
                  : "border-[#EAECEF] bg-white text-[#111214] hover:bg-[#F3F4F6]"
              }`}
            >
              <Bell className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              {unreadAlerts.length > 0 && (
                <span
                  className={`absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono-data text-[9px] font-bold text-white ${
                    hasCritical ? "bg-rose-600" : "bg-[#111214]"
                  }`}
                >
                  {unreadAlerts.length > 9 ? "9+" : unreadAlerts.length}
                </span>
              )}
            </button>

            <AlertsPopover
              open={alertsOpen}
              alerts={alerts}
              readIds={readAlertIds}
              health={health}
              isSyncingNow={isSyncingNow}
              onClose={() => setAlertsOpen(false)}
              onMarkAllRead={handleMarkAllRead}
              onSelectAlert={handleAlertClick}
              onTriggerSync={onTriggerSync}
            />
          </div>

          <button
            type="button"
            onClick={onOpenLabelsModal}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#EAECEF] bg-white px-3 py-1.5 text-xs font-medium text-[#111214] transition-colors hover:bg-[#F3F4F6]"
          >
            <Tags className="h-3.5 w-3.5 text-[#111214]" strokeWidth={1.8} aria-hidden="true" />
            <span className="hidden sm:inline">Attribution</span>
            <span className="rounded-md bg-[#F3F4F6] px-1.5 py-0.5 font-mono-data text-[10px] font-semibold text-[#111214]">
              {health?.label_count?.toLocaleString() ?? "0"}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
