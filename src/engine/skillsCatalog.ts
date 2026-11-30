// src/engine/skillsCatalog.ts
// Operator Skill Tree & Arsenal Gear Progression Catalog

export interface SkillNode {
  id: string;
  name: string;
  category: 'recon' | 'stealth' | 'cracking' | 'active_directory' | 'social';
  description: string;
  icon: string;
  requiredRank: string;
  costCredits: number;
  costXP: number;
  prerequisiteId?: string;
  bonusSummary: string;
}

export interface ArsenalItem {
  id: string;
  name: string;
  type: 'hardware' | 'network' | 'payload' | 'intel';
  description: string;
  costCredits: number;
  statBonus: string;
  icon: string;
}

export const SKILL_TREE_CATALOG: SkillNode[] = [
  {
    id: 'recon_passive',
    name: 'Passive OSINT & Port Profiling',
    category: 'recon',
    description: 'Automates passive DNS footprinting and banner grabbing, revealing listening services upon subnet discovery.',
    icon: 'Radio',
    requiredRank: 'Trainee',
    costCredits: 80,
    costXP: 100,
    bonusSummary: '+15% reconnaissance speed and auto-identifies web services on newly scanned subnets',
  },
  {
    id: 'stealth_proxies',
    name: 'Encrypted Fast-Flux Onion Mesh',
    category: 'stealth',
    description: 'Rotates exit proxies through encrypted bulletproof networks, mitigating perimeter IDS signature matching.',
    icon: 'Shield',
    requiredRank: 'Junior Operator',
    costCredits: 200,
    costXP: 300,
    prerequisiteId: 'recon_passive',
    bonusSummary: 'Reduces network detection heat generation by 25% across all terminal offensive probes',
  },
  {
    id: 'wordlist_expansion',
    name: 'SecLists & RockYou 2024 Dictionaries',
    category: 'cracking',
    description: 'Pre-computed rainbow tables and tailored breach wordlists for high-speed offline credential cracking.',
    icon: 'Key',
    requiredRank: 'Junior Operator',
    costCredits: 250,
    costXP: 450,
    bonusSummary: 'Instantly cracks standard NTLM and SHA-256 hashes without requiring manual dictionary rules',
  },
  {
    id: 'deep_pretext_generator',
    name: 'Synthetic Persona Fabricator',
    category: 'social',
    description: 'Leverages AI profile intelligence to generate hyper-realistic spearphishing pretexts and spoofed headers.',
    icon: 'Mail',
    requiredRank: 'Red Team Associate',
    costCredits: 400,
    costXP: 750,
    prerequisiteId: 'recon_passive',
    bonusSummary: '+20% baseline success score on all Social Studio spearphishing campaigns',
  },
  {
    id: 'kerberos_golden_ticket',
    name: 'Kerberos Silver & Golden Ticket Engine',
    category: 'active_directory',
    description: 'Forges Kerberos TGS/TGT tickets using the KRBTGT domain key to bypass Kerberos pre-authentication.',
    icon: 'Terminal',
    requiredRank: 'Senior Operator',
    costCredits: 800,
    costXP: 1500,
    prerequisiteId: 'wordlist_expansion',
    bonusSummary: 'Grants instant Domain Admin equivalence upon compromising any Active Directory Domain Controller',
  },
  {
    id: 'zero_log_footprint',
    name: 'Process Hollowing & Memory Evasion',
    category: 'stealth',
    description: 'Reflective DLL injection directly inside legitimate svchost.exe memory space, bypassing Sysmon event logging.',
    icon: 'Zap',
    requiredRank: 'Lead Operator',
    costCredits: 1200,
    costXP: 2500,
    prerequisiteId: 'stealth_proxies',
    bonusSummary: 'Reduces Host and Identity detection heat by 40% when executing privilege escalation',
  },
];

export const ARSENAL_CATALOG: ArsenalItem[] = [
  // HARDWARE (3 Items)
  {
    id: 'gpu_rig_pro',
    name: '8x RTX 4090 Distributed Cracking Cluster',
    type: 'hardware',
    description: 'Accelerates offline GPU hashcat cracking throughput to 140+ GH/s with multi-GPU parallel dictionary mutation.',
    costCredits: 350,
    statBonus: '+50% Hashcat Cracking Speed & Cluster Telemetry',
    icon: 'Cpu',
  },
  {
    id: 'rubber_ducky_usb',
    name: 'Keystroke Injection Hardware Implant',
    type: 'hardware',
    description: 'Hardware HID emulator delivering sub-second pre-compiled shellcode stagers upon establishing initial foothold.',
    costCredits: 280,
    statBonus: '-40% Host Heat on Initial Foothold Compromise',
    icon: 'Zap',
  },
  {
    id: 'pwnagotchi_ai',
    name: 'Pwnagotchi AI Perimeter Sensor',
    type: 'hardware',
    description: 'Autonomous deep-reinforcement learning agent for passive WiFi beacon capture and perimeter port profiling.',
    costCredits: 320,
    statBonus: '+25% Passive Recon Discovery & -25% Sweep Heat',
    icon: 'Radio',
  },

  // NETWORK (3 Items)
  {
    id: 'shadow_vpn_relay',
    name: 'Offshore Non-Logging WireGuard Relays',
    type: 'network',
    description: 'Dedicated bulletproof anonymous exit nodes located in privacy-haven jurisdictions that cut VPN hop counterplay costs in half.',
    costCredits: 220,
    statBonus: 'VPN Hop counterplay cost slashed to ¤25',
    icon: 'Globe',
  },
  {
    id: 'bulletproof_c2',
    name: 'Fast-Flux Bulletproof C2 Mesh',
    type: 'network',
    description: 'Resilient multi-tiered reverse C2 proxy mesh with automated domain hopping and encrypted TLS SNI camouflage.',
    costCredits: 450,
    statBonus: '-30% Burn Meter Escalation on Perimeter Alerts',
    icon: 'Server',
  },
  {
    id: 'tor_exit_mesh',
    name: 'Encrypted Multi-Hop Tor Exit Mesh',
    type: 'network',
    description: 'Cascades offensive probes across 7-hop onion circuit paths with automated circuit flushing and zero egress telemetry.',
    costCredits: 260,
    statBonus: 'Proxy Chain cost ¤15 & -15% Network Heat',
    icon: 'Shield',
  },

  // PAYLOAD (3 Items)
  {
    id: 'cobalt_beacon_bof',
    name: 'Beacon Object File (BOF) Memory Loader',
    type: 'payload',
    description: 'Single-file C programs executed entirely within existing process memory spaces, bypassing Windows Sysmon and API hooking.',
    costCredits: 500,
    statBonus: '-30% Host Detection on Lateral Movement & DCSync',
    icon: 'Code',
  },
  {
    id: 'zero_day_macro',
    name: 'Polymorphic VBA/XLAM Macro Weaponizer',
    type: 'payload',
    description: 'Obfuscated document dropper featuring AMSI memory patching, VBA stomping, and sandbox evasion logic.',
    costCredits: 380,
    statBonus: '+0.15 Baseline Success Score in Social Studio',
    icon: 'FileText',
  },
  {
    id: 'edr_blindspot',
    name: 'Kernel-Level EDR Telemetry Silencer',
    type: 'payload',
    description: 'Leverages bring-your-own-vulnerable-driver (BYOVD) to blind kernel callbacks during event log clearance.',
    costCredits: 420,
    statBonus: '0% EDR Tamper Detection Risk on Log Purging',
    icon: 'Eye',
  },

  // INTEL (3 Items)
  {
    id: 'darkweb_breach_intel',
    name: 'Dark Web Corporate Credential Dump Feeds',
    type: 'intel',
    description: 'Commercial underground intelligence aggregator streaming leaked combo-lists and compromised employee password hashes.',
    costCredits: 400,
    statBonus: 'Pre-cracks 1 leaked employee credential at op start',
    icon: 'Database',
  },
  {
    id: 'shodan_enterprise',
    name: 'Shodan Enterprise Attack Surface Monitor',
    type: 'intel',
    description: 'Continuous passive perimeter reconnaissance database mapping exposed cloud assets, CVEs, and banners without firing active probes.',
    costCredits: 360,
    statBonus: 'Auto-maps perimeter ports with zero network heat',
    icon: 'Search',
  },
  {
    id: 'osint_graph_enricher',
    name: 'Maltego OSINT Entity & AD Graph Enricher',
    type: 'intel',
    description: 'Automated entity resolution engine linking target corporate executives, corporate emails, and Active Directory trust relationships.',
    costCredits: 300,
    statBonus: 'Discovers AD domain trusts & high-value targets',
    icon: 'Layers',
  },
];
