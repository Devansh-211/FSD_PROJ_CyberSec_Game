# PHANTOM // OS — Skill Tree Architecture & Runtime Wiring Specification (D4)

This document specifies the complete architecture, mathematical formulas, and runtime hook points for the **PHANTOM // OS Skill Tree System**.

---

## 1. Core Principle: Zero Placebo Skills

In previous iterations of the engine, skill unlocks were purely decorative: UI buttons unlocked nodes, but runtime commands and state calculations never evaluated skill flags.

Under the **Stage 3 (D4) Architecture**, **every skill node is bound to a typed modifier** that mathematically alters runtime simulation variables:
1. **Physical Capabilities**: Scan velocity, hash cracking throughput, maximum concurrent session terminals, and graph fog-of-war limits.
2. **Detection & Stealth Footprint**: Multi-channel network, host, and identity detection heat generation.
3. **Operational Assistance**: Attack graph route pathfinding, social engineering persuasion bonuses, and hint costs.
4. **Player Telemetry**: Every time an active skill alters a command's outcome, duration, or noise footprint, the terminal outputs an explicit tag (e.g. `[skill: Quiet Scanner] noise footprint reduced -20%`).

---

## 2. Mathematical Pipeline & Execution Order

All skills feed into the unified modifier engine ([`src/engine/modifiers/modifierEngine.ts`](file:///d:/Game/src/engine/modifiers/modifierEngine.ts)) and capabilities resolver ([`src/engine/modifiers/capabilities.ts`](file:///d:/Game/src/engine/modifiers/capabilities.ts)).

The pipeline strictly enforces the following mathematical ordering:

$$\text{FinalStat} = \min\left(\text{MaxCap}, \max\left(\text{MinFloor}, \left(\text{Base}_{\text{hardware}} + \sum \text{Add}_{\text{skills}}\right) \times \prod \text{Mult}_{\text{skills}} \times \prod \text{Mult}_{\text{arsenal}}\right)\right)$$

### Stacking Rules:
- `stack`: Multipliers multiply sequentially (e.g. $0.80 \times 0.90 = 0.72$, or $-28\%$ noise).
- `highest`: Only the greatest value takes effect (used for boolean capabilities and tier gates).
- `unique`: Deduplicated by modifier ID.
- **Safety Clamping**: Global noise and duration reductions are mathematically floored at **40% minimum** ($\ge 0.40\times$) to prevent accidental division by zero or infinite stealth.

---

## 3. Skill Node Runtime Wiring Matrix

The following authoritative matrix maps every skill node in [`src/data/skills/branches.ts`](file:///d:/Game/src/data/skills/branches.ts) and [`src/engine/skillsCatalog.ts`](file:///d:/Game/src/engine/skillsCatalog.ts) to its exact engine hook:

| Branch | Node ID | Node Name | Tier | Modifier Target | Op & Value | Runtime Hook Point | Terminal Telemetry Annotation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Recon** | `recon_efficient` | Efficient Recon | 1 | `scanSpeed` | `mult: 1.15` | [`CommandRouter.ts`](file:///d:/Game/src/engine/commandRouter.ts) (`nmap`) | `[skill: Efficient Recon] scan throughput +15%` |
| **Recon** | `recon_quiet_scanner` | Quiet Scanner | 2 | `nmap:noise` | `mult: 0.80` | [`CommandRouter.ts`](file:///d:/Game/src/engine/commandRouter.ts) (`nmap` heat) | `[skill: Quiet Scanner] noise footprint reduced -20%` |
| **Recon** | `recon_keystone_blitz`| Asynchronous Blitz | 3 | `scanSpeed`, `noiseMult` | `mult: 1.50`, `mult: 1.35` | [`CommandRouter.ts`](file:///d:/Game/src/engine/commandRouter.ts) (`nmap`) | `[skill: Asynchronous Blitz] scan speed +50%, detection heat +35%` |
| **Identity** | `identity_rule_crafting` | Rule Crafting | 1 | `crackRate` | `mult: 1.25` | [`CrackEngine.ts`](file:///d:/Game/src/engine/rig/crackEngine.ts) (`hashcat`, `crack`) | `[skill: Rule Crafting] crack speed +25%` |
| **Identity** | `identity_lean_tooling` | Lean Tooling | 2 | `maxSessions` | `add: 1` | [`DockWindowManager.tsx`](file:///d:/Game/src/components/dock/DockWindowManager.tsx) | Unlocks additional dockable terminal instance |
| **Identity** | `identity_kerberoast_pro`| Kerberos Hunter | 3 | `crackRate`, `wordlistSize` | `mult: 1.35`, `add: 50000` | [`CommandRouter.ts`](file:///d:/Game/src/engine/commandRouter.ts) (`GetUserSPNs.py`) | `[skill: Kerberos Hunter] Kerberos ticket extraction optimized` |
| **Network** | `network_pathfinder_basics` | Pathfinder Basics | 1 | `pathfinder` | `add: 1` | [`NetworkGraph.tsx`](file:///d:/Game/src/components/network/NetworkGraph.tsx) | Renders glowing critical attack path in topology graph |
| **Network** | `network_lotl` | Living off the Land | 2 | `noiseMult` | `mult: 0.90` | [`CommandRouter.ts`](file:///d:/Game/src/engine/commandRouter.ts) (host binaries) | `[skill: Living off the Land] host detection footprint -10%` |
| **Network** | `network_keystone_ghost` | Ghost Tunneling | 3 | `proxyHops`, `noiseMult` | `add: 2`, `mult: 0.80` | [`CommandRouter.ts`](file:///d:/Game/src/engine/commandRouter.ts) (`ssh`, pivots) | `[skill: Ghost Tunneling] multi-hop proxy cloaking active (-20% noise)` |
| **Social** | `social_graph_reader` | Social Graph Reader | 1 | `successBonus` | `add: 20` | [`SocialTimelineEngine.ts`](file:///d:/Game/src/engine/socialTimelineEngine.ts) | Boosts spearphishing open/click probability by +20% |
| **Social** | `social_pretext_architect`| Pretext Architect | 2 | `timeMult` | `mult: 0.70` | [`SocialTimelineEngine.ts`](file:///d:/Game/src/engine/socialTimelineEngine.ts) | Slashes target email response delay by -30% |
| **Social** | `social_keystone_spoof` | Executive Persona | 3 | `successBonus`, `noiseMult` | `add: 35`, `mult: 1.25` | [`SocialTimelineEngine.ts`](file:///d:/Game/src/engine/socialTimelineEngine.ts) | High-authority spoof (+35% success, +25% burn risk) |
| **Code** | `code_clean_hands` | Clean Hands | 1 | `hintDiscount` | `add: 25` | [`HelpLadderModal.tsx`](file:///d:/Game/src/components/workspace/HelpLadderModal.tsx) | Slashes hint score penalties by 25% |
| **Code** | `code_decomp_wizard` | Decompiler Pro | 2 | `timeMult` | `mult: 0.80` | [`CommandRouter.ts`](file:///d:/Game/src/engine/commandRouter.ts) (`grep`, `find`) | Slashes code analysis and token search time by -20% |
| **Code** | `code_keystone_zero_day` | Zero-Day Synthesis | 3 | `successBonus` | `add: 30` | [`CommandRouter.ts`](file:///d:/Game/src/engine/commandRouter.ts) (exploits) | `[skill: Zero-Day Synthesis] exploit reliability +30%` |
| **Web** | `web_parameter_tamper` | Parameter Tamperer | 1 | `successBonus` | `add: 15` | [`CommandRouter.ts`](file:///d:/Game/src/engine/commandRouter.ts) (`curl`) | `[skill: Parameter Tamperer] web fuzzing throughput +15%` |
| **Web** | `web_sql_ninja` | SQLi Injector | 2 | `timeMult`, `noiseMult` | `mult: 0.75`, `mult: 0.85` | [`CommandRouter.ts`](file:///d:/Game/src/engine/commandRouter.ts) (`curl` injection) | `[skill: SQLi Injector] query response -25% time, -15% web noise` |

---

## 4. Legacy Catalog Compatibility & Adapters

To ensure legacy save files and operations continue working without data loss, the modifier adapter layer automatically translates legacy skill identifiers from [`SKILL_TREE_CATALOG`](file:///d:/Game/src/engine/skillsCatalog.ts):

- `recon_passive` $\longrightarrow$ Maps to `scanSpeed: 1.15`, `scanPortCap: +100`
- `stealth_proxies` $\longrightarrow$ Maps to `noiseMult: 0.75`
- `wordlist_expansion` $\longrightarrow$ Maps to `crackRate: 1.30`, `wordlistSize: +50000`
- `deep_pretext_generator` $\longrightarrow$ Maps to `successBonus: +20`
- `kerberos_golden_ticket` $\longrightarrow$ Maps to `successBonus: +25`
- `zero_log_footprint` $\longrightarrow$ Maps to `noiseMult: 0.60`

---

## 5. UI & Feedback Integration

1. **Workspace Screen Active Skills Strip ([`WorkspaceScreen.tsx`](file:///d:/Game/src/components/screens/WorkspaceScreen.tsx))**:
   - Pinned above the workspace layout.
   - Shows active skill badges with icons, branch color coding, and current numerical stat values.
   - Live tooltip explaining exactly what the skill is doing right now.
2. **Terminal Output Annotations ([`TerminalPane.tsx`](file:///d:/Game/src/components/dock/panels/TerminalPane.tsx))**:
   - Commands influenced by skills append clean cyan/amber telemetry tags directly beneath the command output.
3. **Debrief Impact Card ([`DebriefScreen.tsx`](file:///d:/Game/src/components/screens/DebriefScreen.tsx))**:
   - Quantifies total heat mitigated, compute seconds saved, and automated assists provided during the operation.
   - Warns players if they have unspent skill points ready to allocate.
