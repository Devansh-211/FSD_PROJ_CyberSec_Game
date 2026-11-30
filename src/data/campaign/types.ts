// src/data/campaign/types.ts
// Data types for the 20-Chapter Linear Campaign and Non-Blocking Story Engine

export type CampaignAct = 1 | 2 | 3 | 4 | 5;

export type StoryBeatTrigger =
  | 'on_start'
  | 'on_foothold'
  | 'on_cred'
  | 'on_pivot'
  | 'on_alert'
  | 'on_complete';

export type StoryBeatChannel = 'radio' | 'terminal' | 'soc' | 'chat';

export interface StoryBeat {
  id: string;
  trigger: StoryBeatTrigger;
  speaker: string;
  message: string; // Non-blocking, <= 25 words
  channel: StoryBeatChannel;
  durationMs?: number; // <= 20000ms
}

export type SpecialMechanicType =
  | 'none'
  | 'loa_puzzle'
  | 'scope_enforcer'
  | 'blue_team_stage1'
  | 'blue_team_stage2'
  | 'final_report';

export interface CampaignChapter {
  id: string;
  number: number; // 1 to 20
  act: CampaignAct;
  title: string;
  subtitle: string;
  targetCompany: string;
  industry: string;
  tier: 1 | 2 | 3 | 4 | 5;
  requiredRigTier: number;
  briefing: string;
  crownJewel: string;
  parTimeSeconds: number;
  rewards: {
    credits: number;
    rep: number;
    xp: number;
  };
  seed: string; // Deterministic offline seed (Gemini OFF)
  teachingGoal: string;
  storyBeats: StoryBeat[];
  specialMechanic?: SpecialMechanicType;
}

export interface ChapterProgress {
  chapterId: string;
  chapterNumber: number;
  completed: boolean;
  completedAt?: string;
  score: number;
  medal?: 'gold' | 'silver' | 'bronze';
  timeTakenSeconds: number;
}
