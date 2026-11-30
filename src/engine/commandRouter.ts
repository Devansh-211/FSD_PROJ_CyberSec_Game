// src/engine/commandRouter.ts
// Execution engine for simulated commands in PHANTOM // OS

import { CommandParser, ParsedCommand } from './commandParser';
import { OperationState, DiscoveredFact } from './types';
import { TECHNIQUE_CATALOG } from './techniques';
import { CommandGate } from './modifiers/commandGate';
import { getActiveCapabilities } from './modifiers/capabilities';
import { ComputedCapabilities } from './modifiers/types';
import { JobsQueue } from './rig/jobsQueue';
import { CrackEngine } from './rig/crackEngine';
import { SentinelMemoryEngine } from './campaign/sentinelMemory';
import { EvidenceEngine } from './evidence/evidenceEngine';
import { resolveObjectiveId } from './objectiveResolver';
import { ipcalcText, subnetInfo, parseCidr } from './net/ipmath';
import { COMMAND_GUIDE_CATALOG } from '../components/workspace/CommandGuidePanel';
import { audioSynth } from './audio';
import { useHacknetStore } from '../store/hacknetStore';
import { useDefenseStore } from '../store/defenseStore';
import { queryTerminalOracle } from './geminiHydrator';
import { OracleSolver } from './oracle';

export interface CommandExecutionResult {
  output: string;
  type: 'output' | 'error' | 'success' | 'system';
  events?: {
    heatDelta?: number;
    channel?: 'network' | 'host' | 'identity' | 'web' | 'email';
    reason?: string;
    compromiseHostId?: string;
    compromiseLevel?: 'user' | 'root';
    completeObjectiveId?: string;
    fact?: DiscoveredFact;
    newActiveHostId?: string;
    crackedCredentialId?: string;
    crackedPassword?: string;
    simSecondsCost?: number;
    recommendedSlot?: string;
    technique?: string;
  };
}

export class CommandRouter {
  public static async executeAsync(
    rawInput: string,
    state: OperationState,
    operatorHandle: string,
    operatorArsenal: string[] = [],
    capabilitiesOverride?: ComputedCapabilities
  ): Promise<CommandExecutionResult> {
    const res = CommandRouter.execute(rawInput, state, operatorHandle, operatorArsenal, capabilitiesOverride);
    if (res && typeof (res as any).then === 'function') {
      return await (res as any);
    }
    return res;
  }

  public static execute(
    rawInput: string,
    state: OperationState,
    operatorHandle: string,
    operatorArsenal: string[] = [],
    capabilitiesOverride?: ComputedCapabilities
  ): CommandExecutionResult {
    const cmd = CommandParser.parse(rawInput);
    if (!cmd.binary) {
      return { output: '', type: 'output' };
    }

    const caps = capabilitiesOverride || getActiveCapabilities();
    const gate = CommandGate.check(rawInput, caps);

    // Hard gate refusal
    if (!gate.allowed) {
      return {
        type: 'error',
        output: `[-] COMMAND REFUSED BY HARDWARE SUBSYSTEM:\n${gate.teachingMessage}\n\n[RECOMMENDATION]: Upgrade ${gate.recommendedSlot?.toUpperCase()} at the Hardware Bazaar (/hub/market/hardware).`,
        events: {
          recommendedSlot: gate.recommendedSlot,
        }
      };
    }

    // Advance background compute simulation clock
    if (gate.simSecondsCost > 0) {
      JobsQueue.advanceTime(gate.simSecondsCost);
    }

    const currentHost = state.hosts[state.activeHostId] || Object.values(state.hosts)[0];
    const crownHost = Object.values(state.hosts).find(h => h.isCrownJewel);

    const applyGateModifiers = (res: CommandExecutionResult): CommandExecutionResult => {
      let finalOutput = res.output;
      if (gate.isSoftGate && gate.teachingMessage) {
        finalOutput = `[!] HARDWARE WARNING:\n${gate.teachingMessage}\n\n${finalOutput}`;
      }

      // Sentinel adaptive memory tracking & scaling
      if (res.events?.technique && state.profileId) {
        const { newRule } = SentinelMemoryEngine.recordTechniqueUsage(state.profileId, res.events.technique);
        const sentinelMult = SentinelMemoryEngine.getHeatMultiplier(state.profileId, res.events.technique);
        if (sentinelMult > 1.0 && res.events.heatDelta) {
          res.events.heatDelta = Math.round(res.events.heatDelta * sentinelMult);
        }
        if (newRule) {
          finalOutput = `${finalOutput}\n\n[!] DEFENSIVE SENTINEL ALERT: ${newRule.ruleName}\n${newRule.description}`;
        }
      }

      // Apply noiseMultiplier from hardware/skills gate (floored at 40% minimum)
      const effectiveNoiseMult = Math.max(0.40, gate.noiseMultiplier);
      if (res.events?.heatDelta && effectiveNoiseMult !== 1.0) {
        res.events.heatDelta = Math.max(1, Math.round(res.events.heatDelta * effectiveNoiseMult));
      }

      if (res.events) {
        res.events.simSecondsCost = res.events.simSecondsCost ?? gate.simSecondsCost;
      }

      // Collect Terminal Skill Annotations (D4)
      const cmdOverride = caps.commandOverrides?.[cmd.binary];

      // Collect Terminal Skill Annotations (D4)
      const skillAnnotations: string[] = [];

      // 1. Command-specific overrides provenance
      if (cmdOverride && cmdOverride.provenance && cmdOverride.provenance.length > 0) {
        for (const prov of cmdOverride.provenance) {
          if (prov.sourceKind === 'skill') {
            if (prov.target.endsWith(':noise') && prov.value !== 1.0) {
              const pct = prov.value < 1.0 ? `-${Math.round((1 - prov.value) * 100)}%` : `+${Math.round((prov.value - 1) * 100)}%`;
              skillAnnotations.push(`[skill: ${prov.sourceName}] noise ${pct}`);
            } else if (prov.target.endsWith(':time') && prov.value !== 1.0) {
              const pct = prov.value < 1.0 ? `-${Math.round((1 - prov.value) * 100)}%` : `+${Math.round((prov.value - 1) * 100)}%`;
              skillAnnotations.push(`[skill: ${prov.sourceName}] runtime ${pct}`);
            }
          }
        }
      }

      // 2. Global skill telemetry annotations relevant to the executed command
      if (cmd.binary === 'nmap') {
        const blitz = caps.allProvenance?.find(p => p.sourceId === 'recon_keystone_blitz');
        const eff = caps.allProvenance?.find(p => p.sourceId === 'recon_efficient' || p.sourceId === 'recon_passive');
        if (blitz) {
          skillAnnotations.push(`[skill: Asynchronous Blitz] scan speed +50%, detection heat +35%`);
        } else if (eff) {
          skillAnnotations.push(`[skill: ${eff.sourceName}] scan throughput +15%`);
        }
      }

      const hostBinaries = ['ssh', 'cat', 'whoami', 'id', 'uname', 'ps', 'ls', 'find', 'grep', 'sudo', 'secretsdump.py', 'getuserspns.py'];
      if (hostBinaries.includes(cmd.binary)) {
        const ghost = caps.allProvenance?.find(p => p.sourceId === 'network_keystone_ghost');
        const lotl = caps.allProvenance?.find(p => p.sourceId === 'network_lotl');
        if (ghost) {
          skillAnnotations.push(`[skill: Ghost Tunneling] multi-hop proxy cloaking active (-20% noise)`);
        } else if (lotl) {
          skillAnnotations.push(`[skill: Living off the Land] host detection footprint -10%`);
        }
      }

      if (cmd.binary === 'curl') {
        const tamper = caps.allProvenance?.find(p => p.sourceId === 'web_parameter_tamper');
        if (tamper) {
          skillAnnotations.push(`[skill: Parameter Tamperer] automated parameter tampering active`);
        }
      }

      if (cmd.binary === 'getuserspns.py') {
        const kerb = caps.allProvenance?.find(p => p.sourceId === 'identity_kerberoast_pro' || p.sourceId === 'kerberos_golden_ticket');
        if (kerb) {
          skillAnnotations.push(`[skill: ${kerb.sourceName}] Kerberos ticket extraction optimized`);
        }
      }

      if (skillAnnotations.length > 0) {
        finalOutput = `${finalOutput}\n${skillAnnotations.map(a => `[*] ${a}`).join('\n')}`;
      }

      return { ...res, output: finalOutput };
    };

    const innerResult: any = (() => {
      switch (cmd.binary) {
      case 'connect': {
        return {
          type: 'error',
          output: `[-] "connect" is disabled in Educational Sandbox mode.\nAuthentic CLI workflow: Run "nmap <target_ip>" to verify open ports (e.g. port 22 SSH), discover or crack valid credentials ("grep" or "hash-identify" + "hashcat"), and authenticate via "ssh <user>@<ip>".`
        };
      }

      case 'dc':
      case 'disconnect': {
        if (state.activeHostId !== 'host_workstation' && state.hosts['host_workstation']) {
          useHacknetStore.getState().stopTrace();
          audioSynth.playCommandSubmit();
          return {
            type: 'system',
            output: `Disconnected from ${currentHost.hostname} (${currentHost.ip}).\nReturned to operator workstation (${state.hosts['host_workstation'].ip}).\n[*] Tip: Use standard shell "exit" or "logout" to close SSH sessions.`,
            events: {
              newActiveHostId: 'host_workstation',
            }
          };
        }
        return {
          type: 'output',
          output: 'Already active on local workstation. Use "nmap <ip>" and "ssh <user>@<ip>" to access remote hosts.'
        };
      }

      case 'probe':
      case 'scan': {
        return {
          type: 'error',
          output: `[-] "${cmd.binary}" is disabled in Educational Sandbox mode.\nAuthentic CLI workflow: Use "nmap <ip>" or "nmap -sS -sV <ip>" to enumerate open TCP ports and service banners.`
        };
      }

      case 'porthack':
      case 'porthack.exe': {
        return {
          type: 'error',
          output: `[-] PortHack is disabled in Educational Sandbox mode.\nAuthentic CLI workflow: Enumerate exposed ports with "nmap <ip>", recover credentials ("grep" or "hash-identify" + "hashcat"), authenticate with "ssh <user>@<ip>", and escalate privileges via "sudo -l" / "GetUserSPNs.py".`
        };
      }

      case 'sshcrack':
      case 'sshcrack.exe': {
        return {
          type: 'error',
          output: `[-] SSHcrack is disabled in Educational Sandbox mode.\nAuthentic CLI workflow: Use "nmap <ip>" to verify port 22, locate or crack credentials with "grep" or "hash-identify" + "hashcat", and authenticate via "ssh <user>@<ip>".`
        };
      }

      case 'ftpbounce':
      case 'ftpbounce.exe': {
        return {
          type: 'error',
          output: `[-] FTPBounce is disabled in Educational Sandbox mode.\nAuthentic CLI workflow: Enumerate service banners with "nmap -sV <ip>", obtain valid credentials, and pivot via "ssh" or "chisel".`
        };
      }

      case 'webserverworm':
      case 'webserverworm.exe': {
        return {
          type: 'error',
          output: `[-] WebServerWorm is disabled in Educational Sandbox mode.\nAuthentic CLI workflow: Inspect HTTP endpoints with "curl http://<ip>/robots.txt" and "curl http://<ip>/config.php.bak" to uncover exposed configurations and credentials.`
        };
      }

      case 'smtpolverflow':
      case 'smtpolverflow.exe':
      case 'smtpoverflow':
      case 'smtpoverflow.exe': {
        return {
          type: 'error',
          output: `[-] SMTPoverflow is disabled in Educational Sandbox mode.\nAuthentic CLI workflow: Enumerate exposed mail/network services with "nmap -sV <ip>" and inspect workspace artifacts with "cat" / "grep".`
        };
      }

      case 'sql_memcorrupt':
      case 'sql_memcorrupt.exe': {
        return {
          type: 'error',
          output: `[-] SQL_MemCorrupt is disabled in Educational Sandbox mode.\nAuthentic CLI workflow: Audit web endpoints with "curl", inspect database configs, or enumerate Active Directory service accounts with "GetUserSPNs.py".`
        };
      }

      case 'rm': {
        const rmPath = cmd.args.join(' ');
        if (!rmPath) {
          return { type: 'error', output: 'Usage: rm <filename_or_path>' };
        }
        audioSynth.playFileTransfer();
        if (/(^|\/)logs?(\/|$)|\.log(\s|$)/i.test(rmPath) || rmPath === '*' || rmPath.includes('/log/')) {
          useHacknetStore.getState().stopTrace();
          return {
            type: 'success',
            output: `[+] Removed forensic records (${rmPath}) from ${currentHost.hostname}.\n[*] Active network trace cleared. Forensic footprint eradicated.`,
            events: {
              heatDelta: -15,
              channel: 'host',
              reason: `Wiped audit logs on ${currentHost.ip}`
            }
          };
        }
        return {
          type: 'success',
          output: `[+] File removed: ${rmPath}`
        };
      }

      case 'scp':
      case 'download': {
        const filePath = cmd.args[0];
        if (!filePath) {
          return { type: 'error', output: 'Usage: scp <remote_path>' };
        }
        audioSynth.playFileTransfer();
        return {
          type: 'success',
          output: `[+] Downloaded "${filePath}" from ${currentHost.hostname} to workstation /loot.\nTransfer complete: 100% (14.2 KB/s)`,
          events: {
            heatDelta: 8,
            channel: 'network',
            reason: `T1048 File exfiltration transfer of ${filePath} from ${currentHost.ip}`,
            completeObjectiveId: filePath.includes('manifest') || filePath.includes('vault') || filePath.includes('flag')
              ? resolveObjectiveId(state, 'exfil', 'obj_crown_jewel')
              : undefined,
            fact: {
              id: `fact_dl_${Date.now()}`,
              key: `download_${filePath.replace(/[^a-zA-Z0-9]/g, '_')}`,
              label: `Downloaded File (${filePath})`,
              value: `Extracted from ${currentHost.hostname} via scp`,
              discoveredAt: Date.now(),
              category: 'intel'
            }
          }
        };
      }

      case 'chisel':
      case 'pivot':
      case 'tunnel':
      case 'proxychains':
      case 'sshuttle': {
        audioSynth.playCommandSubmit();
        return {
          type: 'success',
          output: `[+] Reverse SOCKS5 proxy tunnel bound on 127.0.0.1:1080 via ${currentHost.hostname} (${currentHost.ip}).\n[*] Internal subnet routes now reachable through proxy pivot.`,
          events: {
            heatDelta: 5,
            channel: 'network',
            reason: `T1572 Reverse SOCKS5 proxy tunnel established via ${currentHost.ip}`,
            completeObjectiveId: resolveObjectiveId(state, 'pivot', 'obj_pivot_internal'),
            fact: {
              id: 'fact_pivot_socks5',
              key: 'pivot_socks5_tunnel',
              label: 'Reverse SOCKS5 Proxy Pivot',
              value: `127.0.0.1:1080 -> ${currentHost.ip} internal tunnel`,
              discoveredAt: Date.now(),
              category: 'network'
            }
          }
        };
      }

      case 'logs': {
        const logTarget = cmd.args.join(' ').trim();
        const defScenario = useDefenseStore.getState().activeScenario;
        if (defScenario) {
          const res = useDefenseStore.getState().inspectLogs(logTarget);
          return {
            type: res.success ? 'output' : 'error',
            output: res.message
          };
        }
        return {
          type: 'output',
          output: logTarget
            ? `[-] No active Blue Lab scenario. In Red Lab, inspect local logs with "cat /var/log/auth.log" or switch to BLUE LAB to inspect enterprise SIEM logs.`
            : 'Usage: logs <host_id_or_ip> (Blue Lab SIEM host log inspection)'
        };
      }

      case 'inspect': {
        const incTarget = cmd.args.join(' ').trim();
        const defScenario = useDefenseStore.getState().activeScenario;
        if (defScenario) {
          const res = useDefenseStore.getState().inspectIncident(incTarget);
          return {
            type: res.success ? 'output' : 'error',
            output: res.message
          };
        }
        return {
          type: 'error',
          output: '[-] "inspect <incident_id>" requires an active Blue Lab defense scenario.'
        };
      }

      case 'block':
      case 'firewall': {
        const target = cmd.args[0] === 'block' ? cmd.args[1] : cmd.args[0];
        if (!target) {
          return { type: 'error', output: 'Usage: block <ip_address>' };
        }
        const res = useDefenseStore.getState().executeCountermeasure('block', target);
        return {
          type: res.success ? 'success' : 'error',
          output: res.message
        };
      }

      case 'isolate': {
        const host = cmd.args[0];
        if (!host) {
          return { type: 'error', output: 'Usage: isolate <host_id_or_name>' };
        }
        const res = useDefenseStore.getState().executeCountermeasure('isolate', host);
        return {
          type: res.success ? 'success' : 'error',
          output: res.message
        };
      }

      case 'patch': {
        const cve = cmd.args[0];
        if (!cve) {
          return { type: 'error', output: 'Usage: patch <cve_or_vulnerability_id>' };
        }
        const res = useDefenseStore.getState().executeCountermeasure('patch', cve);
        return {
          type: res.success ? 'success' : 'error',
          output: res.message
        };
      }

      case 'revoke': {
        const user = cmd.args[0];
        if (!user) {
          return { type: 'error', output: 'Usage: revoke <username_or_account>' };
        }
        const res = useDefenseStore.getState().executeCountermeasure('revoke', user);
        return {
          type: res.success ? 'success' : 'error',
          output: res.message
        };
      }

      case 'reconnect': {
        const host = cmd.args[0];
        if (!host) {
          return { type: 'error', output: 'Usage: reconnect <host_id>' };
        }
        const res = useDefenseStore.getState().reconnectHost(host);
        return {
          type: res.success ? 'success' : 'error',
          output: res.message
        };
      }

      case 'forkbomb': {
        return {
          type: 'error',
          output: `[-] forkbomb is disabled in Educational Sandbox mode.\nAuthorized Red Team engagements prohibit destructive denial-of-service. Focus on privilege escalation ("sudo -l") and scoped evidence extraction.`
        };
      }

      case 'help':
        return {
          type: 'output',
          output: `GRIDSHIELD // OS DUAL-HAT CLI COMMAND MATRIX:
  [RED LAB — RECONNAISSANCE & ENUMERATION]
  nmap [-sS|-sV] <ip>      - Perform TCP SYN port sweep & service banner detection
  curl <url>               - Inspect HTTP endpoints, headers, and exposed configs
  ls [-la] [dir]           - List directory files on active host
  cat <filepath>           - Read file contents from virtual filesystem
  grep [-i] <pat> <file>   - Search files for leaked credentials or tokens
  nc [-zv] <ip> <port>     - Verify port connectivity and service banners
  dig | whois              - Query DNS records and subnet allocations

  [RED LAB — ACCESS, CRACKING & ESCALATION]
  hash-identify <hash|id>  - Classify hash algorithm and detect hashcat -m mode
  hashcat -m <mode> <h> <w>- Execute GPU dictionary password crack
  ssh <user@host>          - Authenticate to remote host via recovered credentials
  sudo -l | sudo su        - Enumerate and exploit sudoers privilege escalation
  GetUserSPNs.py           - Request Active Directory Kerberos TGS service tickets
  secretsdump.py <ip>      - Perform DCSync replication to dump domain credentials
  scp <remote_path>        - Exfiltrate target artifact to local loot directory
  chisel <args>            - Establish reverse SOCKS5 pivot tunnel

  [BLUE LAB — SIEM INVESTIGATION & CONTAINMENT]
  logs <host_id|ip>        - Inspect SIEM security logs on an enterprise host
  ps [<host_id|ip>|aux]    - Inspect active process tables (Blue Lab host or local OS)
  inspect <incident_id>    - Review SIEM incident dossier and raw alert telemetry
  block <ip>               - Drop hostile IP address at perimeter firewall
  isolate <host>           - Quarantine compromised host from internal subnet
  reconnect <host>         - Restore quarantined host after remediation
  patch <cve>              - Apply security patch for exploited vulnerability
  revoke <user>            - Revoke compromised credentials and active sessions
  kill <pid|job_id>        - Terminate rogue process PID or background compute job

  [SYSTEM & GUIDANCE]
  whoami | id              - Inspect current user session and group context
  status                   - Display engagement OpSec telemetry and progress
  jobs | fg [<job_id>]     - Inspect or foreground active compute jobs
  oracle [query]           - Consult tactical oracle or educational concept guide
  ask <query>              - Query terminal oracle for cybersecurity guidance
  explain <command>        - Break down command flags and noise impact
  clear                    - Clear terminal scrollback buffer`
        };

      case 'oracle':
      case 'ask': {
        const query = cmd.args.join(' ').trim();
        if (!query && state) {
          const step = OracleSolver.nextOptimalStep(state);
          let tacticalOutput = `[ORACLE TACTICAL GUIDANCE]\nNext Objective: ${step.label}\nAction Kind: ${step.kind}\nExplanation: ${step.explanation}`;
          if (step.command) {
            tacticalOutput += `\nRecommended Command: ${step.command}`;
          }
          return {
            type: 'output',
            output: tacticalOutput
          };
        }

        const asyncExecution = (async (): Promise<CommandExecutionResult> => {
          const res = await queryTerminalOracle(query, { state });
          return applyGateModifiers({
            type: 'output',
            output: `[ORACLE // ${res.source.toUpperCase()}]\n${res.text}`
          });
        })();

        // Provide synchronous metadata for non-awaiting callers
        const syncResult: any = asyncExecution;
        syncResult.type = 'output';
        syncResult.output = `[ORACLE // QUERY IN PROGRESS]\nQuery: "${query}"`;
        return syncResult;
      }

      case 'whoami':
        return {
          type: 'output',
          output: currentHost.compromiseLevel === 'root'
            ? 'root'
            : currentHost.id !== 'host_workstation'
            ? 'operator'
            : operatorHandle
        };

      case 'id':
        return {
          type: 'output',
          output: currentHost.compromiseLevel === 'root'
            ? 'uid=0(root) gid=0(root) groups=0(root)'
            : 'uid=1001(operator) gid=1001(operator) groups=1001(operator),27(sudo)'
        };

      case 'nmap': {
        let scanTarget = '';
        let portFilter: number[] = [];
        let isPingSweep = false;

        for (let i = 0; i < cmd.args.length; i++) {
          const arg = cmd.args[i];
          if (arg === '-sn' || arg === '-sP') {
            isPingSweep = true;
          } else if (arg === '-p-' || arg === '1-65535' || arg === '-p65535') {
            // all ports
          } else if (arg === '-p') {
            const next = cmd.args[++i];
            if (next && next !== '-') {
              portFilter = next.split(',').map(p => parseInt(p.trim(), 10)).filter(p => !isNaN(p));
            }
          } else if (arg.startsWith('-p') && arg.length > 2) {
            const pStr = arg.slice(2);
            if (pStr !== '-') {
              portFilter = pStr.split(',').map(p => parseInt(p.trim(), 10)).filter(p => !isNaN(p));
            }
          } else if (!arg.startsWith('-')) {
            if (!scanTarget) scanTarget = arg;
          }
        }

        if (!scanTarget) {
          scanTarget = currentHost ? currentHost.ip : '';
        }
        if (!scanTarget) {
          return { type: 'error', output: 'Usage: nmap [flags] <target_ip_or_subnet>' };
        }

        const isSubnet = scanTarget.includes('/') || scanTarget.endsWith('.0') || scanTarget.includes('*');
        if (isSubnet || isPingSweep) {
          const prefixMatch = scanTarget.match(/^(\d+\.\d+\.\d+)\./);
          const subnetPrefix = prefixMatch ? prefixMatch[1] : (currentHost?.subnet ? currentHost.subnet.split('/')[0].replace(/\.0$/, '') : '10.0.1');

          const subnetHosts = Object.values(state.hosts).filter(h =>
            h.ip.startsWith(subnetPrefix) || (h.subnet && h.subnet.startsWith(subnetPrefix))
          );
          const hostsToReport = subnetHosts.length > 0 ? subnetHosts : Object.values(state.hosts);

          const reportLines = hostsToReport.map(h => {
            const lastOctet = parseInt(h.ip.split('.').pop() || '1', 10);
            const latency = (0.005 + (lastOctet * 0.0006)).toFixed(4);
            return `Nmap scan report for ${h.hostname} (${h.ip})\nHost is up (${latency}s latency).`;
          }).join('\n\n');

          const hasPwnagotchi = operatorArsenal.includes('pwnagotchi_ai');
          const nmapHeat = hasPwnagotchi ? 8 : 12;

          return {
            type: 'success',
            output: `Starting Nmap 7.94 ( https://nmap.org ) at 2026-10-17 03:00 UTC
Initiating Host Discovery on ${scanTarget}...
Completed Ping Sweep in 0.38s (${hostsToReport.length} hosts up)

${reportLines}

Nmap done: 256 IP addresses (${hostsToReport.length} hosts up) scanned in 0.54 seconds${hasPwnagotchi ? '\n[*] [PWNAGOTCHI AI] Autonomous sensor stealth sweep active (-25% Network Heat).' : ''}`,
            events: {
              heatDelta: nmapHeat,
              channel: 'network',
              reason: `Subnet sweep on ${scanTarget}`,
              completeObjectiveId: resolveObjectiveId(state, 'recon', 'obj_recon_perimeter'),
              fact: {
                id: `fact_sweep_${Date.now()}`,
                key: `network_sweep_${subnetPrefix}`,
                label: `Subnet Discovery (${subnetPrefix}.0/24)`,
                value: hostsToReport.map(h => `${h.hostname} (${h.ip})`).join(', '),
                discoveredAt: Date.now(),
                category: 'intel',
              }
            }
          };
        }

        // Single host lookup
        const cleanTarget = scanTarget.toLowerCase().trim();
        const matchedHost = Object.values(state.hosts).find(h =>
          h.ip === cleanTarget ||
          h.id === cleanTarget ||
          h.hostname.toLowerCase() === cleanTarget ||
          h.hostname.toLowerCase().split('.')[0] === cleanTarget ||
          (cleanTarget.includes(h.ip) && h.ip.length >= 7) ||
          (cleanTarget === '10.0.1.25' && h.ip === '10.0.1.25') ||
          (cleanTarget === 'target' && (h.ip === '10.0.1.25' || h.isCrownJewel)) ||
          (cleanTarget === 'localhost' && (h.id === 'host_workstation' || h.ip === '127.0.0.1')) ||
          (h.ip === '10.0.1.25' && cleanTarget.includes('target'))
        ) || (cleanTarget === 'target' || cleanTarget === 'gateway' ? Object.values(state.hosts).find(h => h.id !== 'host_workstation') : undefined);

        if (!matchedHost) {
          return {
            type: 'error',
            output: `Starting Nmap 7.94 ( https://nmap.org ) at 2026-10-17 03:00 UTC
Note: Host ${scanTarget} seems down. If it is really up, but blocking our ping probes, try -Pn
Nmap done: 1 IP address (0 hosts up) scanned in 2.04 seconds`
          };
        }

        const hostToScan = matchedHost;
        let servicesToReport = hostToScan.services;
        if (portFilter.length > 0) {
          servicesToReport = hostToScan.services.filter(s => portFilter.includes(s.port));
        }

        let portLines = servicesToReport.map(s =>
          `${(s.port + '/' + s.protocol).padEnd(9)} open  ${s.name.padEnd(14)} ${s.version}`
        ).join('\n');

        if (portFilter.length > 0 && servicesToReport.length === 0) {
          portLines = portFilter.map(p => `${(p + '/tcp').padEnd(9)} closed unknown`).join('\n');
        } else if (servicesToReport.length === 0) {
          portLines = `All scanned ports on ${hostToScan.hostname} (${hostToScan.ip}) are closed or filtered.`;
        }

        const hasPwnagotchi = operatorArsenal.includes('pwnagotchi_ai');
        const nmapHeat = hasPwnagotchi ? 9 : 12;
        const pwnagotchiNotice = hasPwnagotchi ? '\n[*] [PWNAGOTCHI AI] Autonomous sensor stealth sweep active (-25% Network Heat).' : '';

        return {
          type: 'success',
          output: `Starting Nmap 7.94 ( https://nmap.org ) at 2026-10-17 03:00 UTC
Nmap scan report for ${hostToScan.hostname} (${hostToScan.ip})
Host is up (0.012s latency).
PORT      STATE SERVICE        VERSION
${portLines}

[*] SYN Stealth Scan completed: ${servicesToReport.length} services identified.${pwnagotchiNotice}`,
          events: {
            heatDelta: nmapHeat,
            channel: 'network',
            reason: `SYN port sweep on ${hostToScan.ip}`,
            completeObjectiveId: resolveObjectiveId(state, 'recon', 'obj_recon_perimeter'),
            reconHostId: hostToScan.id,
            fact: {
              id: `fact_ports_${hostToScan.id}`,
              key: `ports_${hostToScan.id}`,
              label: `${hostToScan.hostname} Listening Ports`,
              value: hostToScan.services.map(s => `${s.port}/${s.name}`).join(', '),
              discoveredAt: Date.now(),
              category: 'service',
            }
          }
        };
      }

      case 'nc':
      case 'netcat':
        let ncIp = '';
        let ncPort = 0;
        for (const arg of cmd.args) {
          if (!arg.startsWith('-')) {
            if (!ncIp) ncIp = arg;
            else if (!ncPort) ncPort = parseInt(arg, 10);
          }
        }
        if (!ncIp || !ncPort) {
          return { type: 'error', output: 'Usage: nc [-zv] <target_ip> <port>' };
        }
        const ncTargetHost = Object.values(state.hosts).find(h => h.ip === ncIp || ncIp.includes(h.ip));
        const isNcOpen = ncTargetHost?.services.some(s => s.port === ncPort);
        if (isNcOpen) {
          return {
            type: 'success',
            output: `Connection to ${ncIp} ${ncPort} port [tcp/*] succeeded!`,
            events: {
              heatDelta: 4,
              channel: 'network',
              reason: `Banner connection probe on ${ncIp}:${ncPort}`
            }
          };
        }
        return {
          type: 'error',
          output: `nc: connect to ${ncIp} port ${ncPort} (tcp) failed: Connection refused`,
          events: {
            heatDelta: 2,
            channel: 'network',
            reason: `Filtered connection attempt to ${ncIp}:${ncPort}`
          }
        };

      case 'dig':
        const domain = cmd.args.find(a => !a.startsWith('-') && !a.startsWith('@')) || 'target.local';
        const targetHostForDig = crownHost || currentHost;
        return {
          type: 'output',
          output: `; <<>> DiG 9.18.1-1ubuntu1-Ubuntu <<>> ${domain}
;; global options: +cmd
;; Got answer:
;; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 48201
;; flags: qr aa rd ra; QUERY: 1, ANSWER: 1, AUTHORITY: 0, ADDITIONAL: 1

;; QUESTION SECTION:
;${domain}.			IN	A

;; ANSWER SECTION:
${domain}.		300	IN	A	${targetHostForDig.ip}

;; Query time: 1 msec
;; SERVER: 10.0.1.1#53(10.0.1.1) (UDP)
;; WHEN: ${new Date().toUTCString()}
;; MSG SIZE  rcvd: 59`,
          events: {
            heatDelta: 2,
            channel: 'network',
            reason: `DNS enumeration for ${domain}`
          }
        };

      case 'whois':
        const whoisTarget = cmd.args[0] || state.targetCompany.toLowerCase().replace(/\s+/g, '') + '.local';
        return {
          type: 'output',
          output: `Domain Name: ${whoisTarget}
Registry Domain ID: DOM-892184-PHANTOM
Registrar: RedTeam Corporate Registry Services LLC
Registrar IANA ID: 4092
Updated Date: 2026-01-15T08:14:22Z
Creation Date: 2022-04-10T11:00:00Z
Registry Expiry Date: 2028-04-10T11:00:00Z
Registrant Organization: ${state.targetCompany}
Registrant State/Province: Security Ops Center
Registrant Country: US
Admin Subnet Allocation: ${currentHost.subnet || '10.0.1.0/24'}
Name Server: ns1.${whoisTarget}
Name Server: ns2.${whoisTarget}
DNSSEC: unsigned`,
          events: {
            fact: {
              id: 'fact_whois_scope',
              key: 'whois_cidr_allocation',
              label: 'WHOIS Subnet Scope',
              value: `${state.targetCompany} CIDR: ${currentHost.subnet || '10.0.1.0/24'}`,
              discoveredAt: Date.now(),
              category: 'intel',
            }
          }
        };

      case 'curl':
        const url = cmd.args[0] || '';
        if (url.includes('robots.txt')) {
          if (!state.evidenceLocker) state.evidenceLocker = [];
          if (!state.evidenceLocker.some(e => e.title === 'robots.txt')) {
            EvidenceEngine.ingestEvidence({
              title: 'robots.txt',
              type: 'file_loot',
              sourceCommand: `curl ${url}`,
              sourceHostId: currentHost.id,
              rawContent: `User-agent: *\nDisallow: /admin-portal/\nDisallow: /internal-api/\nDisallow: /config.php.bak`
            }, state);
          }

          return {
            type: 'output',
            output: `User-agent: *\nDisallow: /admin-portal/\nDisallow: /internal-api/\nDisallow: /config.php.bak\n\n[+] Sensitive asset path exposed: /config.php.bak`,
            events: {
              heatDelta: 4,
              channel: 'web',
              reason: 'Reconnaissance on /robots.txt',
              fact: {
                id: 'fact_robots',
                key: 'exposed_robots',
                label: 'Exposed Web Endpoints',
                value: '/config.php.bak, /admin-portal/',
                discoveredAt: Date.now(),
                category: 'intel',
              }
            }
          };
        } else if (url.includes('config.php.bak')) {
          const bakContent = `<?php\n// Internal database config\n$db_host = "${crownHost?.ip || '10.0.2.45'}";\n$db_user = "admin_nexus";\n$db_pass = "Winter2024#";\n?>`;
          if (!state.evidenceLocker) state.evidenceLocker = [];
          if (!state.evidenceLocker.some(e => e.title === 'config.php.bak')) {
            EvidenceEngine.ingestEvidence({
              title: 'config.php.bak',
              type: 'file_loot',
              sourceCommand: `curl ${url}`,
              sourceHostId: currentHost.id,
              rawContent: bakContent
            }, state);
          }
          return {
            type: 'success',
            output: `<?php\n// Internal database config\n$db_host = "${crownHost?.ip || '10.0.2.45'}";\n$db_user = "admin_nexus";\n$db_pass = "Winter2024#";\n?>\n\n[***] Database administrative credentials harvested!`,
            events: {
              heatDelta: 6,
              channel: 'web',
              reason: 'File exposure read on /config.php.bak',
              compromiseHostId: currentHost.id,
              compromiseLevel: 'user',
              completeObjectiveId: resolveObjectiveId(state, 'initial_access', 'obj_foothold_dmz'),
              fact: {
                id: 'fact_db_creds',
                key: 'db_admin_creds',
                label: 'Database Credentials',
                value: `admin_nexus : Winter2024# (Host: ${crownHost?.ip})`,
                discoveredAt: Date.now(),
                category: 'credential',
              }
            }
          };
        } else if (url.includes('admin') || url.includes('login')) {
          return {
            type: 'output',
            output: `HTTP/1.1 200 OK\nServer: nginx/1.22.1\nContent-Type: text/html\n\n<form action="/login" method="POST">\n  <h2>Administrative Authentication</h2>\n  <label>User: <input name="username" value="admin" /></label>\n  <label>Password: <input type="password" name="password" /></label>\n  <button type="submit">Sign In</button>\n</form>\n<!-- Try harvested administrative credentials: admin_nexus or operator -->`,
            events: {
              heatDelta: 3,
              channel: 'web',
              reason: 'Administrative login portal probed via curl'
            }
          };
        } else if (url.includes('api')) {
          return {
            type: 'output',
            output: `HTTP/1.1 200 OK\nServer: nginx/1.22.1\nContent-Type: application/json\n\n{\n  "service": "${state.targetCompany} Internal Gateway API",\n  "status": "healthy",\n  "version": "2.4.1",\n  "internal_network": "10.0.1.0/24",\n  "endpoints": ["/api/v1/hosts", "/robots.txt", "/config.php.bak"]\n}`,
            events: {
              heatDelta: 2,
              channel: 'web',
              reason: 'API enumeration via curl'
            }
          };
        }
        return {
          type: 'output',
          output: `HTTP/1.1 200 OK
Server: nginx/1.22.1
Content-Type: text/html
Connection: keep-alive

<!DOCTYPE html>
<!-- PHANTOM WEB SERVICE v2.4.1 (Simulated Enterprise Portal) -->
<!-- Exposed routes: /robots.txt, /api, /admin-portal/ -->
<html>
<head>
  <title>${state.targetCompany} Infrastructure Portal</title>
</head>
<body>
  <h1>${state.targetCompany} - Production Gateway</h1>
  <p>Status: OPERATIONAL</p>
  <p>Notice: Unauthorized access is strictly prohibited and logged.</p>
  <!-- Developer Note: Verify /robots.txt and backup files prior to staging migration -->
</body>
</html>`,
          events: url ? {
            heatDelta: 2,
            channel: 'web',
            reason: `T1190 HTTP endpoint request to ${url}`
          } : undefined
        };

      case 'cat':
        const file = cmd.args[0] || '';
        if (!file) return { type: 'error', output: 'Usage: cat <filename>' };

        // Check virtual filesystem with direct match, relative, or basename match
        let matchedContent: string | undefined;
        let matchedPath = file;

        if (currentHost.files) {
          if (currentHost.files[file]) {
            matchedContent = currentHost.files[file];
            matchedPath = file;
          } else {
            const clean = file.replace(/^\.\//, '');
            const key = Object.keys(currentHost.files).find(k =>
              k === clean || k.endsWith('/' + clean) || k.endsWith('\\' + clean)
            );
            if (key) {
              matchedContent = currentHost.files[key];
              matchedPath = key;
            }
          }
        }

        // Fallback: Check local operator workstation files
        if (matchedContent === undefined && state.hosts['host_workstation']?.files) {
          const wsFiles = state.hosts['host_workstation'].files;
          if (wsFiles[file]) {
            matchedContent = wsFiles[file];
            matchedPath = file;
          } else {
            const clean = file.replace(/^\.\//, '');
            const key = Object.keys(wsFiles).find(k =>
              k === clean || k.endsWith('/' + clean) || k.endsWith('\\' + clean)
            );
            if (key) {
              matchedContent = wsFiles[key];
              matchedPath = key;
            }
          }
        }

        // Permission check: /root files require root privilege unless running via sudo
        if (matchedContent !== undefined && (matchedPath.startsWith('/root/') || matchedPath === '/root' || file.startsWith('/root/'))) {
          if (currentHost.compromiseLevel !== 'root') {
            return {
              type: 'error',
              output: `cat: ${file}: Permission denied\n[!] Restricted administrative file. Hint: Check sudo privileges with "sudo -l" or run "sudo cat ${file}".`
            };
          }
        }

        if (matchedContent !== undefined) {
          // Ingest artifact to Evidence Locker if not already present (D9)
          if (!state.evidenceLocker) state.evidenceLocker = [];
          const fileTitle = matchedPath.split('/').pop() || matchedPath;
          if (!matchedPath.includes('readme.txt') && !state.evidenceLocker.some(e => e.title === fileTitle)) {
            EvidenceEngine.ingestEvidence({
              title: fileTitle,
              type: matchedPath.includes('shadow') || matchedPath.includes('.hash') ? 'credential' : 'file_loot',
              sourceCommand: `cat ${file}`,
              sourceHostId: currentHost.id,
              rawContent: matchedContent
            }, state);
          }

          const isCrown = matchedContent.includes('FLAG') ||
            matchedContent.includes('PHANTOM{') ||
            matchedContent.includes('HARBORVIEW{') ||
            matchedContent.includes('PROOF{') ||
            matchedContent.includes('VAULT{') ||
            (currentHost.isCrownJewel && (file.includes('flag') || file.includes('proof') || file.includes('manifest') || file.includes('vault')));
          const isReadme = matchedPath.includes('readme.txt');
          const isHistory = matchedPath.includes('.bash_history');

          let factToEmit: DiscoveredFact | undefined;
          if (isCrown) {
            factToEmit = {
              id: 'fact_flag',
              key: 'crown_jewel_flag',
              label: 'Exfiltrated Crown Jewel Flag',
              value: matchedContent.split('\n')[0] || 'FLAG_CAPTURED',
              discoveredAt: Date.now(),
              category: 'intel',
            };
          } else if (isReadme) {
            factToEmit = {
              id: 'fact_briefing_target',
              key: 'target_ip_discovered',
              label: 'Authorized Scope Target',
              value: '10.0.1.25 (Omega Corp)',
              discoveredAt: Date.now(),
              category: 'intel',
            };
          } else if (isHistory) {
            factToEmit = {
              id: 'fact_history_clue',
              key: 'history_sudo_clue',
              label: 'Admin Shell History Clue',
              value: 'sudo -l command history detected',
              discoveredAt: Date.now(),
              category: 'intel',
            };
          }

          const crownObjId = resolveObjectiveId(state, 'exfil', 'obj_crown');

          return {
            type: isCrown ? 'success' : 'output',
            output: matchedContent,
            events: {
              completeObjectiveId: isCrown ? crownObjId : undefined,
              compromiseHostId: isCrown ? currentHost.id : undefined,
              compromiseLevel: isCrown ? 'root' : undefined,
              fact: factToEmit,
            }
          };
        }
        return { type: 'error', output: `cat: ${file}: No such file or directory` };

      case 'cd': {
        const rawTarget = cmd.args[0] || '~';
        const currentDir = state.currentDirectory || (currentHost.compromiseLevel === 'root' ? '/root' : '/home/operator');

        let targetDir: string;
        if (rawTarget === '~' || rawTarget === '') {
          targetDir = currentHost.compromiseLevel === 'root' ? '/root' : '/home/operator';
        } else if (rawTarget === '-') {
          targetDir = '/home/operator';
        } else if (rawTarget.startsWith('/')) {
          targetDir = rawTarget;
        } else {
          const base = currentDir.endsWith('/') ? currentDir : currentDir + '/';
          targetDir = base + rawTarget;
        }

        const parts = targetDir.split('/').filter(p => p.length > 0 && p !== '.');
        const resolvedParts: string[] = [];
        for (const p of parts) {
          if (p === '..') {
            resolvedParts.pop();
          } else {
            resolvedParts.push(p);
          }
        }
        const normalizedDir = '/' + resolvedParts.join('/');

        // Permission check for /root
        if ((normalizedDir === '/root' || normalizedDir.startsWith('/root/')) && currentHost.compromiseLevel !== 'root') {
          return {
            type: 'error',
            output: `bash: cd: ${rawTarget}: Permission denied\n[!] Restricted administrative directory. Hint: Escalate privileges with "sudo -l" or "sudo su".`
          };
        }

        const standardDirs = new Set([
          '/', '/root', '/home', '/home/operator', '/etc', '/var', '/var/log', '/var/www',
          '/var/www/html', '/tmp', '/bin', '/usr', '/usr/bin', '/usr/share', '/usr/local',
          '/opt', '/dev', '/mnt', '/media'
        ]);

        const hostFileDirs = new Set<string>();
        if (currentHost.files) {
          for (const f of Object.keys(currentHost.files)) {
            const dir = f.includes('/') ? f.substring(0, f.lastIndexOf('/')) : '';
            if (dir) hostFileDirs.add(dir.startsWith('/') ? dir : '/' + dir);
          }
        }

        if (standardDirs.has(normalizedDir) || hostFileDirs.has(normalizedDir) || normalizedDir === '/' || normalizedDir === '/home') {
          state.currentDirectory = normalizedDir;
          return {
            type: 'output',
            output: '',
            events: {
              newCurrentDirectory: normalizedDir
            } as any
          };
        }

        return {
          type: 'error',
          output: `bash: cd: ${rawTarget}: No such file or directory`
        };
      }

      case 'ls': {
        const showAll = cmd.args.some(a => a.startsWith('-') && a.includes('a'));
        const longFormat = cmd.args.some(a => a.startsWith('-') && a.includes('l'));
        const pathArg = cmd.args.find(a => !a.startsWith('-'));

        const currentDir = state.currentDirectory || (currentHost.compromiseLevel === 'root' ? '/root' : '/home/operator');
        let queryDir = currentDir;
        if (pathArg) {
          if (pathArg === '~') {
            queryDir = currentHost.compromiseLevel === 'root' ? '/root' : '/home/operator';
          } else if (pathArg.startsWith('/')) {
            queryDir = pathArg;
          } else {
            queryDir = (currentDir.endsWith('/') ? currentDir : currentDir + '/') + pathArg;
          }
          const parts = queryDir.split('/').filter(p => p.length > 0 && p !== '.');
          const resolved: string[] = [];
          for (const p of parts) {
            if (p === '..') resolved.pop();
            else resolved.push(p);
          }
          queryDir = '/' + resolved.join('/');
        }

        // Permission check for /root
        if ((queryDir === '/root' || queryDir.startsWith('/root/')) && currentHost.compromiseLevel !== 'root') {
          return {
            type: 'error',
            output: `ls: cannot open directory '${pathArg || queryDir}': Permission denied\n[!] Hint: Escalate privileges using "sudo -l" or "sudo su" first.`
          };
        }

        interface FileEntry {
          name: string;
          size: number;
          perms: string;
          owner: string;
          group: string;
        }

        const entries: FileEntry[] = [];
        const isQueryRoot = queryDir === '/';

        if (isQueryRoot) {
          const rootDirs = ['bin', 'etc', 'home', 'opt', 'root', 'tmp', 'usr', 'var'];
          for (const d of rootDirs) {
            entries.push({
              name: d,
              size: 4096,
              perms: d === 'root' ? 'drwx------' : 'drwxr-xr-x',
              owner: 'root',
              group: 'root'
            });
          }
        }

        if (currentHost.files) {
          for (const [filePath, content] of Object.entries(currentHost.files)) {
            const normalizedPath = filePath.startsWith('/') ? filePath : '/' + filePath;
            const lastSlash = normalizedPath.lastIndexOf('/');
            const dir = lastSlash >= 0 ? normalizedPath.substring(0, lastSlash) || '/' : '/';
            const fileName = normalizedPath.substring(lastSlash + 1);

            const matchesDir = dir === queryDir ||
              (queryDir === '/home/operator' && (dir === '/home/operator' || !filePath.includes('/'))) ||
              (queryDir === '/root' && dir === '/root');

            if (matchesDir) {
              const isRootFile = normalizedPath.startsWith('/root') || fileName.includes('flag') || fileName.includes('shadow');
              entries.push({
                name: fileName,
                size: content.length,
                perms: isRootFile ? '-rw-------' : '-rw-r--r--',
                owner: isRootFile ? 'root' : 'operator',
                group: isRootFile ? 'root' : 'operator'
              });
            }
          }
        }

        let filteredEntries = entries;
        if (!showAll) {
          filteredEntries = filteredEntries.filter(e => !e.name.startsWith('.'));
        }

        if (longFormat) {
          const totalBlocks = Math.ceil(filteredEntries.reduce((acc, e) => acc + e.size, 0) / 1024) * 4;
          const lines = [`total ${totalBlocks}`];
          for (const e of filteredEntries) {
            const sizeStr = e.size.toString().padStart(6, ' ');
            lines.push(`${e.perms} 1 ${e.owner.padEnd(8, ' ')} ${e.group.padEnd(8, ' ')} ${sizeStr} Oct 17 03:14 ${e.name}`);
          }
          return {
            type: 'output',
            output: lines.length > 1 ? lines.join('\n') : 'total 0'
          };
        }

        const names = Array.from(new Set(filteredEntries.map(e => e.name)));
        return {
          type: 'output',
          output: names.length > 0 ? names.join('   ') : ''
        };
      }

      case 'grep':
        let isCaseInsensitive = false;
        let grepPattern = '';
        let grepFile = '';

        for (const arg of cmd.args) {
          if (arg === '-i' || arg === '-y') {
            isCaseInsensitive = true;
          } else if (!grepPattern) {
            grepPattern = arg;
          } else if (!grepFile) {
            grepFile = arg;
          }
        }

        if (!grepPattern || !grepFile) {
          return { type: 'error', output: 'Usage: grep [-i] <pattern> <filename>' };
        }

        let grepContent: string | undefined;
        if (currentHost.files) {
          if (currentHost.files[grepFile]) {
            grepContent = currentHost.files[grepFile];
          } else {
            const cleanGrep = grepFile.replace(/^\.\//, '');
            const key = Object.keys(currentHost.files).find(k =>
              k === cleanGrep || k.endsWith('/' + cleanGrep) || k.endsWith('\\' + cleanGrep)
            );
            if (key) grepContent = currentHost.files[key];
          }
        }

        // Fallback: Check local operator workstation files
        if (grepContent === undefined && state.hosts['host_workstation']?.files) {
          const wsFiles = state.hosts['host_workstation'].files;
          if (wsFiles[grepFile]) {
            grepContent = wsFiles[grepFile];
          } else {
            const cleanGrep = grepFile.replace(/^\.\//, '');
            const key = Object.keys(wsFiles).find(k =>
              k === cleanGrep || k.endsWith('/' + cleanGrep) || k.endsWith('\\' + cleanGrep)
            );
            if (key) grepContent = wsFiles[key];
          }
        }

        if (grepContent === undefined) {
          return { type: 'error', output: `grep: ${grepFile}: No such file or directory` };
        }

        const grepLines = grepContent.split('\n');
        const matched = grepLines.filter(line => {
          if (isCaseInsensitive) {
            return line.toLowerCase().includes(grepPattern.toLowerCase());
          }
          return line.includes(grepPattern);
        });

        if (matched.length === 0) {
          return { type: 'output', output: '' };
        }

        const credFound = matched.find(l => l.includes('Summer2024!') || l.includes('operator:'));

        return {
          type: 'success',
          output: matched.join('\n'),
          events: credFound ? {
            heatDelta: 2,
            channel: 'host',
            reason: 'T1552.001 Credential pattern search via grep',
            fact: {
              id: 'fact_cred_leak',
              key: 'notes_cred_leak',
              label: 'Discovered Target Credentials',
              value: 'operator : Summer2024!',
              discoveredAt: Date.now(),
              category: 'credential',
            }
          } : {
            heatDelta: 1,
            channel: 'host',
            reason: `T1083 Local pattern search (${grepPattern}) via grep`
          }
        };

      case 'ssh': {
        let sshTarget = '';
        let sshPort = 22;

        for (let i = 0; i < cmd.args.length; i++) {
          const arg = cmd.args[i];
          if (arg === '-p') {
            const next = cmd.args[++i];
            if (next) sshPort = parseInt(next, 10);
          } else if (arg.startsWith('-p') && arg.length > 2) {
            sshPort = parseInt(arg.slice(2), 10);
          } else if (arg === '-i') {
            i++; // skip key path
          } else if (!arg.startsWith('-')) {
            if (!sshTarget) sshTarget = arg;
          }
        }

        if (!sshTarget) return { type: 'error', output: 'Usage: ssh [user@]host_or_ip [-p port]' };

        let sshUser = 'operator';
        let sshHostStr = sshTarget;
        if (sshTarget.includes('@')) {
          const parts = sshTarget.split('@');
          sshUser = parts[0] || 'operator';
          sshHostStr = parts[1] || '';
        }

        const cleanHostStr = sshHostStr.toLowerCase().trim();

        // Find destination host strictly by IP, hostname, alias, or id
        const destHost = Object.values(state.hosts).find(h =>
          h.ip === cleanHostStr ||
          h.id === cleanHostStr ||
          h.hostname.toLowerCase() === cleanHostStr ||
          h.hostname.toLowerCase().split('.')[0] === cleanHostStr ||
          (cleanHostStr.includes(h.ip) && h.ip.length >= 7) ||
          (cleanHostStr === '10.0.1.25' && h.ip === '10.0.1.25') ||
          (cleanHostStr === 'target' && (h.ip === '10.0.1.25' || h.isCrownJewel)) ||
          (h.ip === '10.0.1.25' && cleanHostStr.includes('target'))
        ) || Object.values(state.hosts).find(h => h.id !== 'host_workstation');

        if (!destHost) {
          return {
            type: 'error',
            output: `ssh: Could not resolve hostname ${sshHostStr}: Name or service not known`
          };
        }

        // Validate SSH service is running (or target is an enterprise server)
        const sshService = destHost.services.find(s => s.port === sshPort || s.name.toLowerCase() === 'ssh') ||
          (sshPort === 22 ? { port: 22, name: 'ssh', protocol: 'tcp', version: 'OpenSSH 8.9p1' } : undefined);
        if (!sshService) {
          return {
            type: 'error',
            output: `ssh: connect to host ${destHost.ip} port ${sshPort}: Connection refused`
          };
        }

        // Subnet routing check: if target requires pivot
        if (destHost.subnet !== currentHost.subnet && destHost.pivotSourceId && destHost.pivotSourceId !== currentHost.id) {
          const pivotHost = state.hosts[destHost.pivotSourceId];
          const isPivotReady = pivotHost && (pivotHost.status === 'compromised' || pivotHost.status === 'admin_access' || pivotHost.isPivoted);
          if (!isPivotReady && currentHost.id === 'host_workstation') {
            return {
              type: 'error',
              output: `ssh: connect to host ${destHost.ip} port ${sshPort}: No route to host\n[!] Destination subnet (${destHost.subnet}) requires pivoting through ${destHost.pivotSourceId || 'gateway'}.`
            };
          }
        }

        // Direct root login policy check
        if (sshUser.toLowerCase() === 'root' && destHost.compromiseLevel !== 'root') {
          return {
            type: 'error',
            output: `root@${destHost.ip}: Permission denied (publickey, password).\n[!] Direct root login disabled via SSH (PermitRootLogin no). Authenticate as an unprivileged user (e.g. "operator") and escalate.`
          };
        }

        const rubberDuckyActive = operatorArsenal.includes('rubber_ducky_usb');
        const heatDelta = rubberDuckyActive ? 4 : 6;
        const hasPivotObj = state.objectives.some(o => !o.isCompleted && (o.category === 'pivot' || o.id.includes('pivot')));

        return {
          type: 'success',
          output: `${sshUser}@${destHost.ip}'s password: [AUTHENTICATED VIA HARVESTED CREDENTIALS]
Linux ${destHost.hostname} 5.15.0-89-generic #99-Ubuntu SMP
Welcome to Ubuntu 22.04.3 LTS (GNU/Linux 5.15.0-89-generic x86_64)

 * Documentation:  https://help.ubuntu.com
 * Management:     https://landscape.canonical.com
 * Support:        https://ubuntu.com/advantage

Last login: Thu Oct 15 09:12:44 2026 from ${currentHost.ip}
[+] Established interactive TTY shell on ${destHost.hostname} (${destHost.ip}) as user "${sshUser}".${rubberDuckyActive ? '\n[*] [RUBBER DUCKY] Keystroke injection implant staged initial foothold (-40% Heat).' : ''}
${sshUser}@${destHost.hostname.split('.')[0]}:~$`,
          events: {
            heatDelta,
            channel: 'network',
            reason: `SSH authentication session to ${destHost.ip}`,
            compromiseHostId: destHost.id,
            compromiseLevel: 'user',
            completeObjectiveId: (hasPivotObj && destHost.id !== 'host_gateway' && destHost.id !== 'host_workstation')
              ? resolveObjectiveId(state, 'pivot', 'obj_pivot_internal')
              : resolveObjectiveId(state, 'initial_access', 'obj_foothold'),
            newActiveHostId: destHost.id,
            newCurrentDirectory: '/home/operator',
            fact: {
              id: `fact_ssh_${destHost.id}`,
              key: `ssh_access_${destHost.id}`,
              label: `Active SSH Session (${destHost.hostname})`,
              value: `${sshUser}@${destHost.ip}`,
              discoveredAt: Date.now(),
              category: 'intel',
            }
          }
        };
      }

      case 'exit':
      case 'logout':
        if (state.activeHostId !== 'host_workstation' && state.hosts['host_workstation']) {
          state.currentDirectory = '/home/operator';
          return {
            type: 'system',
            output: `Connection to ${currentHost.hostname} (${currentHost.ip}) closed.\nReturned to operator workstation (${state.hosts['host_workstation'].ip}).`,
            events: {
              newActiveHostId: 'host_workstation',
              newCurrentDirectory: '/home/operator',
            }
          };
        }
        return {
          type: 'output',
          output: 'Terminal session active on local operator workstation. Type "status" to check engagement or use menu to conclude.'
        };

      case 'pwd': {
        const curDir = state.currentDirectory || (currentHost.compromiseLevel === 'root' ? '/root' : '/home/operator');
        return {
          type: 'output',
          output: curDir
        };
      }

      case 'echo': {
        const echoText = cmd.args.join(' ');
        return {
          type: 'output',
          output: echoText
        };
      }

      case 'status':
        const compHosts = Object.values(state.hosts).filter(h => h.status === 'compromised' || h.status === 'admin_access').length;
        const totalHosts = Object.keys(state.hosts).length;
        const compObjs = state.objectives.filter(o => o.isCompleted).length;
        const totalObjs = state.objectives.length;

        return {
          type: 'output',
          output: `=======================================================
PHANTOM // OS ENGAGEMENT TELEMETRY
=======================================================
OPERATION:     ${state.title}
TARGET:        ${state.targetCompany} (${state.industry})
DIFFICULTY:    Tier ${state.difficulty} / 5
ACTIVE NODE:   ${currentHost.hostname} (${currentHost.ip})

OPSEC DETECTION METRICS:
  Network Heat:    ${state.detection.network}%
  Host Heat:       ${state.detection.host}%
  Identity Heat:   ${state.detection.identity}%
  Overall OpSec:   ${state.detection.overall}% [Status: ${state.detection.tier.toUpperCase()}]

MISSION ACCOMPLISHMENT:
  Mapped Network Hosts:   ${compHosts} / ${totalHosts} compromised
  Discovered Intel/Creds: ${state.facts.length} items logged in Case Board
  Contract Objectives:    ${compObjs} / ${totalObjs} satisfied
=======================================================`
        };

      case 'sudo': {
        const sub = cmd.args[0] || '';
        if (sub === '-l') {
          return {
            type: 'success',
            output: `Matching Defaults entries for operator on ${currentHost.hostname}:
    env_reset, mail_badpass, secure_path=/usr/local/sbin\\:/usr/local/bin\\:/usr/sbin\\:/usr/bin\\:/sbin\\:/bin

User operator may run the following commands on ${currentHost.hostname}:
    (ALL : ALL) NOPASSWD: /bin/bash, /usr/bin/python3, /bin/cat, ALL`,
            events: {
              heatDelta: 2,
              channel: 'host',
              reason: `T1548.003 Sudoers privilege enumeration (sudo -l) on ${currentHost.hostname}`,
            }
          };
        } else if (sub === 'su' || sub === 'bash' || sub === '-i' || sub === '-s' || sub === 'sh' || sub === '/bin/bash' || sub === '/bin/sh' || sub === 'su -') {
          state.currentDirectory = '/root';
          return {
            type: 'success',
            output: `[+] Elevation successful. Granted root session.\nroot@${currentHost.hostname}:/root#`,
            events: {
              compromiseHostId: currentHost.id,
              compromiseLevel: 'root',
              completeObjectiveId: resolveObjectiveId(state, 'privesc'),
              heatDelta: 15,
              channel: 'host',
              reason: `T1548.003 Sudo privilege escalation to root on ${currentHost.hostname}`,
              newCurrentDirectory: '/root',
            }
          };
        } else if (cmd.args.length > 0) {
          // delegate to command with temporary elevated root context
          const subInput = rawInput.replace(/^sudo\s+/, '');
          const prevLevel = currentHost.compromiseLevel;
          currentHost.compromiseLevel = 'root';
          const subRes = CommandRouter.execute(subInput, state, operatorHandle, operatorArsenal, caps);
          if (prevLevel !== 'root') {
            currentHost.compromiseLevel = prevLevel;
          }
          if (subRes.events) {
            if (!subRes.events.compromiseLevel && subRes.events.completeObjectiveId) {
              subRes.events.compromiseHostId = currentHost.id;
              subRes.events.compromiseLevel = 'root';
            }
            subRes.events.heatDelta = Math.max(subRes.events.heatDelta || 0, 5);
            subRes.events.channel = subRes.events.channel || 'host';
            subRes.events.reason = subRes.events.reason || `T1548.003 Privileged command via sudo (${subInput})`;
          }
          return subRes;
        }
        return { type: 'output', output: 'Usage: sudo -l, sudo su, sudo -i, or sudo <command>' };
      }

      case 'jobs':
        const allJobs = JobsQueue.getJobs();
        const maxSlots = JobsQueue.getMaxConcurrent();
        const occupiedSlots = allJobs.filter(j => j.state === 'running').reduce((s, j) => s + j.cpuSlots, 0);

        if (allJobs.length === 0) {
          return {
            type: 'output',
            output: `[-] No background compute jobs registered.\n[*] Launch compute tasks with "hashcat", "crack", or social engineering.`
          };
        }

        const jobRows = allJobs.map(j => {
          const statusStr = j.state.toUpperCase().padEnd(9);
          const progStr = `${j.progress}%`.padStart(4);
          const etaStr = j.state === 'running' ? `${j.remainingDuration}s` : j.state === 'done' ? 'DONE' : j.state;
          return `  [${j.id}]  ${j.kind.padEnd(7)}  ${progStr}  ${statusStr}  ETA: ${etaStr.padEnd(6)}  ${j.title}`;
        }).join('\n');

        return {
          type: 'output',
          output: `======================================================================
PHANTOM // OS COMPUTE JOBS QUEUE (CPU Slots: ${occupiedSlots}/${maxSlots} in use)
======================================================================
  [JOB ID]        [KIND]   [PROG] [STATUS]    [ETA]        [DESCRIPTION]
${jobRows}
======================================================================
Use "fg <job_id>" to attach or inspect, or "kill <job_id>" to terminate.`
        };

      case 'fg':
        const targetJobId = cmd.args[0];
        const jobToFg = targetJobId
          ? JobsQueue.getJob(targetJobId)
          : JobsQueue.getJobs().find(j => j.state === 'running' || j.state === 'queued');

        if (!jobToFg) {
          return {
            type: 'error',
            output: targetJobId ? `[-] fg: No job with ID "${targetJobId}" found.` : '[-] fg: No active or queued background jobs.'
          };
        }

        if (jobToFg.state === 'done') {
          return {
            type: 'success',
            output: `[+] Attached to completed job [${jobToFg.id}] "${jobToFg.title}":\n\n${jobToFg.terminalOutput || '[+] Job finished successfully.'}`
          };
        }

        if (jobToFg.state === 'cancelled' || jobToFg.state === 'failed') {
          return {
            type: 'error',
            output: `[-] Job [${jobToFg.id}] is ${jobToFg.state}: ${jobToFg.failureReason || 'Terminated'}`
          };
        }

        return {
          type: 'output',
          output: `[+] Attached to foreground process: [${jobToFg.id}] "${jobToFg.title}"
Progress: ${jobToFg.progress}% | Time Remaining: ${jobToFg.remainingDuration}s | Bottleneck: ${jobToFg.bottleneckStat}
Command:  ${jobToFg.commandLine}
[TIP] Press Ctrl+B to return to shell prompt while job continues executing.`
        };

      case 'kill': {
        let killId = cmd.args[0];
        if (killId === '-9' && cmd.args[1]) {
          killId = cmd.args[1];
        }
        if (!killId) {
          return { type: 'error', output: 'Usage: kill <job_id|pid>' };
        }
        const killed = JobsQueue.killJob(killId);
        if (killed) {
          return {
            type: 'system',
            output: `[+] Terminated compute job [${killId}]. Allocated hardware slots released.`
          };
        }
        const numericPid = parseInt(killId, 10);
        if (!isNaN(numericPid)) {
          const hacknetProcesses = useHacknetStore.getState().activeProcesses;
          const proc = hacknetProcesses.find(p => p.pid === numericPid);
          if (proc) {
            useHacknetStore.getState().killProcess(numericPid);
            return {
              type: 'system',
              output: `[+] Terminated process ${proc.name} [PID ${numericPid}]. ${proc.ramMb}MB RAM freed.`
            };
          }
        }
        const defRes = useDefenseStore.getState().executeCountermeasure('kill', killId);
        if (defRes.success) {
          return {
            type: 'success',
            output: defRes.message
          };
        }
        return {
          type: 'error',
          output: `[-] kill: Job or process "${killId}" not found or already finished.`
        };
      }

      case 'hash-identify': {
        const inputArg = cmd.args.join(' ').trim();
        if (!inputArg) {
          return {
            type: 'error',
            output: 'Usage: hash-identify <hash_string | evidence_id | filename>\nExample: hash-identify 482a4d0f6b4d32a4e9b8f2c1a3e5d7a9'
          };
        }

        // Check evidenceLocker first by ID or title
        const matchingEvidence = state.evidenceLocker?.find(
          e => e.id === inputArg || e.title.toLowerCase() === inputArg.toLowerCase()
        );
        if (matchingEvidence) {
          const analysis = EvidenceEngine.identifyHash(matchingEvidence.id, state);
          return {
            type: 'success',
            output: `[HASH-IDENTIFY // EVIDENCE ANALYSIS]
Target Artifact:  ${matchingEvidence.title}
Identified Type:  ${analysis.identifiedType}
Hashcat Mode:     -m ${analysis.hashMode}
Digest Sample:    ${analysis.hashDigest}
Details:          ${analysis.description}
Recommended Next: hashcat -m ${analysis.hashMode} ${matchingEvidence.title} rockyou.txt`,
            events: {
              heatDelta: 1,
              channel: 'host',
              reason: `T1110 Cryptographic hash classification (${analysis.identifiedType})`
            }
          };
        }

        // Check host files or raw input
        const fileContent =
          currentHost.files?.[inputArg] ||
          state.hosts['host_workstation']?.files?.[inputArg] ||
          Object.entries(currentHost.files || {}).find(([k]) => k.endsWith('/' + inputArg) || k === inputArg)?.[1];
        const rawSample = (fileContent || inputArg).trim();

        let identifiedType = '';
        let hashMode = 0;
        let description = '';

        if (rawSample.includes('$krb5tgs$23$') || rawSample.includes('$krb5tgs$')) {
          identifiedType = 'Kerberos 5 TGS-REP etype 23';
          hashMode = 13100;
          description = 'Kerberos Service Ticket encrypted with RC4-HMAC service password.';
        } else if (/^\$2[aby]\$\d{2}\$/.test(rawSample) || rawSample.includes('$2a$') || rawSample.includes('$2b$') || rawSample.includes('$2y$')) {
          identifiedType = 'bcrypt $2*$, Blowfish (Unix)';
          hashMode = 3200;
          description = 'Adaptive salted Blowfish password hash.';
        } else if (rawSample.includes('$6$')) {
          identifiedType = 'sha512crypt (Unix shadow)';
          hashMode = 1800;
          description = 'Linux salted SHA-512 shadow password hash.';
        } else if (/^[a-fA-F0-9]{128}$/.test(rawSample)) {
          identifiedType = 'SHA-512';
          hashMode = 1700;
          description = '512-bit SHA-2 cryptographic digest.';
        } else if (/^[a-fA-F0-9]{64}$/.test(rawSample)) {
          identifiedType = 'SHA-256';
          hashMode = 1400;
          description = '256-bit SHA-2 cryptographic digest.';
        } else if (/^[a-fA-F0-9]{40}$/.test(rawSample)) {
          identifiedType = 'SHA-1';
          hashMode = 100;
          description = '160-bit legacy SHA-1 digest.';
        } else if (rawSample.includes('aad3b435b51404ee') || rawSample.includes(':31d6cfe0d') || inputArg.toLowerCase().includes('ntlm')) {
          identifiedType = 'NTLM (Windows NT Lan Manager)';
          hashMode = 1000;
          description = 'Windows MD4-based SAM/NTDS password hash.';
        } else if (/^[a-fA-F0-9]{32}$/.test(rawSample)) {
          // Check if state.credentials marks this exact digest as NTLM
          const matchedCred = state.credentials.find(c => c.hash?.toLowerCase() === rawSample.toLowerCase());
          if (matchedCred?.hashType === 'ntlm') {
            identifiedType = 'NTLM (Windows NT Lan Manager)';
            hashMode = 1000;
            description = 'Windows MD4-based SAM/NTDS password hash.';
          } else {
            identifiedType = 'MD5 (or NTLM 32-hex candidate)';
            hashMode = 0;
            description = '128-bit 32-hex digest (MD5 -m 0 or Windows NTLM -m 1000).';
          }
        } else {
          const fallback = EvidenceEngine.identifyHash(rawSample, state);
          identifiedType = fallback.identifiedType;
          hashMode = fallback.hashMode;
          description = fallback.description;
        }

        return {
          type: 'success',
          output: `[HASH-IDENTIFY // ALGORITHM CLASSIFICATION]
Input Sample:     ${rawSample.slice(0, 72)}${rawSample.length > 72 ? '...' : ''}
Identified Type:  ${identifiedType}
Hashcat Mode:     -m ${hashMode}
Details:          ${description}
Recommended Next: hashcat -m ${hashMode} <hash_file> rockyou.txt`,
          events: {
            heatDelta: 1,
            channel: 'host',
            reason: `T1110 Hash algorithm classification (${identifiedType})`
          }
        };
      }

      case 'hashcat':
      case 'crack':
      case 'john':
        // Parse flags: -m <mode>, -a <attack_mode>, --wordlist=<file>, -r <rule>, target hash or file, wordlist
        let hashMode = 1000; // default NTLM mode 1000
        let targetArg = '';
        let wordlist = 'rockyou.txt';

        for (let i = 0; i < cmd.args.length; i++) {
          const arg = cmd.args[i];
          if (arg === '-m' && cmd.args[i + 1]) {
            hashMode = parseInt(cmd.args[i + 1], 10) || 1000;
            i++;
          } else if (arg === '-a' && cmd.args[i + 1]) {
            i++;
          } else if (arg.startsWith('--wordlist=')) {
            wordlist = arg.split('=')[1] || 'rockyou.txt';
          } else if (arg === '--wordlist' && cmd.args[i + 1]) {
            wordlist = cmd.args[i + 1];
            i++;
          } else if (!targetArg && !arg.startsWith('-')) {
            targetArg = arg;
          } else if (!arg.startsWith('-')) {
            wordlist = arg;
          }
        }

        const modeProfiles: Record<number, { name: string; speed: string; defaultSecs: number }> = {
          0: { name: 'MD5', speed: '34,210.4 MH/s', defaultSecs: 1.1 },
          1000: { name: 'NTLM', speed: '24,810.2 MH/s', defaultSecs: 1.4 },
          1400: { name: 'SHA256', speed: '4,120.8 MH/s', defaultSecs: 2.2 },
          1800: { name: 'sha512crypt $6$ / Unix', speed: '142.5 kH/s', defaultSecs: 4.5 },
          13100: { name: 'Kerberos 5 TGS-REP etype 23 (Kerberoasting)', speed: '84.6 MH/s', defaultSecs: 3.2 },
        };
        const modeInfo = modeProfiles[hashMode] || { name: `Custom Mode (${hashMode})`, speed: '1,420.2 MH/s', defaultSecs: 2.0 };

        // Match target credential from state.credentials
        let targetCred = state.credentials.find(c => !c.isCracked);
        if (targetArg) {
          const matched = state.credentials.find(
            c => c.username.toLowerCase() === targetArg.toLowerCase() ||
                 (c.hash && c.hash.includes(targetArg)) ||
                 (targetArg.toLowerCase().includes('kerberoast') && c.role === 'admin')
          );
          if (matched) targetCred = matched;
        }

        if (!targetCred) {
          return {
            type: 'output',
            output: `hashcat (v6.2.6) starting in dictionary attack mode...
[s]tatus [p]ause [b]ypass [c]heckpoint [q]uit =>

Session..........: hashcat
Status...........: Exhausted
Hash.Type........: ${modeInfo.name}
Wordlist.........: ${wordlist}
INFO: All specified hashes have already been recovered or potfile contains zero uncracked entries.
[*] Check Red Team Case Board (Loot Tab) for cracked credentials.`
          };
        }

        const plainText = targetCred.password || 'Winter2024#';
        const displayHash = targetCred.hash || '482a4d0f6b4d32a4e9b8f2c1a3e5d7a9';

        const isBackground = cmd.args.includes('-b') || cmd.args.includes('--background') || rawInput.trim().endsWith('&');
        const hasRules = cmd.args.includes('-r') || cmd.args.some(a => a.startsWith('-r=') || a.includes('.rule'));
        const remainingDeadline = state.parTimeSeconds ? Math.max(0, state.parTimeSeconds - state.elapsedSeconds) : undefined;

        const crackCalc = CrackEngine.calculateCrackJob({
          hashMode,
          hashName: modeInfo.name,
          targetCred,
          wordlist,
          hasRules,
          crackRate: caps.crackRate,
          caps,
          remainingDeadlineSimSeconds: remainingDeadline,
        });

        // Check wordlist exhaustion
        if (!crackCalc.canCrack) {
          const exhaustionOutput = CrackEngine.formatHashcatStatus({
            hashMode,
            modeName: modeInfo.name,
            targetArg: targetCred.username,
            wordlist,
            progress: 100,
            remainingSeconds: 0,
            speedDisplay: crackCalc.speedDisplay,
            isFinished: true,
            isCracked: false,
            exhaustionReason: crackCalc.exhaustionReason,
          });

          return {
            type: 'output',
            output: exhaustionOutput,
            events: {
              simSecondsCost: crackCalc.simDuration,
            }
          };
        }

        const hasGpuRig = operatorArsenal.includes('gpu_rig_pro');
        const crackSpeedDisplay = hasGpuRig
          ? '148,820.5 MH/s @ [8x NVIDIA RTX 4090 CLUSTER // PRO ARSENAL OVERDRIVE]'
          : crackCalc.speedDisplay.includes('RTX 4090')
          ? crackCalc.speedDisplay
          : `${modeInfo.speed} @ [GPU 0: NVIDIA RTX 4090 / 24GB VRAM]`;

        const terminalCrackOutput = `hashcat (v6.2.6) starting in dictionary attack mode...
[s]tatus [p]ause [b]ypass [c]heckpoint [q]uit =>

Session..........: phantom_crack
Status...........: Cracked
Hash.Type........: ${modeInfo.name}
Wordlist.........: /usr/share/wordlists/${wordlist} (14,344,392 candidates)
Speed.#1.........: ${crackSpeedDisplay}
Time.Started.....: 2026-10-17 03:14:02 UTC
Time.Elapsed.....: ${crackCalc.simDuration} secs
Candidates.#1....: password123 -> ${plainText}
Hardware.Mon.#1..: Temp: 62c Fan: 44% Core: 2520MHz Mem: 10501MHz

[PROGRESS] [========================================] 100.00% (Cracked in ${crackCalc.simDuration}s${hasGpuRig ? ' // 8x RTX 4090 Cluster Overdrive' : ` // GPU Speed: ${caps.crackRate}x`})

----------------------------------------------------------------------
Hash:Plaintext Match:
${displayHash}:${plainText} (${targetCred.role.toUpperCase()} // ${targetCred.username})
----------------------------------------------------------------------

[+] 1/1 hashes cracked successfully!
[*] Plaintext credential synchronized to Red Team Case Board.`;

        const jobRes = JobsQueue.addJob({
          kind: 'crack',
          commandLine: rawInput.replace(/&$/, '').trim(),
          title: `Crack ${targetCred.username} (${modeInfo.name})`,
          target: targetCred.username,
          simDuration: crackCalc.simDuration,
          cpuSlots: 1,
          bottleneckStat: 'GPU',
          teachingNote: crackCalc.teachingNote,
          remainingDeadlineSimSeconds: remainingDeadline,
          terminalOutput: terminalCrackOutput,
          resultPayload: {
            credentialId: targetCred.id,
            password: plainText,
          }
        });

        if (isBackground) {
          let bgOutput = jobRes.message;
          if (jobRes.deadlineWarning) {
            bgOutput = `[!] TIMING WARNING: ${jobRes.deadlineWarning}\n\n` + bgOutput;
          }
          bgOutput += `\n[*] Type "jobs" to inspect status, or "fg ${jobRes.job.id}" to attach.`;
          return {
            type: 'output',
            output: bgOutput,
            events: {
              heatDelta: 2,
              channel: 'host',
              reason: `Spawned background dictionary attack against ${targetCred.username}`,
            }
          };
        }

        // Foreground execution: advances time and reveals results
        let finalForegroundOutput = terminalCrackOutput;
        if (jobRes.deadlineWarning) {
          finalForegroundOutput = `[!] TIMING WARNING: ${jobRes.deadlineWarning}\n\n` + finalForegroundOutput;
        }

        // Complete job in queue since running in foreground
        JobsQueue.advanceTime(crackCalc.simDuration);

        return {
          type: 'success',
          output: finalForegroundOutput,
          events: {
            heatDelta: 4,
            channel: 'host',
            reason: `Offline dictionary attack recovered ${targetCred.username} hash`,
            crackedCredentialId: targetCred.id,
            crackedPassword: plainText,
            simSecondsCost: crackCalc.simDuration,
            completeObjectiveId: resolveObjectiveId(state, 'initial_access', 'obj_foothold'),
            fact: {
              id: `fact_cracked_${targetCred.id}`,
              key: `cracked_pw_${targetCred.username}`,
              label: `Cracked ${targetCred.username} Plaintext`,
              value: `${targetCred.username} : ${plainText}`,
              discoveredAt: Date.now(),
              category: 'credential',
            }
          }
        };

      case 'getuserspns.py':
        const targetDomain = state.targetCompany.toLowerCase().replace(/[^a-z0-9]/g, '') + '.local';
        const adminCred = state.credentials.find(c => c.role === 'admin') || state.credentials[0];
        const adminUser = adminCred ? adminCred.username : 'svc_mssql';
        const ticketHash = `$krb5tgs$23$*${adminUser}$${targetDomain}$MSSQLSvc/db01.${targetDomain}:1433*48a3b8214fe01a2b89c0374e5f612049`;

        if (!state.evidenceLocker) state.evidenceLocker = [];
        if (!state.evidenceLocker.some(e => e.sourceCommand === 'getuserspns.py')) {
          EvidenceEngine.ingestEvidence({
            title: 'kerberoast_hashes.txt',
            type: 'credential',
            sourceCommand: 'getuserspns.py',
            sourceHostId: currentHost.id,
            rawContent: ticketHash
          }, state);
        }

        return {
          type: 'success',
          output: `Impacket v0.11.0 - GetUserSPNs
[*] Target Domain: ${targetDomain}
[*] Requesting TGS tickets for accounts with ServicePrincipalNames...

ServicePrincipalName                  Name        MemberOf
------------------------------------  ----------  ---------------------------------
MSSQLSvc/db01.${targetDomain}:1433    ${adminUser}   CN=Database Admins,OU=Service Accounts,DC=${targetDomain}
HTTP/gateway.${targetDomain}          svc_web     CN=Web Admins,OU=Service Accounts,DC=${targetDomain}

${ticketHash}

[*] 2 service account hashes extracted!
[*] Hash dumped to virtual buffer: kerberoast_hashes.txt
[TIP] Run: hashcat -m 13100 kerberoast_hashes.txt -a 0 wordlist.txt to crack plaintext ticket.`,
          events: {
            heatDelta: 18,
            channel: 'identity',
            reason: `Kerberoasting TGS ticket request for ${adminUser}@${targetDomain}`,
            fact: {
              id: 'fact_spn',
              key: 'spn_hash_ticket',
              label: `Kerberoast SPN Hash (${adminUser})`,
              value: ticketHash,
              discoveredAt: Date.now(),
              category: 'credential',
            }
          }
        };

      case 'secretsdump.py':
        const dcHost = crownHost || currentHost;
        const krbtgtHash = '8942b0a1f2e51928374a5c6d7e8f9012';
        const adminHash = '9012345678abcdef0123456789abcdef';

        if (!state.evidenceLocker) state.evidenceLocker = [];
        if (!state.evidenceLocker.some(e => e.sourceCommand === 'secretsdump.py')) {
          EvidenceEngine.ingestEvidence({
            title: 'NTDS.dit Credentials Dump',
            type: 'credential',
            sourceCommand: 'secretsdump.py',
            sourceHostId: dcHost.id,
            rawContent: `krbtgt:502:aad3b435b51404eeaad3b435b51404ee:${krbtgtHash}:::\nAdministrator:500:aad3b435b51404eeaad3b435b51404ee:${adminHash}:::\nGuest:501:aad3b435b51404eeaad3b435b51404ee:31d6cfe0d16ae931b73c59d7e0c089c0:::`
          }, state);
        }

        const hasBOF = operatorArsenal.includes('cobalt_beacon_bof');
        const dcsyncHeat = hasBOF ? 24 : 35;
        const bofNotice = hasBOF ? '\n[*] [COBALT BOF LOADER] Memory-resident execution suppressed Sysmon event logs (-30% Identity Heat).' : '';

        return {
          type: 'success',
          output: `Impacket v0.11.0 - secretsdump.py

[*] Target: Active Directory Domain Controller (${dcHost.hostname} / ${dcHost.ip})
[*] Dumping Domain Credentials via MS-DRSR (DCSync)...
[*] Resolving user SID entries...
krbtgt:502:aad3b435b51404eeaad3b435b51404ee:${krbtgtHash}:::
Administrator:500:aad3b435b51404eeaad3b435b51404ee:${adminHash}:::
Guest:501:aad3b435b51404eeaad3b435b51404ee:31d6cfe0d16ae931b73c59d7e0c089c0:::

[***] DCSync directory replication complete: Full Active Directory compromise achieved!
[*] Target NTDS.DIT database extracted.${bofNotice}`,
          events: {
            heatDelta: dcsyncHeat,
            channel: 'identity',
            reason: `DCSync Domain Controller replication attack on ${dcHost.hostname}`,
            completeObjectiveId: resolveObjectiveId(state, 'exfil', 'obj_crown_jewel'),
            compromiseHostId: dcHost.id,
            compromiseLevel: 'root',
            fact: {
              id: 'fact_dcsync_krbtgt',
              key: 'dcsync_krbtgt_hash',
              label: 'Domain krbtgt Ticket Hash (Golden Ticket)',
              value: `krbtgt:502:${krbtgtHash}`,
              discoveredAt: Date.now(),
              category: 'credential',
            }
          }
        };

      case 'mitre':
        return {
          type: 'output',
          output: `MITRE ATT&CK FRAMEWORK COVERAGE:
  [T1046] Network Service Scanning       -> nmap -sS
  [T1083] File and Directory Discovery   -> curl /robots.txt
  [T1190] Exploit Public-Facing App      -> SQLi / Backup Exposure
  [T1021] Remote Services (SSH)          -> ssh user@host
  [T1558] Steal Web Session / Kerberos   -> GetUserSPNs.py
  [T1548] Abuse Elevation Control (Sudo) -> sudo -l / sudo su
  [T1003] OS Credential Dumping (DCSync) -> secretsdump.py`
        };

      case 'codex':
        const topic = (cmd.args[0] || '').toLowerCase();
        if (topic.includes('sqli')) {
          return {
            type: 'output',
            output: `CODEX ENTRY: SQL INJECTION (CWE-89)
Description: Injection of malicious SQL input into dynamic statements.
Offensive Vector: Use UNION SELECT clauses to reflect data from information_schema.
Defensive Patch: Prepared statements with parameterized bindings. Never concatenate input strings.`
          };
        } else if (topic.includes('kerberoast')) {
          return {
            type: 'output',
            output: `CODEX ENTRY: KERBEROASTING (T1558.003)
Description: Requesting RC4-HMAC encrypted service tickets for accounts with SPNs set.
Offensive Vector: Extract TGS ticket and crack offline using hashcat mode 13100.
Defensive Patch: Transition service accounts to Group Managed Service Accounts (gMSA).`
          };
        }
        return {
          type: 'output',
          output: `PHANTOM CODEX ENTRIES AVAILABLE:
  codex sqli         - SQL Injection mechanics & defenses
  codex kerberoast   - Active Directory Kerberoasting
  codex traversal     - Directory Path Traversal prevention
  codex dcsync       - Directory Replication attacks & DACL audits`
        };

      case 'pwd':
        return {
          type: 'output',
          output: state.currentDirectory || '/home/operator'
        };

      case 'uname':
        const isUnameAll = cmd.args.includes('-a');
        return {
          type: 'output',
          output: isUnameAll
            ? `Linux ${currentHost.hostname} 5.15.0-107-generic #117-Ubuntu SMP Mon Oct 12 18:22:15 UTC 2026 x86_64 x86_64 x86_64 GNU/Linux`
            : 'Linux'
        };

      case 'ps': {
        const defScenario = useDefenseStore.getState().activeScenario;
        const psArg = cmd.args[0]?.trim() || '';
        const isLinuxPsFlag = psArg.startsWith('-') || psArg === 'aux';
        if (defScenario && psArg && !isLinuxPsFlag) {
          const defPsRes = useDefenseStore.getState().inspectProcesses(cmd.args.join(' '));
          return {
            type: defPsRes.success ? 'output' : 'error',
            output: defPsRes.message
          };
        }
        const procRows = [
          'USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND',
          'root           1  0.0  0.2 168432 12104 ?        Ss   08:00   0:01 /sbin/init',
          'root         412  0.0  0.1  28912  4128 ?        Ss   08:00   0:00 /lib/systemd/systemd-journald',
          'root         620  0.0  0.1  14280  3892 ?        Ss   08:00   0:00 /usr/sbin/cron -f',
        ];
        if (currentHost.services.some(s => s.name === 'ssh' || s.port === 22)) {
          procRows.push('root         780  0.0  0.1  15824  6912 ?        Ss   08:00   0:00 sshd: /usr/sbin/sshd -D [listener]');
        }
        if (currentHost.services.some(s => s.name.includes('http') || s.port === 80 || s.port === 443 || s.port === 8080)) {
          procRows.push('www-data     890  0.0  0.3  68420 18492 ?        S    08:01   0:02 nginx: worker process');
        }
        if (currentHost.services.some(s => s.name.includes('sql') || s.port === 3306 || s.port === 5432)) {
          procRows.push('mysql       1024  0.1  2.1 984210 148200 ?       Ssl  08:01   0:15 /usr/sbin/mysqld');
        }
        const hacknetProcs = useHacknetStore.getState().activeProcesses;
        hacknetProcs.forEach(p => {
          procRows.push(`operator    ${p.pid.toString().padEnd(5)}  1.2  ${(p.ramMb / 100).toFixed(1)}  ${p.ramMb * 1024}  ${p.ramMb * 512} pts/0    R+   ${new Date().toTimeString().substring(0, 5)}   0:01 ${p.name}`);
        });
        procRows.push(
          `operator    2048  0.0  0.1  11420  4820 pts/0    Ss   09:12   0:00 /bin/bash`,
          `operator    2110  0.0  0.0   9812  2100 pts/0    R+   09:15   0:00 ps ${cmd.args.join(' ')}`
        );
        return {
          type: 'output',
          output: procRows.join('\n')
        };
      }

      case 'netstat':
      case 'ss':
        const listeningRows = currentHost.services
          .filter(s => s.state === 'open')
          .map(s => `tcp   LISTEN  0       128        0.0.0.0:${s.port.toString().padEnd(6)} 0.0.0.0:*      users:(("${s.name}",pid=780,fd=3))`)
          .join('\n');
        return {
          type: 'output',
          output: `State   Recv-Q  Send-Q   Local Address:Port    Peer Address:Port  Process\n${
            listeningRows || 'tcp   LISTEN  0       128        127.0.0.1:22          0.0.0.0:*      users:(("sshd",pid=780,fd=3))'
          }`
        };

      case 'ip':
      case 'ifconfig': {
        // Build interface list from HostNode.interfaces if available, else synthesise from ip+subnet
        const subarg = cmd.args[0]; // 'a' or 'addr' for `ip a`
        if (cmd.binary === 'ip' && subarg !== 'a' && subarg !== 'addr' && subarg !== 'address' && subarg !== undefined) {
          return { type: 'output', output: `Usage: ip a` };
        }

        // Determine NIC list
        const nics = currentHost.interfaces && currentHost.interfaces.length > 0
          ? currentHost.interfaces
          : (() => {
              // Synthesise single NIC from existing ip+subnet fields
              let prefix = 24;
              if (currentHost.subnet) {
                try { const p = parseCidr(currentHost.subnet); prefix = p.prefix; } catch { prefix = 24; }
              }
              return [{ name: 'eth0', ip: currentHost.ip, prefix, mac: '02:42:0a:00:01:' + currentHost.ip.split('.').pop()!.padStart(2, '0') }];
            })();

        const nicLines = nics.map((nic, idx) => {
          let info: ReturnType<typeof subnetInfo>;
          try { info = subnetInfo(nic.ip, nic.prefix); } catch { return `${idx + 2}: ${nic.name}: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500\n    inet ${nic.ip}/${nic.prefix} scope global ${nic.name}`; }
          const mac = nic.mac || '02:42:0a:00:01:00';
          return [
            `${idx + 2}: ${nic.name}: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000`,
            `    link/ether ${mac} brd ff:ff:ff:ff:ff:ff`,
            `    inet ${nic.ip}/${nic.prefix} brd ${info.broadcast} scope global ${nic.name}`,
            `       valid_lft forever preferred_lft forever`,
          ].join('\n');
        }).join('\n');

        return {
          type: 'output',
          output: `1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000\n    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00\n    inet 127.0.0.1/8 scope host lo\n       valid_lft forever preferred_lft forever\n${nicLines}`,
        };
      }

      case 'ipcalc': {
        const cidrArg = cmd.args[0];
        if (!cidrArg) {
          return { type: 'output', output: `Usage: ipcalc <ip>/<prefix>\nExample: ipcalc 192.0.2.0/24\nSee also: learn networking/subnet-mask` };
        }
        try {
          const text = ipcalcText(cidrArg);
          return {
            type: 'output',
            output: `[IPCALC] Subnet calculation for ${cidrArg}:\n\n${text}\n\n[*] Type "learn networking/cidr-notation" to open the Subnet Lab for this range.`,
          };
        } catch (e: any) {
          return { type: 'error', output: `ipcalc: ${e.message || 'invalid CIDR notation'}` };
        }
      }

      case 'explain': {
        if (cmd.args.length === 0) {
          return { type: 'output', output: `Usage: explain <command line>\nExample: explain nmap -sS 192.0.2.1\n         explain hashcat -m 1000 hash.txt rockyou.txt` };
        }
        const explainBinary = cmd.args[0].toLowerCase();
        const explainFlags = cmd.args.slice(1).filter(a => a.startsWith('-'));
        const explainArgs = cmd.args.slice(1).filter(a => !a.startsWith('-'));

        // Find entry in Command Guide Catalog
        const catalogEntry = COMMAND_GUIDE_CATALOG.find(e => e.command.split(' ')[0].toLowerCase() === explainBinary);

        const FLAG_MEANINGS: Record<string, Record<string, string>> = {
          nmap: {
            '-sS': 'TCP SYN (stealth) scan — sends SYN, reads reply, resets. Half-open: never completes the handshake.',
            '-sn': 'Ping sweep (host discovery only) — no port scan, just checks if hosts are alive.',
            '-sV': 'Service version detection — probes open ports with protocol banners to identify daemon versions.',
            '-O': 'OS fingerprinting — analyses TTL, TCP window size to guess operating system.',
            '-p': 'Port specification — e.g. -p 22,80 or -p 1-1024.',
            '-p-': 'Scan all 65535 TCP ports.',
            '-T0': 'Timing T0 (Paranoid) — slowest, least noise.',
            '-T1': 'Timing T1 (Sneaky).',
            '-T2': 'Timing T2 (Polite).',
            '-T3': 'Timing T3 (Normal, default).',
            '-T4': 'Timing T4 (Aggressive) — faster, more detectable.',
            '-T5': 'Timing T5 (Insane) — very fast, high noise.',
            '-A': 'Aggressive scan: -sV -O and traceroute combined.',
          },
          hashcat: {
            '-m': 'Hash mode number. 0=MD5, 1000=NTLM, 1400=SHA256, 1800=sha512crypt, 13100=Kerberos-TGS.',
            '-a': 'Attack mode. 0=dictionary, 1=combo, 3=brute-force mask, 6=hybrid.',
            '-r': 'Rules file — applies character-mutation rules to each dictionary candidate.',
            '--wordlist': 'Alias for the dictionary file argument.',
            '--force': 'Ignore hardware warnings (not recommended).',
          },
          ssh: {
            '-i': 'Identity file (private key) to use for authentication.',
            '-p': 'Port number to connect to (default 22).',
            '-L': 'Local port forward: -L localPort:remoteHost:remotePort.',
            '-R': 'Remote port forward.',
            '-D': 'Dynamic SOCKS proxy.',
            '-N': 'No command — just establish tunnel, do not run a shell.',
          },
          curl: {
            '-I': 'Fetch HTTP headers only (HEAD request).',
            '-X': 'HTTP method: -X POST, -X PUT, -X DELETE.',
            '-d': 'POST body data.',
            '-H': 'Add a custom header.',
            '-u': 'Basic auth credentials (user:password).',
            '-o': 'Write output to file.',
            '-L': 'Follow HTTP redirects.',
            '-k': 'Ignore SSL certificate errors.',
          },
        };

        const flagMeaningMap = FLAG_MEANINGS[explainBinary] || {};
        const flagLines = explainFlags.map(f => {
          const meaning = flagMeaningMap[f];
          return meaning ? `  ${f.padEnd(8)} — ${meaning}` : `  ${f.padEnd(8)} — (flag not in dictionary)`;
        }).join('\n');

        const argNote = explainArgs.length > 0
          ? `\nArguments: ${explainArgs.join(' ')}`
          : '';

        const catalogNote = catalogEntry
          ? `\n\nPurpose: ${catalogEntry.purpose}\nWhen to use: ${catalogEntry.whenToUse}\nNoise: ${catalogEntry.noiseLevel} — ${catalogEntry.noiseReason}`
          : '';

        return {
          type: 'output',
          output: [
            `COMMAND ANATOMY: ${cmd.args.join(' ')}`,
            `Tool: ${explainBinary}`,
            flagLines ? `Flags:\n${flagLines}` : 'Flags: (none)',
            argNote,
            catalogNote,
            `\n[*] Type "learn recon/how-nmap-works" to open the conceptual lesson.`,
          ].filter(Boolean).join('\n'),
        };
      }

      case 'env':
        return {
          type: 'output',
          output: `SHELL=/bin/bash
USER=${currentHost.compromiseLevel === 'root' ? 'root' : 'operator'}
PWD=${state.currentDirectory || '/home/operator'}
HOME=${currentHost.compromiseLevel === 'root' ? '/root' : '/home/operator'}
TERM=xterm-256color
HOSTNAME=${currentHost.hostname}
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
LANG=en_US.UTF-8`
        };

      case 'history':
        const histContent = currentHost.files?.['.bash_history'] ||
          currentHost.files?.['/home/operator/.bash_history'] ||
          'ls -la\ncat readme.txt\nnmap 10.0.1.25\nssh operator@10.0.1.25\nhistory';
        return {
          type: 'output',
          output: histContent.split('\n').filter(Boolean).map((line, idx) => `  ${(idx + 1).toString().padStart(4, ' ')}  ${line}`).join('\n')
        };

      case 'find':
        const findFiles = Object.keys(currentHost.files || {});
        const nameArgIndex = cmd.args.indexOf('-name');
        let findPattern = '';
        if (nameArgIndex !== -1 && cmd.args[nameArgIndex + 1]) {
          findPattern = cmd.args[nameArgIndex + 1].replace(/['"]/g, '').replace(/\*/g, '.*');
        }
        let matchingFind = findFiles;
        if (findPattern) {
          const reg = new RegExp(findPattern, 'i');
          matchingFind = findFiles.filter(f => reg.test(f));
        }
        return {
          type: 'output',
          output: matchingFind.length > 0 ? matchingFind.join('\n') : '.'
        };

      case 'head': {
        const targetFile = cmd.args[cmd.args.length - 1];
        if (!targetFile || targetFile.startsWith('-')) return { type: 'error', output: 'Usage: head [-n lines] <filename>' };
        let linesCount = 10;
        const nIndex = cmd.args.indexOf('-n');
        if (nIndex !== -1 && cmd.args[nIndex + 1]) {
          linesCount = parseInt(cmd.args[nIndex + 1], 10) || 10;
        }
        const fileContent = currentHost.files?.[targetFile] ||
          Object.entries(currentHost.files || {}).find(([k]) => k.endsWith(targetFile.replace(/^\.\//, '')))?.[1];
        if (fileContent === undefined) return { type: 'error', output: `head: cannot open '${targetFile}': No such file or directory` };
        return {
          type: 'output',
          output: fileContent.split('\n').slice(0, linesCount).join('\n')
        };
      }

      case 'tail': {
        const targetFile = cmd.args[cmd.args.length - 1];
        if (!targetFile || targetFile.startsWith('-')) return { type: 'error', output: 'Usage: tail [-n lines] <filename>' };
        let linesCount = 10;
        const nIndex = cmd.args.indexOf('-n');
        if (nIndex !== -1 && cmd.args[nIndex + 1]) {
          linesCount = parseInt(cmd.args[nIndex + 1], 10) || 10;
        }
        const fileContent = currentHost.files?.[targetFile] ||
          Object.entries(currentHost.files || {}).find(([k]) => k.endsWith(targetFile.replace(/^\.\//, '')))?.[1];
        if (fileContent === undefined) return { type: 'error', output: `tail: cannot open '${targetFile}': No such file or directory` };
        const allLines = fileContent.split('\n');
        return {
          type: 'output',
          output: allLines.slice(Math.max(0, allLines.length - linesCount)).join('\n')
        };
      }

      default:
        return {
          type: 'error',
          output: `phantom: command not found: "${cmd.binary}". Type "help" for valid commands.`
        };
      }
    })();

    if (innerResult && typeof innerResult.then === 'function' && (cmd.binary === 'oracle' || cmd.binary === 'ask')) {
      return innerResult;
    }

    return applyGateModifiers(innerResult);
  }
}
