// src/engine/__tests__/stage2_time_system.test.ts
// Stage 2 Verification Test Suite: Real-Time System, Jobs Queue, Crack Physics, & Time Feasibility (D3)

import { describe, it, expect, beforeEach } from 'vitest';
import { CrackEngine } from '../rig/crackEngine';
import { JobsQueue } from '../rig/jobsQueue';
import { SocialTimelineEngine } from '../socialTimelineEngine';
import { SkeletonValidator } from '../validator';
import { CommandRouter } from '../commandRouter';
import { ALL_CHAPTERS } from '../../data/campaign';
import { Credential, OperationState } from '../types';
import { ComputedCapabilities } from '../modifiers/types';
import { DEFAULT_CAPABILITIES } from '../modifiers/capabilities';

describe('Stage 2: Real-Time Engine & Time Feasibility Invariant (D3)', () => {
  beforeEach(() => {
    JobsQueue.clear();
    JobsQueue.initialize(1, 0);
  });

  it('verifies hashcat crack duration scales realistically between T1 and T3/T5 GPUs', () => {
    const testCred: Credential = {
      id: 'cred_test_ntlm',
      username: 'corp_user',
      password: 'password',
      hash: '5f4dcc3b5aa765d61d8327deb882cf99',
      hashType: 'ntlm',
      isCracked: false,
      role: 'user',
    };

    // Tier 1 GPU (crackRate: 1.0)
    const t1Res = CrackEngine.calculateCrackJob({
      hashMode: 1000,
      hashName: 'NTLM',
      targetCred: testCred,
      wordlist: 'rockyou.txt',
      hasRules: false,
      crackRate: 1.0,
      caps: { ...DEFAULT_CAPABILITIES, crackRate: 1.0 },
    });

    // Tier 3 GPU (crackRate: 6.0)
    const t3Res = CrackEngine.calculateCrackJob({
      hashMode: 1000,
      hashName: 'NTLM',
      targetCred: testCred,
      wordlist: 'rockyou.txt',
      hasRules: false,
      crackRate: 6.0,
      caps: { ...DEFAULT_CAPABILITIES, crackRate: 6.0 },
    });

    // Tier 5 GPU cluster (crackRate: 16.0)
    const t5Res = CrackEngine.calculateCrackJob({
      hashMode: 1000,
      hashName: 'NTLM',
      targetCred: testCred,
      wordlist: 'rockyou.txt',
      hasRules: false,
      crackRate: 16.0,
      caps: { ...DEFAULT_CAPABILITIES, crackRate: 16.0 },
    });

    expect(t1Res.simDuration).toBe(30);
    expect(t3Res.simDuration).toBe(5);
    expect(t5Res.simDuration).toBe(3); // Capped at min 3s

    expect(t3Res.simDuration).toBeLessThan(t1Res.simDuration);
    expect(t5Res.simDuration).toBeLessThanOrEqual(t3Res.simDuration);

    // Verify GPU telemetry naming
    expect(t1Res.speedDisplay).toContain('Low-Profile');
    expect(t3Res.speedDisplay).toContain('RTX 4090');
    expect(t5Res.speedDisplay).toContain('CLUSTER');
  });

  it('flags deadline warning when background compute job duration exceeds remaining operation par time', () => {
    // 45s compute job with only 20s remaining on mission clock
    const addResult = JobsQueue.addJob({
      kind: 'crack',
      commandLine: 'hashcat -m 1000 hashes.txt rockyou.txt',
      title: 'Long Dictionary Attack',
      target: 'admin',
      simDuration: 45,
      remainingDeadlineSimSeconds: 20,
    });

    expect(addResult.accepted).toBe(true);
    expect(addResult.deadlineWarning).toBeDefined();
    expect(addResult.deadlineWarning).toContain('exceeds remaining operation deadline');
  });

  it('enforces wordlist exhaustion with educational feedback when targeting complex password with small list', () => {
    const complexCred: Credential = {
      id: 'cred_complex_vault',
      username: 'ciso_admin',
      password: 'Summer2026!Vault#Secret',
      hash: '3d9e8f4a1b2c3d4e5f6a7b8c9d0e1f2a',
      hashType: 'ntlm',
      isCracked: false,
      role: 'admin',
    };

    const calc = CrackEngine.calculateCrackJob({
      hashMode: 1000,
      hashName: 'NTLM',
      targetCred: complexCred,
      wordlist: 'top1000.txt',
      hasRules: false,
      crackRate: 2.0,
      caps: { ...DEFAULT_CAPABILITIES, crackRate: 2.0 },
    });

    expect(calc.canCrack).toBe(false);
    expect(calc.exhaustionReason).toContain('top-1000');
    expect(calc.teachingNote).toContain('OSINT wordlists or rule permutations');

    // Test terminal execution of exhausted job
    const mockOp: OperationState = {
      id: 'op_exhaust_test',
      profileId: 'p1',
      seed: 'SEED-EXHAUST',
      title: 'EXHAUSTION TEST',
      clientName: 'Test Corp',
      targetCompany: 'Test Security',
      industry: 'Defense',
      difficulty: 3,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: 600,
      activeHostId: 'host_workstation',
      currentDirectory: '/home/operator',
      detection: { network: 0, host: 0, identity: 0, web: 0, email: 0, overall: 0, tier: 'green', burnedAssets: [], socFeed: [] },
      hosts: {
        'host_workstation': {
          id: 'host_workstation',
          hostname: 'workstation.local',
          ip: '10.0.0.1',
          os: 'Linux',
          subnet: '10.0.0.0/24',
          status: 'compromised',
          compromiseLevel: 'user',
          isPivoted: false,
          services: [],
        }
      },
      facts: [],
      credentials: [complexCred],
      objectives: [],
    };

    const res = CommandRouter.execute('hashcat -m 1000 hashes.ntlm top1000.txt', mockOp, 'operator');
    expect(res.output).toContain('Status...........: Exhausted');
    expect(res.output).toContain('[EXHAUSTION NOTICE]');
  });

  it('simulates staged phishing timeline progression and report race physics', () => {
    const mockNpc = {
      id: 'npc_qa',
      name: 'Sarah Connor',
      role: 'DevOps Lead',
      department: 'DevOps & Cloud',
      email: 's.connor@cyberdyne.com',
      technicalLiteracy: 8,
      stressLevel: 9,
      authorityBias: 6,
      stressors: ['Kubernetes cluster outage window'],
    };

    const timeline = SocialTimelineEngine.createTimeline(
      mockNpc,
      {
        targetNpcId: mockNpc.id,
        pretextId: 'devops_cloud_mfa_reset',
        spoofedSender: 'devops-lead@cyberdyne.com',
        weaponization: 'credential_harvester',
        personalizationTags: ['use_real_department', 'reference_stressor'],
      },
      [],
      0
    );

    expect(timeline.currentStage).toBe('sent');
    expect(timeline.isComplete).toBe(false);

    // 1. Advance through delivery
    const afterDelivery = SocialTimelineEngine.tick(timeline, timeline.stageDurations.deliverySeconds + 1, 15);
    expect(afterDelivery.currentStage).toBe('delivered');

    // 2. Advance through open
    const afterOpen = SocialTimelineEngine.tick(afterDelivery, afterDelivery.stageDurations.openSeconds + 1, 45);
    expect(afterOpen.currentStage).toBe('opened');

    // 3. Advance to completion
    const completeTimeline = SocialTimelineEngine.tick(afterOpen, 200, 250);
    expect(completeTimeline.isComplete).toBe(true);
    expect(['captured', 'reported']).toContain(completeTimeline.currentStage);
    expect(completeTimeline.eventsLog.length).toBeGreaterThanOrEqual(3);
  });

  it('enforces multi-slot CPU concurrency and background execution in JobsQueue', () => {
    // 2 CPU slots available
    JobsQueue.initialize(2, 0);

    const j1 = JobsQueue.addJob({ kind: 'crack', commandLine: 'hashcat A', title: 'Job 1', target: 'tgt1', simDuration: 30, cpuSlots: 1 });
    const j2 = JobsQueue.addJob({ kind: 'crack', commandLine: 'hashcat B', title: 'Job 2', target: 'tgt2', simDuration: 30, cpuSlots: 1 });
    const j3 = JobsQueue.addJob({ kind: 'crack', commandLine: 'hashcat C', title: 'Job 3', target: 'tgt3', simDuration: 30, cpuSlots: 1 });

    expect(j1.job.state).toBe('running');
    expect(j2.job.state).toBe('running');
    expect(j3.job.state).toBe('queued'); // Queued because slots are full (2/2)

    // Advance time by 30 seconds -> J1 and J2 complete, J3 should automatically start running
    const tickRes = JobsQueue.advanceTime(30);
    expect(tickRes.completedJobs.length).toBe(2);

    const j3After = JobsQueue.getJob(j3.job.id);
    expect(j3After?.state).toBe('running');

    // Test killing active job
    const killed = JobsQueue.killJob(j3.job.id);
    expect(killed).toBe(true);
    expect(JobsQueue.getJob(j3.job.id)?.state).toBe('cancelled');
  });

  it('mathematically proves Time Feasibility Invariant across all 20 Campaign chapters (critical path <= 70% deadline)', () => {
    expect(ALL_CHAPTERS.length).toBe(20);

    for (const chapter of ALL_CHAPTERS) {
      const res = SkeletonValidator.validateCampaignChapter(chapter);
      expect(res.isValid, `Chapter ${chapter.number} (${chapter.title}) failed validation: ${res.errors.join('; ')}`).toBe(true);
      expect(res.timeFeasibilityRatio).toBeDefined();
      expect(
        res.timeFeasibilityRatio!,
        `Chapter ${chapter.number} exceeded 70% deadline threshold: ${((res.timeFeasibilityRatio || 0) * 100).toFixed(1)}%`
      ).toBeLessThanOrEqual(0.70);
    }
  });

  it('mathematically proves Time Feasibility Invariant across 500 procedural operation seeds', () => {
    const batchRes = SkeletonValidator.testSeedBatch(500);
    expect(batchRes.failed, `Failed seeds: ${batchRes.errors.slice(0, 5).join(' | ')}`).toBe(0);
    expect(batchRes.passed).toBe(500);
  });
});
