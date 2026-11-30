// src/engine/__tests__/stage4_bazaar.test.ts
// Verification of Stage 4: Hardware Bazaar Correctness, Weakest-Link Diagnostics & Economics (D5, D6)

import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../../db/database';
import { useProfileStore } from '../../store/profileStore';
import { useRigStore, generateMarketStock, type MarketPart } from '../../store/rigStore';
import {
  RIG_TIER_LADDER,
  BASE_PART_PRICES,
  CONDITION_PRICE_MULT,
  TRADE_IN_RATIO,
  type RigSlotType,
  type RigTier
} from '../../data/rigLadder';
import {
  computeRigTier,
  arsenalToModifiers,
  DEFAULT_T1_RIG,
  type RigStateData
} from '../modifiers/modifierAdapters';
import { getActiveCapabilities, invalidateCapabilitiesCache } from '../modifiers/capabilities';
import { ARSENAL_CATALOG } from '../skillsCatalog';

describe('Stage 4 - Weakest-Link Invariant & Hardware Ladder (D5)', () => {
  it('strictly computes Rig Tier as the minimum tier across all 6 slots', () => {
    // 1. All T1 -> Rig Tier 1
    const t1Rig: RigStateData = { ...DEFAULT_T1_RIG };
    expect(computeRigTier(t1Rig)).toBe(1);

    // 2. 5 slots at Tier 5, but 1 slot at Tier 1 -> Tier 1 (Weakest Link Bottleneck)
    const bottleneckRig: RigStateData = {
      cpu: { id: 'cpu_t5', slot: 'cpu', tier: 5, condition: 'new', name: 'Quantum Core T5' },
      gpu: { id: 'gpu_t5', slot: 'gpu', tier: 5, condition: 'new', name: 'Tensor Grid T5' },
      ram: { id: 'ram_t5', slot: 'ram', tier: 5, condition: 'new', name: 'Dense Path T5' },
      uplink: { id: 'uplink_t1', slot: 'uplink', tier: 1, condition: 'new', name: 'Legacy Ethernet Dongle' }, // Bottleneck!
      storage: { id: 'storage_t5', slot: 'storage', tier: 5, condition: 'new', name: 'Cipher Solid T5' },
      cloak: { id: 'cloak_t5', slot: 'cloak', tier: 5, condition: 'new', name: 'Null Trace T5' },
    };
    expect(computeRigTier(bottleneckRig)).toBe(1);

    // 3. Upgrading the bottleneck uplink from T1 to T3 -> Rig elevates to Tier 3 (the next lowest tier)
    const improvedRig: RigStateData = {
      ...bottleneckRig,
      uplink: { id: 'uplink_t3', slot: 'uplink', tier: 3, condition: 'new', name: 'Optic Mesh T3' },
    };
    expect(computeRigTier(improvedRig)).toBe(3);

    // 4. Fully synchronized Tier 5 Rig (Phantom Spec)
    const phantomRig: RigStateData = {
      ...bottleneckRig,
      uplink: { id: 'uplink_t5', slot: 'uplink', tier: 5, condition: 'new', name: 'Void Route T5' },
    };
    expect(computeRigTier(phantomRig)).toBe(5);
  });

  it('validates RIG_TIER_LADDER progression parameters for all 5 tiers', () => {
    for (let t = 1; t <= 5; t++) {
      const tier = t as RigTier;
      const caps = RIG_TIER_LADDER[tier];
      expect(caps.tier).toBe(tier);
      expect(caps.jobSlots).toBeGreaterThanOrEqual(1);
      expect(caps.crackRate).toBeGreaterThanOrEqual(1);
      expect(caps.maxSessions).toBeGreaterThanOrEqual(1);
      expect(caps.scanSpeed).toBeGreaterThanOrEqual(1.0);
      expect(caps.storageCap).toBeGreaterThanOrEqual(50);
      expect(caps.proxyHops).toBeGreaterThanOrEqual(0);
    }

    // Verify monotonic capability scaling
    expect(RIG_TIER_LADDER[5].crackRate).toBeGreaterThan(RIG_TIER_LADDER[4].crackRate);
    expect(RIG_TIER_LADDER[5].jobSlots).toBeGreaterThan(RIG_TIER_LADDER[1].jobSlots);
    expect(RIG_TIER_LADDER[5].maxSessions).toBeGreaterThan(RIG_TIER_LADDER[2].maxSessions);
  });
});

describe('Stage 4 - Hardware Bazaar Economy & Trade-In Salvage (D5, D6)', () => {
  it('verifies base pricing, condition multipliers, and 60% trade-in salvage values', () => {
    // Base prices
    expect(BASE_PART_PRICES[1]).toBe(0);
    expect(BASE_PART_PRICES[2]).toBe(300);
    expect(BASE_PART_PRICES[3]).toBe(1000);
    expect(BASE_PART_PRICES[4]).toBe(3000);
    expect(BASE_PART_PRICES[5]).toBe(8000);

    // Condition multipliers
    expect(CONDITION_PRICE_MULT.new).toBe(1.0);
    expect(CONDITION_PRICE_MULT.refurbished).toBe(0.70); // -30% discount
    expect(CONDITION_PRICE_MULT.prototype).toBe(1.15);   // +15% premium

    // Trade-in salvage ratio
    expect(TRADE_IN_RATIO).toBe(0.60);

    // Salvage values for installed components
    expect(Math.round(BASE_PART_PRICES[2] * TRADE_IN_RATIO)).toBe(180);
    expect(Math.round(BASE_PART_PRICES[3] * TRADE_IN_RATIO)).toBe(600);
    expect(Math.round(BASE_PART_PRICES[4] * TRADE_IN_RATIO)).toBe(1800);
    expect(Math.round(BASE_PART_PRICES[5] * TRADE_IN_RATIO)).toBe(4800);
  });

  it('generates procedural market stock with valid slot distribution and condition metadata', () => {
    const stock = generateMarketStock('stage4_test_seed_1', 2);
    expect(stock.length).toBeGreaterThanOrEqual(6);

    const representedSlots = new Set(stock.map(p => p.slot));
    const allSlots: RigSlotType[] = ['cpu', 'gpu', 'ram', 'uplink', 'storage', 'cloak'];
    for (const s of allSlots) {
      expect(representedSlots.has(s)).toBe(true);
    }

    for (const item of stock) {
      expect(item.priceCredits).toBeGreaterThanOrEqual(0);
      expect(['new', 'refurbished', 'prototype']).toContain(item.condition);
      if (item.condition === 'refurbished') {
        expect(item.drawbackOrBonus).toContain('-30% price');
      } else if (item.condition === 'prototype') {
        expect(item.drawbackOrBonus).toContain('+15% raw performance');
      }
    }
  });
});

describe('Stage 4 - Atomic Rig Transactions & Field Swaps (D5, D6)', () => {
  beforeEach(async () => {
    await db.profiles.clear();
    invalidateCapabilitiesCache();
    useRigStore.setState({
      rig: { ...DEFAULT_T1_RIG },
      inventory: [],
      wallet: { credits: 2000, rep: 10, shadowCredits: 0, notoriety: 0 },
      currentTier: 1,
      isPhantomRig: false,
      marketStock: [],
    });
  });

  it('executes direct upgrade: debits wallet, auto-equips, syncs Dexie, updates capabilities', async () => {
    const profile = await useProfileStore.getState().createProfile('RigArchitect');
    await useProfileStore.getState().addCredits(1500); // 500 initial + 1500 = 2000
    await useRigStore.getState().initializeForProfile(profile.id);

    const t2Gpu: MarketPart = {
      id: 'part_gpu_t2_test',
      slot: 'gpu',
      tier: 2,
      condition: 'new',
      name: 'ShadowVector GPU-X200',
      manufacturer: 'ShadowVector',
      description: 'Tier 2 GPU Module',
      priceCredits: 300,
    };

    useRigStore.setState({ marketStock: [t2Gpu] });

    const buyRes = await useRigStore.getState().buyPart(t2Gpu);
    expect(buyRes.success).toBe(true);

    // Verify wallet debited: 2000 - 300 = 1700
    expect(useRigStore.getState().wallet.credits).toBe(1700);
    expect(useProfileStore.getState().currentProfile?.credits).toBe(1700);

    // Verify Dexie persistence
    const saved = await db.profiles.get(profile.id);
    expect(saved?.credits).toBe(1700);

    // Verify component equipped in slot
    expect(useRigStore.getState().rig.gpu.tier).toBe(2);
    expect(useRigStore.getState().rig.gpu.name).toBe('ShadowVector GPU-X200');

    // Starter T1 was discarded (not added to inventory)
    expect(useRigStore.getState().inventory).toHaveLength(0);

    // Capabilities updated
    const caps = getActiveCapabilities();
    expect(caps.crackRate).toBe(RIG_TIER_LADDER[2].crackRate);
  });

  it('executes transparent trade-in upgrade: deducts only net cost and salvages replaced part', async () => {
    const profile = await useProfileStore.getState().createProfile('TradeInTester');
    await useRigStore.getState().initializeForProfile(profile.id);

    // 1. Manually install Tier 2 GPU (Base price: 300 CR -> Trade-in value: 180 CR)
    useRigStore.setState({
      rig: {
        ...DEFAULT_T1_RIG,
        gpu: { id: 'gpu_t2_installed', slot: 'gpu', tier: 2, condition: 'new', name: 'TensorGrid GPU-T2' },
      },
      wallet: { credits: 850, rep: 10, shadowCredits: 0, notoriety: 0 },
    });
    useProfileStore.setState({
      currentProfile: { ...profile, credits: 850 },
    });

    // 2. Market offers Tier 3 GPU (Retail: 1000 CR)
    // Net cost with trade-in: 1000 - 180 = 820 CR
    // Player has 850 CR: they cannot afford retail (1000 CR), but CAN afford net trade-in (820 CR)!
    const t3Gpu: MarketPart = {
      id: 'part_gpu_t3_market',
      slot: 'gpu',
      tier: 3,
      condition: 'new',
      name: 'Apex Shader GPU-X300',
      manufacturer: 'Apex Shader',
      description: 'Tier 3 High-Throughput GPU',
      priceCredits: 1000,
    };

    useRigStore.setState({ marketStock: [t3Gpu] });

    // Without trade-in: fails due to insufficient capital
    const failRes = await useRigStore.getState().buyPart(t3Gpu, { tradeInInstalled: false });
    expect(failRes.success).toBe(false);
    expect(failRes.message).toContain('Insufficient credits');

    // With trade-in: succeeds and debits only net cost (820 CR)
    const successRes = await useRigStore.getState().buyPart(t3Gpu, { tradeInInstalled: true });
    expect(successRes.success).toBe(true);

    // Wallet balance: 850 - 820 = 30 CR
    expect(useRigStore.getState().wallet.credits).toBe(30);
    expect(useProfileStore.getState().currentProfile?.credits).toBe(30);

    // Equipped part is now Tier 3
    expect(useRigStore.getState().rig.gpu.tier).toBe(3);
    expect(useRigStore.getState().rig.gpu.name).toBe('Apex Shader GPU-X300');

    // The replaced Tier 2 part was salvaged for trade-in (not stashed in spare inventory)
    expect(useRigStore.getState().inventory).toHaveLength(0);
  });

  it('handles spare inventory management, manual field install, and component salvage', async () => {
    const profile = await useProfileStore.getState().createProfile('InventoryTester');
    await useRigStore.getState().initializeForProfile(profile.id);

    // 1. Cannot sell starter Tier 1 stock component
    const sellStarterRes = await useRigStore.getState().sellPart('cpu_t1', 'cpu');
    expect(sellStarterRes.success).toBe(false);
    expect(sellStarterRes.refundedCredits).toBe(0);
    expect(sellStarterRes.message).toContain('Cannot sell starter Tier 1');

    // 2. Put a spare Tier 3 RAM module into inventory
    const spareRam = {
      id: 'ram_t3_spare',
      slot: 'ram' as const,
      tier: 3 as const,
      condition: 'new' as const,
      name: 'ZeroLag HyperRAM T3',
    };
    useRigStore.setState({
      inventory: [spareRam],
      wallet: { credits: 500, rep: 10, shadowCredits: 0, notoriety: 0 },
    });

    // 3. Sell spare RAM from inventory for 60% salvage (Tier 3 base 1000 * 0.60 = 600 CR)
    const sellSpareRes = await useRigStore.getState().sellPart('ram_t3_spare');
    expect(sellSpareRes.success).toBe(true);
    expect(sellSpareRes.refundedCredits).toBe(600);
    expect(useRigStore.getState().wallet.credits).toBe(1100);
    expect(useRigStore.getState().inventory).toHaveLength(0);

    // 4. Test field install: add a spare Tier 2 CPU and install it
    const spareCpu = {
      id: 'cpu_t2_field',
      slot: 'cpu' as const,
      tier: 2 as const,
      condition: 'new' as const,
      name: 'Vesper Micro Quad-Core T2',
    };
    useRigStore.setState({ inventory: [spareCpu] });

    const installRes = useRigStore.getState().installPart('cpu_t2_field');
    expect(installRes.success).toBe(true);
    expect(useRigStore.getState().rig.cpu.tier).toBe(2);
    expect(useRigStore.getState().rig.cpu.name).toBe('Vesper Micro Quad-Core T2');
    expect(useRigStore.getState().inventory).toHaveLength(0);
  });
});

describe('Stage 4 - Arsenal Black Market Hard Gate (D5, D6)', () => {
  beforeEach(async () => {
    await db.profiles.clear();
    invalidateCapabilitiesCache();
    useRigStore.setState({
      rig: { ...DEFAULT_T1_RIG },
      inventory: [],
      wallet: { credits: 10000, rep: 50, shadowCredits: 0, notoriety: 0 },
      currentTier: 1,
      isPhantomRig: false,
    });
  });

  it('strictly locks Arsenal Black Market purchases at Rig Tiers 1-4', async () => {
    const profile = await useProfileStore.getState().createProfile('GatedOperator');
    await useProfileStore.getState().addCredits(5000);

    // Rig is Tier 1
    expect(useRigStore.getState().currentTier).toBe(1);

    // Attempting to buy Arsenal munition 'gpu_rig_pro' fails at store level
    const buyAtT1 = await useProfileStore.getState().purchaseArsenalItem('gpu_rig_pro');
    expect(buyAtT1.success).toBe(false);
    expect(buyAtT1.message).toContain('Arsenal Black Market requires Rig Tier 5');

    // Modifiers remain completely dormant
    const inactiveMods = arsenalToModifiers(['gpu_rig_pro'], 1);
    expect(inactiveMods).toHaveLength(0);

    // Upgrade rig to Tier 4
    useRigStore.setState({
      currentTier: 4,
      rig: {
        cpu: { id: 'cpu_t4', slot: 'cpu', tier: 4, condition: 'new', name: 'T4 CPU' },
        gpu: { id: 'gpu_t4', slot: 'gpu', tier: 4, condition: 'new', name: 'T4 GPU' },
        ram: { id: 'ram_t4', slot: 'ram', tier: 4, condition: 'new', name: 'T4 RAM' },
        uplink: { id: 'uplink_t4', slot: 'uplink', tier: 4, condition: 'new', name: 'T4 Uplink' },
        storage: { id: 'storage_t4', slot: 'storage', tier: 4, condition: 'new', name: 'T4 Storage' },
        cloak: { id: 'cloak_t4', slot: 'cloak', tier: 4, condition: 'new', name: 'T4 Cloak' },
      },
    });

    const buyAtT4 = await useProfileStore.getState().purchaseArsenalItem('gpu_rig_pro');
    expect(buyAtT4.success).toBe(false);
    expect(buyAtT4.message).toContain('Arsenal Black Market requires Rig Tier 5');
    expect(arsenalToModifiers(['gpu_rig_pro'], 4)).toHaveLength(0);
  });

  it('authorizes Arsenal Black Market transactions at Rig Tier 5 (Phantom Spec) and activates modifiers', async () => {
    const profile = await useProfileStore.getState().createProfile('PhantomOperator');
    await useProfileStore.getState().addCredits(5000);

    // Upgrade all 6 subsystems to Tier 5
    const phantomRig: RigStateData = {
      cpu: { id: 'cpu_t5', slot: 'cpu', tier: 5, condition: 'new', name: 'Quantum Core T5' },
      gpu: { id: 'gpu_t5', slot: 'gpu', tier: 5, condition: 'new', name: 'Tensor Grid T5' },
      ram: { id: 'ram_t5', slot: 'ram', tier: 5, condition: 'new', name: 'Dense Path T5' },
      uplink: { id: 'uplink_t5', slot: 'uplink', tier: 5, condition: 'new', name: 'Void Route T5' },
      storage: { id: 'storage_t5', slot: 'storage', tier: 5, condition: 'new', name: 'Cipher Solid T5' },
      cloak: { id: 'cloak_t5', slot: 'cloak', tier: 5, condition: 'new', name: 'Null Trace T5' },
    };

    useRigStore.setState({
      rig: phantomRig,
      currentTier: 5,
      isPhantomRig: true,
      wallet: { credits: 5000, rep: 50, shadowCredits: 0, notoriety: 0 },
    });

    expect(computeRigTier(phantomRig)).toBe(5);
    expect(useRigStore.getState().currentTier).toBe(5);

    // Arsenal purchase now succeeds!
    const buyRes = await useProfileStore.getState().purchaseArsenalItem('gpu_rig_pro');
    expect(buyRes.success).toBe(true);
    expect(buyRes.message).toContain('Acquired tactical arsenal: 8x RTX 4090');

    // Profile has item in arsenal array
    expect(useProfileStore.getState().currentProfile?.arsenal).toContain('gpu_rig_pro');

    // Modifiers are now activated at Tier 5
    const activeMods = arsenalToModifiers(['gpu_rig_pro'], 5);
    expect(activeMods).toHaveLength(1);
    expect(activeMods[0].id).toBe('arsenal_gpu_rig_pro');
    expect(activeMods[0].op).toBe('mult');
    expect(activeMods[0].value).toBe(1.5);
  });
});
