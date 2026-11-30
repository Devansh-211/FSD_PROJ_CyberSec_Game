// src/db/persistence.ts
// Persistence management, export/import, and autosave helpers

import { db, type OperationRecord, type RunStateRecord, type DefenseLogRecord } from './database';
import type {
  ProfileRecord,
  ProgressRecord,
  StatsRecord,
  AchievementRecord,
  ReportRecord,
  OperationState
} from '../engine/types';

/**
 * Computes CRC32 checksum for export integrity
 */
export function crc32(str: string): string {
  let crc = 0 ^ (-1);
  for (let i = 0; i < str.length; i++) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ str.charCodeAt(i)) & 0xFF];
  }
  return ((crc ^ (-1)) >>> 0).toString(16).padStart(8, '0');
}

// Pre-computed CRC table
const crcTable = (() => {
  let c: number;
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) {
      c = ((c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1));
    }
    table[n] = c;
  }
  return table;
})();

export interface ExportPayload {
  version: number;
  exportedAt: string;
  checksum: string;
  data: {
    profile: ProfileRecord;
    progress?: ProgressRecord;
    stats?: StatsRecord;
    achievements: AchievementRecord[];
    reports: ReportRecord[];
    defenseLogs?: DefenseLogRecord[];
  };
}

import { hashPasscode, generateSalt } from '../engine/auth';

/**
 * Creates a brand new player profile
 */
export async function createNewProfile(
  handle: string,
  avatar: string = 'specter',
  passcode?: string
): Promise<ProfileRecord> {
  const profileId = `prof_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();

  let salt: string | undefined;
  let pinHash: string | undefined;
  let isProtected = false;

  if (passcode && passcode.trim().length > 0) {
    salt = generateSalt();
    pinHash = await hashPasscode(passcode.trim(), salt);
    isProtected = true;
  }

  const profile: ProfileRecord = {
    id: profileId,
    handle,
    avatar,
    rank: 'Trainee',
    xp: 0,
    credits: 500, // starting stipends
    rep: 10,
    createdAt: now,
    lastPlayed: now,
    hasSeenSafetyNotice: false,
    unlockedSkills: ['recon_efficient', 'nmap_basic', 'hashcat_basic'],
    arsenal: ['basic_terminal'],
    salt,
    pinHash,
    isProtected,
  };

  const progress: ProgressRecord = {
    profileId,
    completedOperations: [],
    totalPlayTimeSeconds: 0,
    unlockedAchievements: [],
    highestRank: 'Trainee',
  };

  const stats: StatsRecord = {
    profileId,
    operationsCompleted: 0,
    operationsFailed: 0,
    hostsCompromised: 0,
    credentialsCracked: 0,
    objectivesCompleted: 0,
    timesBurned: 0,
    stealthCompletions: 0,
  };

  await db.transaction('rw', [db.profiles, db.progress, db.stats], async () => {
    await db.profiles.add(profile);
    await db.progress.add(progress);
    await db.stats.add(stats);
  });

  return profile;
}

/**
 * Saves or updates active operation run-state in IndexedDB
 */
export async function saveActiveOperationState(state: OperationState): Promise<void> {
  try {
    const runRecord: RunStateRecord = {
      operationId: state.id,
      state,
      updatedAt: new Date().toISOString(),
    };

    const opRecord: OperationRecord = {
      id: state.id,
      profileId: state.profileId,
      status: state.status,
      seed: state.seed,
      startedAt: state.startedAt,
      title: state.title,
      targetCompany: state.targetCompany,
    };

    await db.transaction('rw', [db.operations, db.runState], async () => {
      await db.operations.put(opRecord);
      await db.runState.put(runRecord);
    });
  } catch {
    // Gracefully ignore when running in environments without IndexedDB (e.g. headless node tests)
  }
}

/**
 * Retrieves saved operation state for resume
 */
export async function loadActiveOperationState(operationId: string): Promise<OperationState | null> {
  if (!operationId || typeof operationId !== 'string') return null;
  try {
    const record = await db.runState.get(operationId);
    return record ? record.state : null;
  } catch {
    return null;
  }
}

/**
 * Removes active operation state upon completion or abort
 */
export async function removeActiveOperationState(operationId: string): Promise<void> {
  await db.runState.delete(operationId);
}

/**
 * Saves a completed penetration test report record
 */
export async function saveReport(report: ReportRecord): Promise<void> {
  await db.reports.put(report);
}

/**
 * Retrieves past penetration test reports for a profile
 */
export async function getReportsForProfile(profileId: string): Promise<ReportRecord[]> {
  return await db.reports.where('profileId').equals(profileId).reverse().sortBy('createdAt');
}

/**
 * Saves a completed Blue Team defense incident response log record
 */
export async function saveDefenseScenarioLog(log: DefenseLogRecord): Promise<void> {
  try {
    await db.defenseLogs.put(log);
  } catch {
    // Gracefully ignore when running in environments without IndexedDB
  }
}

/**
 * Retrieves past defense incident response logs for a profile
 */
export async function getDefenseLogsForProfile(profileId: string): Promise<DefenseLogRecord[]> {
  if (!profileId || typeof profileId !== 'string') return [];
  return await db.defenseLogs.where('profileId').equals(profileId).reverse().sortBy('timestamp');
}

/**
 * Exports profile data to JSON format with CRC32 integrity check
 */
export async function exportProfileData(profileId: string): Promise<string> {
  const profile = await db.profiles.get(profileId);
  if (!profile) throw new Error('Profile not found');

  const progress = await db.progress.get(profileId);
  const stats = await db.stats.get(profileId);
  const achievements = await db.achievements.where('profileId').equals(profileId).toArray();
  const reports = await db.reports.where('profileId').equals(profileId).toArray();
  const defenseLogs = await db.defenseLogs.where('profileId').equals(profileId).toArray();

  const dataPayload = {
    profile,
    progress,
    stats,
    achievements,
    reports,
    defenseLogs,
  };

  const payloadString = JSON.stringify(dataPayload);
  const checksum = crc32(payloadString);

  const fullExport: ExportPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    checksum,
    data: dataPayload,
  };

  return JSON.stringify(fullExport, null, 2);
}

/**
 * Validates and imports profile data
 */
export async function importProfileData(jsonString: string): Promise<ProfileRecord> {
  if (!jsonString || typeof jsonString !== 'string') {
    throw new Error('Invalid backup file format');
  }
  let parsed: ExportPayload;
  try {
    parsed = JSON.parse(jsonString) as ExportPayload;
  } catch {
    throw new Error('Invalid backup file format');
  }
  if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object' || !parsed.checksum || typeof parsed.checksum !== 'string') {
    throw new Error('Invalid backup file format');
  }

  const expectedChecksum = crc32(JSON.stringify(parsed.data));
  if (expectedChecksum !== parsed.checksum) {
    throw new Error('Backup integrity validation failed (CRC32 mismatch)');
  }

  const { profile, progress, stats, achievements, reports, defenseLogs } = parsed.data;

  await db.transaction('rw', [db.profiles, db.progress, db.stats, db.achievements, db.reports, db.defenseLogs], async () => {
    await db.profiles.put(profile);
    if (progress) await db.progress.put(progress);
    if (stats) await db.stats.put(stats);
    if (achievements?.length) {
      for (const a of achievements) await db.achievements.put(a);
    }
    if (reports?.length) {
      for (const r of reports) await db.reports.put(r);
    }
    if (defenseLogs?.length) {
      for (const d of defenseLogs) await db.defenseLogs.put(d);
    }
  });

  return profile;
}

/**
 * Saves profile-scoped state domain (e.g. rig, skillTree, campaign, itAdmin, dojo, notes) to Dexie and syncs to cloud if online
 */
export async function saveProfileDomainState(
  profileId: string,
  domain: 'rig' | 'skillTree' | 'campaign' | 'itAdmin' | 'dojo' | 'notes' | 'uiLayout',
  data: any
): Promise<void> {
  if (!profileId) return;
  const now = new Date().toISOString();
  try {
    const tableMap: Record<string, any> = {
      rig: db.rigStates,
      skillTree: db.skillTrees,
      campaign: db.campaignStates,
      itAdmin: db.itAdminStates,
      dojo: db.dojoProgress,
      notes: db.notes,
      uiLayout: db.uiLayouts,
    };

    const targetTable = tableMap[domain];
    if (targetTable) {
      await targetTable.put({
        profileId,
        data,
        updatedAt: now,
      });
    }

    // Enqueue for cloud synchronization (write-ahead sync log)
    if (db.syncQueue) {
      await db.syncQueue.add({
        profileId,
        domain,
        payload: data,
        timestamp: now,
      }).catch(() => {});
    }

    // Flush immediately if in browser and network is reachable
    if (typeof window !== 'undefined' && navigator.onLine) {
      flushSyncQueue(profileId).catch(() => {});
    }
  } catch {
    // Non-blocking in headless test runners
  }
}

/**
 * Loads profile-scoped state domain from Dexie
 */
export async function loadProfileDomainState<T = any>(
  profileId: string,
  domain: 'rig' | 'skillTree' | 'campaign' | 'itAdmin' | 'dojo' | 'notes' | 'uiLayout'
): Promise<T | null> {
  if (!profileId) return null;
  try {
    const tableMap: Record<string, any> = {
      rig: db.rigStates,
      skillTree: db.skillTrees,
      campaign: db.campaignStates,
      itAdmin: db.itAdminStates,
      dojo: db.dojoProgress,
      notes: db.notes,
      uiLayout: db.uiLayouts,
    };

    const targetTable = tableMap[domain];
    if (targetTable) {
      const record = await targetTable.get(profileId);
      return record ? record.data : null;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Flushes pending sync items from IndexedDB to the Vercel Postgres API
 */
export async function flushSyncQueue(profileId: string): Promise<void> {
  if (!profileId || typeof window === 'undefined' || !navigator.onLine || !db.syncQueue) return;
  try {
    const items = await db.syncQueue.where('profileId').equals(profileId).toArray();
    for (const item of items) {
      if (!item.id) continue;
      const res = await fetch(`/api/state/${item.domain}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.payload),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        await db.syncQueue.delete(item.id);
      }
    }
  } catch {
    // Ignore transient network errors
  }
}

