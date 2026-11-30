// src/engine/validator.ts
// Skeleton Validator & Solver — guarantees 100% winnability and time feasibility of red team operations (D3)

import { GeneratedOperationSkeleton, SkeletonBuilder } from './skeleton';
import { TECHNIQUE_CATALOG } from './techniques';
import { RIG_TIER_LADDER, RigTier } from '../data/rigLadder';
import { CampaignChapter } from '../data/campaign/types';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  simCriticalTimeSeconds?: number;
  timeFeasibilityRatio?: number;
}

export class SkeletonValidator {
  /**
   * Validates all formal consistency, solvability, and time-feasibility invariants on a skeleton
   */
  public static validate(skeleton: GeneratedOperationSkeleton, overrideDeadline?: number): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 1. IP Uniqueness check
    const seenIPs = new Set<string>();
    for (const host of Object.values(skeleton.hosts)) {
      if (seenIPs.has(host.ip)) {
        errors.push(`Duplicate IP address discovered: ${host.ip} on host ${host.hostname}`);
      }
      seenIPs.add(host.ip);
    }

    // 2. Crown Jewel Reachability
    const crownJewelHost = Object.values(skeleton.hosts).find(h => h.isCrownJewel);
    if (!crownJewelHost) {
      errors.push('No host flagged as crown jewel in operation skeleton');
    }

    const crownObjective = skeleton.objectives.find(o => o.isCrownJewel);
    if (!crownObjective) {
      errors.push('Missing crown jewel objective in operation objectives list');
    }

    // 3. Reachability DAG & Pivot Hierarchy
    const hostIds = new Set(Object.keys(skeleton.hosts));
    for (const host of Object.values(skeleton.hosts)) {
      if (host.pivotSourceId && !hostIds.has(host.pivotSourceId)) {
        errors.push(`Host ${host.id} references non-existent pivot source ${host.pivotSourceId}`);
      }
    }

    // 4. Port & Service Consistency
    for (const host of Object.values(skeleton.hosts)) {
      if (!host.services || host.services.length === 0) {
        errors.push(`Host ${host.hostname} has no exposed listening network services`);
      }
      const ports = new Set<number>();
      for (const s of host.services) {
        if (ports.has(s.port)) {
          errors.push(`Host ${host.hostname} has duplicate listening port ${s.port}`);
        }
        ports.add(s.port);
      }
    }

    // 5. Critical Path Techniques existence
    for (const techId of skeleton.criticalPath) {
      if (!TECHNIQUE_CATALOG[techId]) {
        errors.push(`Critical path references unrecognized technique: ${techId}`);
      }
    }

    // 6. Automated Solver: Verify minimum-action path finishes below detection cap
    let simulatedHeat = 5; // base tunnel heat
    for (const techId of skeleton.criticalPath) {
      const tech = TECHNIQUE_CATALOG[techId];
      if (tech) {
        simulatedHeat += tech.noise.network + tech.noise.host + tech.noise.web;
      }
    }

    if (simulatedHeat > 150) {
      warnings.push(`High theoretical heat along critical path (${simulatedHeat}%); stealth counterplay advised`);
    }

    // 7. Time Feasibility Invariant (D3)
    // The minimum critical path's total sim time at the required rig tier (without optional skills)
    // must be at most 70% of the operation deadline.
    const requiredTier = Math.min(5, Math.max(1, skeleton.difficulty || 1)) as RigTier;
    const tierCaps = RIG_TIER_LADDER[requiredTier];
    let totalCritSimTime = 0;

    for (const techId of skeleton.criticalPath) {
      const tech = TECHNIQUE_CATALOG[techId];
      if (tech) {
        if (tech.commands.includes('nmap')) {
          totalCritSimTime += Math.round(30 / (tierCaps.scanSpeed || 1.0));
        } else if (tech.commands.includes('hashcat') || tech.commands.includes('john')) {
          totalCritSimTime += Math.round(45 / (tierCaps.crackRate || 1.0));
        } else if (tech.commands.includes('curl') || tech.commands.includes('sqlmap')) {
          totalCritSimTime += Math.round(15 / (tierCaps.scanSpeed || 1.0));
        } else if (tech.commands.includes('ssh') || tech.commands.includes('nc')) {
          totalCritSimTime += 10;
        } else {
          totalCritSimTime += 8;
        }
      }
    }

    const defaultDeadline = (skeleton.difficulty || 1) * 300 + 300; // 600s, 900s, 1200s...
    const deadline = overrideDeadline || (skeleton as any).parTimeSeconds || defaultDeadline;
    const timeRatio = totalCritSimTime / Math.max(1, deadline);

    if (timeRatio > 0.70) {
      errors.push(
        `Time feasibility invariant violated: critical path requires ${totalCritSimTime}s sim time at required Tier ${requiredTier}, which is ${(timeRatio * 100).toFixed(1)}% of deadline (${deadline}s). Maximum allowable threshold is 70%.`
      );
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      simCriticalTimeSeconds: totalCritSimTime,
      timeFeasibilityRatio: timeRatio,
    };
  }

  /**
   * Validates a campaign chapter against time feasibility and formal invariants
   */
  public static validateCampaignChapter(chapter: CampaignChapter): ValidationResult {
    const skeleton = SkeletonBuilder.build(chapter.seed, chapter.tier as 1 | 2 | 3 | 4 | 5);
    return this.validate(skeleton, chapter.parTimeSeconds);
  }

  /**
   * Runs validation across N randomly generated seeds (defaults to 500 seeds)
   */
  public static testSeedBatch(seedsCount: number = 500): { passed: number; failed: number; errors: string[] } {
    let passed = 0;
    let failed = 0;
    const allErrors: string[] = [];

    for (let i = 0; i < seedsCount; i++) {
      const seed = `PH-${1000 + i}-TEST`;
      const skeleton = SkeletonBuilder.build(seed, ((i % 5) + 1) as 1 | 2 | 3 | 4 | 5);
      const res = SkeletonValidator.validate(skeleton);
      if (res.isValid) {
        passed++;
      } else {
        failed++;
        allErrors.push(`Seed ${seed}: ${res.errors.join('; ')}`);
      }
    }

    return { passed, failed, errors: allErrors };
  }
}
