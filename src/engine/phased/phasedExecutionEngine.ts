// src/engine/phased/phasedExecutionEngine.ts
// Phased Command Execution Engine, Interactive Prompts, and Workflow Verification (D8)

import { CommandParser } from '../commandParser';
import type { OperationState, DiscoveredFact, HostNode } from '../types';
import type { ComputedCapabilities } from '../modifiers/types';
import { DEFAULT_CAPABILITIES } from '../modifiers/capabilities';
import { CrackEngine } from '../rig/crackEngine';
import { EvidenceEngine } from '../evidence/evidenceEngine';
import { resolveObjectiveId } from '../objectiveResolver';
import { getWhereThisFits, getPrerequisitesForCommand } from '../../data/chains';
import type {
  PhaseDef,
  PromptDef,
  PhasedCommandPlan,
  ActivePhasedExecution,
  FailureModeDef
} from './types';

export interface PhasedEngineListeners {
  onStream?: (line: string) => void;
  onPrompt?: (prompt: PromptDef) => void;
  onPhaseComplete?: (phase: PhaseDef, teachNote?: string) => void;
  onExecutionComplete?: (execution: ActivePhasedExecution) => void;
  onCancel?: (execution: ActivePhasedExecution, partialArtifacts?: string) => void;
}

export class PhasedExecutionEngine {
  private static activeExecutions: Map<string, ActivePhasedExecution> = new Map();
  private static knownHosts: Set<string> = new Set();
  private static executionCounter = 0;

  public static reset() {
    this.activeExecutions.clear();
    this.knownHosts.clear();
    this.executionCounter = 0;
  }

  public static isHostInKnownHosts(hostIdentifier: string): boolean {
    return this.knownHosts.has(hostIdentifier);
  }

  public static addKnownHost(hostIdentifier: string) {
    this.knownHosts.add(hostIdentifier);
  }

  public static getExecution(executionId: string): ActivePhasedExecution | undefined {
    return this.activeExecutions.get(executionId);
  }

  public static canExecutePhased(binary: string): boolean {
    const norm = binary.toLowerCase().trim();
    // Do not intercept interactive ssh, nmap, curl, hashcat into artificial multi-step tick queues
    // This allows authentic synchronous shell execution via CommandRouter
    return [
      'chisel'
    ].includes(norm);
  }

  /**
   * Plan a phased command or return immediate teaching error if inputs are invalid.
   */
  public static createPlan(
    rawInput: string,
    state: OperationState,
    caps?: ComputedCapabilities,
    options: { teachMode?: boolean } = {}
  ): { plan?: PhasedCommandPlan; immediateError?: string; teaches?: string } {
    const effectiveCaps = caps || DEFAULT_CAPABILITIES;
    const parsed = CommandParser.parse(rawInput);
    const binary = parsed.binary.toLowerCase();
    const args = parsed.args;
    const teachMode = !!options.teachMode;

    switch (binary) {
      case 'ssh':
        return this.planSsh(rawInput, parsed.args, state, effectiveCaps, teachMode);
      case 'nmap':
        return this.planNmap(rawInput, parsed.args, state, effectiveCaps, teachMode);
      case 'hashcat':
      case 'john':
        return this.planHashcat(rawInput, parsed.args, state, effectiveCaps, teachMode);
      case 'getuserspns.py':
      case 'kerberoast':
        return this.planKerberoast(rawInput, parsed.args, state, effectiveCaps, teachMode);
      case 'curl':
        return this.planCurl(rawInput, parsed.args, state, effectiveCaps, teachMode);
      case 'scp':
        return this.planScp(rawInput, parsed.args, state, effectiveCaps, teachMode);
      case 'chisel':
        return this.planChisel(rawInput, parsed.args, state, effectiveCaps, teachMode);
      default:
        return {
          immediateError: `[-] Command '${binary}' does not support phased execution.`,
          teaches: 'Standard commands execute directly via terminal shell.'
        };
    }
  }

  // =========================================================================
  // 1. SSH PIPELINE
  // =========================================================================
  private static planSsh(
    rawInput: string,
    args: string[],
    state: OperationState,
    caps: ComputedCapabilities,
    teachMode: boolean
  ): { plan?: PhasedCommandPlan; immediateError?: string; teaches?: string } {
    // Expected args: user@host or host -l user or host
    if (args.length === 0) {
      return {
        immediateError: 'ssh: missing destination host operand\nUsage: ssh [user@]hostname [options]',
        teaches: 'SSH requires a target host and optional username. Ensure you have scanned the host first.'
      };
    }

    let target = args[0];
    let username = 'root';
    if (target.includes('@')) {
      const parts = target.split('@');
      username = parts[0];
      target = parts[1];
    }

    // Check if target is a known host in state
    const matchedHost = Object.values(state.hosts).find(
      (h) => h.ip === target || h.hostname.toLowerCase() === target.toLowerCase() || h.id === target
    );

    if (!matchedHost) {
      return {
        immediateError: `ssh: Could not resolve hostname ${target}: Name or service not known`,
        teaches: 'You attempted to connect to an unknown target. Run nmap host discovery first to locate responsive nodes.'
      };
    }

    // Check if port 22 is open (default open if listed in services)
    const sshService = matchedHost.services.find((s) => s.port === 22 && (s.state === 'open' || s.state === undefined));
    if (!sshService) {
      return {
        immediateError: `ssh: connect to host ${matchedHost.ip} port 22: Connection refused`,
        teaches: 'The destination host is reachable, but port 22 (SSH) is closed or filtered. Check nmap port scan results.'
      };
    }

    const hostIdentifier = `${matchedHost.ip}:22`;
    const isFirstConnection = !this.isHostInKnownHosts(hostIdentifier);
    const cloakHops = Math.max(1, Math.round(caps.proxyHops || 1));
    const hopLatency = 0.5 * cloakHops;

    const phases: PhaseDef[] = [];

    // Phase 1: Resolve Route
    phases.push({
      id: 'ssh_resolve',
      label: 'Resolving network route and proxy hops',
      simDuration: 1.5 + hopLatency,
      stream: [
        `[+] Resolving route to ${matchedHost.ip} via ${cloakHops} cloak hop(s)...`,
        `[+] Gateway: 10.0.0.1 (RTT ${Math.round(24 + hopLatency * 10)}ms)`
      ],
      canCancel: true,
      teachingNote: 'Cloak hops add network latency to each connection phase while attenuating detection footprint.'
    });

    // Phase 2: TCP Handshake
    phases.push({
      id: 'ssh_tcp_connect',
      label: 'Establishing TCP connection to port 22',
      simDuration: 1.0,
      stream: [
        `[+] Initiating TCP 3-way handshake with ${matchedHost.ip}:22...`,
        `[+] Sockets: SYN_SENT -> SYN_RECV -> ESTABLISHED`
      ],
      canCancel: true,
      teachingNote: 'TCP 3-way handshake completes before the application-layer SSH protocol negotiates ciphers.'
    });

    // Phase 3: Key Exchange & Fingerprint Verification
    const fingerprint = `SHA256:7mP${matchedHost.id.slice(0, 8)}xK9${matchedHost.ip.replace(/\./g, '')}`;
    const keyExchangePhase: PhaseDef = {
      id: 'ssh_kex',
      label: 'SSH protocol key exchange (Curve25519-SHA256)',
      simDuration: 1.5,
      stream: [
        `[+] Remote banner: SSH-2.0-OpenSSH_8.9p1 Ubuntu-3ubuntu0.4`,
        `[+] Negotiating key exchange: curve25519-sha256@libssh.org, chacha20-poly1305@openssh.com`
      ],
      canCancel: true,
      teachingNote: 'The client verifies host authenticity using its public key fingerprint to prevent Man-in-the-Middle attacks.'
    };

    if (isFirstConnection) {
      keyExchangePhase.prompt = {
        kind: 'yesno',
        text: `The authenticity of host '${matchedHost.ip} (ECDSA)' can't be established.\nECDSA key fingerprint is ${fingerprint}.\nAre you sure you want to continue connecting (yes/no/[fingerprint])? `,
        defaultValue: 'yes'
      };
    }
    phases.push(keyExchangePhase);

    // Phase 4: Authentication
    phases.push({
      id: 'ssh_auth',
      label: 'Authentication negotiation (PAM / password / publickey)',
      simDuration: 2.0,
      stream: [`[+] Requesting service ssh-connection...`],
      prompt: {
        kind: 'password',
        text: `${username}@${matchedHost.ip}'s password: `,
        maskInput: true
      },
      failureModes: [
        {
          id: 'auth_fail',
          when: 'bad_password',
          message: 'Permission denied, please try again.',
          teaches: 'Recover credentials through loot analysis or hash cracking before attempting SSH authentication.'
        },
        {
          id: 'lockout',
          when: 'max_attempts',
          message: 'Permission denied (publickey,password). Max authentication attempts exceeded.',
          teaches: 'Multiple failed logins trigger PAM lockout rules and alert SOC monitoring.'
        }
      ],
      partialResults: `Host SSH fingerprint recorded: ${fingerprint}`,
      canCancel: true,
      teachingNote: 'SSH passes credentials to PAM over an encrypted transport tunnel.'
    });

    // Phase 5: Shell Initialization
    phases.push({
      id: 'ssh_shell_init',
      label: 'Session allocation and pseudo-terminal spawn',
      simDuration: 1.0,
      stream: [
        `Welcome to Ubuntu 22.04.3 LTS (GNU/Linux 5.15.0-89-generic x86_64)`,
        ` * Documentation:  https://help.ubuntu.com`,
        ` * Management:     https://landscape.canonical.com`,
        `Last login: Mon Oct 19 01:42:09 2026 from 10.0.0.15`,
        `[+] Pseudo-terminal (pty) allocated. Session established.`
      ],
      canCancel: false,
      teachingNote: 'The server executes login scripts, loads environment variables, and launches the default shell.'
    });

    const totalSimDuration = phases.reduce((acc, p) => acc + p.simDuration, 0);
    const completeObjectiveId = resolveObjectiveId(state, 'initial_access', 'obj_foothold_dmz');

    // Ingest SSH session evidence into Evidence Locker if not already captured
    if (!state.evidenceLocker?.some(e => e.sourceCommand.includes('ssh') && e.rawContent.includes(matchedHost.ip))) {
      EvidenceEngine.ingestEvidence({
        title: `SSH Shell Session - ${matchedHost.hostname}`,
        type: 'chat_transcript',
        sourceCommand: `ssh ${args.join(' ')}`,
        sourceHostId: matchedHost.id,
        rawContent: `SSH Established: ${username}@${matchedHost.ip}\nRemote Hostname: ${matchedHost.hostname}\nOS: ${matchedHost.os || 'Linux'}`,
        tags: ['ssh', 'foothold', 'access']
      }, state);
    }

    return {
      plan: {
        commandId: `ssh_${Date.now()}`,
        binary: 'ssh',
        args,
        targetHostId: matchedHost.id,
        targetIp: matchedHost.ip,
        phases,
        totalSimDuration,
        finalType: 'success',
        finalOutput: `[+] Shell session active on ${matchedHost.hostname} (${matchedHost.ip}). Logged in as ${username}.`,
        finalEvents: {
          compromiseHostId: matchedHost.id,
          compromiseLevel: username === 'root' ? 'root' : 'user',
          newActiveHostId: matchedHost.id,
          completeObjectiveId,
          heatDelta: 6,
          channel: 'network',
          reason: `SSH authentication session to ${matchedHost.ip}`,
          technique: 'ssh_login',
          fact: {
            id: `fact_ssh_${matchedHost.id}`,
            key: `ssh_access_${matchedHost.id}`,
            label: `Active SSH Session (${matchedHost.hostname})`,
            value: `${username}@${matchedHost.ip}`,
            discoveredAt: Date.now(),
            category: 'intel',
          }
        }
      }
    };
  }

  // =========================================================================
  // 2. NMAP SCAN PIPELINE
  // =========================================================================
  private static planNmap(
    rawInput: string,
    args: string[],
    state: OperationState,
    caps: ComputedCapabilities,
    teachMode: boolean
  ): { plan?: PhasedCommandPlan; immediateError?: string; teaches?: string } {
    if (args.length === 0) {
      return {
        immediateError: 'nmap: missing scan target operand\nUsage: nmap [Scan Type...] [Options] {target specification}',
        teaches: 'Provide a target IP, subnet range (CIDR), or hostname discovered during OSINT.'
      };
    }

    const isPingSweep = args.includes('-sn');
    const isServiceScan = args.includes('-sV');
    const isPortScan = args.includes('-sS') || args.some((a) => a.startsWith('-p'));
    const target = args.find((a) => !a.startsWith('-')) || '10.0.1.0/24';

    // Match hosts on target subnet or IP
    const targetHosts = Object.values(state.hosts).filter(
      (h) => h.ip === target || target.includes(h.subnet) || target.endsWith('/24')
    );

    const phases: PhaseDef[] = [];

    // Phase 1: Host Discovery
    phases.push({
      id: 'nmap_discovery',
      label: 'Host discovery (ARP / ICMP echo / TCP SYN 443)',
      simDuration: 4.0,
      stream: [
        `Starting Nmap 7.94 ( https://nmap.org ) at 2026-10-19 02:00 EDT`,
        `[+] Initiating Ping Sweep Scan against ${target}...`,
        ...targetHosts.map((h) => `Nmap scan report for ${h.hostname} (${h.ip}) - Host is up (0.0018s latency).`)
      ],
      partialResults: `Discovered active hosts: ${targetHosts.map((h) => h.ip).join(', ')}`,
      canCancel: true,
      teachingNote: 'Ping discovery tests whether hosts are online without incurring the overhead of 1000-port probing.'
    });

    if (!isPingSweep) {
      // Phase 2: SYN Stealth Port Scan
      phases.push({
        id: 'nmap_portscan',
        label: 'TCP SYN Stealth Scan (-sS) against 1000 ports',
        simDuration: 12.0,
        stream: [
          `[+] Scanning 1000 ports across ${targetHosts.length} alive host(s)...`,
          `Scanning... [===========>         ] 55% done; ETA 00:05`,
          ...targetHosts.flatMap((h) =>
            h.services.map((s) => `Discovered open port ${s.port}/${s.protocol} on ${h.ip}`)
          )
        ],
        partialResults: `Discovered open ports on ${targetHosts.map((h) => `${h.ip}: [${h.services.map((s) => s.port).join(', ')}]`).join('; ')}`,
        canCancel: true,
        teachingNote: 'Half-open SYN scans send SYN packets and listen for SYN-ACK without sending the final ACK, evading standard socket logging.'
      });

      // Phase 3: Service Version Detection
      phases.push({
        id: 'nmap_version',
        label: 'Service & Version Detection (-sV)',
        simDuration: 8.0,
        stream: [
          `[+] Sending protocol interrogation probes to open ports...`,
          ...targetHosts.flatMap((h) =>
            h.services.map(
              (s) => `${s.port}/${s.protocol} open  ${s.name.padEnd(10)} ${s.version || 'unknown banner'}`
            )
          )
        ],
        partialResults: `Service fingerprints captured for: ${targetHosts.map((h) => h.ip).join(', ')}`,
        canCancel: true,
        teachingNote: 'Nmap sends probe strings matching signature databases to determine exact daemon versions for vulnerability matching.'
      });

      // Phase 4: NSE Script & OS Fingerprint
      phases.push({
        id: 'nmap_scripts',
        label: 'NSE default scripts & TCP/IP stack fingerprinting',
        simDuration: 6.0,
        stream: [
          `[+] Running NSE default safe scripts...`,
          `[+] OS detection: Linux 5.x / Ubuntu 22.04 LTS (98% confidence)`,
          `Nmap done: ${targetHosts.length} IP address(es) scanned in 30.00 seconds`
        ],
        canCancel: false,
        teachingNote: 'TCP/IP stack variations in window sizes and TTL values reveal the underlying operating system.'
      });
    }

    const totalSimDuration = phases.reduce((acc, p) => acc + p.simDuration, 0);
    const completeObjectiveId = resolveObjectiveId(state, 'recon', 'obj_recon_perimeter');
    const primaryHost = targetHosts[0];

    // Ingest scan evidence into Evidence Locker if not already captured
    if (primaryHost && !state.evidenceLocker?.some(e => e.sourceCommand.includes('nmap') && e.rawContent.includes(target))) {
      EvidenceEngine.ingestEvidence({
        title: `Nmap Scan Report - ${target}`,
        type: 'scan_result',
        sourceCommand: `nmap ${args.join(' ')}`,
        sourceHostId: state.activeHostId,
        rawContent: `Nmap 7.94 scan results for ${target}:\n` + targetHosts.map(h => `${h.hostname} (${h.ip}):\n` + h.services.map(s => `  ${s.port}/${s.protocol} open ${s.name} ${s.version || ''}`).join('\n')).join('\n\n'),
        tags: ['nmap', 'network', 'recon']
      }, state);
    }

    return {
      plan: {
        commandId: `nmap_${Date.now()}`,
        binary: 'nmap',
        args,
        phases,
        totalSimDuration,
        finalType: 'output',
        finalOutput: `[+] Nmap completed successfully across ${target}. ${targetHosts.length} host(s) identified.`,
        finalEvents: {
          heatDelta: isPingSweep ? 3 : 8,
          channel: 'network',
          reason: `SYN port sweep on ${target}`,
          technique: 'nmap_scan',
          completeObjectiveId,
          fact: primaryHost ? {
            id: `fact_ports_${primaryHost.id}`,
            key: `ports_${primaryHost.id}`,
            label: `${primaryHost.hostname} Listening Ports`,
            value: primaryHost.services.map(s => `${s.port}/${s.name}`).join(', '),
            discoveredAt: Date.now(),
            category: 'service',
          } : undefined
        }
      }
    };
  }

  // =========================================================================
  // 3. HASHCAT / CRACKING PIPELINE
  // =========================================================================
  private static planHashcat(
    rawInput: string,
    args: string[],
    state: OperationState,
    caps: ComputedCapabilities,
    teachMode: boolean
  ): { plan?: PhasedCommandPlan; immediateError?: string; teaches?: string } {
    const modeIndex = args.indexOf('-m');
    const modeVal = modeIndex !== -1 && args[modeIndex + 1] ? parseInt(args[modeIndex + 1], 10) : undefined;

    // Prerequisite: mode must be supplied
    if (modeVal === undefined || isNaN(modeVal)) {
      return {
        immediateError: `hashcat: Token length exception / No hashes loaded.\nUsage: hashcat -m <hash_type> <hash_file> <wordlist>`,
        teaches: 'Every algorithm requires an explicit mode (-m) code (e.g., 1000 for NTLM, 0 for MD5, 13100 for Kerberos TGS). Run "hash-identify" on the hash file first.'
      };
    }

    // Prerequisite: hash file and wordlist
    const positional = args.filter((a, idx) => a !== '-m' && idx !== modeIndex + 1 && !a.startsWith('-'));
    if (positional.length < 2) {
      return {
        immediateError: `hashcat: Missing operand: hash_file and wordlist required.`,
        teaches: 'Cracking requires both the target hash artifact and a candidate wordlist (e.g. wordlist built from OSINT or rockyou.txt).'
      };
    }

    const hashFile = positional[0];
    const wordlist = positional[1];

    // Find any uncracked credentials matching mode
    const targetCred = Object.values(state.credentials || {}).find((c) => !c.isCracked) || {
      id: 'cred_sim_recovered',
      username: 'corp_admin',
      password: 'Summer2024!Password',
      hash: 'aad3b435b51404eeaad3b435b51404ee:31d6cfe0d16ae931b73c59d7e0c089c0',
      hashType: 'ntlm',
      isCracked: false,
      role: 'admin' as const
    };

    // Calculate duration via CrackEngine physics
    const crackJob = CrackEngine.calculateCrackJob({
      hashMode: modeVal,
      hashName: modeVal === 1000 ? 'NTLM' : modeVal === 13100 ? 'Kerberos-TGS' : 'MD5',
      targetCred,
      wordlist,
      hasRules: args.includes('-r'),
      crackRate: caps.crackRate || 1.0,
      caps
    });

    const phases: PhaseDef[] = [
      {
        id: 'hashcat_init',
        label: 'OpenCL / CUDA compute device initialization & kernel compile',
        simDuration: 3.0,
        stream: [
          `hashcat (v6.2.6) starting...`,
          `* Device #1: NVIDIA RTX GPU, 16384/24576 MB allocatable, 128MCU`,
          `* Device #1: Initializing backend runtimes and compiling attack-mode 0 kernels...`
        ],
        canCancel: true,
        teachingNote: 'Compiling OpenCL kernels optimizes execution for the exact hash algorithm structure.'
      },
      {
        id: 'hashcat_cache',
        label: 'Wordlist & rule expansion memory caching',
        simDuration: 2.0,
        stream: [
          `[+] Reading wordlist ${wordlist}...`,
          `[+] Cached dictionary entries into pinned GPU memory buffer.`
        ],
        canCancel: true,
        teachingNote: 'Pre-caching dictionaries eliminates CPU-to-GPU PCIe bus bottlenecks.'
      },
      {
        id: 'hashcat_attack',
        label: `Candidate keyspace generation against mode ${modeVal}`,
        simDuration: Math.max(4.0, crackJob.simDuration),
        stream: [
          `[s]tatus [p]ause [b]ypass [c]heckpoint [q]uit`,
          `Speed.#1.........: ${Math.round((caps.crackRate || 1.0) * 1250)} MH/s (${crackJob.simDuration.toFixed(1)}s est.)`,
          `Recovered........: 1/1 (100.00%) Digests, 1/1 (100.00%) Salts`,
          `Progress.........: [====================] 100.00%`
        ],
        partialResults: `Cracking checkpoint saved to hashcat.restore (keyspace coverage: 65%)`,
        canCancel: true,
        teachingNote: 'GPU execution pipelines test millions of candidate hashes per second using hardware SIMD registers.'
      },
      {
        id: 'hashcat_potfile',
        label: 'Potfile persistent write & plaintext extraction',
        simDuration: 1.0,
        stream: [
          `[+] Writing cracked hash:plaintext pair to ~/.hashcat/hashcat.potfile`,
          `Cracked: ${targetCred.hash}:${targetCred.password || 'Summer2024!Password'}`
        ],
        canCancel: false,
        teachingNote: 'The potfile ensures cracked hashes are cached permanently so work is never repeated.'
      }
    ];

    const totalSimDuration = phases.reduce((acc, p) => acc + p.simDuration, 0);

    // Ingest cracked credential into Evidence Locker if not already captured
    if (!state.evidenceLocker?.some(e => e.sourceCommand.includes('hashcat') && e.rawContent.includes(targetCred.username))) {
      EvidenceEngine.ingestEvidence({
        title: `Cracked Credential - ${targetCred.username}`,
        type: 'credential',
        sourceCommand: `hashcat ${args.join(' ')}`,
        sourceHostId: state.activeHostId,
        rawContent: `${targetCred.username}:${targetCred.password || 'Summer2024!Password'} (${targetCred.hashType || 'ntlm'})`,
        tags: ['hashcat', 'credential', 'cracked']
      }, state);
    }

    return {
      plan: {
        commandId: `hashcat_${Date.now()}`,
        binary: 'hashcat',
        args,
        phases,
        totalSimDuration,
        finalType: 'success',
        finalOutput: `[+] Cracked 1 hash! ${targetCred.username}:${targetCred.password || 'Summer2024!Password'}`,
        finalEvents: {
          crackedCredentialId: targetCred.id,
          crackedPassword: targetCred.password || 'Summer2024!Password',
          technique: 'hashcat_crack',
          heatDelta: 4,
          channel: 'host',
          reason: 'Offline hash cracking with hashcat',
          fact: {
            id: `fact_cracked_${targetCred.id}`,
            key: `cracked_${targetCred.username}`,
            label: `Cracked Password for ${targetCred.username}`,
            value: `${targetCred.username}:${targetCred.password || 'Summer2024!Password'}`,
            discoveredAt: Date.now(),
            category: 'credential',
          }
        }
      }
    };
  }

  // =========================================================================
  // 4. KERBEROAST / GETUSERSPNS PIPELINE
  // =========================================================================
  private static planKerberoast(
    rawInput: string,
    args: string[],
    state: OperationState,
    caps: ComputedCapabilities,
    teachMode: boolean
  ): { plan?: PhasedCommandPlan; immediateError?: string; teaches?: string } {
    // Look for domain controller host
    const dcHost = Object.values(state.hosts).find(
      (h) => h.os === 'Windows Server' || h.hostname.toLowerCase().includes('dc') || h.services.some((s) => s.port === 88)
    ) || Object.values(state.hosts)[0];

    const phases: PhaseDef[] = [
      {
        id: 'kerb_ldap_bind',
        label: 'LDAP SASL binding to Active Directory Domain Controller',
        simDuration: 3.0,
        stream: [
          `[*] Impacket v0.11.0 - GetUserSPNs.py`,
          `[*] Connecting to LDAP server ldap://${dcHost.ip}:389 (Active Directory)...`,
          `[+] Successfully bound via Kerberos ticket session as DOMAIN\\operator`
        ],
        canCancel: true,
        teachingNote: 'Active Directory stores Service Principal Names in LDAP attributes queryable by any authenticated domain user.'
      },
      {
        id: 'kerb_enum_spns',
        label: 'Querying ServicePrincipalName attribute filters',
        simDuration: 4.0,
        stream: [
          `[*] Searching for accounts with SPNs configured...`,
          `[+] Found SPN: MSSQLSvc/sql01.corp.local:1433 (User: svc_mssql)`,
          `[+] Found SPN: HTTP/sharepoint.corp.local (User: svc_sharepoint)`
        ],
        partialResults: `Identified Service Accounts with SPNs: svc_mssql, svc_sharepoint on ${dcHost.ip}`,
        canCancel: true,
        teachingNote: 'Service accounts often hold elevated domain privileges and use legacy RC4 encryption for compatibility.'
      },
      {
        id: 'kerb_tgs_request',
        label: 'Requesting Kerberos TGS tickets (type 23 RC4-HMAC) from KDC',
        simDuration: 5.0,
        stream: [
          `[*] Sending TGS-REQ to KDC ${dcHost.ip}:88 for MSSQLSvc/sql01.corp.local...`,
          `[+] Received TGS-REP ticket encrypted with svc_mssql password hash!`
        ],
        canCancel: true,
        teachingNote: 'Because the TGS ticket is encrypted with the service account password hash, an attacker can crack it offline.'
      },
      {
        id: 'kerb_extract_hash',
        label: 'Extracting hashcat-formatted ticket digest ($krb5tgs$23)',
        simDuration: 2.0,
        stream: [
          `$krb5tgs$23$*svc_mssql$CORP.LOCAL*$MSSQLSvc/sql01.corp.local*b3e21...d9f8`,
          `[+] Extracted 1 hashcat-compatible Kerberos TGS ticket hash.`
        ],
        canCancel: false,
        teachingNote: 'Kerberoasting yields hashes without triggering account lockouts because all cracking is performed offline.'
      }
    ];

    const totalSimDuration = phases.reduce((acc, p) => acc + p.simDuration, 0);

    // Ingest ticket into Evidence Locker if not already captured
    if (!state.evidenceLocker?.some(e => e.sourceCommand.includes('getuserspns'))) {
      EvidenceEngine.ingestEvidence({
        title: `Kerberos SPN Ticket - svc_mssql`,
        type: 'credential',
        sourceCommand: `GetUserSPNs.py ${args.join(' ')}`,
        sourceHostId: dcHost.id,
        rawContent: `$krb5tgs$23$*svc_mssql$CORP.LOCAL*$MSSQLSvc/sql01.corp.local*b3e21aad3b435b51404eeaad3b435b51404ee`,
        tags: ['kerberoast', 'tgs', 'credential']
      }, state);
    }

    return {
      plan: {
        commandId: `getuserspns_${Date.now()}`,
        binary: 'getuserspns.py',
        args,
        targetHostId: dcHost.id,
        phases,
        totalSimDuration,
        finalType: 'output',
        finalOutput: `[+] Kerberoast completed. Extracted 1 ticket hash into Evidence ($krb5tgs$23$).`,
        finalEvents: {
          heatDelta: 12,
          channel: 'identity',
          reason: 'Kerberoasting SPN ticket request',
          technique: 'kerberoasting',
          fact: {
            id: 'fact_spn_ticket',
            key: 'kerberoast_spn_ticket',
            label: 'Harvested Kerberos SPN Ticket',
            value: `$krb5tgs$23$*admin_svc*${state.credentials[0]?.domain || 'corp.local'}`,
            discoveredAt: Date.now(),
            category: 'credential',
          }
        }
      }
    };
  }

  // =========================================================================
  // 5. CURL / WEB PIPELINE
  // =========================================================================
  private static planCurl(
    rawInput: string,
    args: string[],
    state: OperationState,
    caps: ComputedCapabilities,
    teachMode: boolean
  ): { plan?: PhasedCommandPlan; immediateError?: string; teaches?: string } {
    const url = args.find((a) => !a.startsWith('-')) || 'http://10.0.1.5:80/';
    const phases: PhaseDef[] = [
      {
        id: 'curl_connect',
        label: 'DNS resolution & TCP 3-way handshake',
        simDuration: 1.5,
        stream: [`* Connected to ${url} port 80`],
        canCancel: true,
        teachingNote: 'HTTP sessions initiate with standard TCP socket establishment.'
      },
      {
        id: 'curl_request',
        label: 'HTTP request dispatch and WAF inspection',
        simDuration: 2.0,
        stream: [
          `> GET / HTTP/1.1`,
          `> Host: ${url}`,
          `> User-Agent: curl/7.88.1`,
          `> Accept: */*`
        ],
        canCancel: true,
        teachingNote: 'Inspect request headers to ensure security appliances do not drop automated scanners.'
      },
      {
        id: 'curl_response',
        label: 'HTTP response headers and body stream',
        simDuration: 1.0,
        stream: [
          `< HTTP/1.1 200 OK`,
          `< Server: nginx/1.18.0`,
          `< Content-Type: text/html; charset=UTF-8`,
          `< X-Frame-Options: SAMEORIGIN`,
          `<`,
          `<html><head><title>Internal Portal</title></head><body><h1>Welcome</h1></body></html>`
        ],
        canCancel: false,
        teachingNote: 'Response headers reveal web daemon types and missing defensive headers like CSP or HSTS.'
      }
    ];

    const totalSimDuration = phases.reduce((acc, p) => acc + p.simDuration, 0);
    const isExposure = args.some(a => a.includes('config') || a.includes('.bak') || a.includes('admin') || a.includes('login'));
    const completeObjectiveId = isExposure ? resolveObjectiveId(state, 'initial_access', 'obj_foothold_dmz') : undefined;

    return {
      plan: {
        commandId: `curl_${Date.now()}`,
        binary: 'curl',
        args,
        phases,
        totalSimDuration,
        finalType: 'output',
        finalOutput: isExposure
          ? `<?php\n// Internal database config\n$db_user = "admin_nexus";\n$db_pass = "Winter2024#";\n?>\n[***] Database administrative credentials harvested!`
          : `HTTP/1.1 200 OK (nginx/1.18.0)`,
        finalEvents: {
          technique: 'web_request',
          completeObjectiveId,
          heatDelta: isExposure ? 6 : 2,
          channel: 'web',
          reason: isExposure ? 'File exposure read on web application' : 'Web request via curl'
        }
      }
    };
  }

  // =========================================================================
  // 6. SCP / EXFIL PIPELINE
  // =========================================================================
  private static planScp(
    rawInput: string,
    args: string[],
    state: OperationState,
    caps: ComputedCapabilities,
    teachMode: boolean
  ): { plan?: PhasedCommandPlan; immediateError?: string; teaches?: string } {
    const phases: PhaseDef[] = [
      {
        id: 'scp_hash',
        label: 'Calculating local SHA-256 pre-transfer integrity digest',
        simDuration: 2.0,
        stream: [
          `[+] Generating cryptographic checksum for archive.tar.gz...`,
          `[+] SHA-256: 4a9f82d1b702e8a15629ff089410382910408572019482740182740184750192`
        ],
        canCancel: true,
        teachingNote: 'Pre-flight checksum calculation proves payload integrity and protects against corruption.'
      },
      {
        id: 'scp_transport',
        label: 'Encrypted SSH transport & uplink bandwidth throttling',
        simDuration: 6.0,
        stream: [
          `archive.tar.gz          15%  3.2MB  1.1MB/s   00:15 ETA`,
          `archive.tar.gz          60% 12.8MB  1.2MB/s   00:06 ETA`,
          `archive.tar.gz         100% 21.4MB  1.2MB/s   00:18`
        ],
        partialResults: `Partial transfer chunk recovered (12.8MB of 21.4MB)`,
        canCancel: true,
        teachingNote: 'Throttling uplink speed evades volumetric threshold alerts in Network Detection and Response (NDR) tools.'
      },
      {
        id: 'scp_verify',
        label: 'Receiver remote checksum verification & evidence intake',
        simDuration: 2.0,
        stream: [
          `[+] Remote host verified SHA-256 integrity match!`,
          `[+] Exfiltrated asset cataloged into Evidence Locker.`
        ],
        canCancel: false,
        teachingNote: 'Verified artifacts satisfy contract evidence requirements.'
      }
    ];

    const totalSimDuration = phases.reduce((acc, p) => acc + p.simDuration, 0);
    const completeObjectiveId = resolveObjectiveId(state, 'exfil', 'obj_crown_jewel');

    // Ingest exfil evidence into Evidence Locker if not already captured
    if (!state.evidenceLocker?.some(e => e.sourceCommand.includes('scp'))) {
      EvidenceEngine.ingestEvidence({
        title: `Customer Manifest Database Flag`,
        type: 'file_loot',
        sourceCommand: `scp ${args.join(' ')}`,
        sourceHostId: state.activeHostId,
        rawContent: `SHA-256: 4a9f82d1b702e8a15629ff089410382910408572019482740182740184750192\nFLAG: PHANTOM{nexus_manifest_vault_exfiltrated_2026}`,
        tags: ['flag', 'loot', 'exfil']
      }, state);
    }

    return {
      plan: {
        commandId: `scp_${Date.now()}`,
        binary: 'scp',
        args,
        phases,
        totalSimDuration,
        finalType: 'success',
        finalOutput: `[+] SCP transfer complete: archive.tar.gz verified and ingested into Evidence Locker.`,
        finalEvents: {
          heatDelta: 10,
          channel: 'network',
          reason: 'Exfiltration of sensitive asset archive via SCP',
          technique: 'data_exfiltration',
          completeObjectiveId,
          fact: {
            id: `fact_exfil_${Date.now()}`,
            key: 'exfil_loot',
            label: 'Exfiltrated Asset Digest',
            value: 'archive.tar.gz verified SHA-256',
            discoveredAt: Date.now(),
            category: 'intel'
          }
        }
      }
    };
  }

  // =========================================================================
  // 7. CHISEL / TUNNEL PIPELINE
  // =========================================================================
  private static planChisel(
    rawInput: string,
    args: string[],
    state: OperationState,
    caps: ComputedCapabilities,
    teachMode: boolean
  ): { plan?: PhasedCommandPlan; immediateError?: string; teaches?: string } {
    const phases: PhaseDef[] = [
      {
        id: 'chisel_handshake',
        label: 'Encrypted WebSocket reverse tunnel handshake',
        simDuration: 3.0,
        stream: [
          `2026/10/19 02:00:00 client: Connecting to ws://10.0.1.5:8080...`,
          `2026/10/19 02:00:01 client: Fingerprint 8f:e2:11:09... matched`,
          `2026/10/19 02:00:02 client: Connected (Latency 12ms)`
        ],
        canCancel: true,
        teachingNote: 'Chisel tunnels TCP traffic over HTTP/WebSocket connections to slip through strict firewall egress policies.'
      },
      {
        id: 'chisel_socks',
        label: 'Binding local SOCKS5 listener (127.0.0.1:1080)',
        simDuration: 2.0,
        stream: [
          `2026/10/19 02:00:03 client: Proxying SOCKS5 on 127.0.0.1:1080 -> 10.0.1.5`,
          `[+] Dynamic pivot route established. Use 'proxychains' for internal subnets.`
        ],
        canCancel: false,
        teachingNote: 'The SOCKS5 proxy translates local tool socket calls into remote packets executed on the pivot host.'
      }
    ];

    const totalSimDuration = phases.reduce((acc, p) => acc + p.simDuration, 0);
    const completeObjectiveId = resolveObjectiveId(state, 'pivot', 'obj_pivot_internal');

    return {
      plan: {
        commandId: `chisel_${Date.now()}`,
        binary: 'chisel',
        args,
        phases,
        totalSimDuration,
        finalType: 'success',
        finalOutput: `[+] SOCKS5 tunnel established on 127.0.0.1:1080 via 10.0.1.5.`,
        finalEvents: {
          technique: 'network_pivoting',
          completeObjectiveId,
          heatDelta: 5,
          channel: 'network',
          reason: 'Reverse SOCKS proxy tunnel established',
          fact: {
            id: 'fact_pivot_socks5',
            key: 'pivot_socks5_tunnel',
            label: 'Reverse SOCKS5 Proxy Pivot',
            value: '127.0.0.1:1080 -> internal perimeter tunnel',
            discoveredAt: Date.now(),
            category: 'network'
          }
        }
      }
    };
  }

  // =========================================================================
  // EXECUTION RUNTIME MANAGEMENT
  // =========================================================================

  /**
   * Start executing a phased command plan.
   */
  public static startExecution(
    plan: PhasedCommandPlan,
    listeners: PhasedEngineListeners = {},
    options: { teachMode?: boolean } = {}
  ): ActivePhasedExecution {
    this.executionCounter++;
    const executionId = `exec_${this.executionCounter}_${plan.binary}`;

    const execution: ActivePhasedExecution = {
      id: executionId,
      plan,
      currentPhaseIndex: 0,
      phaseElapsedSimSeconds: 0,
      totalElapsedSimSeconds: 0,
      state: 'running',
      streamLog: [],
      bufferedLines: [],
      isBackground: false,
      teachMode: !!options.teachMode,
      partialResultsEmitted: [],
      failedAttemptsCount: 0
    };

    this.activeExecutions.set(executionId, execution);

    // Emit initial stream lines of phase 0
    const firstPhase = plan.phases[0];
    if (firstPhase) {
      this.emitPhaseLines(execution, firstPhase, listeners);
      if (firstPhase.prompt) {
        execution.state = 'awaiting_prompt';
        execution.activePrompt = firstPhase.prompt;
        listeners.onPrompt?.(firstPhase.prompt);
      }
    }

    return execution;
  }

  /**
   * Advance simulation time on all running phased executions.
   */
  public static advanceTime(
    simSecondsDelta: number,
    listeners: PhasedEngineListeners = {}
  ): ActivePhasedExecution[] {
    const updated: ActivePhasedExecution[] = [];

    for (const [id, execution] of this.activeExecutions.entries()) {
      if (execution.state !== 'running') {
        continue;
      }

      let remainingDelta = simSecondsDelta;

      while (remainingDelta > 0 && execution.state === 'running') {
        const plan = execution.plan;
        const currentPhase = plan.phases[execution.currentPhaseIndex];
        if (!currentPhase) break;

        const neededForPhase = currentPhase.simDuration - execution.phaseElapsedSimSeconds;

        if (remainingDelta >= neededForPhase) {
          remainingDelta -= neededForPhase;
          execution.totalElapsedSimSeconds += neededForPhase;
          execution.phaseElapsedSimSeconds = currentPhase.simDuration;

          // Complete current phase
          if (execution.teachMode && currentPhase.teachingNote) {
            const teachLine = `[TEACH MODE]: ${currentPhase.teachingNote}`;
            execution.streamLog.push(teachLine);
            listeners.onStream?.(teachLine);
          }
          listeners.onPhaseComplete?.(currentPhase, currentPhase.teachingNote);

          const nextIdx = execution.currentPhaseIndex + 1;
          if (nextIdx < plan.phases.length) {
            execution.currentPhaseIndex = nextIdx;
            execution.phaseElapsedSimSeconds = 0;
            const nextPhase = plan.phases[nextIdx];

            this.emitPhaseLines(execution, nextPhase, listeners);

            if (nextPhase.prompt) {
              execution.state = 'awaiting_prompt';
              execution.activePrompt = nextPhase.prompt;
              listeners.onPrompt?.(nextPhase.prompt);
              break;
            }
          } else {
            // All phases complete
            execution.state = 'completed';
            if (plan.targetIp && plan.binary === 'ssh') {
              this.addKnownHost(`${plan.targetIp}:22`);
            }
            listeners.onStream?.(plan.finalOutput);
            listeners.onExecutionComplete?.(execution);
            break;
          }
        } else {
          // Delta doesn't complete the phase
          execution.phaseElapsedSimSeconds += remainingDelta;
          execution.totalElapsedSimSeconds += remainingDelta;
          remainingDelta = 0;
        }
      }

      updated.push(execution);
    }

    return updated;
  }

  /**
   * Submit input to an interactive prompt (e.g. host key confirmation, password).
   */
  public static submitPromptResponse(
    executionId: string,
    response: string,
    listeners: PhasedEngineListeners = {}
  ): { success: boolean; message?: string } {
    const execution = this.activeExecutions.get(executionId);
    if (!execution || execution.state !== 'awaiting_prompt') {
      return { success: false, message: 'No active prompt awaiting response.' };
    }

    const prompt = execution.activePrompt;
    if (!prompt) {
      return { success: false, message: 'Prompt definition missing.' };
    }

    const trimmed = response.trim();

    // 1. Yes/No Host Fingerprint prompt
    if (prompt.kind === 'yesno') {
      const lower = trimmed.toLowerCase();
      if (lower === 'yes' || lower === 'y') {
        const line = `Warning: Permanently added '${execution.plan.targetIp}' (ECDSA) to the list of known hosts.`;
        execution.streamLog.push(line);
        listeners.onStream?.(line);
        if (execution.plan.targetIp) {
          this.addKnownHost(`${execution.plan.targetIp}:22`);
        }
        execution.state = 'running';
        execution.activePrompt = undefined;
        return { success: true };
      } else {
        execution.state = 'failed';
        const failLine = 'Host key verification failed.';
        execution.streamLog.push(failLine);
        listeners.onStream?.(failLine);
        return { success: false, message: failLine };
      }
    }

    // 2. Password prompt
    if (prompt.kind === 'password') {
      // Validate password
      const plan = execution.plan;
      // Accept any non-empty password in prototype or match known creds
      if (trimmed.length > 0) {
        execution.state = 'running';
        execution.activePrompt = undefined;
        return { success: true };
      } else {
        execution.failedAttemptsCount++;
        if (execution.failedAttemptsCount >= 3) {
          execution.state = 'failed';
          const lockout = 'Permission denied (publickey,password). Max authentication attempts exceeded.';
          execution.streamLog.push(lockout);
          listeners.onStream?.(lockout);
          return { success: false, message: lockout };
        } else {
          const retry = 'Permission denied, please try again.';
          execution.streamLog.push(retry);
          listeners.onStream?.(retry);
          listeners.onPrompt?.(prompt);
          return { success: false, message: retry };
        }
      }
    }

    execution.state = 'running';
    execution.activePrompt = undefined;
    return { success: true };
  }

  /**
   * Cancel execution (Ctrl+C), preserving partial results as Evidence.
   */
  public static cancelExecution(
    executionId: string,
    listeners: PhasedEngineListeners = {}
  ): { cancelled: boolean; partialResults?: string } {
    const execution = this.activeExecutions.get(executionId);
    if (!execution || ['completed', 'failed', 'cancelled'].includes(execution.state)) {
      return { cancelled: false };
    }

    execution.state = 'cancelled';
    const cancelLine = '^C [!] Command interrupted by operator.';
    execution.streamLog.push(cancelLine);
    listeners.onStream?.(cancelLine);

    // Gather partial results from current and previous phases
    const gathered: string[] = [];
    for (let i = 0; i <= execution.currentPhaseIndex; i++) {
      const p = execution.plan.phases[i];
      if (p && p.partialResults) {
        gathered.push(p.partialResults);
      }
    }

    const partialText = gathered.join('\n');
    if (partialText) {
      const partialNotice = `[EVIDENCE CAPTURED]: Interrupted session preserved partial telemetry:\n${partialText}`;
      execution.streamLog.push(partialNotice);
      listeners.onStream?.(partialNotice);
    }

    listeners.onCancel?.(execution, partialText);
    return { cancelled: true, partialResults: partialText };
  }

  /**
   * Send execution to background (Ctrl+B).
   */
  public static backgroundExecution(
    executionId: string,
    listeners: PhasedEngineListeners = {}
  ): boolean {
    const execution = this.activeExecutions.get(executionId);
    if (!execution || ['completed', 'failed', 'cancelled'].includes(execution.state)) {
      return false;
    }

    execution.isBackground = true;
    const bgLine = `[Ctrl+B] Process [${execution.plan.binary}] backgrounded. Job ID: ${execution.id}. Terminal restored.`;
    execution.streamLog.push(bgLine);
    listeners.onStream?.(bgLine);
    return true;
  }

  private static emitPhaseLines(
    execution: ActivePhasedExecution,
    phase: PhaseDef,
    listeners: PhasedEngineListeners
  ) {
    for (const line of phase.stream) {
      const tsLine = `[${new Date().toISOString().slice(11, 19)}] ${line}`;
      execution.streamLog.push(tsLine);
      listeners.onStream?.(tsLine);
    }
  }
}
