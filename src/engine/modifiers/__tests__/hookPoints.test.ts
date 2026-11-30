// src/engine/modifiers/__tests__/hookPoints.test.ts
import { describe, it, expect } from 'vitest';
import { CommandRouter } from '../../commandRouter';
import { computeCapabilities } from '../modifierEngine';
import { Modifier } from '../types';
import { JobsQueue } from '../../rig/jobsQueue';
import { OperationState } from '../../types';

describe('Hook Points Capability Integration (D2)', () => {
  const dummyState: OperationState = {
    id: 'op_test',
    profileId: 'prof_1',
    seed: 'seed123',
    title: 'Test Op',
    clientName: 'Test Corp Client',
    targetCompany: 'Corp',
    industry: 'tech',
    difficulty: 3,
    status: 'active',
    startedAt: new Date().toISOString(),
    elapsedSeconds: 0,
    parTimeSeconds: 600,
    currentDirectory: '/home/operator',
    hosts: {
      'host_target': {
        id: 'host_target',
        hostname: 'target.local',
        ip: '10.0.1.50',
        os: 'Linux',
        subnet: '10.0.1.0/24',
        status: 'discovered',
        compromiseLevel: 'none',
        isPivoted: false,
        services: [
          { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH', state: 'open' },
        ],
        files: {
          'hashes.txt': 'operator:$2a$12$e8N8yQ8hU3Z5x7Kq5wB.OuO6a3E0wL2R:\n',
        },
      },
    },
    activeHostId: 'host_target',
    credentials: [],
    objectives: [],
    facts: [],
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
    adEdges: [],
  };

  it('refuses hashcat bcrypt on T1 rig and succeeds when GPU T3 modifier is added', () => {
    // 1. BEFORE: Default T1 capabilities (crackRate: 1)
    const t1Caps = computeCapabilities({ modifiers: [] });
    const beforeResult = CommandRouter.execute(
      'hashcat -m 3200 hashes.txt wordlist.txt',
      dummyState,
      'operator',
      [],
      t1Caps
    );

    expect(beforeResult.type).toBe('error');
    expect(beforeResult.output).toContain('COMMAND REFUSED BY HARDWARE SUBSYSTEM');
    expect(beforeResult.output).toContain('Insufficient GPU');
    expect(beforeResult.events?.recommendedSlot).toBe('gpu');

    // 2. AFTER: Upgraded with GPU T3 modifier (crackRate: 40)
    const gpuT3Mod: Modifier = {
      id: 'mod_gpu_t3',
      source: { kind: 'hardware', id: 'gpu_t3' },
      target: 'crackRate',
      op: 'set',
      value: 40,
      stacking: 'highest',
    };
    const t3Caps = computeCapabilities({ modifiers: [gpuT3Mod] });
    const afterResult = CommandRouter.execute(
      'hashcat -m 3200 hashes.txt wordlist.txt',
      dummyState,
      'operator',
      [],
      t3Caps
    );

    // Now allowed past hardware gate (runs command)
    expect(afterResult.output).not.toContain('COMMAND REFUSED BY HARDWARE SUBSYSTEM');
  });

  it('refuses full port sweep nmap -p- on T1 and succeeds when Uplink T4 is installed', () => {
    // 1. BEFORE: T1 Uplink (scanPortCap: 100)
    const t1Caps = computeCapabilities({ modifiers: [] });
    const beforeResult = CommandRouter.execute(
      'nmap -p- 10.0.1.50',
      dummyState,
      'operator',
      [],
      t1Caps
    );

    expect(beforeResult.type).toBe('error');
    expect(beforeResult.output).toContain('Insufficient Uplink');
    expect(beforeResult.events?.recommendedSlot).toBe('uplink');

    // 2. AFTER: Uplink T4 installed (scanPortCap: 65535)
    const uplinkT4Mod: Modifier = {
      id: 'mod_uplink_t4',
      source: { kind: 'hardware', id: 'uplink_t4' },
      target: 'scanPortCap',
      op: 'set',
      value: 65535,
      stacking: 'highest',
    };
    const t4Caps = computeCapabilities({ modifiers: [uplinkT4Mod] });
    const afterResult = CommandRouter.execute(
      'nmap -p- 10.0.1.50',
      dummyState,
      'operator',
      [],
      t4Caps
    );

    expect(afterResult.output).not.toContain('COMMAND REFUSED BY HARDWARE SUBSYSTEM');
  });

  it('verifies noise multiplier modifies heatDelta emitted by offensive probes', () => {
    // 1. BEFORE: baseline noiseMult (1.0)
    const baseCaps = computeCapabilities({ modifiers: [] });
    const baseResult = CommandRouter.execute(
      'nmap 10.0.1.50',
      dummyState,
      'operator',
      [],
      baseCaps
    );
    const baseHeat = baseResult.events?.heatDelta || 10;

    // 2. AFTER: with -20% quiet_scanner skill modifier
    const quietMod: Modifier = {
      id: 'mod_quiet',
      source: { kind: 'skill', id: 'quiet_scanner' },
      target: { command: 'nmap', stat: 'noise' },
      op: 'mult',
      value: 0.80,
      stacking: 'stack',
    };
    const quietCaps = computeCapabilities({ modifiers: [quietMod] });
    const quietResult = CommandRouter.execute(
      'nmap 10.0.1.50',
      dummyState,
      'operator',
      [],
      quietCaps
    );
    const quietHeat = quietResult.events?.heatDelta || 0;

    expect(quietHeat).toBeLessThan(baseHeat);
    expect(quietHeat).toBe(Math.round(baseHeat * 0.80));
  });

  it('verifies background job queue limits concurrency by jobSlots', () => {
    // 1. Single slot (CPU T1)
    JobsQueue.initialize(1, 0);
    const r1 = JobsQueue.addJob('crack', 'Hash Crack A', '10.0.1.5', 60);
    const r2 = JobsQueue.addJob('crack', 'Hash Crack B', '10.0.1.5', 60);

    expect(r1.job.status).toBe('running');
    expect(r2.job.status).toBe('pending'); // Queued because only 1 slot

    // 2. Double slot (CPU T3)
    JobsQueue.initialize(2, 0);
    const r3 = JobsQueue.addJob('crack', 'Hash Crack C', '10.0.1.5', 60);
    const r4 = JobsQueue.addJob('crack', 'Hash Crack D', '10.0.1.5', 60);

    expect(r3.job.status).toBe('running');
    expect(r4.job.status).toBe('running'); // Both running immediately with 2 slots!
  });
});
