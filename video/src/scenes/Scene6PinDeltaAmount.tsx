import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { ArrowRight, CheckCircle2, Clock, MousePointerClick, Pin, Sparkles } from "lucide-react";
import { FONT_MONO, FONT_SANS } from "../fonts";

export const Scene6PinDeltaAmount: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerSpring = spring({ frame, fps, config: { damping: 20, stiffness: 120 } });
  const pinTriggered = frame >= 38;
  const bannerSpring = spring({
    frame: Math.max(0, frame - 38),
    fps,
    config: { damping: 16, stiffness: 135 },
  });

  // Cursor animation moves onto Pin button (frames 12..36)
  const cursorX = interpolate(frame, [8, 34], [260, 488], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const cursorY = interpolate(frame, [8, 34], [190, 96], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const cursorVisible = frame < 68;

  const withdrawals = [
    {
      address: "bc1qwsuniq...98f2",
      amount: "5.0012 BTC",
      deltaAmount: "-0.0238 BTC (-0.47%)",
      deltaTime: "+14m",
      unique: true,
      exit: "Binance",
      match: true,
    },
    {
      address: "bc1q94axk7...3d10",
      amount: "4.9800 BTC",
      deltaAmount: "-0.0450 BTC (-0.90%)",
      deltaTime: "+41m",
      unique: true,
      exit: "THORChain Bridge",
      match: true,
    },
    {
      address: "bc1q71kpm9...9c04",
      amount: "1.0000 BTC",
      deltaAmount: "-4.0250 BTC (-80.1%)",
      deltaTime: "+1h 12m",
      unique: false,
      exit: "AnonSet 24x · Unspent",
      match: false,
    },
    {
      address: "bc1qm20p8t...4a7e",
      amount: "0.5000 BTC",
      deltaAmount: "-4.5250 BTC (-90.0%)",
      deltaTime: "+1h 18m",
      unique: false,
      exit: "AnonSet 31x · Unspent",
      match: false,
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
        gap: 24,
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
          PIN &amp; TRACE FLOW WORKBENCH
        </div>
        <h2 style={{ fontSize: 42, fontWeight: 700, color: "#111214", margin: "6px 0 0" }}>
          Pin a Flagged Deposit → Correlate Δ AMOUNT &amp; Δ TIME Exits
        </h2>
      </div>

      {/* Main Split Workbench */}
      <div
        style={{
          flex: 1,
          display: "grid",
          gridTemplateColumns: "0.92fr 1.28fr",
          gap: 24,
          position: "relative",
        }}
      >
        {/* Left: Deposit Column */}
        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #E5E7EB",
            borderRadius: 16,
            padding: 24,
            display: "flex",
            flexDirection: "column",
            gap: 16,
            position: "relative",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 17, fontWeight: 700, color: "#111214" }}>
              Deposits (Pre-Mix Inputs)
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: "#6B7280" }}>
              GET /api/mixer/flow-workbench
            </span>
          </div>

          {/* Target Deposit Row */}
          <div
            style={{
              border: pinTriggered ? "2px solid #111214" : "1px solid #E5E7EB",
              backgroundColor: pinTriggered ? "#F9FAFB" : "#FFFFFF",
              borderRadius: 12,
              padding: "16px 18px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: "#111214" }}>
                  Lazarus Group
                </span>
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 10,
                    backgroundColor: "#FEF2F2",
                    color: "#DC2626",
                    border: "1px solid #FECACA",
                    borderRadius: 4,
                    padding: "2px 6px",
                    fontWeight: 600,
                  }}
                >
                  SANCTION
                </span>
              </div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: "#4B5563", marginTop: 4 }}>
                5.0250 BTC · 134r8iHv...ZAYak
              </div>
            </div>

            <div
              style={{
                backgroundColor: pinTriggered ? "#111214" : "#F3F4F6",
                color: pinTriggered ? "#FFFFFF" : "#111214",
                borderRadius: 8,
                padding: "8px 14px",
                fontFamily: FONT_MONO,
                fontSize: 12,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Pin size={14} />
              <span>{pinTriggered ? "Pinned" : "Pin"}</span>
            </div>
          </div>

          {/* Secondary Deposit Rows */}
          {[
            { entity: "Bitget Hacker", amount: "3.8100 BTC", addr: "bc1qbitg...0000" },
            { entity: "Conti Ransomware", amount: "1.9400 BTC", addr: "bc1qcont...0000" },
          ].map((item) => (
            <div
              key={item.entity}
              style={{
                border: "1px solid #E5E7EB",
                borderRadius: 12,
                padding: "14px 18px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                opacity: 0.72,
              }}
            >
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: "#111214" }}>{item.entity}</div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 12, color: "#6B7280", marginTop: 2 }}>
                  {item.amount} · {item.addr}
                </div>
              </div>
              <div
                style={{
                  border: "1px solid #E5E7EB",
                  borderRadius: 8,
                  padding: "6px 12px",
                  fontFamily: FONT_MONO,
                  fontSize: 11.5,
                  color: "#4B5563",
                }}
              >
                Pin
              </div>
            </div>
          ))}

          {/* Pinned Banner */}
          {pinTriggered && (
            <div
              style={{
                marginTop: "auto",
                backgroundColor: "#111214",
                color: "#FFFFFF",
                borderRadius: 12,
                padding: "16px 18px",
                opacity: bannerSpring,
                transform: `translateY(${interpolate(bannerSpring, [0, 1], [14, 0])}px)`,
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: "#34D399", fontWeight: 600 }}>
                PINNED DEPOSIT ACTIVE
              </div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>
                Lazarus Group · 5.0250 BTC (WabiSabi Round a4a4...)
              </div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 12, color: "#9CA3AF" }}>
                Sorted withdrawals by minimum |out - in| &amp; spend proximity
              </div>
            </div>
          )}

          {/* Animated Cursor */}
          {cursorVisible && (
            <div
              style={{
                position: "absolute",
                left: cursorX,
                top: cursorY,
                pointerEvents: "none",
                transform: frame >= 34 && frame <= 40 ? "scale(0.85)" : "scale(1)",
                zIndex: 20,
              }}
            >
              <MousePointerClick size={28} color="#111214" fill="#FFFFFF" strokeWidth={2} />
            </div>
          )}
        </div>

        {/* Right: Correlated Withdrawals Column */}
        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #E5E7EB",
            borderRadius: 16,
            padding: 24,
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 17, fontWeight: 700, color: "#111214" }}>
              Withdrawals (Post-Mix Exits &amp; Unique Outputs)
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: "#16A34A", fontWeight: 600 }}>
              {pinTriggered ? "SORTED BY Δ AMOUNT" : "CHRONOLOGICAL"}
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {withdrawals.map((row, idx) => {
              const rowDelay = pinTriggered ? 48 + idx * 14 : 10 + idx * 10;
              const rowSpring = spring({
                frame: Math.max(0, frame - rowDelay),
                fps,
                config: { damping: 18, stiffness: 120 },
              });
              const highlight = pinTriggered && row.match;
              return (
                <div
                  key={row.address}
                  style={{
                    border: highlight ? "1.5px solid #16A34A" : "1px solid #E5E7EB",
                    backgroundColor: highlight ? "#F0FDF4" : "#FFFFFF",
                    borderRadius: 12,
                    padding: "14px 16px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    opacity: rowSpring,
                    transform: `translateY(${interpolate(rowSpring, [0, 1], [12, 0])}px)`,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      {highlight ? (
                        <CheckCircle2 size={18} color="#16A34A" />
                      ) : (
                        <Sparkles size={16} color="#9CA3AF" />
                      )}
                      <span style={{ fontFamily: FONT_MONO, fontSize: 13.5, fontWeight: 700, color: "#111214" }}>
                        {row.address}
                      </span>
                      {row.unique && (
                        <span
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: 10.5,
                            backgroundColor: "#111214",
                            color: "#FFFFFF",
                            padding: "2px 8px",
                            borderRadius: 99,
                            fontWeight: 600,
                          }}
                        >
                          Unique Output
                        </span>
                      )}
                    </div>

                    <div style={{ fontFamily: FONT_MONO, fontSize: 15, fontWeight: 700, color: "#111214" }}>
                      {row.amount}
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 12,
                          fontWeight: 600,
                          color: highlight ? "#15803D" : "#6B7280",
                          backgroundColor: highlight ? "#DCFCE7" : "#F3F4F6",
                          padding: "3px 9px",
                          borderRadius: 6,
                        }}
                      >
                        Δ AMOUNT: {row.deltaAmount}
                      </span>
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 12,
                          color: "#4B5563",
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Clock size={13} />
                        Δ TIME: {row.deltaTime}
                      </span>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                        fontFamily: FONT_MONO,
                        fontSize: 12,
                        fontWeight: 600,
                        color: highlight ? "#111214" : "#6B7280",
                      }}
                    >
                      <ArrowRight size={14} />
                      <span>{row.exit}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
