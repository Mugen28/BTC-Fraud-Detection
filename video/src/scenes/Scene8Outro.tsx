import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CheckCircle2, Cpu, Database, Layers, Terminal } from "lucide-react";
import { MixWatchLogo } from "../components/MixWatchLogo";
import { FONT_MONO, FONT_SANS } from "../fonts";

export const Scene8Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const heroSpring = spring({ frame, fps, config: { damping: 18, stiffness: 100 } });

  const stackCards = [
    {
      title: "Backend Engine",
      detail: "FastAPI + SyncService + SQLite / ClickHouse Ready",
      icon: Database,
    },
    {
      title: "Detection & Discovery",
      detail: "WabiSabi + Whirlpool + Generic Coordinator Finder",
      icon: Layers,
    },
    {
      title: "Attribution & CIOH",
      detail: "OFAC + Ransomwhere + GraphSense + PublicAML v2 + Sweeper",
      icon: Cpu,
    },
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#111214",
        color: "#FFFFFF",
        padding: "64px 86px 135px",
        fontFamily: FONT_SANS,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {/* Top Brand Lockup */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 18,
          opacity: heroSpring,
          transform: `translateY(${interpolate(heroSpring, [0, 1], [20, 0])}px)`,
        }}
      >
        <MixWatchLogo size={76} dark={false} />
        <h2 style={{ fontSize: 54, fontWeight: 800, margin: 0, letterSpacing: "-0.025em" }}>
          MixWatch Intelligence Platform
        </h2>
        <p style={{ fontSize: 21, color: "#9CA3AF", maxWidth: 840, margin: 0, lineHeight: 1.45 }}>
          Real-time Bitcoin CoinJoin surveillance, entity attribution, and post-mix UTXO tracing —
          built completely self-contained with zero external project dependencies.
        </p>

        {/* Single-command launch pill */}
        <div
          style={{
            marginTop: 12,
            backgroundColor: "#1C1E22",
            border: "1px solid rgba(255,255,255,0.16)",
            borderRadius: 14,
            padding: "16px 32px",
            display: "flex",
            alignItems: "center",
            gap: 14,
          }}
        >
          <Terminal size={22} color="#34D399" />
          <span style={{ fontFamily: FONT_MONO, fontSize: 24, fontWeight: 700, color: "#FFFFFF" }}>
            ./run.sh
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 13,
              color: "#9CA3AF",
              borderLeft: "1px solid rgba(255,255,255,0.16)",
              paddingLeft: 14,
            }}
          >
            Auto-bootstrap venv + npm + Backend :8000 + UI :3000
          </span>
        </div>
      </div>

      {/* 3 Stack Tiles */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 22 }}>
        {stackCards.map((card, idx) => {
          const Icon = card.icon;
          const s = spring({
            frame: Math.max(0, frame - (24 + idx * 14)),
            fps,
            config: { damping: 18, stiffness: 120 },
          });
          return (
            <div
              key={card.title}
              style={{
                backgroundColor: "#181A1F",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 16,
                padding: "24px 26px",
                opacity: s,
                transform: `translateY(${interpolate(s, [0, 1], [16, 0])}px)`,
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <Icon size={24} color="#FFFFFF" strokeWidth={1.7} />
              <div style={{ fontSize: 20, fontWeight: 700 }}>{card.title}</div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 13.5, color: "#9CA3AF", lineHeight: 1.5 }}>
                {card.detail}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Verification Strip */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 10,
          fontFamily: FONT_MONO,
          fontSize: 14,
          color: "#34D399",
          opacity: interpolate(frame, [60, 95], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <CheckCircle2 size={18} />
        <span>23 Backend Unit/API Tests + 4 Frontend Component Tests Passing · Open-Source Ready</span>
      </div>
    </AbsoluteFill>
  );
};
