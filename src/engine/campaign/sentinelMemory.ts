// src/engine/campaign/sentinelMemory.ts
// Sentinel Persistent SOC Adversary Memory & Adaptive Counter-Rules (Stage 4)

export interface SentinelAdaptiveRule {
  id: string;
  triggerTechnique: string;
  ruleName: string;
  description: string;
  heatMultiplier: number;
  addedAt: string;
}

export interface SentinelProfileMemory {
  profileId: string;
  techniqueUsageCounts: Record<string, number>;
  activeRules: SentinelAdaptiveRule[];
}

const STORAGE_PREFIX = 'phantom_sentinel_mem_';

const RULE_TEMPLATES: Record<string, { ruleName: string; description: string; heatMultiplier: number }> = {
  'T1046': {
    ruleName: 'Edge IDS Aggressive SYN Rule',
    description: 'Adversary detected scanning perimeter ports repetitively. SYN scan detection sensitivity increased (+100% heat).',
    heatMultiplier: 2.0,
  },
  'T1110': {
    ruleName: 'Automated Account Lockout & Fail2Ban',
    description: 'Repeated brute-force password cracking observed. Authentication failures trigger rapid alert escalation (+75% heat).',
    heatMultiplier: 1.75,
  },
  'T1021.004': {
    ruleName: 'Lateral SSH Bastion Alert',
    description: 'Lateral SSH movement pattern cataloged by defensive SOC. Remote shells monitored with heightened scrutiny (+50% heat).',
    heatMultiplier: 1.5,
  },
  'T1558.003': {
    ruleName: 'Kerberoast Honey-SPN Sentinel',
    description: 'Repetitive TGS ticket requests observed across directory domains. Honey-SPN tripwires armed across Active Directory.',
    heatMultiplier: 2.2,
  },
};

export class SentinelMemoryEngine {
  private static memoryCache: Map<string, SentinelProfileMemory> = new Map();

  private static loadMemory(profileId: string): SentinelProfileMemory {
    if (typeof window === 'undefined') {
      if (!this.memoryCache.has(profileId)) {
        this.memoryCache.set(profileId, { profileId, techniqueUsageCounts: {}, activeRules: [] });
      }
      return this.memoryCache.get(profileId)!;
    }
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${profileId}`);
      if (!raw) return { profileId, techniqueUsageCounts: {}, activeRules: [] };
      return JSON.parse(raw);
    } catch {
      return { profileId, techniqueUsageCounts: {}, activeRules: [] };
    }
  }

  private static saveMemory(memory: SentinelProfileMemory): void {
    if (typeof window === 'undefined') {
      this.memoryCache.set(memory.profileId, memory);
      return;
    }
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${memory.profileId}`, JSON.stringify(memory));
    } catch {
      // Ignore storage errors in test/headless environments
    }
  }

  /**
   * Records a technique execution. After 3 uses across campaign operations,
   * Sentinel creates an adaptive counter-rule.
   */
  public static recordTechniqueUsage(
    profileId: string,
    techniqueId: string
  ): { count: number; newRule?: SentinelAdaptiveRule } {
    const memory = this.loadMemory(profileId);
    const current = (memory.techniqueUsageCounts[techniqueId] || 0) + 1;
    memory.techniqueUsageCounts[techniqueId] = current;

    let newRule: SentinelAdaptiveRule | undefined;

    // Trigger rule upon reaching 3 repeats if not already active
    if (current >= 3 && !memory.activeRules.some(r => r.triggerTechnique === techniqueId)) {
      const template = RULE_TEMPLATES[techniqueId] || {
        ruleName: `Adaptive Heuristic Rule: ${techniqueId}`,
        description: `Adversary signature for ${techniqueId} cataloged after ${current} detections. Alert threshold sharpened.`,
        heatMultiplier: 1.5,
      };

      newRule = {
        id: `sentinel_rule_${techniqueId}_${Date.now()}`,
        triggerTechnique: techniqueId,
        ruleName: template.ruleName,
        description: template.description,
        heatMultiplier: template.heatMultiplier,
        addedAt: new Date().toISOString(),
      };

      memory.activeRules.push(newRule);
    }

    this.saveMemory(memory);
    return { count: current, newRule };
  }

  /**
   * Retrieves active counter-rules for an operator profile
   */
  public static getActiveRules(profileId: string): SentinelAdaptiveRule[] {
    return this.loadMemory(profileId).activeRules;
  }

  /**
   * Computes the combined heat multiplier for a given technique based on Sentinel memory
   */
  public static getHeatMultiplier(profileId: string, techniqueId: string): number {
    const rules = this.getActiveRules(profileId);
    const matching = rules.find(r => r.triggerTechnique === techniqueId);
    return matching ? matching.heatMultiplier : 1.0;
  }

  /**
   * Resets Sentinel memory for a profile (e.g. upon profile wipe or NG+)
   */
  public static reset(profileId: string): void {
    this.memoryCache.delete(profileId);
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(`${STORAGE_PREFIX}${profileId}`);
      } catch {
        // Ignore
      }
    }
  }
}
