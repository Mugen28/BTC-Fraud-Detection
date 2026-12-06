import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { ArrowRight, CalendarClock, Database, GitMerge, ShieldAlert } from "lucide-react";
import { FONT_MONO, FONT_SANS } from "../fonts";

export const Scene7TracerTimestamps: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerSpring = spring({ frame, fps, config: { damping: 20, stiffness: 120 } });
  const flowProgress = interpolate(frame, [15, 115], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const columns = [
    {
      step: "01",
      title: "Origin Entity",
      value: "Lazarus Group",
      sub: "OFAC + GraphSense",
      noir: true,
    },
    {
      step: "02",
      title: "Input UTXO",
      value: "5.0250 BTC",
      sub: "134r8iHv...ZAYak",
      noir: false,
    },
    {
      step: "03",
      title: "CoinJoin Round",
      value: "WabiSabi #a4a4",
      sub: "22 Inputs · AnonSet 8x",
      noir: true,
    },
    {
      step: "04",
      title: "Exit Destination",
      value: "Binance Hot Wallet",
      sub: "Unique · Δ 0.0238 BTC",
      noir: false,
    },
  ];

  const auditFields = [
    {
      field: "created_at",
      table: "address_labels & entity_clusters",
      desc: "Exact UTC timestamp when a wallet label or CIOH cluster entry was first registered.",
      sample: "2026-12-06T09:12:44Z",
    },
    {
      field: "indexed_at",
      table: "coinjoin_rounds & coinjoin_inputs",
      desc: "Wall-clock timestamp when SyncService parsed & persisted the block and transaction.",
      sample: "2026-12-06T09:14:02Z",
    },
    {
      field: "spent_at",
      table: "coinjoin_outputs",
      desc: "Block timestamp of the post-mix spend transaction used to compute accurate Δ TIME.",
      sample: "2026-12-06T09:28:19Z",
    },
    {
      field: "last_seen_ts",
      table: "address_labels",
      desc: "Most recent block activity observed across monitored CoinJoin & flagged clusters.",
      sample: "2026-12-06T11:40:05Z",
    },
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#F7F8FA",
        padding: "52px 76px 125px",
        fontFamily: FONT_SANS,
        display: "flex",
        flexDirection: "column",
        gap: 26,
      }}
    >
      {/* Header */}
      <div style={{ opacity: headerSpring }}>
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 14,
            fontWeight: 600,
            color: "#6B7280",
            letterSpacing: "0.08em",
          }}
        >
          TRACER VISUALIZER &amp; AUDIT TIMELINE
        </div>
        <h2 style={{ fontSize: 42, fontWeight: 700, color: "#111214", margin: "6px 0 0" }}>
          End-to-End Flow Graph &amp; Immutable Audit Timestamps
        </h2>
      </div>

      {/* 4-Column Tracer Visualizer */}
      <div
        style={{
          backgroundColor: "#FFFFFF",
          border: "1px solid #E5E7EB",
          borderRadius: 16,
          padding: "26px 30px",
          display: "flex",
          flexDirection: "column",
          gap: 18,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <GitMerge size={18} color="#111214" />
            <span style={{ fontSize: 17, fontWeight: 700, color: "#111214" }}>
              Tracer Visualizer — Multi-Hop Attribution Path
            </span>
          </div>
          <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: "#6B7280" }}>
            GET /api/mixer/trace/{"{txid}"}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          {columns.map((col, idx) => {
            const cardSpring = spring({
              frame: Math.max(0, frame - idx * 16),
              fps,
              config: { damping: 18, stiffness: 120 },
            });
            const arrowOpacity = interpolate(flowProgress, [idx * 0.25, idx * 0.25 + 0.2], [0.2, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <React.Fragment key={col.step}>
                <div
                  style={{
                    flex: 1,
                    backgroundColor: col.noir ? "#111214" : "#F9FAFB",
                    color: col.noir ? "#FFFFFF" : "#111214",
                    border: col.noir ? "1px solid #111214" : "1px solid #E5E7EB",
                    borderRadius: 14,
                    padding: "18px 20px",
                    opacity: cardSpring,
                    transform: `translateY(${interpolate(cardSpring, [0, 1], [14, 0])}px)`,
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 11,
                        color: col.noir ? "#9CA3AF" : "#6B7280",
                        fontWeight: 600,
                      }}
                    >
                      {col.step} · {col.title.toUpperCase()}
                    </span>
                    {idx === 0 && <ShieldAlert size={15} color="#F87171" />}
                  </div>
                  <div style={{ fontSize: 19, fontWeight: 700 }}>{col.value}</div>
                  <div
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 12,
                      color: col.noir ? "#D1D5DB" : "#4B5563",
                    }}
                  >
                    {col.sub}
                  </div>
                </div>
                {idx < columns.length - 1 && (
                  <div style={{ opacity: arrowOpacity, display: "flex", alignItems: "center" }}>
                    <ArrowRight size={24} color="#111214" strokeWidth={2.2} />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Audit Timestamps Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 18, flex: 1 }}>
        {auditFields.map((item, idx) => {
          const s = spring({
            frame: Math.max(0, frame - (75 + idx * 14)),
            fps,
            config: { damping: 18, stiffness: 120 },
          });
          return (
            <div
              key={item.field}
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E5E7EB",
                borderRadius: 14,
                padding: "18px 22px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                opacity: s,
                transform: `translateY(${interpolate(s, [0, 1], [14, 0])}px)`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <CalendarClock size={18} color="#111214" />
                  <span style={{ fontFamily: FONT_MONO, fontSize: 17, fontWeight: 700, color: "#111214" }}>
                    {item.field}
                  </span>
                </div>
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 11,
                    backgroundColor: "#F3F4F6",
                    color: "#4B5563",
                    padding: "3px 8px",
                    borderRadius: 6,
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <Database size={11} />
                  {item.table}
                </span>
              </div>
              <div style={{ fontSize: 14, color: "#4B5563", lineHeight: 1.45, marginTop: 8 }}>
                {item.desc}
              </div>
              <div
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 12,
                  color: "#111214",
                  backgroundColor: "#F9FAFB",
                  border: "1px solid #E5E7EB",
                  borderRadius: 6,
                  padding: "6px 10px",
                  marginTop: 10,
                }}
              >
                Sample: {item.sample}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
