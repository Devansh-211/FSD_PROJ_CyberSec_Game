// src/data/skills/branches.ts
// Skill Tree V2: 6 Branches matching suites with typed Modifier payloads (D7)

import { Modifier } from '../../engine/modifiers/types';

export type SkillBranchId = 'recon' | 'web' | 'social' | 'network' | 'identity' | 'code' | 'resilience';
export type SkillNodeType = 'passive' | 'technique' | 'active' | 'keystone' | 'mastery';

export interface SkillNodeV2 {
  id: string;
  branch: SkillBranchId;
  name: string;
  type: SkillNodeType;
  tier: 1 | 2 | 3 | 4;
  description: string;
  icon: string;
  costPoints: number;
  prerequisites: string[];
  modifiers: Modifier[];
  keystoneDrawback?: string;
  samplePreview?: {
    command: string;
    beforeText: string;
    afterText: string;
  };
}

export const SKILL_BRANCHES: Record<SkillBranchId, { title: string; color: string; description: string }> = {
  recon: { title: 'Reconnaissance & Footprinting', color: '#38BDF8', description: 'Port scanning velocity, host enumeration, and scope intelligence.' },
  web: { title: 'Web Application Exploitation', color: '#10B981', description: 'HTTP proxy analysis, parameter tampering, and injection payloads.' },
  social: { title: 'Social Engineering & OSINT', color: '#F59E0B', description: 'Persona crafting, credential harvesting, and employee trust.' },
  network: { title: 'Network Architecture & Pivoting', color: '#818CF8', description: 'Tunneling, multi-hop routing, and lateral movement evasion.' },
  identity: { title: 'Identity & Access Architecture', color: '#F43F5E', description: 'IAM policies, access governance, credential auditing, and token extraction.' },
  code: { title: 'Code Audit & Reverse Engineering', color: '#60A5FA', description: 'Static analysis, decompilation, and zero-day patch minigames.' },
  resilience: { title: 'Resilience & Incident Response', color: '#10B981', description: 'Rapid containment, cascade mitigation, manual fallbacks, and NIST CSF 2.0 recovery velocity.' },
};

export const SKILL_TREE_V2: SkillNodeV2[] = [
  // --- RECON BRANCH ---
  {
    id: 'recon_efficient',
    branch: 'recon',
    name: 'Efficient Recon',
    type: 'passive',
    tier: 1,
    description: 'Optimizes probe packet scheduling, accelerating raw scan throughput.',
    icon: 'Radio',
    costPoints: 1,
    prerequisites: [],
    modifiers: [
      {
        id: 'mod_recon_efficient',
        source: { kind: 'skill', id: 'recon_efficient', name: 'Efficient Recon' },
        target: 'scanSpeed',
        op: 'mult',
        value: 1.15,
        stacking: 'stack',
      },
    ],
    samplePreview: {
      command: 'nmap 10.0.1.25',
      beforeText: 'Scan runtime: 12.0s',
      afterText: 'Scan runtime: 10.4s (-15% duration)',
    },
  },
  {
    id: 'recon_quiet_scanner',
    branch: 'recon',
    name: 'Quiet Scanner',
    type: 'passive',
    tier: 2,
    description: 'Fragments SYN probes to reduce SIEM detection alerts.',
    icon: 'Shield',
    costPoints: 1,
    prerequisites: ['recon_efficient'],
    modifiers: [
      {
        id: 'mod_recon_quiet',
        source: { kind: 'skill', id: 'recon_quiet_scanner', name: 'Quiet Scanner' },
        target: { command: 'nmap', stat: 'noise' },
        op: 'mult',
        value: 0.80, // -20% noise
        stacking: 'stack',
      },
    ],
    samplePreview: {
      command: 'nmap -sS 10.0.1.25',
      beforeText: 'Detection Heat: +15%',
      afterText: 'Detection Heat: +12% (-20% noise footprint)',
    },
  },
  {
    id: 'recon_keystone_blitz',
    branch: 'recon',
    name: 'Asynchronous Blitz',
    type: 'keystone',
    tier: 3,
    description: 'Massive port scan speed boost in exchange for increased network telemetry.',
    icon: 'Zap',
    costPoints: 2,
    prerequisites: ['recon_quiet_scanner'],
    keystoneDrawback: '+35% network detection heat on all aggressive scans',
    modifiers: [
      {
        id: 'mod_blitz_speed',
        source: { kind: 'skill', id: 'recon_keystone_blitz', name: 'Asynchronous Blitz' },
        target: 'scanSpeed',
        op: 'mult',
        value: 1.50,
        stacking: 'stack',
      },
      {
        id: 'mod_blitz_noise',
        source: { kind: 'skill', id: 'recon_keystone_blitz', name: 'Asynchronous Blitz' },
        target: 'noiseMult',
        op: 'mult',
        value: 1.35,
        stacking: 'stack',
      },
    ],
  },

  // --- IDENTITY / CRACKING BRANCH ---
  {
    id: 'identity_rule_crafting',
    branch: 'identity',
    name: 'Rule Crafting',
    type: 'passive',
    tier: 1,
    description: 'Custom password mutation rules that accelerate hash recovery.',
    icon: 'Key',
    costPoints: 1,
    prerequisites: [],
    modifiers: [
      {
        id: 'mod_rule_crafting',
        source: { kind: 'skill', id: 'identity_rule_crafting', name: 'Rule Crafting' },
        target: 'crackRate',
        op: 'mult',
        value: 1.25,
        stacking: 'stack',
      },
    ],
    samplePreview: {
      command: 'hashcat -m 1000 ntlm.hash',
      beforeText: 'Crack ETA: 40.0s',
      afterText: 'Crack ETA: 32.0s (+25% effective compute)',
    },
  },
  {
    id: 'identity_lean_tooling',
    branch: 'identity',
    name: 'Lean Tooling',
    type: 'passive',
    tier: 2,
    description: 'Optimizes memory allocations to support an additional simultaneous session slot.',
    icon: 'Terminal',
    costPoints: 1,
    prerequisites: ['identity_rule_crafting'],
    modifiers: [
      {
        id: 'mod_lean_tooling',
        source: { kind: 'skill', id: 'identity_lean_tooling', name: 'Lean Tooling' },
        target: 'maxSessions',
        op: 'add',
        value: 1,
        stacking: 'highest',
      },
    ],
  },

  // --- NETWORK / PIVOT BRANCH ---
  {
    id: 'network_pathfinder_basics',
    branch: 'network',
    name: 'Pathfinder Basics',
    type: 'passive',
    tier: 1,
    description: 'Enables high-efficiency attack graph route highlighting when hardware permits.',
    icon: 'Compass',
    costPoints: 1,
    prerequisites: [],
    modifiers: [
      {
        id: 'mod_pathfinder_assist',
        source: { kind: 'skill', id: 'network_pathfinder_basics', name: 'Pathfinder Basics' },
        target: 'pathfinder',
        op: 'add',
        value: 1,
        stacking: 'highest',
      },
    ],
  },
  {
    id: 'network_lotl',
    branch: 'network',
    name: 'Living off the Land',
    type: 'passive',
    tier: 2,
    description: 'Uses built-in system binaries to evade host-based behavioral detection.',
    icon: 'Shield',
    costPoints: 1,
    prerequisites: ['network_pathfinder_basics'],
    modifiers: [
      {
        id: 'mod_lotl',
        source: { kind: 'skill', id: 'network_lotl', name: 'Living off the Land' },
        target: 'noiseMult',
        op: 'mult',
        value: 0.90, // -10% noise
        stacking: 'stack',
      },
    ],
  },

  // --- SOCIAL BRANCH ---
  {
    id: 'social_graph_reader',
    branch: 'social',
    name: 'Social Graph Reader',
    type: 'passive',
    tier: 1,
    description: 'Extracts deep relationship metadata, boosting baseline spearphishing success.',
    icon: 'Users',
    costPoints: 1,
    prerequisites: [],
    modifiers: [
      {
        id: 'mod_social_graph',
        source: { kind: 'skill', id: 'social_graph_reader', name: 'Social Graph Reader' },
        target: 'successBonus',
        op: 'add',
        value: 20, // +20% success bonus
        stacking: 'stack',
      },
    ],
  },

  // --- CODE AUDIT BRANCH ---
  {
    id: 'code_clean_hands',
    branch: 'code',
    name: 'Clean Hands',
    type: 'passive',
    tier: 1,
    description: 'Carefully validates security patches, assisting in automated vulnerability remediation.',
    icon: 'FileCode',
    costPoints: 1,
    prerequisites: [],
    modifiers: [
      {
        id: 'mod_clean_hands',
        source: { kind: 'skill', id: 'code_clean_hands', name: 'Clean Hands' },
        target: 'hintDiscount',
        op: 'add',
        value: 25, // 25% discount on hints/assists
        stacking: 'stack',
      },
    ],
  },
  {
    id: 'code_decomp_wizard',
    branch: 'code',
    name: 'Decompiler Pro',
    type: 'technique',
    tier: 2,
    description: 'Optimizes regex parsing and AST traversal, accelerating token and secret discovery in codebases.',
    icon: 'Binary',
    costPoints: 1,
    prerequisites: ['code_clean_hands'],
    modifiers: [
      {
        id: 'mod_decomp_time',
        source: { kind: 'skill', id: 'code_decomp_wizard', name: 'Decompiler Pro' },
        target: 'timeMult',
        op: 'mult',
        value: 0.80,
        stacking: 'stack',
      },
    ],
  },
  {
    id: 'code_keystone_zero_day',
    branch: 'code',
    name: 'Zero-Day Synthesis',
    type: 'keystone',
    tier: 3,
    description: 'Synthesizes novel memory corruption primitives, boosting exploit reliability.',
    icon: 'Flame',
    costPoints: 2,
    prerequisites: ['code_decomp_wizard'],
    modifiers: [
      {
        id: 'mod_zero_day_success',
        source: { kind: 'skill', id: 'code_keystone_zero_day', name: 'Zero-Day Synthesis' },
        target: 'successBonus',
        op: 'add',
        value: 30,
        stacking: 'stack',
      },
    ],
  },

  // --- IDENTITY / CRACKING (Continued) ---
  {
    id: 'identity_kerberoast_pro',
    branch: 'identity',
    name: 'Kerberos Hunter',
    type: 'technique',
    tier: 3,
    description: 'Automates SPN ticket extraction and accelerates Kerberoasting hash recovery.',
    icon: 'KeyRound',
    costPoints: 2,
    prerequisites: ['identity_lean_tooling'],
    modifiers: [
      {
        id: 'mod_kerberoast_crack',
        source: { kind: 'skill', id: 'identity_kerberoast_pro', name: 'Kerberos Hunter' },
        target: 'crackRate',
        op: 'mult',
        value: 1.35,
        stacking: 'stack',
      },
      {
        id: 'mod_kerberoast_wordlist',
        source: { kind: 'skill', id: 'identity_kerberoast_pro', name: 'Kerberos Hunter' },
        target: 'wordlistSize',
        op: 'add',
        value: 50_000,
        stacking: 'stack',
      },
    ],
  },

  // --- NETWORK / PIVOT (Continued) ---
  {
    id: 'network_keystone_ghost',
    branch: 'network',
    name: 'Ghost Tunneling',
    type: 'keystone',
    tier: 3,
    description: 'Chains encrypted onion proxies across all pivot tunnels, drastically muffling telemetry.',
    icon: 'Radio',
    costPoints: 2,
    prerequisites: ['network_lotl'],
    keystoneDrawback: '+15% latency delay on remote commands',
    modifiers: [
      {
        id: 'mod_ghost_hops',
        source: { kind: 'skill', id: 'network_keystone_ghost', name: 'Ghost Tunneling' },
        target: 'proxyHops',
        op: 'add',
        value: 2,
        stacking: 'stack',
      },
      {
        id: 'mod_ghost_noise',
        source: { kind: 'skill', id: 'network_keystone_ghost', name: 'Ghost Tunneling' },
        target: 'noiseMult',
        op: 'mult',
        value: 0.80,
        stacking: 'stack',
      },
    ],
  },

  // --- SOCIAL (Continued) ---
  {
    id: 'social_pretext_architect',
    branch: 'social',
    name: 'Pretext Architect',
    type: 'technique',
    tier: 2,
    description: 'Crafts corporate pretext templates that accelerate employee interaction response times.',
    icon: 'Mail',
    costPoints: 1,
    prerequisites: ['social_graph_reader'],
    modifiers: [
      {
        id: 'mod_pretext_time',
        source: { kind: 'skill', id: 'social_pretext_architect', name: 'Pretext Architect' },
        target: 'timeMult',
        op: 'mult',
        value: 0.70,
        stacking: 'stack',
      },
    ],
  },
  {
    id: 'social_keystone_spoof',
    branch: 'social',
    name: 'Executive Spoofing',
    type: 'keystone',
    tier: 3,
    description: 'High-authority executive pretexting delivers massive click-through rates at heightened burn risk.',
    icon: 'Crown',
    costPoints: 2,
    prerequisites: ['social_pretext_architect'],
    keystoneDrawback: '+25% burn detection heat if target reports to SOC',
    modifiers: [
      {
        id: 'mod_spoof_success',
        source: { kind: 'skill', id: 'social_keystone_spoof', name: 'Executive Spoofing' },
        target: 'successBonus',
        op: 'add',
        value: 35,
        stacking: 'stack',
      },
      {
        id: 'mod_spoof_noise',
        source: { kind: 'skill', id: 'social_keystone_spoof', name: 'Executive Spoofing' },
        target: 'noiseMult',
        op: 'mult',
        value: 1.25,
        stacking: 'stack',
      },
    ],
  },

  // --- WEB APPLICATION BRANCH ---
  {
    id: 'web_parameter_tamper',
    branch: 'web',
    name: 'Parameter Tamperer',
    type: 'passive',
    tier: 1,
    description: 'Automates HTTP header fuzzing and parameter tampering during web requests.',
    icon: 'Globe',
    costPoints: 1,
    prerequisites: [],
    modifiers: [
      {
        id: 'mod_web_tamper',
        source: { kind: 'skill', id: 'web_parameter_tamper', name: 'Parameter Tamperer' },
        target: 'successBonus',
        op: 'add',
        value: 15,
        stacking: 'stack',
      },
    ],
  },
  {
    id: 'web_sql_ninja',
    branch: 'web',
    name: 'SQLi Injector',
    type: 'technique',
    tier: 2,
    description: 'Constructs blind SQL injection time-delay bypasses, dampening WAF alert signatures.',
    icon: 'Database',
    costPoints: 1,
    prerequisites: ['web_parameter_tamper'],
    modifiers: [
      {
        id: 'mod_sql_time',
        source: { kind: 'skill', id: 'web_sql_ninja', name: 'SQLi Injector' },
        target: { command: 'curl', stat: 'time' },
        op: 'mult',
        value: 0.75,
        stacking: 'stack',
      },
      {
        id: 'mod_sql_noise',
        source: { kind: 'skill', id: 'web_sql_ninja', name: 'SQLi Injector' },
        target: { command: 'curl', stat: 'noise' },
        op: 'mult',
        value: 0.85,
        stacking: 'stack',
      },
    ],
  },
  // --- RESILIENCE & INCIDENT RESPONSE BRANCH (SDG 9 & SDG 11) ---
  {
    id: 'resilience_rapid_triage',
    branch: 'resilience',
    name: 'Rapid Triage Telemetry',
    type: 'passive',
    tier: 1,
    description: 'Accelerates threat identification and alert classification across municipal networks.',
    icon: 'Activity',
    costPoints: 1,
    prerequisites: [],
    modifiers: [
      {
        id: 'mod_triage_acc',
        source: { kind: 'skill', id: 'resilience_rapid_triage', name: 'Rapid Triage Telemetry' },
        target: 'triageAccuracy',
        op: 'add',
        value: 20,
        stacking: 'stack',
      },
    ],
    samplePreview: {
      command: 'triage-alert alert_01',
      beforeText: 'Triage confidence: 75%',
      afterText: 'Triage confidence: 95% (+20% accuracy boost)',
    },
  },
  {
    id: 'resilience_segment_isolation',
    branch: 'resilience',
    name: 'Microsegment Isolation',
    type: 'active',
    tier: 2,
    description: 'Executes rapid firewall quarantine rules to isolate compromised hosts without disrupting uninfected lifelines.',
    icon: 'ShieldAlert',
    costPoints: 1,
    prerequisites: ['resilience_rapid_triage'],
    modifiers: [
      {
        id: 'mod_contain_speed',
        source: { kind: 'skill', id: 'resilience_segment_isolation', name: 'Microsegment Isolation' },
        target: 'containmentSpeed',
        op: 'mult',
        value: 1.35,
        stacking: 'stack',
      },
    ],
    samplePreview: {
      command: 'isolate-host 10.10.1.25',
      beforeText: 'Quarantine latency: 45s',
      afterText: 'Quarantine latency: 33s (+35% containment velocity)',
    },
  },
  {
    id: 'resilience_cascade_damper',
    branch: 'resilience',
    name: 'Cascade Damper Interlock',
    type: 'keystone',
    tier: 3,
    description: 'Pre-configures automated microgrid & water pumping islanding to halt cascading multi-sector outages.',
    icon: 'ZapOff',
    costPoints: 2,
    prerequisites: ['resilience_segment_isolation'],
    keystoneDrawback: 'Requires physical manual verification to re-synchronize to central grid.',
    modifiers: [
      {
        id: 'mod_cascade_damp',
        source: { kind: 'skill', id: 'resilience_cascade_damper', name: 'Cascade Damper Interlock' },
        target: 'cascadeDampening',
        op: 'mult',
        value: 1.50,
        stacking: 'stack',
      },
    ],
    samplePreview: {
      command: 'island-grid power_substation_a',
      beforeText: 'Dependent Outages: Water (DOWN), Rail (DOWN)',
      afterText: 'Dependent Outages: Water (ISLANDED - NORMAL), Rail (ISLANDED - NORMAL)',
    },
  },
  {
    id: 'resilience_immutable_restore',
    branch: 'resilience',
    name: 'Immutable Vault Restoration',
    type: 'mastery',
    tier: 4,
    description: 'Mastery over zero-trust backup vaults. Restores operational telemetry from cryptographic snapshots with zero RTO breaches.',
    icon: 'Archive',
    costPoints: 3,
    prerequisites: ['resilience_cascade_damper'],
    modifiers: [
      {
        id: 'mod_restore_eff',
        source: { kind: 'skill', id: 'resilience_immutable_restore', name: 'Immutable Vault Restoration' },
        target: 'budgetEfficiency',
        op: 'mult',
        value: 1.40,
        stacking: 'stack',
      },
    ],
    samplePreview: {
      command: 'restore-vault backup_manifest_2026',
      beforeText: 'Restoration SLA: 90 minutes (RTO at risk)',
      afterText: 'Restoration SLA: 18 minutes (100% RTO compliance)',
    },
  },
];

// Legacy V1 skill mapping to ensure backward compatibility with profiles saved with SKILL_TREE_CATALOG IDs
export const LEGACY_SKILL_MODIFIERS: Record<string, Modifier[]> = {
  recon_passive: [
    { id: 'leg_recon_speed', source: { kind: 'skill', id: 'recon_passive', name: 'Passive OSINT' }, target: 'scanSpeed', op: 'mult', value: 1.15, stacking: 'stack' },
    { id: 'leg_recon_port', source: { kind: 'skill', id: 'recon_passive', name: 'Passive OSINT' }, target: 'scanPortCap', op: 'add', value: 100, stacking: 'stack' },
  ],
  stealth_proxies: [
    { id: 'leg_stealth_noise', source: { kind: 'skill', id: 'stealth_proxies', name: 'Encrypted Proxies' }, target: 'noiseMult', op: 'mult', value: 0.75, stacking: 'stack' },
  ],
  wordlist_expansion: [
    { id: 'leg_wordlist_crack', source: { kind: 'skill', id: 'wordlist_expansion', name: 'SecLists Dictionaries' }, target: 'crackRate', op: 'mult', value: 1.30, stacking: 'stack' },
    { id: 'leg_wordlist_size', source: { kind: 'skill', id: 'wordlist_expansion', name: 'SecLists Dictionaries' }, target: 'wordlistSize', op: 'add', value: 50_000, stacking: 'stack' },
  ],
  deep_pretext_generator: [
    { id: 'leg_pretext_success', source: { kind: 'skill', id: 'deep_pretext_generator', name: 'Synthetic Persona' }, target: 'successBonus', op: 'add', value: 20, stacking: 'stack' },
  ],
  kerberos_golden_ticket: [
    { id: 'leg_kerb_success', source: { kind: 'skill', id: 'kerberos_golden_ticket', name: 'Golden Ticket' }, target: 'successBonus', op: 'add', value: 25, stacking: 'stack' },
  ],
  zero_log_footprint: [
    { id: 'leg_zero_log_noise', source: { kind: 'skill', id: 'zero_log_footprint', name: 'Process Hollowing' }, target: 'noiseMult', op: 'mult', value: 0.60, stacking: 'stack' },
  ],
};

