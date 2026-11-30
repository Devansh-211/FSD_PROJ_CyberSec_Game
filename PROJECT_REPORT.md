# GRIDSHIELD // OS: Dual-Hat Cybersecurity Simulation & Training Platform
## Project Report & System Architecture Specification

---

## TABLE OF CONTENTS

| Section | Title | Page / Anchor |
| :--- | :--- | :--- |
| **1** | **Introduction** | [1.0](#1-introduction) |
| 1.1 | Overview | [1.1](#11-overview) |
| 1.2 | Motivation | [1.2](#12-motivation) |
| **2** | **Software Requirement Specification (SRS)** | [2.0](#2-software-requirement-specification-srs) |
| 2.1 | Hardware Requirements | [2.1](#21-hardware-requirements) |
| 2.2 | Software Requirements | [2.2](#22-software-requirements) |
| **3** | **ER Diagram of the Project** | [3.0](#3-er-diagram-of-the-project) |
| **4** | **Schema of Project** | [4.0](#4-schema-of-project) |
| **5** | **User Interface Design** | [5.0](#5-user-interface-design) |
| **6** | **Integration of AI** | [6.0](#6-integration-of-ai) |
| **7** | **Back End Design** | [7.0](#7-back-end-design) |
| **8** | **Deployment Process** | [8.0](#8-deployment-process) |
| **9** | **SDG Mapped (Sustainable Development Goals)** | [9.0](#9-sdg-mapped-sustainable-development-goals) |
| **10** | **Conclusion and Future Work** | [10.0](#10-conclusion-and-future-work) |
| **11** | **References** | [11.0](#11-references) |

---

## 1. Introduction

### 1.1 Overview
**GRIDSHIELD // OS** is an educational, dual-hat cybersecurity simulation operating system built as a client-first, full-stack web application. It bridges the gap between offensive penetration testing (**Red Team**) and defensive incident response (**Blue Team / SOC Triage & IT Administration**).

The application provides an authentic, safe simulation environment where learners, students, and security analysts can:
1. **Red Lab Operations**: Practice reconnaissance (`nmap`, `curl`, `dig`), credential access (`hashcat`, `crack`, `notes` triage), lateral pivoting (`ssh`, `chisel`), Active Directory exploitation (`GetUserSPNs.py`, `secretsdump.py`), and Linux privilege escalation (`sudo -l`, SUID analysis) against procedurally hydrated synthetic targets.
2. **Blue Lab & SOC Defense**: Monitor security telemetry in real-time, triage intrusion alerts across Network, Host, Identity, Web, and Email attack vectors, and execute tactical countermeasures (e.g., terminating compromised user sessions, revoking Kerberos tickets, deploying WAF rules, and isolating infected subnets).
3. **IT Administration & Least Privilege**: Conduct role-based access control (RBAC) audits, deprovision orphaned privileged accounts, rectify wildcard `/etc/sudoers` files, and enforce principle-of-least-privilege standards.
4. **Hardware Rig & Tactical Skill Progression**: Manage an evolving cybersecurity workstation with modular hardware components (CPU, GPU, RAM, Uplink NIC, Storage, Cloak/Proxies) and unlock 24 branching tactical skills aligned with the MITRE ATT&CK and D3FEND frameworks.

### 1.2 Motivation
Cybersecurity education faces major accessibility and safety hurdles:
- **High Resource Barriers**: Traditional cyber ranges demand hypervisors, vulnerable virtual machine instances (e.g., Kali Linux, Metasploitable), or paid cloud lab subscriptions.
- **Offensive Bias**: Most security games focus solely on hacking, neglecting defensive engineering, logging, and security operations center (SOC) remediation.
- **Safety & Containment**: Real-world exploit tools pose compliance, legal, and safety risks when executed in unmonitored educational settings.
- **Educational Disconnect**: Learners frequently get stuck on command syntax or conceptual leaps without progressive scaffolding or goal-oriented feedback.

GRIDSHIELD // OS addresses these challenges by simulating the complete Linux network stack, POSIX file permissions, socket states, and defensive SIEM logging entirely within the browser sandbox using modern web standards, deterministic pseudo-random seed generation, offline persistence, and contextual AI assistance.

---

## 2. Software Requirement Specification (SRS)

### 2.1 Hardware Requirements

#### Client Workstation (User / Student Environment)
- **Processor**: Dual-Core 1.8 GHz or faster (64-bit x86 or ARM64 architecture).
- **RAM**: Minimum 2 GB (4 GB recommended for smooth multi-window dock view rendering).
- **Storage**: Minimum 100 MB free disk space for browser IndexedDB cache.
- **Display**: Minimum screen resolution of $1280 \times 720$ (Full HD $1920 \times 1080$ recommended for multi-pane terminal and topology view).
- **Network Interface**: Standard broadband internet connection for optional cloud synchronization and AI endpoints (100% offline capable in local mode).

#### Server Infrastructure (Cloud Hosting / Neon Backend)
- **Compute**: Serverless Node.js execution environment (Vercel Serverless / AWS Lambda / Edge Runtime).
- **Database Server**: Managed serverless PostgreSQL (e.g., Neon Postgres / Supabase) with connection pooling enabled.
- **Memory**: Minimum 512 MB per serverless invocation container.

### 2.2 Software Requirements

#### Client Environment
- **Operating System**: Cross-platform (Windows 10/11, macOS 12+, Ubuntu 20.04+, or modern Linux distribution).
- **Web Browser**: Evergreen Chromium-based browser (Google Chrome 110+, Microsoft Edge 110+, Brave), Mozilla Firefox 115+, or Apple Safari 16.4+ with ECMAScript 2022 and Web Cryptography API support.

#### Development & Runtime Technologies
- **Runtime Environment**: Node.js v18.0.0 or higher / npm v9.0.0 or higher.
- **Frontend Framework**: React 18.3.1 with TypeScript 5.7.3.
- **Build System**: Vite 6.2.0 with Hot Module Replacement (HMR).
- **Styling Engine**: Tailwind CSS 3.4.17 with PostCSS and custom dark obsidian palette.
- **State Management**: Zustand 5.0.3 (centralized reactive domain stores).
- **Client Storage**: Dexie.js 4.0.11 (IndexedDB wrapper with transactional ACID compliance).
- **Workspace Layout Manager**: Dockview React 8.6.0 (professional IDE-grade docked pane layout).
- **Network Topology Graph**: `@xyflow/react` 12.4.4 (interactive React Flow node-link canvas).
- **Audio Synthesizer**: Web Audio API Procedural Synthesizer (custom retro-futuristic sound effects without external audio assets).
- **Testing Framework**: Vitest 3.0.7 & Playwright 1.64.1.

---

## 3. ER Diagram of the Project

The entity-relationship diagram below maps both the offline local storage (IndexedDB) and the cloud-synchronized relational schema (PostgreSQL):

```mermaid
erDiagram
    PROFILES ||--o{ SESSIONS : "creates"
    PROFILES ||--|| OPERATOR_STATE : "maintains"
    PROFILES ||--o{ ACTIVE_RUN_STATE : "executes"
    PROFILES ||--o{ REPORTS : "generates"
    PROFILES ||--o{ DEFENSE_LOGS : "logs"
    PROFILES ||--o{ ACHIEVEMENTS : "unlocks"

    PROFILES {
        string id PK
        string callsign UK
        string passcode_hash
        string passcode_salt
        string role
        timestamp created_at
        timestamp last_login_at
    }

    SESSIONS {
        string id PK
        string profile_id FK
        string token_hash UK
        timestamp expires_at
        timestamp created_at
    }

    OPERATOR_STATE {
        string profile_id PK, FK
        jsonb progress_json
        jsonb stats_json
        jsonb rig_json
        jsonb skill_tree_json
        jsonb campaign_json
        jsonb it_admin_json
        jsonb dojo_json
        text notes_text
        jsonb ui_layout_json
        timestamp updated_at
    }

    ACTIVE_RUN_STATE {
        string profile_id PK, FK
        string operation_id
        string seed
        jsonb state_json
        timestamp updated_at
    }

    REPORTS {
        string id PK
        string profile_id FK
        string operation_id
        jsonb payload_json
        jsonb resilience_json
        timestamp created_at
    }

    DEFENSE_LOGS {
        string id PK
        string profile_id FK
        string scenario_id
        jsonb payload_json
        jsonb resilience_json
        timestamp created_at
    }

    ACHIEVEMENTS {
        string profile_id PK, FK
        string achievement_key PK
        timestamp unlocked_at
    }
```

---

## 4. Schema of Project

The persistent relational schema is structured across PostgreSQL (cloud) and mirrored locally via IndexedDB tables (`Dexie.js`):

### 4.1 SQL Schema Definition (`db/schema.sql`)

```sql
-- 1. Operator Dossier Identity Table
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  callsign TEXT UNIQUE NOT NULL,
  passcode_hash TEXT NOT NULL,
  passcode_salt TEXT NOT NULL,
  role TEXT DEFAULT 'specialist',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_login_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Authenticated Session Tokens (HMAC-SHA256 Signed Cookies)
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_profile ON sessions(profile_id);

-- 3. Consolidated Cross-Domain Operator Progression State
CREATE TABLE IF NOT EXISTS operator_state (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  progress_json JSONB DEFAULT '{}'::jsonb,
  stats_json JSONB DEFAULT '{}'::jsonb,
  rig_json JSONB DEFAULT '{}'::jsonb,
  skill_tree_json JSONB DEFAULT '{}'::jsonb,
  campaign_json JSONB DEFAULT '{}'::jsonb,
  it_admin_json JSONB DEFAULT '{}'::jsonb,
  dojo_json JSONB DEFAULT '{}'::jsonb,
  notes_text TEXT DEFAULT '',
  ui_layout_json JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Active Lab Operation State Snapshot
CREATE TABLE IF NOT EXISTS active_run_state (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  operation_id TEXT NOT NULL,
  seed TEXT NOT NULL,
  state_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Red Team Debrief & Compliance Reports
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  operation_id TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  resilience_json JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Blue Team Incident Response Telemetry Logs
CREATE TABLE IF NOT EXISTS defense_logs (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  scenario_id TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  resilience_json JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Career Achievement Tracking
CREATE TABLE IF NOT EXISTS achievements (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  achievement_key TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (profile_id, achievement_key)
);
```

---

## 5. User Interface Design

The visual design language is anchored in **Dark Obsidian Cyberpunk Aesthetics** (`#09090B` background, `#121215` card surfaces, `#27272A` borders, `#10B981` Emerald terminal accent, `#38BDF8` Sky defense accents, and `#F43F5E` Rose threat indicators).

### 5.1 Primary Screen Architecture
- **Auth & Onboarding Gateway (`LoginScreen.tsx` / `ProfileSelectScreen.tsx`)**: Secure modal supporting local dossiers, encrypted salted passcodes, cloud sign-in, and 1-click guest sandbox entry.
- **Mission Hub (`HubScreen.tsx`)**: Strategic overview presenting starter procedural contracts, Municipal Resilience operations, Practice Dojo, and Story Chapters.
- **Red Lab Workspace (`WorkspaceScreen.tsx`)**: Multi-window dock powered by Dockview featuring:
  - Interactive Terminal Console (`TerminalPane.tsx`) with bash autocomplete, tab expansion, piping, and command history.
  - Interactive Subnet Topology Map (`NetworkTopologyPane.tsx`) with node compromise states.
  - Evidence Board / Case File (`EvidencePane.tsx`) tracking discovered hashes, facts, and loot.
  - Tactical Mission Compass (`MissionCompass.tsx`) presenting active kill-chain phase progression and next-step suggestions.
- **Blue Lab & SOC Defense (`DefenseScreen.tsx`)**: Enterprise SIEM console with real-time detection meters, live intrusion incident logs, MITRE D3FEND countermeasure actions, and network segment isolation toggles.
- **Hardware Bazaar & Tactical Skill Tree (`BazaarScreen.tsx`)**: Hardware procurement market (T1 to T5 Quantum parts) and 24-node interactive branching skill tree.
- **Game Master Console (`AdminPanelScreen.tsx`)**: Developer debug dashboard allowing instantaneous wallet adjustment, T1–T5 rig hardware upgrades, objective force-completion, and OpSec heat purging.
- **Floating Tactical AI Assistant (`HelpBotWidget.tsx`)**: Persistent bottom-right floating support panel offering live conversational intelligence and offline command explanations.

---

## 6. Integration of AI

GRIDSHIELD // OS incorporates a **hybrid AI architecture** combining modern Large Language Models (LLMs) with algorithmic determinism:

### 6.1 Multi-Provider Bring-Your-Own-Key (BYOK) Architecture
To guarantee zero-cost operation for students and classrooms without requiring pre-provisioned server credits, the platform allows users to input their own API key directly in the browser via `llmClient.ts`:
- **Groq API**: High-speed inference using `llama-3.3-70b-versatile`.
- **Google Gemini API**: Native multimodal integration with `gemini-2.5-flash`.
- **OpenAI API**: Industry-standard reasoning via `gpt-4o-mini`.
- **Anthropic Claude API**: In-depth explanations via `claude-3-5-sonnet`.

All keys are stored securely in the user's browser `localStorage` and dispatched directly to provider endpoints over HTTPS, bypassing third-party proxies.

### 6.2 Offline Deterministic Knowledge Base Fallback
If no API key is provided, or in disconnected air-gapped lab environments:
- The system activates the built-in offline knowledge engine (`fallbackKnowledge.ts`).
- Provides deep command-line references for over 20 core utilities (`nmap`, `curl`, `ssh`, `sudo`, `hashcat`, `crack`, `ps`, `grep`, `whoami`, `chisel`, etc.).
- Explains syntax, options, noise profiles, and tactical tips.

### 6.3 Context-Aware Prompt & Command Hooking
The Help Bot is connected directly to the central application Event Bus (`eventBus.ts`):
- **Last Executed Command**: Automatically detects the most recent terminal command executed by the user and provides a 1-click explanation.
- **Recommended Action**: Subscribes to the deterministic `OracleSolver` and `deriveNextIdeas` logic, suggesting the exact next command required to advance the active engagement.

---

## 7. Back End Design

The backend is engineered for high performance, serverless auto-scaling, and resilience:

### 7.1 Serverless Architecture (Node.js & Vercel API Routes)
- **Stateless Handlers**: Endpoints located under `/api/*` run as independent serverless microservices (`/api/auth/login`, `/api/auth/register`, `/api/auth/me`, `/api/profile/sync`, `/api/defense-logs`, `/api/reports`, `/api/oracle`).
- **Connection Pooling**: Utilizes `@neondatabase/serverless` over WebSocket/HTTP pipelines with sub-millisecond connection reuse.
- **Cryptographic Security**:
  - Passwords hashed using `scryptSync` with unique 16-byte cryptographically secure random salts.
  - Session authentication uses 32-byte cryptographically random tokens stored in database hashes (`SHA-256`) and transmitted via `HttpOnly`, `SameSite=Lax`, signed HMAC-SHA256 session cookies.

### 7.2 Data Synchronization Engine
- **Offline-First Persistence**: Local gameplay writes immediately to IndexedDB via Dexie.js.
- **Sync Queue & Conflict Handling**: Changes are queued in `syncQueue` and synchronized in the background to Neon Postgres when connectivity is present, ensuring uninterrupted play even during network drops.

---

## 8. Deployment Process

The project is structured for single-command continuous deployment:

```mermaid
flowchart LR
    A[Local Codebase] -->|Git Commit & Push| B[GitHub Repository]
    B -->|Webhook Trigger| C[Vercel CI/CD Pipeline]
    C -->|Build Step: vite build| D[Static Assets CDN]
    C -->|Serverless Functions: /api| E[Vercel Edge Network]
    E <-->|Encrypted Connection Pool| F[(Neon Serverless Postgres)]
```

### 8.1 Build & Verification Pipeline
1. **Type Checking**: Strict TypeScript validation:
   ```bash
   npx tsc --noEmit
   ```
2. **Unit & Integration Testing**: Automated Vitest test suite execution:
   ```bash
   npx vitest run
   ```
3. **Asset Compilation**: Production bundling with tree-shaking and minification:
   ```bash
   npm run build
   ```

### 8.2 Production Deployment Steps
1. Push committed code to the GitHub remote repository:
   ```bash
   git push origin main
   ```
2. Connect repository to [Vercel](https://vercel.com).
3. Set environment variables in the Vercel Project Dashboard:
   - `DATABASE_URL`: Connection string from Neon Postgres (e.g., `postgresql://user:pass@ep-pooler.neon.tech/neondb?sslmode=require`).
   - `SESSION_SECRET`: Minimum 32-character random string for HMAC-SHA256 cookie signing.
   - `GEMINI_API_KEY`: *(Optional)* Server-side API key for narrative hydration.
4. Vercel automatically compiles static assets and deploys serverless functions with global CDN routing.

---

## 9. SDG Mapped (Sustainable Development Goals)

GRIDSHIELD // OS directly aligns with the United Nations Sustainable Development Goals (UN SDGs):

### SDG 4: Quality Education (Target 4.4 & 4.7)
- **Substantially Increase Relevant Skills for Employment**: Imparts authentic technical competence in Linux systems administration, cloud perimeter security, network traffic analysis, and cryptographic hygiene.
- **Equitable Educational Access**: Runs entirely in modern web browsers on low-spec hardware without requiring paid enterprise lab subscriptions, virtual machines, or proprietary cloud accounts.

### SDG 9: Industry, Innovation, and Infrastructure (Target 9.1 & 9.c)
- **Resilient Infrastructure & Critical Cyberdefense**: Features Municipal Resilience engagements (e.g., Water SCADA treatment facility defense, regional hospital emergency grid isolation, port container terminal operations) teaching students how to safeguard critical societal infrastructure against ransomware and Advanced Persistent Threats (APTs).
- **Universal Information Technology Literacy**: Provides free, open learning scaffolding for modern cybersecurity standards.

### SDG 16: Peace, Justice, and Strong Institutions (Target 16.6)
- **Accountable and Transparent Institutions**: Educates administrators and defenders on audit logging, least-privilege compliance, and remediation of data leakage risks across enterprise and public institutions.

---

## 10. Conclusion and Future Work

### 10.1 Conclusion
GRIDSHIELD // OS proves that practical, dual-hat cybersecurity training does not require costly virtual machines or complex network setups. By implementing a high-fidelity client-side POSIX and network engine, coupling it with procedural scenario generation, and reinforcing learning through interactive AI guidance and Blue Team SOC countermeasures, the platform offers an accessible, safe, and engaging environment for the next generation of security professionals.

### 10.2 Future Work
- **Multiplayer Collaborative Red vs. Blue Competitions**: Real-time WebSocket matchmaking enabling simultaneous human Red Team attackers and Blue Team SOC defenders in shared enterprise network topologies.
- **Expanded Hardware Architectures & ICS Protocols**: Emulation of Modbus/TCP, DNP3, and BACnet industrial protocols for advanced OT/IoT infrastructure modeling.
- **Automated MITRE ATT&CK Certification Paths**: Structured career learning tracks with verifiable digital badges and cryptographic proof-of-completion credentials.
- **Voice-Enabled Terminal & AI Audio Copilot**: Real-time audio interaction with the AI assistant using Web Speech API and streaming speech-to-text models.

---

## 11. References

1. **MITRE ATT&CK® Enterprise Framework**: Matrices for Enterprise Tactics, Techniques, and Procedures (T1046, T1021.004, T1548.003, T1558.003). *https://attack.mitre.org/*
2. **MITRE D3FEND™**: Matrix of Defensive Cybersecurity Countermeasures (D3-CH, D3-DQ, D3-IT). *https://d3fend.mitre.org/*
3. **NIST Special Publication 800-61 Rev. 2**: *Computer Security Incident Handling Guide*. National Institute of Standards and Technology.
4. **OWASP Top 10 Web Application Security Risks**: Standards for Injection, Broken Access Control, and Cryptographic Failures. *https://owasp.org/Top10/*
5. **Dexie.js Documentation**: *Minimalistic Wrapper for IndexedDB*. *https://dexie.org/*
6. **React Flow / XYFlow Architecture**: *Interactive Node-Based UI Library*. *https://reactflow.dev/*
7. **United Nations Sustainable Development Goals**: *Targets 4, 9, and 16*. *https://sdgs.un.org/goals*
