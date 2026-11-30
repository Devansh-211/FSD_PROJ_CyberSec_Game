// src/engine/modifiers/types.ts
// Single source of truth modifier pipeline types (D1)

export type StatKey =
  | 'scanSpeed'
  | 'scanPortCap'
  | 'scanHostCap'
  | 'crackRate'
  | 'jobSlots'
  | 'maxSessions'
  | 'graphNodeCap'
  | 'pathfinder'
  | 'storageCap'
  | 'wordlistSize'
  | 'proxyHops'
  | 'noiseMult'
  | 'timeMult'
  | 'heatDecay'
  | 'stealthBudget'
  | 'successBonus'
  | 'hintDiscount'
  | 'containmentSpeed'
  | 'triageAccuracy'
  | 'cascadeDampening'
  | 'budgetEfficiency';

export interface CommandSpecificTarget {
  command: string;
  stat: 'time' | 'noise' | 'success';
}

export type ModifierTarget = StatKey | CommandSpecificTarget;

export interface ModifierSource {
  kind: 'hardware' | 'skill' | 'item' | 'consumable' | 'gambit' | 'trait' | 'complication';
  id: string;
  name?: string;
}

export interface Modifier {
  id: string;
  source: ModifierSource;
  target: ModifierTarget;
  op: 'add' | 'mult' | 'min' | 'max' | 'set';
  value: number;
  condition?: string;          // named predicate over game state (e.g. 'isNight', 'isSSH')
  stacking: 'stack' | 'highest' | 'unique';
  expiresAt?: number;          // sim-time for temporary effects
}

export interface ModifierProvenance {
  modifierId: string;
  sourceKind: ModifierSource['kind'];
  sourceId: string;
  sourceName: string;
  target: string;
  op: 'add' | 'mult' | 'min' | 'max' | 'set';
  value: number;
  appliedDelta: number;
}

export interface CommandStatModifiers {
  timeMult: number;
  noiseMult: number;
  successBonus: number;
  provenance: ModifierProvenance[];
}

export interface ComputedCapabilities {
  // Numeric and boolean stats
  scanSpeed: number;        // Multiplier (1.0 = baseline, 2.0 = 2x speed)
  scanPortCap: number;      // Max ports per scan (100 -> 65535)
  scanHostCap: number;      // Max hosts per sweep (1 -> 256)
  crackRate: number;        // GPU relative crack power (1 -> 1500)
  jobSlots: number;         // Concurrent compute jobs (1 -> 4)
  maxSessions: number;      // Maximum terminal instances (1 -> 8)
  graphNodeCap: number;     // Maximum nodes visible without fog (-1 or Infinity for unlimited)
  pathfinder: number;       // 0 = off, 1 = basic, 2 = full, 3 = full+
  storageCap: number;       // Storage in MB (50 -> 20000)
  wordlistSize: number;     // Wordlist entry cap (10_000 -> 100_000_000)
  proxyHops: number;        // Cloak hops (0 -> 5)
  noiseMult: number;        // Global noise multiplier (1.0 = normal, 0.8 = -20%)
  timeMult: number;         // Global action time multiplier (1.0 = normal)
  heatDecay: number;        // Heat decay rate per minute (0.5x -> 1.5x)
  stealthBudget: number;    // Bonus stealth points before alert
  successBonus: number;     // Base success % bonus on dice/checks
  hintDiscount: number;     // Discount % on hints (0 -> 50%)
  containmentSpeed: number; // Incident containment rate multiplier (1.0 = baseline, 1.5 = +50%)
  triageAccuracy: number;   // Automated triage precision bonus (0 -> 50%)
  cascadeDampening: number; // Infrastructure cascade propagation reduction (0 -> 80%)
  budgetEfficiency: number; // Mitigation action cost reduction (1.0 = normal, 0.7 = -30%)

  // Command-specific overrides lookup: `${command}:${stat}`
  commandOverrides: Record<string, CommandStatModifiers>;

  // Provenance list for debugging and Effects Inspector
  provenance: Record<StatKey, ModifierProvenance[]>;
  allProvenance: ModifierProvenance[];
}

export interface CapabilitiesContext {
  simTime?: number;
  activeHostId?: string;
  isNight?: boolean;
  commandName?: string;
  gameState?: Record<string, any>;
  modifiers: Modifier[];
}
