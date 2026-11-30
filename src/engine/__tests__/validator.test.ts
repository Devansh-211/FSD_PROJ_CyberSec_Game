// src/engine/__tests__/validator.test.ts
import { describe, it, expect } from 'vitest';
import { SkeletonValidator } from '../validator';
import { SkeletonBuilder } from '../skeleton';

describe('SkeletonBuilder & Validator', () => {
  it('builds a valid operation skeleton from a deterministic seed', () => {
    const skeleton = SkeletonBuilder.build('PH-1337-OMEGA', 2);
    expect(skeleton.seed).toBe('PH-1337-OMEGA');
    expect(skeleton.hosts).toBeDefined();
    expect(Object.keys(skeleton.hosts).length).toBeGreaterThanOrEqual(3);

    const validation = SkeletonValidator.validate(skeleton);
    expect(validation.isValid).toBe(true);
    expect(validation.errors).toHaveLength(0);
  });

  it('guarantees 100 random seeds across difficulties all pass validation invariants', () => {
    const batchResult = SkeletonValidator.testSeedBatch(100);
    if (batchResult.failed > 0) {
      console.error('Failed seeds:', batchResult.errors);
    }
    expect(batchResult.failed).toBe(0);
    expect(batchResult.passed).toBe(100);
  });
});
