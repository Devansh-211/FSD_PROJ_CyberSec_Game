// src/store/skillTreeStore.ts
// Zustand store for Skill Tree V2 progression, respec, and modifiers (D4, D7)
// Synchronizes unlocked skill nodes with ProfileRecord in Dexie and invalidates capability cache

import { create } from 'zustand';
import { SKILL_TREE_V2, SkillNodeV2 } from '../data/skills/branches';
import { Modifier } from '../engine/modifiers/types';
import { useRigStore } from './rigStore';
import { useProfileStore } from './profileStore';
import { db } from '../db/database';
import { saveProfileDomainState, loadProfileDomainState } from '../db/persistence';
import { invalidateCapabilitiesCache } from '../engine/modifiers/capabilities';

interface SkillTreeState {
  unlockedNodeIds: string[];
  skillPoints: number;
  respecCount: number;

  // Actions
  initializeForProfile: (profileId: string) => Promise<void>;
  unlockNode: (nodeId: string) => Promise<{ success: boolean; message: string }>;
  respecSkills: () => Promise<{ success: boolean; refundedPoints: number; costCredits: number; message: string }>;
  awardSkillPoints: (points: number) => void;
  getActiveSkillModifiers: () => Modifier[];
}

export const useSkillTreeStore = create<SkillTreeState>((set, get) => ({
  unlockedNodeIds: ['recon_efficient'], // Starter skill
  skillPoints: 2,
  respecCount: 0,

  initializeForProfile: async (profileId: string) => {
    try {
      const profile = await db.profiles.get(profileId);
      const saved = await loadProfileDomainState<any>(profileId, 'skillTree');
      if (saved) {
        set({
          unlockedNodeIds: saved.unlockedNodeIds || (profile?.unlockedSkills?.length ? profile.unlockedSkills : ['recon_efficient']),
          skillPoints: typeof saved.skillPoints === 'number' ? saved.skillPoints : 2,
          respecCount: typeof saved.respecCount === 'number' ? saved.respecCount : 0,
        });
      } else {
        const initialNodes = profile?.unlockedSkills?.length ? profile.unlockedSkills : ['recon_efficient'];
        set({
          unlockedNodeIds: initialNodes,
          skillPoints: 2,
          respecCount: 0,
        });
      }
      invalidateCapabilitiesCache();
    } catch (e) {
      console.warn('[SKILL_TREE_INIT] Failed loading profile skills:', e);
    }
  },

      unlockNode: async (nodeId: string) => {
        const { unlockedNodeIds, skillPoints } = get();
        if (unlockedNodeIds.includes(nodeId)) {
          return { success: false, message: 'Skill node already unlocked.' };
        }

        const node = SKILL_TREE_V2.find(n => n.id === nodeId);
        if (!node) return { success: false, message: 'Skill node not found.' };

        // Check prerequisites
        for (const prereq of node.prerequisites) {
          if (!unlockedNodeIds.includes(prereq)) {
            const prereqNode = SKILL_TREE_V2.find(n => n.id === prereq);
            return { success: false, message: `Requires prerequisite: ${prereqNode?.name || prereq}` };
          }
        }

        if (skillPoints < node.costPoints) {
          return { success: false, message: `Need ${node.costPoints} skill point(s) (you have ${skillPoints}).` };
        }

        const nextSkills = [...unlockedNodeIds, nodeId];
        set({
          unlockedNodeIds: nextSkills,
          skillPoints: skillPoints - node.costPoints,
        });

        // Sync with ProfileStore and Dexie
        const profile = useProfileStore.getState().currentProfile;
        if (profile) {
          const profileSkills = Array.from(new Set([...(profile.unlockedSkills || []), nodeId]));
          await db.profiles.update(profile.id, { unlockedSkills: profileSkills });
          useProfileStore.setState({
            currentProfile: { ...profile, unlockedSkills: profileSkills }
          });
        }

        invalidateCapabilitiesCache();

        return { success: true, message: `Acquired skill: ${node.name}!` };
      },

      respecSkills: async () => {
        const { unlockedNodeIds, respecCount } = get();
        let totalSpent = 0;
        for (const id of unlockedNodeIds) {
          const node = SKILL_TREE_V2.find(n => n.id === id);
          if (node) totalSpent += node.costPoints;
        }

        const cost = respecCount === 0 ? 0 : respecCount * 250;
        const rigWallet = useRigStore.getState().wallet;

        if (cost > 0 && rigWallet.credits < cost) {
          return { success: false, refundedPoints: 0, costCredits: cost, message: `Respec costs ${cost} CR (you have ${rigWallet.credits} CR).` };
        }

        if (cost > 0) {
          await useRigStore.getState().addCredits(-cost);
        }

        set((state) => ({
          unlockedNodeIds: [],
          skillPoints: state.skillPoints + totalSpent,
          respecCount: state.respecCount + 1,
        }));

        // Sync with ProfileStore and Dexie
        const profile = useProfileStore.getState().currentProfile;
        if (profile) {
          await db.profiles.update(profile.id, { unlockedSkills: [] });
          useProfileStore.setState({
            currentProfile: { ...profile, unlockedSkills: [] }
          });
        }

        invalidateCapabilitiesCache();

        return {
          success: true,
          refundedPoints: totalSpent,
          costCredits: cost,
          message: `Skill tree reset! Refunded ${totalSpent} points.${cost > 0 ? ` Paid ${cost} CR.` : ' (Free first respec).'}`
        };
      },

      awardSkillPoints: (points: number) => {
        set((state) => ({ skillPoints: state.skillPoints + points }));
      },

      getActiveSkillModifiers: () => {
        const { unlockedNodeIds } = get();
        const mods: Modifier[] = [];
        for (const id of unlockedNodeIds) {
          const node = SKILL_TREE_V2.find(n => n.id === id);
          if (node && node.modifiers) {
            mods.push(...node.modifiers);
          }
        }
        return mods;
      },
    })
);

// Subscribe to skill tree changes and save per-profile
useSkillTreeStore.subscribe((state) => {
  const profileId = useProfileStore.getState().currentProfile?.id;
  if (!profileId) return;
  saveProfileDomainState(profileId, 'skillTree', {
    unlockedNodeIds: state.unlockedNodeIds,
    skillPoints: state.skillPoints,
    respecCount: state.respecCount,
  }).catch(() => {});
});
