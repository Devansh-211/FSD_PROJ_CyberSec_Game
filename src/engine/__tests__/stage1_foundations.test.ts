// src/engine/__tests__/stage1_foundations.test.ts
// Verification of Stage 1: Single Source of Truth, Sim Clock, and Memoized Capabilities

import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../../db/database';
import { useProfileStore } from '../../store/profileStore';
import { useRigStore, type MarketPart } from '../../store/rigStore';
import { useSkillTreeStore } from '../../store/skillTreeStore';
import { getActiveCapabilities, invalidateCapabilitiesCache } from '../modifiers/capabilities';
import { SimClock, defaultSimClock, formatSimDuration, formatSimClockTime } from '../../data/timing';
import { DEFAULT_T1_RIG } from '../modifiers/modifierAdapters';

describe('Stage 1 - Sim Clock (D3)', () => {
  it('initializes with default 10x scale and supports deterministic time advance', () => {
    const clock = new SimClock(0, 10);
    expect(clock.getSimTime()).toBe(0);
    expect(clock.getScale()).toBe(10);
    expect(clock.getSpeed()).toBe(1);
    expect(clock.getIsPaused()).toBe(false);

    let recordedTime = 0;
    const unsub = clock.subscribe((time) => {
      recordedTime = time;
    });

    clock.advanceTime(45);
    expect(clock.getSimTime()).toBe(45);
    expect(recordedTime).toBe(45);

    clock.setSpeed(4);
    expect(clock.getSpeed()).toBe(4);

    clock.pause();
    expect(clock.getIsPaused()).toBe(true);

    clock.resume();
    expect(clock.getIsPaused()).toBe(false);

    unsub();
  });

  it('formats simulation duration and clock time accurately', () => {
    expect(formatSimDuration(45)).toBe('45s');
    expect(formatSimDuration(130)).toBe('2m 10s');
    expect(formatSimClockTime(3665)).toBe('01:01:05');
  });
});

describe('Stage 1 - Atomic Hardware Bazaar & Dexie Persistence (D5)', () => {
  beforeEach(async () => {
    await db.profiles.clear();
    invalidateCapabilitiesCache();
    useRigStore.setState({
      rig: { ...DEFAULT_T1_RIG },
      inventory: [],
      wallet: { credits: 1000, rep: 10, shadowCredits: 0, notoriety: 0 },
      currentTier: 1,
      isPhantomRig: false,
    });
  });

  it('atomically debits wallet, updates Dexie, equips component, and updates capabilities', async () => {
    // 1. Create a profile in Dexie
    const profile = await useProfileStore.getState().createProfile('TestGhost');
    await useProfileStore.getState().addCredits(500); // 500 initial + 500 = 1000
    await useRigStore.getState().initializeForProfile(profile.id);

    expect(useProfileStore.getState().currentProfile?.credits).toBe(1000);
    expect(useRigStore.getState().wallet.credits).toBe(1000);

    const initialCaps = getActiveCapabilities();
    expect(initialCaps.crackRate).toBe(1); // T1 baseline

    // 2. Buy a Tier 2 GPU part for 350 CR
    const testGpuPart: MarketPart = {
      id: 'part_gpu_t2_test',
      slot: 'gpu',
      tier: 2,
      condition: 'new',
      name: 'TensorGrid GPU-X200',
      manufacturer: 'TensorGrid',
      description: 'Tier 2 GPU accelerator',
      priceCredits: 350,
    };

    useRigStore.setState({ marketStock: [testGpuPart] });

    const buyRes = await useRigStore.getState().buyPart(testGpuPart);
    expect(buyRes.success).toBe(true);

    // 3. Verify in-memory state updated
    expect(useRigStore.getState().wallet.credits).toBe(650);
    expect(useProfileStore.getState().currentProfile?.credits).toBe(650);
    expect(useRigStore.getState().rig.gpu.tier).toBe(2);
    expect(useRigStore.getState().marketStock).toHaveLength(0);

    // 4. Verify Dexie IndexedDB was atomically written
    const persistedProfile = await db.profiles.get(profile.id);
    expect(persistedProfile?.credits).toBe(650);

    // 5. Verify capabilities cache invalidated and recomputed with new crackRate
    const updatedCaps = getActiveCapabilities();
    expect(updatedCaps.crackRate).toBeGreaterThan(initialCaps.crackRate);
  });
});

describe('Stage 1 - Skills Synchronization & Capability Memoization (D4)', () => {
  beforeEach(async () => {
    await db.profiles.clear();
    invalidateCapabilitiesCache();
    useSkillTreeStore.setState({
      unlockedNodeIds: ['recon_efficient'],
      skillPoints: 3,
      respecCount: 0,
    });
  });

  it('synchronizes unlocked skills with Dexie and updates active command modifiers immediately', async () => {
    const profile = await useProfileStore.getState().createProfile('SkillTester');
    expect(profile.unlockedSkills).toContain('nmap_basic');

    // Initial capabilities with recon_efficient (+15% scan speed)
    const baseCaps = getActiveCapabilities();
    expect(baseCaps.scanSpeed).toBeGreaterThan(1.0);
    expect(baseCaps.commandOverrides['nmap']).toBeUndefined();

    // Unlock 'recon_quiet_scanner' via skillTreeStore
    const unlockRes = await useSkillTreeStore.getState().unlockNode('recon_quiet_scanner');
    expect(unlockRes.success).toBe(true);
    expect(useSkillTreeStore.getState().unlockedNodeIds).toContain('recon_quiet_scanner');

    // Verify Dexie was updated with the new skill
    const persisted = await db.profiles.get(profile.id);
    expect(persisted?.unlockedSkills).toContain('recon_quiet_scanner');

    // Verify capabilities updated immediately with nmap noise reduction (-20% noise -> 0.8)
    const newCaps = getActiveCapabilities();
    expect(newCaps.commandOverrides['nmap']).toBeDefined();
    expect(newCaps.commandOverrides['nmap'].noiseMult).toBeCloseTo(0.8);
  });

  it('respec resets skills in store, updates Dexie, and clears skill modifiers', async () => {
    const profile = await useProfileStore.getState().createProfile('RespecTester');
    await useSkillTreeStore.getState().unlockNode('recon_quiet_scanner');

    const respecRes = await useSkillTreeStore.getState().respecSkills();
    expect(respecRes.success).toBe(true);
    expect(useSkillTreeStore.getState().unlockedNodeIds).toHaveLength(0);

    // Dexie updated
    const persisted = await db.profiles.get(profile.id);
    expect(persisted?.unlockedSkills).toHaveLength(0);

    // Capabilities cleared
    const postRespecCaps = getActiveCapabilities();
    expect(postRespecCaps.commandOverrides['nmap']).toBeUndefined();
  });
});
