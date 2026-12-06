// SPDX-FileCopyrightText: 2026 Trimora Inc.
// SPDX-License-Identifier: MIT
// Adapted odometer rolling digit readout from free-remotion-templates/kpi-counter.
import React from "react";

const DIGIT_CELL_RATIO = 1.18;
const DIGIT_WIDTH_RATIO = 0.6;
const DRUM_MASK =
  "linear-gradient(to bottom, transparent 0%, #000 14%, #000 86%, transparent 100%)";

const DigitDrum: React.FC<{ pos: number; fontSize: number; color: string }> = ({
  pos,
  fontSize,
  color,
}) => {
  const cell = fontSize * DIGIT_CELL_RATIO;
  const wheel = ((pos % 10) + 10) % 10;

  return (
    <span
      style={{
        display: "inline-block",
        position: "relative",
        overflow: "hidden",
        width: fontSize * DIGIT_WIDTH_RATIO,
        height: cell,
        maskImage: DRUM_MASK,
        WebkitMaskImage: DRUM_MASK,
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          transform: `translateY(${-wheel * cell}px)`,
        }}
      >
        {Array.from({ length: 11 }, (_, i) => (
          <span
            key={i}
            style={{
              display: "block",
              height: cell,
              lineHeight: `${cell}px`,
              textAlign: "center",
              color,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {i % 10}
          </span>
        ))}
      </span>
    </span>
  );
};

function wheelPos(value: number, p: number, settle: number): number {
  const q = Math.max(0, value) / 10 ** p;
  const whole = Math.floor(q);
  const frac = q - whole;
  const rawCarry = p === 0 ? frac : Math.min(1, Math.max(0, frac * 10 - 9));
  // Eliminate neighbor carry skew as odometer settles onto final digit
  const carry = rawCarry * (1 - settle);
  return (whole % 10) + carry;
}

export const RollingNumber: React.FC<{
  progress: number;
  targetValue: number;
  decimals?: number;
  useCommas?: boolean;
  suffix?: string;
  fontSize: number;
  color: string;
}> = ({ progress, targetValue, decimals = 0, useCommas = true, suffix = "", fontSize, color }) => {
  const clamped = Math.min(1, Math.max(0, progress));
  const scaledTarget = Math.round(targetValue * 10 ** decimals);
  const value = scaledTarget * clamped;
  const settle = Math.pow(clamped, 8);
  const numericFinal = scaledTarget / 10 ** decimals;
  const template = useCommas
    ? numericFinal.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    : numericFinal.toFixed(decimals);
  const digitCount = template.replace(/[^0-9]/g, "").length;
  const cell = fontSize * DIGIT_CELL_RATIO;
  let digitIndex = 0;

  return (
    <span style={{ display: "inline-flex", alignItems: "center" }}>
      {template.split("").map((char, i) => {
        if (char < "0" || char > "9") {
          return (
            <span
              key={`sep-${i}`}
              style={{
                display: "inline-block",
                height: cell,
                lineHeight: `${cell}px`,
                width: fontSize * 0.28,
                textAlign: "center",
                color,
              }}
            >
              {char}
            </span>
          );
        }
        const place = digitCount - 1 - digitIndex;
        digitIndex += 1;
        return (
          <DigitDrum
            key={`d-${i}`}
            pos={wheelPos(value, place, settle)}
            fontSize={fontSize}
            color={color}
          />
        );
      })}
      {suffix ? (
        <span
          style={{
            display: "inline-block",
            height: cell,
            lineHeight: `${cell}px`,
            marginLeft: fontSize * 0.22,
            color,
          }}
        >
          {suffix}
        </span>
      ) : null}
    </span>
  );
};
