# DESIGN.md — GRIDSHIELD // OS Design Language Contract

> **Aesthetic Doctrine**: Modern Tactical Workbench  
> High-contrast cyber-resilience operations center with calm slate/obsidian surfaces, authoritative editorial typography (`Inter`), precision monospace CLI and telemetry readouts (`JetBrains Mono`), and strict restraint on accent colors.

---

## 1. Core Principles & Philosophy

1. **Information Density with Breathing Room**:
   - High data density is essential for cyber simulation (terminal, topology, packet inspection, SIEM feed).
   - Chrome must never strangle content: vertical toolbars must stay minimal (<= 48px header, <= 36px contextual action strips).
   - Editorial text (briefings, remediation guides, mission dossiers, dialogs) uses high-readability sans-serif (`Inter`). Monospace is strictly reserved for code, IPs, hashes, CLI output, SQL queries, and tabular telemetry.

2. **Semantic Accent Budget**:
   - **Signal Sky (`#38BDF8`)**: Interactive focus, active navigation, cyber reconnaissance, and non-destructive telemetries.
   - **Alert Crimson (`#F43F5E`)**: Critical intrusion alarms, root access, malicious adversary TTPs, and destructive failure gates.
   - **Resilience Emerald (`#10B981`)**: Contained threats, mitigated services, SDG 9 & 11 municipal health, and authorized successes.
   - **Caution Amber (`#F59E0B`)**: Degraded infrastructure, warnings, session lock, and elevated threat postures.
   - *Prohibited*: Legacy uncalibrated neons (`#00E5FF`, `#00FF66`, `#EC4899`, `#07090E`).

3. **Accessibility & Educational Ethics (Invariants)**:
   - Text contrast must unconditionally meet WCAG AA (`>= 4.5:1` against Obsidian canvas).
   - Minimum legible font size is `12px` (`text-xs`).
   - CLI-first learning: Never provide instant "auto-solve" arcade buttons in normal gameplay. Automated steps belong strictly inside `GiveUpWalkthroughModal` under explicit consent.

---

## 2. Color Palette & Surfaces

| Token | Hex | Role | Usage |
|---|---|---|---|
| `bg-canvas` | `#09090B` | Canvas / Deep Background | Page body, terminal backdrop, graph canvas |
| `bg-surface` | `#121215` | Elevated Surface | Cards, sidebars, dock headers, modal bodies |
| `bg-elevated` | `#18181B` | High Elevation | Hover states, pill badges, active tabs, inputs |
| `border-hairline` | `#27272A` | Standard Hairline Border | Pane dividers, card borders, tab outlines |
| `border-focus` | `#38BDF8` | Focus Border | Focused inputs, selected cards, active hosts |
| `text-primary` | `#FAFAFA` | High-Contrast Headings | Page titles, key metrics, active commands |
| `text-secondary` | `#D4D4D8` | Body & Descriptions | Briefings, remediation guides, readable prose |
| `text-muted` | `#A1A1AA` | Labels & Timestamps | Meta tags, secondary metrics, inactive status |

---

## 3. Typographic Roles

- **Sans (`Inter`, `font-sans`)**:
  - Application Navigation, Section Headings, Mission Briefings, Cards, Buttons, Form Labels, Modals, Debrief Summaries.
- **Mono (`JetBrains Mono`, `font-mono tabular-nums`)**:
  - Terminal I/O, Command Line prompts, IP addresses, CVE IDs, hashes, SQL statements, raw logs, hex dumps, stopwatch timers.

---

## 4. Overlay & Dialog Standard

All dialogs, drawers, and popovers utilize:
1. Native `<dialog>` or React `FloatingPortal` anchored above standard DOM.
2. Backdrop: `bg-black/60 backdrop-blur-sm` with `data-overlay="dialog"`.
3. Strict keyboard handling: `Escape` always dismisses, focus is trapped, background page scrolling is locked.
4. Zero `window.confirm` or `window.alert` calls.
