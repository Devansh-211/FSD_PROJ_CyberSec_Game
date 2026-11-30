// src/engine/modifiers/capabilities.ts
// Central capabilities resolver pulling from Rig, Skills, and Operation context with robust memoization keys (D1, D4)

import { ComputedCapabilities, Modifier, CapabilitiesContext } from './types';
import { computeCapabilities } from './modifierEngine';
import { rigToModifiers, arsenalToModifiers } from './modifierAdapters';
import { useRigStore } from '../../store/rigStore';
import { useSkillTreeStore } from '../../store/skillTreeStore';
import { useProfileStore } from '../../store/profileStore';
import { SKILL_TREE_V2, LEGACY_SKILL_MODIFIERS } from '../../data/skills/branches';

interface CacheEntry {
  cacheKey: string;
  caps: ComputedCapabilities;
}

let cachedCaps: CacheEntry | null = null;

export function invalidateCapabilitiesCache(): void {
  cachedCaps = null;
}

export const DEFAULT_CAPABILITIES: ComputedCapabilities = computeCapabilities({
  modifiers: [],
});

export function buildCapabilitiesCacheKey(
  rigState: any,
  unlockedSkills: string[],
  ownedArsenal: string[],
  extraModifiers: Modifier[],
  contextOverrides: Partial<CapabilitiesContext>
): string {
  const rigKey = rigState
    ? `${rigState.cpu?.tier}:${rigState.cpu?.condition}_${rigState.gpu?.tier}:${rigState.gpu?.condition}_${rigState.ram?.tier}:${rigState.ram?.condition}_${rigState.uplink?.tier}:${rigState.uplink?.condition}_${rigState.storage?.tier}:${rigState.storage?.condition}_${rigState.cloak?.tier}:${rigState.cloak?.condition}`
    : 'no_rig';

  const skillsKey = [...unlockedSkills].sort().join(',');
  const arsenalKey = [...ownedArsenal].sort().join(',');
  const extraModsKey = extraModifiers.map(m => `${m.id}:${m.op}:${m.value}`).join(';');
  const cmdKey = contextOverrides.commandName || '';
  const nightKey = contextOverrides.isNight ? '1' : '0';

  return `${rigKey}__SKILLS:${skillsKey}__ARS:${arsenalKey}__EXT:${extraModsKey}__CMD:${cmdKey}__NIGHT:${nightKey}`;
}

/**
 * Resolves current active player capabilities given active game state.
 * Uses memoization with a cache key derived from Rig version, Unlocked Skills, Arsenal, and Modifiers.
 */
export function getActiveCapabilities(
  extraModifiers: Modifier[] = [],
  contextOverrides: Partial<CapabilitiesContext> = {}
): ComputedCapabilities {
  const rigState = useRigStore.getState().rig;
  const rigTier = useRigStore.getState().currentTier;
  const rigMods = rigToModifiers(rigState);

  // Combine unlocked skills from both skillTreeStore and profileStore
  const treeSkills = useSkillTreeStore.getState().unlockedNodeIds || [];
  const profileSkills = useProfileStore.getState().currentProfile?.unlockedSkills || [];
  const mergedSkillIds = Array.from(new Set([...treeSkills, ...profileSkills]));

  const skillMods: Modifier[] = [];
  for (const id of mergedSkillIds) {
    const node = SKILL_TREE_V2.find(n => n.id === id);
    if (node && node.modifiers) {
      skillMods.push(...node.modifiers);
    } else if (LEGACY_SKILL_MODIFIERS[id]) {
      skillMods.push(...LEGACY_SKILL_MODIFIERS[id]);
    }
  }

  const ownedArsenal = useProfileStore.getState().currentProfile?.arsenal || [];
  const arsenalMods = arsenalToModifiers(ownedArsenal, rigTier);

  const cacheKey = buildCapabilitiesCacheKey(
    rigState,
    mergedSkillIds,
    ownedArsenal,
    extraModifiers,
    contextOverrides
  );

  if (cachedCaps && cachedCaps.cacheKey === cacheKey) {
    return cachedCaps.caps;
  }

  const allMods: Modifier[] = [
    ...rigMods,
    ...skillMods,
    ...arsenalMods,
    ...extraModifiers,
  ];

  const ctx: CapabilitiesContext = {
    simTime: Date.now(),
    modifiers: allMods,
    ...contextOverrides,
  };

  const computed = computeCapabilities(ctx);
  cachedCaps = {
    cacheKey,
    caps: computed,
  };

  return computed;
}
