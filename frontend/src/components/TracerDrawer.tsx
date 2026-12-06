"use client";

import { useEffect, useState } from "react";
import { GitFork, X } from "lucide-react";
import { CopyableText } from "@/components/CopyableText";
import { api } from "@/lib/api";
import { formatBtc, formatFullDateTime, formatTimestamp } from "@/lib/format";
import type { TracerGraph, TracerNode } from "@/lib/types";

interface TracerDrawerProps {
  roundTxid: string | null;
  pinVin?: number | null;
  onClose: () => void;
}

export function TracerDrawer({ roundTxid, pinVin, onClose }: TracerDrawerProps) {
  const [graph, setGraph] = useState<TracerGraph | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!roundTxid) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getTracer(roundTxid, pinVin)
      .then((res) => {
        if (!cancelled) setGraph(res);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load tracer graph");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [roundTxid, pinVin]);

  if (!roundTxid) return null;

  const inputs = graph?.nodes.filter((n) => n.kind === "input") || [];
  const roundNode = graph?.nodes.find((n) => n.kind === "round");
  const outputs = graph?.nodes.filter((n) => n.kind === "output") || [];
  const exits = graph?.nodes.filter((n) => n.kind === "exit") || [];

  const svgHeight = Math.max(460, Math.max(inputs.length, outputs.length, exits.length) * 42 + 80);
  const svgWidth = 980;
  const colX = { input: 110, round: 410, output: 690, exit: 890 };

  const layoutColumn = (items: TracerNode[], x: number) => {
    const map = new Map<string, { x: number; y: number; node: TracerNode }>();
    const step = svgHeight / (items.length + 1);
    items.forEach((node, idx) => {
      map.set(node.id, { x, y: (idx + 1) * step, node });
    });
    return map;
  };

  const pos = new Map<string, { x: number; y: number; node: TracerNode }>();
  for (const [k, v] of layoutColumn(inputs, colX.input)) pos.set(k, v);
  if (roundNode) pos.set(roundNode.id, { x: colX.round, y: svgHeight / 2, node: roundNode });
  for (const [k, v] of layoutColumn(outputs, colX.output)) pos.set(k, v);
  for (const [k, v] of layoutColumn(exits, colX.exit)) pos.set(k, v);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Tracer Visualizer"
    >
      <div className="flex h-full w-full max-w-5xl flex-col border-l border-[#EAECEF] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EAECEF] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111214] text-white">
              <GitFork className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#111214]">
                Tracer &amp; Visualizer Flow Graph
              </h3>
              <p className="inline-flex flex-wrap items-center gap-1 font-mono-data text-[11px] text-[#6B7280]">
                <CopyableText
                  value={roundTxid}
                  prefix="Round "
                  head={14}
                  tail={10}
                  className="text-[11px] text-[#6B7280]"
                />
                {graph?.round ? (
                  <>
                    {" "}
                    · Block #{graph.round.block_height.toLocaleString()} ·{" "}
                    <span title={formatFullDateTime(graph.round.timestamp)}>
                      {formatTimestamp(graph.round.timestamp)}
                    </span>
                    {graph.round.indexed_at ? ` · Indexed ${formatTimestamp(graph.round.indexed_at)}` : ""}
                  </>
                ) : null}
                {graph?.truncated ? " · Showing top high-signal nodes" : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close visualizer"
            className="cursor-pointer rounded-xl border border-[#EAECEF] bg-white p-1.5 text-[#111214] transition-colors hover:bg-[#F3F4F6]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-auto bg-[#F7F8FA] p-6">
          {loading && (
            <div className="flex h-64 items-center justify-center text-xs text-[#6B7280]">
              Building CoinJoin flow graph...
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
              {error}
            </div>
          )}
          {!loading && !error && graph && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#4B5563]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#111214]" /> Pinned / Mixer Node
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" /> Close Δ AMOUNT Lead
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> Flagged Source
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#6D28D9]" /> Unique Amount Output
                </span>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[#EAECEF] bg-white p-4">
                <svg
                  viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                  className="min-w-[820px] w-full"
                  role="img"
                  aria-label="CoinJoin transaction flow graph"
                >
                  <text x={colX.input} y={24} textAnchor="middle" fill="#6B7280" fontSize="11" fontWeight="600">
                    DEPOSITS / ENTITIES
                  </text>
                  <text x={colX.round} y={24} textAnchor="middle" fill="#111214" fontSize="11" fontWeight="700">
                    COINJOIN MIXER
                  </text>
                  <text x={colX.output} y={24} textAnchor="middle" fill="#6B7280" fontSize="11" fontWeight="600">
                    MIXED OUTPUTS
                  </text>
                  <text x={colX.exit} y={24} textAnchor="middle" fill="#111214" fontSize="11" fontWeight="600">
                    EXIT DESTINATIONS
                  </text>

                  {graph.edges.map((edge) => {
                    const s = pos.get(edge.source);
                    const t = pos.get(edge.target);
                    if (!s || !t) return null;
                    const midX = (s.x + t.x) / 2;
                    return (
                      <path
                        key={edge.id}
                        d={`M ${s.x} ${s.y} C ${midX} ${s.y}, ${midX} ${t.y}, ${t.x} ${t.y}`}
                        fill="none"
                        stroke={edge.highlight ? "#059669" : "#D1D5DB"}
                        strokeWidth={edge.highlight ? 2.4 : 1.2}
                        strokeOpacity={edge.highlight ? 0.95 : 0.75}
                      />
                    );
                  })}

                  {Array.from(pos.values()).map(({ x, y, node }) => {
                    let fill = "#FFFFFF";
                    let stroke = "#D1D5DB";
                    let textMain = "#111214";
                    let textSub = "#6B7280";

                    if (node.kind === "round" || node.is_pinned) {
                      fill = "#111214";
                      stroke = "#111214";
                      textMain = "#FFFFFF";
                      textSub = "#D1D5DB";
                    } else if (node.is_flagged) {
                      fill = "#FEF2F2";
                      stroke = "#DC2626";
                    } else if (node.is_close_amount) {
                      fill = "#ECFDF5";
                      stroke = "#059669";
                    } else if (node.is_unique_amount) {
                      fill = "#F5F3FF";
                      stroke = "#6D28D9";
                    } else if (node.kind === "exit") {
                      fill = "#F9FAFB";
                      stroke = "#111214";
                    }

                    const w = node.kind === "round" ? 158 : 152;
                    const h = node.kind === "round" ? 56 : 32;
                    return (
                      <g key={node.id} transform={`translate(${x - w / 2}, ${y - h / 2})`}>
                        <rect
                          width={w}
                          height={h}
                          rx={8}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={1.4}
                        />
                        <text
                          x={w / 2}
                          y={node.kind === "round" ? 23 : 14}
                          textAnchor="middle"
                          fill={textMain}
                          fontSize="10"
                          fontWeight="600"
                        >
                          {node.label.slice(0, 22)}
                        </text>
                        <text
                          x={w / 2}
                          y={node.kind === "round" ? 41 : 25}
                          textAnchor="middle"
                          fill={textSub}
                          fontSize="9"
                        >
                          {formatBtc(node.value_btc, 4)}
                          {node.anon_set ? ` · ${node.anon_set}x` : ""}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
