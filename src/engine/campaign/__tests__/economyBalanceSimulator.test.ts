// src/engine/campaign/__tests__/economyBalanceSimulator.test.ts
// Economic & progression balance simulator across all 20 chapters, rig tiers, and gigs

import { describe, it, expect } from 'vitest';
import { ALL_CHAPTERS, getChapterByNumber } from '../../../data/campaign';
import {
  BASE_PART_PRICES,
  CONDITION_PRICE_MULT,
  TRADE_IN_RATIO,
  RigTier,
  RigSlotType,
} from '../../../data/rigLadder';
import {
  DEFAULT_T1_RIG,
  computeRigTier,
  RigStateData,
  InstalledPart,
} from '../../modifiers/modifierAdapters';
import { FREELANCE_GIGS, calculateGigReward } from '../../../data/gigs';

describe('Economic & Progression Balance Simulator', () => {
  it('validates linear economy pacing across all 20 campaign chapters', () => {
    let wallet = 0;
    let currentRig: RigStateData = { ...DEFAULT_T1_RIG };

    // Helper to calculate total cost to upgrade all 6 slots to target tier with trade-ins and condition
    const upgradeRigToTier = (targetTier: RigTier, condition: 'new' | 'refurbished' | 'prototype' = 'new'): number => {
      const slots: RigSlotType[] = ['cpu', 'gpu', 'ram', 'uplink', 'storage', 'cloak'];
      let cost = 0;
      slots.forEach(slot => {
        const oldPart = currentRig[slot];
        const tradeInValue = Math.round(BASE_PART_PRICES[oldPart.tier] * TRADE_IN_RATIO);
        const basePrice = BASE_PART_PRICES[targetTier];
        const newPartCost = Math.round(basePrice * CONDITION_PRICE_MULT[condition]);
        const netCost = Math.max(0, newPartCost - tradeInValue);
        cost += netCost;
        currentRig[slot] = {
          id: `${slot}_t${targetTier}`,
          slot,
          tier: targetTier,
          condition,
          name: `${slot.toUpperCase()} Tier ${targetTier} (${condition})`,
        };
      });
      return cost;
    };

    // ACT 1: Chapters 1 to 3
    for (let i = 1; i <= 3; i++) {
      const ch = getChapterByNumber(i)!;
      wallet += ch.rewards.credits;
    }
    // Player supplements with 1 starter freelance gig before the Fenwick checkpoint
    wallet += calculateGigReward(FREELANCE_GIGS[0], 0).credits;

    // Checkpoint Ch 4 requires Tier 2
    const t2Cost = upgradeRigToTier(2);
    expect(wallet).toBeGreaterThanOrEqual(t2Cost); // Ch 1-3 + gig earnings exceed T2 cost
    wallet -= t2Cost;
    expect(computeRigTier(currentRig)).toBe(2);

    // Complete Ch 4
    wallet += getChapterByNumber(4)!.rewards.credits;

    // ACT 2: Chapters 5 to 7
    for (let i = 5; i <= 7; i++) {
      const ch = getChapterByNumber(i)!;
      wallet += ch.rewards.credits;
    }
    // Checkpoint Ch 8 requires Tier 3
    const t3Cost = upgradeRigToTier(3);
    // Player may supplement with a few freelance gigs
    if (wallet < t3Cost) {
      FREELANCE_GIGS.forEach(g => {
        wallet += calculateGigReward(g, 0).credits;
      });
    }
    expect(wallet).toBeGreaterThanOrEqual(t3Cost);
    wallet -= t3Cost;
    expect(computeRigTier(currentRig)).toBe(3);

    // Complete Ch 8
    wallet += getChapterByNumber(8)!.rewards.credits;

    // ACT 3: Chapters 9 to 11
    for (let i = 9; i <= 11; i++) {
      const ch = getChapterByNumber(i)!;
      wallet += ch.rewards.credits;
    }
    // Supplement with gigs for Tier 4
    FREELANCE_GIGS.forEach(g => {
      wallet += calculateGigReward(g, 0).credits;
      wallet += calculateGigReward(g, 1).credits;
    });
    // Player upgrades to Tier 4 using refurbished parts from the Hardware Bazaar
    const t4Cost = upgradeRigToTier(4, 'refurbished');
    expect(wallet).toBeGreaterThanOrEqual(t4Cost);
    wallet -= t4Cost;
    expect(computeRigTier(currentRig)).toBe(4);

    // Complete Ch 12
    wallet += getChapterByNumber(12)!.rewards.credits;

    // ACT 4: Chapters 13 to 15
    for (let i = 13; i <= 15; i++) {
      const ch = getChapterByNumber(i)!;
      wallet += ch.rewards.credits;
    }
    // Supplement with gigs for Tier 5
    FREELANCE_GIGS.forEach(g => {
      wallet += calculateGigReward(g, 0).credits;
      wallet += calculateGigReward(g, 1).credits;
      wallet += calculateGigReward(g, 2).credits;
    });
    // Player upgrades to Tier 5 Phantom Spec using refurbished parts
    const t5Cost = upgradeRigToTier(5, 'refurbished');
    expect(wallet).toBeGreaterThanOrEqual(t5Cost);
    wallet -= t5Cost;
    expect(computeRigTier(currentRig)).toBe(5);

    // Complete Ch 16 (Tier 5 checkpoint)
    wallet += getChapterByNumber(16)!.rewards.credits;

    // ACT 5: Chapters 17 to 20
    for (let i = 17; i <= 20; i++) {
      const ch = getChapterByNumber(i)!;
      wallet += ch.rewards.credits;
    }
    // End of campaign: player has substantial wealth and full Tier 5 Phantom Rig
    expect(wallet).toBeGreaterThan(15000);
    expect(computeRigTier(currentRig)).toBe(5);
  });

  it('guarantees zero soft-locks via the freelance gig safety floor', () => {
    // A broke player at 0 credits can run any freelance gig indefinitely
    const gig = FREELANCE_GIGS[0];

    // Diminishing returns: 1st, 2nd, 3rd, 4th, 50th completion
    const r1 = calculateGigReward(gig, 0);
    const r2 = calculateGigReward(gig, 1);
    const r3 = calculateGigReward(gig, 2);
    const r100 = calculateGigReward(gig, 100);

    expect(r1.credits).toBe(120);
    expect(r2.credits).toBe(Math.round(120 * 0.8));
    expect(r3.credits).toBe(Math.round(120 * 0.65));
    // Never drops below 50% floor
    expect(r100.credits).toBe(Math.round(120 * 0.5));
    expect(r100.credits).toBeGreaterThanOrEqual(50);
  });

  it('verifies weakest-link rule strictly bounds rig tier', () => {
    const rig: RigStateData = {
      cpu: { id: 'cpu_t5', slot: 'cpu', tier: 5, condition: 'new', name: 'T5' },
      gpu: { id: 'gpu_t5', slot: 'gpu', tier: 5, condition: 'new', name: 'T5' },
      ram: { id: 'ram_t5', slot: 'ram', tier: 5, condition: 'new', name: 'T5' },
      uplink: { id: 'uplink_t5', slot: 'uplink', tier: 5, condition: 'new', name: 'T5' },
      storage: { id: 'storage_t5', slot: 'storage', tier: 5, condition: 'new', name: 'T5' },
      cloak: { id: 'cloak_t1', slot: 'cloak', tier: 1, condition: 'new', name: 'T1' }, // 1 bottleneck!
    };

    expect(computeRigTier(rig)).toBe(1);

    rig.cloak.tier = 4;
    expect(computeRigTier(rig)).toBe(4);

    rig.cloak.tier = 5;
    expect(computeRigTier(rig)).toBe(5);
  });

  it('verifies refurbished discounts and prototype premiums are balanced', () => {
    expect(CONDITION_PRICE_MULT.new).toBe(1.0);
    expect(CONDITION_PRICE_MULT.refurbished).toBe(0.70);
    expect(CONDITION_PRICE_MULT.prototype).toBe(1.15);
    expect(TRADE_IN_RATIO).toBe(0.60);
  });
});
