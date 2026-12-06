"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { shortenHash } from "@/lib/format";

export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for restricted / non-HTTPS contexts
  }

  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

interface CopyableTextProps {
  value: string | null | undefined;
  head?: number;
  tail?: number;
  variant?: "light" | "dark";
  iconOnly?: boolean;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function CopyableText({
  value,
  head = 8,
  tail = 6,
  variant = "light",
  iconOnly = false,
  prefix = "",
  suffix = "",
  className = "",
}: CopyableTextProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  if (!value) {
    return <span className="font-mono-data text-[#9CA3AF]">—</span>;
  }

  const handleCopy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopied(true);
    }
  };

  const display = iconOnly ? "" : `${prefix}${shortenHash(value, head, tail)}${suffix}`;
  const isDark = variant === "dark";

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? "Copied!" : `Click to copy: ${value}`}
      aria-label={copied ? `Copied ${value}` : `Click to copy ${value}`}
      className={`group relative inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 font-mono-data transition-colors focus-visible:outline-none focus-visible:ring-2 ${
        isDark
          ? "text-white hover:bg-white/15 focus-visible:ring-white"
          : "text-[#111214] hover:bg-[#F3F4F6] focus-visible:ring-[#111214]"
      } ${className}`}
    >
      {display && <span>{display}</span>}
      {copied ? (
        <Check
          className={`h-3 w-3 shrink-0 ${isDark ? "text-emerald-400" : "text-emerald-600"}`}
          strokeWidth={2.2}
          aria-hidden="true"
        />
      ) : (
        <Copy
          className={`h-3 w-3 shrink-0 opacity-45 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${
            isDark ? "text-zinc-200" : "text-[#6B7280]"
          }`}
          strokeWidth={1.8}
          aria-hidden="true"
        />
      )}

      {/* Hover / Focus tooltip */}
      <span
        role="status"
        className={`pointer-events-none absolute left-0 top-full z-50 mt-1 whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-sans font-medium shadow-md transition-opacity duration-100 ${
          copied
            ? "bg-emerald-600 text-white opacity-100"
            : isDark
              ? "border border-white/15 bg-zinc-900 text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
              : "bg-[#111214] text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
        }`}
      >
        {copied ? "Copied!" : "Click to copy"}
      </span>
    </button>
  );
}
