import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Compass, Database, GitBranch, Radar, ShieldAlert, Sparkles } from "lucide-react";
import { FONT_MONO, FONT_SANS } from "../fonts";

export const Scene4AttributionDiscovery: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const sources = [
    { name: "0xB10C OFAC SDN", tag: "Sanctions XBT", icon: ShieldAlert },
    { name: "Ransomwhere API", tag: "Ransomware Actors", icon: ShieldAlert },
    { name: "GraphSense TagPacks", tag: "Lazarus, Hacks, CEX", icon: Database },
    { name: "PublicAML v2 (Keyless)", tag: "Live AML & Brands", icon: Sparkles },
    { name: "Bundled Exchange Intel", tag: "130+ BTC + Sweeper", icon: Radar },
  ];

  const engines = [
    {
      title: "CoSpendClusterer (CIOH)",
      file: "clustering.py",
      desc: "Propagates flagged entities across standard non-CoinJoin co-spent inputs (2–80 inputs). Strictly skips CoinJoin txs.",
      icon: GitBranch,
    },
    {
      title: "GenericCoinJoinCandidateDetector",
      file: "discovery.py",
      desc: "Detects JoinMarket, WabiSabi forks, and recurring coordinator fee-sink addresses outside Phase-1 rules.",
      icon: Compass,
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
          INTELLIGENCE ENRICHMENT &amp; NEW MIXER DISCOVERY
        </div>
        <h2 style={{ fontSize: 42, fontWeight: 700, color: "#111214", margin: "6px 0 0" }}>
          Public Attribution, Co-Spend Clustering &amp; Coordinator Discovery
        </h2>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.1fr 0.9fr", gap: 32, flex: 1 }}>
        {/* Left: 5 Attribution Sources */}
        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #EAECEF",
            borderRadius: 24,
            padding: 30,
            display: "flex",
            flexDirection: "column",
            gap: 18,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#111214" }}>
              Self-Contained &amp; Live Attribution Sources
            </div>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 12,
                color: "#6B7280",
                backgroundColor: "#F3F4F6",
                padding: "4px 10px",
                borderRadius: 8,
              }}
            >
              attribution.py
            </span>
          </div>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            {sources.map((src, idx) => {
              const s = spring({ frame: frame - idx * 10, fps, config: { damping: 16, stiffness: 100 } });
              const Icon = src.icon;
              return (
                <div
                  key={src.name}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "16px 20px",
                    borderRadius: 16,
                    backgroundColor: "#F7F8FA",
                    border: "1px solid #EAECEF",
                    opacity: s,
                    transform: `translateX(${interpolate(s, [0, 1], [-24, 0])}px)`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 11,
                        backgroundColor: "#111214",
                        color: "#FFFFFF",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Icon size={18} />
                    </div>
                    <span style={{ fontSize: 19, fontWeight: 600, color: "#111214" }}>
                      {src.name}
                    </span>
                  </div>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 14,
                      color: "#374151",
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #E5E7EB",
                      padding: "6px 12px",
                      borderRadius: 10,
                    }}
                  >
                    {src.tag}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: CIOH & New Mixer Discovery */}
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          {engines.map((eng, idx) => {
            const s = spring({
              frame: frame - (30 + idx * 24),
              fps,
              config: { damping: 15, stiffness: 90 },
            });
            const Icon = eng.icon;
            const isDark = idx === 0;
            return (
              <div
                key={eng.title}
                style={{
                  flex: 1,
                  backgroundColor: isDark ? "#111214" : "#FFFFFF",
                  color: isDark ? "#FFFFFF" : "#111214",
                  border: isDark ? "1px solid #111214" : "1px solid #EAECEF",
                  borderRadius: 24,
                  padding: 30,
                  opacity: s,
                  transform: `translateY(${interpolate(s, [0, 1], [28, 0])}px)`,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 13,
                      padding: "6px 12px",
                      borderRadius: 8,
                      backgroundColor: isDark ? "rgba(255,255,255,0.12)" : "#F3F4F6",
                    }}
                  >
                    {eng.file}
                  </span>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      backgroundColor: isDark ? "#FFFFFF" : "#111214",
                      color: isDark ? "#111214" : "#FFFFFF",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon size={20} />
                  </div>
                </div>
                <div>
                  <h3 style={{ fontSize: 25, fontWeight: 700, margin: "14px 0 8px" }}>
                    {eng.title}
                  </h3>
                  <p
                    style={{
                      fontSize: 16,
                      lineHeight: 1.55,
                      color: isDark ? "#D4D4D8" : "#4B5563",
                      margin: 0,
                    }}
                  >
                    {eng.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
