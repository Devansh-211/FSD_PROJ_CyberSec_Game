// src/engine/campaign/__tests__/acts4And5AndBlueTeam.test.ts
// Unit and integration tests for Acts 4 & 5, Blue Team defense engine, and Arsenal gating

import { describe, it, expect } from 'vitest';
import {
  ALL_CHAPTERS,
  ACT_4_CHAPTERS,
  ACT_5_CHAPTERS,
  getChapterByNumber,
  getChaptersForAct,
} from '../../../data/campaign';
import { BlueTeamEngine } from '../blueTeamEngine';
import { arsenalToModifiers } from '../../modifiers/modifierAdapters';

describe('Acts 4 & 5 Campaign Data Integrity', () => {
  it('registers all 20 campaign chapters across 5 acts', () => {
    expect(ALL_CHAPTERS).toHaveLength(20);
    for (let i = 1; i <= 20; i++) {
      const ch = getChapterByNumber(i);
      expect(ch).toBeDefined();
      expect(ch?.number).toBe(i);
    }
  });

  it('verifies Act 4 contains chapters 13-16 with Rig Tier 4 and Ch 16 Tier 5 checkpoint', () => {
    const act4 = getChaptersForAct(4);
    expect(act4).toHaveLength(4);
    expect(act4.map(c => c.number)).toEqual([13, 14, 15, 16]);

    const ch13 = getChapterByNumber(13);
    const ch14 = getChapterByNumber(14);
    const ch15 = getChapterByNumber(15);
    const ch16 = getChapterByNumber(16);

    expect(ch13?.requiredRigTier).toBe(4);
    expect(ch14?.requiredRigTier).toBe(4);
    expect(ch15?.requiredRigTier).toBe(4);
    expect(ch16?.requiredRigTier).toBe(5); // Tier 5 checkpoint

    act4.forEach(ch => {
      expect(ch.crownJewel.length).toBeGreaterThan(10);
      expect(ch.seed.startsWith('PH-ACT4')).toBe(true);
    });
  });

  it('verifies Act 5 contains chapters 17-20 with Rig Tier 5 requirement', () => {
    const act5 = getChaptersForAct(5);
    expect(act5).toHaveLength(4);
    expect(act5.map(c => c.number)).toEqual([17, 18, 19, 20]);

    act5.forEach(ch => {
      expect(ch.requiredRigTier).toBe(5);
      expect(ch.tier).toBe(5);
      expect(ch.seed.startsWith('PH-ACT5')).toBe(true);
    });
  });

  it('enforces <= 25 words per dialogue beat across Acts 4 and 5', () => {
    const chapters = [...ACT_4_CHAPTERS, ...ACT_5_CHAPTERS];
    chapters.forEach(ch => {
      ch.storyBeats.forEach(beat => {
        const words = beat.message.trim().split(/\s+/).length;
        expect(words).toBeLessThanOrEqual(25);
      });
    });
  });
});

describe('Blue Team Incident Remediation Engine (Chapters 18 & 19)', () => {
  it('initializes Stage 1 with 3 active incident vectors', () => {
    const state = BlueTeamEngine.init('stage1');
    expect(state.missionType).toBe('stage1');
    expect(state.threatLevel).toBe('elevated');
    expect(state.incidents).toHaveLength(3);
    expect(state.incidents.every(i => !i.resolved)).toBe(true);
    expect(state.actionsTaken).toHaveLength(0);
  });

  it('successfully mitigates incidents with matching actions and targets', () => {
    let state = BlueTeamEngine.init('stage1');

    // 1. Patch web portal SQL vulnerability
    const res1 = BlueTeamEngine.executeDefense(state, 'patch', 'cve_2024_sql');
    expect(res1.success).toBe(true);
    expect(res1.message).toContain('COUNTERMEASURE SUCCESSFUL');
    state = res1.nextState;
    expect(state.actionsTaken).toContain('PATCH cve_2024_sql');
    expect(state.incidents.find(i => i.id === 'inc_01')?.resolved).toBe(true);

    // 2. Isolate lateral pivot jumpbox
    const res2 = BlueTeamEngine.executeDefense(state, 'isolate', 'jumpbox');
    expect(res2.success).toBe(true);
    state = res2.nextState;

    // 3. Revoke sprayed operator admin credentials
    const res3 = BlueTeamEngine.executeDefense(state, 'revoke', 'admin_operator');
    expect(res3.success).toBe(true);
    expect(res3.message).toContain('THREAT VECTOR RESOLVED');
    state = res3.nextState;

    // All contained
    expect(state.threatLevel).toBe('contained');
    expect(state.incidents.every(i => i.resolved)).toBe(true);
    expect(state.mitigationScore).toBe(9000);
  });

  it('rejects ineffective actions and retains state', () => {
    const state = BlueTeamEngine.init('stage1');
    const res = BlueTeamEngine.executeDefense(state, 'block', '999.999.999.999');
    expect(res.success).toBe(false);
    expect(res.message).toContain('INEFFECTIVE COUNTERMEASURE');
    expect(res.nextState.actionsTaken).toHaveLength(0);
  });

  it('simulates adversary exfiltration tick progression', () => {
    let state = BlueTeamEngine.init('stage2');
    expect(state.exfiltratedDataPercent).toBe(0);

    // Tick forward 50 seconds (delta = 50s)
    state = BlueTeamEngine.tick(state, 50);
    expect(state.exfiltratedDataPercent).toBeGreaterThan(0);
    expect(state.threatLevel).toBe('elevated');

    // Tick forward until critical / compromised
    state = BlueTeamEngine.tick(state, 200);
    expect(state.threatLevel).toBe('compromised');
    expect(state.exfiltratedDataPercent).toBe(100);
  });
});

describe('Arsenal Black Market Tier 5 Gating', () => {
  const sampleArsenal = ['gpu_rig_pro', 'rubber_ducky_usb', 'pwnagotchi_ai'];

  it('keeps Arsenal munitions completely dormant when player rig tier is < 5', () => {
    // Tier 1
    const t1Mods = arsenalToModifiers(sampleArsenal, 1);
    expect(t1Mods).toEqual([]);

    // Tier 3
    const t3Mods = arsenalToModifiers(sampleArsenal, 3);
    expect(t3Mods).toEqual([]);

    // Tier 4
    const t4Mods = arsenalToModifiers(sampleArsenal, 4);
    expect(t4Mods).toEqual([]);
  });

  it('activates Arsenal modifiers when player rig tier reaches Tier 5', () => {
    const t5Mods = arsenalToModifiers(sampleArsenal, 5);
    expect(t5Mods.length).toBeGreaterThan(0);

    // Contains GPU hashcat crack rate multiplier
    const gpuMod = t5Mods.find(m => m.id === 'arsenal_gpu_rig_pro');
    expect(gpuMod).toBeDefined();
    expect(gpuMod?.target).toBe('crackRate');
    expect(gpuMod?.value).toBe(1.5);

    // Contains rubber ducky command noise reduction
    const duckyMod = t5Mods.find(m => m.id === 'arsenal_rubber_ducky_usb');
    expect(duckyMod).toBeDefined();
    expect(duckyMod?.value).toBe(0.6);
  });
});
