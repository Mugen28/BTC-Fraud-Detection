import { describe, expect, it } from "vitest";
import {
  formatBtc,
  formatDeltaAmount,
  formatDeltaDuration,
  formatFullDateTime,
  formatRelativeTime,
  formatUsd,
  shortenHash,
} from "@/lib/format";

describe("format utilities", () => {
  it("formats BTC and USD concisely", () => {
    expect(formatBtc(0.123456, 4)).toBe("0.1235 BTC");
    expect(formatBtc(1250.5, 2)).toBe("1,250.5 BTC");
    expect(formatUsd(554_000_000)).toBe("$554.00M");
    expect(formatUsd(0)).toBe("—");
  });

  it("formats hashes, delta amounts, and durations", () => {
    expect(shortenHash("bc1qs604c7jv6amk4cxqlnvuxv26hv3e48cds4m0ew", 6, 4)).toBe("bc1qs6...m0ew");
    expect(formatDeltaDuration(95)).toBe("1m");
    expect(formatDeltaDuration(7260)).toBe("2h 1m");
    expect(formatDeltaAmount(-2500, 1.22)).toBe("-0.00003 BTC (1.22%)");
    expect(formatRelativeTime(9950, 10000)).toBe("just now");
    expect(formatRelativeTime(9700, 10000)).toBe("5m ago");
    expect(formatRelativeTime(2800, 10000)).toBe("2h ago");
    expect(formatFullDateTime(1732610000)).toContain("UTC");
  });
});
