// src/data/campaign/index.ts
// Central registry for Campaign Chapters across all 5 Acts

import type { CampaignChapter } from './types';
import { ACT_1_CHAPTERS } from './act1';
import { ACT_2_CHAPTERS } from './act2';
import { ACT_3_CHAPTERS } from './act3';
import { ACT_4_CHAPTERS } from './act4';
import { ACT_5_CHAPTERS } from './act5';

export * from './types';
export * from './act1';
export * from './act2';
export * from './act3';
export * from './act4';
export * from './act5';
export * from './municipalPack';

export const ALL_CHAPTERS: CampaignChapter[] = [
  ...ACT_1_CHAPTERS,
  ...ACT_2_CHAPTERS,
  ...ACT_3_CHAPTERS,
  ...ACT_4_CHAPTERS,
  ...ACT_5_CHAPTERS,
];

export function getChapterByNumber(num: number): CampaignChapter | undefined {
  return ALL_CHAPTERS.find(ch => ch.number === num);
}

export function getChaptersForAct(act: number): CampaignChapter[] {
  return ALL_CHAPTERS.filter(ch => ch.act === act);
}

export function getRequiredTierForAct(act: number): number {
  switch (act) {
    case 1: return 1;
    case 2: return 2;
    case 3: return 3;
    case 4: return 4;
    case 5: return 5;
    default: return 1;
  }
}
