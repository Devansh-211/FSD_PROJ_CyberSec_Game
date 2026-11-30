// src/db/database.ts
// Dexie IndexedDB database schema for PHANTOM // OS

import Dexie, { type Table } from 'dexie';
import type {
  ProfileRecord,
  ProgressRecord,
  StatsRecord,
  AchievementRecord,
  ReportRecord,
  OperationState
} from '../engine/types';

export interface OperationRecord {
  id: string;
  profileId: string;
  status: string;
  seed: string;
  startedAt: string;
  title: string;
  targetCompany: string;
}

export interface RunStateRecord {
  operationId: string;
  state: OperationState;
  updatedAt: string;
}

export interface OnboardingMetricRecord {
  id: string;
  lessonId: string;
  timeSpentSeconds: number;
  failedAttempts: number;
  hintUsed: boolean;
  skipped: boolean;
  userRating?: 'clear' | 'confusing';
  timestamp: string;
}

export interface UILayoutRecord {
  id: string;
  profileId: string;
  layoutJSON: any;
  updatedAt: string;
}

export interface DefenseLogRecord {
  id: string;
  scenarioId: string;
  profileId: string;
  title: string;
  client: string;
  threatLevel: string;
  status: 'active' | 'victory' | 'failed';
  mitigationScore: number;
  exfiltratedDataPercent: number;
  elapsedSeconds: number;
  incidentsCount: number;
  resolvedIncidentsCount: number;
  actionsTaken: string[];
  timestamp: string;
  walkthroughAssisted?: boolean;
}

export interface ProfileScopedRecord {
  profileId: string;
  data: any;
  updatedAt: string;
}

export interface SyncQueueItem {
  id?: number;
  profileId: string;
  domain: string;
  payload: any;
  timestamp: string;
}

export class PhantomDB extends Dexie {
  profiles!: Table<ProfileRecord>;
  progress!: Table<ProgressRecord>;
  operations!: Table<OperationRecord>;
  runState!: Table<RunStateRecord>;
  achievements!: Table<AchievementRecord>;
  stats!: Table<StatsRecord>;
  reports!: Table<ReportRecord>;
  onboardingMetrics!: Table<OnboardingMetricRecord>;
  uiLayouts!: Table<UILayoutRecord>;
  defenseLogs!: Table<DefenseLogRecord>;
  rigStates!: Table<ProfileScopedRecord>;
  skillTrees!: Table<ProfileScopedRecord>;
  campaignStates!: Table<ProfileScopedRecord>;
  itAdminStates!: Table<ProfileScopedRecord>;
  dojoProgress!: Table<ProfileScopedRecord>;
  notes!: Table<ProfileScopedRecord>;
  syncQueue!: Table<SyncQueueItem>;

  constructor() {
    super('PhantomOS_DB');
    this.version(1).stores({
      profiles: 'id, handle, lastPlayed',
      progress: 'profileId',
      operations: 'id, profileId, status, seed, startedAt',
      runState: 'operationId',
      achievements: 'id, profileId, unlockedAt',
      stats: 'profileId',
      reports: 'id, profileId, operationId, createdAt',
    });
    this.version(2).stores({
      onboardingMetrics: 'id, lessonId, timestamp',
    });
    this.version(3).stores({
      uiLayouts: 'id, profileId, updatedAt',
    });
    this.version(4).stores({
      defenseLogs: 'id, scenarioId, profileId, timestamp, status'
    });
    this.version(5).stores({
      rigStates: 'profileId',
      skillTrees: 'profileId',
      campaignStates: 'profileId',
      itAdminStates: 'profileId',
      dojoProgress: 'profileId',
      notes: 'profileId',
      syncQueue: '++id, profileId, domain, timestamp',
    });
  }
}

export const db = new PhantomDB();
