// src/engine/skeleton.ts
// Procedural Operation Skeleton Builder

import { SeededRandom } from './prng';
import { ContentHydrator, GeneratedCompany, GeneratedNPC } from './hydrator';
import { HostNode, ServiceInfo, OperationObjective, DiscoveredFact, Credential, OperationDifficulty, ADEdge } from './types';

export interface GeneratedOperationSkeleton {
  seed: string;
  title: string;
  clientName: string;
  targetCompany: string;
  industry: string;
  difficulty: OperationDifficulty;
  parTimeSeconds: number;
  hosts: Record<string, HostNode>;
  npcs: GeneratedNPC[];
  credentials: Credential[];
  objectives: OperationObjective[];
  initialFacts: DiscoveredFact[];
  criticalPath: string[]; // sequence of technique IDs
  adEdges?: ADEdge[];
}

export class SkeletonBuilder {
  /**
   * Builds a complete, guaranteed-winnable red team operation skeleton from a seed
   */
  public static build(seed: string, targetDifficulty: OperationDifficulty = 2): GeneratedOperationSkeleton {
    const rng = new SeededRandom(seed);
    const hydrator = new ContentHydrator(rng);

    const company = hydrator.generateCompany();
    const npcs = hydrator.generateNPCs(company.domain, 5);

    const clientPrefixes = ['Syndicate', 'Vanguard', 'Specter', 'CyberGuard', 'BlackWatch', 'IronClad'];
    const clientName = `${rng.choice(clientPrefixes)} Advisory Group`;

    const opCode = rng.int(100, 999);
    const codenames = ['SHADOWFALL', 'IRONCLAD', 'ZERO_TRACE', 'PHANTOM_FIRE', 'CIPHER_NEXUS', 'SPECTER_RUN'];
    const title = `OPERATION ${rng.choice(codenames)} // ${opCode}`;

    const hosts: Record<string, HostNode> = {};
    const credentials: Credential[] = [];
    const objectives: OperationObjective[] = [];
    const initialFacts: DiscoveredFact[] = [];
    const criticalPath: string[] = [];

    const usedIps = new Set<string>();
    const getUniqueIp = (subnetPrefix: string): string => {
      let ip = rng.ip(`${subnetPrefix}.x`);
      while (usedIps.has(ip)) {
        ip = rng.ip(`${subnetPrefix}.x`);
      }
      usedIps.add(ip);
      return ip;
    };

    // Subnets
    const dmzSubnet = `${company.subnetBase}.1`;
    const corpSubnet = `${company.subnetBase}.2`;
    const secSubnet = `${company.subnetBase}.3`;
    const cloudSubnet = `${company.subnetBase}.4`;

    // 1. Gateway Host (Perimeter DMZ)
    const gwIp = getUniqueIp(dmzSubnet);
    const gwHostname = `gateway.${company.domain}`;
    const gwServices: ServiceInfo[] = [
      { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9p1', state: 'open' },
      { port: 80, protocol: 'tcp', name: 'http', version: 'nginx/1.22.1', banner: `${company.name} Corporate Portal`, state: 'open' },
      { port: 443, protocol: 'tcp', name: 'https', version: 'nginx/1.22.1 (TLS 1.3)', state: 'open' },
    ];

    const gwFiles = hydrator.generateVirtualFilesystem('Linux', gwHostname, company.domain);
    hosts['host_gateway'] = {
      id: 'host_gateway',
      hostname: gwHostname,
      ip: gwIp,
      os: 'Linux',
      subnet: `${dmzSubnet}.0/24`,
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: false,
      services: gwServices,
      files: gwFiles,
    };

    // 2. Application Server (Internal Corp Subnet)
    const appIp = getUniqueIp(corpSubnet);
    const appHostname = `app-srv.${company.domain}`;
    const appServices: ServiceInfo[] = [
      { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9p1', state: 'open' },
      { port: 8080, protocol: 'tcp', name: 'http-proxy', version: 'Node.js Express API', state: 'open' },
    ];

    const appFiles = hydrator.generateVirtualFilesystem('Linux', appHostname, company.domain);
    hosts['host_app'] = {
      id: 'host_app',
      hostname: appHostname,
      ip: appIp,
      os: 'Linux',
      subnet: `${corpSubnet}.0/24`,
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: false,
      pivotSourceId: 'host_gateway',
      services: appServices,
      files: appFiles,
    };

    // 3. Intermediate Host (Difficulty >= 3): Internal Operator Workstation
    if (targetDifficulty >= 3) {
      const wsIp = getUniqueIp(corpSubnet);
      const wsHostname = `ws-dev01.${company.domain}`;
      const wsFiles = hydrator.generateVirtualFilesystem('Linux', wsHostname, company.domain);
      hosts['host_ws01'] = {
        id: 'host_ws01',
        hostname: wsHostname,
        ip: wsIp,
        os: 'Linux',
        subnet: `${corpSubnet}.0/24`,
        status: 'discovered',
        compromiseLevel: 'none',
        isPivoted: false,
        pivotSourceId: 'host_app',
        services: [
          { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9p1', state: 'open' },
          { port: 5900, protocol: 'tcp', name: 'vnc', version: 'TigerVNC 1.12.0', state: 'open' }
        ],
        files: wsFiles,
      };
    }

    // 4. Intermediate Host (Difficulty >= 4): Mail/Collaboration Server
    if (targetDifficulty >= 4) {
      const mailIp = getUniqueIp(corpSubnet);
      const mailHostname = `mail.${company.domain}`;
      const mailFiles = hydrator.generateVirtualFilesystem('Linux', mailHostname, company.domain);
      hosts['host_mail'] = {
        id: 'host_mail',
        hostname: mailHostname,
        ip: mailIp,
        os: 'Linux',
        subnet: `${corpSubnet}.0/24`,
        status: 'discovered',
        compromiseLevel: 'none',
        isPivoted: false,
        pivotSourceId: 'host_ws01',
        services: [
          { port: 25, protocol: 'tcp', name: 'smtp', version: 'Postfix smtpd', state: 'open' },
          { port: 143, protocol: 'tcp', name: 'imap', version: 'Dovecot imapd', state: 'open' },
          { port: 443, protocol: 'tcp', name: 'https', version: 'Webmail Interface', state: 'open' }
        ],
        files: mailFiles,
      };
    }

    // 5. Intermediate Host (Difficulty >= 5): Backup NAS & Storage Vault
    if (targetDifficulty >= 5) {
      const backupIp = getUniqueIp(cloudSubnet);
      const backupHostname = `nas-backup.${company.domain}`;
      const backupFiles = hydrator.generateVirtualFilesystem('Linux', backupHostname, company.domain);
      hosts['host_backup'] = {
        id: 'host_backup',
        hostname: backupHostname,
        ip: backupIp,
        os: 'Linux',
        subnet: `${cloudSubnet}.0/24`,
        status: 'discovered',
        compromiseLevel: 'none',
        isPivoted: false,
        pivotSourceId: 'host_mail',
        services: [
          { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9p1', state: 'open' },
          { port: 445, protocol: 'tcp', name: 'microsoft-ds', version: 'Samba Storage Server', state: 'open' },
          { port: 2049, protocol: 'tcp', name: 'nfs', version: 'NFSv4 Export', state: 'open' }
        ],
        files: backupFiles,
      };
    }

    // 6. Core Database / Domain Controller (Crown Jewel Host)
    const isWindows = targetDifficulty >= 3;
    const coreIp = getUniqueIp(secSubnet);
    const coreHostname = isWindows ? `dc01.${company.domain}` : `db-secure.${company.domain}`;
    const coreServices: ServiceInfo[] = isWindows ? [
      { port: 88, protocol: 'tcp', name: 'kerberos', version: 'Microsoft Windows Kerberos', state: 'open' },
      { port: 135, protocol: 'tcp', name: 'msrpc', version: 'Microsoft Windows RPC', state: 'open' },
      { port: 389, protocol: 'tcp', name: 'ldap', version: 'Active Directory LDAP', state: 'open' },
      { port: 445, protocol: 'tcp', name: 'microsoft-ds', version: 'Windows Server 2022 SMB', state: 'open' },
      { port: 3389, protocol: 'tcp', name: 'ms-wbt-server', version: 'RDP', state: 'open' },
    ] : [
      { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9p1', state: 'open' },
      { port: 3306, protocol: 'tcp', name: 'mysql', version: 'MySQL Enterprise 8.0', state: 'open' },
      { port: 5432, protocol: 'tcp', name: 'postgresql', version: 'PostgreSQL 15.2', state: 'open' },
    ];

    const crownPath = isWindows ? 'C:\\Confidential\\financial_manifest.vault' : '/var/secure/financial_manifest.vault';
    const crownFlag = `FLAG{PHANTOM_${seed.replace(/-/g, '_')}_VAULT_CAPTURED}`;
    const coreFiles = hydrator.generateVirtualFilesystem(
      isWindows ? 'Windows Server' : 'Linux',
      coreHostname,
      company.domain,
      crownPath,
      `[CONFIDENTIAL AUDIT RECORDS // ENCRYPTED ROOT]\n${crownFlag}\n[CLASSIFIED TO: ${company.name}]`
    );

    const pivotParent = targetDifficulty >= 5 ? 'host_backup' : targetDifficulty >= 4 ? 'host_mail' : targetDifficulty >= 3 ? 'host_ws01' : 'host_app';

    hosts['host_crown'] = {
      id: 'host_crown',
      hostname: coreHostname,
      ip: coreIp,
      os: isWindows ? 'Windows Server' : 'Linux',
      subnet: `${secSubnet}.0/24`,
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: false,
      pivotSourceId: pivotParent,
      isCrownJewel: true,
      services: coreServices,
      files: coreFiles,
    };

    // Generated Credentials
    const weakPass = rng.password('weak');
    const adminPass = rng.password('medium');
    const adminUser = npcs[0].username;

    credentials.push({
      id: 'cred_user',
      username: 'operator',
      password: weakPass,
      isCracked: true,
      domain: company.domain,
      role: 'user',
    });

    credentials.push({
      id: 'cred_admin',
      username: adminUser,
      hash: rng.hash('ntlm'),
      hashType: 'ntlm',
      password: adminPass,
      isCracked: false,
      domain: company.domain,
      role: 'admin',
    });

    // Objectives
    objectives.push({
      id: 'obj_recon_perimeter',
      description: `Map public listening services on gateway (${gwIp})`,
      isCompleted: false,
      isCrownJewel: false,
      category: 'recon',
      xpReward: 100,
      creditReward: 150,
    });

    objectives.push({
      id: 'obj_foothold_dmz',
      description: `Establish user foothold on perimeter gateway via credentials or web flaw`,
      isCompleted: false,
      isCrownJewel: false,
      category: 'initial_access',
      xpReward: 200,
      creditReward: 300,
    });

    objectives.push({
      id: 'obj_pivot_internal',
      description: `Pivot into the ${company.name} internal network segment`,
      isCompleted: false,
      isCrownJewel: false,
      category: 'pivot',
      xpReward: 250,
      creditReward: 400,
    });

    objectives.push({
      id: 'obj_crown_jewel',
      description: `Exfiltrate the crown jewel financial vault from ${coreHostname}`,
      isCompleted: false,
      isCrownJewel: true,
      category: 'exfil',
      xpReward: 500,
      creditReward: 800,
    });

    criticalPath.push('nmap_syn_scan', 'curl_endpoint_fuzz', 'ssh_credential_login', 'privesc_sudo_nopasswd');

    // BloodHound & Active Directory Relationships (Section 7.1)
    const adEdges: ADEdge[] = [];

    // 1. Pivot Tunnel Edges
    Object.values(hosts).forEach(h => {
      if (h.pivotSourceId && hosts[h.pivotSourceId]) {
        adEdges.push({
          id: `edge_pivot_${h.pivotSourceId}_${h.id}`,
          source: h.pivotSourceId,
          target: h.id,
          type: 'Pivot',
          label: 'PIVOT TUNNEL',
          detail: `Active proxy routing between ${hosts[h.pivotSourceId].hostname} and ${h.hostname}`,
        });
      }
    });

    // 2. Active Directory / Identity & Access Control Edges
    if (isWindows) {
      adEdges.push({
        id: 'ad_member_app_dc',
        source: 'host_app',
        target: 'host_crown',
        type: 'MemberOf',
        label: 'MemberOf',
        detail: 'Domain Computers security group membership',
      });

      if (hosts['host_ws01']) {
        adEdges.push({
          id: 'ad_admin_ws_app',
          source: 'host_ws01',
          target: 'host_app',
          type: 'AdminTo',
          label: 'AdminTo',
          detail: 'Dev workstation local administrator rights on app server',
        });
        adEdges.push({
          id: 'ad_rdp_ws_dc',
          source: 'host_ws01',
          target: 'host_crown',
          type: 'CanRDP',
          label: 'CanRDP',
          detail: 'Remote Desktop Users privilege to DC01',
        });
        adEdges.push({
          id: 'ad_session_dc_ws',
          source: 'host_crown',
          target: 'host_ws01',
          type: 'HasSession',
          label: 'HasSession',
          detail: 'Active Domain Admin session token cached on workstation',
        });
      }

      if (hosts['host_mail']) {
        adEdges.push({
          id: 'ad_dcsync_mail_dc',
          source: 'host_mail',
          target: 'host_crown',
          type: 'DCSync',
          label: 'DCSync ⚡',
          detail: 'Exchange Windows Permissions group has DS-Replication-Get-Changes-All',
        });
      }

      if (hosts['host_backup']) {
        adEdges.push({
          id: 'ad_writedacl_backup_dc',
          source: 'host_backup',
          target: 'host_crown',
          type: 'WriteDACL',
          label: 'WriteDACL',
          detail: 'Backup Operator principal has WriteDACL on Domain Controller GPO',
        });
      }
    } else {
      adEdges.push({
        id: 'ad_adminto_app_crown',
        source: 'host_app',
        target: 'host_crown',
        type: 'AdminTo',
        label: 'AdminTo',
        detail: 'Database cluster root sudo privilege replication',
      });
      adEdges.push({
        id: 'ad_has_session_gw_app',
        source: 'host_gateway',
        target: 'host_app',
        type: 'HasSession',
        label: 'HasSession',
        detail: 'Active SSH backend connection pool',
      });
    }

    return {
      seed,
      title,
      clientName,
      targetCompany: company.name,
      industry: company.industry,
      difficulty: targetDifficulty,
      parTimeSeconds: 600 + targetDifficulty * 200,
      hosts,
      npcs,
      credentials,
      objectives,
      initialFacts,
      criticalPath,
      adEdges,
    };
  }
}
