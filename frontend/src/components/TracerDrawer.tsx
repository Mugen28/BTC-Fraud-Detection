"use client";

import { useEffect, useState } from "react";
import { GitFork, X } from "lucide-react";
import { api } from "@/lib/api";
import { formatBtc, shortenHash } from "@/lib/format";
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
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Tracer Visualizer"
    >
      <div className="flex h-full w-full max-w-5xl flex-col border-l border-slate-800 bg-[#090D16] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <GitFork className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Tracer &amp; Visualizer Flow Graph
              </h3>
              <p className="font-mono-data text-[11px] text-slate-400">
                Round {shortenHash(roundTxid, 14, 10)}
                {graph?.truncated ? " · Showing top high-signal nodes" : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close visualizer"
            className="cursor-pointer rounded-lg border border-slate-800 bg-[#101624] p-1.5 text-slate-300 transition-colors hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-5">
          {loading && (
            <div className="flex h-64 items-center justify-center text-xs text-slate-400">
              Building CoinJoin flow graph...
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-300">
              {error}
            </div>
          )}
          {!loading && !error && graph && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Pinned / Mixer Node
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Close Δ AMOUNT Lead
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Flagged Source
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-violet-400" /> Unique Amount Output
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#101624] p-3">
                <svg
                  viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                  className="min-w-[820px] w-full"
                  role="img"
                  aria-label="CoinJoin transaction flow graph"
                >
                  {/* Column headings */}
                  <text x={colX.input} y={24} textAnchor="middle" fill="#94a3b8" fontSize="11">
                    DEPOSITS / ENTITIES
                  </text>
                  <text x={colX.round} y={24} textAnchor="middle" fill="#f59e0b" fontSize="11">
                    COINJOIN MIXER
                  </text>
                  <text x={colX.output} y={24} textAnchor="middle" fill="#94a3b8" fontSize="11">
                    MIXED OUTPUTS
                  </text>
                  <text x={colX.exit} y={24} textAnchor="middle" fill="#38bdf8" fontSize="11">
                    EXIT DESTINATIONS
                  </text>

                  {/* Edges */}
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
                        stroke={edge.highlight ? "#10b981" : "#334155"}
                        strokeWidth={edge.highlight ? 2.4 : 1.1}
                        strokeOpacity={edge.highlight ? 0.95 : 0.55}
                      />
                    );
                  })}

                  {/* Nodes */}
                  {Array.from(pos.values()).map(({ x, y, node }) => {
                    let fill = "#1e293b";
                    let stroke = "#475569";
                    if (node.kind === "round") {
                      fill = "#451a03";
                      stroke = "#f59e0b";
                    } else if (node.is_pinned || node.is_flagged) {
                      fill = "#4c0519";
                      stroke = node.is_pinned ? "#f59e0b" : "#ef4444";
                    } else if (node.is_close_amount) {
                      fill = "#064e3b";
                      stroke = "#10b981";
                    } else if (node.is_unique_amount) {
                      fill = "#2e1065";
                      stroke = "#8b5cf6";
                    } else if (node.kind === "exit") {
                      fill = "#0c4a6e";
                      stroke = "#38bdf8";
                    }

                    const w = node.kind === "round" ? 155 : 150;
                    const h = node.kind === "round" ? 56 : 30;
                    return (
                      <g key={node.id} transform={`translate(${x - w / 2}, ${y - h / 2})`}>
                        <rect
                          width={w}
                          height={h}
                          rx={6}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={1.4}
                        />
                        <text
                          x={w / 2}
                          y={node.kind === "round" ? 23 : 13}
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize="10"
                          fontWeight="600"
                        >
                          {node.label.slice(0, 22)}
                        </text>
                        <text
                          x={w / 2}
                          y={node.kind === "round" ? 41 : 24}
                          textAnchor="middle"
                          fill="#cbd5e1"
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
