import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Activity, Layers, ShieldAlert } from "lucide-react";
import { MixWatchLogo } from "../components/MixWatchLogo";
import { FONT_MONO, FONT_SANS } from "../fonts";

export const Scene1Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoSpring = spring({ frame, fps, config: { damping: 14, stiffness: 100 } });
  const titleIn = spring({ frame: frame - 12, fps, config: { damping: 16, stiffness: 90 } });
  const pillsIn = spring({ frame: frame - 28, fps, config: { damping: 16, stiffness: 95 } });

  const badges = [
    { icon: Layers, label: "Wasabi WabiSabi" },
    { icon: Activity, label: "Samourai Whirlpool" },
    { icon: ShieldAlert, label: "Δ AMOUNT Pinning & Attribution" },
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#F7F8FA",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        paddingBottom: 90,
        fontFamily: FONT_SANS,
      }}
    >
      {/* Subtle architectural grid */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(#EAECEF 1px, transparent 1px), linear-gradient(90deg, #EAECEF 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          opacity: 0.45,
        }}
      />

      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 28,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            transform: `scale(${interpolate(logoSpring, [0, 1], [0.75, 1])})`,
            opacity: logoSpring,
          }}
        >
          <div
            style={{
              width: 84,
              height: 84,
              borderRadius: 22,
              backgroundColor: "#FFFFFF",
              border: "1px solid #EAECEF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 12px 32px rgba(17,18,20,0.06)",
            }}
          >
            <MixWatchLogo size={52} dark />
          </div>
          <span
            style={{
              fontSize: 66,
              fontWeight: 800,
              letterSpacing: "-0.03em",
              color: "#111214",
            }}
          >
            MixWatch
          </span>
        </div>

        <div
          style={{
            opacity: titleIn,
            transform: `translateY(${interpolate(titleIn, [0, 1], [24, 0])}px)`,
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontSize: 34,
              fontWeight: 600,
              color: "#111214",
              letterSpacing: "-0.02em",
            }}
          >
            Bitcoin Mixer Detection &amp; Forensic Intelligence
          </div>
          <div
            style={{
              marginTop: 10,
              fontFamily: FONT_MONO,
              fontSize: 18,
              color: "#6B7280",
            }}
          >
            Full-Stack Live Pipeline · FastAPI + Next.js + CoinJoin Analytics
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 16,
            marginTop: 12,
            opacity: pillsIn,
            transform: `translateY(${interpolate(pillsIn, [0, 1], [20, 0])}px)`,
          }}
        >
          {badges.map((b) => {
            const Icon = b.icon;
            return (
              <div
                key={b.label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  backgroundColor: "#111214",
                  color: "#FFFFFF",
                  padding: "12px 20px",
                  borderRadius: 14,
                  fontSize: 16,
                  fontWeight: 600,
                }}
              >
                <Icon size={18} color="#FFFFFF" />
                <span>{b.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
