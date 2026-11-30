// src/engine/__tests__/stage6_workspace_polish.test.ts
// Verification of Stage 6: Mission Compass Kill-Chain Breadcrumbs, Next Ideas & RAM Session Gating

import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { deriveKillChainStage, deriveNextIdeas } from '../compassLogic';
import type { OperationState, OperationObjective, HostNode } from '../types';
import { CommandRouter } from '../commandRouter';
import { useRigStore } from '../../store/rigStore';
import { useProfileStore } from '../../store/profileStore';
import { getActiveCapabilities } from '../modifiers/capabilities';
import { DEFAULT_T1_RIG } from '../modifiers/modifierAdapters';

function createMockOperation(overrides: Partial<OperationState> = {}): OperationState {
  const baseObjectives: OperationObjective[] = [
    {
      id: 'obj_recon',
      description: 'Perform reconnaissance on perimeter gateway (10.0.1.25)',
      isCompleted: false,
      isCrownJewel: false,
      category: 'recon',
      xpReward: 50,
      creditReward: 100,
    },
    {
      id: 'obj_foothold',
      description: 'Establish initial foothold on gateway via verified credentials',
      isCompleted: false,
      isCrownJewel: false,
      category: 'initial_access',
      xpReward: 100,
      creditReward: 200,
    },
    {
      id: 'obj_pivot',
      description: 'Pivot into internal corporate segment and discover lateral movement paths',
      isCompleted: false,
      isCrownJewel: false,
      category: 'pivot',
      xpReward: 150,
      creditReward: 300,
    },
    {
      id: 'obj_privesc',
      description: 'Escalate privileges to root on target infrastructure',
      isCompleted: false,
      isCrownJewel: false,
      category: 'privesc',
      xpReward: 200,
      creditReward: 400,
    },
    {
      id: 'obj_crown_jewel',
      description: 'Exfiltrate crown jewel financial database manifest',
      isCompleted: false,
      isCrownJewel: true,
      category: 'exfil',
      xpReward: 500,
      creditReward: 800,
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
    files: { 'readme.txt': 'Scope: Target is 10.0.1.25 (Omega Corp)' },
  };

  const gateway: HostNode = {
    id: 'host_gateway',
    hostname: 'gateway.corp.internal',
    ip: '10.0.1.25',
    os: 'Linux',
    subnet: '10.0.1.0/24',
    status: 'discovered',
    compromiseLevel: 'none',
    isPivoted: false,
    services: [
      { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9p1', state: 'open' },
      { port: 80, protocol: 'tcp', name: 'http', version: 'nginx/1.22.1', state: 'open' },
    ],
    files: {},
  };

  const crownDc: HostNode = {
    id: 'host_dc',
    hostname: 'dc01.corp.internal',
    ip: '10.0.3.10',
    os: 'Windows Server',
    subnet: '10.0.3.0/24',
    status: 'discovered',
    compromiseLevel: 'none',
    isPivoted: false,
    isCrownJewel: true,
    services: [
      { port: 88, protocol: 'tcp', name: 'kerberos', version: 'Microsoft Windows Kerberos', state: 'open' },
      { port: 389, protocol: 'tcp', name: 'ldap', version: 'Active Directory LDAP', state: 'open' },
      { port: 445, protocol: 'tcp', name: 'microsoft-ds', version: 'Windows Server SMB', state: 'open' },
    ],
    files: {
      'C:\\Confidential\\financial_manifest.vault': 'FLAG{PHANTOM_STAGE6_VAULT_CAPTURED}',
    },
  };

  return {
    id: 'op_stage6_test',
    profileId: 'prof_test',
    seed: 'seed_stage6',
    title: 'Operation Stage 6 Polish',
    clientName: 'Aegis Cyber Security',
    targetCompany: 'Omega Corporation',
    industry: 'Financial Services',
    difficulty: 3,
    status: 'active',
    startedAt: new Date().toISOString(),
    elapsedSeconds: 60,
    parTimeSeconds: 1200,
    hosts: {
      host_workstation: workstation,
      host_gateway: gateway,
      host_dc: crownDc,
    },
    facts: [],
    credentials: [],
    objectives: baseObjectives,
    detection: {
      network: 5,
      host: 0,
      identity: 0,
      web: 0,
      email: 0,
      overall: 5,
      tier: 'green',
      burnedAssets: [],
      socFeed: [],
    },
    activeHostId: 'host_workstation',
    currentDirectory: '/home/operator',
    ...overrides,
  };
}

describe('Stage 6 - Mission Compass Kill-Chain Breadcrumbs & Next Ideas', () => {
  it('correctly maps all 6 Kill-Chain stages with zero hallucinations across the lifecycle', () => {
    const op = createMockOperation();

    // Stage 0: Recon
    const s0 = deriveKillChainStage(op);
    expect(s0.currentStageIndex).toBe(0);
    expect(s0.stages[0].status).toBe('current');
    expect(s0.stages[0].label).toBe('Recon');

    // Stage 1: Access / Foothold
    op.objectives[0].isCompleted = true;
    const s1 = deriveKillChainStage(op);
    expect(s1.currentStageIndex).toBe(1);
    expect(s1.stages[0].status).toBe('completed');
    expect(s1.stages[1].status).toBe('current');
    expect(s1.stages[1].label).toBe('Access');

    // Stage 2: Explore / Lateral Movement
    op.objectives[1].isCompleted = true;
    op.hosts.host_gateway.status = 'compromised';
    op.hosts.host_gateway.compromiseLevel = 'user';
    const s2 = deriveKillChainStage(op);
    expect(s2.currentStageIndex).toBe(2);
    expect(s2.stages[2].status).toBe('current');
    expect(s2.stages[2].label).toBe('Explore');

    // Stage 3: Climb / PrivEsc
    op.objectives[2].isCompleted = true;
    const s3 = deriveKillChainStage(op);
    expect(s3.currentStageIndex).toBe(3);
    expect(s3.stages[3].status).toBe('current');
    expect(s3.stages[3].label).toBe('Climb');

    // Stage 4: Objective / Crown Jewel
    op.objectives[3].isCompleted = true;
    const s4 = deriveKillChainStage(op);
    expect(s4.currentStageIndex).toBe(4);
    expect(s4.stages[4].status).toBe('current');
    expect(s4.stages[4].label).toBe('Objective');

    // Stage 5: Escape / All Objectives Concluded
    op.objectives[4].isCompleted = true;
    const s5 = deriveKillChainStage(op);
    expect(s5.currentStageIndex).toBe(5);
    expect(s5.stages[5].status).toBe('current');
    expect(s5.stages.slice(0, 5).every(st => st.status === 'completed')).toBe(true);
  });

  it('generates context-aware Next Ideas for Active Directory and custom crown vault files', () => {
    const op = createMockOperation();

    // 1. In Recon phase, suggests nmap and scope inspection, never flag or ssh
    const reconIdeas = deriveNextIdeas(op);
    expect(reconIdeas.some(i => i.cmd.includes('nmap'))).toBe(true);
    expect(reconIdeas.some(i => i.cmd.includes('flag.txt'))).toBe(false);
    expect(reconIdeas.some(i => i.cmd.startsWith('ssh'))).toBe(false);

    // 2. In Pivot phase with Active Directory present, suggests Kerberoasting
    op.objectives[0].isCompleted = true;
    op.objectives[1].isCompleted = true;
    op.activeHostId = 'host_gateway';
    op.hosts.host_gateway.status = 'compromised';
    const pivotIdeas = deriveNextIdeas(op);
    expect(pivotIdeas.some(i => i.cmd.includes('GetUserSPNs.py'))).toBe(true);
    expect(pivotIdeas.some(i => i.cmd.includes('flag.txt'))).toBe(false);

    // 3. In Crown Jewel phase targeting Windows DC, suggests secretsdump.py or reading vault
    op.objectives[2].isCompleted = true;
    op.objectives[3].isCompleted = true; // only obj_crown_jewel unmet
    const crownIdeas = deriveNextIdeas(op);
    expect(crownIdeas.some(i => i.cmd.includes('secretsdump.py'))).toBe(true);

    // 4. When logged into host_dc with actual vault file, suggests cat on the vault
    op.activeHostId = 'host_dc';
    const dcIdeas = deriveNextIdeas(op);
    expect(dcIdeas.some(i => i.cmd.includes('financial_manifest.vault'))).toBe(true);
  });
});

describe('Stage 6 - RAM Capability & Concurrent Terminal Session Gating', () => {
  beforeEach(async () => {
    useRigStore.setState({
      rig: { ...DEFAULT_T1_RIG },
      currentTier: 1,
      inventory: [],
      wallet: { credits: 1000, rep: 50, shadowCredits: 0, notoriety: 0 },
      marketStock: [],
      rotationCount: 0,
      isPhantomRig: false,
    });
    useProfileStore.setState({
      currentProfile: {
        id: 'prof_stage6',
        handle: 'Specter',
        level: 1,
        xp: 0,
        credits: 1000,
        rep: 50,
        notoriety: 0,
        unlockedSkills: [],
        arsenal: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any,
    });
  });

  it('restricts baseline Rig RAM to 1 concurrent session and expands with Tier 3+ RAM', () => {
    // 1. Tier 1 RAM baseline capability
    const t1Caps = getActiveCapabilities();
    expect(t1Caps.maxSessions).toBe(1);

    // 2. Upgrade RAM to Tier 3
    useRigStore.setState(state => ({
      rig: {
        ...state.rig,
        ram: { id: 'ram_t3', slot: 'ram', tier: 3, condition: 'new', name: 'DensePath DDR5 T3' },
      },
      currentTier: 1, // Overall rig tier bottlenecked by others, but RAM capability applies
    }));

    const t3Caps = getActiveCapabilities();
    expect(t3Caps.maxSessions).toBeGreaterThanOrEqual(3);

    // 3. Upgrade RAM to Tier 5
    useRigStore.setState(state => ({
      rig: {
        ...state.rig,
        ram: { id: 'ram_t5', slot: 'ram', tier: 5, condition: 'new', name: 'QuantumSync T5' },
      },
    }));

    const t5Caps = getActiveCapabilities();
    expect(t5Caps.maxSessions).toBeGreaterThanOrEqual(5);
  });

  it('executes GetUserSPNs.py and secretsdump.py with correct Active Directory telemetry', () => {
    const op = createMockOperation();
    op.activeHostId = 'host_gateway';
    op.hosts.host_gateway.status = 'compromised';

    // 1. Execute GetUserSPNs.py (case-insensitive)
    const spnRes = CommandRouter.execute('getuserspns.py', op, 'Specter');
    expect(spnRes.type).toBe('success');
    expect(spnRes.output).toContain('GetUserSPNs');
    expect(spnRes.output).toContain('$krb5tgs$23$');
    expect(spnRes.events?.fact?.category).toBe('credential');

    // 2. Execute secretsdump.py on Domain Controller
    const dcsyncRes = CommandRouter.execute('secretsdump.py 10.0.3.10', op, 'Specter');
    expect(dcsyncRes.type).toBe('success');
    expect(dcsyncRes.output).toContain('secretsdump.py');
    expect(dcsyncRes.output).toContain('DCSync directory replication complete');
    expect(dcsyncRes.events?.completeObjectiveId).toBe('obj_crown_jewel');
  });
});
