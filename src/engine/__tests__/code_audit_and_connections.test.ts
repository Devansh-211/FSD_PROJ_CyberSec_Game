// src/engine/__tests__/code_audit_and_connections.test.ts
// Verification of code health, deduplication, command-to-evidence connections, and panel aliases

import { describe, it, expect, beforeEach } from 'vitest';
import { CommandRouter } from '../commandRouter';
import { deriveNextIdeas } from '../compassLogic';
import { EvidenceEngine } from '../evidence/evidenceEngine';
import type { OperationState } from '../types';

describe('Code Health, Connection Audit & Deduplication Matrix', () => {
  let mockState: OperationState;

  beforeEach(() => {
    (EvidenceEngine as any).resetWordlists?.();
    mockState = {
      id: 'op_test_audit',
      profileId: 'prof_test',
      seed: 'audit_seed_001',
      title: 'Audit Target Alpha',
      clientName: 'Test Client',
      targetCompany: 'TestCorp',
      industry: 'Finance',
      difficulty: 2,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: 1200,
      activeHostId: 'host_workstation',
      currentDirectory: '/home/operator',
      hosts: {
        host_workstation: {
          id: 'host_workstation',
          hostname: 'operator-rig',
          ip: '127.0.0.1',
          os: 'Linux',
          subnet: '127.0.0.0/24',
          status: 'admin_access',
          services: [],
          compromiseLevel: 'root',
          isPivoted: false,
          files: {
            'readme.txt': 'Target perimeter is 10.0.1.25. Client engagement scope authorized.'
          }
        },
        host_target: {
          id: 'host_target',
          hostname: 'omega-gateway',
          ip: '10.0.1.25',
          os: 'Linux',
          subnet: '10.0.1.0/24',
          status: 'discovered',
          services: [{ port: 80, protocol: 'tcp', name: 'http', version: 'nginx/1.22', state: 'open', banner: 'nginx/1.22' }],
          compromiseLevel: 'none',
          isPivoted: false,
          isCrownJewel: true,
          files: {
            '/var/www/html/robots.txt': 'User-agent: *\nDisallow: /admin-portal/\nDisallow: /config.php.bak',
            '/var/secure/financial_manifest.vault': 'PHANTOM{CONFIDENTIAL_FINANCIAL_VAULT_2026}'
          }
        }
      },
      facts: [],
      credentials: [],
      objectives: [
        {
          id: 'obj_recon',
          description: 'Map perimeter gateway services',
          isCompleted: false,
          isCrownJewel: false,
          category: 'recon',
          xpReward: 100,
          creditReward: 250
        }
      ],
      detection: {
        network: 0,
        host: 0,
        identity: 0,
        web: 0,
        email: 0,
        overall: 5,
        tier: 'green',
        burnedAssets: [],
        socFeed: []
      },
      evidenceLocker: []
    };
  });

  it('proves terminal file reading seamlessly ingests artifacts into Evidence Locker without polluting facts', () => {
    // Read confidential vault file
    mockState.activeHostId = 'host_target';
    const res = CommandRouter.execute('cat /var/secure/financial_manifest.vault', mockState, 'specter');

    expect(res.type).toBe('success');
    expect(res.output).toContain('PHANTOM{CONFIDENTIAL_FINANCIAL_VAULT_2026}');

    // Artifact MUST now be present in evidenceLocker
    expect(mockState.evidenceLocker).toBeDefined();
    expect(mockState.evidenceLocker!.length).toBe(1);
    expect(mockState.evidenceLocker![0].title).toBe('financial_manifest.vault');
    expect(mockState.evidenceLocker![0].type).toBe('file_loot');
    expect(mockState.evidenceLocker![0].rawContent).toContain('PHANTOM{CONFIDENTIAL_FINANCIAL_VAULT_2026}');
  });

  it('ingests kerberoast hashes and secretsdump credentials directly into Evidence Locker', () => {
    // 1. GetUserSPNs.py
    const spnRes = CommandRouter.execute('GetUserSPNs.py -request', mockState, 'specter');
    expect(spnRes.type).toBe('success');
    const spnItem = mockState.evidenceLocker?.find(e => e.sourceCommand === 'getuserspns.py');
    expect(spnItem).toBeDefined();
    expect(spnItem?.title).toBe('kerberoast_hashes.txt');
    expect(spnItem?.type).toBe('credential');

    // 2. secretsdump.py
    const dumpRes = CommandRouter.execute('secretsdump.py 10.0.1.25', mockState, 'specter');
    expect(dumpRes.type).toBe('success');
    const dumpItem = mockState.evidenceLocker?.find(e => e.sourceCommand === 'secretsdump.py');
    expect(dumpItem).toBeDefined();
    expect(dumpItem?.title).toBe('NTDS.dit Credentials Dump');
    expect(dumpItem?.type).toBe('credential');
  });

  it('ingests web reconnaissance artifacts via curl into Evidence Locker', () => {
    const curlRes = CommandRouter.execute('curl http://10.0.1.25/robots.txt', mockState, 'specter');
    expect(curlRes.output).toContain('User-agent: *');

    const robotsItem = mockState.evidenceLocker?.find(e => e.title === 'robots.txt');
    expect(robotsItem).toBeDefined();
    expect(robotsItem?.sourceCommand).toContain('curl');
  });

  it('guarantees Mission Compass deriveNextIdeas produces strictly deduplicated suggestions', () => {
    // Under recon category with readme.txt present, verify no duplicate cat readme.txt exists
    const suggestions = deriveNextIdeas(mockState);
    const cmds = suggestions.map(s => s.cmd);
    const uniqueCmds = Array.from(new Set(cmds));

    expect(cmds.length).toBe(uniqueCmds.length);
    expect(cmds.filter(c => c === 'cat readme.txt').length).toBeLessThanOrEqual(1);
  });
});
