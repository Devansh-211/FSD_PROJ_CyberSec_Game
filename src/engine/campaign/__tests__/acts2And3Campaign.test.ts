// src/engine/campaign/__tests__/acts2And3Campaign.test.ts
import { describe, it, expect } from 'vitest';
import { ACT_2_CHAPTERS } from '../../../data/campaign/act2';
import { ACT_3_CHAPTERS } from '../../../data/campaign/act3';
import { SkeletonBuilder } from '../../skeleton';
import { SkeletonValidator } from '../../validator';

describe('Stage 5: Acts 2 & 3 Campaign Chapters (Chapters 5–12)', () => {
  const allActs2And3 = [...ACT_2_CHAPTERS, ...ACT_3_CHAPTERS];

  it('contains exactly 8 chapters numbered 5 through 12', () => {
    expect(ACT_2_CHAPTERS.length).toBe(4);
    expect(ACT_3_CHAPTERS.length).toBe(4);
    expect(allActs2And3.length).toBe(8);

    allActs2And3.forEach((ch, idx) => {
      expect(ch.number).toBe(idx + 5);
      expect(ch.title.length).toBeGreaterThan(0);
      expect(ch.targetCompany.length).toBeGreaterThan(0);
      expect(ch.crownJewel.length).toBeGreaterThan(0);
      expect(ch.seed.length).toBeGreaterThan(0);
      expect(ch.parTimeSeconds).toBeGreaterThan(0);
      expect(ch.rewards.credits).toBeGreaterThan(0);
      expect(ch.rewards.rep).toBeGreaterThan(0);
      expect(ch.rewards.xp).toBeGreaterThan(0);
    });
  });

  it('enforces non-blocking word count constraint (<= 25 words per story beat)', () => {
    allActs2And3.forEach(ch => {
      ch.storyBeats.forEach(beat => {
        const words = beat.message.trim().split(/\s+/);
        expect(words.length).toBeLessThanOrEqual(25);
      });
    });
  });

  it('generates 100% valid, solvable skeletons offline for all Act 2 and 3 seeds', () => {
    allActs2And3.forEach(ch => {
      const skeleton = SkeletonBuilder.build(ch.seed, ch.tier);
      const validation = SkeletonValidator.validate(skeleton);

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toEqual([]);
      expect(Object.keys(skeleton.hosts).length).toBeGreaterThanOrEqual(2);
      expect(skeleton.objectives.length).toBeGreaterThanOrEqual(1);
    });
  });

  it('correctly flags unique set-piece mechanics on Chapters 11 and 12', () => {
    const ch11 = ACT_3_CHAPTERS.find(c => c.number === 11);
    const ch12 = ACT_3_CHAPTERS.find(c => c.number === 12);

    expect(ch11?.specialMechanic).toBe('loa_puzzle');
    expect(ch12?.specialMechanic).toBe('scope_enforcer');
    expect(ch12?.requiredRigTier).toBe(4); // Tier 4 Checkpoint
  });
});
