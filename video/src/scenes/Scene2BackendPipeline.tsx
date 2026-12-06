import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Cpu, Database, Globe, Server, Workflow } from "lucide-react";
import { FONT_MONO, FONT_SANS } from "../fonts";

export const Scene2BackendPipeline: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerIn = spring({ frame, fps, config: { damping: 16, stiffness: 100 } });
  const packetProgress = (frame % 75) / 75;
  const blockCount = 870240 + Math.floor(interpolate(frame, [0, 260], [0, 12], { extrapolateRight: "clamp" }));

  const stages = [
    {
      delay: 10,
      badge: "DATA SOURCES",
      title: "BlockchainProvider",
      icon: Globe,
      dark: false,
      items: [
        "Mempool.space / Esplora REST",
        "Bitcoin Core JSON-RPC",
        "Outspend & BTC/USD Spot",
      ],
    },
    {
      delay: 26,
      badge: "WORKER ENGINE",
      title: "SyncService",
      icon: Workflow,
      dark: true,
      items: [
        "Live Block Tip Polling",
        "CoinJoin + Discovery Scan",
        "UTXO Spent Reconciliation",
      ],
    },
    {
      delay: 42,
      badge: "PERSISTENCE",
      title: "MixerRepository",
      icon: Database,
      dark: false,
      items: [
        "SQLite WAL (Local Ready)",
        "ClickHouse-Aligned Tables",
        "Audit Timestamps & Views",
      ],
    },
    {
      delay: 58,
      badge: "REST API",
      title: "FastAPI Service",
      icon: Server,
      dark: false,
      items: [
        "/api/mixers/{mixer}/overview",
        "/withdrawals?pin_txid=... (Δ)",
        "/api/tracer/{txid} & /discovery",
      ],
    },
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#F7F8FA",
        padding: "56px 76px 125px",
        fontFamily: FONT_SANS,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          opacity: headerIn,
          transform: `translateY(${interpolate(headerIn, [0, 1], [-16, 0])}px)`,
        }}
      >
        <div>
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 14,
              fontWeight: 600,
              color: "#6B7280",
              letterSpacing: "0.08em",
            }}
          >
            BACKEND ARCHITECTURE · FASTAPI + ASYNCIO
          </div>
          <h2 style={{ fontSize: 42, fontWeight: 700, color: "#111214", margin: "6px 0 0" }}>
            Pluggable Ingestion &amp; Processing Pipeline
          </h2>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            backgroundColor: "#111214",
            color: "#FFFFFF",
            padding: "12px 20px",
            borderRadius: 14,
            fontFamily: FONT_MONO,
            fontSize: 16,
          }}
        >
          <Cpu size={18} color="#10B981" />
          <span>Tip Block #{blockCount.toLocaleString()}</span>
        </div>
      </div>

      {/* Pipeline Cards + Animated Flow Connectors */}
      <div
        style={{
          position: "relative",
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 28,
          alignItems: "stretch",
          marginTop: 18,
        }}
      >
        {stages.map((st, idx) => {
          const s = spring({ frame: frame - st.delay, fps, config: { damping: 15, stiffness: 95 } });
          const Icon = st.icon;
          return (
            <div
              key={st.title}
              style={{
                position: "relative",
                backgroundColor: st.dark ? "#111214" : "#FFFFFF",
                color: st.dark ? "#FFFFFF" : "#111214",
                border: st.dark ? "1px solid #111214" : "1px solid #EAECEF",
                borderRadius: 22,
                padding: 28,
                opacity: s,
                transform: `translateY(${interpolate(s, [0, 1], [32, 0])}px)`,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                minHeight: 390,
                boxShadow: st.dark
                  ? "0 20px 44px rgba(17,18,20,0.18)"
                  : "0 8px 24px rgba(17,18,20,0.04)",
              }}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 22,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 12,
                      fontWeight: 600,
                      letterSpacing: "0.06em",
                      color: st.dark ? "#A1A1AA" : "#6B7280",
                    }}
                  >
                    0{idx + 1} · {st.badge}
                  </span>
                  <div
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 13,
                      backgroundColor: st.dark ? "#FFFFFF" : "#F3F4F6",
                      color: "#111214",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon size={22} />
                  </div>
                </div>

                <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em" }}>
                  {st.title}
                </div>

                <div style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 14 }}>
                  {st.items.map((item) => (
                    <div
                      key={item}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        fontSize: 16,
                        color: st.dark ? "#E4E4E7" : "#374151",
                        backgroundColor: st.dark ? "rgba(255,255,255,0.07)" : "#F7F8FA",
                        padding: "11px 14px",
                        borderRadius: 12,
                        fontFamily: FONT_MONO,
                      }}
                    >
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: "50%",
                          backgroundColor: st.dark ? "#10B981" : "#111214",
                          flexShrink: 0,
                        }}
                      />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {idx < 3 && (
                <div
                  style={{
                    position: "absolute",
                    right: -28,
                    top: "50%",
                    width: 28,
                    height: 4,
                    backgroundColor: "#D1D5DB",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      left: `${packetProgress * 100 - 30}%`,
                      width: 14,
                      height: 4,
                      backgroundColor: "#111214",
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Data Flow Summary Strip */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          backgroundColor: "#FFFFFF",
          border: "1px solid #EAECEF",
          borderRadius: 16,
          padding: "16px 26px",
          fontFamily: FONT_MONO,
          fontSize: 15,
          color: "#4B5563",
        }}
      >
        <span>NormalizedBlock → NormalizedTx(vin, vout, fee_sats, vsize)</span>
        <span>Zero detector changes when switching Mempool API ↔ Bitcoin Core Full Node</span>
      </div>
    </AbsoluteFill>
  );
};
