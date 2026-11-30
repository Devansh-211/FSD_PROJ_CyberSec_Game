# PHANTOM // OS — Solving Process Architecture & Engine Analysis

This document provides a comprehensive technical analysis of the **Solving Process** within **PHANTOM // OS**. It explains both the mathematical/formal verification that guarantees 100% winnability across procedural operations and the runtime mechanisms that guide the player from initial reconnaissance to crown jewel exfiltration.

---

## 1. Executive Summary & Dual-Paradigm Architecture

The solving process in **PHANTOM // OS** operates across two complementary layers:

1. **The Formal Verification Layer (Offline/Engine)**: Before an operation is presented to the player, the procedural generation pipeline constructs a reachability Directed Acyclic Graph (DAG) and executes an automated solver to mathematically prove that the operation has an unblocked, valid critical path that finishes below operational detection thresholds.
2. **The Runtime Gameplay Layer (Player/Interactive)**: During active play, the player navigates the target network using realistic red-team commands. The system evaluates commands against hardware capabilities, updates operational state (hosts, facts, credentials, detection), and dynamically computes contextual guidance via the Mission Compass without soft-locking or spoiling solutions.

```
                      +---------------------------------------+
                      |       Seed String (e.g. PH-ACT1-CH01) |
                      +---------------------------------------+
                                          |
                                          v
                      +---------------------------------------+
                      |  SkeletonBuilder (Procedural Engine)  |
                      |  - Company & Subnet Topology          |
                      |  - Services, Filesystem, NPCs, Creds  |
                      +---------------------------------------+
                                          |
                                          v
                      +---------------------------------------+
                      |   SkeletonValidator & Built-in Solver |
                      |  - IP Uniqueness & Reachability DAG   |
                      |  - Crown Jewel Invariant Validation   |
                      |  - Minimum-Action Heat Budget Check   |
                      +---------------------------------------+
                                          | [Passed: 100% Winnable]
                                          v
                      +---------------------------------------+
                      |           Active Operation            |
                      +---------------------------------------+
                                          |
               +--------------------------+--------------------------+
               |                                                     |
               v                                                     v
+-------------------------------+             +-------------------------------+
|  Hardware Capability Engine   |             |   Player Command Routing      |
|  - 6-Slot Rig Ladder (T1-T5)  | <=========> |   - Terminal Command Router   |
|  - Weakest-Link Tier Calc     |   [Gating   |   - Discovery / Compromise    |
|  - Modifier Pipeline (Cap40%) |   & Timing] |   - Detection & Noise Calc    |
+-------------------------------+             +-------------------------------+
               |                                                     |
               v                                                     v
+-------------------------------+             +-------------------------------+
|  Adversary Reaction Engine    |             |    Mission Compass System     |
|  - Sentinel Attack Memory     | <=========> |   - Kill-Chain Breadcrumbs    |
|  - 3-Repeat Counter-Rules     |   [Feedback |   - Context-Aware Next Ideas  |
|  - Multi-Channel Detection    |    & Heat]  |   - 4-Tier Help Ladder        |
+-------------------------------+             +-------------------------------+
```

---

## 2. Formal Solvability & Automated Validation Engine

Every operation in PHANTOM // OS—whether part of the 20-Chapter Linear Campaign or procedural freelance contracts—is constructed by [`SkeletonBuilder`](file:///d:/Game/src/engine/skeleton.ts) and verified by [`SkeletonValidator`](file:///d:/Game/src/engine/validator.ts).

### 2.1 Deterministic Procedural Derivation

Operations are derived from pseudo-random seeds using a linear congruential generator ([`SeededRandom`](file:///d:/Game/src/engine/prng.ts)). Given identical seed strings and difficulty tiers, the generated network topology, credentials, virtual filesystem files, and service banners are 100% deterministic and reproducible offline without external API dependencies.

### 2.2 Reachability Directed Acyclic Graph (DAG)

The network topology is structured as a strict progression hierarchy across four isolated subnets:

```
[Perimeter DMZ: 10.0.X.1/24] ===> Gateway Host (OpenSSH, Nginx HTTP/HTTPS)
             |
             | (SSH Tunnel / Proxy Pivot)
             v
[Corporate Subnet: 10.0.X.2/24] ===> Internal App Server (Node.js API, DB Bridge)
             |
             | (Internal Segment Pivot)
             v
[Workstation Subnet: 10.0.X.3/24] ===> Operator/Dev Workstations & Mail Relays
             |
             | (Lateral Movement / Credential Relay)
             v
[Secure Vault / Cloud Enclave: 10.0.X.4/24] ===> Crown Jewel Database / Domain Controller
```

### 2.3 Solvability Invariants Enforced by `SkeletonValidator`

The automated solver in [`validator.ts`](file:///d:/Game/src/engine/validator.ts) tests every skeleton against six invariants:

1. **IP Uniqueness Invariant**: No two hosts in the target enterprise share an IP address.
2. **Crown Jewel Reachability Invariant**: Exactly one host is flagged as `isCrownJewel: true`, and at least one objective targets that crown jewel.
3. **Pivot Hierarchy Invariant**: Every host with a `pivotSourceId` references a valid, reachable ancestor host. Circular pivot dependencies are mathematically impossible.
4. **Port & Service Invariant**: Every host exposes at least one valid listening TCP service, with zero duplicate port allocations per host.
5. **Technique Alignment Invariant**: Every technique listed on the operation's `criticalPath` exists in the authoritative MITRE ATT&CK technique catalog ([`techniques.ts`](file:///d:/Game/src/engine/techniques.ts)).
6. **Theoretical Heat Headroom Solver**: The solver simulates the accumulated noise along the minimal critical path:
   $$\text{Heat}_{\text{simulated}} = \text{BaseHeat} + \sum_{t \in \text{CriticalPath}} (\text{Noise}_{\text{net}}(t) + \text{Noise}_{\text{host}}(t) + \text{Noise}_{\text{web}}(t))$$
   The solver verifies that the critical path can be traversed within safe operational detection thresholds without triggering an unavoidable OPSEC burn.

---

## 3. The Runtime Player Solving Loop

When an operation starts, the player interacts through the terminal interface. The runtime solving process follows a strict sequential pipeline:

```
[User Input / Next Idea Click]
               |
               v
  1. GATING CHECK ([commandGate.ts](file:///d:/Game/src/engine/modifiers/commandGate.ts))
     - Does player's Rig meet minimum hardware tier for command?
     - Are required session slots / RAM available?
     - Has the command exceeded wordlist size or port sweep limits?
               |
               | (Pass)
               v
  2. SENTINEL TECHNIQUE CHECK ([sentinelMemory.ts](file:///d:/Game/src/engine/campaign/sentinelMemory.ts))
     - Has player repeated this technique >= 3 times?
     - If so, apply counter-rule heat penalty multiplier (1.5x - 2.5x).
               |
               v
  3. COMMAND ROUTING & EXECUTION ([commandRouter.ts](file:///d:/Game/src/engine/commandRouter.ts))
     - Parse binary and flags (`nmap`, `curl`, `hashcat`, `ssh`, etc.)
     - Execute logic against virtual filesystem, service ports, and host state.
     - Calculate applied execution duration and noise scaled by modifiers.
               |
               v
  4. STATE RECONCILIATION ([useGameStore.ts](file:///d:/Game/src/store/gameStore.ts))
     - Add discovered facts (`discoverFact`)
     - Mark compromised hosts (`compromiseHost`)
     - Add cracked credentials (`crackCredential`)
     - Complete matched objectives (`completeObjective`)
     - Increment detection heat per channel (`updateDetection`)
               |
               v
  5. UI ORIENTATION UPDATE ([MissionCompass.tsx](file:///d:/Game/src/components/workspace/MissionCompass.tsx))
     - Recompute active Kill-Chain stage ([compassLogic.ts](file:///d:/Game/src/engine/compassLogic.ts))
     - Update primary Goal banner
     - Re-derive dynamic "Next Ideas" chips
     - Animate topology graph nodes & attack path edges ([NetworkGraph.tsx](file:///d:/Game/src/components/network/NetworkGraph.tsx))
```

### 3.1 The Five MITRE ATT&CK Solving Stages

Every contract requires completing five distinct kill-chain phases:

```
+---------------+     +---------------+     +---------------+     +---------------+     +---------------+
|  1. RECON     | --> |  2. ACCESS    | --> |  3. EXPLORE   | --> |   4. CLIMB    | --> | 5. OBJECTIVE  |
| (Discovery)   |     | (Foothold)    |     | (Lateral Mov) |     | (PrivEsc)     |     | (Exfiltrate)  |
+---------------+     +---------------+     +---------------+     +---------------+     +---------------+
```

1. **Reconnaissance (`recon`)**:
   - Commands: `nmap <target>`, `curl <url>`, `whois`, `dig`, `nc -zv`.
   - Objective: Discover IP ranges, open listening ports, and web banners.
2. **Initial Access & Foothold (`access`)**:
   - Commands: `cat notes.txt`, `grep -i password`, `hashcat -m 0 hashes.txt`, `ssh user@host`.
   - Objective: Recover credentials from staging files or crack password hashes to gain a low-privilege shell.
3. **Exploration & Lateral Movement (`explore`)**:
   - Commands: `proxychains`, `nmap` across internal subnets, BloodHound graph pathfinding.
   - Objective: Pivot through the gateway host into internal subnets to discover protected application and database nodes.
4. **Privilege Escalation (`climb`)**:
   - Commands: `sudo -l`, `find / -perm -4000`, `GetUserSPNs.py`, memory token inspection.
   - Objective: Escalate privileges from standard user to `root` or `Domain Admin`.
5. **Objective & Exfiltration (`objective`)**:
   - Commands: `cat /root/flag.txt`, database extraction, DCSync password hash dump.
   - Objective: Secure the Crown Jewel, capture cryptographic evidence, and extract proof of victory.

---

## 4. The Orientation & Guidance Engine

To ensure players never experience frustrating dead-ends while maintaining authentic hands-on problem-solving, PHANTOM // OS provides a non-intrusive three-tier assistance system.

### 4.1 Pure Compass Logic (`compassLogic.ts`)

The [`deriveNextIdeas`](file:///d:/Game/src/engine/compassLogic.ts) engine derives tactical suggestions strictly from the **current unmet objective** and **known player facts**:

- **No Premature Spoilers**: A player will never be suggested an SSH login command until the required credential fact has been explicitly discovered.
- **Dynamic Context Adaptation**: Once a service is scanned, the suggestions dynamically morph from discovery commands (`nmap`) to enumeration commands (`curl`, `nc`).
- **One-Click Execution**: Clicking any "Next Idea" chip dispatches a custom event (`phantom:terminal-input`) directly into the active terminal instance, echoing the command and displaying the resulting telemetry output.

### 4.2 Progressive 4-Tier Help Ladder

When a player requests assistance (via `Ctrl+H` or the "STUCK?" button in the HUD), [`HelpLadderModal.tsx`](file:///d:/Game/src/components/modals/HelpLadderModal.tsx) provides four progressively explicit layers of guidance:

| Tier | Type | Content Provided |
| :--- | :--- | :--- |
| **Tier 1** | Conceptual Subtlety | High-level tactical direction (e.g., *"Have you checked listening services on the internal subnet?"*) |
| **Tier 2** | Methodological Directive | Identifies specific tool category and target host without exact syntax. |
| **Tier 3** | Exact Command Template | Full syntax with highlighted target parameters and flags. |
| **Tier 4** | Automated Execution | Single-click execution with detailed step-by-step post-mortem analysis. |

---

## 5. Hardware Progression as a Solving Lever

A core pillar of the game is that **hardware capabilities directly gate and reshape the solving process**. Player stats are not arbitrary numbers; they dictate what the player can physically attempt.

```
+---------------------------------------------------------------------------------------------------------+
|                                  RIG HARDWARE CAPABILITY MATRIX                                         |
+----------+------------+------------+---------------+------------+--------------+-----------+------------+
| Rig Tier | CPU Jobs   | Pathfinder | GPU CrackRate | RAM Sockets| Graph Nodes  | Uplink BW | Cloak Hops |
+----------+------------+------------+---------------+------------+--------------+-----------+------------+
| Tier 1   | 1 Slot     | Off (0)    | 1x Baseline   | 1 Session  | 12 Nodes     | 100 ports | 0 Hops     |
| Tier 2   | 1 Slot     | Off (0)    | 6x Speed      | 2 Sessions | 30 Nodes     | 1k ports  | 1 Hop      |
| Tier 3   | 2 Slots    | Basic (1)  | 40x Speed     | 3 Sessions | 80 Nodes     | 10k ports | 2 Hops     |
| Tier 4   | 3 Slots    | Full (2)   | 250x Speed    | 5 Sessions | 200 Nodes    | Full 65k  | 3 Hops     |
| Tier 5   | 4 Slots    | Full+ (3)  | 1500x Speed   | 8 Sessions | Unlimited    | Full 65k  | 5 Hops     |
+----------+------------+------------+---------------+------------+--------------+-----------+------------+
```

### 5.1 System Bottlenecks & Gating

- **CPU & Background Compute**: The CPU controls the background cracking queue ([`jobsQueue.ts`](file:///d:/Game/src/engine/rig/jobsQueue.ts)). Complex dictionary attacks run asynchronously, occupying physical CPU job slots while the player executes live reconnaissance in the terminal.
- **GPU & Cracking Deadlines**: Operations feature par time limits. A Tier 1 GPU attempting a heavy WPA2 or SHA-512 hash list will timeout before completion, forcing the player to earn credits in freelance gigs to upgrade their GPU.
- **RAM & Multi-Session Pivoting**: Higher-tier operations require maintaining multiple concurrent SSH tunnels across isolated VPC segments. A rig with insufficient RAM cannot bridge multi-subnet peerings.
- **Uplink & Network Scanning**: Uplink bandwidth determines scan port caps. Low-tier uplinks can only scan top 100 ports; high-port services (e.g. port 8080 or 8443) remain invisible until uplink hardware is upgraded.

### 5.2 Contract Gating & Stretch Penalties

Before launching an operation, [`contractGating.ts`](file:///d:/Game/src/engine/campaign/contractGating.ts) compares the player's weakest-link rig tier against the contract's required tier:

- **Match ($\text{RigTier} \ge \text{ReqTier}$)**: Full operational clearance.
- **Stretch ($\text{RigTier} = \text{ReqTier} - 1$)**: High-risk engagement. Par time is reduced by **25%** and adversary detection heat accumulation is increased by **+30%**.
- **Locked ($\text{RigTier} < \text{ReqTier} - 1$)**: Strictly blocked. The Debrief engine provides a diagnostic attribution card indicating the exact hardware bottleneck (e.g., *"Insufficient GPU: Cracking rate too low for target cipher"*).

---

## 6. Adversary Dynamics & Sentinel Memory

Solving is an adversarial dialogue. The target SOC and Sentinel engine actively analyze the player's behavior:

### 6.1 Multi-Channel Detection Telemetry

Every offensive tool generates noise across four distinct channels:

1. **Network Heat**: Generated by aggressive port sweeps (`nmap -p-`, SYN scans).
2. **Host Heat**: Generated by process execution, privilege escalation, and SUID checks.
3. **Web Heat**: Generated by rapid HTTP endpoint fuzzing and SQL injection probes.
4. **Identity Heat**: Generated by Kerberoasting ticket requests and password spraying.

### 6.2 Sentinel Memory & Adaptive Counter-Rules

[`sentinelMemory.ts`](file:///d:/Game/src/engine/campaign/sentinelMemory.ts) maintains persistent memory across engagements:

- **Repetition Tracking**: The adversary monitors MITRE ATT&CK technique IDs used by the player.
- **Counter-Rule Synthesis**: When a technique is used **3 or more times**, Sentinel synthesizes an active counter-rule (e.g., automated firewall blocks, canary account tripwires, or EDR process memory inspection).
- **Noise Escalation**: Subsequent executions of counter-ruled techniques suffer a **1.5x to 2.5x heat penalty**, forcing players to diversify their offensive methodology rather than spamming identical toolchains.

---

## 7. Dual-Hat Defensive Solving (Chapters 18 & 19)

In Act 5, the solving process flips from offensive exploitation to defensive incident response. Built in [`blueTeamEngine.ts`](file:///d:/Game/src/engine/campaign/blueTeamEngine.ts), the player must remediate live adversary intrusion vectors before exfiltration reaches 100%:

```
[Adversary Intrusion Incident Detected]
                  |
    +-------------+-------------+-------------+-------------+
    |                           |                           |
    v                           v                           v
 [PATCH]                     [ISOLATE]                   [REVOKE]                    [BLOCK]
Vulnerability Hotfix       Sever Host Network       Invalidate Compromised      Blackhole External
(e.g., CVE-2024-SQL)       (e.g., Jumpbox Pivot)    Credentials / Tokens        C2 IP at Firewall
```

The Blue Team engine evaluates Mean Time to Remediate (MTTR), penalizes incorrect actions, and declares total threat containment once all active vectors are neutralized.

---

## 8. Zero Soft-Lock Proof & Economic Guarantee

To guarantee that a player can never become permanently stuck or unable to afford required hardware upgrades:

1. **Freelance Gigs Safety Floor**: Five always-available freelance micro-gigs ([`gigs.ts`](file:///d:/Game/src/data/gigs.ts)) provide continuous income. Even after multiple completions, payouts never drop below a **50% safety floor** (minimum 50–140 CR per gig).
2. **Salvage Trade-Ins**: The Hardware Bazaar ([`BazaarScreen.tsx`](file:///d:/Game/src/components/screens/BazaarScreen.tsx)) guarantees a **60% trade-in salvage value** for all replaced hardware subsystems.
3. **Refurbished Marketplace**: Players short on credits can purchase Refurbished components at a **30% discount**, enabling early tier advancement.
4. **Formal Economic Simulation**: The balance simulator ([`economyBalanceSimulator.test.ts`](file:///d:/Game/src/engine/campaign/__tests__/economyBalanceSimulator.test.ts)) mathematically proves that a player starting with 0 credits and stock Tier 1 hardware can traverse all 20 campaign chapters and reach a full Tier 5 Phantom Rig without hitting an economic dead-end.

---

## 9. Architectural File Index

| Component | File Path | Architectural Responsibility |
| :--- | :--- | :--- |
| **Skeleton Builder** | [`src/engine/skeleton.ts`](file:///d:/Game/src/engine/skeleton.ts) | Procedural DAG generation, virtual filesystem, and critical paths |
| **Validator & Solver** | [`src/engine/validator.ts`](file:///d:/Game/src/engine/validator.ts) | Automated solvability verification, IP uniqueness, and heat budget checks |
| **Command Router** | [`src/engine/commandRouter.ts`](file:///d:/Game/src/engine/commandRouter.ts) | Central command execution, noise calculation, and state emission |
| **Modifier Engine** | [`src/engine/modifiers/modifierEngine.ts`](file:///d:/Game/src/engine/modifiers/modifierEngine.ts) | Pure memoized pipeline calculating hardware/skill modifiers |
| **Command Gate** | [`src/engine/modifiers/commandGate.ts`](file:///d:/Game/src/engine/modifiers/commandGate.ts) | Hardware tier validation and capability gating per command |
| **Compass Logic** | [`src/engine/compassLogic.ts`](file:///d:/Game/src/engine/compassLogic.ts) | Pure derivation of kill-chain phase, active goal, and Next Ideas |
| **Mission Compass HUD** | [`src/components/workspace/MissionCompass.tsx`](file:///d:/Game/src/components/workspace/MissionCompass.tsx) | Live orientation banner, clickable idea chips, and intel ticker |
| **Topology Graph** | [`src/components/network/NetworkGraph.tsx`](file:///d:/Game/src/components/network/NetworkGraph.tsx) | Interactive Active Directory attack path graph with auto-fit centering |
| **Sentinel Memory** | [`src/engine/campaign/sentinelMemory.ts`](file:///d:/Game/src/engine/campaign/sentinelMemory.ts) | Adversary technique tracking and adaptive counter-rule generation |
| **Blue Team Engine** | [`src/engine/campaign/blueTeamEngine.ts`](file:///d:/Game/src/engine/campaign/blueTeamEngine.ts) | Dual-hat defensive incident remediation and threat containment |
| **Economic Ladder** | [`src/data/rigLadder.ts`](file:///d:/Game/src/data/rigLadder.ts) | 6-slot hardware subsystem stats, conditions, and trade-in constants |
| **Campaign Registry** | [`src/data/campaign/index.ts`](file:///d:/Game/src/data/campaign/index.ts) | Complete 20-chapter story mode dataset across 5 linear acts |
| **Balance Simulator** | [`src/engine/campaign/__tests__/economyBalanceSimulator.test.ts`](file:///d:/Game/src/engine/campaign/__tests__/economyBalanceSimulator.test.ts) | Automated unit test verifying linear progression and zero soft-locks |
| **Simulation Clock** | [`src/data/timing.ts`](file:///d:/Game/src/data/timing.ts) | Deterministic sim clock, configurable scale (1s:10s), speed multipliers |
| **Crack Engine** | [`src/engine/rig/crackEngine.ts`](file:///d:/Game/src/engine/rig/crackEngine.ts) | Real-time hashcat duration physics, wordlist exhaustion, and rule permutations |
| **Compute Jobs Queue** | [`src/engine/rig/jobsQueue.ts`](file:///d:/Game/src/engine/rig/jobsQueue.ts) | Multi-core background job concurrency, cancellation, and deadline threat alerts |
| **Social Timeline Engine**| [`src/engine/socialTimelineEngine.ts`](file:///d:/Game/src/engine/socialTimelineEngine.ts) | Staged spearphishing progression, NPC susceptibility, and SOC report race physics |
| **Stage 1 Foundations** | [`src/engine/__tests__/stage1_foundations.test.ts`](file:///d:/Game/src/engine/__tests__/stage1_foundations.test.ts) | Automated test suite verifying atomic Dexie writes, sim clock, and skills sync |
| **Stage 2 Time Suite** | [`src/engine/__tests__/stage2_time_system.test.ts`](file:///d:/Game/src/engine/__tests__/stage2_time_system.test.ts) | Automated test suite proving GPU physics, jobs queue concurrency, and Time Feasibility Invariant |
| **Skills Wiring Spec** | [`docs/SKILLS_WIRING.md`](file:///d:/Game/docs/SKILLS_WIRING.md) | Authoritative node-to-runtime matrix mapping skill modifiers to engine commands |
| **Active Skills Strip** | [`src/components/workspace/ActiveSkillsStrip.tsx`](file:///d:/Game/src/components/workspace/ActiveSkillsStrip.tsx) | Live HUD chip strip displaying active operational skills and stat bonuses |
| **Stage 3 Skills Suite** | [`src/engine/__tests__/stage3_skills.test.ts`](file:///d:/Game/src/engine/__tests__/stage3_skills.test.ts) | Automated test suite proving zero placebo skills, terminal telemetry, and respec math |

---

## 10. Phase 1 Analysis: State Unification, Injectable Timing & Memoization Integrity

Phase 1 addressed foundational design flaws identified during the initial code and architecture audit: decoupled persistence stores causing state loss, non-functional skill modifiers due to improper pipeline execution ordering, and missing simulated time semantics.

### 10.1 Root Cause Diagnosis & Systemic Flaws

Prior to Phase 1, the following critical bugs compromised the core gameplay loop:

1. **State Fragmentation & Dexie Desynchronization**:
   - Hardware purchases in `rigStore` mutated internal Zustand state and debited local wallet credits, but never awaited or persisted updates to Dexie (`db.profiles.update`).
   - Profile reloads or tab navigations discarded purchased hardware components, causing purchased parts to revert to Tier 1 stock while credits remained debited.
   - Skill tree unlocks in `skillTreeStore` only updated local component state, omitting writes to `profileStore.currentProfile.unlockedSkills` and IndexedDB.
2. **Modifier Pipeline Ordering Collapse**:
   - In [`modifierEngine.ts`](file:///d:/Game/src/engine/modifiers/modifierEngine.ts), the capability computation accumulated all modifiers and applied `set` operations at the very end.
   - Because hardware baseline capabilities (e.g. CPU compute speed, GPU hash rate, network NIC bandwidth) were represented as `op: 'set'`, they executed *after* skill `mult` and `add` operations, completely overwriting and wiping out all skill tree bonuses (rendering skills 100% cosmetic).
3. **Absence of Real Time Mechanics**:
   - Hash cracking (`hashcat`, `crack`) and reconnaissance commands resolved instantaneously in a single tick.
   - Durations defined on contracts were strictly decorative metadata, leading to lack of pacing and eliminating the tactical trade-off between loud fast attacks and quiet slow attacks.

---

### 10.2 Single Source of Truth & Atomic Dexie Transactions

Phase 1 established unified transactional integrity across `profileStore`, `rigStore`, and Dexie IndexedDB:

- **Asynchronous Atomic Operations**: Both [`buyPart`](file:///d:/Game/src/store/rigStore.ts) and [`sellPart`](file:///d:/Game/src/store/rigStore.ts) were rewritten as asynchronous atomic methods:
  ```typescript
  // Transaction sequence enforced in useRigStore
  1. Validate player balance >= part price (adjusted for condition: New / Refurb / Damaged)
  2. Debit wallet credits in profileStore
  3. Transfer component to inventory / auto-equip if slot empty or superior
  4. Deduct quantity from marketStock in rigStore
  5. Commit state: await db.profiles.update(profileId, { credits, rig, inventory })
  6. Return transaction receipt { success: true, updatedCredits, equippedPart }
  ```
- **Deterministic Stock Rotation**: Market stock replenishment was detached from ungrounded timers and tied directly to operational completions:
  - Invoking `completeOperation()` in [`gameStore.ts`](file:///d:/Game/src/store/gameStore.ts) seeds a deterministic grey-market stock refresh via `rotateMarketStock(seed)`.
  - Guarantees fresh Refurbished and New inventory appears across all 6 slots post-mission.

---

### 10.3 Injectable Simulation Clock (`src/data/timing.ts`)

Phase 1 introduced a dedicated, deterministic simulation clock ([`SimClock`](file:///d:/Game/src/data/timing.ts)) designed for background compute queues and reproducible automated testing:

- **Sim-to-Real Ratio**: Standard scale is fixed at **1 real second = 10 sim seconds** ($10\times$ temporal density).
- **Time Controls**: Provides pause/resume toggles and speed presets:
  - $1\times$ (Standard Ops: $1\text{s real} = 10\text{s sim}$)
  - $4\times$ (Fast Compute: $1\text{s real} = 40\text{s sim}$)
  - $16\times$ (Time Warp: $1\text{s real} = 160\text{s sim}$)
- **Deterministic Stepper**: The `advanceTime(seconds: number)` interface allows automated test suites and background queue workers to advance simulation time deterministically without `setTimeout` flakiness.

---

### 10.4 Modifier Pipeline Ordering & Invalidation Integrity

The modifier calculation engine in [`modifierEngine.ts`](file:///d:/Game/src/engine/modifiers/modifierEngine.ts) and capability accessor in [`capabilities.ts`](file:///d:/Game/src/engine/modifiers/capabilities.ts) were re-architected to guarantee that skills mathematically alter gameplay:

1. **Phase 1: Hardware Baseline Sets**: Hardware components apply `op: 'set'` to define the physical platform baseline (e.g. GPU T1 baseline `crackRate = 1.0`, T3 baseline `crackRate = 6.0`).
2. **Phase 2: Additive Skill Modifiers**: Flat skill bonuses (`op: 'add'`) apply to baseline values.
3. **Phase 3: Multiplicative Skill Modifiers**: Percentage multipliers (`op: 'mult'`) scale the accumulated baseline (e.g. `crackRate * 1.35` from Cryptanalysis II). Reductions are mathematically floored at **40% minimum** to prevent accidental zero-division or soft-locking.
4. **Phase 4: Contextual Overrides**: Active external overrides (e.g. EMP blast debuffs, active firewall lockouts) apply last.
5. **Cache Key Composite Invalidation**: Pure memoization caches evaluate a composite key:
   $$\text{Key} = \text{RigVersions}[\text{cpu}, \text{gpu}, \text{ram}, \text{nic}, \text{drive}, \text{cooler}] + \text{Sorted}(\text{UnlockedSkillIDs}) + \text{ArsenalIDs}$$
   Ensuring any hardware purchase or skill node unlock immediately invalidates stale capability caches.

---

### 10.5 Empirical Validation & Test Coverage

Phase 1 implementation was validated through an automated Vitest regression test suite: [`src/engine/__tests__/stage1_foundations.test.ts`](file:///d:/Game/src/engine/__tests__/stage1_foundations.test.ts):

| Test Case | System Under Test | Verification Criteria | Status |
| :--- | :--- | :--- | :--- |
| **Atomic Hardware Buy** | `useRigStore.buyPart` + Dexie | Wallet debited, part equipped, market stock reduced, Dexie updated | **PASSED** |
| **SimClock Stepper** | `SimClock.advanceTime` | Deterministic sim elapsed seconds match stepped delta; speed multipliers preserved | **PASSED** |
| **Skill Unlocks Sync** | `useSkillTreeStore` + Dexie | Unlocking node mutates profile store and persists to Dexie `unlockedSkills` array | **PASSED** |
| **Modifier Pipeline Order**| `calculateModifiedCapabilities` | Hardware establishes baseline; skill multipliers multiply baseline rather than getting overwritten | **PASSED** |
| **Cache Key Invalidation** | `getActiveCapabilities` | Upgrading GPU or unlocking skill immediately returns new crack rate without cache staleness | **PASSED** |

**Phase 1 Gate Status**: **ALL 5 FOUNDATIONAL TESTS PASSED** (24 total test suites, 127 total tests passing, `tsc --noEmit` clean).

---

## 11. Phase 2 Analysis: Deterministic Time Simulation, Background Compute & Time Feasibility (D3)

Phase 2 overhauled the temporal physics of PHANTOM // OS. It eliminated cosmetic instant execution, introducing authentic multi-second hash cracking durations, asynchronous compute queues, staged social engineering timelines, live UI deadline tracking, and an automated mathematical invariant ensuring zero unwinnable time limits.

### 11.1 Problem Diagnosis & Temporal Realism Deficit

In the pre-Phase 2 engine, operational timing was purely cosmetic:
1. **Instantaneous Execution**: Hash cracking (`hashcat`, `crack`, `john`) and social engineering attacks resolved in a single synchronous tick, detaching the game from authentic red-team tactical pacing.
2. **Missing Concurrency**: Players could not background long-running compute jobs to continue interactive terminal reconnaissance, forcing a false choice between artificial blocking or instant answers.
3. **Absence of Wordlist Exhaustion**: Any hash submitted with any dictionary cracked immediately, ignoring password entropy, dictionary sizes, and rule permutations.
4. **Unvalidated Deadlines**: Mission par times were arbitrary numbers with no mathematical guarantee that an operation was humanly solvable within the allocated duration.

---

### 11.2 Hashcat & John Real-Time Cracking Physics (`src/engine/rig/crackEngine.ts`)

The new cracking engine introduces deterministic physics grounded in hardware capabilities and cryptographic complexity:

- **GPU Hash Rate Scaling**: Base cracking time is inversely proportional to the rig's GPU tier:
  $$t_{\text{crack}} = \max\left(3.0, \frac{t_{\text{base}}(\text{hashType})}{\text{crackRate}_{\text{GPU}} \times \text{skillMult}} \times M_{\text{wordlist}} \times M_{\text{rules}}\right)$$
  - **Tier 1 GPU** (`crackRate: 1.0`): NTLM crack requires **30s sim time**.
  - **Tier 3 GPU** (`crackRate: 6.0`): NTLM crack completes in **5s sim time** ($6\times$ throughput).
  - **Tier 5 Cluster** (`crackRate: 16.0`): NTLM crack hits the minimum physical floor of **3s sim time**.
- **Wordlist Multipliers**:
  - `rockyou.txt`: $1.2\times$ compute duration (14M entries).
  - `top1000.txt`: $0.6\times$ duration (fast, lightweight).
  - `osint.txt`: $0.9\times$ duration (targeted reconnaissance list).
  - Rule Permutations (`-r`): Adds a $2.5\times$ compute time expansion factor representing combinatorial mangling.
- **Wordlist Exhaustion & Educational Feedback**: When targeting complex administrative passwords (e.g. `Summer2026!Vault#Secret`) with truncated lists like `top1000.txt`, the engine returns `Status: Exhausted` alongside an educational `[EXHAUSTION NOTICE]` guiding the player toward targeted OSINT harvesting or rule mutations.
- **Terminal Integration & Backgrounding**:
  - Supports `-b`, `--background`, and trailing `&` syntax: `hashcat -m 1000 hashes.ntlm rockyou.txt &`
  - Keyboard shortcut: Pressing `Ctrl+B` immediately backgrounds any currently executing foreground process.
  - Job management commands: `jobs` (list active tasks), `fg <id>` (bring to foreground), and `kill <id>` (terminate compute task).

---

### 11.3 Staged Phishing Timeline & Report Race Physics (`src/engine/socialTimelineEngine.ts`)

Spearphishing campaigns in the Social Engineering Studio ([`SocialStudioSuite.tsx`](file:///d:/Game/src/components/suites/SocialStudioSuite.tsx)) now advance through an authentic 4-stage lifecycle:

```
[Sent] ===> [Delivered] ===> [Opened] ===> [Harvested / Credential Extraction]
   |             |              |
   |             |              +--------> [Reported to SOC / Burn Alert]
```

- **Target Profiling & Susceptibility**:
  - NPC technical literacy, stress levels, and authority bias dictate open and click probabilities.
  - Pretext relevance (e.g. DevOps MFA reset sent during a Kubernetes outage window) slashes click latency by up to 60%.
- **The SOC Report Race**:
  - Every opened payload initiates a race condition between user click-through and internal incident reporting.
  - High-literacy targets who spot spoofing discrepancies trigger a SOC report event, burning the player's sending domain and ratcheting up email detection heat.
- **Cascading Tick Engine**: Discrete time steps (e.g. $+15\text{s}$ or $+60\text{s}$ fast-forward via `SimClock`) cleanly cascade across all intermediate milestones without skipped events.

---

### 11.4 Asynchronous Background Compute Queue (`src/engine/rig/jobsQueue.ts`)

The background job queue manages multi-process compute tasks:

- **State Machine**: Jobs transition through strictly typed states:
  $$\text{queued} \longrightarrow \text{running} \longrightarrow \text{done} \mid \text{failed} \mid \text{cancelled}$$
- **Hardware-Enforced Concurrency**: Maximum concurrent running jobs is bounded by the rig's CPU core count (`jobSlots`). Excess jobs wait in `queued` state and automatically promote when active tasks complete.
- **Deadline Threat Analysis**: Whenever a compute job is submitted, the queue calculates the delta between expected completion time and remaining mission par time. If $t_{\text{job}} > t_{\text{remaining}}$, the terminal displays a prominent warning: `[WARNING: Job duration exceeds remaining operation deadline]`.
- **Reactive Pub-Sub**: The queue notifies UI panels and terminal listeners immediately on state changes, streaming progress percentages and automatically syncing cracked credentials to `gameStore`.

---

### 11.5 Telemetry & Interface Integration

All temporal mechanics are exposed through reactive UI components:

1. **Jobs Pane (`src/components/dock/panels/JobsPane.tsx`)**:
   - Live CPU slot utilization meters ($N/M$ cores active).
   - Real-time animated progress bars and cancellation (`killJob`) controls.
   - Bottleneck Badges ("Why does this take time?"): Educational tooltip detailing whether CPU clock speed, GPU hash rate, or wordlist size is the primary performance limiter.
   - Interactive `SimClock` controls ($1\times, 4\times, 16\times$, pause, $+15\text{s}, +60\text{s}$).
2. **Telemetry Bar (`src/components/layout/TelemetryBar.tsx`)**:
   - Live mission deadline countdown.
   - Dynamic threshold alerts: Amber warning below $25\%$ par time, pulsating crimson alarm below $10\%$.
   - Overtime Soft-Fail Penalties: Operations continuing past the deadline incur an accelerating detection heat penalty rather than an instant hard game-over.
3. **Terminal Pane (`src/components/dock/panels/TerminalPane.tsx`)**:
   - `Ctrl+B` keybinding for seamless backgrounding.
   - Tab completion for `jobs`, `fg`, and `kill`.
   - Autonomous background completion toasts updating credentials without interrupting active commands.

---

### 11.6 The Time Feasibility Invariant ($\text{TimeRatio} \le 0.70$)

To mathematically guarantee that no operation generated by the procedural engine or campaign designer is unwinnable due to unfair timing constraints, [`SkeletonValidator`](file:///d:/Game/src/engine/validator.ts) enforces the **Time Feasibility Invariant**:

$$\text{TimeRatio} = \frac{\sum_{t \in \text{CriticalPath}} \text{Duration}_{\text{min}}(t, \text{RequiredRigTier})}{\text{OperationParTime}} \le 0.70$$

- **Mathematical Proof**: The minimal critical path time—including reconnaissance sweeps, SSH handshakes, hashcat dictionary attacks, and database queries executed with the required hardware tier—must never exceed **70% of the operation's total deadline**.
- **Human Factor Safety Margin**: The remaining $\ge 30\%$ timing headroom guarantees that players have sufficient margin for terminal reading, exploratory enumeration, and tactical decision-making without panic or soft-locking.
- **Empirical Batch Proof**:
  - **100% Pass Across 20 Campaign Chapters**: All 20 chapters in [`ALL_CHAPTERS`](file:///d:/Game/src/data/campaign/index.ts) validate with ratios well within the 0.70 threshold.
  - **100% Pass Across 500 Procedural Seeds**: Automated batch testing across 500 randomized procedural seeds confirmed 0 timing violations (`500/500 passed`).

---

### 11.7 Empirical Verification Matrix

Phase 2 implementation was validated through the automated Vitest test suite: [`src/engine/__tests__/stage2_time_system.test.ts`](file:///d:/Game/src/engine/__tests__/stage2_time_system.test.ts):

| Test Case | System Under Test | Verification Criteria | Status |
| :--- | :--- | :--- | :--- |
| **GPU Scaling Physics** | `CrackEngine.calculateCrackJob` | T1 (30s) > T3 (5s) $\ge$ T5 (3s clamp); GPU telemetry verified | **PASSED** |
| **Deadline Warning** | `JobsQueue.addJob` | Compute job duration > remaining par time generates warning | **PASSED** |
| **Wordlist Exhaustion** | `CrackEngine` + `CommandRouter` | Small dictionary targeting complex password returns `Exhausted` with OSINT note | **PASSED** |
| **Phishing Timeline** | `SocialTimelineEngine` | 4-stage progression (`sent` $\to$ `delivered` $\to$ `opened` $\to$ `complete`); event logs recorded | **PASSED** |
| **CPU Concurrency** | `JobsQueue.advanceTime` | Multi-slot core limits queue excess jobs; auto-starts on slot release; `killJob` works | **PASSED** |
| **Campaign Invariant** | `SkeletonValidator.validateCampaignChapter` | All 20 campaign chapters satisfy $\text{TimeRatio} \le 0.70$ threshold | **PASSED** |
| **500-Seed Batch Invariant**| `SkeletonValidator.testSeedBatch(500)` | 500 consecutive procedural seeds pass with 0 failures | **PASSED** |

**Phase 2 Gate Status**: **ALL 7 STAGE 2 TESTS PASSED** (25 total test suites, 134 total tests passing, `tsc --noEmit` exit code 0).

---

## 12. Phase 3 Analysis: Skills That Really Work & Runtime Feedback (D4)

Phase 3 resolved the "cosmetic skill tree" defect. It bound every node in the skill tree to concrete mathematical modifiers, hooked them into command routing and detection heat calculations, added real-time HUD and debrief visibility, and proved that every unlocked skill mathematically alters gameplay.

### 12.1 The Zero Placebo Invariant

In previous builds, skill unlocks were purely decorative buttons:
1. **Disconnected Execution**: Unlocking a skill node mutated local component state without modifying command routing or detection heat.
2. **Modifier Pipeline Overwrite**: Baseline hardware capabilities were evaluated with `set` operations at the end of the pipeline, completely erasing all previous skill multipliers.
3. **Missing Player Feedback**: Even when a formula changed internally, the player had zero feedback that a skill was actively altering an attack.

Phase 3 established the **Zero Placebo Invariant**: Every single node across all 6 skill branches (`recon`, `identity`, `network`, `social`, `code`, `web`) must produce a measurable numerical delta in runtime capabilities or trigger a distinct tactical capability.

---

### 12.2 Authoritative Wiring Matrix & Mathematical Pipeline

The complete wiring architecture is codified in [`docs/SKILLS_WIRING.md`](file:///d:/Game/docs/SKILLS_WIRING.md):

$$\text{FinalStat} = \min\left(\text{MaxCap}, \max\left(\text{MinFloor}, \left(\text{Base}_{\text{hardware}} + \sum \text{Add}_{\text{skills}}\right) \times \prod \text{Mult}_{\text{skills}} \times \prod \text{Mult}_{\text{arsenal}}\right)\right)$$

Key mathematical guarantees:
- **Sequential Stacking**: Percentage multipliers compound (e.g. Quiet Scanner $0.80 \times$ Living off the Land $0.90 = 0.72\times$, or $-28\%$ detection heat).
- **Hard Safety Floor**: Global noise and execution duration multipliers are clamped at **40% minimum** ($\ge 0.40$) to prevent division-by-zero crashes or infinite invulnerability.
- **Immediate Cache Invalidation**: Unlocking any skill or triggering respec immediately evicts memoized capability cache entries via composite keys:
  $$\text{Key} = \text{RigVersions} + \text{Sorted}(\text{UnlockedSkillIDs}) + \text{ArsenalIDs}$$

---

### 12.3 Concrete Command Hook Points & Terminal Annotations

Skills are hooked directly into command execution in [`CommandRouter.ts`](file:///d:/Game/src/engine/commandRouter.ts):

1. **Reconnaissance (`nmap`)**:
   - `recon_efficient` accelerates scan throughput by $+15\%$ (`scanSpeed: 1.15`), reducing sim duration from 30s to 26s.
   - `recon_quiet_scanner` dampens SYN port sweep noise footprint by $-20\%$ (`noiseMult: 0.80`), dropping emitted heat from 12 to 10.
   - `recon_keystone_blitz` delivers $+50\%$ scan velocity at a $+35\%$ network heat penalty.
   - **Terminal Annotation**: Output prints explicit telemetry: `[*] [skill: Quiet Scanner] noise -20%` and `[*] [skill: Efficient Recon] scan throughput +15%`.
2. **Identity & Cracking (`hashcat`, `crack`, `john`, `GetUserSPNs.py`)**:
   - `identity_rule_crafting` grants $+25\%$ hash rate (`crackRate: 1.25`), reducing NTLM dictionary cracking from 30s to 24s on Tier 1 hardware.
   - `identity_lean_tooling` adds $+1$ simultaneous terminal session slot (`maxSessions: 2`).
   - `identity_kerberoast_pro` optimizes Kerberos ticket extraction and expands wordlists by $+50,000$ entries.
   - **Terminal Annotation**: Output prints `[*] [skill: Kerberos Hunter] Kerberos ticket extraction optimized`.
3. **Network & Pivoting (`whoami`, `ssh`, `cat`, host binaries)**:
   - `network_lotl` (Living off the Land) reduces host behavioral heat by $-10\%$ (`noiseMult: 0.90`).
   - `network_keystone_ghost` chains encrypted onion proxies (`proxyHops: +2`, `noiseMult: 0.80`).
   - **Terminal Annotation**: Host outputs print `[*] [skill: Living off the Land] host detection footprint -10%`.
4. **Social Engineering (`SocialStudioSuite.tsx`)**:
   - `social_graph_reader` adds $+20\%$ baseline spearphishing success probability.
   - `social_pretext_architect` slashes email delivery and open latency by $-30\%$.
   - `social_keystone_spoof` provides $+35\%$ click-through rate at $+25\%$ SOC report alert risk.
5. **Code & Web Application (`curl`, `HelpLadderModal.tsx`)**:
   - `web_parameter_tamper` automates header and parameter fuzzing, annotating `curl` requests.
   - `code_clean_hands` provides a $25\%$ discount on hint costs during stuck states.

---

### 12.4 Backward Compatibility & Legacy Adapters

To ensure legacy profiles saved prior to Phase 3 retain their unlocked capabilities, [`LEGACY_SKILL_MODIFIERS`](file:///d:/Game/src/data/skills/branches.ts) provides seamless adapter translation:
- `recon_passive` $\longrightarrow$ `scanSpeed: 1.15`, `scanPortCap: +100`
- `stealth_proxies` $\longrightarrow$ `noiseMult: 0.75` (-25% network detection heat)
- `wordlist_expansion` $\longrightarrow$ `crackRate: 1.30`, `wordlistSize: +50,000`
- `deep_pretext_generator` $\longrightarrow$ `successBonus: +20`
- `zero_log_footprint` $\longrightarrow$ `noiseMult: 0.60` (-40% host detection heat)

---

### 12.5 UI Visibility: Active Skills Strip & Debrief Impact Card

1. **Active Skills Strip ([`ActiveSkillsStrip.tsx`](file:///d:/Game/src/components/workspace/ActiveSkillsStrip.tsx))**:
   - Pinned above the workspace layout across all active engagements.
   - Renders animated chips with branch color accents, branch icons, and live stat impact badges (e.g. `⚡ Efficient Recon (+15% Scan Speed)`).
   - Live tooltip reveals full skill descriptions and keystone drawbacks.
   - Highlights unspent skill points with an allocation shortcut button.
2. **Debrief Screen Skills Impact Card ([`DebriefScreen.tsx`](file:///d:/Game/src/components/screens/DebriefScreen.tsx))**:
   - Quantifies all active skills utilized during the completed engagement.
   - Explains stealth preserved, compute seconds saved, and operational assist contributions.
   - Alerts the player if they completed the mission with unallocated skill points.

---

### 12.6 Empirical Verification Matrix

Phase 3 implementation was validated through the automated Vitest test suite: [`src/engine/__tests__/stage3_skills.test.ts`](file:///d:/Game/src/engine/__tests__/stage3_skills.test.ts):

| Test Case | System Under Test | Verification Criteria | Status |
| :--- | :--- | :--- | :--- |
| **Skill Metadata & Modifiers** | `SKILL_TREE_V2` | All nodes contain valid IDs, typed modifiers, and non-zero costs | **PASSED** |
| **Recon Speed & Noise** | `CommandRouter.execute('nmap')` | `scanSpeed` accelerates runtime; `recon_quiet_scanner` cuts heat from 12 to 10; annotations present | **PASSED** |
| **Identity Crack Acceleration** | `CrackEngine.calculateCrackJob` | `identity_rule_crafting` reduces crack duration from 30s to 24s; `lean_tooling` adds session | **PASSED** |
| **Network LOTL Noise** | `CommandRouter.execute('whoami')` | `network_lotl` cuts noise by 10%; ghost tunneling adds hops and muffles heat | **PASSED** |
| **Social, Code & Web Skills** | Capabilities pipeline | Success bonus (+20%), hint discount (+25%), and curl parameter tampering verified | **PASSED** |
| **Legacy Skill Adaptation** | `LEGACY_SKILL_MODIFIERS` | Legacy profile skill IDs seamlessly adapt into active modifiers | **PASSED** |
| **Respec Reset & Refund** | `useSkillTreeStore.respecSkills` | Points refunded, unlocked list cleared, capabilities cleanly return to hardware baselines | **PASSED** |

**Phase 3 Gate Status**: **ALL 7 STAGE 3 TESTS PASSED** (26 total test suites, 141 total tests passing, `tsc --noEmit` exit code 0).

---

## 13. Phase 4: Hardware Bazaar Architecture, Bottleneck Diagnostics & Economic Progression (D5, D6)

### 13.1 Root Cause Analysis of Problem 3

The user reported: *"The Hardware Bazaar shows parts that do not update correctly, and it is hard to understand."*

Auditing the pre-existing Bazaar screen revealed several critical architectural deficiencies:
1. **Hidden Weakest-Link Mechanism**: The underlying rig tier was calculated via `Math.min(cpu.tier, gpu.tier, ram.tier, uplink.tier, storage.tier, cloak.tier)`. However, the UI never explained this. A player spending 1,000 CR to buy a Tier 3 GPU while still possessing a Tier 1 Uplink saw their overall Rig Tier remain stuck at Tier 1, creating the perception that the purchase *"did not update"* or failed to apply.
2. **Invisible Stat Comparison**: Market cards displayed raw text descriptions without comparing the prospective component's numerical capabilities against the player's currently installed component. Players could not see how much faster a crack would run, how many more sessions RAM would allow, or how much scan speed Uplink would grant.
3. **Opaque Trade-In Economics**: When replacing an expensive Tier 2 or Tier 3 module, players had to pay 100% of retail price upfront, with the replaced part silently pushed into inventory. If a player had 850 CR and wanted a 1,000 CR part, they could not trade in their 180 CR installed part to offset the price, leading to frustration.
4. **Missing Arsenal Gating Enforcement**: While the UI mentioned that Tier 5 was required for the Arsenal Black Market, the store method `purchaseArsenalItem` in [`src/store/profileStore.ts`](file:///d:/Game/src/store/profileStore.ts) lacked a backend rig tier validation check, creating a desync risk where direct calls bypassed clearance gating.
5. **No Confirmation or Safeguards**: Clicking purchase immediately committed credits without displaying the before-and-after spec impact or whether the transaction resolved an existing bottleneck.

---

### 13.2 Visual 6-Slot Bus & Bottleneck Diagnostics Architecture

Phase 4 redesigned [`src/components/screens/BazaarScreen.tsx`](file:///d:/Game/src/components/screens/BazaarScreen.tsx) with a prominent 6-subsystem architecture chain displayed at the top of the viewport:

```
[ CPU Core ] ── [ GPU Matrix ] ── [ System RAM ] ── [ Optical Uplink ] ── [ Secure Storage ] ── [ Anonymity Cloak ]
   Tier 3            Tier 3            Tier 3              Tier 1*              Tier 3               Tier 3
                                                        ▲ WEAKEST LINK!
                                                  (Bottlenecks Rig to T1)
```

#### The Bottleneck Detection Algorithm
For any active rig configuration $R = \{s_{\text{cpu}}, s_{\text{gpu}}, s_{\text{ram}}, s_{\text{uplink}}, s_{\text{storage}}, s_{\text{cloak}}\}$:
$$\text{RigTier} = \min_{s \in R} \text{tier}(s)$$
$$\text{MaxTier} = \max_{s \in R} \text{tier}(s)$$
$$\text{Bottlenecks} = \{s \in R \mid \text{tier}(s) = \text{RigTier} \land \text{RigTier} < \text{MaxTier}\}$$

- If $\text{Bottlenecks} \neq \emptyset$: The bottleneck slots are highlighted with a glowing red border, an `[⚠️ WEAKEST LINK]` banner, and a diagnostic alert explaining: *"Your Optical Uplink (Tier 1) throttles your entire rig to Tier 1, despite your other components running at Tier 3. Upgrade your Uplink to unlock higher OS capabilities."*
- If $\text{RigTier} = \text{MaxTier} < 5$: The system indicates a **Balanced Architecture**, ready for synchronized advancement.
- If $\text{RigTier} = 5$: The system signals **★ Full Phantom Synchronization**, unlocking the Arsenal Black Market.

---

### 13.3 Dual-State Spec Comparison & Transparent Economics

Each market card now dynamically evaluates its target slot against the currently equipped hardware:

```
SPEC UPGRADE DELTA (Installed vs New)
Hashcat Crack Rate:  1 H/s ➔ 40 H/s  [+39 H/s]
[████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░]
 (Installed: 1 H/s)    (Upgrade Delta: +39 H/s)
```

#### Tunable Economic Parameters
Codified in [`src/data/rigLadder.ts`](file:///d:/Game/src/data/rigLadder.ts):
- **Base Prices**: Tier 1 = ¤0, Tier 2 = ¤300, Tier 3 = ¤1,000, Tier 4 = ¤3,000, Tier 5 = ¤8,000.
- **Condition Multipliers**:
  - `Factory New`: $1.0\times$ base price.
  - `Refurbished`: $0.70\times$ base price ($-30\%$ discount), with a $-5\%$ thermal throttle risk on long jobs.
  - `Prototype`: $1.15\times$ base price ($+15\%$ premium), delivering $+15\%$ raw capability throughput at the cost of $+10\%$ IDS telemetry noise.
- **Trade-In Salvage Ratio**: $60\%$ of base price ($\text{Salvage} = \text{round}(\text{BasePrice} \times 0.60)$).

#### Net Trade-In Cost Formulation
When a player chooses to trade in their currently installed component of tier $T_{\text{old}} > 1$ towards a new component of price $P_{\text{new}}$:
$$V_{\text{trade-in}} = \text{round}(\text{BasePrice}[T_{\text{old}}] \times 0.60)$$
$$C_{\text{net}} = \max(0, P_{\text{new}} - V_{\text{trade-in}})$$

In [`src/store/rigStore.ts`](file:///d:/Game/src/store/rigStore.ts), `buyPart(part, { tradeInInstalled: true, forceInstall: true })` checks against $C_{\text{net}}$ instead of full retail price. A player with ¤850 can now successfully acquire a ¤1,000 Tier 3 module by trading in their ¤300 Tier 2 module ($1000 - 180 = \text{¤}820 \le \text{¤}850$). The old part is salvaged immediately, avoiding inventory clutter.

---

### 13.4 Arsenal Black Market Hard Gate

The Arsenal Black Market provides tactical military modules (8x RTX 4090 Distributed Cluster, Keystroke Injection Implants, Offshore Relays, Cobalt Strike BOFs, EDR Blindspots). In Phase 4, the Rig Tier 5 requirement is enforced at both the UI and store levels:

1. **Store-Level Hard Gate** ([`src/store/profileStore.ts`](file:///d:/Game/src/store/profileStore.ts)):
   ```typescript
   purchaseArsenalItem: async (itemId: string) => {
     const rigTier = useRigStore.getState().currentTier;
     if (rigTier < 5) {
       return {
         success: false,
         message: `Clearance Denied: Arsenal Black Market requires Rig Tier 5 (Phantom Spec). Current: Tier ${rigTier}.`
       };
     }
     // ...
   }
   ```
2. **Adapter-Level Hard Gate** ([`src/engine/modifiers/modifierAdapters.ts`](file:///d:/Game/src/engine/modifiers/modifierAdapters.ts)):
   `arsenalToModifiers(itemIds, rigTier)` returns empty array `[]` whenever `rigTier < 5`. Even if an item ID were artificially injected into a profile record, its modifiers remain completely dormant until the player achieves Rig Tier 5.
3. **UI Gate & Incentivization Banner**: When `currentTier < 5`, the Arsenal Black Market tab shows a classified preview with a progress meter (`T5 Subsystems Synchronized: X/6`), giving players a clear, compelling end-game goal.

---

### 13.5 Empirical Verification Matrix

Phase 4 implementation was verified through [`src/engine/__tests__/stage4_bazaar.test.ts`](file:///d:/Game/src/engine/__tests__/stage4_bazaar.test.ts):

| Test Case | System Under Test | Verification Criteria | Status |
| :--- | :--- | :--- | :--- |
| **Weakest-Link Invariant** | `computeRigTier` | 5 slots at T5 + 1 slot at T1 yields Tier 1; upgrading bottleneck yields Tier 3; all T5 yields Tier 5 | **PASSED** |
| **Ladder Progression Specs** | `RIG_TIER_LADDER` | Monotonic capability scaling verified across all 5 tiers for all 6 hardware slots | **PASSED** |
| **Economic Constants** | `BASE_PART_PRICES`, `CONDITION_PRICE_MULT` | T1-T5 prices, 30% refurbished discount, 15% prototype boost, and 60% salvage math verified | **PASSED** |
| **Procedural Stock Generation** | `generateMarketStock` | Seeded PRNG generates valid 6-slot distribution, condition rolls, and drawback/bonus metadata | **PASSED** |
| **Direct Upgrade & Dexie Sync** | `useRigStore.buyPart` | Debits wallet, auto-equips, syncs Dexie, updates active capabilities, discards starter T1 | **PASSED** |
| **Transparent Trade-In** | `useRigStore.buyPart({ tradeInInstalled: true })` | Deducts only net cost ($1000 - 180 = 820$); allows purchase when cash < retail but >= net | **PASSED** |
| **Inventory & Field Swap** | `installPart`, `sellPart` | Protects starter T1 from sale; refunds 60% on spare modules; handles field swaps | **PASSED** |
| **Arsenal Lock at T1-T4** | `purchaseArsenalItem`, `arsenalToModifiers` | Store purchase rejected at T1 and T4; modifiers return `[]` | **PASSED** |
| **Arsenal Unlock at T5** | `purchaseArsenalItem`, `arsenalToModifiers` | Purchases authorized at Tier 5; modifiers activate (+50% crack rate multiplier) | **PASSED** |

**Phase 4 Gate Status**: **ALL 9 STAGE 4 TESTS PASSED** (27 total test suites, 150 total tests passing, `tsc --noEmit` clean exit code 0).

---

## 14. Phase 5: Shell & Mission Hub Architecture (D1, D2)

### 14.1 Root Cause Analysis of Problem 1

The user reported: *"Mission/contract select and all menus are confusing."*

Auditing the original navigation shell and mission selection interfaces uncovered several UX and architectural pain points:
1. **Unstructured 3-Column Card Dump**: Contracts were rendered as cards in a flat 3-column grid without categorization, sector grouping, or search. As contracts scaled, the interface became a wall of unreadable text.
2. **Instant Engagement Without Scoping or Briefing**: Clicking a contract card immediately transitioned to the terminal without allowing the operator to inspect target topology, understand defense profiles, or review pre-flight hardware feasibility.
3. **Disjointed Screens & Buried Controls**: Core workstations (Story Campaign, Hardware Bazaar, Operator Armory, Training Dojo, Audit Vault, Custom Seed Generator) were scattered as six tiny buttons above the cards, while the Armory was buried at the very bottom of the page beneath 3,000 pixels of scrolling.
4. **Isolated Freelance Gigs**: Fast, micro-recon and hash recovery gigs (`FREELANCE_GIGS` in [`src/data/gigs.ts`](file:///d:/Game/src/data/gigs.ts)) were coded in the data layer with diminishing-return algorithms, but completely omitted from the main operations interface.
5. **No Global Station Navigation**: Switching between stations (e.g., from the Workspace to the Bazaar to upgrade a bottlenecked GPU) required returning to the Hub, finding a button, and re-navigating, breaking operator flow.

---

### 14.2 Master-Detail Mission Hub Architecture

Phase 5 refactored [`src/components/screens/HubScreen.tsx`](file:///d:/Game/src/components/screens/HubScreen.tsx) into a high-performance, cyber-themed Master-Detail mission console:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ TOP OPERATOR SNAPSHOT: Handle • Rank • Experience • Operations Capital • Syndicate Rep • Rig Tier     │
│ STATION SHORTCUTS: [Resume Active] [Hardware Bazaar] [Refresh Pool] [Custom Seed] [Audit Vault]        │
├────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ CATEGORY TABS: [ALL TARGETS] [PROCEDURAL BOUNTIES] [STORY CAMPAIGN] [FREELANCE GIGS] [OPERATOR ARMORY] │
├─────────────────────────────────────────┬──────────────────────────────────────────────────────────────┤
│ MASTER LIST (Left 440px)                │ DETAIL PANE (Remaining Width)                                │
│ • Search: [Target / Industry / Jewel]   │ • Header: Industry, Title, Target Organization, Client       │
│ • Sector Filter: [ALL|FIN|DEF|MED|LOG]  │ • Par Time Window & Difficulty Rating (T1-T5)                │
│ • Tier Filter: [ALL|T1|T2|T3|T4|T5]     │ • Hardware Gating Banner (Optimal / Stretch / Locked)        │
│ ┌─────────────────────────────────────┐ │ • Crown Jewel Primary Objective Banner (High-Visibility)     │
│ │ Contract Item Card                  │ │ • Scoped Engagement Briefing & Narrative Context             │
│ │ - Status Badge (OPTIMAL / STRETCH)  │ │ • Target Network Profile (Gateway, Subnet IP, Seed)          │
│ │ - Difficulty & Title                │ │ • Compensation Matrix (Credits ¤, Rep ✦, XP)                 │
│ │ - Target Company & Sector           │ │ • Pre-Flight Rig Verification (Job Slots, Crack Rate, etc.)  │
│ │ - Payout Preview (¤, ✦, XP)         │ │ • Action Footer: [INITIALIZE ENGAGEMENT] / [UPGRADE RIG]    │
│ └─────────────────────────────────────┘ │                                                              │
└─────────────────────────────────────────┴──────────────────────────────────────────────────────────────┘
```

#### Unified Contract Aggregator
A unified mission model was constructed to harmonize three distinct mission archetypes into a single reactive pipeline:
1. **Procedural Network Bounties**: Dynamic red-team targets (`contractsList`) generated via seeded PRNG.
2. **Story Campaign Operations**: 20 linear chapters (`ALL_CHAPTERS`) across Acts 1 through 5, tracking narrative Cold War progression.
3. **Freelance Micro-Gigs**: Quick 15–30 minute operations (`FREELANCE_GIGS`) covering specialized tasks (`recon`, `crack`, `web`, `osint`).

---

### 14.3 Hardware Gating & Pre-Flight Telemetry

Before launching an engagement, the system evaluates the operator's active Rig Tier against the target's defensive difficulty using `evaluateContractGating(difficulty, playerRigTier)` ([`src/engine/campaign/contractGating.ts`](file:///d:/Game/src/engine/campaign/contractGating.ts)):

$$\text{Clearance}(D, T_{\text{rig}}) = \begin{cases}
\textbf{OPTIMAL} & \text{if } D \le T_{\text{rig}} \implies \text{DeadlineMult} = 1.0, \, \text{HeatMult} = 1.0 \\
\textbf{STRETCH} & \text{if } D = T_{\text{rig}} + 1 \implies \text{DeadlineMult} = 0.75, \, \text{HeatMult} = 1.30 \\
\textbf{LOCKED} & \text{if } D > T_{\text{rig}} + 1 \implies \text{Access Denied (Requires Tier } D - 1\text{+)}
\end{cases}$$

- **Pre-Flight Telemetry Matrix**: The detail pane checks live capabilities from `getActiveCapabilities()` ([`src/engine/modifiers/capabilities.ts`](file:///d:/Game/src/engine/modifiers/capabilities.ts)), displaying active compute job slots, hashcat crack rate, max concurrent shell sessions, uplink scan multiplier, storage capacity, and onion proxy hops.
- **Active Engagement Conflict Detection**: Attempting to launch a contract while an engagement is in progress triggers a dedicated conflict modal offering `[RESUME CURRENT]` or `[ABORT & LAUNCH NEW]`, eliminating accidental state loss.

---

### 14.4 Freelance Micro-Gigs & Diminishing Returns

To support players who run low on capital, freelance micro-gigs feature a guaranteed floor economic curve ([`src/data/gigs.ts`](file:///d:/Game/src/data/gigs.ts)):
$$\text{Multiplier}(c) = \begin{cases}
1.00 & c = 0 \text{ (1st run)} \\
0.80 & c = 1 \text{ (2nd run)} \\
0.65 & c = 2 \text{ (3rd run)} \\
0.55 & c = 3 \text{ (4th run)} \\
0.50 & c \ge 4 \text{ (Permanent Floor)}
\end{cases}$$
$$\text{Reward}(c) = \text{round}(\text{BaseReward} \times \text{Multiplier}(c))$$

The $50\%$ permanent recovery floor guarantees that an operator can always rebuild their bankroll through skill and reconnaissance without reaching a permanent game-over soft-lock.

---

### 14.5 Global Station Shell Navigation

[`src/components/layout/Header.tsx`](file:///d:/Game/src/components/layout/Header.tsx) was enhanced with a global station navigation bar:
`[ OPERATIONS ] [ WORKSPACE ] [ BAZAAR ] [ CAMPAIGN ] [ DOJO ]`
- **Active Engagement Pulse**: When an operation is in progress, the `WORKSPACE` tab pulses with a luminous green indicator.
- **Single-Click Station Hopping**: Operators can navigate freely between the mission hub, active terminal, hardware shop, campaign map, and training dojo without losing session state or hunting through nested menus.

---

### 14.6 Empirical Verification Matrix

Phase 5 implementation was validated through the automated Vitest test suite [`src/engine/__tests__/stage5_mission_hub.test.ts`](file:///d:/Game/src/engine/__tests__/stage5_mission_hub.test.ts):

| Test Case | System Under Test | Verification Criteria | Status |
| :--- | :--- | :--- | :--- |
| **Hardware Gating Evaluation** | `evaluateContractGating` | Optimal at $D \le T$; Stretch at $D = T+1$ (-25% time, +30% heat); Locked at $D > T+1$ | **PASSED** |
| **Failure Bottleneck Attribution** | `analyzeFailureBottleneck` | Recommends Cloak on burn, GPU on uncracked hashes, Uplink on slow scan speeds | **PASSED** |
| **Freelance Gig Templates** | `FREELANCE_GIGS` | Verifies recon, crack, web, and osint gigs with valid IPs and hosts | **PASSED** |
| **Diminishing Returns Formula** | `calculateGigReward` | 100% -> 80% -> 65% -> 55% -> 50% permanent floor verified | **PASSED** |
| **Procedural Contract Generation** | `useGameStore.generateContracts` | Generates 6+ contracts with starter orientation and flagship operations | **PASSED** |
| **Stretch Deployment Timing** | `useGameStore.startOperation` | Enforces 25% par time compression ($1000\text{s} \to 750\text{s}$) on stretch contracts | **PASSED** |
| **Story Campaign Synchronization** | `useCampaignStore.setActiveChapter` | Tracks active chapter number and propagates seed/title to active operation | **PASSED** |

**Phase 5 Gate Status**: **ALL 7 STAGE 5 TESTS PASSED** (28 total test suites, 157 total tests passing, `tsc --noEmit` clean exit code 0).

---

## 15. Stage 6: In-Depth Workspace Polish, Mission Compass Optimization & RAM Session Management

### 15.1 Motivation & Identified Friction Points

During end-to-end tactical simulations of the workspace environment ([`src/components/screens/WorkspaceScreen.tsx`](file:///d:/Game/src/components/screens/WorkspaceScreen.tsx)), four systemic friction points were identified:
1. **Misleading / Hardcoded Next Ideas**: When procedurally generated targets or campaign set-pieces stored proof flags in custom file locations (e.g. `/var/secure/financial_manifest.vault` or `C:\Confidential\financial_manifest.vault`), the Mission Compass suggested `cat /root/flag.txt`, causing command execution errors and player confusion.
2. **Ungated Terminal Session Spawning**: Players could spawn unbounded terminal windows regardless of their installed RAM capacity, violating the core principle that hardware specifications dictate operating capabilities.
3. **Impacket & Active Directory Tooling Disconnect**: Commands such as `GetUserSPNs.py` (Kerberoasting) and `secretsdump.py` (DCSync) had case-sensitivity discrepancies with the lowercasing parser in [`src/engine/commandParser.ts`](file:///d:/Game/src/engine/commandParser.ts), preventing proper telemetry annotation and objective completion triggers.
4. **Lack of Session Headroom Visibility**: Players had no HUD indication of how many concurrent terminal sessions their current rig configuration could support.

---

### 15.2 Mission Compass & Kill-Chain Breadcrumb Architecture

The Mission Compass ([`src/components/workspace/MissionCompass.tsx`](file:///d:/Game/src/components/workspace/MissionCompass.tsx)) and pure derivation engine ([`src/engine/compassLogic.ts`](file:///d:/Game/src/engine/compassLogic.ts)) were upgraded with dynamic target awareness:

```
+-----------------------------------------------------------------------------------------------------+
| MISSION COMPASS HUD (Pinned Two-Row Tactical Header)                                                |
+-----------------------------------------------------------------------------------------------------+
| ROW 1: [GOAL: Map perimeter gateway] | [Recon] > (Access) > (Explore) > (Climb) > (Obj) > (Escape) |
|        On: workstation as specter    | YOU KNOW: 3 Facts | RISK: Safe (5%) | [^] Collapse Toggle    |
+-----------------------------------------------------------------------------------------------------+
| ROW 2: [NEXT IDEAS:]  [> nmap 10.0.1.25]  [> cat readme.txt]  [> curl /robots.txt]  [+2 more]       |
|        Latest Intel: Authorized Scope Target (10.0.1.25)                                            |
+-----------------------------------------------------------------------------------------------------+
```

#### Kill-Chain Stage Derivation Invariant
$$\text{StageIndex} = \begin{cases}
5 & \text{if all objectives completed (Escape)} \\
4 & \text{if Crown Host root captured OR active objective is } \texttt{loot} / \texttt{exfil} \\
3 & \text{if active objective is } \texttt{privesc} \text{ OR remote root access verified} \\
2 & \text{if active objective is } \texttt{pivot} \text{ OR remote user access verified} \\
1 & \text{if active objective is } \texttt{initial\_access} \text{ OR credential discovered} \\
0 & \text{otherwise (Recon)}
\end{cases}$$

#### Zero Hallucination Next Ideas Policy
1. **Recon Stage**: Never suggests `ssh` or reading `/root/flag.txt`. Suggests perimeter SYN sweeps (`nmap -sV <target_ip>`), local engagement briefings (`cat readme.txt`), and web surface probing (`curl <target_ip>/robots.txt`).
2. **Initial Access Stage**: When cleartext or cracked credentials exist, automatically recommends targeted authentication (`ssh <user>@<target_ip>`). When uncracked hashes are discovered, prioritizes GPU dictionary cracking (`crack <user>`, `hashcat`).
3. **Lateral Movement Stage**: Checks network topology for internal pivot targets (`nmap <internal_ip>`) and Active Directory Kerberos services (`GetUserSPNs.py -request`).
4. **Privilege Escalation Stage**: Suggests sudo permission auditing (`sudo -l`), SUID binary auditing (`find / -perm -4000 2>/dev/null`), and sudoers inspection.
5. **Crown Jewel Stage**: Scans active host filesystem for actual vault and flag paths (`.vault`, `.db`, `FLAG{`, `PHANTOM{`) and recommends exact path commands rather than hardcoded defaults.

---

### 15.3 Hardware RAM Concurrent Session Gating

In [`src/components/dock/DockWindowManager.tsx`](file:///d:/Game/src/components/dock/DockWindowManager.tsx), terminal session creation was wired directly into the player's hardware capabilities:

$$\text{AllowNewTerminal} = \left( N_{\text{terminal\_panels}} < \text{caps}.\text{maxSessions} \right)$$

- **Hardware Tier Scaling**:
  - Baseline / Tier 1 RAM: $1$ session max.
  - Tier 2 RAM: $2$ sessions max.
  - Tier 3 RAM: $3\text{--}4$ sessions max.
  - Tier 4 RAM: $5\text{--}6$ sessions max.
  - Tier 5 RAM (Phantom Spec): $8$ concurrent sessions.
- **HUD Telemetry Badge**: The dock control strip displays real-time session capacity:
  `RAM SESSIONS: 1 / 1` (amber when saturated, green with headroom).
- **Graceful Refusal with Upgrade Direction**: Exceeding the hardware limit triggers an alert sound (`audioSynth.playAlert('warning')`) and an actionable notification:
  > *"RAM Session Limit Reached: Your rig (Tier 1 RAM) supports up to 1 concurrent terminal session(s). Upgrade RAM in the Hardware Bazaar to expand capacity."*

---

### 15.4 Offensive Impacket Tooling & Active Directory Execution

In [`src/engine/commandRouter.ts`](file:///d:/Game/src/engine/commandRouter.ts):
- Normalization of binary matching across lowercased CommandParser tokens: `getuserspns.py` and `secretsdump.py` dispatch reliably regardless of input capitalization.
- Active Directory DCSync (`secretsdump.py`) replicates NTDS domain credentials, extracting the krbtgt hash and completing Domain Controller compromise objectives.
- Skill annotations dynamically append telemetry indicators (`[skill: Living off the Land]`, `[COBALT BOF LOADER]`) reflecting active modifier bonuses.

---

### 15.5 Empirical Verification Matrix

Stage 6 was verified through automated testing in [`src/engine/__tests__/stage6_workspace_polish.test.ts`](file:///d:/Game/src/engine/__tests__/stage6_workspace_polish.test.ts):

| Test Case | System Under Test | Verification Criteria | Status |
| :--- | :--- | :--- | :--- |
| **Kill-Chain Stage Mapping** | `deriveKillChainStage` | Validates accurate 0..5 progression without false skipping across engagement lifecycle | **PASSED** |
| **Context-Aware Next Ideas** | `deriveNextIdeas` | Enforces Zero-Hallucination policy, suggests actual `.vault` paths and AD tools | **PASSED** |
| **RAM Session Gating** | `getActiveCapabilities().maxSessions` | Enforces 1 session limit on Tier 1 RAM; scales to $\ge 3$ on Tier 3 and $\ge 5$ on Tier 5 | **PASSED** |
| **AD Offensive Tooling** | `CommandRouter.execute` | Verifies `GetUserSPNs.py` (Kerberoast) and `secretsdump.py` (DCSync) objective triggers | **PASSED** |

**Stage 6 Gate Status**: **ALL 29 TEST SUITES PASSED (161 UNIT TESTS)**, `tsc --noEmit` clean exit code 0, Vite dev server verified healthy on `http://localhost:3000/`.

---

## 16. Stage 2B: Realistic Phased Command Execution Engine & Interactive Workflows (D8)

### 16.1 Motivation & Design Decision D8

Historically, terminal hacking games present commands as atomic, instant function calls: executing `nmap` or `hashcat` yields an immediate block of static text. In real offensive operations, cybersecurity tools are multi-phase state machines with distinct reconnaissance, probing, banner grabbing, negotiation, and execution stages.

Under **Design Decision D8**, every realistic technique is modeled as an ordered set of `PhaseDef` specifications:
```ts
export interface PhaseDef {
  id: string;
  label: string;
  simDuration: number;            // Simulated seconds, scaled by rig hardware & skills
  stream: string[];               // Timestamped lines emitted progressively during the phase
  prompt?: PromptDef;             // Interactive input requirement (yes/no, password, choice)
  failureModes?: FailureModeDef[];
  partialResults?: string;        // Evidence fragments captured if cancelled mid-phase
  canCancel: boolean;             // Whether Ctrl+C is honored
  teachingNote?: string;          // Methodology annotation displayed when Teach Mode is active
}
```

The phased execution engine ([`src/engine/phased/phasedExecutionEngine.ts`](file:///d:/Game/src/engine/phased/phasedExecutionEngine.ts)) dynamically calculates phase durations based on operator hardware:
- **Network Scanning (`nmap`)**: Duration is scaled inversely by Uplink bandwidth capabilities ($T_{\text{scan}} \propto 1 / \text{caps.bandwidthMbps}$).
- **Offline Cracking (`hashcat`, `john`)**: Duration scales inversely with GPU compute power ($T_{\text{crack}} \propto 1 / \text{caps.gpuCompute}$).
- **Interactive Probes (`ssh`, `curl`, `kerberoast`, `chisel`)**: Progressively stream status lines with timestamped output, providing authentic real-time feedback.

---

### 16.2 Interactive Prompts, Signal Handling & Teach Mode

#### Interactive Prompts
Real commands frequently require interactive operator decisions before proceeding:
1. **Host Key Fingerprint Confirmation (`ssh`)**:
   ```text
   The authenticity of host '10.0.1.25 (10.0.1.25)' can't be established.
   ECDSA key fingerprint is SHA256:7mP4k...
   Are you sure you want to continue connecting (yes/no/[fingerprint])?
   ```
   Entering `yes` adds the host to the operator's known hosts cache and proceeds to authentication; declining immediately aborts connection.
2. **Masked Password Prompts**:
   When authenticating without public key identity files, commands pause in an `awaiting_prompt` state. Operator input is masked, with realistic failure lockouts after 3 invalid attempts (`Permission denied (publickey,password). Max authentication attempts exceeded.`).

#### Signal Handling (Ctrl+C & Ctrl+B)
- **Cancellation (`Ctrl+C`)**: Halts execution immediately while preserving partial reconnaissance telemetry. Gathered fragments are captured and made available for inspection in the Evidence Locker.
- **Backgrounding (`Ctrl+B`)**: Detaches the running process into the background, restoring terminal prompt control while long-running jobs (e.g. hashcat dictionary sweeps) continue ticking asynchronously.

#### Teach Mode
When Teach Mode is toggled active, the engine emits educational annotations explaining the underlying networking, protocol, and security dynamics (e.g. TCP SYN handshake sequences, SSH Diffie-Hellman key exchanges, Kerberos TGS-REQ ticket harvesting).

---

### 16.3 Workflow Chains & Educational Methodology

To bridge isolated commands into cohesive kill chains, [`src/data/chains.ts`](file:///d:/Game/src/data/chains.ts) and [`docs/WORKFLOWS.md`](file:///d:/Game/docs/WORKFLOWS.md) define structured workflow sequences across 5 core categories:
1. **Reconnaissance**: Subnet discovery -> Service version scanning -> Web surface enumeration.
2. **Initial Access**: Vulnerability identification -> Credential extraction -> Remote shell establishment.
3. **Privilege Escalation**: Sudo auditing -> SUID binary enumeration -> Kernel/service exploitation.
4. **Lateral Movement & Pivoting**: SOCKS5 tunnel setup (`chisel`) -> Internal gateway routing -> Kerberoasting.
5. **Data Exfiltration**: Target file staging -> Cryptographic verification -> Secure channel transfer.

The `getWhereThisFits` and `getPrerequisitesForCommand` helpers provide contextual guidance, ensuring operators understand why a technique is executed and what prerequisites must be satisfied first.

---

### 16.4 Empirical Verification Matrix

Phase 2B implementation was validated through [`src/engine/__tests__/stage2b_phased_commands.test.ts`](file:///d:/Game/src/engine/__tests__/stage2b_phased_commands.test.ts):

| Test Case | System Under Test | Verification Criteria | Status |
| :--- | :--- | :--- | :--- |
| **Multi-Phase Plan Generation** | `PhasedExecutionEngine.createPlan` | Generates multi-phase plans for `nmap`, `ssh`, `hashcat`, `kerberoast` | **PASSED** |
| **Hardware Duration Scaling** | `advanceTime` & rig capabilities | Proves T1 Uplink takes longer to scan than T3/T5 Uplink | **PASSED** |
| **Interactive SSH Host Key Prompt** | `submitPromptResponse` | Verifies `yes` adds to known hosts; invalid entry aborts with teaching note | **PASSED** |
| **Signal Handling (Ctrl+C Partial Results)** | `cancelExecution` | Preserves partial scan lines as evidence fragments upon operator interrupt | **PASSED** |
| **Backgrounding (Ctrl+B)** | `backgroundExecution` | Restores terminal while execution state remains active in background | **PASSED** |
| **Teach Mode In-Line Annotations** | `teachMode: true` | Emits `[TEACH MODE]` annotations explaining underlying security mechanics | **PASSED** |

**Stage 2B Gate Status**: **ALL 6 PHASED COMMAND TESTS PASSED**.

---

## 17. Stage 3B: Investigation Evidence Board & Manual Fact Extraction (D9)

### 17.1 Motivation & Design Decision D9

In conventional games, looting an artifact automatically populates the player's quest log with finished answers. Under **Design Decision D9**, raw loot is strictly separated from discovered facts:
- **Raw Loot Ingestion**: Loot items (memory dumps, chat transcripts, network captures, hashed shadow files) land in the **Evidence Locker** ([`src/engine/evidence/evidenceEngine.ts`](file:///d:/Game/src/engine/evidence/evidenceEngine.ts)).
- **Case Board Separation**: Facts never appear on the Case Board automatically. Knowledge only exists on the board when an operator reviews an artifact, identifies relevant intel, and manually pins it as a verified fact.

```
+--------------------------+       Manual Review (15-45s)       +--------------------------+
|      RAW LOOT ITEM       |  ------------------------------->  |     REVIEWED ARTIFACT    |
| (Evidence Locker Inbox)  |                                    | (Sim-time reading cost)  |
+--------------------------+                                    +--------------------------+
                                                                             |
                          +--------------------------------------------------+--------------------------------------------------+
                          |                                                  |                                                  |
                          v                                                  v                                                  v
              [ PIN AS CASE FACT ]                                 [ IDENTIFY HASH ]                                  [ WORDLIST BUILDER ]
            (Promote to Case Board)                             (Detect algo & mode)                              (Harvest OSINT tokens)
```

---

### 17.2 Core Investigation Workflows

#### 1. Simulated Review Reading Cost
Reviewing technical evidence incurs simulated time ($15\text{--}45\text{s}$) via `EvidenceEngine.reviewItem(itemId, simElapsed)`. Operators cannot instantly read complex source code or packet dumps, reinforcing time management and engagement deadlines.

#### 2. Manual Fact Pinning (`pinAsFact`)
Operators inspect reviewed artifacts and extract specific conclusions:
- IP addresses, service ports, usernames, credentials, and configuration flags.
- Once pinned, the fact is propagated to `activeOperation.discoveredFacts` and becomes visible across the Mission Compass and Case Board.

#### 3. Hash Algorithm Identification (`identifyHash`)
When encountering hashed strings in shadow files or database dumps, operators trigger cryptographic inspection:
- Identifies signature markers (e.g. `$1$` MD5, `$6$` SHA-512, 32-hex NTLM, `$2a$` bcrypt, `$krb5tgs$` Kerberos 5).
- Returns detected algorithm, bit length, hashcat mode recommendation (`-m 1000`, `-m 1800`, `-m 13100`), and confidence score ($90\text{--}100\%$).

#### 4. Contextual Wordlist Builder (`addToWordlistBuilder`)
Operators harvest OSINT tokens (pet names, graduation years, company slogans, mascot names) found in social communications and company memos. The builder compiles candidate root words and generates rule-based password mutations for offline dictionary attacks.

#### 5. Objective Evidence Submission & Verification (`submitEvidence`)
When contract objectives require physical proof submission (e.g. exfiltrated database manifests, captured private keys), `EvidenceEngine.submitEvidence` validates:
- Artifact authenticity and host origin matching.
- Objective type alignment.
- Specific, educational rejection rationales (e.g. submitting an uncracked hash when cleartext is demanded, or submitting evidence from the wrong host).

---

### 17.3 Empirical Verification Matrix

Phase 3B implementation was validated through [`src/engine/__tests__/stage3b_evidence_board.test.ts`](file:///d:/Game/src/engine/__tests__/stage3b_evidence_board.test.ts):

| Test Case | System Under Test | Verification Criteria | Status |
| :--- | :--- | :--- | :--- |
| **Separation of Loot & Facts** | `EvidenceEngine.addEvidence` | Ingests raw artifact into locker without polluting `state.facts` | **PASSED** |
| **Sim-Time Review Cost** | `EvidenceEngine.reviewItem` | Incurs realistic 15-45s reading cost before artifact becomes analyzed | **PASSED** |
| **Manual Fact Pinning** | `EvidenceEngine.pinAsFact` | Promotes evidence finding to Case Board fact with title and confidence | **PASSED** |
| **Hash Algorithm Detection** | `EvidenceEngine.identifyHash` | Correctly identifies MD5, SHA-256, NTLM, bcrypt, and Kerberos 5 | **PASSED** |
| **OSINT Wordlist Harvesting** | `EvidenceEngine.addToWordlistBuilder` | Extracts name/year tokens and generates mutation candidates | **PASSED** |
| **Objective Evidence Verification** | `EvidenceEngine.submitEvidence` | Enforces host matching, payload verification, and returns clear errors | **PASSED** |
| **Interactive Insight Questions** | `EvidenceEngine.answerInsight` | Scores operator quiz comprehension on analyzed evidence | **PASSED** |

**Stage 3B Gate Status**: **ALL 7 EVIDENCE BOARD TESTS PASSED**.

---

## 18. Stage 3C: Social Elicitation & Groundwork Phishing Pipeline (D10)

### 18.1 Motivation & Design Decision D10

Social engineering in traditional titles is either absent or implemented via non-deterministic LLM prompts prone to hallucinations, network latency, and high operational costs. Under **Design Decision D10**, social engineering is modeled as a deterministic, offline-capable, benign simulation engine ([`src/engine/social/elicitationEngine.ts`](file:///d:/Game/src/engine/social/elicitationEngine.ts)).

---

### 18.2 NPC Personality, Trust & Suspicion Dynamics

Each target NPC in an operation dossier is defined by psychological and organizational parameters:
$$\text{NPC} = \{ \text{id}, \text{name}, \text{role}, \text{department}, \text{baselineTrust}, \text{baselineSuspicion}, \text{traits}, \text{workHours} \}$$

#### Approach Vector Alignment
Operators select communication strategies tailored to NPC personality traits:
- **Authority**: Effective against junior administrative staff; triggers suspicion in senior engineers.
- **Urgency**: Exploits fast-paced departments; triggers red flags if overused during off-hours.
- **Helpfulness (Tech Support Pretext)**: High success when targeting employees experiencing system changes.
- **Technical Jargon**: Builds instant rapport with IT administrators; alienates non-technical personnel.

$$\Delta \text{Trust} = f(\text{ApproachVector}, \text{Traits}) \times \text{SkillModifier}$$
$$\Delta \text{Suspicion} = g(\text{ApproachVector}, \text{OffHours}, \text{Repetition})$$

#### Channel Burning & SOC Alert Threshold
If an operator's aggressive questioning pushes an NPC's suspicion to $\ge 75$:
1. The communication channel is burned (`channelBurned = true`).
2. The NPC alerts the internal Security Operations Center (SOC).
3. Operation-wide network alertness spikes, shortening discovery thresholds and accelerating incident response timelines.

---

### 18.3 Asynchronous Communication & Fragment Ingestion

- **Sim-Time Response Queue**: NPC replies are not instantaneous. They are scheduled based on the target's shift schedule and organizational responsiveness ($60\text{--}300\text{s}$ simulated delay).
- **Fragment Capture**: When trust thresholds are met, the NPC discloses sensitive intelligence (e.g. default password schemes, internal hostnames, maintenance schedules).
- **Evidence Locker Pipeline**: Completed conversational threads automatically transfer to the operator's Evidence Locker as structured `chat_transcript` artifacts, ready for manual review and pinning.

---

### 18.4 Warmed-up vs Cold Phishing Physics

When delivering targeted phishing payloads, groundwork reconnaissance drastically alters success probabilities:
$$\text{P}(\text{DeliverySuccess}) = \begin{cases}
> 85\% & \text{if target trust } \ge 50 \text{ (Warmed-Up Target)} \\
< 15\% & \text{if target un-elicited or cold outreach (Cold Phishing)}
\end{cases}$$

Cold attempts almost invariably trigger security awareness reports and suspicion surges, demonstrating the indispensable necessity of pre-attack reconnaissance.

---

### 18.5 Empirical Verification Matrix

Phase 3C implementation was validated through [`src/engine/__tests__/stage3c_social_elicitation.test.ts`](file:///d:/Game/src/engine/__tests__/stage3c_social_elicitation.test.ts):

| Test Case | System Under Test | Verification Criteria | Status |
| :--- | :--- | :--- | :--- |
| **Deterministic Response Matrices** | `ElicitationEngine.sendMessage` | Produces consistent, believable persona dialogue without network calls | **PASSED** |
| **Trust & Suspicion Forecasting** | `ElicitationEngine.sendMessage` | Correctly adjusts trust and suspicion based on approach vector match | **PASSED** |
| **Async Delayed Reply Queue** | `advanceTime` & queue processing | Queues replies with realistic sim delays and emits on elapsed interval | **PASSED** |
| **Channel Burning on High Suspicion** | Suspicion $\ge 75$ threshold | Burns communication channel and raises SOC alert flag | **PASSED** |
| **Fragment Ingestion to Evidence** | Chat completion pipeline | Ingests completed transcript as `chat_transcript` in Evidence Locker | **PASSED** |
| **Warmed-up vs Cold Phishing** | `evaluatePhishingDelivery` | Verifies $>85\%$ success on warmed targets vs $<15\%$ on cold targets | **PASSED** |

**Stage 3C Gate Status**: **ALL 6 SOCIAL ELICITATION TESTS PASSED**.

---

## 19. Stages 4–7: Oracle Solver, Dojo Practice Tracks, Guided Tour & End-to-End Validation (D11)

### 19.1 Oracle Solver & Critical Path Feasibility Invariant

To mathematically guarantee that every campaign operation, procedural contract, and story set-piece is solvable within hardware and skill constraints, [`src/engine/oracle.ts`](file:///d:/Game/src/engine/oracle.ts) implements an **Oracle Solver**:

#### Multi-Action Modeling
The solver computes the shortest path across all action modalities:
- `command`: Terminal tool executions (both instant and phased).
- `review_evidence`: Sim-time artifact inspection in the Evidence Locker.
- `pin_fact`: Manual knowledge extraction to the Case Board.
- `identify_hash`: Cryptographic analysis of harvested hashes.
- `build_wordlist`: OSINT token harvesting for dictionary generation.
- `send_social_message`: Pretexting and rapport building with target NPCs.
- `submit_evidence`: Objective evidence delivery to the client.

#### The 70% Time Feasibility Invariant
$$\sum_{a \in \text{Path}} T_{\text{sim}}(a) \le 0.70 \times T_{\text{deadline}}$$

By proving that the critical path duration requires at most $70\%$ of the allotted engagement time, the game guarantees that operators have sufficient buffer for exploration, experimentation, and tactical recovery without facing unfair timer fail-states.

---

### 19.2 Dojo Practice Tracks

[`src/components/screens/DojoScreen.tsx`](file:///d:/Game/src/components/screens/DojoScreen.tsx) was expanded with four dedicated practice tracks for skill mastery:
1. **Investigation & Hash ID**: Inspecting dumps, detecting hash modes, and pinning critical facts.
2. **Social Elicitation**: Navigating conversational vectors and avoiding suspicion burn.
3. **Connections & Lateral Pivoting**: SOCKS tunneling, routing internal ranges, and Kerberoasting.
4. **Cracking Pipelines**: Building OSINT dictionaries and benchmarking GPU hashcat pipelines.

---

### 19.3 Action-Gated Workspace Tour

The Workspace Tour engine ([`src/engine/tutorial/tour.ts`](file:///d:/Game/src/engine/tutorial/tour.ts)) introduces operators to complex multi-panel workflows through action gates:
- Rather than passive "Click Next" popups, steps require genuine actions (e.g. running an initial scan, opening the Evidence Locker, pinning a discovered fact, checking the Mission Compass).
- The tour dynamically validates UI state transitions before advancing.

---

### 19.4 End-to-End Journey Verification

The comprehensive end-to-end integration test [`src/engine/__tests__/stage7_end_to_end_journey.test.ts`](file:///d:/Game/src/engine/__tests__/stage7_end_to_end_journey.test.ts) validates the complete operator lifecycle:
1. **Operator Creation & Authentication**: Setting up profile and encrypting credentials.
2. **Contract Acceptance**: Initializing mission state and verifying par time headroom.
3. **Multi-Phase Recon**: Launching phased `nmap` sweep with timestamped streaming.
4. **Social Elicitation**: Messaging target NPC, awaiting async reply, and obtaining auth hint.
5. **Evidence Analysis**: Reviewing chat transcript in locker and pinning root password format as fact.
6. **Cryptographic Identification & Cracking**: Identifying shadow file hash format and cracking with GPU.
7. **Privileged Access & Lateral Movement**: Authenticating via SSH, auditing sudo permissions, capturing proof artifact.
8. **Evidence Submission & Debrief**: Submitting proof flag, verifying 100% objective completion, awarding credits and reputation.

---

## 20. Operator Profile Cryptographic Authentication & Session Security

### 20.1 Web Crypto API Architecture

To protect operator profiles and simulate high-security air-gapped terminal environments, [`src/engine/auth.ts`](file:///d:/Game/src/engine/auth.ts) implements client-side cryptographic authentication using the standard W3C Web Cryptography API:

#### Salt Generation & SHA-256 Hashing
```ts
export async function hashPasscode(passcode: string, existingSalt?: string): Promise<{ hash: string; salt: string }> {
  const salt = existingSalt || generateCryptographicSalt(16);
  const enc = new TextEncoder();
  const data = enc.encode(salt + passcode);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hash = bufferToHex(hashBuffer);
  return { hash, salt };
}
```
- **Cryptographic Randomness**: Salts are generated using `crypto.getRandomValues(new Uint8Array(16))`.
- **Constant-Time Verification**: Verification uses timing-safe string comparison to eliminate timing side-channel vulnerabilities.

---

### 20.2 Profile Schema & Session State Management

[`src/engine/types.ts`](file:///d:/Game/src/engine/types.ts) and [`src/store/profileStore.ts`](file:///d:/Game/src/store/profileStore.ts) incorporate session protection fields:
```ts
export interface ProfileRecord {
  id: string;
  handle: string;
  pinHash?: string;       // SHA-256 salted hash of operator PIN
  salt?: string;          // Hex-encoded 16-byte random salt
  isProtected?: boolean;  // Whether profile requires PIN on launch/resume
  // ... other operator telemetry
}
```

- **Lockout Safeguards**: Profiles track consecutive failed authentication attempts; reaching 5 consecutive failures triggers a temporary lockout delay.
- **Session Locking (`lockSession` / `unlockSession`)**: Allows operators to instantly lock their tactical console when stepping away, requiring re-authentication to resume engagement state.
- **Dexie Persistence**: Cryptographic credentials and session lock states synchronize automatically to IndexedDB via [`src/db/persistence.ts`](file:///d:/Game/src/db/persistence.ts).

---

### 20.3 UI Integration: Modals & Profile Screen

1. **New Profile Modal ([`src/components/modals/NewProfileModal.tsx`](file:///d:/Game/src/components/modals/NewProfileModal.tsx))**:
   - Optional 4-to-8 digit PIN configuration with confirmation and strength indicators.
2. **Profile Selection Screen ([`src/components/screens/ProfileSelectScreen.tsx`](file:///d:/Game/src/components/screens/ProfileSelectScreen.tsx))**:
   - Protected profiles display a luminous lock badge.
   - Selecting a protected profile renders an authenticated PIN entry keypad with audio feedback and shake animations on invalid attempts.

---

### 20.4 Empirical Verification Matrix

Operator authentication was validated through [`src/engine/__tests__/profile_auth.test.ts`](file:///d:/Game/src/engine/__tests__/profile_auth.test.ts):

| Test Case | System Under Test | Verification Criteria | Status |
| :--- | :--- | :--- | :--- |
| **Cryptographic Hashing & Verification** | `hashPasscode` & `verifyPasscode` | Generates unique 16-byte salt, verifies matching PIN, rejects wrong PIN | **PASSED** |
| **Profile Creation with PIN Protection** | `createProfile` & `profileStore` | Persists `pinHash`, `salt`, and `isProtected: true` in Dexie | **PASSED** |
| **Session Locking & Unlocking** | `lockSession` & `unlockSession` | Locks active session, verifies PIN before unlocking, tracks failure count | **PASSED** |
| **Passcode Updating & Re-Hashing** | `setPasscode` | Atomically updates hash with fresh cryptographic salt | **PASSED** |

**Operator Security Gate Status**: **ALL 4 PROFILE AUTH TESTS PASSED**.

---

## 21. Complete Project Architectural Status & Quality Scorecard

With the completion of Stages 1 through 7 and all associated technical designs (D1 through D11), Phantom OS has achieved comprehensive operational maturity:

| Capability Domain | Engine Implementation | Vitest Verification Suite | Status |
| :--- | :--- | :--- | :--- |
| **Rig & Hardware Bazaar** | `useRigStore`, `bazaarDatabase.ts` | `stage1_foundations.test.ts`, `stage4_bazaar.test.ts` | **VERIFIED (100%)** |
| **Time System & Feasibility** | `timeSystem.ts`, `crackEngine.ts` | `stage2_time_system.test.ts` | **VERIFIED (100%)** |
| **Phased Command Execution (D8)** | `phasedExecutionEngine.ts` | `stage2b_phased_commands.test.ts` | **VERIFIED (100%)** |
| **Evidence Board & Fact Pinning (D9)**| `evidenceEngine.ts` | `stage3b_evidence_board.test.ts` | **VERIFIED (100%)** |
| **Social Elicitation Engine (D10)** | `elicitationEngine.ts` | `stage3c_social_elicitation.test.ts` | **VERIFIED (100%)** |
| **Skills Tree V2 & Modifiers** | `skillTreeStore.ts`, `modifierEngine.ts` | `stage3_skills.test.ts` | **VERIFIED (100%)** |
| **Mission Hub & Contract Gating** | `useGameStore.ts`, `contractGating.ts` | `stage5_mission_hub.test.ts` | **VERIFIED (100%)** |
| **Workspace Polish & RAM Sessions** | `DockWindowManager.tsx`, `compassLogic.ts` | `stage6_workspace_polish.test.ts` | **VERIFIED (100%)** |
| **Oracle Solver & Feasibility (D11)** | `oracle.ts` | `stage7_end_to_end_journey.test.ts` | **VERIFIED (100%)** |
| **Operator Cryptographic Auth** | `auth.ts`, `profileStore.ts` | `profile_auth.test.ts` | **VERIFIED (100%)** |
| **Code Health & Linkage Audit** | `commandRouter.ts`, `gameLoop.ts` | `code_audit_and_connections.test.ts` | **VERIFIED (100%)** |

**Global Test Results**: **35 TEST SUITES PASSED (189/189 TESTS CLEAN)**.
**TypeScript Build**: `npx tsc --noEmit` exited cleanly with code 0 (0 errors).
**Vite Production Bundle**: `vite build` generated production bundle cleanly in ~21s.
**Development Server**: Operational and reactive on `http://localhost:3000/`.



