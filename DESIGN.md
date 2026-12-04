# DESIGN.md — Shopwave Design System

**One-Line Design Read**: Industrial-precision hardware storefront — crisp architectural zinc surfaces, hairline borders, tabular specs, and a single Signal Vermilion accent inspired by Dieter Rams, Linear, and Teenage Engineering.

## 1. Calibration Dials

| Dial | Storefront Value | Admin Console Value | Notes |
| :--- | :---: | :---: | :--- |
| `DESIGN_VARIANCE` | `8` | `4` | Asymmetric 7/5 editorial splits on hero & spotlight; disciplined grids on admin |
| `MOTION_INTENSITY` | `6` | `3` | GPU-only micro-feedback & drawer transitions; 0ms for keyboard shortcuts |
| `VISUAL_DENSITY` | `4` | `7` | Airy product framing on storefront; high-signal tabular density in admin |

## 2. Color System (Light & Dark)

**Strict Rule**: Maximum **1 accent color** across the entire application. No purple mesh gradients, no luxury beige palettes.

| Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#FAFAFA` | `#09090B` | Root viewport canvas |
| `--bg-surface` | `#FFFFFF` | `#111114` | Product cards, panels, drawers |
| `--bg-subtle` | `#F4F4F5` | `#18181B` | Secondary wells, badge backgrounds, skeleton base |
| `--border-hairline` | `rgba(9, 9, 11, 0.09)` | `rgba(255, 255, 255, 0.09)` | 1px structural dividers and card outlines |
| `--border-strong` | `rgba(9, 9, 11, 0.18)` | `rgba(255, 255, 255, 0.18)` | Active input borders and hover states |
| `--text-primary` | `#09090B` | `#FAFAFA` | Headings, prices, primary labels |
| `--text-secondary` | `#52525B` | `#A1A1AA` | Descriptions, metadata, table subtext |
| `--text-muted` | `#71717A` | `#71717A` | Placeholders, timestamps |
| `--accent-primary` | `#C23B1C` | `#F05A36` | Primary CTAs, active nav indicators, focus rings |
| `--accent-hover` | `#A63015` | `#FF6E4B` | Primary button hover |
| `--accent-foreground` | `#FFFFFF` | `#09090B` | Text on accent background |
| `--status-success` | `#15803D` | `#22C55E` | In-stock, paid, delivered |
| `--status-warning` | `#B45309` | `#F59E0B` | Low stock, pending |
| `--status-danger` | `#B91C1C` | `#EF4444` | Out of stock, errors, destructive actions |

## 3. Typography Hierarchy

- **Display & UI Sans**: `var(--font-geist-sans), "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif`
- **Technical Mono**: `var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, monospace`
- **Rules**:
  - Apply `tabular-nums` (`font-variant-numeric: tabular-nums`) to all prices, stock counts, cart badges, and admin metrics.
  - Constrain long-form prose and descriptions to `max-w-[65ch]`.
  - Tight tracking (`-0.025em`) on display headings (`h1`, `h2`).

## 4. Radii, Elevation & Spacing

- **Grid Base**: 4px / 8px spacing scale.
- **Corner Radius**: `6px` (`rounded-md`) for inputs/buttons/badges, `8px` (`rounded-lg`) for cards/panels, `12px` (`rounded-xl`) for drawers/modals.
- **Elevation**: Prefer `1px` hairline borders (`--border-hairline`) over heavy drop shadows; reserve dual-layer elevation shadows (`0 12px 28px -8px rgba(9,9,11,0.12), 0 0 0 1px var(--border-hairline)`) for floating popovers, cart drawers, and modals.

## 5. Motion Engineering

- **Primary Ease-Out**: `cubic-bezier(0.23, 1, 0.32, 1)`
- **Durations**: `150ms` for hover/press micro-feedback, `200ms` for popovers/drawers, `0ms` for keyboard shortcuts (`Cmd+K`) and rapid toggles.
- **GPU-Only**: Animate **only** `transform` and `opacity`. Never animate `width`, `height`, `top`, `left`, or `margin`.
- **Entrance Scale**: Popovers and modals enter from `scale(0.96) + opacity: 0` (never `scale(0)`).
- **Accessibility**: Always honor `@media (prefers-reduced-motion: reduce)` by disabling transforms and falling back to a `120ms` opacity fade.
