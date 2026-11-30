// src/db/__tests__/persistence_defense.test.ts
// Test suite for Dexie v4 schema, DefenseLogRecord persistence, export/import with defense logs, and runState autosave
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, type DefenseLogRecord } from '../database';
import {
  saveDefenseScenarioLog,
  getDefenseLogsForProfile,
  exportProfileData,
  importProfileData,
  saveActiveOperationState,
  loadActiveOperationState,
  removeActiveOperationState,
  createNewProfile,
} from '../persistence';
import type { OperationState } from '../../engine/types';

describe('Dexie v4 Defense Persistence & RunState Autosave', () => {
  beforeEach(async () => {
    await db.defenseLogs.clear();
    await db.runState.clear();
    await db.operations.clear();
    await db.profiles.clear();
    await db.progress.clear();
    await db.stats.clear();
    await db.achievements.clear();
    await db.reports.clear();
  });

  it('declares defenseLogs table in Dexie schema v4', () => {
    expect(db.defenseLogs).toBeDefined();
    expect(db.verno).toBeGreaterThanOrEqual(4);
    const tableNames = db.tables.map(t => t.name);
    expect(tableNames).toContain('defenseLogs');
  });

  it('saves and retrieves defense scenario logs for a specific profile', async () => {
    const log1: DefenseLogRecord = {
      id: 'def_log_001',
      scenarioId: 'def_scenario_01',
      profileId: 'prof_specter_01',
      title: 'OPERATION NIGHTWATCH // PERIMETER INTRUSION',
      client: 'Apex Financial Holdings',
      threatLevel: 'contained',
      status: 'victory',
      mitigationScore: 5850,
      exfiltratedDataPercent: 14.5,
      elapsedSeconds: 125,
      incidentsCount: 5,
      resolvedIncidentsCount: 5,
      actionsTaken: ['block 198.51.100.42', 'patch CVE-2024-4110', 'isolate web_portal'],
      timestamp: '2026-11-24T08:00:00.000Z',
    };

    const log2: DefenseLogRecord = {
      id: 'def_log_002',
      scenarioId: 'def_scenario_02',
      profileId: 'prof_specter_01',
      title: 'OPERATION AEGIS // RANSOMWARE OUTBREAK',
      client: 'Vanguard Industrial Robotics',
      threatLevel: 'contained',
      status: 'victory',
      mitigationScore: 6200,
      exfiltratedDataPercent: 22.0,
      elapsedSeconds: 180,
      incidentsCount: 5,
      resolvedIncidentsCount: 5,
      actionsTaken: ['isolate jumpbox', 'kill 4821', 'revoke admin_legacy'],
      timestamp: '2026-11-24T08:30:00.000Z',
    };

    const otherProfileLog: DefenseLogRecord = {
      id: 'def_log_003',
      scenarioId: 'def_scenario_01',
      profileId: 'prof_other_99',
      title: 'OPERATION NIGHTWATCH',
      client: 'Apex Financial Holdings',
      threatLevel: 'compromised',
      status: 'failed',
      mitigationScore: 1200,
      exfiltratedDataPercent: 100,
      elapsedSeconds: 240,
      incidentsCount: 5,
      resolvedIncidentsCount: 2,
      actionsTaken: ['block 198.51.100.42'],
      timestamp: '2026-11-24T09:00:00.000Z',
    };

    await saveDefenseScenarioLog(log1);
    await saveDefenseScenarioLog(log2);
    await saveDefenseScenarioLog(otherProfileLog);

    const specterLogs = await getDefenseLogsForProfile('prof_specter_01');
    expect(specterLogs.length).toBe(2);
    // Should be ordered by timestamp descending
    expect(specterLogs[0].id).toBe('def_log_002');
    expect(specterLogs[1].id).toBe('def_log_001');
    expect(specterLogs[0].mitigationScore).toBe(6200);
    expect(specterLogs[0].status).toBe('victory');
    expect(specterLogs[0].actionsTaken).toContain('isolate jumpbox');

    const otherLogs = await getDefenseLogsForProfile('prof_other_99');
    expect(otherLogs.length).toBe(1);
    expect(otherLogs[0].status).toBe('failed');
    expect(otherLogs[0].exfiltratedDataPercent).toBe(100);

    const emptyLogs = await getDefenseLogsForProfile('prof_non_existent');
    expect(emptyLogs.length).toBe(0);
  });

  it('exports and imports profile data including defense logs with CRC32 integrity check', async () => {
    const profile = await createNewProfile('SpecterDefense', 'specter');
    const profileId = profile.id;

    const defenseLog: DefenseLogRecord = {
      id: 'def_log_exp_01',
      scenarioId: 'def_scenario_01',
      profileId,
      title: 'OPERATION NIGHTWATCH // PERIMETER INTRUSION',
      client: 'Apex Financial Holdings',
      threatLevel: 'contained',
      status: 'victory',
      mitigationScore: 5400,
      exfiltratedDataPercent: 12.0,
      elapsedSeconds: 110,
      incidentsCount: 5,
      resolvedIncidentsCount: 5,
      actionsTaken: ['block 198.51.100.42', 'patch CVE-2024-4110'],
      timestamp: new Date().toISOString(),
    };
    await saveDefenseScenarioLog(defenseLog);

    const exportedJson = await exportProfileData(profileId);
    expect(exportedJson).toContain('defenseLogs');
    expect(exportedJson).toContain('def_log_exp_01');
    expect(exportedJson).toContain('Apex Financial Holdings');

    // Clear DB to test import
    await db.defenseLogs.clear();
    await db.profiles.clear();
    expect((await getDefenseLogsForProfile(profileId)).length).toBe(0);

    // Import data
    const importedProfile = await importProfileData(exportedJson);
    expect(importedProfile.id).toBe(profileId);

    const restoredLogs = await getDefenseLogsForProfile(profileId);
    expect(restoredLogs.length).toBe(1);
    expect(restoredLogs[0].id).toBe('def_log_exp_01');
    expect(restoredLogs[0].mitigationScore).toBe(5400);
    expect(restoredLogs[0].status).toBe('victory');
  });

  it('persists and restores active operation runState', async () => {
    const mockOpState: OperationState = {
      id: 'op_mid_persist_01',
      profileId: 'prof_test_mid',
      seed: 'SEED-PERSIST-999',
      title: 'OPERATION CIPHER RUN',
      clientName: 'Cyberdyne Corp',
      targetCompany: 'Cyberdyne Internal',
      industry: 'Defense Contractor',
      difficulty: 2,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 45,
      parTimeSeconds: 500,
      activeHostId: 'host_workstation',
      currentDirectory: '/home/operator',
      detection: {
        network: 5,
        host: 2,
        identity: 0,
        web: 0,
        email: 0,
        overall: 3,
        tier: 'green',
        burnedAssets: [],
        socFeed: [],
      },
      facts: [],
      credentials: [],
      objectives: [
        {
          id: 'obj_foothold',
          description: 'Establish initial foothold',
          isCompleted: false,
          isCrownJewel: false,
          category: 'initial_access',
          xpReward: 100,
          creditReward: 150,
        }
      ],
      hosts: {
        'host_workstation': {
          id: 'host_workstation',
          hostname: 'workstation.local',
          ip: '10.0.1.10',
          os: 'Linux',
          subnet: '10.0.1.0/24',
          status: 'compromised',
          compromiseLevel: 'user',
          isPivoted: false,
          services: [],
          files: {},
        },
        'host_target': {
          id: 'host_target',
          hostname: 'srv01.target.internal',
          ip: '10.0.1.25',
          os: 'Linux',
          subnet: '10.0.1.0/24',
          status: 'discovered',
          compromiseLevel: 'none',
          isPivoted: false,
          services: [{ port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH', state: 'open' }],
          files: {},
        }
      }
    };

    // 1. Initial save
    await saveActiveOperationState(mockOpState);
    let loaded = await loadActiveOperationState('op_mid_persist_01');
    expect(loaded).not.toBeNull();
    expect(loaded?.hosts['host_target'].status).toBe('discovered');
    expect(loaded?.objectives[0].isCompleted).toBe(false);

    // 2. Mid-operation compromise update
    mockOpState.hosts['host_target'] = {
      ...mockOpState.hosts['host_target'],
      status: 'admin_access',
      compromiseLevel: 'root',
    };
    await saveActiveOperationState(mockOpState);

    loaded = await loadActiveOperationState('op_mid_persist_01');
    expect(loaded?.hosts['host_target'].status).toBe('admin_access');
    expect(loaded?.hosts['host_target'].compromiseLevel).toBe('root');

    // 3. Mid-operation objective completion update
    mockOpState.objectives[0].isCompleted = true;
    await saveActiveOperationState(mockOpState);

    loaded = await loadActiveOperationState('op_mid_persist_01');
    expect(loaded?.objectives[0].isCompleted).toBe(true);

    // 4. Remove on completion
    await removeActiveOperationState('op_mid_persist_01');
    loaded = await loadActiveOperationState('op_mid_persist_01');
    expect(loaded).toBeNull();
  });

  it('defensively handles null, undefined, empty, or non-string operationId in loadActiveOperationState', async () => {
    const nullResult = await loadActiveOperationState(null as any);
    expect(nullResult).toBeNull();

    const undefResult = await loadActiveOperationState(undefined as any);
    expect(undefResult).toBeNull();

    const emptyResult = await loadActiveOperationState('');
    expect(emptyResult).toBeNull();

    const numberResult = await loadActiveOperationState(42 as any);
    expect(numberResult).toBeNull();
  });

  it('defensively returns empty array for invalid profileId in getDefenseLogsForProfile', async () => {
    expect(await getDefenseLogsForProfile(null as any)).toEqual([]);
    expect(await getDefenseLogsForProfile(undefined as any)).toEqual([]);
    expect(await getDefenseLogsForProfile('')).toEqual([]);
    expect(await getDefenseLogsForProfile(123 as any)).toEqual([]);
  });

  it('rejects null, non-string, malformed JSON, or incomplete payloads in importProfileData', async () => {
    await expect(importProfileData('null')).rejects.toThrow('Invalid backup file format');
    await expect(importProfileData(null as any)).rejects.toThrow('Invalid backup file format');
    await expect(importProfileData(undefined as any)).rejects.toThrow('Invalid backup file format');
    await expect(importProfileData('not-valid-json')).rejects.toThrow('Invalid backup file format');
    await expect(importProfileData('{}')).rejects.toThrow('Invalid backup file format');
    await expect(importProfileData('{"data":null,"checksum":"12345678"}')).rejects.toThrow('Invalid backup file format');
  });
});
