import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { FONT_FA, FONT_MONO } from "../fonts";
import { SUBTITLE_CUES } from "../subtitles";

export const SubtitleBar: React.FC = () => {
  const frame = useCurrentFrame();
  const active = SUBTITLE_CUES.find(
    (c) => frame >= c.startFrame && frame <= c.endFrame,
  );

  if (!active) return null;

  const fadeIn = interpolate(
    frame,
    [active.startFrame, active.startFrame + 8],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const fadeOut = interpolate(
    frame,
    [active.endFrame - 8, active.endFrame],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const opacity = Math.min(fadeIn, fadeOut);
  const translateY = interpolate(fadeIn, [0, 1], [10, 0]);

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 28,
        display: "flex",
        justifyContent: "center",
        paddingLeft: 64,
        paddingRight: 64,
        pointerEvents: "none",
        opacity,
        transform: `translateY(${translateY}px)`,
        zIndex: 50,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 18,
          maxWidth: 1620,
          backgroundColor: "rgba(17, 18, 20, 0.94)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          borderRadius: 16,
          padding: "13px 24px",
          boxShadow: "0 16px 40px rgba(0, 0, 0, 0.28)",
        }}
      >
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: "0.06em",
            color: "#111214",
            backgroundColor: "#FFFFFF",
            padding: "5px 11px",
            borderRadius: 8,
            whiteSpace: "nowrap",
          }}
        >
          {active.sectionTag}
        </span>
        <span
          dir="rtl"
          style={{
            fontFamily: FONT_FA,
            fontSize: 21,
            fontWeight: 500,
            lineHeight: 1.45,
            color: "#F9FAFB",
            textAlign: "right",
            unicodeBidi: "plaintext",
          }}
        >
          {active.text}
        </span>
      </div>
    </div>
  );
};
