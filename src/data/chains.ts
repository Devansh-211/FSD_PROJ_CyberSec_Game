// src/data/chains.ts
// Standardized Workflow Chains and Technique Prerequisite Hierarchy (D8, D11)

import type { WorkflowChain, WorkflowStep } from '../engine/phased/types';

export const WORKFLOW_CHAINS: Record<string, WorkflowChain> = {
  recon: {
    id: 'recon',
    name: 'Reconnaissance & Footprinting',
    description: 'Systematic external-to-internal surface enumeration and service fingerprinting.',
    category: 'recon',
    steps: [
      {
        id: 'recon_whois',
        name: 'Domain & IP Intelligence',
        command: 'whois',
        purpose: 'Query registrars and regional internet registries for IP ranges and contact info.',
        whereThisFits: 'Step 1 of Recon: Map out organization domains, CIDR netblocks, and ASN boundaries.',
        youNeedFirst: ['Target domain name or public IP address'],
        educationalConcept: 'Open-Source Intelligence (OSINT) and domain ownership attribution.'
      },
      {
        id: 'recon_discovery',
        name: 'Host Discovery (Ping Sweep)',
        command: 'nmap -sn',
        purpose: 'Determine which hosts are alive across the subnet without triggering IDS port alerts.',
        whereThisFits: 'Step 2 of Recon: Filter responsive hosts before running intensive port sweeps.',
        youNeedFirst: ['Target IP or CIDR block identified in DNS/Whois'],
        educationalConcept: 'ICMP echo and TCP SYN pinging to discover active nodes.'
      },
      {
        id: 'recon_portscan',
        name: 'Targeted Port Scanning',
        command: 'nmap -sS -p-',
        purpose: 'Enumerate open TCP and UDP listening ports across discovered responsive hosts.',
        whereThisFits: 'Step 3 of Recon: Locate listening services and entry points.',
        youNeedFirst: ['Host confirmed live via ping sweep or subnet map'],
        educationalConcept: 'Half-open SYN scanning to detect listening sockets without completing the 3-way handshake.'
      },
      {
        id: 'recon_version',
        name: 'Service Fingerprinting & Banner Grab',
        command: 'nmap -sV',
        purpose: 'Probe open ports with service detection probes to determine daemon types and versions.',
        whereThisFits: 'Step 4 of Recon: Identify outdated software and vulnerable patch levels.',
        youNeedFirst: ['List of open ports from prior port scan'],
        educationalConcept: 'Banner analysis and protocol handshakes to classify daemon versions.'
      },
      {
        id: 'recon_web',
        name: 'Web Technology & Header Audit',
        command: 'curl -I',
        purpose: 'Inspect HTTP response headers, server software, and WAF protection layers.',
        whereThisFits: 'Step 5 of Recon: Uncover web server stacks and reverse proxies before attacking.',
        youNeedFirst: ['Confirmed HTTP/HTTPS port open (e.g. 80, 443, 8080)'],
        educationalConcept: 'HTTP response header enumeration and server disclosures.'
      }
    ]
  },
  access: {
    id: 'access',
    name: 'Initial Access & Credential Cracking',
    description: 'Evidence recovery, hash identification, OSINT mutation, password cracking, and authenticated access.',
    category: 'access',
    steps: [
      {
        id: 'access_loot',
        name: 'Review Loot & Artifacts',
        command: 'cat / ls',
        purpose: 'Inspect captured files, memory dumps, or intercepted network data for credential hashes.',
        whereThisFits: 'Step 1 of Access: Extract password hashes and credential tokens from collected evidence.',
        youNeedFirst: ['Captured loot file or leaked database dump'],
        educationalConcept: 'Artifact analysis and triage of exfiltrated evidence.'
      },
      {
        id: 'access_hash_id',
        name: 'Identify Hash Algorithm',
        command: 'hash-identify',
        purpose: 'Determine hash format (MD5, SHA-256, NTLM, Kerberos TGS) and required hashcat mode.',
        whereThisFits: 'Step 2 of Access: Selecting the wrong hash mode causes zero hashes loaded or syntax errors.',
        youNeedFirst: ['Extracted hash string from loot or shadow file'],
        educationalConcept: 'Cryptographic hash signatures, digest length, and hashcat mode codes.'
      },
      {
        id: 'access_wordlist',
        name: 'Build Contextual OSINT Wordlist',
        command: 'wordlist builder',
        purpose: 'Combine target employee names, birth years, company acronyms, and common leet mutations.',
        whereThisFits: 'Step 3 of Access: Tailored wordlists crack complex corporate passwords 100x faster than rockyou.',
        youNeedFirst: ['OSINT dossier facts pinned from evidence or social elicitation'],
        educationalConcept: 'Targeted dictionary generation and human password creation heuristics.'
      },
      {
        id: 'access_crack',
        name: 'Hardware Hash Cracking Run',
        command: 'hashcat -m <mode>',
        purpose: 'Execute GPU/rig accelerated candidate generation against the targeted hash file.',
        whereThisFits: 'Step 4 of Access: Recover cleartext credentials from the identified hash.',
        youNeedFirst: ['Hash file', 'Correct -m mode flag', 'Wordlist file'],
        educationalConcept: 'GPU parallelization, dictionary attack with rule expansions, and potfile caching.'
      },
      {
        id: 'access_ssh',
        name: 'Authenticated Remote Login',
        command: 'ssh',
        purpose: 'Establish secure cryptographic session using recovered credentials or private key.',
        whereThisFits: 'Step 5 of Access: Gain an interactive shell on the remote host.',
        youNeedFirst: ['Target IP', 'SSH port open (22)', 'Valid username', 'Cleartext password or private key'],
        educationalConcept: 'SSH host-key exchange (known_hosts), PAM authentication, and pseudo-terminal allocation.'
      }
    ]
  },
  privesc: {
    id: 'privesc',
    name: 'Privilege Escalation & Domain Dominance',
    description: 'Local misconfiguration discovery, Kerberoasting, and administrative privilege escalation.',
    category: 'privesc',
    steps: [
      {
        id: 'privesc_enum',
        name: 'Local Privilege Auditing',
        command: 'linpeas / whoami',
        purpose: 'Inspect active token privileges, SUID binaries, sudo rights, and unquoted service paths.',
        whereThisFits: 'Step 1 of PrivEsc: Enumerate privilege boundaries and misconfigurations.',
        youNeedFirst: ['Low-privilege interactive shell on host'],
        educationalConcept: 'Principle of Least Privilege and local permission misconfigurations.'
      },
      {
        id: 'privesc_spn',
        name: 'Active Directory Kerberoasting',
        command: 'GetUserSPNs.py',
        purpose: 'Query Active Directory domain controller for Service Principal Names (SPNs) with associated user accounts.',
        whereThisFits: 'Step 2 of PrivEsc: Extract Kerberos TGS tickets encrypted with service account passwords.',
        youNeedFirst: ['Valid domain user credentials', 'Domain Controller IP and Kerberos KDC reachability'],
        educationalConcept: 'Kerberos TGS-REQ/TGS-REP protocol and offline TGS ticket cracking.'
      },
      {
        id: 'privesc_crack_tgs',
        name: 'TGS Ticket Decryption Run',
        command: 'hashcat -m 13100',
        purpose: 'Offline crack the Kerberos 5 TGS ticket (hashcat mode 13100) to obtain service account plaintext.',
        whereThisFits: 'Step 3 of PrivEsc: Crack high-privilege service account credentials.',
        youNeedFirst: ['Extracted .kirbi or $krb5tgs$ hash string from GetUserSPNs'],
        educationalConcept: 'Kerberos service account password cracking (Kerberoast mode 13100).'
      },
      {
        id: 'privesc_elevate',
        name: 'Elevated Shell Execution',
        command: 'sudo / psexec',
        purpose: 'Spawn an administrative or SYSTEM shell using cracked service credentials or sudo token.',
        whereThisFits: 'Step 4 of PrivEsc: Take complete control of host or domain controller.',
        youNeedFirst: ['Cracked service or admin credentials', 'Host access'],
        educationalConcept: 'Impersonation tokens and administrative remote execution.'
      }
    ]
  },
  pivot: {
    id: 'pivot',
    name: 'Network Pivoting & Lateral Movement',
    description: 'Bypassing network isolation and firewalls through compromised multi-homed hosts.',
    category: 'pivot',
    steps: [
      {
        id: 'pivot_interfaces',
        name: 'Dual-Homed Interface Discovery',
        command: 'ip route / ifconfig',
        purpose: 'Inspect network interfaces to discover secondary subnets and internal DMZ ranges.',
        whereThisFits: 'Step 1 of Pivot: Discover unroutable internal subnets behind perimeter hosts.',
        youNeedFirst: ['Shell access on perimeter host'],
        educationalConcept: 'Dual-homed network architecture and egress filtering.'
      },
      {
        id: 'pivot_tunnel',
        name: 'Dynamic SOCKS Proxy Setup',
        command: 'ssh -D / chisel',
        purpose: 'Establish an encrypted tunnel routing local operator traffic through the compromised host.',
        whereThisFits: 'Step 2 of Pivot: Enable tools on operator rig to reach internal subnets.',
        youNeedFirst: ['SSH access to dual-homed pivot node', 'Available local listening port'],
        educationalConcept: 'SSH dynamic port forwarding and SOCKS4/5 proxying.'
      },
      {
        id: 'pivot_internal_scan',
        name: 'Proxied Internal Network Scan',
        command: 'proxychains nmap',
        purpose: 'Scan deep internal servers (Database, Domain Controller) via the established tunnel.',
        whereThisFits: 'Step 3 of Pivot: Map out protected crown jewel networks.',
        youNeedFirst: ['Active SOCKS proxy tunnel established and verified'],
        educationalConcept: 'TCP proxy chains and latency implications of multi-hop pivots.'
      }
    ]
  },
  exfil: {
    id: 'exfil',
    name: 'Data Staging & Covert Exfiltration',
    description: 'Compressing, integrity checking, and covertly exfiltrating sensitive target assets.',
    category: 'exfil',
    steps: [
      {
        id: 'exfil_stage',
        name: 'Asset Staging & Compression',
        command: 'tar -czf / zip',
        purpose: 'Bundle sensitive customer databases, source code, or telemetry into an encrypted archive.',
        whereThisFits: 'Step 1 of Exfil: Prepare data payload for transmission.',
        youNeedFirst: ['Read permissions on target confidential files'],
        educationalConcept: 'Data minimization, staging, and archive compression.'
      },
      {
        id: 'exfil_hash',
        name: 'Cryptographic Checksum Verification',
        command: 'sha256sum',
        purpose: 'Generate SHA-256 integrity hash of staged archive prior to transfer.',
        whereThisFits: 'Step 2 of Exfil: Guarantee artifact integrity and provide proof for contract payout.',
        youNeedFirst: ['Staged archive file path'],
        educationalConcept: 'Cryptographic message digests and evidence chain-of-custody verification.'
      },
      {
        id: 'exfil_transfer',
        name: 'Secure Uplink Exfiltration',
        command: 'scp / rsync',
        purpose: 'Transfer staged archive over encrypted channel with bandwidth throttling.',
        whereThisFits: 'Step 3 of Exfil: Safely transport evidence to operator rig without triggering DLP spikes.',
        youNeedFirst: ['Staged file', 'Verified SHA-256 checksum', 'Operator exfil receiver ready'],
        educationalConcept: 'Encrypted exfiltration, data loss prevention (DLP) evasion, and uplink speed caps.'
      }
    ]
  }
};

/**
 * Locate a step definition across all workflow chains.
 */
export function getWorkflowStep(stepId: string): WorkflowStep | undefined {
  for (const chain of Object.values(WORKFLOW_CHAINS)) {
    const step = chain.steps.find((s) => s.id === stepId);
    if (step) return step;
  }
  return undefined;
}

/**
 * Locate the workflow chain most appropriate for a given command binary.
 */
export function getChainForCommand(binary: string): WorkflowChain | undefined {
  const norm = binary.toLowerCase().trim();
  if (['whois', 'dig', 'nmap', 'ping'].includes(norm)) return WORKFLOW_CHAINS.recon;
  if (['cat', 'ls', 'hashcat', 'john', 'hash-identify', 'ssh'].includes(norm)) return WORKFLOW_CHAINS.access;
  if (['linpeas', 'whoami', 'getuserspns.py', 'sudo', 'psexec'].includes(norm)) return WORKFLOW_CHAINS.privesc;
  if (['chisel', 'proxychains', 'ip', 'ifconfig'].includes(norm)) return WORKFLOW_CHAINS.pivot;
  if (['tar', 'zip', 'sha256sum', 'scp', 'rsync'].includes(norm)) return WORKFLOW_CHAINS.exfil;
  return undefined;
}

/**
 * Return prerequisite requirements for a binary to teach player what is needed first.
 */
export function getPrerequisitesForCommand(binary: string): string[] {
  const norm = binary.toLowerCase().trim();
  for (const chain of Object.values(WORKFLOW_CHAINS)) {
    for (const step of chain.steps) {
      if (step.command.toLowerCase().startsWith(norm)) {
        return step.youNeedFirst;
      }
    }
  }
  return [];
}

/**
 * Return the pedagogical "Where this fits" guidance string for a command.
 */
export function getWhereThisFits(binary: string): string {
  const norm = binary.toLowerCase().trim();
  for (const chain of Object.values(WORKFLOW_CHAINS)) {
    for (const step of chain.steps) {
      if (step.command.toLowerCase().startsWith(norm)) {
        return step.whereThisFits;
      }
    }
  }
  return `Technique belongs to general security operations pipeline.`;
}
