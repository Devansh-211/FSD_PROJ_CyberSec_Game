# GRIDSHIELD // OS — Persistent Red Team Career Simulator

```
   ____ ____  ___ ____  ____  _   _ ___ _____ _     ____  
  / ___|  _ \|_ _|  _ \/ ___|| | | |_ _| ____| |   |  _ \ 
 | |  _| |_) || || | | \___ \| |_| || ||  _| | |   | | | |
 | |_| |  _ < | || |_| |___) |  _  || || |___| |___| |_| |
  \____|_| \_\___|____/|____/|_| |_|___|_____|_____|____/ 
```

**GRIDSHIELD // OS** is an immersive, client-side cyber warfare simulator and educational red-team career sandbox built in React, TypeScript, Tailwind CSS, and dockview. Players assume the identity of an ethical offensive security operator executing black-box penetration tests, Active Directory kill chains, and lateral movements against deterministic simulated enterprise networks.

---

## ⚡ Key Highlights

- **100% Client-Side & Offline Simulation**: Powered by an in-browser deterministic simulation engine (`Mulberry32` PRNG) and indexed local storage (`Dexie` IndexedDB). Zero live exploits or harmful network calls.
- **Dual-Hat Philosophy**: Every offensive technique (reconnaissance, port scanning, Kerberoasting, DCSync, hash recovery, privilege escalation) maps directly to **MITRE ATT&CK®** techniques and concludes with actionable defensive remediation guidance and blue-team detection signals.
- **Goal-Based Command Dictionary & Phased Execution**: Full-featured simulated terminal shell supporting standard UNIX and cyber tooling (`nmap`, `curl`, `ssh`, `cat`, `grep`, `find`, `sudo`, `hashcat`, `GetUserSPNs.py`, `secretsdump.py`, `jobs`, `fg`, `kill`, and more).
- **Dockable Window Workspace**: Multi-pane dockable interface utilizing `dockview` with terminal sessions, visual topology graph, loot & case evidence boards, SOC SIEM alerts, and security codex.
- **Hardware Rig & Tactical Skills**: Upgrade custom computing rigs (T1 through T5 specs) and unlock offensive/defensive skill tree capabilities that actively affect command execution noise, duration, and stealth.

---

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- `npm` (v9 or higher)

### Installation

```bash
# Clone the repository
git clone https://github.com/your-username/gridshield.git
cd gridshield

# Install project dependencies
npm install
```

### Running Locally

```bash
# Start the Vite local development server
npm run dev
```

Visit [http://localhost:5173](http://localhost:5173) in your browser.

### Running Test Suite

```bash
# Execute Vitest test suites
npm test

# Build production bundle
npm run build
```

---

## 📖 Reference Manuals

- [COMMANDS.md](COMMANDS.md): Full simulated terminal command reference manual detailing supported syntax, noise tiers, and operational examples.
- [TECHNIQUES.md](TECHNIQUES.md): Catalog mapping simulated actions to MITRE ATT&CK® Tactics, Techniques, and defensive countermeasures.

---

## 🛡️ Educational Safety Notice

GRIDSHIELD // OS is developed strictly for educational and training purposes. All targets, company networks, employee dossiers, credentials, and machine topologies are synthetically generated inside browser memory. No functional offensive malware, exploits, or private key leaks are ever generated or executed.
