// src/engine/campaign/__tests__/act1Campaign.test.ts
import { describe, it, expect } from 'vitest';
import { ACT_1_CHAPTERS } from '../../../data/campaign/act1';
import { SkeletonBuilder } from '../../skeleton';
import { SkeletonValidator } from '../../validator';
import { useCampaignStore } from '../../../store/campaignStore';

describe('Act 1 Campaign Vertical Slice (Stage 3)', () => {
  it('contains all 4 Act 1 chapters with complete metadata', () => {
    expect(ACT_1_CHAPTERS.length).toBe(4);

    ACT_1_CHAPTERS.forEach((ch, idx) => {
      expect(ch.number).toBe(idx + 1);
      expect(ch.act).toBe(1);
      expect(ch.title.length).toBeGreaterThan(0);
      expect(ch.targetCompany.length).toBeGreaterThan(0);
      expect(ch.crownJewel.length).toBeGreaterThan(0);
      expect(ch.seed.length).toBeGreaterThan(0);
      expect(ch.parTimeSeconds).toBeGreaterThan(0);
      expect(ch.rewards.credits).toBeGreaterThan(0);
      expect(ch.rewards.xp).toBeGreaterThan(0);
    });
  });

  it('enforces word count limit (<= 25 words per story beat message)', () => {
    ACT_1_CHAPTERS.forEach(ch => {
      ch.storyBeats.forEach(beat => {
        const words = beat.message.trim().split(/\s+/);
        expect(words.length).toBeLessThanOrEqual(25);
      });
    });
  });

  it('generates 100% valid, solvable skeletons offline for all Act 1 seeds', () => {
    ACT_1_CHAPTERS.forEach(ch => {
      const skeleton = SkeletonBuilder.build(ch.seed, ch.tier);
      const validation = SkeletonValidator.validate(skeleton);

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toEqual([]);
      expect(Object.keys(skeleton.hosts).length).toBeGreaterThanOrEqual(2);
      expect(skeleton.objectives.length).toBeGreaterThanOrEqual(1);
    });
  });

  it('enforces strict linear progression in campaignStore', () => {
    useCampaignStore.getState().resetCampaign();

    const store = useCampaignStore.getState();
    expect(store.unlockedChapter).toBe(1);
    expect(store.isChapterUnlocked(1)).toBe(true);
    expect(store.isChapterUnlocked(2)).toBe(false);
    expect(store.isChapterUnlocked(3)).toBe(false);

    // Complete Chapter 1
    useCampaignStore.getState().completeChapter(1, 95, 320);

    const updated1 = useCampaignStore.getState();
    expect(updated1.unlockedChapter).toBe(2);
    expect(updated1.isChapterUnlocked(1)).toBe(true);
    expect(updated1.isChapterUnlocked(2)).toBe(true);
    expect(updated1.isChapterUnlocked(3)).toBe(false);
    expect(updated1.completedChapters[1].medal).toBe('gold');

    // Complete Chapter 2
    useCampaignStore.getState().completeChapter(2, 80, 410);

    const updated2 = useCampaignStore.getState();
    expect(updated2.unlockedChapter).toBe(3);
    expect(updated2.isChapterUnlocked(3)).toBe(true);
    expect(updated2.completedChapters[2].medal).toBe('silver');
  });

  it('triggers and auto-dismisses story beats in campaignStore', () => {
    useCampaignStore.getState().resetCampaign();
    useCampaignStore.getState().setActiveChapter(1);

    useCampaignStore.getState().triggerStoryBeat('on_start');
    const beat = useCampaignStore.getState().activeStoryBeat;

    expect(beat).not.toBeNull();
    expect(beat?.speaker).toBe('Wren');
    expect(beat?.message).toContain('Start simple');

    // Dismiss
    useCampaignStore.getState().dismissStoryBeat();
    expect(useCampaignStore.getState().activeStoryBeat).toBeNull();
  });
});
