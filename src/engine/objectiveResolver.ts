// src/engine/objectiveResolver.ts
// Dynamic resolution and matching for operation objectives across mission types

import type { OperationState, OperationObjective } from './types';

export type ObjectiveCategoryType = 'recon' | 'initial_access' | 'pivot' | 'privesc' | 'loot' | 'exfil';

const CATEGORY_ALIASES: Record<string, string[]> = {
  recon: ['recon', 'discovery', 'scan', 'osint'],
  initial_access: ['initial_access', 'foothold', 'access', 'login', 'breach'],
  pivot: ['pivot', 'tunnel', 'internal', 'routing', 'lateral'],
  privesc: ['privesc', 'escalation', 'root', 'admin', 'elevation'],
  loot: ['loot', 'exfil', 'flag', 'vault', 'crown'],
  exfil: ['exfil', 'loot', 'flag', 'vault', 'crown']
};

/**
 * Dynamically resolves the best objective ID to complete for a given category and operation state.
 * Gracefully handles contract differences (e.g. obj_foothold vs obj_foothold_dmz vs obj_02_foothold).
 */
export function resolveObjectiveId(
  state: OperationState,
  category: ObjectiveCategoryType,
  fallbackId?: string
): string | undefined {
  if (!state || !state.objectives || state.objectives.length === 0) {
    return fallbackId;
  }

  const aliases = CATEGORY_ALIASES[category] || [category];

  // 1. If a fallback ID was specified and it is an uncompleted objective, prioritize it
  if (fallbackId) {
    const directFallback = state.objectives.find(o => o.id === fallbackId && !o.isCompleted);
    if (directFallback) {
      return directFallback.id;
    }
  }

  // 2. Look for the first uncompleted objective strictly matching the category or crown jewel condition
  const categoryMatch = state.objectives.find(o => {
    if (o.isCompleted) return false;
    if (aliases.includes(o.category)) return true;
    if ((category === 'exfil' || category === 'loot') && o.isCrownJewel) return true;
    return false;
  });

  if (categoryMatch) {
    return categoryMatch.id;
  }

  // 3. Look for an uncompleted objective whose ID contains any alias substring
  const idSubstringMatch = state.objectives.find(o => {
    if (o.isCompleted) return false;
    const lowerId = o.id.toLowerCase();
    return aliases.some(alias => lowerId.includes(alias));
  });

  if (idSubstringMatch) {
    return idSubstringMatch.id;
  }

  // 4. Look for an uncompleted objective whose description contains any alias
  const descMatch = state.objectives.find(o => {
    if (o.isCompleted) return false;
    const lowerDesc = o.description.toLowerCase();
    return aliases.some(alias => lowerDesc.includes(alias));
  });

  if (descMatch) {
    return descMatch.id;
  }

  // 5. If fallback ID exists in the objectives list (even if already marked), return it
  if (fallbackId && state.objectives.some(o => o.id === fallbackId)) {
    return fallbackId;
  }

  // 6. Return first matching completed objective if none are pending (to prevent nulls)
  const anyCategoryMatch = state.objectives.find(o =>
    aliases.includes(o.category) || ((category === 'exfil' || category === 'loot') && o.isCrownJewel)
  );
  if (anyCategoryMatch) {
    return anyCategoryMatch.id;
  }

  return fallbackId || state.objectives[0]?.id;
}
