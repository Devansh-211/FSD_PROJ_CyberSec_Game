// src/engine/resilience/__tests__/resilienceSkillsAndNist.test.ts
// Stage 3 Gate: NIST CSF 2.0 Resilience Scoring & Incident Response Skills

import { describe, it, expect } from 'vitest';
import { ResilienceScoreEngine } from '../resilienceScore';
import { HARBORVIEW_SERVICES, HARBORVIEW_MODEL } from '../harborview';
import { computeCommunityImpact } from '../impactEngine';
import { SKILL_BRANCHES, SKILL_TREE_V2 } from '../../../data/skills/branches';
import { OracleSolver } from '../../oracle';
import { OperationState } from '../../types';

describe('Resilience Missions, NIST CSF 2.0 Scoring & Skills (Stage 3 Gate)', () => {
  const mockCleanState: OperationState = {
    id: 'op_resilience_test',
    profileId: 'prof_test',
    seed: 'TEST-NIST-2026',
    title: 'Citywide Resilience Evaluation',
    clientName: 'City of Harborview',
    targetCompany: 'Harborview Municipal Operations Center',
    industry: 'Municipal Emergency Management & Cyber Defense',
    difficulty: 4,
    status: 'active',
    startedAt: new Date().toISOString(),
    elapsedSeconds: 280,
    parTimeSeconds: 600,
    hosts: {
      host_dmz: {
        id: 'host_dmz',
        hostname: 'dmz.harborview.gov',
        ip: '192.0.2.10',
        os: 'Linux',
        subnet: '192.0.2.0/24',
        status: 'discovered',
        compromiseLevel: 'none',
        isPivoted: false,
        services: [{ port: 443, protocol: 'tcp', name: 'https', version: 'nginx', state: 'open' }],
      },
      host_cityhall: {
        id: 'host_cityhall',
        hostname: 'cityhall.harborview.gov',
        ip: '10.10.1.25',
        os: 'Linux',
        subnet: '10.10.1.0/24',
        status: 'discovered',
        compromiseLevel: 'none',
        isPivoted: false,
        services: [{ port: 22, protocol: 'tcp', name: 'ssh', version: 'openssh', state: 'open' }],
      },
      host_ot: {
        id: 'host_ot',
        hostname: 'ot-scada.harborview.gov',
        ip: '10.10.50.1',
        os: 'Linux',
        subnet: '10.10.50.0/24',
        status: 'discovered',
        compromiseLevel: 'none',
        isPivoted: false,
        isCrownJewel: true,
        services: [{ port: 502, protocol: 'tcp', name: 'modbus', version: 'modbus', state: 'open' }],
      },
    },
    facts: [
      { id: 'f1', key: 'dmz_gw', hostId: 'host_dmz', category: 'network', label: 'DMZ Gateway', value: '192.0.2.10', discoveredAt: Date.now() },
      { id: 'f2', key: 'admin_ssh', hostId: 'host_cityhall', category: 'credential', label: 'Admin SSH Key', value: 'id_ed25519', discoveredAt: Date.now() },
      { id: 'f3', key: 'scada_telemetry', hostId: 'host_ot', category: 'intel', label: 'SCADA Telemetry Interlock', value: 'ACTIVE', discoveredAt: Date.now() },
    ],
    credentials: [],
    objectives: [
      { id: 'obj_1', description: 'Catalog DMZ', isCompleted: true, isCrownJewel: false, category: 'recon', xpReward: 200, creditReward: 200 },
      { id: 'obj_2', description: 'Protect OT Grid', isCompleted: true, isCrownJewel: true, category: 'loot', xpReward: 500, creditReward: 500 },
    ],
    detection: {
      network: 15,
      host: 10,
      identity: 5,
      web: 10,
      email: 0,
      overall: 18,
      tier: 'green',
      burnedAssets: [],
      socFeed: [],
    },
    activeHostId: 'host_dmz',
    currentDirectory: '/root',
  };

  it('calculates a high NIST CSF 2.0 Resilience Score for a secure, unbreached municipality', () => {
    const impact = computeCommunityImpact(HARBORVIEW_SERVICES, 30);
    const report = ResilienceScoreEngine.calculate(mockCleanState, impact, {
      containmentSeconds: 150,
      backupsVerified: true,
      manualOverridesActive: 2,
    });

    expect(report.overallScore).toBeGreaterThanOrEqual(80);
    expect(['A', 'B']).toContain(report.letterGrade);
    expect(report.tierLevel).toMatch(/Tier 3|Tier 4/);
    expect(report.rtoComplianceRatio).toBe(1.0); // 0 RTO breaches at 30 mins
    expect(report.pillars.identify.score).toBeGreaterThanOrEqual(70);
    expect(report.pillars.protect.score).toBeGreaterThanOrEqual(80);
    expect(report.pillars.detect.score).toBeGreaterThanOrEqual(80);
    expect(report.pillars.respond.score).toBeGreaterThanOrEqual(70);
    expect(report.pillars.recover.score).toBeGreaterThanOrEqual(80);
  });

  it('penalizes NIST CSF 2.0 score when RTO is breached and OT is compromised', () => {
    const breachedState: OperationState = {
      ...mockCleanState,
      elapsedSeconds: 900,
      hosts: {
        ...mockCleanState.hosts,
        host_ot: {
          ...mockCleanState.hosts.host_ot,
          compromiseLevel: 'root',
        },
      },
      detection: {
        ...mockCleanState.detection,
        overall: 85,
        tier: 'red',
        burnedAssets: ['host_ot'],
      },
    };

    // 120 minutes outage on power & water causes multiple RTO breaches
    const servicesWithOutage = {
      ...HARBORVIEW_SERVICES,
      'svc-power-substation': {
        ...HARBORVIEW_SERVICES['svc-power-substation'],
        status: 'offline' as const,
        downtimeMinutes: 120,
      },
      'svc-water-treatment': {
        ...HARBORVIEW_SERVICES['svc-water-treatment'],
        status: 'offline' as const,
        downtimeMinutes: 120,
      },
    };

    const impact = computeCommunityImpact(servicesWithOutage, 120);
    const report = ResilienceScoreEngine.calculate(breachedState, impact, {
      containmentSeconds: 800,
      backupsVerified: false,
    });

    expect(report.overallScore).toBeLessThan(65);
    expect(['C', 'D', 'F']).toContain(report.letterGrade);
    expect(report.pillars.protect.score).toBeLessThan(50);
    expect(report.pillars.detect.score).toBeLessThan(60);
    expect(report.rtoComplianceRatio).toBeLessThan(1.0);
  });

  it('verifies the Resilience skill branch and typed gameplay modifiers', () => {
    // 1. Branch exists
    expect(SKILL_BRANCHES.resilience).toBeDefined();
    expect(SKILL_BRANCHES.resilience.title).toBe('Resilience & Incident Response');

    // 2. All 4 skill nodes are present
    const resilienceSkills = SKILL_TREE_V2.filter(s => s.branch === 'resilience');
    expect(resilienceSkills).toHaveLength(4);

    const triageSkill = resilienceSkills.find(s => s.id === 'resilience_rapid_triage')!;
    const containSkill = resilienceSkills.find(s => s.id === 'resilience_segment_isolation')!;
    const cascadeSkill = resilienceSkills.find(s => s.id === 'resilience_cascade_damper')!;
    const restoreSkill = resilienceSkills.find(s => s.id === 'resilience_immutable_restore')!;

    expect(triageSkill.tier).toBe(1);
    expect(containSkill.tier).toBe(2);
    expect(cascadeSkill.tier).toBe(3);
    expect(restoreSkill.tier).toBe(4);

    // 3. Modifier before/after delta calculation
    // Triage accuracy modifier delta
    const triageMod = triageSkill.modifiers.find(m => m.target === 'triageAccuracy');
    expect(triageMod).toBeDefined();
    expect(triageMod!.value).toBe(20); // +20 points

    // Containment speed modifier delta
    const containMod = containSkill.modifiers.find(m => m.target === 'containmentSpeed');
    expect(containMod).toBeDefined();
    const baseContainSeconds = 45;
    const buffedContainSeconds = Math.round(baseContainSeconds / containMod!.value);
    expect(buffedContainSeconds).toBeLessThan(baseContainSeconds); // 45s down to 33s

    // Cascade dampening modifier delta
    const cascadeMod = cascadeSkill.modifiers.find(m => m.target === 'cascadeDampening');
    expect(cascadeMod).toBeDefined();
    expect(cascadeMod!.value).toBe(1.50); // 1.5x resilience multiplier
  });

  it('proves OracleSolver generates and executes defensive incident response steps', () => {
    // 1. State with unhandled critical alert -> triage_alert step
    const alertState: OperationState = {
      ...mockCleanState,
      detection: {
        ...mockCleanState.detection,
        socFeed: [
          { id: 'alert_1', source: 'modbus_sensor', timestamp: '12:00:15', severity: 'critical', message: 'Unauthorized Modbus function code 0x05 sent to pump station' },
        ],
      },
    };

    const triageStep = OracleSolver.nextOptimalStep(alertState);
    expect(triageStep.kind).toBe('triage_alert');
    expect(triageStep.label).toContain('Triage Security Alert');

    const triageExecution = OracleSolver.executeStep(triageStep, alertState);
    expect(triageExecution.success).toBe(true);

    // 2. State with compromised host -> contain_host step
    const compromisedState: OperationState = {
      ...mockCleanState,
      detection: {
        ...mockCleanState.detection,
        socFeed: [],
      },
      hosts: {
        ...mockCleanState.hosts,
        host_cityhall: {
          ...mockCleanState.hosts.host_cityhall,
          compromiseLevel: 'user',
        },
      },
    };

    const containStep = OracleSolver.nextOptimalStep(compromisedState);
    expect(containStep.kind).toBe('contain_host');
    expect(containStep.label).toContain('Isolate Compromised Host: cityhall.harborview.gov');

    const containExecution = OracleSolver.executeStep(containStep, compromisedState);
    expect(containExecution.success).toBe(true);
  });
});
