// src/data/rigLadder.ts
// Hardware Tier Capability Ladder & Tunable Economy Constants (D3)

export type RigSlotType = 'cpu' | 'gpu' | 'ram' | 'uplink' | 'storage' | 'cloak';
export type RigTier = 1 | 2 | 3 | 4 | 5;
export type PartCondition = 'new' | 'refurbished' | 'prototype';

export interface TierCapabilities {
  tier: RigTier;
  maxSessions: number;     // RAM
  graphNodeCap: number;    // RAM (9999 = unlimited)
  jobSlots: number;        // CPU
  pathfinder: number;      // CPU (0=off, 1=basic, 2=full, 3=full+)
  crackRate: number;       // GPU
  scanSpeed: number;       // Uplink
  scanPortCap: number;     // Uplink
  scanHostCap: number;     // Uplink
  storageCap: number;      // Storage (MB)
  wordlistSize: number;    // Storage (entries)
  proxyHops: number;       // Cloak
  heatDecay: number;       // Cloak multiplier
}

export const RIG_TIER_LADDER: Record<RigTier, TierCapabilities> = {
  1: {
    tier: 1,
    maxSessions: 1,
    graphNodeCap: 12,
    jobSlots: 1,
    pathfinder: 0,
    crackRate: 1,
    scanSpeed: 1.0,
    scanPortCap: 100,
    scanHostCap: 1,
    storageCap: 50,
    wordlistSize: 10_000,
    proxyHops: 0,
    heatDecay: 0.5,
  },
  2: {
    tier: 2,
    maxSessions: 2,
    graphNodeCap: 30,
    jobSlots: 1,
    pathfinder: 0,
    crackRate: 6,
    scanSpeed: 2.0,
    scanPortCap: 1_000,
    scanHostCap: 4,
    storageCap: 200,
    wordlistSize: 100_000,
    proxyHops: 1,
    heatDecay: 0.75,
  },
  3: {
    tier: 3,
    maxSessions: 3,
    graphNodeCap: 80,
    jobSlots: 2,
    pathfinder: 1, // basic
    crackRate: 40,
    scanSpeed: 4.0,
    scanPortCap: 10_000,
    scanHostCap: 16,
    storageCap: 1_000,
    wordlistSize: 1_000_000,
    proxyHops: 2,
    heatDecay: 1.0,
  },
  4: {
    tier: 4,
    maxSessions: 5,
    graphNodeCap: 200,
    jobSlots: 3,
    pathfinder: 2, // full
    crackRate: 250,
    scanSpeed: 8.0,
    scanPortCap: 65_535,
    scanHostCap: 64,
    storageCap: 5_000,
    wordlistSize: 10_000_000,
    proxyHops: 3,
    heatDecay: 1.25,
  },
  5: {
    tier: 5,
    maxSessions: 8,
    graphNodeCap: 9999, // unlimited
    jobSlots: 4,
    pathfinder: 3, // full+
    crackRate: 1500,
    scanSpeed: 16.0,
    scanPortCap: 65_535,
    scanHostCap: 256,
    storageCap: 20_000,
    wordlistSize: 100_000_000,
    proxyHops: 5,
    heatDecay: 1.5,
  },
};

export const BASE_PART_PRICES: Record<RigTier, number> = {
  1: 0,       // Stock starter
  2: 300,
  3: 1000,
  4: 3000,
  5: 8000,
};

export const CONDITION_PRICE_MULT: Record<PartCondition, number> = {
  new: 1.0,
  refurbished: 0.70, // -30%
  prototype: 1.15,   // +15%
};

export const TRADE_IN_RATIO = 0.60; // 60% of base price
