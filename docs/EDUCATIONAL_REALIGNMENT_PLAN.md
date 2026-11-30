# GRIDSHIELD // OS — Educational Realignment, Dual-Hat CLI & High-Contrast UI Plan

## Goal Description

Realign **GRIDSHIELD // OS** from an arcade button-driven game (`Hacknet OS` overlay, instant `PortHack.exe` / `SSHcrack.exe` buttons, one-click SIEM defense buttons, and neon-cluttered screens) back to its foundational product goal documented in [README.md](file:///D:/Game/README.md), [TECHNIQUES.md](file:///D:/Game/TECHNIQUES.md), and [docs/WORKFLOWS.md](file:///D:/Game/docs/WORKFLOWS.md): **an authentic, high-contrast educational Red Team & Blue Team (Dual-Hat) cybersecurity sandbox**.

Specifically, this plan accomplishes five core shifts:
1. **Replace Arcade Shortcuts with Authentic CLI Tasks (Keep Hardware Economy)**: Remove the `HacknetWorkspaceShell` takeover and one-click `PortHack.exe` / `SSHcrack.exe` / `OVERLOAD PROXY NODE` mechanics as primary progression. Learners must solve engagements from first principles (`nmap` -> file/web enumeration -> `hash-identify` & `hashcat`/`john` -> `ssh user@host` -> `sudo -l` / `GetUserSPNs.py` -> evidence extraction & defensive remediation), while **keeping** the Rig Hardware & Skill economy (`BazaarScreen`, Credits, XP, Rep, Rig Tiers T1–T5) as meaningful engineering constraints (scan port caps, GPU crack speed, concurrent pivot sessions).
2. **Eliminate Button-Driven Gameplay Outside "Give Up & Learn"**: Remove all one-click execute buttons across active Red Team and Blue Team surfaces (`MissionCompass`, `ResultExplainer`, `CommandGuidePanel`, `SOCPane`, `DefenseScreen`, `HacknetDisplayPane`). During active play, hints and references teach syntax and concepts without running commands. A dedicated **"Give Up & Learn // Interactive Walkthrough"** drawer/modal becomes the *only* place where the user sees what was expected and can step through one-click **"Run Step"** commands as a guided post-attempt walkthrough.
3. **Elevate Dual-Hat (Red Hat & Blue Hat) Learning**: Unify Red Team (`RED LAB`) and Blue Team (`BLUE LAB`) around shared MITRE ATT&CK® telemetry, realistic log/SIEM inspection (`auditd`, WAF, Windows Event IDs), CLI-only defensive containment (`block`, `isolate`, `patch`, `revoke`, `kill`, `inspect-log`), and post-engagement remediation debriefs.
4. **Simplify & Standardize High-Contrast UI**: Consolidate 10 fragmented routes into a clean **4-tab primary navigation** (`MISSIONS` | `RED LAB` | `BLUE LAB` | `RIG & SKILLS`), enforce a strict **High-Contrast Dark Obsidian** token system (`#09090B` canvas, `#121215` surface, `#FAFAFA` primary text, `#F43F5E` Red Team accent, `#38BDF8` Blue Team accent, `#10B981` Verified/Sandbox accent), remove CRT/ambient-music/theme-cycler clutter from the top bar, and define exact spatial placement for every HUD attribute.
5. **Deliver a Ready-to-Use `/teamwork` Prompt**: Provide a structured, conflict-free multi-agent `/teamwork` prompt so an autonomous engineering team can execute all tracks in parallel and verify via Vitest + Playwright.

---

## Architecture & Planned Element Placement

### 1. Navigation & Screen Consolidation (4-Tab Primary Architecture)

```mermaid
flowchart LR
    Entry["Profile / Sandbox Entry<br/>(Title & Dossiers Modal/Drawer)"] --> Hub

    subgraph Header["Global Header (44px) — Brand | 4 Tabs | Operator Status | Utilities"]
        T1["1. MISSIONS<br/>(Contracts, Campaign, Municipal Pack, Dojo)"]
        T2["2. RED LAB<br/>(Offensive CLI Workspace + Dockview)"]
        T3["3. BLUE LAB<br/>(Defensive SIEM & Incident Response CLI)"]
        T4["4. RIG & SKILLS<br/>(Hardware Upgrades & Skill Tree)"]
    end

    T1 -->|Deploy Red Mission| T2
    T1 -->|Deploy Blue Incident| T3
    T2 -->|Conclude / Remediate| Debrief["Debrief & Remediation Report<br/>(Findings + CWE/MITRE + Dual-Hat Review)"]
    T3 -->|Incident Contained| Debrief
    Debrief -->|Continue| T1
```

| Old Screen / Route | New Placement | Rationale |
| :--- | :--- | :--- |
| `landing`, `title`, `profile_select` | Unified Entry Gate (`TitleScreen` -> compact Dossier drawer/page) | Eliminates duplicate launch screens and removes `HacknetBootModal` |
| `hub`, `campaign`, `dojo` | **Tab 1: `MISSIONS`** (`HubScreen` with clean sub-filters: *All*, *Guided Fundamentals (Dojo)*, *Campaign*, *Municipal*, *Freelance*) | Single place to choose Red or Blue training engagements |
| `workspace` | **Tab 2: `RED LAB`** (`WorkspaceScreen` with `DockWindowManager`) | Restores authentic CLI + Graph + Evidence + SIEM layout |
| `defense` | **Tab 3: `BLUE LAB`** (`DefenseScreen` CLI-first SIEM workstation) | Equal footing for Blue Hat defense training |
| `bazaar`, `armory` | **Tab 4: `RIG & SKILLS`** (`BazaarScreen` Hardware + Skill Tree) | Keeps progression economy without "Black Market" arcade clutter |
| `debrief` | Post-Engagement Report View | Links Red Team actions to Blue Team detection & patches |

---

### 2. High-Contrast Dark Obsidian Color System & Typography

All legacy neon hexes (`#00E5FF`, `#00FF66`, `#FF2A55`, `#070B14`, `#0A0E1A`, `#0B0F17`, `#151B27`) and glowing box-shadows (`shadow-[0_0_25px_...]`) are replaced by a disciplined, WCAG AA+ (> 4.5:1) token contract in [src/index.css](file:///D:/Game/src/index.css) and [tailwind.config.js](file:///D:/Game/tailwind.config.js):

| Token | Hex | Contrast vs `#09090B` | Semantic Role |
| :--- | :--- | :--- | :--- |
| `--bg-primary` | `#09090B` | Base | App canvas & terminal background |
| `--bg-panel` | `#121215` | Surface | Cards, panes, headers, drawers |
| `--bg-elevated` | `#18181B` | Interactive | Inputs, code blocks, active tabs |
| `--border-default` | `#27272A` | Structural | Hairline dividers & card borders |
| `--border-strong` | `#3F3F46` | Focus/Hover | Hover outlines & active borders |
| `--text-primary` | `#FAFAFA` | **19.1:1** | Headings, commands, primary labels |
| `--text-secondary` | `#D4D4D8` | **13.5:1** | Body descriptions, log details |
| `--text-muted` | `#A1A1AA` | **7.7:1** | Metadata, timestamps, secondary hints |
| `--accent-red` | `#F43F5E` | **5.4:1** | **Red Team (Offense)** headers, attack phase badges, compromised state |
| `--accent-blue` | `#38BDF8` | **9.6:1** | **Blue Team (Defense)** headers, SIEM alerts, containment/patch state |
| `--accent-safe` | `#10B981` | **8.4:1** | **Sandbox / Verified / Completed** status |
| `--accent-warn` | `#F59E0B` | **9.1:1** | Detection heat warning, stretch hardware gating |

**Typography Rules**:
- Minimum readable font size **`12px`** everywhere (eliminate `text-[9px]` / `text-[10px]` micro-labels).
- Zero `animate-pulse` / `animate-bounce` on static badges or locked alerts (animations only for active progress indicators, respecting `prefers-reduced-motion`).

---

### 3. Planned Spatial Placement of All UI Elements & Attributes

#### A. Global Chrome (`Header` 44px + `TelemetryBar` 28px)
- **Top `Header.tsx` (Left -> Center -> Right)**:
  - **Left**: Brand mark `GRIDSHIELD // OS` + `SANDBOX` pill (`#10B981`).
  - **Center**: 4-Tab Nav (`MISSIONS` | `RED LAB` | `BLUE LAB` | `RIG & SKILLS`) with active indicator bar.
  - **Right**: Operator pill (`Handle · Rank · ¤ Credits · Rig Tier`) + 3 clean utilities (`Codex`, `Safety`, `Settings`).
- **Bottom `TelemetryBar.tsx` (Left -> Center -> Right)**:
  - **Left**: `DETECTION HEAT: [bar] XX%` + `PAR TIME: MM:SS` (when operation active).
  - **Center**: `HOST: hostname (ip)` + `ROLE: Red Team / Blue Team` + `SANDBOX: 100% Local`.
  - **Right**: `RIG: T{n}` + `AUDIO: On/Muted` + `UTC Clock`.

#### B. `RED LAB` Workspace Spatial Grid
- Left Pane (45% width, min 380px): `TerminalPane` with result explainer (educational hints only).
- Right Pane (55% width): Dockview tabbed group with Network Map, Evidence Board, SOC SIEM, and Command Guide.
- Top Header: `MissionCompass` (2 compact rows) with Goal, Kill Chain breadcrumb, active host, knowns count, `Hints (Ctrl+H)`, and `Give Up & Learn`.

#### C. `BLUE LAB` Defense Spatial Grid
- Left Pane (50% width): Network Host Status Strip + SIEM Alert & Evidence Feed.
- Right Pane (50% width): Investigation & Defense CLI Output (`logs <host>`, `ps <host>`, `inspect <id>`) + Defense Command Input (`block`, `isolate`, `patch`, `revoke`, `kill`, `reconnect`).
- Header/Footer: Scenario Status Bar + `Give Up & Learn (Walkthrough)` + `Conclude / Reset`.

---

## Status of Execution

- **Milestone 1 (Engine, Stores, Walkthrough & Unit Tests)**: **COMPLETED & VERIFIED**.
  - Authentic Red/Blue CLI with deprecated arcade breakers.
  - Dual-Hat SIEM alerts emitted into `socFeed`.
  - Blue Lab investigation commands (`logs`, `ps`, `inspect`) and MITRE D3FEND explanations.
  - Interactive walkthrough generator (`OracleSolver.buildRedWalkthroughSteps`, `buildBlueWalkthroughSteps`) and `GiveUpWalkthroughModal`.
  - `walkthroughAssisted` state tracking in `gameStore` and `defenseStore`.

- **Milestone 2 (Red Lab, Dockview & Guidance UI)**: **COMPLETED & VERIFIED**.
  - Restored `DockWindowManager` in `WorkspaceScreen.tsx` (Terminal, Network Map, Evidence Board, SOC SIEM, Command Guide).
  - Scrubbed click-to-run buttons from `MissionCompass`, `ResultExplainer`, `CommandGuidePanel`, `HelpLadderModal` (Rung 4 transitions to Walkthrough).
  - Live Dual-Hat Defender Telemetry Monitor in `SOCPane`.

- **Milestone 3 (Blue Lab, Navigation & Screens)**: **COMPLETED & VERIFIED**.
  - High-Contrast Obsidian tokens (`#09090B`, `#121215`, `#18181B`, `#FAFAFA`, `#D4D4D8`, `#A1A1AA`, `#F43F5E`, `#38BDF8`, `#10B981`, `#F59E0B`) with WCAG AA >= 4.5:1.
  - 4-Tab Global Header (`MISSIONS` | `RED LAB` | `BLUE LAB` | `RIG & SKILLS`) and simplified `TelemetryBar`.
  - Removed all one-click `Isolate` and `EXECUTE` buttons from `DefenseScreen.tsx`.
  - Unified `HubScreen`, embedded Skill Tree into `BazaarScreen` (`RIG & SKILLS`), and dual-hat `DebriefScreen`.

- **Milestone 4 (QA, Contrast Tests & Playwright Verification)**: **COMPLETED & VERIFIED**.
  - `src/engine/__tests__/typography_contrast.test.ts` updated and passing (WCAG AA >= 4.5:1 for all Obsidian and accent tokens).
  - Production build (`tsc && vite build`) passed with zero errors (`dist/index.html`, 2604 modules transformed).
  - Full Vitest suite (`npm test`) passed: **54 test files (54)** / **1078 tests (1078)**.
  - Playwright end-to-end suite (`scratch/verify_realignment.mjs`) passed across both `1440x900` (desktop) and `1280x720` (laptop) viewports with zero console errors and 14 captured verification screenshots.

