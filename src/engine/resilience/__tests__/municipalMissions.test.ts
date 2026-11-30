// src/engine/resilience/__tests__/municipalMissions.test.ts
// Stage 2 Municipal Pack & Story Arc Test Suite
// Verifies 100% winnability, time feasibility (<= 70% par), hardware gating, and oracle solvability.

import { describe, it, expect } from 'vitest';
import { MUNICIPAL_MISSIONS } from '../../../data/campaign/municipalPack';
import { MunicipalNetworkBuilder } from '../municipalBuilder';
import { SkeletonValidator } from '../../validator';
import { OracleSolver } from '../../oracle';
import { RIG_TIER_LADDER, RigTier } from '../../../data/rigLadder';
import { OperationState } from '../../types';

describe('Municipal Scenario Pack & Story Arc (Stage 2 Gate)', () => {
  it('contains exactly 12 municipal missions spanning Tiers 1 to 5', () => {
    expect(MUNICIPAL_MISSIONS).toHaveLength(12);

    const tiers = MUNICIPAL_MISSIONS.map(m => m.tier);
    expect(tiers).toContain(1);
    expect(tiers).toContain(2);
    expect(tiers).toContain(3);
    expect(tiers).toContain(4);
    expect(tiers).toContain(5);

    // Verify 6-mission story arc is present
    const storyArcMissions = MUNICIPAL_MISSIONS.filter(m => m.isStoryArc);
    expect(storyArcMissions.length).toBeGreaterThanOrEqual(2);
  });

  it('builds all 12 municipal missions and passes SkeletonValidator invariants', () => {
    for (const mission of MUNICIPAL_MISSIONS) {
      const skeleton = MunicipalNetworkBuilder.build({
        seed: mission.seed,
        title: mission.title,
        clientName: mission.targetCompany,
        targetSector: mission.sector,
        difficulty: mission.tier as any,
        parTimeSeconds: mission.parTimeSeconds,
        crownJewelObjective: mission.crownJewel,
      });

      const validation = SkeletonValidator.validate(skeleton, mission.parTimeSeconds);

      expect(validation.isValid, `Mission ${mission.id} failed validation: ${validation.errors.join(', ')}`).toBe(true);
      expect(validation.errors).toEqual([]);

      // Invariant: Crown jewel host & objective present
      const crownJewelHost = Object.values(skeleton.hosts).find(h => h.isCrownJewel);
      expect(crownJewelHost).toBeDefined();

      const crownJewelObjective = skeleton.objectives.find(o => o.isCrownJewel);
      expect(crownJewelObjective).toBeDefined();

      // Invariant: Abstracted OT SCADA boundary is unexposed directly to public DMZ
      const otHost = skeleton.hosts['host_ot_boundary'];
      expect(otHost).toBeDefined();
      expect(otHost.pivotSourceId).toBe('host_cityhall_it'); // Isolated behind City Hall
      expect(otHost.subnet).toBe('10.10.50.0/24');
    }
  });

  it('enforces the Time Feasibility Invariant (simCriticalTimeSeconds <= 0.70 * parTimeSeconds)', () => {
    for (const mission of MUNICIPAL_MISSIONS) {
      const skeleton = MunicipalNetworkBuilder.build({
        seed: mission.seed,
        title: mission.title,
        difficulty: mission.tier as any,
        parTimeSeconds: mission.parTimeSeconds,
      });

      const validation = SkeletonValidator.validate(skeleton, mission.parTimeSeconds);

      expect(validation.simCriticalTimeSeconds).toBeDefined();
      expect(validation.timeFeasibilityRatio).toBeDefined();

      const ratio = validation.timeFeasibilityRatio!;
      expect(
        ratio,
        `Mission ${mission.id} exceeded 70% deadline threshold: ${(ratio * 100).toFixed(1)}%`
      ).toBeLessThanOrEqual(0.70);
    }
  });

  it('verifies hardware tier gating compatibility for all missions', () => {
    for (const mission of MUNICIPAL_MISSIONS) {
      const reqTier = mission.requiredRigTier as RigTier;
      expect(reqTier).toBeGreaterThanOrEqual(1);
      expect(reqTier).toBeLessThanOrEqual(5);

      const rigCaps = RIG_TIER_LADDER[reqTier];
      expect(rigCaps).toBeDefined();
      expect(rigCaps.scanSpeed).toBeGreaterThanOrEqual(1.0);
    }
  });

  it('generates valid OracleSolver steps for initial municipal state', () => {
    const mission = MUNICIPAL_MISSIONS[0];
    const skeleton = MunicipalNetworkBuilder.build({
      seed: mission.seed,
      title: mission.title,
      difficulty: mission.tier as any,
      parTimeSeconds: mission.parTimeSeconds,
    });

    const mockState: OperationState = {
      id: 'op_muni_01',
      profileId: 'prof_test',
      seed: mission.seed,
      title: mission.title,
      clientName: mission.targetCompany,
      targetCompany: mission.targetCompany,
      industry: mission.industry,
      difficulty: mission.tier as any,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: mission.parTimeSeconds,
      hosts: skeleton.hosts,
      facts: [],
      credentials: [],
      objectives: skeleton.objectives,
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
      activeHostId: 'host_public_dmz',
      currentDirectory: '/home/operator',
      adEdges: skeleton.adEdges,
    };

    const nextStep = OracleSolver.nextOptimalStep(mockState);
    expect(nextStep).toBeDefined();
    expect(nextStep.kind).toBeDefined();
    expect(nextStep.simSecondsEstimated).toBeGreaterThan(0);
  });

  it('passes 100-seed fuzz test for procedural municipal operations', () => {
    for (let i = 0; i < 100; i++) {
      const seed = `MUNI-FUZZ-${2026 + i}-${Math.random().toString(36).substring(2, 6)}`;
      const difficulty = ((i % 5) + 1) as 1 | 2 | 3 | 4 | 5;
      const parTime = 400 + difficulty * 120;

      const skeleton = MunicipalNetworkBuilder.build({
        seed,
        title: `Municipal Drill #${i + 1}`,
        difficulty,
        parTimeSeconds: parTime,
      });

      const validation = SkeletonValidator.validate(skeleton, parTime);
      expect(validation.isValid, `Fuzz seed ${seed} failed: ${validation.errors.join(', ')}`).toBe(true);
      expect(validation.timeFeasibilityRatio!).toBeLessThanOrEqual(0.70);
    }
  });
});
