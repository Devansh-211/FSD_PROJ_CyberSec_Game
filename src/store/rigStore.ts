// src/store/rigStore.ts
// Zustand store for player Rig, Hardware Bazaar market, and Wallet (D3, D5, D6)
// Provides single-source-of-truth atomic transactions synchronized with Dexie

import { create } from 'zustand';
import {
  RigSlotType,
  RigTier,
  PartCondition,
  BASE_PART_PRICES,
  CONDITION_PRICE_MULT,
  TRADE_IN_RATIO
} from '../data/rigLadder';
import {
  RigStateData,
  DEFAULT_T1_RIG,
  computeRigTier,
  InstalledPart
} from '../engine/modifiers/modifierAdapters';
import { SeededRandom } from '../engine/prng';
import { db } from '../db/database';
import { saveProfileDomainState, loadProfileDomainState } from '../db/persistence';
import { useProfileStore } from './profileStore';
import { invalidateCapabilitiesCache } from '../engine/modifiers/capabilities';
import { eventBus } from '../engine/eventBus';

export interface MarketPart {
  id: string;
  slot: RigSlotType;
  tier: RigTier;
  condition: PartCondition;
  name: string;
  manufacturer: string;
  description: string;
  priceCredits: number;
  drawbackOrBonus?: string;
}

export interface WalletState {
  credits: number;
  rep: number;
  shadowCredits: number;
  notoriety: number;
}

interface RigStoreState {
  rig: RigStateData;
  inventory: InstalledPart[];
  wallet: WalletState;
  marketStock: MarketPart[];
  rotationCount: number;

  // Computed
  currentTier: RigTier;
  isPhantomRig: boolean;

  // Actions
  initializeForProfile: (profileId: string) => Promise<void>;
  buyPart: (part: MarketPart, options?: { tradeInInstalled?: boolean; forceInstall?: boolean }) => Promise<{ success: boolean; message: string }>;
  sellPart: (partId: string, fromSlot?: RigSlotType) => Promise<{ success: boolean; refundedCredits: number; message: string }>;
  installPart: (partId: string) => { success: boolean; message: string };
  rotateMarket: (seedString: string) => void;
  addCredits: (amount: number) => Promise<void>;
  addShadowCredits: (amount: number) => void;
  addRep: (amount: number) => void;
  adjustNotoriety: (delta: number) => void;
}

const MANUFACTURERS: Record<RigSlotType, string[]> = {
  cpu: ['QuantumCore', 'HyperThread Labs', 'SiliconForge', 'Vesper Micro'],
  gpu: ['TensorGrid', 'ShadowVector', 'NeonMatrix', 'Apex Shader'],
  ram: ['Chronos Logic', 'DensePath', 'ZeroLag', 'Blackline Memory'],
  uplink: ['PacketWave', 'FiberGhost', 'VoidRoute', 'OpticMesh'],
  storage: ['NanoNAND', 'CipherSolid', 'DarkVault', 'StashMedia'],
  cloak: ['OnionRoute', 'ShadowHop', 'NullTrace', 'PhantomCloak'],
};

export function generateMarketStock(rotationSeed: string, playerTier: RigTier): MarketPart[] {
  const rng = new SeededRandom(rotationSeed);
  const stock: MarketPart[] = [];
  const slots: RigSlotType[] = ['cpu', 'gpu', 'ram', 'uplink', 'storage', 'cloak'];

  for (const slot of slots) {
    const count = 1 + (rng.next() > 0.6 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const tierOffset = rng.next() > 0.4 ? 1 : (rng.next() > 0.7 ? 2 : 0);
      const targetTier = Math.min(5, Math.max(1, playerTier + tierOffset)) as RigTier;

      const condRoll = rng.next();
      const condition: PartCondition = condRoll < 0.60 ? 'new' : condRoll < 0.85 ? 'refurbished' : 'prototype';

      const basePrice = BASE_PART_PRICES[targetTier];
      const finalPrice = Math.round(basePrice * CONDITION_PRICE_MULT[condition]);
      const manfs = MANUFACTURERS[slot];
      const manf = manfs[Math.floor(rng.next() * manfs.length)];

      let drawbackOrBonus: string | undefined;
      if (condition === 'refurbished') {
        drawbackOrBonus = '-30% price, minor 5% thermal throttle risk on long jobs';
      } else if (condition === 'prototype') {
        drawbackOrBonus = '+15% raw performance, generates +10% IDS telemetry noise';
      }

      stock.push({
        id: `part_${slot}_t${targetTier}_${condition}_${rng.next().toString(36).substring(2, 6)}`,
        slot,
        tier: targetTier,
        condition,
        name: `${manf} ${slot.toUpperCase()}-X${targetTier}00 [${condition.toUpperCase()}]`,
        manufacturer: manf,
        description: `Tier ${targetTier} ${slot.toUpperCase()} hardware accelerator module.`,
        priceCredits: finalPrice,
        drawbackOrBonus,
      });
    }
  }

  return stock;
}

export const useRigStore = create<RigStoreState>((set, get) => ({
      rig: DEFAULT_T1_RIG,
      inventory: [],
      wallet: {
        credits: 500,
        rep: 10,
        shadowCredits: 0,
        notoriety: 0,
      },
      marketStock: generateMarketStock('init_market_seed', 1),
      rotationCount: 0,
      currentTier: 1,
      isPhantomRig: false,

      initializeForProfile: async (profileId: string) => {
        try {
          const profile = await db.profiles.get(profileId);
          const saved = await loadProfileDomainState<any>(profileId, 'rig');
          if (saved) {
            set({
              rig: saved.rig || DEFAULT_T1_RIG,
              inventory: saved.inventory || [],
              marketStock: saved.marketStock || generateMarketStock(profileId, 1),
              rotationCount: saved.rotationCount || 0,
              currentTier: saved.currentTier || 1,
              wallet: {
                credits: typeof profile?.credits === 'number' ? profile.credits : (saved.wallet?.credits ?? 500),
                rep: typeof profile?.rep === 'number' ? profile.rep : (saved.wallet?.rep ?? 10),
                shadowCredits: saved.wallet?.shadowCredits ?? 0,
                notoriety: saved.wallet?.notoriety ?? 0,
              },
            });
          } else {
            set({
              rig: DEFAULT_T1_RIG,
              inventory: [],
              marketStock: generateMarketStock(profileId, 1),
              rotationCount: 0,
              currentTier: 1,
              wallet: {
                credits: typeof profile?.credits === 'number' ? profile.credits : 500,
                rep: typeof profile?.rep === 'number' ? profile.rep : 10,
                shadowCredits: 0,
                notoriety: 0,
              },
            });
          }
        } catch (e) {
          console.warn('[RIG_INIT] Failed reading profile from Dexie:', e);
        }
      },

      buyPart: async (part: MarketPart, options?: { tradeInInstalled?: boolean; forceInstall?: boolean }) => {
        const { wallet, inventory, marketStock, rig } = get();
        const currentSlotPart = rig[part.slot];
        const isTradeIn = Boolean(options?.tradeInInstalled && currentSlotPart.tier > 1);
        const tradeInRefund = isTradeIn ? Math.round(BASE_PART_PRICES[currentSlotPart.tier] * TRADE_IN_RATIO) : 0;
        const effectiveCost = isTradeIn ? Math.max(0, part.priceCredits - tradeInRefund) : part.priceCredits;

        if (wallet.credits < effectiveCost) {
          return {
            success: false,
            message: isTradeIn
              ? `Insufficient credits for net trade-in upgrade. Need ${effectiveCost} CR (Trade-in gives +${tradeInRefund} CR, current: ${wallet.credits} CR).`
              : `Insufficient credits. Need ${part.priceCredits} CR (you have ${wallet.credits} CR).`
          };
        }

        const newPart: InstalledPart = {
          id: part.id,
          slot: part.slot,
          tier: part.tier,
          condition: part.condition,
          name: part.name,
        };

        const newCredits = wallet.credits - effectiveCost;
        let finalRig = { ...rig };
        let finalInventory = [...inventory];

        if (isTradeIn) {
          // Trade-in: replace installed component directly; previous part is salvaged (not sent to inventory)
          finalRig[part.slot] = newPart;
        } else if (part.tier > currentSlotPart.tier || options?.forceInstall) {
          // Automatic or forced install: previous component moved to inventory if > Tier 1
          if (currentSlotPart.tier > 1) {
            finalInventory.push(currentSlotPart);
          }
          finalRig[part.slot] = newPart;
        } else {
          // Stashed into inventory for manual installation
          finalInventory.push(newPart);
        }

        const newTier = computeRigTier(finalRig);
        const isPhantom = newTier === 5;
        const updatedStock = marketStock.filter(p => p.id !== part.id);

        // Atomic write to Dexie and ProfileStore
        const profile = useProfileStore.getState().currentProfile;
        if (profile) {
          await db.profiles.update(profile.id, { credits: newCredits });
          useProfileStore.setState({
            currentProfile: { ...profile, credits: newCredits }
          });
        }

        set({
          wallet: { ...wallet, credits: newCredits },
          inventory: finalInventory,
          rig: finalRig,
          currentTier: newTier,
          isPhantomRig: isPhantom,
          marketStock: updatedStock,
        });

        invalidateCapabilitiesCache();

        eventBus.emit({
          type: 'NOTIFICATION',
          title: 'HARDWARE UPGRADE ACQUIRED',
          message: isTradeIn
            ? `${part.name} acquired via trade-in (+${tradeInRefund} CR). Net cost: ${effectiveCost} CR. Rig Tier: ${newTier}.`
            : `${part.name} acquired for ${part.priceCredits} CR. Rig Tier: ${newTier}.`,
          severity: 'success',
        });

        return {
          success: true,
          message: isTradeIn
            ? `Upgraded ${part.slot.toUpperCase()} with trade-in: Sold ${currentSlotPart.name} (+${tradeInRefund} CR), equipped ${part.name} (Net: ${effectiveCost} CR). Rig Tier: ${newTier}.`
            : `Purchased ${part.name} for ${part.priceCredits} CR.${part.tier > currentSlotPart.tier || options?.forceInstall ? ` Automatically equipped in ${part.slot.toUpperCase()} slot.` : ' Stored in spare inventory.'}`
        };
      },

      sellPart: async (partId: string, fromSlot?: RigSlotType) => {
        const { rig, inventory, wallet } = get();

        // 1. Selling from installed slot
        if (fromSlot) {
          const installed = rig[fromSlot];
          if (installed.tier === 1) {
            return { success: false, refundedCredits: 0, message: 'Cannot sell starter Tier 1 stock component.' };
          }

          const basePrice = BASE_PART_PRICES[installed.tier];
          const refund = Math.round(basePrice * TRADE_IN_RATIO);
          const newCredits = wallet.credits + refund;

          const newRig = { ...rig, [fromSlot]: DEFAULT_T1_RIG[fromSlot] };
          const newTier = computeRigTier(newRig);

          const profile = useProfileStore.getState().currentProfile;
          if (profile) {
            await db.profiles.update(profile.id, { credits: newCredits });
            useProfileStore.setState({
              currentProfile: { ...profile, credits: newCredits }
            });
          }

          set({
            rig: newRig,
            currentTier: newTier,
            isPhantomRig: newTier === 5,
            wallet: { ...wallet, credits: newCredits },
          });

          invalidateCapabilitiesCache();

          return { success: true, refundedCredits: refund, message: `Sold installed ${installed.name} for ${refund} CR. Reverted to Tier 1 stock.` };
        }

        // 2. Selling from inventory
        const partIdx = inventory.findIndex(p => p.id === partId);
        if (partIdx === -1) {
          return { success: false, refundedCredits: 0, message: 'Part not found in inventory.' };
        }

        const part = inventory[partIdx];
        const basePrice = BASE_PART_PRICES[part.tier];
        const refund = Math.round(basePrice * TRADE_IN_RATIO);
        const newCredits = wallet.credits + refund;

        const newInv = [...inventory];
        newInv.splice(partIdx, 1);

        const profile = useProfileStore.getState().currentProfile;
        if (profile) {
          await db.profiles.update(profile.id, { credits: newCredits });
          useProfileStore.setState({
            currentProfile: { ...profile, credits: newCredits }
          });
        }

        set({
          inventory: newInv,
          wallet: { ...wallet, credits: newCredits },
        });

        invalidateCapabilitiesCache();

        return { success: true, refundedCredits: refund, message: `Sold ${part.name} for ${refund} CR.` };
      },

      installPart: (partId: string) => {
        const { rig, inventory } = get();
        const partIdx = inventory.findIndex(p => p.id === partId);
        if (partIdx === -1) return { success: false, message: 'Part not found in inventory.' };

        const newPart = inventory[partIdx];
        const previousInstalled = rig[newPart.slot];

        const updatedInventory = [...inventory];
        updatedInventory.splice(partIdx, 1);
        if (previousInstalled.tier > 1) {
          updatedInventory.push(previousInstalled);
        }

        const updatedRig: RigStateData = {
          ...rig,
          [newPart.slot]: newPart,
        };

        const newTier = computeRigTier(updatedRig);
        const isPhantom = newTier === 5;

        set({
          rig: updatedRig,
          inventory: updatedInventory,
          currentTier: newTier,
          isPhantomRig: isPhantom,
        });

        invalidateCapabilitiesCache();

        return {
          success: true,
          message: `Installed ${newPart.name} into ${newPart.slot.toUpperCase()} slot. Rig Tier is now ${newTier}.`,
        };
      },

      rotateMarket: (seedString: string) => {
        const { currentTier, rotationCount } = get();
        const nextRotation = rotationCount + 1;
        const newStock = generateMarketStock(`${seedString}_rot_${nextRotation}`, currentTier);
        set({
          marketStock: newStock,
          rotationCount: nextRotation,
        });
      },

      addCredits: async (amount: number) => {
        const next = Math.max(0, get().wallet.credits + amount);
        const profile = useProfileStore.getState().currentProfile;
        if (profile) {
          await db.profiles.update(profile.id, { credits: next });
          useProfileStore.setState({
            currentProfile: { ...profile, credits: next }
          });
        }
        set((state) => ({ wallet: { ...state.wallet, credits: next } }));
      },

      addShadowCredits: (amount: number) => {
        set((state) => ({ wallet: { ...state.wallet, shadowCredits: Math.max(0, state.wallet.shadowCredits + amount) } }));
      },

      addRep: (amount: number) => {
        set((state) => ({ wallet: { ...state.wallet, rep: Math.max(0, state.wallet.rep + amount) } }));
      },

      adjustNotoriety: (delta: number) => {
        set((state) => ({ wallet: { ...state.wallet, notoriety: Math.max(0, Math.min(100, state.wallet.notoriety + delta)) } }));
      },
    })
);

// Save rig changes to profile store domain
useRigStore.subscribe((state) => {
  const profileId = useProfileStore.getState().currentProfile?.id;
  if (!profileId) return;
  saveProfileDomainState(profileId, 'rig', {
    rig: state.rig,
    inventory: state.inventory,
    marketStock: state.marketStock,
    rotationCount: state.rotationCount,
    currentTier: state.currentTier,
    wallet: state.wallet,
  }).catch(() => {});
});
