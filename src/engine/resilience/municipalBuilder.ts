// src/engine/resilience/municipalBuilder.ts
// Municipal Network Archetype Builder (D3)
// Constructs guaranteed-winnable, time-feasible municipal operations with abstracted OT boundaries.

import { SeededRandom } from '../prng';
import {
  HostNode,
  ServiceInfo,
  OperationObjective,
  DiscoveredFact,
  Credential,
  OperationDifficulty,
  ADEdge,
} from '../types';
import { GeneratedOperationSkeleton } from '../skeleton';
import { HARBORVIEW_MODEL } from './harborview';

export interface MunicipalScenarioConfig {
  seed: string;
  title: string;
  clientName?: string;
  targetSector?: string;
  difficulty?: OperationDifficulty;
  parTimeSeconds?: number;
  crownJewelObjective?: string;
}

export class MunicipalNetworkBuilder {
  /**
   * Builds a complete Municipal Network topology skeleton aligned to Harborview resilience specs.
   */
  public static build(config: MunicipalScenarioConfig): GeneratedOperationSkeleton {
    const rng = new SeededRandom(config.seed);
    const difficulty = config.difficulty || 2;
    const parTimeSeconds = config.parTimeSeconds || 600;

    const domain = 'harborview.gov';
    const clientName = config.clientName || 'Harborview Municipal Resilience Office';
    const sectorName = config.targetSector || 'Public Services & Lifeline Infrastructure';

    const hosts: Record<string, HostNode> = {};
    const credentials: Credential[] = [];
    const objectives: OperationObjective[] = [];
    const initialFacts: DiscoveredFact[] = [];
    const criticalPath: string[] = [];
    const adEdges: ADEdge[] = [];

    // Subnets in documentation / RFC 1918 range
    const dmzSubnet = '192.0.2';
    const cityHallSubnet = '10.10.1';
    const otSubnet = '10.10.50';
    const emergencySubnet = '10.10.99';
    const backupSubnet = '10.10.200';

    // 1. Public Portal DMZ (Front door, port 80/443, dual-NIC pivot to city hall)
    hosts['host_public_dmz'] = {
      id: 'host_public_dmz',
      hostname: 'portal-gateway.harborview.gov',
      ip: `${dmzSubnet}.10`,
      os: 'Linux',
      subnet: `${dmzSubnet}.0/24`,
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: false,
      interfaces: [
        { name: 'eth0', ip: `${dmzSubnet}.10`, prefix: 24 },
        { name: 'eth1', ip: `${cityHallSubnet}.1`, prefix: 24 },
      ],
      services: [
        { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9', state: 'open' },
        { port: 80, protocol: 'tcp', name: 'http', version: 'nginx/1.24.0', banner: 'Harborview Resident Portal', state: 'open' },
        { port: 443, protocol: 'tcp', name: 'https', version: 'nginx/1.24.0 (TLS 1.3)', state: 'open' },
      ],
      files: {
        '/var/www/portal/config.php': "<?php\n$db_host = '10.10.1.25';\n$db_user = 'svc_portal';\n$db_pass = 'Harborview#2026';\n?>",
        '/etc/hosts': `127.0.0.1 localhost\n${dmzSubnet}.10 portal-gateway.harborview.gov\n${cityHallSubnet}.25 cityhall-it.harborview.gov`,
      },
    };

    // 2. City Hall IT & Administration (LDAP/Directory & Management)
    hosts['host_cityhall_it'] = {
      id: 'host_cityhall_it',
      hostname: 'cityhall-it.harborview.gov',
      ip: `${cityHallSubnet}.25`,
      os: 'Linux',
      subnet: `${cityHallSubnet}.0/24`,
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: true,
      pivotSourceId: 'host_public_dmz',
      services: [
        { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9', state: 'open' },
        { port: 389, protocol: 'tcp', name: 'ldap', version: 'OpenLDAP 2.5', state: 'open' },
        { port: 3306, protocol: 'tcp', name: 'mysql', version: 'MySQL 8.0.35', state: 'open' },
      ],
      files: {
        '/etc/shadow': 'root:$6$rounds=5000$saltofalts$hashedpasswordhere:19000:0:99999:7:::\noperator:$6$hv2026$hashhash:19000:0:99999:7:::',
        '/home/admin/ot_access_keys.txt': "SCADA_VPN_ENDPOINT=10.10.50.1\nVPN_USER=vendor_maintenance\nVPN_TOKEN=MuniShield#Secure99",
      },
    };

    // 3. Abstracted OT Boundary (Pump station, substation RTU, signal controllers)
    hosts['host_ot_boundary'] = {
      id: 'host_ot_boundary',
      hostname: 'ot-scada-gateway.harborview.gov',
      ip: `${otSubnet}.1`,
      os: 'Linux',
      subnet: `${otSubnet}.0/24`,
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: true,
      pivotSourceId: 'host_cityhall_it',
      isCrownJewel: true,
      services: [
        { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.4', state: 'open' },
        { port: 502, protocol: 'tcp', name: 'modbus-sim', version: 'Abstracted Modbus/TCP State Server', state: 'open' },
        { port: 8080, protocol: 'tcp', name: 'http-mgmt', version: 'RTU Telemetry Dashboard v3', state: 'open' },
      ],
      files: {
        '/etc/motd': '=== HARBORVIEW CRITICAL INFRASTRUCTURE GATEWAY ===\nUNAUTHORIZED ACCESS STRICTLY MONITORED',
        '/opt/scada/flags.txt': 'FLAG{MUNICIPAL_RESILIENCE_RESTORED_2026}',
        '/opt/scada/safety_state.json': '{"gridStatus": "OPERATIONAL", "safetyInterlock": "ACTIVE", "manualOverride": "ENABLED"}',
      },
    };

    // 4. Emergency Services Segment (CAD / 911 Dispatch)
    hosts['host_emergency_cad'] = {
      id: 'host_emergency_cad',
      hostname: 'cad-dispatch.harborview.gov',
      ip: `${emergencySubnet}.15`,
      os: 'Linux',
      subnet: `${emergencySubnet}.0/24`,
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: true,
      pivotSourceId: 'host_cityhall_it',
      services: [
        { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9', state: 'open' },
        { port: 443, protocol: 'tcp', name: 'https', version: '911 Emergency Dispatch CAD Web v4', state: 'open' },
      ],
      files: {
        '/var/cad/status.log': 'SYSTEM NORMAL: All units in service. Priority dispatch active.',
      },
    };

    // 5. Backup Network (Air-gapped immutable recovery repository)
    hosts['host_backup_vault'] = {
      id: 'host_backup_vault',
      hostname: 'backup-vault.harborview.gov',
      ip: `${backupSubnet}.5`,
      os: 'Linux',
      subnet: `${backupSubnet}.0/24`,
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: true,
      pivotSourceId: 'host_cityhall_it',
      services: [
        { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9', state: 'open' },
        { port: 8443, protocol: 'tcp', name: 'https-backup', version: 'Veeam/Bacula Resilience Vault', state: 'open' },
      ],
      files: {
        '/var/backups/manifest.json': '{"lastRPO": "15m", "snapshotIntegrity": "VERIFIED"}',
      },
    };

    // Credentials discovered or leveraged across municipal pivot paths
    credentials.push({
      id: 'cred_cityhall_operator',
      username: 'sysadmin',
      password: 'HarborCity2026!',
      isCracked: true,
      role: 'admin',
      hostId: 'host_cityhall_it',
    });
    credentials.push({
      id: 'cred_ot_scada_admin',
      username: 'scada_eng',
      hash: '$6$harborview$9f8e7d6c5b4a3...',
      hashType: 'sha256',
      isCracked: false,
      role: 'admin',
      hostId: 'host_ot_boundary',
    });

    // Objectives
    objectives.push({
      id: 'obj_recon_dmz',
      description: 'Scan public portal gateway and identify listening services',
      isCompleted: false,
      isCrownJewel: false,
      category: 'recon',
      xpReward: 300,
      creditReward: 200,
    });

    objectives.push({
      id: 'obj_pivot_cityhall',
      description: 'Analyze network interfaces on portal gateway and pivot to internal City Hall IT',
      isCompleted: false,
      isCrownJewel: false,
      category: 'pivot',
      xpReward: 400,
      creditReward: 300,
    });

    objectives.push({
      id: 'obj_crown_scada',
      description: config.crownJewelObjective || 'Audit abstracted SCADA control state on OT gateway without disrupting municipal telemetry',
      isCompleted: false,
      isCrownJewel: true,
      category: 'loot',
      xpReward: 800,
      creditReward: 500,
    });

    // Critical Path Techniques (valid in TECHNIQUE_CATALOG)
    criticalPath.push('nmap_syn_scan');
    criticalPath.push('curl_endpoint_fuzz');
    criticalPath.push('ssh_credential_login');
    criticalPath.push('privesc_sudo_nopasswd');

    // Active Directory / Municipal ACL Edges
    adEdges.push({
      id: 'edge_pivot_dmz_cityhall',
      source: 'host_public_dmz',
      target: 'host_cityhall_it',
      type: 'Pivot',
      label: 'PIVOT TUNNEL',
    });

    adEdges.push({
      id: 'edge_pivot_cityhall_ot',
      source: 'host_cityhall_it',
      target: 'host_ot_boundary',
      type: 'Pivot',
      label: 'SCADA MAINTENANCE',
    });

    adEdges.push({
      id: 'edge_pivot_cityhall_cad',
      source: 'host_cityhall_it',
      target: 'host_emergency_cad',
      type: 'Pivot',
      label: 'EMERGENCY CAD LINK',
    });

    return {
      seed: config.seed,
      title: config.title,
      clientName,
      targetCompany: 'City of Harborview // GridShield Initiative',
      industry: sectorName,
      difficulty,
      parTimeSeconds,
      hosts,
      npcs: [],
      credentials,
      objectives,
      initialFacts,
      criticalPath,
      adEdges,
    };
  }
}
