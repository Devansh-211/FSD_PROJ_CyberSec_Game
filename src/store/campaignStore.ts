// src/store/campaignStore.ts
// Zustand store for Campaign progression, linear unlocks, and StoryBeat broadcasts
// Isolated per player profile to ensure clean multi-profile progression

import { create } from 'zustand';
import type { StoryBeat, ChapterProgress, StoryBeatTrigger } from '../data/campaign/types';
import { getChapterByNumber } from '../data/campaign';

const LEGACY_STORAGE_KEY = 'phantom_campaign_state';

function getStorageKey(profileId?: string | null): string {
  if (profileId && profileId.trim().length > 0) {
    return `phantom_campaign_state_${profileId}`;
  }
  return 'phantom_campaign_state_default';
}

interface CampaignStoreState {
  activeProfileId: string | null;
  unlockedChapter: number; // Highest chapter index accessible (1-20)
  activeChapterNumber: number | null;
  completedChapters: Record<number, ChapterProgress>;
  activeStoryBeat: StoryBeat | null;
  dismissTimer: ReturnType<typeof setTimeout> | null;

  // Actions
  initializeForProfile: (profileId: string) => void;
  deleteProfileCampaign: (profileId: string) => void;
  isChapterUnlocked: (chapterNum: number) => boolean;
  setActiveChapter: (chapterNum: number | null) => void;
  triggerStoryBeat: (trigger: StoryBeatTrigger, chapterNum?: number) => void;
  dismissStoryBeat: () => void;
  completeChapter: (chapterNum: number, score: number, timeTakenSeconds: number) => void;
  resetCampaign: () => void;
}

function loadSavedState(profileId?: string | null): { unlocked: number; completed: Record<number, ChapterProgress> } {
  if (typeof window === 'undefined') return { unlocked: 1, completed: {} };
  try {
    const key = getStorageKey(profileId);
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        unlocked: typeof parsed.unlocked === 'number' ? parsed.unlocked : 1,
        completed: parsed.completed || {},
      };
    }

    // Check if there is legacy state to migrate (only if unassigned or default)
    if (!profileId || profileId === 'default') {
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw);
        return {
          unlocked: typeof parsed.unlocked === 'number' ? parsed.unlocked : 1,
          completed: parsed.completed || {},
        };
      }
    }

    return { unlocked: 1, completed: {} };
  } catch {
    return { unlocked: 1, completed: {} };
  }
}

function saveState(profileId: string | null, unlocked: number, completed: Record<number, ChapterProgress>) {
  if (typeof window === 'undefined') return;
  try {
    const key = getStorageKey(profileId);
    localStorage.setItem(key, JSON.stringify({ unlocked, completed }));
  } catch {
    // Ignore storage errors in non-browser environments
  }
}

const initial = loadSavedState(null);

export const useCampaignStore = create<CampaignStoreState>((set, get) => ({
  activeProfileId: null,
  unlockedChapter: initial.unlocked,
  activeChapterNumber: null,
  completedChapters: initial.completed,
  activeStoryBeat: null,
  dismissTimer: null,

  initializeForProfile: (profileId: string) => {
    if (!profileId) return;
    const key = getStorageKey(profileId);
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        set({
          activeProfileId: profileId,
          unlockedChapter: typeof parsed.unlocked === 'number' ? parsed.unlocked : 1,
          completedChapters: parsed.completed || {},
          activeChapterNumber: null,
        });
        return;
      }

      // Check legacy migration for the very first profile only
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw && !localStorage.getItem('phantom_campaign_migrated')) {
        const parsed = JSON.parse(legacyRaw);
        localStorage.setItem('phantom_campaign_migrated', profileId);
        saveState(profileId, parsed.unlocked || 1, parsed.completed || {});
        set({
          activeProfileId: profileId,
          unlockedChapter: typeof parsed.unlocked === 'number' ? parsed.unlocked : 1,
          completedChapters: parsed.completed || {},
          activeChapterNumber: null,
        });
        return;
      }

      // Brand new or clean profile: starts at chapter 1 with no completed chapters
      set({
        activeProfileId: profileId,
        unlockedChapter: 1,
        completedChapters: {},
        activeChapterNumber: null,
      });
    } catch {
      set({
        activeProfileId: profileId,
        unlockedChapter: 1,
        completedChapters: {},
        activeChapterNumber: null,
      });
    }
  },

  deleteProfileCampaign: (profileId: string) => {
    if (typeof window === 'undefined' || !profileId) return;
    try {
      localStorage.removeItem(getStorageKey(profileId));
    } catch {
      // Ignore
    }
    if (get().activeProfileId === profileId) {
      set({
        activeProfileId: null,
        unlockedChapter: 1,
        completedChapters: {},
        activeChapterNumber: null,
      });
    }
  },

  isChapterUnlocked: (chapterNum: number) => {
    return chapterNum <= get().unlockedChapter;
  },

  setActiveChapter: (chapterNum: number | null) => {
    set({ activeChapterNumber: chapterNum });
  },

  triggerStoryBeat: (trigger: StoryBeatTrigger, chapterNum?: number) => {
    const targetChapterNum = chapterNum ?? get().activeChapterNumber;
    if (!targetChapterNum) return;

    const chapter = getChapterByNumber(targetChapterNum);
    if (!chapter) return;

    const beat = chapter.storyBeats.find(b => b.trigger === trigger);
    if (!beat) return;

    // Clear any pending timer
    const prevTimer = get().dismissTimer;
    if (prevTimer) clearTimeout(prevTimer);

    const duration = Math.min(20000, beat.durationMs || 8000);
    const timer = setTimeout(() => {
      get().dismissStoryBeat();
    }, duration);

    set({ activeStoryBeat: beat, dismissTimer: timer });
  },

  dismissStoryBeat: () => {
    const prevTimer = get().dismissTimer;
    if (prevTimer) clearTimeout(prevTimer);
    set({ activeStoryBeat: null, dismissTimer: null });
  },

  completeChapter: (chapterNum: number, score: number, timeTakenSeconds: number) => {
    const currentCompleted = { ...get().completedChapters };
    const currentUnlocked = get().unlockedChapter;
    const profileId = get().activeProfileId;

    const medal: 'gold' | 'silver' | 'bronze' =
      score >= 90 ? 'gold' : score >= 75 ? 'silver' : 'bronze';

    currentCompleted[chapterNum] = {
      chapterId: `ch${String(chapterNum).padStart(2, '0')}`,
      chapterNumber: chapterNum,
      completed: true,
      completedAt: new Date().toISOString(),
      score,
      medal,
      timeTakenSeconds,
    };

    const nextUnlocked = Math.max(currentUnlocked, Math.min(20, chapterNum + 1));

    saveState(profileId, nextUnlocked, currentCompleted);
    set({
      completedChapters: currentCompleted,
      unlockedChapter: nextUnlocked,
      activeChapterNumber: null,
    });
  },

  resetCampaign: () => {
    const profileId = get().activeProfileId;
    saveState(profileId, 1, {});
    set({
      unlockedChapter: 1,
      activeChapterNumber: null,
      completedChapters: {},
      activeStoryBeat: null,
    });
  },
}));

