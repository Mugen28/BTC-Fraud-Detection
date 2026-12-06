export function formatBtc(btc: number, decimals = 4): string {
  if (!Number.isFinite(btc)) return "0.0000 BTC";
  if (btc >= 100) return `${btc.toLocaleString("en-US", { maximumFractionDigits: 2 })} BTC`;
  return `${btc.toFixed(decimals)} BTC`;
}

export function formatUsd(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return "—";
  if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(2)}M`;
  if (usd >= 1_000) return `$${(usd / 1_000).toFixed(1)}K`;
  return `$${usd.toFixed(0)}`;
}

export function shortenHash(value: string | null | undefined, head = 8, tail = 6): string {
  if (!value) return "Unknown";
  if (value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}...${value.slice(-tail)}`;
}

export function formatTimestamp(unixSeconds: number | null | undefined): string {
  if (!unixSeconds) return "—";
  return new Date(unixSeconds * 1000).toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatFullDateTime(unixSeconds: number | null | undefined): string {
  if (!unixSeconds) return "—";
  return new Date(unixSeconds * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function formatRelativeTime(unixSeconds: number | null | undefined, nowSeconds?: number): string {
  if (!unixSeconds) return "—";
  const now = nowSeconds ?? Math.floor(Date.now() / 1000);
  const diff = Math.max(0, now - unixSeconds);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function formatDeltaDuration(seconds: number | undefined): string {
  if (seconds === undefined || seconds === null) return "—";
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function formatDeltaAmount(signedSats: number | undefined, pct: number | undefined): string {
  if (signedSats === undefined || pct === undefined) return "—";
  const btc = signedSats / 100_000_000;
  const sign = signedSats > 0 ? "+" : "";
  return `${sign}${btc.toFixed(5)} BTC (${pct.toFixed(2)}%)`;
}
