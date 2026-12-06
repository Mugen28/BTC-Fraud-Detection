"use client";

import { useEffect, useMemo, useRef } from "react";
import * as echarts from "echarts";
import { RotateCcw } from "lucide-react";
import type { ChartPoint } from "@/lib/types";

interface MixerChartsProps {
  series: ChartPoint[];
  bucket: "hour" | "day";
  onBucketChange: (b: "hour" | "day") => void;
  selectedRange: { startTs: number | null; endTs: number | null };
  onRangeSelect: (startTs: number | null, endTs: number | null) => void;
}

function padContinuousBuckets(series: ChartPoint[], bucket: "hour" | "day"): ChartPoint[] {
  if (series.length === 0) return [];
  const step = bucket === "hour" ? 3600 : 86400;
  const byTs = new Map<number, ChartPoint>();
  for (const pt of series) {
    byTs.set(pt.bucket_ts, pt);
  }
  const minTs = Math.min(...series.map((s) => s.bucket_ts));
  const maxTs = Math.max(...series.map((s) => s.bucket_ts));

  // Ensure at least 8 continuous buckets so sparse mainnet windows still form a clear curve
  const spanBuckets = Math.round((maxTs - minTs) / step) + 1;
  const startTs = spanBuckets < 8 ? maxTs - 7 * step : minTs;

  const filled: ChartPoint[] = [];
  let runningMixed = 0;
  for (let ts = startTs; ts <= maxTs; ts += step) {
    const existing = byTs.get(ts);
    if (existing) {
      runningMixed = existing.cumulative_mixed_btc;
      filled.push(existing);
    } else {
      filled.push({
        bucket_ts: ts,
        rounds_count: 0,
        volume_in_btc: 0,
        volume_out_btc: 0,
        mixed_coins_count: 0,
        avg_anon_set: 0,
        cumulative_mixed_btc: runningMixed,
      });
    }
  }
  return filled;
}

export function MixerCharts({
  series,
  bucket,
  onBucketChange,
  selectedRange,
  onRangeSelect,
}: MixerChartsProps) {
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const paddedSeries = useMemo(() => padContinuousBuckets(series, bucket), [series, bucket]);

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el || paddedSeries.length === 0) return;

    const chart = echarts.init(el);

    const labels = paddedSeries.map((pt) =>
      new Date(pt.bucket_ts * 1000).toLocaleString("en-US", {
        month: "short",
        day: "2-digit",
        ...(bucket === "hour" ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
      }),
    );

    chart.setOption({
      backgroundColor: "transparent",
      animationDuration: 450,
      tooltip: {
        trigger: "axis",
        backgroundColor: "#FFFFFF",
        borderColor: "#E5E7EB",
        borderWidth: 1,
        padding: [10, 14],
        extraCssText: "box-shadow: 0 10px 25px rgba(17, 18, 20, 0.08); border-radius: 12px;",
        textStyle: { color: "#111214", fontSize: 12, fontFamily: "Inter, sans-serif" },
        axisPointer: {
          type: "line",
          lineStyle: { color: "#D1D5DB", width: 1, type: "dashed" },
        },
        formatter: (params: unknown) => {
          const items = Array.isArray(params) ? params : [];
          if (items.length === 0) return "";
          const idx = (items[0] as { dataIndex?: number }).dataIndex ?? 0;
          const pt = paddedSeries[idx];
          const label = labels[idx] ?? "";
          const inVal = pt ? pt.volume_in_btc.toFixed(4) : "0.0000";
          const outVal = pt ? pt.volume_out_btc.toFixed(4) : "0.0000";
          const rounds = pt ? pt.rounds_count : 0;
          return `
            <div style="min-width:155px">
              <div style="font-size:11px;font-weight:600;color:#111214;margin-bottom:6px">${label}</div>
              <div style="display:flex;justify-content:space-between;gap:12px;font-size:11px;color:#4B5563;margin-bottom:3px">
                <span><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#6D28D9;margin-right:6px"></span>Volume In</span>
                <strong style="color:#111214;font-family:monospace">${inVal} BTC</strong>
              </div>
              <div style="display:flex;justify-content:space-between;gap:12px;font-size:11px;color:#4B5563;margin-bottom:4px">
                <span><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#0284C7;margin-right:6px"></span>Volume Out</span>
                <strong style="color:#111214;font-family:monospace">${outVal} BTC</strong>
              </div>
              <div style="border-top:1px solid #F3F4F6;padding-top:4px;margin-top:4px;font-size:10px;color:#6B7280">
                ${rounds} round${rounds === 1 ? "" : "s"} detected · Click point to filter
              </div>
            </div>
          `;
        },
      },
      grid: { left: 52, right: 18, top: 18, bottom: 32 },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: labels,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: "#9CA3AF",
          fontSize: 11,
          margin: 12,
        },
      },
      yAxis: {
        type: "value",
        min: 0,
        splitNumber: 4,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: {
          lineStyle: { color: "#F1F5F9", type: "dashed" },
        },
        axisLabel: {
          color: "#9CA3AF",
          fontSize: 11,
          formatter: (v: number) => `${v} BTC`,
        },
      },
      series: [
        {
          name: "Volume In",
          type: "line",
          smooth: 0.28,
          smoothMonotone: "x",
          showSymbol: false,
          symbol: "circle",
          symbolSize: 7,
          data: paddedSeries.map((s) => Number(s.volume_in_btc.toFixed(5))),
          lineStyle: { color: "#6D28D9", width: 2.4 },
          itemStyle: { color: "#6D28D9", borderColor: "#FFFFFF", borderWidth: 2 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(109, 40, 217, 0.14)" },
              { offset: 1, color: "rgba(109, 40, 217, 0.0)" },
            ]),
          },
        },
        {
          name: "Volume Out",
          type: "line",
          smooth: 0.28,
          smoothMonotone: "x",
          showSymbol: false,
          symbol: "circle",
          symbolSize: 7,
          data: paddedSeries.map((s) => Number(s.volume_out_btc.toFixed(5))),
          lineStyle: { color: "#0284C7", width: 2.2 },
          itemStyle: { color: "#0284C7", borderColor: "#FFFFFF", borderWidth: 2 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(2, 132, 199, 0.11)" },
              { offset: 1, color: "rgba(2, 132, 199, 0.0)" },
            ]),
          },
        },
      ],
    });

    chart.on("click", (params: { dataIndex?: number }) => {
      const idx = params.dataIndex;
      if (idx === undefined || !paddedSeries[idx]) return;
      const step = bucket === "hour" ? 3600 : 86400;
      const ts = paddedSeries[idx].bucket_ts;
      onRangeSelect(ts, ts + step);
    });

    const ro = new ResizeObserver(() => {
      chart.resize();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.dispose();
    };
  }, [paddedSeries, bucket, onRangeSelect]);

  const hasRange = selectedRange.startTs !== null || selectedRange.endTs !== null;

  return (
    <div className="flex h-full min-w-0 flex-col rounded-2xl border border-[#EAECEF] bg-white p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <h2 className="text-[15px] font-semibold tracking-tight text-[#111214]">
            Mixer Flow Overtime
          </h2>
          <div className="flex items-center gap-3 text-xs text-[#6B7280]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#6D28D9]" />
              Volume In
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#0284C7]" />
              Volume Out
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasRange && (
            <button
              type="button"
              onClick={() => onRangeSelect(null, null)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#EAECEF] bg-[#F7F8FA] px-2.5 py-1 text-[11px] font-medium text-[#111214] transition-colors hover:bg-[#EAECEF]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
          <div className="flex rounded-xl border border-[#EAECEF] bg-[#F7F8FA] p-0.5">
            {(
              [
                { id: "hour", label: "Hourly" },
                { id: "day", label: "Daily" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onBucketChange(opt.id)}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  bucket === opt.id
                    ? "bg-[#111214] text-white"
                    : "text-[#6B7280] hover:text-[#111214]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {paddedSeries.length === 0 ? (
        <div className="flex h-[260px] items-center justify-center rounded-xl border border-dashed border-[#E5E7EB] bg-[#FAFAFA] text-xs text-[#6B7280]">
          No mixing rounds indexed in this window yet — click Sync Live Now to scan mainnet blocks.
        </div>
      ) : (
        <div ref={chartContainerRef} className="h-[260px] w-full" />
      )}
    </div>
  );
}
