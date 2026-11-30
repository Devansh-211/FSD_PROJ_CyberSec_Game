// src/engine/modifiers/__tests__/modifierEngine.test.ts
import { describe, it, expect } from 'vitest';
import { computeCapabilities, BASELINE_STATS } from '../modifierEngine';
import { Modifier } from '../types';
import { DEFAULT_T1_RIG, rigToModifiers, computeRigTier, RigStateData } from '../modifierAdapters';

describe('Modifier Engine Subsystem (D1, D2)', () => {
  it('returns baseline capabilities when no modifiers are provided', () => {
    const caps = computeCapabilities({ modifiers: [] });
    expect(caps.scanSpeed).toBe(BASELINE_STATS.scanSpeed);
    expect(caps.crackRate).toBe(BASELINE_STATS.crackRate);
    expect(caps.maxSessions).toBe(BASELINE_STATS.maxSessions);
    expect(caps.jobSlots).toBe(BASELINE_STATS.jobSlots);
    expect(caps.allProvenance.length).toBe(0);
  });

  it('correctly applies additive and multiplicative modifiers with provenance', () => {
    const mods: Modifier[] = [
      {
        id: 'mod_speed_add',
        source: { kind: 'item', id: 'booster' },
        target: 'scanSpeed',
        op: 'add',
        value: 1.0, // 1.0 + 1.0 = 2.0
        stacking: 'stack',
      },
      {
        id: 'mod_speed_mult',
        source: { kind: 'skill', id: 'recon_mastery' },
        target: 'scanSpeed',
        op: 'mult',
        value: 1.5, // 2.0 * 1.5 = 3.0
        stacking: 'stack',
      },
    ];

    const caps = computeCapabilities({ modifiers: mods });
    expect(caps.scanSpeed).toBe(3.0);
    expect(caps.provenance.scanSpeed.length).toBe(2);
    expect(caps.provenance.scanSpeed[0].op).toBe('add');
    expect(caps.provenance.scanSpeed[1].op).toBe('mult');
  });

  it('enforces that skill reduction of time or noise is capped at 40% (min 0.60x)', () => {
    const heavySkillDiscount: Modifier = {
      id: 'super_silent',
      source: { kind: 'skill', id: 'cheat_skill' },
      target: 'noiseMult',
      op: 'mult',
      value: 0.10, // Attempt 90% reduction
      stacking: 'stack',
    };

    const caps = computeCapabilities({ modifiers: [heavySkillDiscount] });
    // Capped at 40% reduction, so minimum factor is 0.60
    expect(caps.noiseMult).toBe(0.60);
  });

  it('computes weakest-link Rig Tier and converts Rig to correct capabilities', () => {
    const rig: RigStateData = {
      ...DEFAULT_T1_RIG,
      gpu: { id: 'gpu_t3', slot: 'gpu', tier: 3, condition: 'new', name: 'RTX Cluster' },
    };

    // 5 slots are T1, 1 is T3 -> overall rig tier is 1 (weakest link)
    expect(computeRigTier(rig)).toBe(1);

    const mods = rigToModifiers(rig);
    const caps = computeCapabilities({ modifiers: mods });

    // GPU is T3 -> crackRate 40
    expect(caps.crackRate).toBe(40);
    // RAM is T1 -> maxSessions 1, graphNodeCap 12
    expect(caps.maxSessions).toBe(1);
    expect(caps.graphNodeCap).toBe(12);
    // CPU is T1 -> jobSlots 1, pathfinder 0
    expect(caps.jobSlots).toBe(1);
    expect(caps.pathfinder).toBe(0);
  });

  it('computes command-specific overrides for time and noise', () => {
    const mods: Modifier[] = [
      {
        id: 'quiet_nmap',
        source: { kind: 'skill', id: 'quiet_scanner' },
        target: { command: 'nmap', stat: 'noise' },
        op: 'mult',
        value: 0.80, // -20% noise
        stacking: 'stack',
      },
    ];

    const caps = computeCapabilities({ modifiers: mods });
    expect(caps.commandOverrides['nmap']).toBeDefined();
    expect(caps.commandOverrides['nmap'].noiseMult).toBe(0.80);
  });

  it('evaluates condition predicates like isNight properly', () => {
    const nightMod: Modifier = {
      id: 'night_owl',
      source: { kind: 'trait', id: 'nocturnal' },
      target: 'stealthBudget',
      op: 'add',
      value: 25,
      condition: 'isNight',
      stacking: 'stack',
    };

    // Daytime: mod not active
    const dayCaps = computeCapabilities({ isNight: false, modifiers: [nightMod] });
    expect(dayCaps.stealthBudget).toBe(0);

    // Nighttime: mod active
    const nightCaps = computeCapabilities({ isNight: true, modifiers: [nightMod] });
    expect(nightCaps.stealthBudget).toBe(25);
  });
});
