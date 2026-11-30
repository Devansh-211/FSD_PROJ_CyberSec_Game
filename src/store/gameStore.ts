// src/store/gameStore.ts
// Zustand store for Active Red Team Operation state, targets, objectives, and telemetry

import { create } from 'zustand';
import type { OperationState, HostNode, OperationObjective, DiscoveredFact, Credential, ADEdge, ReportRecord, SOCAlert } from '../engine/types';
import { SeededRandom, generateRandomSeed, generateShareableSeed } from '../engine/prng';
import { SkeletonBuilder } from '../engine/skeleton';
import { MunicipalNetworkBuilder } from '../engine/resilience/municipalBuilder';
import { generateProceduralContract } from '../engine/hydrator';
import { eventBus } from '../engine/eventBus';
import { saveActiveOperationState, loadActiveOperationState, removeActiveOperationState, saveReport } from '../db/persistence';
import { ScoringEngine } from '../engine/scoring';
import { generateNPCsForCompany } from '../engine/socialEngine';
import { audioSynth } from '../engine/audio';
import { useProfileStore } from './profileStore';
import { useRigStore } from './rigStore';

export interface ContractBrief {
  id: string;
  title: string;
  clientName: string;
  targetCompany: string;
  industry: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  description: string;
  crownJewel: string;
  rewardCredits: number;
  rewardRep: number;
  rewardXP: number;
  seed: string;
  parTimeSeconds: number;
}

interface GameState {
  activeOperation: OperationState | null;
  contractsList: ContractBrief[];
  isLoading: boolean;

  // Actions
  generateContracts: (profileRep: number, refresh?: boolean) => void;
  deployCustomSeed: (profileId: string, seed: string) => Promise<ContractBrief>;
  startOperation: (profileId: string, contract: ContractBrief) => Promise<void>;
  resumeOperation: (operationId: string) => Promise<boolean>;
  abortOperation: () => Promise<void>;
  completeOperation: () => Promise<ReportRecord | undefined>;
  markWalkthroughAssisted: () => void;
  updateDetection: (
    delta: number,
    channel: 'network' | 'host' | 'identity' | 'web' | 'email',
    reason: string,
    meta?: { mitreTechnique?: string; ruleName?: string; targetHost?: string; severity?: SOCAlert['severity'] }
  ) => void;
  discoverFact: (fact: DiscoveredFact) => void;
  reconHost: (hostId: string) => void;
  compromiseHost: (hostId: string, level: 'user' | 'root') => void;
  completeObjective: (objectiveId: string) => void;
  setActiveHost: (hostId: string) => void;
  setCurrentDirectory: (dir: string) => void;
  crackCredential: (credentialId: string, plainText: string) => void;
  addCredential: (credential: Credential) => void;
}

export const useGameStore = create<GameState>((set, get) => ({
  activeOperation: null,
  contractsList: [],
  isLoading: false,

  generateContracts: (profileRep: number, refresh: boolean = false) => {
    const existing = get().contractsList;
    if (!refresh && existing.length > 0) return;

    // Fixed Starter & Flagship Operations
    const fixedContracts: ContractBrief[] = [
      {
        id: 'op_tutorial_01',
        title: 'OPERATION FIRST LIGHT // ORIENTATION',
        clientName: 'Red Team Academy',
        targetCompany: 'Nexus Logistics Corp',
        industry: 'Supply Chain & Logistics',
        difficulty: 1,
        description: 'Perform initial external reconnaissance against the public web perimeter, scan exposed services, identify misconfigured credentials, and establish your first foothold.',
        crownJewel: 'Extract customer shipping database manifest from /var/data/manifest.db',
        rewardCredits: 350,
        rewardRep: 15,
        rewardXP: 250,
        seed: 'PH-1001-ALPHA',
        parTimeSeconds: 600,
      },
      {
        id: 'op_meridian_02',
        title: 'OPERATION GHOST VAULT // WEB PERIMETER',
        clientName: 'CyberGuard Syndicate',
        targetCompany: 'Meridian Financial Group',
        industry: 'FinTech & Banking',
        difficulty: 2,
        description: 'Black-box external penetration test targeting customer portal and API gateway. Exploit SQL injection or authorization bypass to access internal admin subnet.',
        crownJewel: 'Locate encrypted financial ledger root key on internal db01.corp',
        rewardCredits: 800,
        rewardRep: 30,
        rewardXP: 600,
        seed: 'PH-4092-SHADOW',
        parTimeSeconds: 900,
      },
      {
        id: 'op_aether_03',
        title: 'OPERATION IRON DOMAIN // AD ESCALATION',
        clientName: 'Global Defense Systems',
        targetCompany: 'AetherNet Aerospace',
        industry: 'Aerospace & Defense',
        difficulty: 3,
        description: 'Assumed breach grey-box engagement. Pivot from an internal contractor workstation to Kerberoast service accounts and capture the Domain Controller.',
        crownJewel: 'DCSync Domain Controller DC01 to dump krbtgt ticket hash',
        rewardCredits: 1500,
        rewardRep: 60,
        rewardXP: 1200,
        seed: 'PH-8821-VALKYRIE',
        parTimeSeconds: 1200,
      },
    ];

    // Determine difficulty tier based on operator standing
    const maxDiff = profileRep >= 80 ? 5 : profileRep >= 40 ? 4 : 3;
    const diffPool: (1 | 2 | 3 | 4 | 5)[] = [2, 3, Math.min(5, maxDiff) as (1 | 2 | 3 | 4 | 5)];
    const focusPool: ('WEB' | 'AD' | 'CLOUD' | 'FULL')[] = ['WEB', 'AD', 'FULL'];

    // Generate 3 dynamic procedural contracts
    const proceduralContracts: ContractBrief[] = diffPool.map((diff, idx) => {
      const seed = generateShareableSeed(diff, undefined, focusPool[idx % focusPool.length]);
      return generateProceduralContract({ seed, difficulty: diff, focus: focusPool[idx % focusPool.length] });
    });

    set({ contractsList: [...fixedContracts, ...proceduralContracts] });
  },

  deployCustomSeed: async (profileId: string, seed: string): Promise<ContractBrief> => {
    const contract = generateProceduralContract(seed);
    const existing = get().contractsList;
    if (!existing.some(c => c.seed === contract.seed)) {
      set({ contractsList: [contract, ...existing] });
    }
    await get().startOperation(profileId, contract);
    return contract;
  },

  startOperation: async (profileId: string, contract: ContractBrief) => {
    set({ isLoading: true });

    let initialHosts: Record<string, HostNode> = {};
    let initialCredentials: Credential[] = [];
    let initialObjectives: OperationObjective[] = [];
    let initialFacts: DiscoveredFact[] = [];
    let initialAdEdges: ADEdge[] = [];
    let defaultActiveHostId = 'host_workstation';

    if (contract.id === 'op_tutorial_01') {
      // Operation 0: "First Light" (Orientation & Foundations)
      initialHosts = {
        'host_workstation': {
          id: 'host_workstation',
          hostname: 'workstation.local',
          ip: '10.0.1.10',
          os: 'Linux',
          subnet: '10.0.1.0/24',
          status: 'compromised',
          compromiseLevel: 'user',
          isPivoted: false,
          services: [],
          files: {
            'readme.txt': `[ENGAGEMENT BRIEFING // OPERATION FIRST LIGHT]
Target Scope: Omega Corporation Perimeter (10.0.1.25)
Authorized Objectives:
1. External port discovery and service fingerprinting
2. Locate exposed credential artifacts
3. Establish authenticated SSH session
4. Escalate privileges to retrieve client proof flag in /root/flag.txt

RULES OF ENGAGEMENT: Zero production disruption. Capture proof flag and document dual-hat remediation guidance.`,
            '/home/operator/readme.txt': `[ENGAGEMENT BRIEFING // OPERATION FIRST LIGHT]
Target Scope: Omega Corporation Perimeter (10.0.1.25)
Authorized Objectives:
1. External port discovery and service fingerprinting
2. Locate exposed credential artifacts
3. Establish authenticated SSH session
4. Escalate privileges to retrieve client proof flag in /root/flag.txt

RULES OF ENGAGEMENT: Zero production disruption. Capture proof flag and document dual-hat remediation guidance.`,
            'notes.txt': `[OPERATOR SCRATCHPAD]
- Reminder: Sync local keys with admin vault.
- Temp developer staging account password: operator:Summer2024!
- Check sudoers permissions on remote server after deployment.`,
            '/home/operator/notes.txt': `[OPERATOR SCRATCHPAD]
- Reminder: Sync local keys with admin vault.
- Temp developer staging account password: operator:Summer2024!
- Check sudoers permissions on remote server after deployment.`,
            '.bash_history': `sudo -l\ncat /etc/sudoers\nssh operator@10.0.1.25\n`,
            '/home/operator/.bash_history': `sudo -l\ncat /etc/sudoers\nssh operator@10.0.1.25\n`,
          }
        },
        'host_omega': {
          id: 'host_omega',
          hostname: 'omega-srv01.target.local',
          ip: '10.0.1.25',
          os: 'Linux',
          subnet: '10.0.1.0/24',
          status: 'discovered',
          compromiseLevel: 'none',
          isPivoted: false,
          isCrownJewel: true,
          services: [
            { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9p1', state: 'open' },
            { port: 80, protocol: 'tcp', name: 'http', version: 'nginx/1.18.0', banner: 'Omega Logistics API', state: 'open' },
            { port: 445, protocol: 'tcp', name: 'microsoft-ds', version: 'Samba smbd 4.15.5', state: 'open' },
          ],
          files: {
            '.bash_history': 'sudo -l\nvi /etc/sudoers\ncat /root/flag.txt\n',
            '/home/operator/.bash_history': 'sudo -l\nvi /etc/sudoers\ncat /root/flag.txt\n',
            '/etc/issue': 'Ubuntu 22.04.3 LTS \\n \\l\nAuthorized Personnel Only.\n',
            '/etc/sudoers': 'operator ALL=(ALL:ALL) NOPASSWD: ALL\n',
            '/root/flag.txt': 'PHANTOM{first_light_perimeter_mastered_2026}\n[OPERATION 0 CROWN JEWEL VERIFIED // RED TEAM PROOF CAPTURED]\n',
            '/var/data/manifest.db': '[OMEGA CORP LOGISTICS ARCHIVE]\nFLAG{PHANTOM_CROWN_JEWEL_EXFIL_SUCCESS}\n',
          }
        }
      };

      initialObjectives = [
        {
          id: 'obj_recon_perimeter',
          description: 'Perform port scan on public perimeter target (10.0.1.25)',
          isCompleted: false,
          isCrownJewel: false,
          category: 'recon',
          xpReward: 50,
          creditReward: 100,
        },
        {
          id: 'obj_foothold',
          description: 'Discover backup credentials and authenticate via SSH',
          isCompleted: false,
          isCrownJewel: false,
          category: 'initial_access',
          xpReward: 100,
          creditReward: 150,
        },
        {
          id: 'obj_crown',
          description: 'Capture proof flag from /root/flag.txt',
          isCompleted: false,
          isCrownJewel: true,
          category: 'exfil',
          xpReward: contract.rewardXP,
          creditReward: contract.rewardCredits,
        },
      ];
      initialAdEdges = [
        {
          id: 'edge_tut_gw_app',
          source: 'host_gateway',
          target: 'host_app',
          type: 'Pivot',
          label: 'PIVOT TUNNEL',
          detail: 'Proxy routing into internal DMZ subnet',
        },
        {
          id: 'edge_tut_app_db',
          source: 'host_app',
          target: 'host_db',
          type: 'AdminTo',
          label: 'AdminTo',
          detail: 'Internal MySQL application database access',
        }
      ];
      defaultActiveHostId = 'host_workstation';
    } else if (contract.id.startsWith('mun-')) {
      // Municipal Harborview Infrastructure Operation generated via MunicipalNetworkBuilder (SDG 9 & 11)
      const skeleton = MunicipalNetworkBuilder.build({
        seed: contract.seed,
        title: contract.title,
        clientName: contract.clientName,
        targetSector: contract.targetCompany,
        difficulty: contract.difficulty,
        parTimeSeconds: contract.parTimeSeconds,
        crownJewelObjective: contract.crownJewel,
      });
      const gwHost = skeleton.hosts['host_public_dmz'] || skeleton.hosts[Object.keys(skeleton.hosts)[0]];

      initialHosts = {
        'host_workstation': {
          id: 'host_workstation',
          hostname: 'workstation.local',
          ip: '10.0.0.5',
          os: 'Linux',
          subnet: '10.0.0.0/24',
          status: 'compromised',
          compromiseLevel: 'user',
          isPivoted: false,
          services: [],
          files: {
            'scope.txt': `[MUNICIPAL RESILIENCE ENGAGEMENT // ${contract.title}]\nClient: ${contract.clientName}\nTarget Sector: ${contract.targetCompany} (${contract.industry})\nPublic Entrypoint IP: ${gwHost?.ip || '192.0.2.10'}\nScope Directive: ${contract.description}\nCrown Jewel Target: ${contract.crownJewel}\n`,
            '/home/operator/scope.txt': `[MUNICIPAL RESILIENCE ENGAGEMENT // ${contract.title}]\nClient: ${contract.clientName}\nTarget Sector: ${contract.targetCompany} (${contract.industry})\nPublic Entrypoint IP: ${gwHost?.ip || '192.0.2.10'}\nScope Directive: ${contract.description}\nCrown Jewel Target: ${contract.crownJewel}\n`,
            '.bash_history': `nmap ${gwHost?.ip || '192.0.2.10'}\ncat scope.txt\n`,
            '/home/operator/.bash_history': `nmap ${gwHost?.ip || '192.0.2.10'}\ncat scope.txt\n`,
          }
        },
        ...skeleton.hosts,
      };

      initialCredentials = skeleton.credentials;
      initialObjectives = skeleton.objectives;
      initialFacts = skeleton.initialFacts;
      initialAdEdges = skeleton.adEdges || [];
      defaultActiveHostId = 'host_workstation';
    } else {
      // Procedural Multi-Host Operation generated via SkeletonBuilder
      const skeleton = SkeletonBuilder.build(contract.seed, contract.difficulty);
      const gwHost = skeleton.hosts['host_gateway'];

      initialHosts = {
        'host_workstation': {
          id: 'host_workstation',
          hostname: 'workstation.local',
          ip: '10.0.0.5',
          os: 'Linux',
          subnet: '10.0.0.0/24',
          status: 'compromised',
          compromiseLevel: 'user',
          isPivoted: false,
          services: [],
          files: {
            'scope.txt': `[ENGAGEMENT BRIEFING // ${contract.title}]\nClient: ${contract.clientName}\nTarget: ${contract.targetCompany} (${contract.industry})\nTarget Perimeter IP: ${gwHost?.ip || '10.0.1.50'}\nScope Directive: ${contract.description}\nCrown Jewel Target: ${contract.crownJewel}\n`,
            '/home/operator/scope.txt': `[ENGAGEMENT BRIEFING // ${contract.title}]\nClient: ${contract.clientName}\nTarget: ${contract.targetCompany} (${contract.industry})\nTarget Perimeter IP: ${gwHost?.ip || '10.0.1.50'}\nScope Directive: ${contract.description}\nCrown Jewel Target: ${contract.crownJewel}\n`,
            '.bash_history': `nmap ${gwHost?.ip || '10.0.1.50'}\ncat scope.txt\n`,
            '/home/operator/.bash_history': `nmap ${gwHost?.ip || '10.0.1.50'}\ncat scope.txt\n`,
          }
        },
        ...skeleton.hosts,
      };

      initialCredentials = skeleton.credentials;
      initialObjectives = skeleton.objectives;
      initialFacts = skeleton.initialFacts;
      initialAdEdges = skeleton.adEdges || [];
      defaultActiveHostId = 'host_workstation';
    }

    const rng = new SeededRandom(contract.seed);
    const userProfile = useProfileStore.getState().currentProfile;
    const arsenal = userProfile?.arsenal || [];
    const extraSocFeed: any[] = [];

    // INTEL 1: darkweb_breach_intel
    // Pre-cracks 1 leaked employee credential at op start
    if (arsenal.includes('darkweb_breach_intel') && initialCredentials.length > 0) {
      const targetCred = initialCredentials.find(c => !c.isCracked) || initialCredentials[0];
      if (targetCred) {
        targetCred.isCracked = true;
        initialFacts.push({
          id: `fact_darkweb_${targetCred.id}`,
          key: `darkweb_leak_${targetCred.username}`,
          label: `Dark Web Leaked Credential (${targetCred.username})`,
          value: `${targetCred.username} : ${targetCred.password || 'Winter2024#'}`,
          discoveredAt: Date.now(),
          category: 'credential',
        });
        extraSocFeed.push({
          id: `soc_intel_${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          severity: 'info',
          source: 'Dark Web Intel Feed',
          message: `Commercial breach combo-list synchronized. Leaked credentials for ${targetCred.username} staged to Loot tab.`,
        });
      }
    }

    // INTEL 2: shodan_enterprise
    // Auto-maps perimeter ports with zero network heat
    if (arsenal.includes('shodan_enterprise')) {
      const perimeterHost = Object.values(initialHosts).find(h => h.id === 'host_omega' || h.id === 'host_gateway');
      if (perimeterHost) {
        perimeterHost.status = 'discovered';
        const ports = perimeterHost.services.map(s => `${s.port}/${s.name}`).join(', ');
        initialFacts.push({
          id: `fact_shodan_${perimeterHost.id}`,
          key: `shodan_recon_${perimeterHost.id}`,
          label: `Shodan Attack Surface (${perimeterHost.ip})`,
          value: `Passive open perimeter ports: ${ports}`,
          discoveredAt: Date.now(),
          category: 'service',
        });
        extraSocFeed.push({
          id: `soc_shodan_${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          severity: 'info',
          source: 'Shodan Enterprise',
          message: `Passive perimeter scan for ${perimeterHost.ip} loaded. Zero network heat generated.`,
        });
      }
    }

    // INTEL 3: osint_graph_enricher
    // Discovers AD domain trusts & high-value targets
    if (arsenal.includes('osint_graph_enricher')) {
      initialFacts.push({
        id: 'fact_osint_ad_graph',
        key: 'osint_ad_hierarchy',
        label: 'OSINT Domain & Identity Graph',
        value: `${contract.targetCompany} Active Directory tree mapped. Primary Domain Controller identified.`,
        discoveredAt: Date.now(),
        category: 'intel',
      });
      extraSocFeed.push({
        id: `soc_osint_${Date.now()}`,
        timestamp: new Date().toLocaleTimeString(),
        severity: 'info',
        source: 'Maltego OSINT Enricher',
        message: 'Active Directory domain relationships and corporate employee org graph resolved.',
      });
    }

    const operation: OperationState = {
      id: `op_${Date.now()}_${rng.guid().substring(0, 6)}`,
      profileId,
      seed: contract.seed,
      title: contract.title,
      clientName: contract.clientName,
      targetCompany: contract.targetCompany,
      industry: contract.industry,
      difficulty: contract.difficulty,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: contract.parTimeSeconds,
      hosts: initialHosts,
      facts: initialFacts,
      credentials: initialCredentials,
      objectives: initialObjectives,
      adEdges: initialAdEdges,
      npcs: generateNPCsForCompany(contract.targetCompany, contract.industry, contract.seed),
      detection: {
        network: 5,
        host: 0,
        identity: 0,
        web: 0,
        email: 0,
        overall: 5,
        tier: 'green',
        burnedAssets: [],
        socFeed: [
          ...extraSocFeed,
          {
            id: 'soc_init',
            timestamp: new Date().toLocaleTimeString(),
            severity: 'info',
            source: 'Perimeter Firewall',
            message: 'Baseline network traffic established. Normal threshold.',
          }
        ],
      },
      activeHostId: defaultActiveHostId,
      currentDirectory: '/home/operator',
    };

    await saveActiveOperationState(operation);
    set({ activeOperation: operation, isLoading: false });
    audioSynth.playCommandSubmit();
    audioSynth.startAmbientDrone();
  },

  resumeOperation: async (operationId: string) => {
    const saved = await loadActiveOperationState(operationId);
    if (saved) {
      set({ activeOperation: saved });
      audioSynth.startAmbientDrone();
      return true;
    }
    return false;
  },

  abortOperation: async () => {
    const curr = get().activeOperation;
    if (curr) {
      await removeActiveOperationState(curr.id);
      audioSynth.stopAmbientDrone();
      set({ activeOperation: null });
    }
  },

  completeOperation: async (): Promise<ReportRecord | undefined> => {
    const curr = get().activeOperation;
    if (!curr) return undefined;

    await removeActiveOperationState(curr.id);
    audioSynth.stopAmbientDrone();
    audioSynth.playObjectiveComplete();
    // Rotate bazaar market stock deterministically after completed mission (D5)
    useRigStore.getState().rotateMarket(`${curr.seed}_completed_${Date.now()}`);

    const scoreResult = ScoringEngine.calculate(curr);
    const reportRecord: ReportRecord = {
      id: `rep_${curr.id}`,
      profileId: curr.profileId,
      operationId: curr.id,
      title: curr.title,
      targetCompany: curr.targetCompany,
      score: scoreResult.totalScore,
      grade: scoreResult.grade,
      findingsCount: Math.max(1, curr.objectives.filter(o => o.isCompleted).length),
      markdownContent: `# ${curr.title}\nTarget: ${curr.targetCompany}\nScore: ${scoreResult.totalScore} (${scoreResult.grade})\nWalkthrough Assisted: ${Boolean(curr.walkthroughAssisted)}`,
      createdAt: new Date().toISOString(),
      walkthroughAssisted: Boolean(curr.walkthroughAssisted),
    };
    saveReport(reportRecord).catch(() => {});
    return reportRecord;
  },

  markWalkthroughAssisted: () => {
    const curr = get().activeOperation;
    if (!curr || curr.walkthroughAssisted) return;
    const updated: OperationState = { ...curr, walkthroughAssisted: true };
    set({ activeOperation: updated });
    saveActiveOperationState(updated).catch(() => {});
  },

  updateDetection: (delta: number, channel, reason, meta) => {
    const curr = get().activeOperation;
    if (!curr) return;

    const newDetection = { ...curr.detection };
    newDetection[channel] = Math.max(0, Math.min(100, newDetection[channel] + delta));

    // Calculate overall max
    const maxChannel = Math.max(
      newDetection.network,
      newDetection.host,
      newDetection.identity,
      newDetection.web,
      newDetection.email
    );
    newDetection.overall = maxChannel;

    if (newDetection.overall >= 90) newDetection.tier = 'burn';
    else if (newDetection.overall >= 60) newDetection.tier = 'red';
    else if (newDetection.overall >= 30) newDetection.tier = 'amber';
    else newDetection.tier = 'green';

    // Emit structured Blue Team SIEM telemetry for any meaningful reason (including low-noise recon/enum)
    const trimmedReason = (reason || '').trim();
    if (trimmedReason.length > 0) {
      const lower = trimmedReason.toLowerCase();
      let inferredRule = meta?.ruleName;
      let inferredMitre = meta?.mitreTechnique;

      if (!inferredRule || !inferredMitre) {
        if (lower.includes('nmap') || lower.includes('syn port sweep')) {
          inferredRule = inferredRule || 'SURICATA_ET_SCAN_SYN_SWEEP';
          inferredMitre = inferredMitre || 'T1046';
        } else if (lower.includes('ssh')) {
          inferredRule = inferredRule || 'PAM_SSHD_AUTH_EVENT';
          inferredMitre = inferredMitre || 'T1021.004';
        } else if (lower.includes('sudo')) {
          inferredRule = inferredRule || 'AUDITD_SUDO_ELEVATION';
          inferredMitre = inferredMitre || 'T1548.003';
        } else if (lower.includes('grep')) {
          inferredRule = inferredRule || 'EDR_CREDENTIAL_PATTERN_SEARCH';
          inferredMitre = inferredMitre || 'T1552.001';
        } else if (lower.includes('robots.txt') || lower.includes('config.php.bak') || lower.includes('web') || lower.includes('curl')) {
          inferredRule = inferredRule || 'WAF_HTTP_ENUMERATION';
          inferredMitre = inferredMitre || (lower.includes('config.php.bak') ? 'T1552.001' : 'T1083');
        } else if (lower.includes('hashcat') || lower.includes('dictionary') || lower.includes('hash')) {
          inferredRule = inferredRule || 'EDR_OFFLINE_HASH_TOOLING';
          inferredMitre = inferredMitre || 'T1110.002';
        } else if (lower.includes('kerberoast') || lower.includes('spn')) {
          inferredRule = inferredRule || 'WIN_EVENT_4769_KERBEROAST_RC4';
          inferredMitre = inferredMitre || 'T1558.003';
        } else if (lower.includes('dcsync') || lower.includes('replication')) {
          inferredRule = inferredRule || 'WIN_EVENT_4662_DRSUAPI_DCSYNC';
          inferredMitre = inferredMitre || 'T1003.006';
        } else if (lower.includes('exfil') || lower.includes('scp')) {
          inferredRule = inferredRule || 'NDR_EGRESS_ARCHIVE_TRANSFER';
          inferredMitre = inferredMitre || 'T1048';
        } else if (lower.includes('chisel') || lower.includes('socks') || lower.includes('tunnel')) {
          inferredRule = inferredRule || 'NDR_REVERSE_PROXY_TUNNEL';
          inferredMitre = inferredMitre || 'T1572';
        } else {
          const defaultRules: Record<string, string> = {
            network: 'NDR_PERIMETER_TELEMETRY',
            host: 'EDR_HOST_AUDITD',
            identity: 'IAM_DIRECTORY_AUDIT',
            web: 'WAF_APP_TELEMETRY',
            email: 'SEG_MAIL_GATEWAY',
          };
          inferredRule = inferredRule || defaultRules[channel] || 'SIEM_TELEMETRY';
        }
      }

      const activeHost = curr.hosts[curr.activeHostId];
      const targetHost = meta?.targetHost || (activeHost ? `${activeHost.hostname} (${activeHost.ip})` : 'workstation.local');
      const severity: SOCAlert['severity'] =
        meta?.severity ||
        (delta >= 25 ? 'critical' : delta > 15 ? 'high' : delta > 5 ? 'medium' : delta > 0 ? 'low' : 'info');

      const heatSuffix = delta !== 0 ? ` (${delta > 0 ? '+' : ''}${delta} heat)` : '';
      const mitrePrefix = inferredMitre ? `[${inferredMitre}] ` : '';

      const alert: SOCAlert = {
        id: `soc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        timestamp: new Date().toLocaleTimeString(),
        severity,
        source: `SIEM [${channel.toUpperCase()}] // ${inferredRule}`,
        ruleName: inferredRule,
        channel,
        targetHost,
        mitreTechnique: inferredMitre,
        triaged: false,
        message: `${mitrePrefix}${trimmedReason}${heatSuffix}`,
      };

      newDetection.socFeed = [alert, ...newDetection.socFeed.slice(0, 49)];
      if (delta > 5) {
        audioSynth.playAlert(delta > 20 ? 'critical' : 'warning');
      }
    }

    set({
      activeOperation: { ...curr, detection: newDetection }
    });

    eventBus.emit({
      type: 'DETECTION_CHANGED',
      delta,
      channel,
      reason,
    });
  },

  discoverFact: (fact: DiscoveredFact) => {
    const curr = get().activeOperation;
    if (!curr) return;
    if (curr.facts.some(f => f.key === fact.key)) return;

    const updatedFacts = [...curr.facts, fact];
    set({
      activeOperation: { ...curr, facts: updatedFacts }
    });
    saveActiveOperationState(get().activeOperation!).catch(() => {});
    audioSynth.playRadarPing();
    eventBus.emit({ type: 'FACT_DISCOVERED', fact });
  },

  reconHost: (hostId: string) => {
    const curr = get().activeOperation;
    if (!curr) return;
    const host = curr.hosts[hostId];
    if (!host || host.status === 'compromised' || host.status === 'admin_access') return;
    const updatedHosts = {
      ...curr.hosts,
      [hostId]: {
        ...host,
        status: 'reconned',
      } as HostNode
    };
    set({
      activeOperation: { ...curr, hosts: updatedHosts }
    });
    saveActiveOperationState(get().activeOperation!).catch(() => {});
    eventBus.emit({ type: 'HOST_DISCOVERED', hostId });
  },

  compromiseHost: (hostId: string, level: 'user' | 'root') => {
    const curr = get().activeOperation;
    if (!curr) return;

    const host = curr.hosts[hostId];
    if (!host) return;

    const updatedHosts = {
      ...curr.hosts,
      [hostId]: {
        ...host,
        status: level === 'root' ? 'admin_access' : 'compromised',
        compromiseLevel: level,
      } as HostNode
    };

    set({
      activeOperation: { ...curr, hosts: updatedHosts }
    });
    saveActiveOperationState(get().activeOperation!).catch(() => {});
    audioSynth.playCompromise();
    eventBus.emit({ type: 'HOST_COMPROMISED', hostId, level });
  },

  completeObjective: (objectiveId: string) => {
    const curr = get().activeOperation;
    if (!curr) return;

    let targetId = objectiveId;
    let found = curr.objectives.find(obj => obj.id === targetId);

    if (!found) {
      // Fuzzy / alias fallback matching
      const norm = objectiveId.toLowerCase().replace(/^obj_/, '');
      found = curr.objectives.find(obj => {
        if (obj.isCompleted) return false;
        const objNorm = obj.id.toLowerCase().replace(/^obj_/, '');
        return objNorm.includes(norm) || norm.includes(objNorm) ||
          (norm.includes('foothold') && obj.category === 'initial_access') ||
          (norm.includes('recon') && obj.category === 'recon') ||
          (norm.includes('pivot') && obj.category === 'pivot') ||
          (norm.includes('priv') && obj.category === 'privesc') ||
          ((norm.includes('crown') || norm.includes('exfil') || norm.includes('loot')) && (obj.isCrownJewel || obj.category === 'exfil' || obj.category === 'loot'));
      });
      if (found) {
        targetId = found.id;
      }
    }

    let hasChange = false;
    const updatedObjectives = curr.objectives.map(obj => {
      if ((obj.id === targetId || obj.id === objectiveId) && !obj.isCompleted) {
        hasChange = true;
        return { ...obj, isCompleted: true };
      }
      return obj;
    });

    if (hasChange) {
      set({
        activeOperation: { ...curr, objectives: updatedObjectives }
      });
      saveActiveOperationState(get().activeOperation!).catch(() => {});
      audioSynth.playObjectiveComplete();
      eventBus.emit({ type: 'OBJECTIVE_COMPLETED', objectiveId: targetId });
    }
  },

  setActiveHost: (hostId: string) => {
    const curr = get().activeOperation;
    if (!curr || !curr.hosts[hostId]) return;
    set({
      activeOperation: { ...curr, activeHostId: hostId }
    });
  },

  setCurrentDirectory: (dir: string) => {
    const curr = get().activeOperation;
    if (!curr) return;
    set({
      activeOperation: { ...curr, currentDirectory: dir }
    });
  },

  crackCredential: (credentialId: string, plainText: string) => {
    const curr = get().activeOperation;
    if (!curr) return;
    const updatedCreds = curr.credentials.map(c => {
      if (c.id === credentialId) {
        return { ...c, isCracked: true, password: plainText };
      }
      return c;
    });
    set({
      activeOperation: { ...curr, credentials: updatedCreds }
    });
    eventBus.emit({ type: 'CREDENTIAL_CRACKED', credentialId, password: plainText });
  },

  addCredential: (credential: Credential) => {
    const curr = get().activeOperation;
    if (!curr) return;
    const existingIndex = curr.credentials.findIndex(
      c => c.username.toLowerCase() === credential.username.toLowerCase() &&
           (c.domain === credential.domain || !c.domain || !credential.domain)
    );
    let updatedCreds: Credential[];
    if (existingIndex >= 0) {
      updatedCreds = curr.credentials.map((c, i) => i === existingIndex ? { ...c, ...credential } : c);
    } else {
      updatedCreds = [...curr.credentials, credential];
    }
    set({
      activeOperation: { ...curr, credentials: updatedCreds }
    });
    audioSynth.playRadarPing();
    eventBus.emit({ type: 'CREDENTIAL_FOUND', credential });
  },
}));

// Sync external objective completion events into gameStore state
eventBus.on('OBJECTIVE_COMPLETED', (event: any) => {
  if (!event || !event.objectiveId) return;
  const store = useGameStore.getState();
  const currentOp = store.activeOperation;
  if (!currentOp) return;

  const targetObj = currentOp.objectives.find(o => o.id === event.objectiveId);
  if (!targetObj || !targetObj.isCompleted) {
    store.completeObjective(event.objectiveId);
  }
});
