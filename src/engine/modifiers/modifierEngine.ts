// src/engine/modifiers/modifierEngine.ts
// Pure, memoized modifier computation pipeline (D1, D2)

import {
  StatKey,
  Modifier,
  CapabilitiesContext,
  ComputedCapabilities,
  ModifierProvenance,
  CommandStatModifiers
} from './types';
import { RIG_TIER_LADDER } from '../../data/rigLadder';

export const BASELINE_STATS: Record<StatKey, number> = {
  scanSpeed: 1.0,
  scanPortCap: 100,
  scanHostCap: 1,
  crackRate: 1,
  jobSlots: 1,
  maxSessions: 1,
  graphNodeCap: 12,
  pathfinder: 0,
  storageCap: 50,
  wordlistSize: 10_000,
  proxyHops: 0,
  noiseMult: 1.0,
  timeMult: 1.0,
  heatDecay: 0.5,
  stealthBudget: 0,
  successBonus: 0,
  hintDiscount: 0,
  containmentSpeed: 1.0,
  triageAccuracy: 1.0,
  cascadeDampening: 0.0,
  budgetEfficiency: 1.0,
};

// Evaluate condition predicate against context
function evaluateCondition(condition: string | undefined, ctx: CapabilitiesContext): boolean {
  if (!condition) return true;
  if (condition === 'isNight') return Boolean(ctx.isNight);
  if (condition.startsWith('command:')) {
    const cmd = condition.split(':')[1];
    return ctx.commandName?.toLowerCase() === cmd?.toLowerCase();
  }
  if (ctx.gameState && condition in ctx.gameState) {
    return Boolean(ctx.gameState[condition]);
  }
  return true;
}

// Filter and resolve stacking for modifiers targeting a specific stat
function resolveStacking(mods: Modifier[]): Modifier[] {
  const uniqueMap = new Map<string, Modifier>();
  const highestMap = new Map<string, Modifier>();
  const stackList: Modifier[] = [];

  for (const m of mods) {
    if (m.stacking === 'unique') {
      if (!uniqueMap.has(m.id)) {
        uniqueMap.set(m.id, m);
      }
    } else if (m.stacking === 'highest') {
      const key = `${m.source.kind}:${String(m.target)}`;
      const existing = highestMap.get(key);
      if (!existing || m.value > existing.value) {
        highestMap.set(key, m);
      }
    } else {
      stackList.push(m);
    }
  }

  return [...stackList, ...uniqueMap.values(), ...highestMap.values()];
}

/**
 * Pure calculation of capabilities for a given context.
 * Base -> Add -> Mult -> Min/Max -> Set
 */
export function computeCapabilities(ctx: CapabilitiesContext): ComputedCapabilities {
  const now = ctx.simTime ?? Date.now();

  // 1. Filter active modifiers by expiration and condition
  const activeModifiers = ctx.modifiers.filter(m => {
    if (m.expiresAt && m.expiresAt < now) return false;
    return evaluateCondition(m.condition, ctx);
  });

  const provenanceRecord: Record<StatKey, ModifierProvenance[]> = {
    scanSpeed: [],
    scanPortCap: [],
    scanHostCap: [],
    crackRate: [],
    jobSlots: [],
    maxSessions: [],
    graphNodeCap: [],
    pathfinder: [],
    storageCap: [],
    wordlistSize: [],
    proxyHops: [],
    noiseMult: [],
    timeMult: [],
    heatDecay: [],
    stealthBudget: [],
    successBonus: [],
    hintDiscount: [],
    containmentSpeed: [],
    triageAccuracy: [],
    cascadeDampening: [],
    budgetEfficiency: [],
  };

  const allProvenance: ModifierProvenance[] = [];

  // 2. Compute each StatKey
  const resultStats: Record<StatKey, number> = { ...BASELINE_STATS };
  const statKeys = Object.keys(BASELINE_STATS) as StatKey[];

  for (const stat of statKeys) {
    const statMods = activeModifiers.filter(m => m.target === stat);
    const resolved = resolveStacking(statMods);

    // Group by operation for deterministic pipeline: base -> add -> mult -> min/max -> set
    const adds = resolved.filter(m => m.op === 'add');
    const mults = resolved.filter(m => m.op === 'mult');
    const mins = resolved.filter(m => m.op === 'min');
    const maxs = resolved.filter(m => m.op === 'max');
    const sets = resolved.filter(m => m.op === 'set');

    let currentVal = BASELINE_STATS[stat];

    // 1. HARDWARE BASELINE SETS (Hardware establishes the base capability before skill multipliers)
    const hardwareSets = sets.filter(m => m.source.kind === 'hardware');
    for (const m of hardwareSets) {
      const before = currentVal;
      currentVal = m.value;
      const prov: ModifierProvenance = {
        modifierId: m.id,
        sourceKind: m.source.kind,
        sourceId: m.source.id,
        sourceName: m.source.name || m.source.id,
        target: stat,
        op: 'set',
        value: m.value,
        appliedDelta: currentVal - before,
      };
      provenanceRecord[stat].push(prov);
      allProvenance.push(prov);
    }

    // 2. ADDS (Skills, arsenal attachments, passive traits)
    for (const m of adds) {
      let delta = m.value;
      // Cap skill reductions to at most 40% if reducing requirement / time / noise
      if (m.source.kind === 'skill' && delta < 0) {
        delta = Math.max(delta, -currentVal * 0.40);
      }
      currentVal += delta;
      const prov: ModifierProvenance = {
        modifierId: m.id,
        sourceKind: m.source.kind,
        sourceId: m.source.id,
        sourceName: m.source.name || m.source.id,
        target: stat,
        op: 'add',
        value: m.value,
        appliedDelta: delta,
      };
      provenanceRecord[stat].push(prov);
      allProvenance.push(prov);
    }

    // 3. MULTS (Skills, consumables, gambits)
    for (const m of mults) {
      let factor = m.value;
      // Cap skill reductions of time/noise to no more than 40% discount (i.e. min factor 0.60)
      if (m.source.kind === 'skill' && (stat === 'timeMult' || stat === 'noiseMult') && factor < 0.60) {
        factor = 0.60;
      }
      const before = currentVal;
      currentVal *= factor;
      const prov: ModifierProvenance = {
        modifierId: m.id,
        sourceKind: m.source.kind,
        sourceId: m.source.id,
        sourceName: m.source.name || m.source.id,
        target: stat,
        op: 'mult',
        value: m.value,
        appliedDelta: currentVal - before,
      };
      provenanceRecord[stat].push(prov);
      allProvenance.push(prov);
    }

    // 4. MIN / MAX
    for (const m of mins) {
      const before = currentVal;
      currentVal = Math.min(currentVal, m.value);
      if (currentVal !== before) {
        const prov: ModifierProvenance = {
          modifierId: m.id,
          sourceKind: m.source.kind,
          sourceId: m.source.id,
          sourceName: m.source.name || m.source.id,
          target: stat,
          op: 'min',
          value: m.value,
          appliedDelta: currentVal - before,
        };
        provenanceRecord[stat].push(prov);
        allProvenance.push(prov);
      }
    }

    for (const m of maxs) {
      const before = currentVal;
      currentVal = Math.max(currentVal, m.value);
      if (currentVal !== before) {
        const prov: ModifierProvenance = {
          modifierId: m.id,
          sourceKind: m.source.kind,
          sourceId: m.source.id,
          sourceName: m.source.name || m.source.id,
          target: stat,
          op: 'max',
          value: m.value,
          appliedDelta: currentVal - before,
        };
        provenanceRecord[stat].push(prov);
        allProvenance.push(prov);
      }
    }

    // 5. OVERRIDE SETS (Explicit debuffs or hard system locks that override everything)
    const overrideSets = sets.filter(m => m.source.kind !== 'hardware');
    for (const m of overrideSets) {
      const before = currentVal;
      currentVal = m.value;
      const prov: ModifierProvenance = {
        modifierId: m.id,
        sourceKind: m.source.kind,
        sourceId: m.source.id,
        sourceName: m.source.name || m.source.id,
        target: stat,
        op: 'set',
        value: m.value,
        appliedDelta: currentVal - before,
      };
      provenanceRecord[stat].push(prov);
      allProvenance.push(prov);
    }

    resultStats[stat] = currentVal;
  }

  // 3. Compute command-specific overrides
  const commandOverrides: Record<string, CommandStatModifiers> = {};
  const cmdMods = activeModifiers.filter(m => typeof m.target === 'object' && 'command' in m.target);

  for (const m of cmdMods) {
    const targetObj = m.target as { command: string; stat: 'time' | 'noise' | 'success' };
    const cmdKey = targetObj.command.toLowerCase();
    if (!commandOverrides[cmdKey]) {
      commandOverrides[cmdKey] = {
        timeMult: 1.0,
        noiseMult: 1.0,
        successBonus: 0,
        provenance: []
      };
    }
    const override = commandOverrides[cmdKey];

    if (targetObj.stat === 'time') {
      override.timeMult *= m.value;
    } else if (targetObj.stat === 'noise') {
      override.noiseMult *= m.value;
    } else if (targetObj.stat === 'success') {
      override.successBonus += m.value;
    }

    const prov: ModifierProvenance = {
      modifierId: m.id,
      sourceKind: m.source.kind,
      sourceId: m.source.id,
      sourceName: m.source.name || m.source.id,
      target: `${cmdKey}:${targetObj.stat}`,
      op: m.op,
      value: m.value,
      appliedDelta: m.value,
    };
    override.provenance.push(prov);
    allProvenance.push(prov);
  }

  return {
    ...resultStats,
    commandOverrides,
    provenance: provenanceRecord,
    allProvenance,
  };
}
