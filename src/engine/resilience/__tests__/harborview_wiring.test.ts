// src/engine/resilience/__tests__/harborview_wiring.test.ts
// Verifies MunicipalNetworkBuilder, Active Capabilities modifiers, and NIST CSF 2.0 Resilience Score calculation

import { describe, it, expect } from 'vitest';
import { MunicipalNetworkBuilder } from '../municipalBuilder';
import { HARBORVIEW_MODEL } from '../harborview';
import { ResilienceScoreEngine } from '../resilienceScore';
import { getActiveCapabilities } from '../../modifiers/capabilities';
import { computeCapabilities } from '../../modifiers/modifierEngine';
import { MUNICIPAL_MISSIONS } from '../../../data/campaign';
import { useSkillTreeStore } from '../../../store/skillTreeStore';

describe('Municipal Resilience & Harborview Wiring', () => {
  it('generates a valid, cohesive municipal network topology for mun-01 through mun-12', () => {
    for (const mission of MUNICIPAL_MISSIONS) {
      const skeleton = MunicipalNetworkBuilder.build({
        seed: mission.seed,
        title: mission.title,
        clientName: 'City of Harborview',
        targetSector: mission.sector,
        difficulty: mission.tier,
        parTimeSeconds: mission.parTimeSeconds,
        crownJewelObjective: mission.crownJewel,
      });

      expect(skeleton.hosts).toBeDefined();
      const hostKeys = Object.keys(skeleton.hosts);
      expect(hostKeys.length).toBeGreaterThanOrEqual(4);

      // Verify DMZ and edge gateways exist
      const hasDMZ = hostKeys.some((h) => h.includes('dmz') || skeleton.hosts[h].ip.startsWith('192.0.2'));
      expect(hasDMZ).toBe(true);

      // Verify objectives exist
      expect(skeleton.objectives.length).toBeGreaterThanOrEqual(1);

      // Verify credentials generated
      expect(skeleton.credentials.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('computes active capabilities including containmentSpeed, triageAccuracy, and cascadeDampening', () => {
    // When no nodes are unlocked, baseline capabilities
    const baseline = computeCapabilities({ modifiers: [] });
    expect(baseline.containmentSpeed).toBe(1.0);
    expect(baseline.triageAccuracy).toBe(1.0);
    expect(baseline.cascadeDampening).toBe(0.0);
    expect(baseline.budgetEfficiency).toBe(1.0);

    // When Blue Lab resilience modifiers are active
    const boosted = computeCapabilities({
      modifiers: [
        {
          id: 'mod_containment',
          source: { kind: 'skill', id: 'blue_containment' },
          target: 'containmentSpeed',
          op: 'mult',
          value: 1.5,
          stacking: 'stack',
        },
        {
          id: 'mod_cascade',
          source: { kind: 'skill', id: 'blue_cascade' },
          target: 'cascadeDampening',
          op: 'add',
          value: 0.25,
          stacking: 'stack',
        },
        {
          id: 'mod_triage',
          source: { kind: 'skill', id: 'blue_triage' },
          target: 'triageAccuracy',
          op: 'mult',
          value: 1.2,
          stacking: 'stack',
        },
      ],
    });
    expect(boosted.containmentSpeed).toBe(1.5);
    expect(boosted.cascadeDampening).toBe(0.25);
    expect(boosted.triageAccuracy).toBe(1.2);
  });

  it('computes a complete NIST CSF 2.0 5-Pillar Scorecard with all pillars', () => {
    const mockState: any = {
      elapsedSeconds: 300,
      parTimeSeconds: 600,
      hosts: {
        h1: { id: 'h1', status: 'discovered', compromiseLevel: 'none' },
        h2: { id: 'h2', status: 'discovered', compromiseLevel: 'none' },
        h3: { id: 'h3', status: 'unknown', compromiseLevel: 'none' },
      },
      facts: [{ id: 'f1' }, { id: 'f2' }, { id: 'f3' }],
      objectives: [
        { id: 'o1', isCompleted: true },
        { id: 'o2', isCompleted: true },
      ],
      detection: { overall: 15 },
    };

    const mockImpact: any = {
      overallResilienceScore: 85,
      populationImpacted: 1200,
      estimatedFinancialLoss: 5000,
      compromisedSectors: ['energy'],
      cascadingFailuresPrevented: 3,
      slaViolations: 0,
      mitreTacticsObserved: ['Initial Access', 'Execution'],
    };

    const report = ResilienceScoreEngine.calculate(mockState, mockImpact, {
      containmentSeconds: 120,
      backupsVerified: true,
      manualOverridesActive: 1,
    });

    expect(report.overallScore).toBeGreaterThan(0);
    expect(report.overallScore).toBeLessThanOrEqual(100);
    expect(['A', 'B', 'C', 'D', 'F']).toContain(report.letterGrade);
    expect(report.pillars).toBeDefined();

    // Verify all 5 NIST CSF 2.0 pillars exist: ID, PR, DE, RS, RC
    expect(report.pillars.ID).toBeDefined();
    expect(report.pillars.PR).toBeDefined();
    expect(report.pillars.DE).toBeDefined();
    expect(report.pillars.RS).toBeDefined();
    expect(report.pillars.RC).toBeDefined();

    expect(report.pillars.ID.name).toBe('Identify');
    expect(report.pillars.PR.name).toBe('Protect');
    expect(report.pillars.DE.name).toBe('Detect');
    expect(report.pillars.RS.name).toBe('Respond');
    expect(report.pillars.RC.name).toBe('Recover');
  });
});
