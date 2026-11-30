// src/engine/rig/__tests__/rigOperationComparison.test.ts
import { describe, it, expect } from 'vitest';
import { CommandRouter } from '../../commandRouter';
import { CommandGate } from '../../modifiers/commandGate';
import { computeCapabilities } from '../../modifiers/modifierEngine';
import { rigToModifiers, DEFAULT_T1_RIG, RigStateData, computeRigTier } from '../../modifiers/modifierAdapters';
import { SOCEngine } from '../../socEngine';
import { DetectionState, OperationState } from '../../types';

describe('Stage 2: Scripted Operation Run on T1 vs T3 Rig', () => {
  // Construct T1 Rig (all slots Tier 1)
  const t1Rig: RigStateData = { ...DEFAULT_T1_RIG };

  // Construct T3 Rig (all slots Tier 3)
  const t3Rig: RigStateData = {
    cpu: { id: 'cpu_t3', slot: 'cpu', tier: 3, condition: 'new', name: 'HexaCore Xeon T3' },
    gpu: { id: 'gpu_t3', slot: 'gpu', tier: 3, condition: 'new', name: 'Dual RTX 4070 T3' },
    ram: { id: 'ram_t3', slot: 'ram', tier: 3, condition: 'new', name: '32GB DDR4 High-Bandwidth' },
    uplink: { id: 'uplink_t3', slot: 'uplink', tier: 3, condition: 'new', name: '1Gbps Fiber Interface' },
    storage: { id: 'storage_t3', slot: 'storage', tier: 3, condition: 'new', name: '1TB NVMe Gen4 SSD' },
    cloak: { id: 'cloak_t3', slot: 'cloak', tier: 3, condition: 'new', name: 'Encrypted Multi-Hop Relay' },
  };

  const t1Caps = computeCapabilities({ modifiers: rigToModifiers(t1Rig) });
  const t3Caps = computeCapabilities({ modifiers: rigToModifiers(t3Rig) });

  const dummyOp: OperationState = {
    id: 'op_stage2_test',
    profileId: 'prof_test',
    seed: 'seed_stage2',
    title: 'Stage 2 Benchmark',
    clientName: 'Benchmark Client',
    targetCompany: 'Benchmark Corp',
    industry: 'finance',
    difficulty: 3,
    status: 'active',
    startedAt: new Date().toISOString(),
    elapsedSeconds: 0,
    parTimeSeconds: 600,
    currentDirectory: '/home/operator',
    hosts: {
      'host_target': {
        id: 'host_target',
        hostname: 'srv.benchmark.net',
        ip: '10.0.1.55',
        os: 'Linux',
        subnet: '10.0.1.0/24',
        status: 'discovered',
        compromiseLevel: 'none',
        isPivoted: false,
        services: [{ port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH', state: 'open' }],
        files: {},
      },
    },
    activeHostId: 'host_target',
    credentials: [],
    objectives: [],
    facts: [],
    detection: {
      network: 40,
      host: 40,
      identity: 40,
      web: 40,
      email: 40,
      overall: 40,
      tier: 'amber',
      burnedAssets: [],
      socFeed: [],
    },
    adEdges: [],
  };

  it('proves measurably different scan time between T1 (1x) and T3 (4x) rigs', () => {
    const t1Check = CommandGate.check('nmap 10.0.1.55', t1Caps);
    const t3Check = CommandGate.check('nmap 10.0.1.55', t3Caps);

    expect(t1Caps.scanSpeed).toBe(1.0);
    expect(t3Caps.scanSpeed).toBe(4.0);

    // T3 scan takes 1/4 the simulation time of T1
    expect(t3Check.simSecondsCost).toBeLessThan(t1Check.simSecondsCost);
    expect(t1Check.simSecondsCost).toBe(30);
    expect(t3Check.simSecondsCost).toBe(8); // 30 / 4 rounded
  });

  it('proves measurably different crack ETA and rate (crackRate 1 vs 40)', () => {
    expect(t1Caps.crackRate).toBe(1);
    expect(t3Caps.crackRate).toBe(40);

    // 40x speed difference
    const ratio = t3Caps.crackRate / t1Caps.crackRate;
    expect(ratio).toBe(40);
  });

  it('proves measurably different session cap (RAM: 1 vs 3)', () => {
    expect(t1Caps.maxSessions).toBe(1);
    expect(t3Caps.maxSessions).toBe(3);
  });

  it('proves measurably different graph node cap (RAM: 12 vs 80)', () => {
    expect(t1Caps.graphNodeCap).toBe(12);
    expect(t3Caps.graphNodeCap).toBe(80);
  });

  it('proves measurably different heat decay between T1 Cloak (0.5x) and T3 Cloak (1.0x)', () => {
    const startDetection: DetectionState = {
      overall: 40,
      tier: 'amber',
      network: 40,
      host: 40,
      identity: 40,
      web: 40,
      email: 40,
      socFeed: [],
      burnedAssets: [],
    };

    // Apply 1 decay tick with T1 Cloak (heatDecay: 0.5)
    const t1Decayed = SOCEngine.applyDecay(startDetection, t1Caps.heatDecay);
    const t1PointsDecayed = 40 - t1Decayed.network; // 2 points

    // Apply 1 decay tick with T3 Cloak (heatDecay: 1.0)
    const t3Decayed = SOCEngine.applyDecay(startDetection, t3Caps.heatDecay);
    const t3PointsDecayed = 40 - t3Decayed.network; // 3 points

    expect(t1PointsDecayed).toBe(2);
    expect(t3PointsDecayed).toBe(3);
    expect(t3PointsDecayed).toBeGreaterThan(t1PointsDecayed);
  });

  it('proves hard-gated commands refuse on T1 with descriptive teaching messages', () => {
    // 1. bcrypt hash cracking refused on T1
    const bcryptRes = CommandRouter.execute(
      'hashcat -m 3200 hashes.txt',
      dummyOp,
      'operator',
      [],
      t1Caps
    );
    expect(bcryptRes.type).toBe('error');
    expect(bcryptRes.output).toContain('COMMAND REFUSED BY HARDWARE SUBSYSTEM');
    expect(bcryptRes.output).toContain('Insufficient GPU: High-workfactor bcrypt key derivation requires GPU Tier 3+');
    expect(bcryptRes.output).toContain('Upgrade GPU at the Hardware Bazaar');

    // 2. Full port scan refused on T1
    const scanRes = CommandRouter.execute(
      'nmap -p- 10.0.1.55',
      dummyOp,
      'operator',
      [],
      t1Caps
    );
    expect(scanRes.type).toBe('error');
    expect(bcryptRes.output).toContain('COMMAND REFUSED BY HARDWARE SUBSYSTEM');
    expect(scanRes.output).toContain('Insufficient Uplink: Full-range port sweeping (1-65535) requires Uplink Tier 4+');

    // 3. Automated pathfinding refused on T1
    const pathRes = CommandRouter.execute(
      'pathfind --find-paths',
      dummyOp,
      'operator',
      [],
      t1Caps
    );
    expect(pathRes.type).toBe('error');
    expect(pathRes.output).toContain('Insufficient CPU: Automated attack-path analysis requires CPU Tier 3+');
  });

  it('proves weakest-link calculation accurately determines Rig Tier', () => {
    expect(computeRigTier(t1Rig)).toBe(1);
    expect(computeRigTier(t3Rig)).toBe(3);

    // If 5 slots are T3 but 1 slot is T1, overall Rig Tier is still 1
    const mixedRig: RigStateData = {
      ...t3Rig,
      ram: { id: 'ram_t1', slot: 'ram', tier: 1, condition: 'new', name: 'Weak RAM' },
    };
    expect(computeRigTier(mixedRig)).toBe(1);
  });
});
