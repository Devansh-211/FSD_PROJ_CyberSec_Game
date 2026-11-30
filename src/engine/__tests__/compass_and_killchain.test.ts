import { describe, it, expect } from 'vitest';
import { deriveKillChainStage, deriveNextIdeas } from '../compassLogic';
import type { OperationState, OperationObjective, HostNode } from '../types';

function createMockOperation(overrides: Partial<OperationState> = {}): OperationState {
  const baseObjectives: OperationObjective[] = [
    {
      id: 'obj_1',
      description: 'Perform external reconnaissance and identify perimeter attack surface',
      isCompleted: false,
      isCrownJewel: false,
      category: 'recon',
      xpReward: 50,
      creditReward: 100,
    },
    {
      id: 'obj_2',
      description: 'Establish initial foothold on gateway server via verified credentials',
      isCompleted: false,
      isCrownJewel: false,
      category: 'initial_access',
      xpReward: 100,
      creditReward: 200,
    },
    {
      id: 'obj_3',
      description: 'Pivot into internal corporate segment and discover lateral movement paths',
      isCompleted: false,
      isCrownJewel: false,
      category: 'pivot',
      xpReward: 150,
      creditReward: 300,
    },
    {
      id: 'obj_4',
      description: 'Escalate privileges to root on target infrastructure',
      isCompleted: false,
      isCrownJewel: false,
      category: 'privesc',
      xpReward: 200,
      creditReward: 400,
    },
    {
      id: 'obj_5',
      description: 'Exfiltrate crown jewel client proof flag from /root/flag.txt',
      isCompleted: false,
      isCrownJewel: true,
      category: 'loot',
      xpReward: 300,
      creditReward: 600,
    },
  ];

  const workstation: HostNode = {
    id: 'host_workstation',
    hostname: 'workstation.local',
    ip: '10.0.1.5',
    os: 'Linux',
    subnet: '10.0.1.0/24',
    status: 'discovered',
    compromiseLevel: 'root',
    isPivoted: false,
    services: [],
    files: { 'readme.txt': 'Scope notes' },
  };

  const gateway: HostNode = {
    id: 'host_omega',
    hostname: 'omega-srv01.corp.internal',
    ip: '10.0.1.25',
    os: 'Linux',
    subnet: '10.0.1.0/24',
    status: 'discovered',
    compromiseLevel: 'none',
    isPivoted: false,
    services: [],
    files: {},
  };

  return {
    id: 'op_mock_test',
    profileId: 'prof_test',
    seed: 'mock_seed',
    title: 'Operation Mock Breach',
    clientName: 'Cyberdyne Systems',
    targetCompany: 'Cyberdyne Systems',
    industry: 'Technology',
    difficulty: 2,
    status: 'active',
    startedAt: new Date().toISOString(),
    elapsedSeconds: 120,
    parTimeSeconds: 900,
    hosts: {
      host_workstation: workstation,
      host_omega: gateway,
    },
    facts: [],
    credentials: [],
    objectives: baseObjectives,
    detection: {
      network: 10,
      host: 0,
      identity: 0,
      web: 0,
      email: 0,
      overall: 10,
      tier: 'green',
      burnedAssets: [],
      socFeed: [],
    },
    activeHostId: 'host_workstation',
    currentDirectory: '/home/operator',
    ...overrides,
  };
}

describe('Kill-Chain & Next Ideas Derivation Unit Tests', () => {
  it('State 1 (Fresh): Kill-chain is RECON (0), suggestions never suggest ssh or cat /root/flag.txt', () => {
    const op = createMockOperation();
    const { currentStageIndex, stages } = deriveKillChainStage(op);

    expect(currentStageIndex).toBe(0);
    expect(stages[0].status).toBe('current');
    expect(stages[0].id).toBe('recon');
    expect(stages[1].status).toBe('future');

    const ideas = deriveNextIdeas(op);
    expect(ideas.length).toBeGreaterThan(0);
    expect(ideas.some(i => i.cmd.includes('nmap'))).toBe(true);
    // Crucial bug prevention: NEVER suggest cat /root/flag.txt or ssh when credentials/access are unknown
    expect(ideas.some(i => i.cmd.includes('flag.txt'))).toBe(false);
    expect(ideas.some(i => i.cmd.startsWith('ssh'))).toBe(false);
  });

  it('State 2 (After Scan): Recon completed, phase is ACCESS (1), suggestions search notes or web, NOT cat /root/flag.txt', () => {
    const op = createMockOperation();
    // Recon is completed
    op.objectives[0].isCompleted = true;
    op.facts.push({
      id: 'fact_srv',
      key: 'service_ssh',
      category: 'service',
      label: 'Open Port 22 SSH on 10.0.1.25',
      value: '22/tcp open ssh',
      discoveredAt: Date.now(),
    });

    const { currentStageIndex, stages } = deriveKillChainStage(op);
    expect(currentStageIndex).toBe(1); // Access
    expect(stages[0].status).toBe('completed');
    expect(stages[1].status).toBe('current');

    const ideas = deriveNextIdeas(op);
    // Credential not yet discovered, so suggests searching notes / web
    expect(ideas.some(i => i.cmd.includes('grep') || i.cmd.includes('notes.txt') || i.cmd.includes('curl'))).toBe(true);
    expect(ideas.some(i => i.cmd.includes('flag.txt'))).toBe(false);
  });

  it('State 3 (After Credential Discovered): Phase is ACCESS (1), suggestions recommend ssh with known user', () => {
    const op = createMockOperation();
    op.objectives[0].isCompleted = true;
    op.facts.push({
      id: 'fact_cred',
      key: 'cred_operator',
      category: 'credential',
      label: 'Staging Credentials for operator',
      value: 'operator:Winter2024!',
      discoveredAt: Date.now(),
    });
    op.credentials.push({
      id: 'cred_1',
      username: 'operator',
      password: 'Winter2024!',
      isCracked: true,
      role: 'user',
    });

    const { currentStageIndex } = deriveKillChainStage(op);
    expect(currentStageIndex).toBe(1);

    const ideas = deriveNextIdeas(op);
    // Now valid to suggest ssh operator@10.0.1.25!
    expect(ideas.some(i => i.cmd.startsWith('ssh operator@'))).toBe(true);
    expect(ideas.some(i => i.cmd.includes('flag.txt'))).toBe(false);
  });

  it('State 4 (After Shell / Foothold): Phase is EXPLORE (2), suggestions recommend lateral movement / auditing, never flag.txt', () => {
    const op = createMockOperation();
    op.objectives[0].isCompleted = true;
    op.objectives[1].isCompleted = true; // foothold complete
    op.hosts.host_omega.status = 'compromised';
    op.hosts.host_omega.compromiseLevel = 'user';
    op.activeHostId = 'host_omega';

    const { currentStageIndex, stages } = deriveKillChainStage(op);
    expect(currentStageIndex).toBe(2); // Explore
    expect(stages[0].status).toBe('completed');
    expect(stages[1].status).toBe('completed');
    expect(stages[2].status).toBe('current');

    const ideas = deriveNextIdeas(op);
    expect(ideas.some(i => i.cmd.includes('ls') || i.cmd.includes('GetUserSPNs.py') || i.cmd.includes('ps aux'))).toBe(true);
    expect(ideas.some(i => i.cmd.includes('flag.txt'))).toBe(false);
  });

  it('State 5 (After Privesc): Phase is CLIMB (3), suggestions recommend sudo audit', () => {
    const op = createMockOperation();
    op.objectives[0].isCompleted = true;
    op.objectives[1].isCompleted = true;
    op.objectives[2].isCompleted = true;
    op.hosts.host_omega.status = 'compromised';
    op.hosts.host_omega.compromiseLevel = 'user';

    const { currentStageIndex, stages } = deriveKillChainStage(op);
    expect(currentStageIndex).toBe(3); // Climb
    expect(stages[3].status).toBe('current');

    const ideas = deriveNextIdeas(op);
    expect(ideas.some(i => i.cmd.includes('sudo -l') || i.cmd.includes('id'))).toBe(true);
    expect(ideas.some(i => i.cmd.includes('flag.txt'))).toBe(false);
  });

  it('State 6 (Crown Jewel): Phase is OBJECTIVE (4), suggestions finally suggest retrieving the flag', () => {
    const op = createMockOperation();
    op.objectives[0].isCompleted = true;
    op.objectives[1].isCompleted = true;
    op.objectives[2].isCompleted = true;
    op.objectives[3].isCompleted = true;
    op.hosts.host_omega.status = 'admin_access';
    op.hosts.host_omega.compromiseLevel = 'root';
    op.hosts.host_omega.files = { '/root/flag.txt': 'CTF{phantom_root_mastery}' };
    op.activeHostId = 'host_omega';

    const { currentStageIndex, stages } = deriveKillChainStage(op);
    expect(currentStageIndex).toBe(4); // Objective
    expect(stages[4].status).toBe('current');

    const ideas = deriveNextIdeas(op);
    expect(ideas.some(i => i.cmd.includes('cat /root/flag.txt'))).toBe(true);
  });
});
