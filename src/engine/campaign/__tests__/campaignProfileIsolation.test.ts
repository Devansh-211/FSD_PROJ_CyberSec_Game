import { describe, it, expect, beforeEach } from 'vitest';
import { useCampaignStore } from '../../../store/campaignStore';

const storage: Record<string, string> = {};
const mockLocalStorage = {
  getItem: (k: string) => storage[k] ?? null,
  setItem: (k: string, v: string) => { storage[k] = v; },
  removeItem: (k: string) => { delete storage[k]; },
  clear: () => {
    for (const key of Object.keys(storage)) {
      delete storage[key];
    }
  },
};

describe('Profile-Isolated Campaign Progression', () => {
  beforeEach(() => {
    (globalThis as any).window = globalThis;
    (globalThis as any).localStorage = mockLocalStorage;
    mockLocalStorage.clear();
  });

  it('isolates completed chapters and unlock progression between different profiles', () => {
    const profileA = 'prof_alice_001';
    const profileB = 'prof_bob_002';

    // 1. Initialize Profile A and complete Chapter 1
    useCampaignStore.getState().initializeForProfile(profileA);
    expect(useCampaignStore.getState().unlockedChapter).toBe(1);
    expect(Object.keys(useCampaignStore.getState().completedChapters)).toHaveLength(0);

    useCampaignStore.getState().completeChapter(1, 95, 240);
    expect(useCampaignStore.getState().unlockedChapter).toBe(2);
    expect(useCampaignStore.getState().completedChapters[1]).toBeDefined();
    expect(useCampaignStore.getState().completedChapters[1].medal).toBe('gold');

    // 2. Switch to Profile B - should be clean slate (Chapter 1 unlocked, 0 completed)
    useCampaignStore.getState().initializeForProfile(profileB);
    expect(useCampaignStore.getState().unlockedChapter).toBe(1);
    expect(Object.keys(useCampaignStore.getState().completedChapters)).toHaveLength(0);
    expect(useCampaignStore.getState().isChapterUnlocked(2)).toBe(false);

    // 3. Profile B completes Chapter 1 and Chapter 2
    useCampaignStore.getState().completeChapter(1, 80, 300);
    useCampaignStore.getState().completeChapter(2, 85, 310);
    expect(useCampaignStore.getState().unlockedChapter).toBe(3);
    expect(Object.keys(useCampaignStore.getState().completedChapters)).toHaveLength(2);

    // 4. Switch back to Profile A - should still have only Chapter 1 completed and Chapter 2 unlocked
    useCampaignStore.getState().initializeForProfile(profileA);
    expect(useCampaignStore.getState().unlockedChapter).toBe(2);
    expect(Object.keys(useCampaignStore.getState().completedChapters)).toHaveLength(1);
    expect(useCampaignStore.getState().isChapterUnlocked(2)).toBe(true);
    expect(useCampaignStore.getState().isChapterUnlocked(3)).toBe(false);

    // 5. Deleting Profile B does not alter Profile A
    useCampaignStore.getState().deleteProfileCampaign(profileB);
    expect(useCampaignStore.getState().unlockedChapter).toBe(2);
    expect(Object.keys(useCampaignStore.getState().completedChapters)).toHaveLength(1);
  });
});
