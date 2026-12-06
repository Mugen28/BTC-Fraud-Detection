import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CheckCircle2, Layers, ShieldCheck, Shuffle } from "lucide-react";
import { FONT_MONO, FONT_SANS } from "../fonts";

export const Scene3Detectors: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const leftIn = spring({ frame: frame - 8, fps, config: { damping: 16, stiffness: 95 } });
  const rightIn = spring({ frame: frame - 24, fps, config: { damping: 16, stiffness: 95 } });

  const wabiRules = [
    "Min 15 Inputs / Min 20 Outputs (post-zkSNACKs)",
    "Official DenominationBuilder: 2^i, 3^i, 2·3^i, 10^i, 2·10^i, 5·10^i",
    "≥ 65% Standard Denominations & ≥ 3 Repeated Clusters",
    "crocs-muni Guard: Output Address Reuse < 15%",
    "Fee Collector Boost: bc1qs604... & bc1qa24t...",
  ];

  const whirlpoolPools = ["0.5 BTC", "0.05 BTC", "0.01 BTC", "0.001 BTC"];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#F7F8FA",
        padding: "56px 76px 125px",
        fontFamily: FONT_SANS,
        display: "flex",
        flexDirection: "column",
        gap: 28,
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
          PHASE-1 COINJOIN DETECTION ENGINE
        </div>
        <h2 style={{ fontSize: 42, fontWeight: 700, color: "#111214", margin: "6px 0 0" }}>
          Wasabi (WabiSabi) &amp; Samourai Whirlpool Detectors
        </h2>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32, flex: 1 }}>
        {/* Left: Wasabi WabiSabi */}
        <div
          style={{
            backgroundColor: "#111214",
            color: "#FFFFFF",
            borderRadius: 24,
            padding: 34,
            opacity: leftIn,
            transform: `translateX(${interpolate(leftIn, [0, 1], [-40, 0])}px)`,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 13,
                  backgroundColor: "rgba(255,255,255,0.12)",
                  padding: "6px 12px",
                  borderRadius: 8,
                }}
              >
                wabisabi.py
              </span>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: "#FFFFFF",
                  color: "#111214",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Shuffle size={22} />
              </div>
            </div>

            <h3 style={{ fontSize: 32, fontWeight: 700, margin: "18px 0 8px" }}>
              Wasabi CoinJoin (WabiSabi)
            </h3>
            <p style={{ fontSize: 16, color: "#A1A1AA", margin: 0 }}>
              Multi-denomination rounds with false-positive exchange batch rejection
            </p>

            <div style={{ marginTop: 26, display: "flex", flexDirection: "column", gap: 14 }}>
              {wabiRules.map((rule, i) => {
                const rowIn = spring({
                  frame: frame - (20 + i * 12),
                  fps,
                  config: { damping: 16, stiffness: 100 },
                });
                return (
                  <div
                    key={rule}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      opacity: rowIn,
                      transform: `translateY(${interpolate(rowIn, [0, 1], [12, 0])}px)`,
                      backgroundColor: "rgba(255,255,255,0.06)",
                      padding: "12px 16px",
                      borderRadius: 12,
                      fontSize: 15,
                      fontFamily: FONT_MONO,
                    }}
                  >
                    <CheckCircle2 size={18} color="#10B981" style={{ flexShrink: 0 }} />
                    <span>{rule}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              borderTop: "1px solid rgba(255,255,255,0.12)",
              paddingTop: 18,
              fontFamily: FONT_MONO,
              fontSize: 14,
              color: "#D4D4D8",
            }}
          >
            <span>Computes per-output anon_set</span>
            <span style={{ color: "#A78BFA" }}>Flags ~2% Unique Outputs</span>
          </div>
        </div>

        {/* Right: Samourai Whirlpool */}
        <div
          style={{
            backgroundColor: "#FFFFFF",
            color: "#111214",
            border: "1px solid #EAECEF",
            borderRadius: 24,
            padding: 34,
            opacity: rightIn,
            transform: `translateX(${interpolate(rightIn, [0, 1], [40, 0])}px)`,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 13,
                  backgroundColor: "#F3F4F6",
                  color: "#111214",
                  padding: "6px 12px",
                  borderRadius: 8,
                }}
              >
                whirlpool.py
              </span>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: "#111214",
                  color: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Layers size={22} />
              </div>
            </div>

            <h3 style={{ fontSize: 32, fontWeight: 700, margin: "18px 0 8px" }}>
              Samourai Whirlpool
            </h3>
            <p style={{ fontSize: 16, color: "#6B7280", margin: 0 }}>
              Strict 5-in / 5-out deterministic pools with Premix vs Remix classification
            </p>

            {/* Pool Size Pills */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginTop: 22 }}>
              {whirlpoolPools.map((pool) => (
                <div
                  key={pool}
                  style={{
                    textAlign: "center",
                    padding: "12px 8px",
                    borderRadius: 12,
                    border: "1px solid #EAECEF",
                    backgroundColor: "#F7F8FA",
                    fontFamily: FONT_MONO,
                    fontSize: 15,
                    fontWeight: 700,
                    color: "#111214",
                  }}
                >
                  {pool}
                </div>
              ))}
            </div>

            {/* 5x5 Diagram */}
            <div
              style={{
                marginTop: 24,
                backgroundColor: "#F7F8FA",
                border: "1px solid #EAECEF",
                borderRadius: 16,
                padding: 20,
                display: "grid",
                gridTemplateColumns: "1fr auto 1fr",
                alignItems: "center",
                gap: 18,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {["Premix (Tx0 + fee)", "Premix (Tx0 + fee)", "Remix (= pool)", "Remix (= pool)", "Remix (= pool)"].map(
                  (lbl, idx) => (
                    <div
                      key={idx}
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 13,
                        padding: "6px 10px",
                        borderRadius: 8,
                        backgroundColor: lbl.startsWith("Remix") ? "#111214" : "#FFFFFF",
                        color: lbl.startsWith("Remix") ? "#FFFFFF" : "#111214",
                        border: "1px solid #E5E7EB",
                      }}
                    >
                      vin[{idx}]: {lbl}
                    </div>
                  ),
                )}
              </div>

              <div style={{ textAlign: "center", fontFamily: FONT_MONO, fontSize: 14, fontWeight: 700 }}>
                <ShieldCheck size={28} color="#111214" style={{ margin: "0 auto 6px" }} />
                <div>5×5</div>
                <div style={{ fontSize: 11, color: "#6B7280" }}>CoinJoin</div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {Array.from({ length: 5 }, (_, idx) => (
                  <div
                    key={idx}
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 13,
                      padding: "6px 10px",
                      borderRadius: 8,
                      backgroundColor: "#ECFDF5",
                      color: "#065F46",
                      border: "1px solid #A7F3D0",
                    }}
                  >
                    vout[{idx}]: Exact Pool Size
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              borderTop: "1px solid #F3F4F6",
              paddingTop: 18,
              fontFamily: FONT_MONO,
              fontSize: 14,
              color: "#4B5563",
            }}
          >
            <span>Zero input/output address overlap</span>
            <span style={{ color: "#059669", fontWeight: 600 }}>98% Confidence</span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
