// src/db/__tests__/profile_isolation_and_sync.test.ts
// Test multi-profile state isolation and offline sync queueing

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../database';
import {
  saveProfileDomainState,
  loadProfileDomainState,
} from '../persistence';

describe('Profile Isolation & Domain Persistence', () => {
  beforeEach(async () => {
    try {
      await db.rigStates?.clear();
      await db.skillTrees?.clear();
      await db.campaignStates?.clear();
      await db.itAdminStates?.clear();
      await db.dojoProgress?.clear();
      await db.syncQueue?.clear();
    } catch {
      // Non-blocking in mock environments
    }
  });

  it('isolates rig state between Profile A and Profile B', async () => {
    const profileA = 'prof_alice_001';
    const profileB = 'prof_bob_002';

    const rigA = { wallet: 5000, currentTier: 3, inventory: [] };
    const rigB = { wallet: 250, currentTier: 1, inventory: [] };

    await saveProfileDomainState(profileA, 'rig', rigA);
    await saveProfileDomainState(profileB, 'rig', rigB);

    const loadedA = await loadProfileDomainState(profileA, 'rig');
    const loadedB = await loadProfileDomainState(profileB, 'rig');

    expect(loadedA).toEqual(rigA);
    expect(loadedB).toEqual(rigB);
    expect(loadedA.wallet).not.toEqual(loadedB.wallet);
  });

  it('isolates skill tree unlocks between profiles', async () => {
    const profileA = 'prof_alice_001';
    const profileB = 'prof_bob_002';

    const skillsA = { unlockedNodeIds: ['recon_fast_scan', 'exploit_buffer_overflow'], skillPoints: 4 };
    const skillsB = { unlockedNodeIds: ['blue_containment_isolate'], skillPoints: 1 };

    await saveProfileDomainState(profileA, 'skillTree', skillsA);
    await saveProfileDomainState(profileB, 'skillTree', skillsB);

    const loadedA = await loadProfileDomainState(profileA, 'skillTree');
    const loadedB = await loadProfileDomainState(profileB, 'skillTree');

    expect(loadedA.unlockedNodeIds).toContain('recon_fast_scan');
    expect(loadedB.unlockedNodeIds).not.toContain('recon_fast_scan');
    expect(loadedB.unlockedNodeIds).toContain('blue_containment_isolate');
  });

  it('persists and retrieves Dojo progress per profile', async () => {
    const profileA = 'prof_alice_001';
    const profileB = 'prof_bob_002';

    await saveProfileDomainState(profileA, 'dojo', ['dojo_passwords', 'dojo_ports']);
    await saveProfileDomainState(profileB, 'dojo', ['dojo_ports']);

    const loadedA = await loadProfileDomainState<string[]>(profileA, 'dojo');
    const loadedB = await loadProfileDomainState<string[]>(profileB, 'dojo');

    expect(loadedA).toHaveLength(2);
    expect(loadedB).toHaveLength(1);
    expect(loadedA).toContain('dojo_passwords');
    expect(loadedB).not.toContain('dojo_passwords');
  });

  it('enqueues pending changes to syncQueue for cloud replication', async () => {
    const profileA = 'prof_alice_001';
    await saveProfileDomainState(profileA, 'itAdmin', { version: 1, modified: true });

    if (db.syncQueue) {
      const queued = await db.syncQueue.where('profileId').equals(profileA).toArray();
      expect(queued.length).toBeGreaterThanOrEqual(1);
      expect(queued[0].domain).toBe('itAdmin');
      expect(queued[0].payload).toEqual({ version: 1, modified: true });
    }
  });
});
