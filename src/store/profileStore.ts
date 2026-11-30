// src/store/profileStore.ts
// Zustand store for player profile, progression, XP, and ranks (D4, D5)
// Synchronized with Dexie IndexedDB and skills/rig engines

import { create } from 'zustand';
import { db } from '../db/database';
import { createNewProfile } from '../db/persistence';
import type { ProfileRecord, PlayerRank } from '../engine/types';
import { SKILL_TREE_CATALOG, ARSENAL_CATALOG } from '../engine/skillsCatalog';
import { SKILL_TREE_V2 } from '../data/skills/branches';
import { useSkillTreeStore } from './skillTreeStore';
import { useRigStore } from './rigStore';
import { useCampaignStore } from './campaignStore';
import { useITAdminStore } from './itAdminStore';
import { flushSyncQueue } from '../db/persistence';
import { invalidateCapabilitiesCache } from '../engine/modifiers/capabilities';

import { verifyPasscode, hashPasscode, generateSalt } from '../engine/auth';

interface ProfileState {
  currentProfile: ProfileRecord | null;
  profilesList: ProfileRecord[];
  isLoading: boolean;
  isSessionLocked: boolean;
  authenticatedProfileId: string | null;
  isCloudSynced: boolean;

  // Actions
  loadAllProfiles: () => Promise<void>;
  selectProfile: (profileId: string) => Promise<void>;
  authenticateProfile: (profileId: string, passcode?: string) => Promise<{ success: boolean; message: string }>;
  lockSession: () => void;
  unlockSession: (passcode: string) => Promise<{ success: boolean; message: string }>;
  createProfile: (handle: string, avatar?: string, passcode?: string) => Promise<ProfileRecord>;
  loginCloud: (callsign: string, passcode: string) => Promise<{ success: boolean; message: string }>;
  registerCloud: (callsign: string, passcode: string) => Promise<{ success: boolean; message: string }>;
  restoreCloudSession: () => Promise<boolean>;
  logout: () => Promise<void>;
  setPasscode: (profileId: string, passcode: string) => Promise<void>;
  deleteProfile: (profileId: string) => Promise<void>;
  acceptSafetyNotice: () => Promise<void>;
  addXP: (amount: number) => Promise<void>;
  addCredits: (amount: number) => Promise<void>;
  addRep: (amount: number) => Promise<void>;
  unlockSkill: (skillId: string) => Promise<{ success: boolean; message: string }>;
  purchaseArsenalItem: (itemId: string) => Promise<{ success: boolean; message: string }>;
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  currentProfile: null,
  profilesList: [],
  isLoading: false,
  isSessionLocked: false,
  authenticatedProfileId: null,
  isCloudSynced: false,

  loadAllProfiles: async () => {
    try {
      const list = await db.profiles.toArray();
      set({ profilesList: list, isLoading: false });

      // Non-blocking attempt to restore cloud session in background
      get().restoreCloudSession().catch(() => {});
    } catch (err) {
      console.error('Failed to load profiles from IndexedDB:', err);
      set({ isLoading: false });
    }
  },

  selectProfile: async (profileId: string) => {
    const prof = await db.profiles.get(profileId);
    if (prof) {
      if (prof.isProtected) {
        set({ currentProfile: prof, isSessionLocked: true, authenticatedProfileId: null });
        return;
      }
      const now = new Date().toISOString();
      await db.profiles.update(profileId, { lastPlayed: now });
      prof.lastPlayed = now;
      set({ currentProfile: prof, isSessionLocked: false, authenticatedProfileId: prof.id });
      get().loadAllProfiles();

      // Synchronize all domain stores
      await useRigStore.getState().initializeForProfile(profileId);
      await useSkillTreeStore.getState().initializeForProfile(profileId);
      await useITAdminStore.getState().initializeForProfile(profileId);
      useCampaignStore.getState().initializeForProfile(profileId);
      invalidateCapabilitiesCache();
      flushSyncQueue(profileId).catch(() => {});
    }
  },

  authenticateProfile: async (profileId: string, passcode?: string) => {
    const prof = await db.profiles.get(profileId);
    if (!prof) {
      return { success: false, message: 'Operator dossier not found.' };
    }

    if (prof.isProtected && prof.pinHash && prof.salt) {
      if (!passcode) {
        return { success: false, message: 'Operator passcode required.' };
      }
      const valid = await verifyPasscode(passcode, prof.salt, prof.pinHash);
      if (!valid) {
        return { success: false, message: 'Invalid operator passcode. Authentication denied.' };
      }
    }

    const now = new Date().toISOString();
    await db.profiles.update(profileId, { lastPlayed: now });
    prof.lastPlayed = now;
    set({ currentProfile: prof, isSessionLocked: false, authenticatedProfileId: prof.id });
    await useRigStore.getState().initializeForProfile(profileId);
    await useSkillTreeStore.getState().initializeForProfile(profileId);
    await useITAdminStore.getState().initializeForProfile(profileId);
    useCampaignStore.getState().initializeForProfile(profileId);
    invalidateCapabilitiesCache();
    flushSyncQueue(profileId).catch(() => {});
    return { success: true, message: 'Authenticated successfully.' };
  },

  loginCloud: async (callsign: string, passcode: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callsign, passcode }),
      });
      
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return {
          success: false,
          message: 'Cloud service unavailable. The backend API is not running or DATABASE_URL is not configured on this host. Use Local Dossier mode for offline play.',
        };
      }

      const text = await res.text();
      let data: any;
      try {
        data = JSON.parse(text);
      } catch {
        return {
          success: false,
          message: 'Invalid response from cloud gateway. Use Local Dossier mode for offline play.',
        };
      }

      if (!res.ok) {
        return { success: false, message: data.error || 'Cloud authentication failed.' };
      }

      // Check if profile exists locally in IndexedDB, or create local mirror
      let localProf = await db.profiles.get(data.profile.id);
      if (!localProf) {
        localProf = {
          id: data.profile.id,
          handle: data.profile.callsign,
          avatar: 'specter',
          rank: 'Trainee',
          xp: 0,
          credits: 500,
          rep: 10,
          createdAt: new Date().toISOString(),
          lastPlayed: new Date().toISOString(),
          hasSeenSafetyNotice: true,
          unlockedSkills: ['recon_efficient'],
          arsenal: ['basic_terminal'],
        };
        await db.profiles.put(localProf);
      }

      set({
        currentProfile: localProf,
        isSessionLocked: false,
        authenticatedProfileId: localProf.id,
        isCloudSynced: true,
      });

      // Hydrate state from cloud
      try {
        const syncRes = await fetch('/api/profile/sync');
        const syncContentType = syncRes.headers.get('content-type') || '';
        if (syncRes.ok && syncContentType.includes('application/json')) {
          const syncData = await syncRes.json();
          if (syncData.state) {
            // Apply synced state to local stores
            if (syncData.state.rig) {
              useRigStore.setState({ rig: syncData.state.rig.rig || useRigStore.getState().rig });
            }
            if (syncData.state.skillTree) {
              useSkillTreeStore.setState({
                unlockedNodeIds: syncData.state.skillTree.unlockedNodeIds || ['recon_efficient'],
                skillPoints: syncData.state.skillTree.skillPoints ?? 2,
              });
            }
          }
        }
      } catch {
        // Offline / sync fallback
      }

      await useRigStore.getState().initializeForProfile(localProf.id);
      await useSkillTreeStore.getState().initializeForProfile(localProf.id);
      await useITAdminStore.getState().initializeForProfile(localProf.id);
      useCampaignStore.getState().initializeForProfile(localProf.id);
      invalidateCapabilitiesCache();

      await get().loadAllProfiles();
      return { success: true, message: `Welcome, Operator ${data.profile.callsign}. Cloud session active.` };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Network error during cloud login.' };
    }
  },

  registerCloud: async (callsign: string, passcode: string) => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callsign, passcode }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return {
          success: false,
          message: 'Cloud service unavailable. The backend API is not running or DATABASE_URL is not configured on this host. Use Local Dossier mode for offline play.',
        };
      }

      const text = await res.text();
      let data: any;
      try {
        data = JSON.parse(text);
      } catch {
        return {
          success: false,
          message: 'Invalid response from cloud gateway. Use Local Dossier mode for offline play.',
        };
      }

      if (!res.ok) {
        return { success: false, message: data.error || 'Cloud registration failed.' };
      }

      const now = new Date().toISOString();
      const localProf: ProfileRecord = {
        id: data.profile.id,
        handle: data.profile.callsign,
        avatar: 'specter',
        rank: 'Trainee',
        xp: 0,
        credits: 500,
        rep: 10,
        createdAt: now,
        lastPlayed: now,
        hasSeenSafetyNotice: true,
        unlockedSkills: ['recon_efficient'],
        arsenal: ['basic_terminal'],
      };

      await db.profiles.put(localProf);
      set({
        currentProfile: localProf,
        isSessionLocked: false,
        authenticatedProfileId: localProf.id,
        isCloudSynced: true,
      });

      await useRigStore.getState().initializeForProfile(localProf.id);
      await useSkillTreeStore.getState().initializeForProfile(localProf.id);
      await useITAdminStore.getState().initializeForProfile(localProf.id);
      useCampaignStore.getState().initializeForProfile(localProf.id);
      invalidateCapabilitiesCache();

      await get().loadAllProfiles();
      return { success: true, message: `Operator dossier ${data.profile.callsign} provisioned in cloud.` };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Network error during cloud registration.' };
    }
  },

  restoreCloudSession: async () => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1200);
      const res = await fetch('/api/auth/me', { signal: controller.signal });
      clearTimeout(timeoutId);
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data?.profile?.profileId) {
          let local = await db.profiles.get(data.profile.profileId);
          if (local) {
            set({
              currentProfile: local,
              isSessionLocked: false,
              authenticatedProfileId: local.id,
              isCloudSynced: true,
            });
            await useRigStore.getState().initializeForProfile(local.id);
            await useSkillTreeStore.getState().initializeForProfile(local.id);
            await useITAdminStore.getState().initializeForProfile(local.id);
            useCampaignStore.getState().initializeForProfile(local.id);
            invalidateCapabilitiesCache();
            return true;
          }
        }
      }
    } catch {
      // Ignore network errors or timeouts gracefully
    }
    return false;
  },

  logout: async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors
    }
    set({
      currentProfile: null,
      isSessionLocked: false,
      authenticatedProfileId: null,
      isCloudSynced: false,
    });
  },

  lockSession: () => {
    set({ isSessionLocked: true });
  },

  unlockSession: async (passcode: string) => {
    const curr = get().currentProfile;
    if (!curr) return { success: false, message: 'No active operator profile.' };
    if (!curr.isProtected) {
      set({ isSessionLocked: false });
      return { success: true, message: 'Session unlocked.' };
    }

    if (curr.salt && curr.pinHash) {
      const valid = await verifyPasscode(passcode, curr.salt, curr.pinHash);
      if (!valid) {
        return { success: false, message: 'Invalid passcode.' };
      }
    }

    set({ isSessionLocked: false });
    return { success: true, message: 'Session unlocked.' };
  },

  setPasscode: async (profileId: string, passcode: string) => {
    const salt = generateSalt();
    const pinHash = await hashPasscode(passcode, salt);
    await db.profiles.update(profileId, { salt, pinHash, isProtected: true });
    set(state => {
      const updatedList = state.profilesList.map(p => p.id === profileId ? { ...p, salt, pinHash, isProtected: true } : p);
      const updatedCurr = state.currentProfile?.id === profileId ? { ...state.currentProfile, salt, pinHash, isProtected: true } : state.currentProfile;
      return { profilesList: updatedList, currentProfile: updatedCurr };
    });
  },

  createProfile: async (handle: string, avatar: string = 'specter', passcode?: string) => {
    const newProf = await createNewProfile(handle, avatar, passcode);
    set(state => ({
      profilesList: [...state.profilesList, newProf],
      currentProfile: newProf,
      isSessionLocked: false,
      authenticatedProfileId: newProf.id,
    }));
    await useRigStore.getState().initializeForProfile(newProf.id);
    await useSkillTreeStore.getState().initializeForProfile(newProf.id);
    await useITAdminStore.getState().initializeForProfile(newProf.id);
    useCampaignStore.getState().initializeForProfile(newProf.id);
    invalidateCapabilitiesCache();
    return newProf;
  },

  deleteProfile: async (profileId: string) => {
    await db.profiles.delete(profileId);
    await db.progress.delete(profileId);
    await db.stats.delete(profileId);
    useCampaignStore.getState().deleteProfileCampaign(profileId);
    set(state => {
      const nextList = state.profilesList.filter(p => p.id !== profileId);
      const nextCurrent = state.currentProfile?.id === profileId ? (nextList[0] || null) : state.currentProfile;
      if (nextCurrent) {
        useCampaignStore.getState().initializeForProfile(nextCurrent.id);
      }
      return {
        profilesList: nextList,
        currentProfile: nextCurrent,
      };
    });
  },

  acceptSafetyNotice: async () => {
    const curr = get().currentProfile;
    if (!curr) return;
    await db.profiles.update(curr.id, { hasSeenSafetyNotice: true });
    set({
      currentProfile: { ...curr, hasSeenSafetyNotice: true },
    });
  },

  addXP: async (amount: number) => {
    const curr = get().currentProfile;
    if (!curr) return;
    const newXP = curr.xp + amount;

    // Check rank thresholds
    let newRank: PlayerRank = curr.rank;
    if (newXP >= 5000) newRank = 'Ghost';
    else if (newXP >= 2500) newRank = 'Lead Operator';
    else if (newXP >= 1500) newRank = 'Senior Operator';
    else if (newXP >= 800) newRank = 'Red Team Associate';
    else if (newXP >= 300) newRank = 'Junior Operator';

    await db.profiles.update(curr.id, { xp: newXP, rank: newRank });
    set({
      currentProfile: { ...curr, xp: newXP, rank: newRank },
    });
  },

  addCredits: async (amount: number) => {
    const curr = get().currentProfile;
    if (!curr) return;
    const newCreds = Math.max(0, curr.credits + amount);
    await db.profiles.update(curr.id, { credits: newCreds });
    set({
      currentProfile: { ...curr, credits: newCreds },
    });
    // Sync rigStore wallet
    useRigStore.setState(state => ({
      wallet: { ...state.wallet, credits: newCreds }
    }));
  },

  addRep: async (amount: number) => {
    const curr = get().currentProfile;
    if (!curr) return;
    const newRep = Math.max(0, curr.rep + amount);
    await db.profiles.update(curr.id, { rep: newRep });
    set({
      currentProfile: { ...curr, rep: newRep },
    });
    useRigStore.setState(state => ({
      wallet: { ...state.wallet, rep: newRep }
    }));
  },

  unlockSkill: async (skillId: string) => {
    const curr = get().currentProfile;
    if (!curr) return { success: false, message: 'No active operator profile' };

    // Support both V2 skills (priority) and legacy V1 skills
    const nodeV2 = SKILL_TREE_V2.find(n => n.id === skillId);
    const skillV1 = SKILL_TREE_CATALOG.find(s => s.id === skillId);

    if (!nodeV2 && !skillV1) {
      return { success: false, message: 'Skill not recognized' };
    }

    const skillName = nodeV2 ? nodeV2.name : skillV1!.name;
    const unlocked = curr.unlockedSkills || [];
    if (unlocked.includes(skillId)) {
      return { success: false, message: 'Skill already mastered' };
    }

    // Check prerequisites
    if (nodeV2) {
      for (const prereq of nodeV2.prerequisites) {
        if (!unlocked.includes(prereq)) {
          const prereqNode = SKILL_TREE_V2.find(n => n.id === prereq);
          return { success: false, message: `Prerequisite required: ${prereqNode?.name || prereq}` };
        }
      }
    } else if (skillV1?.prerequisiteId && !unlocked.includes(skillV1.prerequisiteId)) {
      const prereq = SKILL_TREE_CATALOG.find(s => s.id === skillV1.prerequisiteId);
      return { success: false, message: `Prerequisite required: ${prereq?.name || skillV1.prerequisiteId}` };
    }

    const nextSkills = [...unlocked, skillId];

    await db.profiles.update(curr.id, {
      unlockedSkills: nextSkills,
    });

    set({
      currentProfile: {
        ...curr,
        unlockedSkills: nextSkills,
      },
    });

    // Sync with skillTreeStore
    useSkillTreeStore.setState(state => ({
      unlockedNodeIds: Array.from(new Set([...state.unlockedNodeIds, skillId]))
    }));

    invalidateCapabilitiesCache();

    return { success: true, message: `Mastered skill: ${skillName}` };
  },

  purchaseArsenalItem: async (itemId: string) => {
    const curr = get().currentProfile;
    if (!curr) return { success: false, message: 'No active operator profile' };

    const rigTier = useRigStore.getState().currentTier;
    if (rigTier < 5) {
      return {
        success: false,
        message: `Clearance Denied: Arsenal Black Market requires Rig Tier 5 (Phantom Spec). Current: Tier ${rigTier}.`,
      };
    }

    const item = ARSENAL_CATALOG.find(a => a.id === itemId);
    if (!item) return { success: false, message: 'Arsenal item not recognized' };

    const owned = curr.arsenal || [];
    if (owned.includes(itemId)) {
      return { success: false, message: 'Arsenal hardware already acquired' };
    }

    if (curr.credits < item.costCredits) {
      return { success: false, message: `Insufficient capital: Requires ¤ ${item.costCredits} Credits (Current: ¤ ${curr.credits})` };
    }

    const nextCredits = curr.credits - item.costCredits;
    const nextArsenal = [...owned, itemId];

    await db.profiles.update(curr.id, {
      credits: nextCredits,
      arsenal: nextArsenal,
    });

    set({
      currentProfile: {
        ...curr,
        credits: nextCredits,
        arsenal: nextArsenal,
      },
    });

    useRigStore.setState(state => ({
      wallet: { ...state.wallet, credits: nextCredits }
    }));

    invalidateCapabilitiesCache();

    return { success: true, message: `Acquired tactical arsenal: ${item.name}` };
  },
}));
