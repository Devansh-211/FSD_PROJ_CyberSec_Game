// src/engine/__tests__/procedural_contracts.test.ts
import { describe, it, expect } from 'vitest';
import { generateProceduralContract } from '../hydrator';
import { generateShareableSeed } from '../prng';
import { SkeletonBuilder } from '../skeleton';

describe('Procedural Contract & Operation Generation', () => {
  it('generates consistent contract brief from identical seed', () => {
    const seed = 'PHANTOM-3-FINANCE-FULL-8675309';
    const c1 = generateProceduralContract(seed);
    const c2 = generateProceduralContract(seed);

    expect(c1.title).toBe(c2.title);
    expect(c1.targetCompany).toBe(c2.targetCompany);
    expect(c1.difficulty).toBe(3);
    expect(c1.crownJewel).toBe(c2.crownJewel);
    expect(c1.rewardCredits).toBe(c2.rewardCredits);
    expect(c1.seed).toBe(seed);
  });

  it('correctly adapts contract parameters according to specified difficulty', () => {
    const easyContract = generateProceduralContract({ difficulty: 1, industry: 'LOGISTICS' });
    const hardContract = generateProceduralContract({ difficulty: 5, industry: 'DEFENSE' });

    expect(easyContract.difficulty).toBe(1);
    expect(hardContract.difficulty).toBe(5);
    expect(hardContract.rewardCredits).toBeGreaterThan(easyContract.rewardCredits);
    expect(hardContract.rewardXP).toBeGreaterThan(easyContract.rewardXP);
    expect(hardContract.parTimeSeconds).toBeGreaterThan(easyContract.parTimeSeconds);
  });

  it('generates a fully valid, solvable multi-host skeleton from procedural contract seed', () => {
    const contract = generateProceduralContract('PHANTOM-2-SAAS-WEB-9912041');
    const skeleton = SkeletonBuilder.build(contract.seed, contract.difficulty);

    expect(Object.keys(skeleton.hosts).length).toBeGreaterThanOrEqual(2);
    expect(skeleton.hosts['host_gateway']).toBeDefined();
    expect(skeleton.objectives.length).toBeGreaterThanOrEqual(2);
    expect(skeleton.criticalPath.length).toBeGreaterThanOrEqual(2);
    expect(Array.isArray(skeleton.initialFacts)).toBe(true);

    // Verify all host IPs are synthetic and properly subnetted
    for (const host of Object.values(skeleton.hosts)) {
      expect(host.ip).toMatch(/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/);
      expect(host.hostname).toContain('.');
    }
  });

  it('supports custom arbitrary string seeds smoothly', () => {
    const contract = generateProceduralContract('DEV-CHALLENGE-2026');
    expect(contract.title).toContain('OPERATION');
    expect(contract.seed).toBe('DEV-CHALLENGE-2026');
    expect(contract.targetCompany.length).toBeGreaterThan(3);
  });
});
