// src/engine/modifiers/commandGate.ts
// Command requirements, capability gating, and teaching messages (D2, D4)

import { ComputedCapabilities } from './types';
import { RigSlotType, RigTier } from '../../data/rigLadder';

export interface CommandRequirement {
  stat: keyof ComputedCapabilities;
  minValue: number;
  requiredSlot: RigSlotType;
  requiredTier: RigTier;
  softGate?: boolean; // if true, runs with penalty/ETA; if false, hard blocks
  teachingMessage: string;
}

export interface GateCheckResult {
  allowed: boolean;
  isSoftGate: boolean;
  reason?: string;
  teachingMessage?: string;
  recommendedSlot?: RigSlotType;
  recommendedTier?: RigTier;
  simSecondsCost: number;
  noiseMultiplier: number;
}

export class CommandGate {
  /**
   * Evaluates command against player's current computed capabilities
   */
  public static check(
    cmd: string,
    caps: ComputedCapabilities,
    rigTier: RigTier = 1
  ): GateCheckResult {
    const clean = cmd.trim().toLowerCase();
    const tokens = clean.split(/\s+/);
    const binary = tokens[0];

    // Check specific commands

    // 1. Full port scan (nmap -p- or nmap -p 1-65535)
    if (binary === 'nmap' && (clean.includes('-p-') || clean.includes('1-65535') || clean.includes('-p 65535'))) {
      if (caps.scanPortCap < 65535) {
        return {
          allowed: false,
          isSoftGate: false,
          reason: 'INSUFFICIENT_PORT_CAPACITY',
          teachingMessage: `Insufficient Uplink: Full-range port sweeping (1-65535) requires Uplink Tier 4+ (current port cap: ${caps.scanPortCap}). Upgrade your Uplink adapter at the Hardware Bazaar or target common ports (-F).`,
          recommendedSlot: 'uplink',
          recommendedTier: 4,
          simSecondsCost: 0,
          noiseMultiplier: 1.0,
        };
      }
    }

    // 2. High-iteration password cracking (bcrypt / mode 3200 / shadow)
    if ((binary === 'hashcat' || binary === 'crack') && (clean.includes('3200') || clean.includes('bcrypt') || clean.includes('$2a$'))) {
      if (caps.crackRate < 40) {
        return {
          allowed: false,
          isSoftGate: false,
          reason: 'INSUFFICIENT_GPU_COMPUTE',
          teachingMessage: `Insufficient GPU: High-workfactor bcrypt key derivation requires GPU Tier 3+ (crackRate >= 40, your current rate: ${caps.crackRate}). Upgrade at the Hardware Bazaar or seek cached plaintext credentials.`,
          recommendedSlot: 'gpu',
          recommendedTier: 3,
          simSecondsCost: 0,
          noiseMultiplier: 1.0,
        };
      }
    }

    // 3. Medium password cracking (sha512 / mode 1800)
    if ((binary === 'hashcat' || binary === 'crack') && (clean.includes('1800') || clean.includes('sha512') || clean.includes('$6$'))) {
      if (caps.crackRate < 6) {
        // Soft gate on T1: runs, but takes substantial time
        return {
          allowed: true,
          isSoftGate: true,
          reason: 'SLOW_CRACK_WARNING',
          teachingMessage: `Warning: GPU Tier 1 compute is extremely slow for SHA-512 hashes. Job ETA: ~180 sim-seconds. Upgrade your GPU at the Hardware Bazaar for instant cracking.`,
          recommendedSlot: 'gpu',
          recommendedTier: 2,
          simSecondsCost: 180 / caps.crackRate,
          noiseMultiplier: 1.0,
        };
      }
    }

    // 4. Massive wordlists (e.g. rockyou-full, rockyou-huge, or 100M+ dictionaries)
    if ((binary === 'hashcat' || binary === 'john') && (clean.includes('rockyou-full') || clean.includes('rockyou_full') || clean.includes('rockyou-huge'))) {
      if (caps.wordlistSize < 10_000_000) {
        return {
          allowed: false,
          isSoftGate: false,
          reason: 'INSUFFICIENT_STORAGE_WORDLIST',
          teachingMessage: `Insufficient Storage: Full 14M+ wordlist tables (rockyou-full.txt) require Storage Tier 4+ (10M+ word capacity). You are currently limited to ${caps.wordlistSize} words. Upgrade Storage at the Hardware Bazaar or use standard targeted dictionaries.`,
          recommendedSlot: 'storage',
          recommendedTier: 4,
          simSecondsCost: 0,
          noiseMultiplier: 1.0,
        };
      }
    }

    // 5. Active Directory automated pathfinding
    if (binary === 'pathfind' || clean.includes('--find-paths') || clean.includes('bloodhound')) {
      if (caps.pathfinder < 1) {
        return {
          allowed: false,
          isSoftGate: false,
          reason: 'PATHFINDER_CPU_REQUIRED',
          teachingMessage: `Insufficient CPU: Automated attack-path analysis requires CPU Tier 3+ with Pathfinder acceleration. Your current CPU is Tier ${rigTier}. Inspect the topology graph manually or upgrade your processor.`,
          recommendedSlot: 'cpu',
          recommendedTier: 3,
          simSecondsCost: 0,
          noiseMultiplier: 1.0,
        };
      }
    }

    // Baseline calculation of time cost and noise
    const baseTime = binary === 'nmap' ? 30 : binary === 'hashcat' ? 60 : 5;
    const commandOverride = caps.commandOverrides[binary];
    const timeMult = (caps.timeMult * (commandOverride?.timeMult ?? 1.0)) / (binary === 'nmap' ? caps.scanSpeed : 1.0);
    const noiseMult = caps.noiseMult * (commandOverride?.noiseMult ?? 1.0);

    return {
      allowed: true,
      isSoftGate: false,
      simSecondsCost: Math.max(1, Math.round(baseTime * timeMult)),
      noiseMultiplier: noiseMult,
    };
  }
}
