import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  GitMerge,
  Layers,
  Pin,
  Server,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { MixWatchLogo } from "../components/MixWatchLogo";
import { FONT_MONO, FONT_SANS } from "../fonts";
import { RollingNumber } from "../templates/RollingDigits";

export const Scene5DashboardOverview: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const shellSpring = spring({ frame, fps, config: { damping: 20, stiffness: 110 } });
  const kpiProgress = interpolate(frame, [10, 95], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const chartProgress = interpolate(frame, [30, 145], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const navItems = [
    { label: "Overview", icon: Activity, active: true },
    { label: "Pin & Trace Flow", icon: Pin, active: false },
    { label: "Tracer", icon: GitMerge, active: false },
    { label: "WabiSabi", icon: Layers, active: false },
    { label: "Whirlpool", icon: ShieldCheck, active: false },
    { label: "Flagged", icon: AlertTriangle, active: false },
  ];

  const flaggedRows = [
    { entity: "Lazarus Group", tag: "SANCTION", source: "0xB10C/ofac", amount: "5.025 BTC", time: "14m ago" },
    { entity: "Bitget Hacker", tag: "HACK", source: "graphsense", amount: "3.810 BTC", time: "38m ago" },
    { entity: "Conti Ransomware", tag: "RANSOMWARE", source: "ransomwhere", amount: "1.940 BTC", time: "1h ago" },
    { entity: "Darknet Vendor #42", tag: "CIOH", source: "clustering", amount: "2.450 BTC", time: "2h ago" },
  ];

  const pathLength = 860;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#F7F8FA",
        padding: "40px 68px 125px",
        fontFamily: FONT_SANS,
      }}
    >
      {/* Browser Shell Mockup matching MixWatch UI */}
      <div
        style={{
          flex: 1,
          backgroundColor: "#FFFFFF",
          border: "1px solid #E5E7EB",
          borderRadius: 20,
          boxShadow: "0 20px 50px rgba(17, 18, 20, 0.08)",
          display: "flex",
          overflow: "hidden",
          opacity: shellSpring,
          transform: `translateY(${interpolate(shellSpring, [0, 1], [18, 0])}px)`,
        }}
      >
        {/* Left Sidebar */}
        <div
          style={{
            width: 248,
            backgroundColor: "#FFFFFF",
            borderRight: "1px solid #E5E7EB",
            padding: "24px 18px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, paddingLeft: 6 }}>
              <MixWatchLogo size={32} />
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#111214" }}>MixWatch</div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 10, color: "#6B7280" }}>
                  COINJOIN INTEL
                </div>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "10px 12px",
                      borderRadius: 10,
                      backgroundColor: item.active ? "#111214" : "transparent",
                      color: item.active ? "#FFFFFF" : "#4B5563",
                      fontSize: 13.5,
                      fontWeight: item.active ? 600 : 500,
                    }}
                  >
                    <Icon size={16} strokeWidth={1.8} />
                    <span>{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#111214",
              color: "#FFFFFF",
              borderRadius: 12,
              padding: "14px 14px",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Server size={15} strokeWidth={1.8} />
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>Provider Connected</span>
            </div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: "#9CA3AF" }}>
              Mempool.space + Core RPC Ready
            </div>
          </div>
        </div>

        {/* Main Workspace */}
        <div
          style={{
            flex: 1,
            backgroundColor: "#F7F8FA",
            padding: "24px 28px",
            display: "flex",
            flexDirection: "column",
            gap: 18,
          }}
        >
          {/* Top Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 22, fontWeight: 700, color: "#111214" }}>
                Dashboard Overview
              </div>
              <div style={{ fontSize: 12.5, color: "#6B7280" }}>
                Live WabiSabi &amp; Whirlpool surveillance across Bitcoin mainnet
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #E5E7EB",
                  borderRadius: 9,
                  padding: "7px 12px",
                  fontFamily: FONT_MONO,
                  fontSize: 12,
                  color: "#111214",
                }}
              >
                Tip #870,250 · $96,420/BTC
              </div>
            </div>
          </div>

          {/* 3 KPI Cards with RollingNumber */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
            {/* Noir KPI Card */}
            <div
              style={{
                backgroundColor: "#111214",
                color: "#FFFFFF",
                borderRadius: 14,
                padding: "18px 20px",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: "#9CA3AF" }}>
                  UNSPENT MIXER UTXOS
                </span>
                <Wallet size={16} color="#D1D5DB" />
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                <span style={{ fontSize: 30, fontWeight: 700, fontFamily: FONT_MONO }}>$</span>
                <RollingNumber
                  progress={kpiProgress}
                  targetValue={41284920}
                  fontSize={30}
                  color="#FFFFFF"
                />
              </div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: "#34D399" }}>
                428.18 BTC · Active Post-Mix Pool
              </div>
            </div>

            {/* White KPI 2 */}
            <div
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E5E7EB",
                borderRadius: 14,
                padding: "18px 20px",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: "#6B7280" }}>
                  COINJOIN ROUNDS (24H)
                </span>
                <Layers size={16} color="#4B5563" />
              </div>
              <RollingNumber progress={kpiProgress} targetValue={1482} fontSize={30} color="#111214" />
              <div style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: "#16A34A" }}>
                +18.4% vs prior window
              </div>
            </div>

            {/* White KPI 3 */}
            <div
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E5E7EB",
                borderRadius: 14,
                padding: "18px 20px",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: "#6B7280" }}>
                  AVG ANONYMITY SET
                </span>
                <ShieldCheck size={16} color="#4B5563" />
              </div>
              <RollingNumber
                progress={kpiProgress}
                targetValue={64.2}
                decimals={1}
                suffix="x"
                fontSize={30}
                color="#111214"
              />
              <div style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: "#6B7280" }}>
                WabiSabi + Whirlpool Mean
              </div>
            </div>
          </div>

          {/* Chart & Flagged Entries Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "1.35fr 1fr", gap: 16, flex: 1 }}>
            {/* Dual Spline Chart */}
            <div
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E5E7EB",
                borderRadius: 14,
                padding: "18px 20px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#111214" }}>
                    Mixer Flow Overtime
                  </div>
                  <div style={{ fontSize: 12, color: "#6B7280" }}>
                    Deposits (Volume In) vs Equalized Post-Mix (Volume Out)
                  </div>
                </div>
                <div style={{ display: "flex", gap: 14, fontSize: 11.5, fontFamily: FONT_MONO }}>
                  <span style={{ color: "#111214", fontWeight: 600 }}>● Volume In</span>
                  <span style={{ color: "#6B7280", fontWeight: 600 }}>● Volume Out</span>
                </div>
              </div>

              <svg viewBox="0 0 660 270" style={{ width: "100%", flex: 1, minHeight: 280, overflow: "visible" }}>
                <defs>
                  <linearGradient id="flowInGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#111214" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#111214" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                {[
                  { y: 36, label: "60 BTC" },
                  { y: 92, label: "40 BTC" },
                  { y: 148, label: "20 BTC" },
                  { y: 204, label: "0 BTC" },
                ].map((grid) => (
                  <g key={grid.y}>
                    <text
                      x={4}
                      y={grid.y + 4}
                      fill="#9CA3AF"
                      fontSize="10.5"
                      fontFamily={FONT_MONO}
                    >
                      {grid.label}
                    </text>
                    <line
                      x1={56}
                      x2={644}
                      y1={grid.y}
                      y2={grid.y}
                      stroke="#F3F4F6"
                      strokeWidth={1}
                    />
                  </g>
                ))}
                {["09:00", "11:00", "13:00", "15:00", "17:00"].map((lbl, i) => (
                  <text
                    key={lbl}
                    x={68 + i * 138}
                    y={236}
                    fill="#9CA3AF"
                    fontSize="10.5"
                    fontFamily={FONT_MONO}
                  >
                    {lbl}
                  </text>
                ))}
                {/* Subtle area gradient under Volume In */}
                <path
                  d="M 56 184 C 118 180, 148 106, 206 118 C 266 130, 300 62, 362 74 C 424 86, 460 132, 518 82 C 576 32, 610 60, 644 46 L 644 204 L 56 204 Z"
                  fill="url(#flowInGrad)"
                  opacity={chartProgress}
                />
                {/* Volume Out curve */}
                <path
                  d="M 56 200 C 122 194, 154 148, 210 158 C 268 168, 306 114, 366 124 C 426 134, 468 158, 522 126 C 576 94, 612 108, 644 94"
                  fill="none"
                  stroke="#9CA3AF"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeDasharray={pathLength}
                  strokeDashoffset={pathLength * (1 - chartProgress)}
                />
                {/* Volume In curve */}
                <path
                  d="M 56 184 C 118 180, 148 106, 206 118 C 266 130, 300 62, 362 74 C 424 86, 460 132, 518 82 C 576 32, 610 60, 644 46"
                  fill="none"
                  stroke="#111214"
                  strokeWidth={3.2}
                  strokeLinecap="round"
                  strokeDasharray={pathLength}
                  strokeDashoffset={pathLength * (1 - chartProgress)}
                />
                {/* Floating tooltip callout */}
                {chartProgress > 0.55 && (
                  <g
                    opacity={interpolate(chartProgress, [0.55, 0.75], [0, 1], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    })}
                  >
                    <line x1={518} y1={52} x2={518} y2={204} stroke="#E5E7EB" strokeDasharray="3 3" />
                    <circle cx={518} cy={82} r={5.5} fill="#111214" stroke="#FFFFFF" strokeWidth={2} />
                    <circle cx={522} cy={126} r={4.5} fill="#9CA3AF" stroke="#FFFFFF" strokeWidth={2} />
                    <rect x={440} y={14} width={156} height={44} rx={8} fill="#111214" />
                    <text x={452} y={32} fill="#FFFFFF" fontSize="11" fontFamily={FONT_MONO}>
                      IN: 38.4 BTC
                    </text>
                    <text x={452} y={48} fill="#9CA3AF" fontSize="11" fontFamily={FONT_MONO}>
                      OUT: 34.1 BTC
                    </text>
                  </g>
                )}
              </svg>
            </div>

            {/* Flagged Entries List */}
            <div
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E5E7EB",
                borderRadius: 14,
                padding: "18px 20px",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: "#111214" }}>
                  Flagged Entries
                </div>
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 11,
                    color: "#DC2626",
                    backgroundColor: "#FEF2F2",
                    border: "1px solid #FECACA",
                    borderRadius: 99,
                    padding: "2px 8px",
                    fontWeight: 600,
                  }}
                >
                  HIGH RISK
                </span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {flaggedRows.map((row, idx) => {
                  const s = spring({
                    frame: frame - (40 + idx * 14),
                    fps,
                    config: { damping: 18, stiffness: 120 },
                  });
                  return (
                    <div
                      key={row.entity}
                      style={{
                        border: "1px solid #E5E7EB",
                        borderRadius: 10,
                        padding: "9px 12px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        opacity: s,
                        transform: `translateX(${interpolate(s, [0, 1], [16, 0])}px)`,
                      }}
                    >
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ fontSize: 13, fontWeight: 600, color: "#111214" }}>
                            {row.entity}
                          </span>
                          <span
                            style={{
                              fontFamily: FONT_MONO,
                              fontSize: 9.5,
                              backgroundColor: "#F3F4F6",
                              color: "#111214",
                              padding: "1px 6px",
                              borderRadius: 4,
                              fontWeight: 600,
                            }}
                          >
                            {row.tag}
                          </span>
                        </div>
                        <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: "#6B7280" }}>
                          {row.source} · {row.time}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ fontFamily: FONT_MONO, fontSize: 12.5, fontWeight: 700, color: "#111214" }}>
                          {row.amount}
                        </span>
                        <ArrowUpRight size={14} color="#6B7280" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
