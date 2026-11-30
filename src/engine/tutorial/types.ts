// src/engine/tutorial/types.ts
// Data Models for Tutorial Micro-Lessons & Progression (B13)

export type LessonStatus = 'pending' | 'active' | 'done' | 'skipped';

export interface AcceptRule {
  commandRegex?: string | RegExp;
  predicate?: (cmd: string, state: any) => boolean;
}

export interface FailHint {
  match: string;
  message: string;
  tryItCommand?: string;
}

export interface QuizQuestion {
  question: string;
  options: { id: string; text: string; isCorrect: boolean; explanation: string }[];
}

export interface Lesson {
  id: string;
  order: number;
  title: string;
  goalPlain: string;
  intent: string;
  analogy: string;
  concept: string;
  spotlight?: { target: string; shape: 'ring' | 'box'; dimBackground: boolean };
  tryIt?: { command: string; label: string };
  acceptPatterns: AcceptRule[];
  meaning: string;
  explainMore?: string;
  failHints: FailHint[];
  unlocks?: string[];
  reward?: { xp: number; achievementId?: string };
  maxDetection?: number;
  quiz?: QuizQuestion;
}

export interface TutorialState {
  currentLessonIndex: number;
  lessonProgress: Record<string, LessonStatus>;
  activeSpotlight?: string;
  guidanceLevel: 'hand_holding' | 'balanced' | 'minimal' | 'off';
  hasSeenMentalModel: boolean;
}
