"use client";

import { useEffect, useRef } from "react";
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

export function MixerCharts({
  series,
  bucket,
  onBucketChange,
  selectedRange,
  onRangeSelect,
}: MixerChartsProps) {
  const volumeChartRef = useRef<HTMLDivElement | null>(null);
  const roundsChartRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!volumeChartRef.current) return;
    const chart = echarts.init(volumeChartRef.current);

    const labels = series.map((pt) =>
      new Date(pt.bucket_ts * 1000).toLocaleString("en-US", {
        month: "short",
        day: "2-digit",
        hour: bucket === "hour" ? "2-digit" : undefined,
        minute: bucket === "hour" ? "2-digit" : undefined,
        hour12: false,
      }),
    );

    chart.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0f172a",
        borderColor: "#334155",
        textStyle: { color: "#f8fafc", fontSize: 11 },
      },
      legend: {
        data: ["Volume In (BTC)", "Volume Out (BTC)", "Cumulative Mixed (BTC)"],
        textStyle: { color: "#94a3b8", fontSize: 11 },
        top: 0,
      },
      toolbox: {
        show: true,
        right: 12,
        feature: {
          brush: { type: ["lineX", "clear"] },
        },
        iconStyle: { borderColor: "#94a3b8" },
      },
      brush: {
        xAxisIndex: 0,
        brushStyle: {
          borderWidth: 1,
          color: "rgba(245, 158, 11, 0.18)",
          borderColor: "rgba(245, 158, 11, 0.8)",
        },
      },
      grid: { left: 48, right: 54, top: 34, bottom: 26 },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#334155" } },
        axisLabel: { color: "#94a3b8", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          name: "Flow BTC",
          nameTextStyle: { color: "#64748b", fontSize: 10 },
          splitLine: { lineStyle: { color: "#1e293b" } },
          axisLabel: { color: "#94a3b8", fontSize: 10 },
        },
        {
          type: "value",
          name: "Cumulative",
          nameTextStyle: { color: "#64748b", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: "#94a3b8", fontSize: 10 },
        },
      ],
      series: [
        {
          name: "Volume In (BTC)",
          type: "bar",
          data: series.map((s) => s.volume_in_btc),
          itemStyle: { color: "#38bdf8", borderRadius: [2, 2, 0, 0] },
        },
        {
          name: "Volume Out (BTC)",
          type: "bar",
          data: series.map((s) => s.volume_out_btc),
          itemStyle: { color: "#10b981", borderRadius: [2, 2, 0, 0] },
        },
        {
          name: "Cumulative Mixed (BTC)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          showSymbol: false,
          data: series.map((s) => s.cumulative_mixed_btc),
          lineStyle: { color: "#f59e0b", width: 2 },
          areaStyle: { color: "rgba(245, 158, 11, 0.12)" },
        },
      ],
    });

    // Enable drag-to-select brush filtering across the time range
    chart.dispatchAction({
      type: "takeGlobalCursor",
      key: "brush",
      brushOption: { brushType: "lineX", brushMode: "single" },
    });

    chart.on("brushEnd", (params: unknown) => {
      const p = params as { areas?: Array<{ coordRange?: [number, number] }> };
      const range = p?.areas?.[0]?.coordRange;
      if (!range || series.length === 0) return;
      const startIdx = Math.max(0, Math.floor(range[0]));
      const endIdx = Math.min(series.length - 1, Math.ceil(range[1]));
      const step = bucket === "hour" ? 3600 : 86400;
      const startTs = series[startIdx]?.bucket_ts ?? null;
      const endTs = series[endIdx] ? series[endIdx].bucket_ts + step : null;
      if (startTs !== null && endTs !== null) {
        onRangeSelect(startTs, endTs);
      }
    });

    const handleResize = () => chart.resize();
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      chart.dispose();
    };
  }, [series, bucket, onRangeSelect]);

  useEffect(() => {
    if (!roundsChartRef.current) return;
    const chart = echarts.init(roundsChartRef.current);

    const labels = series.map((pt) =>
      new Date(pt.bucket_ts * 1000).toLocaleString("en-US", {
        month: "short",
        day: "2-digit",
        hour: bucket === "hour" ? "2-digit" : undefined,
        hour12: false,
      }),
    );

    chart.setOption({
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0f172a",
        borderColor: "#334155",
        textStyle: { color: "#f8fafc", fontSize: 11 },
      },
      legend: {
        data: ["Rounds", "Avg Anon Set"],
        textStyle: { color: "#94a3b8", fontSize: 11 },
        top: 0,
      },
      grid: { left: 40, right: 42, top: 34, bottom: 26 },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#334155" } },
        axisLabel: { color: "#94a3b8", fontSize: 10 },
      },
      yAxis: [
        {
          type: "value",
          splitLine: { lineStyle: { color: "#1e293b" } },
          axisLabel: { color: "#94a3b8", fontSize: 10 },
        },
        {
          type: "value",
          splitLine: { show: false },
          axisLabel: { color: "#94a3b8", fontSize: 10 },
        },
      ],
      series: [
        {
          name: "Rounds",
          type: "bar",
          data: series.map((s) => s.rounds_count),
          itemStyle: { color: "#8b5cf6", borderRadius: [3, 3, 0, 0] },
        },
        {
          name: "Avg Anon Set",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          data: series.map((s) => s.avg_anon_set),
          lineStyle: { color: "#f59e0b", width: 2 },
          itemStyle: { color: "#f59e0b" },
        },
      ],
    });

    const handleResize = () => chart.resize();
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      chart.dispose();
    };
  }, [series, bucket]);

  const hasRange = selectedRange.startTs !== null || selectedRange.endTs !== null;

  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#101624] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Mixer Volume, Cumulative Liquidity &amp; Rounds Timeline
          </h2>
          <p className="text-[11px] text-slate-400">
            Drag horizontally on the left chart to filter deposits, withdrawals, and rounds to a time window.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasRange && (
            <button
              type="button"
              onClick={() => onRangeSelect(null, null)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 transition-colors hover:bg-amber-500/20"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset Time Filter</span>
            </button>
          )}
          <div className="flex rounded-lg border border-slate-800 bg-[#090D16] p-0.5">
            {(["hour", "day"] as const).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => onBucketChange(b)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                  bucket === b ? "bg-slate-800 text-slate-100" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {b}ly
              </button>
            ))}
          </div>
        </div>
      </div>

      {series.length === 0 ? (
        <div className="flex h-52 items-center justify-center rounded-lg border border-dashed border-slate-800 text-xs text-slate-500">
          No mixing rounds indexed in this window yet — waiting for live blocks or click Sync Live.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div ref={volumeChartRef} className="h-56 w-full lg:col-span-2" />
          <div ref={roundsChartRef} className="h-56 w-full" />
        </div>
      )}
    </section>
  );
}
