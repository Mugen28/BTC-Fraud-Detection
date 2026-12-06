# Design System Master File (Swiss Monochrome Intelligence Edition)

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.

---

**Project:** Bitcoin Mixer Intelligence
**Updated:** 2026-12-06
**Style:** Swiss Minimalist Monochrome SaaS + Forensic Data Terminal (inspired by the `Salleist` layout)

## Color Palette

| Role | Hex | Usage |
|---|---|---|
| Canvas Background | `#F7F8FA` | App outer background |
| Surface / Card | `#FFFFFF` | Sidebar, cards, tables, modals |
| Subtle Surface | `#F9FAFB` | Table headers, secondary badges, icon wells (`#F3F4F6`) |
| Hairline Border | `#EAECEF` / `#E5E7EB` | 1px card & divider borders |
| Primary Ink / Noir Hero | `#111214` | Featured KPI card, active nav pill, primary CTA, headings |
| Secondary Ink | `#6B7280` | Subtitles, metadata, inactive icons |
| Muted Ink | `#9CA3AF` | Placeholders, timestamps |
| Chart Series A (In) | `#6D28D9` | Volume In smooth spline + soft violet fill |
| Chart Series B (Out) | `#0284C7` | Volume Out smooth spline + soft sky fill |
| Positive / Close Δ AMOUNT | `#059669` (bg `#ECFDF5`) | Close `Δ AMOUNT` matches & positive indicators |
| Flagged / Alert | `#DC2626` (bg `#FEF2F2`) | Sanctioned / Hack / Ransomware status indicators |

## Typography & Iconography
- **Font Family:** `Inter` (`sans`) + `JetBrains Mono` (`mono` with `tabular-nums` for BTC, sats, hashes, and `Δ AMOUNT`).
- **Iconography (Strict Rule):** **Zero emojis anywhere in the UI.** Use `lucide-react` monochrome black-and-white SVG icons (`#111214` on light surfaces, `#FFFFFF` on `#111214` surfaces, `#6B7280` for inactive nav).
