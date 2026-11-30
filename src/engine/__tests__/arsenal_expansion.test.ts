// src/engine/__tests__/arsenal_expansion.test.ts
// Comprehensive unit tests for Black Market Arsenal Expansions & active gameplay modifiers

import { describe, it, expect } from 'vitest';
import { ARSENAL_CATALOG } from '../skillsCatalog';
import { SOCEngine } from '../socEngine';
import { CommandRouter } from '../commandRouter';
import { SocialEngineeringEngine, type SocialNPC, type PhishingCampaignRequest } from '../socialEngine';
import type { DetectionState, OperationState } from '../types';

describe('Arsenal Expansion Catalog & Active Modifiers', () => {
  it('verifies ARSENAL_CATALOG contains 12 balanced items across 4 categories', () => {
    expect(ARSENAL_CATALOG).toHaveLength(12);

    const categories = ARSENAL_CATALOG.map(a => a.type);
    const hardware = ARSENAL_CATALOG.filter(a => a.type === 'hardware');
    const network = ARSENAL_CATALOG.filter(a => a.type === 'network');
    const payload = ARSENAL_CATALOG.filter(a => a.type === 'payload');
    const intel = ARSENAL_CATALOG.filter(a => a.type === 'intel');

    expect(hardware).toHaveLength(3);
    expect(network).toHaveLength(3);
    expect(payload).toHaveLength(3);
    expect(intel).toHaveLength(3);

    // Verify key item IDs exist
    const itemIds = ARSENAL_CATALOG.map(a => a.id);
    expect(itemIds).toContain('gpu_rig_pro');
    expect(itemIds).toContain('rubber_ducky_usb');
    expect(itemIds).toContain('pwnagotchi_ai');
    expect(itemIds).toContain('shadow_vpn_relay');
    expect(itemIds).toContain('bulletproof_c2');
    expect(itemIds).toContain('tor_exit_mesh');
    expect(itemIds).toContain('cobalt_beacon_bof');
    expect(itemIds).toContain('zero_day_macro');
    expect(itemIds).toContain('edr_blindspot');
    expect(itemIds).toContain('darkweb_breach_intel');
    expect(itemIds).toContain('shodan_enterprise');
    expect(itemIds).toContain('osint_graph_enricher');
  });

  it('verifies SOC counterplay modifiers for shadow_vpn_relay, tor_exit_mesh, and edr_blindspot', () => {
    const baseDetection: DetectionState = {
      network: 60,
      host: 50,
      identity: 40,
      web: 10,
      email: 20,
      overall: 45,
      tier: 'amber',
      burnedAssets: [],
      socFeed: [],
    };

    // 1. Standard VPN Hop vs Shadow VPN Relay
    const normalVpn = SOCEngine.executeCounterplay(baseDetection, 'vpn_hop');
    expect(normalVpn.cost).toBe(50);

    const relayVpn = SOCEngine.executeCounterplay(baseDetection, 'vpn_hop', undefined, ['shadow_vpn_relay']);
    expect(relayVpn.cost).toBe(25);
    expect(relayVpn.description).toContain('Shadow VPN Relay: ¤25');

    // 2. Standard Proxy Chain vs Tor Exit Mesh
    const normalProxy = SOCEngine.executeCounterplay(baseDetection, 'proxy_chain');
    expect(normalProxy.cost).toBe(30);
    expect(normalProxy.next.network).toBe(50); // -10

    const torProxy = SOCEngine.executeCounterplay(baseDetection, 'proxy_chain', undefined, ['tor_exit_mesh']);
    expect(torProxy.cost).toBe(15);
    expect(torProxy.next.network).toBe(45); // -15
    expect(torProxy.description).toContain('Tor Mesh: ¤15');

    // 3. Log Purge with standard 30% risk vs EDR Blindspot
    // A roll of 0.10 triggers detection on normal purge
    const detectedPurge = SOCEngine.executeCounterplay(baseDetection, 'purge_logs', 0.10);
    expect(detectedPurge.detected).toBe(true);
    expect(detectedPurge.next.host).toBe(65);

    // With edr_blindspot, roll of 0.10 is completely silenced
    const silencedPurge = SOCEngine.executeCounterplay(baseDetection, 'purge_logs', 0.10, ['edr_blindspot']);
    expect(silencedPurge.detected).toBe(false);
    expect(silencedPurge.next.host).toBe(25); // -25
    expect(silencedPurge.description).toContain('0% Risk');
  });

  it('verifies CommandRouter active modifiers for gpu_rig_pro, pwnagotchi_ai, rubber_ducky_usb, and cobalt_beacon_bof', () => {
    const mockState: OperationState = {
      id: 'op_test_arsenal',
      profileId: 'prof_test',
      seed: 'SEED-TEST',
      title: 'ARSENAL VALIDATION ENGAGEMENT',
      clientName: 'CyberCorp',
      targetCompany: 'TargetCorp',
      industry: 'Enterprise Software',
      difficulty: 2,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 120,
      parTimeSeconds: 600,
      hosts: {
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
          files: {},
        },
        'host_target': {
          id: 'host_target',
          hostname: 'target-srv01.target.local',
          ip: '10.0.1.25',
          os: 'Linux',
          subnet: '10.0.1.0/24',
          status: 'discovered',
          compromiseLevel: 'none',
          isPivoted: false,
          isCrownJewel: true,
          services: [
            { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9p1', state: 'open' },
            { port: 80, protocol: 'tcp', name: 'http', version: 'nginx/1.18.0', state: 'open' }
          ],
          files: {},
        }
      },
      facts: [],
      credentials: [
        {
          id: 'cred_1',
          username: 'admin',
          password: 'SecretPassword99!',
          hash: '8846f7eaee8fb117ad06bdd830b7586c',
          isCracked: false,
          role: 'admin',
          domain: 'targetcorp.local',
        }
      ],
      objectives: [],
      adEdges: [],
      detection: {
        network: 0,
        host: 0,
        identity: 0,
        web: 0,
        email: 0,
        overall: 0,
        tier: 'green',
        burnedAssets: [],
        socFeed: [],
      },
      activeHostId: 'host_workstation',
      currentDirectory: '/home/operator',
    };

    // 1. Hashcat without vs with gpu_rig_pro
    const normalHashcat = CommandRouter.execute('hashcat -m 1000 hashes.txt rockyou.txt', mockState, 'operator', []);
    expect(normalHashcat.output).toContain('GPU 0: NVIDIA RTX 4090 / 24GB VRAM');

    const boostHashcat = CommandRouter.execute('hashcat -m 1000 hashes.txt rockyou.txt', mockState, 'operator', ['gpu_rig_pro']);
    expect(boostHashcat.output).toContain('8x NVIDIA RTX 4090 CLUSTER // PRO ARSENAL OVERDRIVE');
    expect(boostHashcat.output).toContain('8x RTX 4090 Cluster Overdrive');

    // 2. Nmap without vs with pwnagotchi_ai
    const normalNmap = CommandRouter.execute('nmap 10.0.1.25', mockState, 'operator', []);
    expect(normalNmap.events?.heatDelta).toBe(12);

    const boostNmap = CommandRouter.execute('nmap 10.0.1.25', mockState, 'operator', ['pwnagotchi_ai']);
    expect(boostNmap.events?.heatDelta).toBe(9);
    expect(boostNmap.output).toContain('PWNAGOTCHI AI');

    // 3. SSH without vs with rubber_ducky_usb
    const normalSsh = CommandRouter.execute('ssh operator@10.0.1.25', mockState, 'operator', []);
    expect(normalSsh.events?.heatDelta).toBe(6);

    const boostSsh = CommandRouter.execute('ssh operator@10.0.1.25', mockState, 'operator', ['rubber_ducky_usb']);
    expect(boostSsh.events?.heatDelta).toBe(4);
    expect(boostSsh.output).toContain('RUBBER DUCKY');

    // 4. Secretsdump without vs with cobalt_beacon_bof
    const normalDcsync = CommandRouter.execute('secretsdump.py 10.0.1.25', mockState, 'operator', []);
    expect(normalDcsync.events?.heatDelta).toBe(35);

    const boostDcsync = CommandRouter.execute('secretsdump.py 10.0.1.25', mockState, 'operator', ['cobalt_beacon_bof']);
    expect(boostDcsync.events?.heatDelta).toBe(24);
    expect(boostDcsync.output).toContain('COBALT BOF LOADER');
  });

  it('verifies SocialEngineeringEngine zero_day_macro boost', () => {
    const highTechNpc: SocialNPC = {
      id: 'npc_test',
      name: 'Sarah Connor',
      role: 'Chief Information Security Officer',
      department: 'Security Operations',
      email: 's.connor@cyberdyne.corp',
      technicalLiteracy: 10,
      stressLevel: 4,
      authorityBias: 3,
      stressors: ['SOC Audit'],
    };

    const campaign: PhishingCampaignRequest = {
      targetNpcId: highTechNpc.id,
      pretextId: 'pretext_audit',
      spoofedSender: 'sec-audit@cyberdyne.corp',
      weaponization: 'macro_document',
      personalizationTags: ['use_real_department'],
    };

    const normalResult = SocialEngineeringEngine.evaluateCampaign(highTechNpc, campaign, []);
    const boostedResult = SocialEngineeringEngine.evaluateCampaign(highTechNpc, campaign, ['zero_day_macro']);

    expect(boostedResult.score).toBeCloseTo(normalResult.score + 0.15, 2);
  });
});
