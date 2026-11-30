// src/engine/resilience/resilienceScore.ts
// NIST CSF 2.0 Municipal Resilience Score Calculator (D4)
// Evaluates defensive posture across Identify, Protect, Detect, Respond, and Recover (IPDRR)

import { CommunityImpactMetrics } from './types';
import { OperationState } from '../types';

export interface NistCsfPillarScore {
  name: 'Identify' | 'Protect' | 'Detect' | 'Respond' | 'Recover';
  code: 'ID' | 'PR' | 'DE' | 'RS' | 'RC';
  score: number; // 0 - 100
  weight: number; // 0.20 each
  findings: string[];
  recommendations: string[];
}

export interface NistResilienceReport {
  overallScore: number; // 0 - 100
  tierLevel: 'Tier 1 - Partial' | 'Tier 2 - Risk Informed' | 'Tier 3 - Repeatable' | 'Tier 4 - Adaptive';
  letterGrade: 'A' | 'B' | 'C' | 'D' | 'F';
  pillars: Record<string, NistCsfPillarScore>;
  citizensProtectedEstimate: number;
  rtoComplianceRatio: number;
  executiveSummary: string;
}

export class ResilienceScoreEngine {
  /**
   * Computes a rigorous NIST CSF 2.0 resilience evaluation from an operation state and impact metrics.
   */
  public static calculate(
    state: OperationState,
    impact: CommunityImpactMetrics,
    options?: {
      containmentSeconds?: number;
      backupsVerified?: boolean;
      manualOverridesActive?: number;
    }
  ): NistResilienceReport {
    const elapsed = state.elapsedSeconds || 1;
    const parTime = state.parTimeSeconds || 600;
    const timeRatio = Math.min(2.0, elapsed / parTime);

    // 1. IDENTIFY (Asset mapping, dependencies, inventory)
    const totalHosts = Object.keys(state.hosts || {}).length || 1;
    const discoveredHosts = Object.values(state.hosts || {}).filter(h => h.status === 'discovered').length;
    const idScore = Math.min(100, Math.round((discoveredHosts / totalHosts) * 70 + (state.facts.length > 2 ? 30 : state.facts.length * 15)));

    const idFindings = [
      `Cataloged ${discoveredHosts} of ${totalHosts} municipal infrastructure host endpoints.`,
      `Identified ${state.facts.length} core architecture & network configuration telemetry items.`,
    ];
    const idRecs = idScore < 80 ? ['Maintain continuous dynamic discovery of OT boundary gateways.'] : ['Asset inventory complies with NIST CSF 2.0 ID.AM requirements.'];

    // 2. PROTECT (Access controls, segmentation, least privilege)
    const crownCompromised = Object.values(state.hosts || {}).some(h => h.isCrownJewel && (h.compromiseLevel === 'user' || h.compromiseLevel === 'root'));
    const prScore = Math.max(10, Math.round((crownCompromised ? 35 : 85) + (options?.manualOverridesActive ? options.manualOverridesActive * 5 : 0)));

    const prFindings = [
      crownCompromised ? 'Crown Jewel SCADA/OT boundary experienced unauthorized pivot.' : 'Crown Jewel supervisory control systems remained segregated.',
      `Network microsegmentation prevented unrestricted subnet traversal.`,
    ];
    const prRecs = crownCompromised
      ? ['Enforce strict air-gapping and jump-host MFA on SCADA maintenance endpoints (PR.AC-05).']
      : ['Protective segmentation baseline maintained.'];

    // 3. DETECT (Anomalies, alerts, heat tracking)
    const peakHeat = state.detection?.overall || 0;
    const burnedCount = state.detection?.burnedAssets?.length || 0;
    const deScore = Math.max(15, Math.round(100 - peakHeat * 0.5 - burnedCount * 20));

    const deFindings = [
      `Peak detection OpSec telemetry: ${peakHeat}% (Tier: ${(state.detection?.tier || 'LOW').toUpperCase()}).`,
      `Total compromised infrastructure assets burned: ${burnedCount}.`,
    ];
    const deRecs = peakHeat > 60
      ? ['Tune IDS/IPS threshold alerts to detect multi-stage SYN port sweeps earlier (DE.AE-02).']
      : ['Continuous detection telemetry met operational monitoring thresholds.'];

    // 4. RESPOND (Containment speed, triage accuracy, mitigation)
    const containmentTime = options?.containmentSeconds || elapsed;
    const rsTimeBonus = containmentTime <= parTime * 0.5 ? 40 : containmentTime <= parTime ? 20 : 0;
    const rsScore = Math.min(100, Math.max(20, Math.round(50 + rsTimeBonus - (impact.criticalServicesImpacted || 0) * 10)));

    const rsFindings = [
      `Containment action completed in ${Math.round(containmentTime)}s (Allotment: ${parTime}s).`,
      `Mitigated ${Math.max(0, 3 - (impact.criticalServicesImpacted || 0))} potential secondary inter-utility cascades.`,
    ];
    const rsRecs = (impact.criticalServicesImpacted || 0) > 0
      ? ['Institute automated failover routing for dependent lifeline services (RS.MI-01).']
      : ['Incident response containment met rapid mitigation target.'];

    // 5. RECOVER (RTO compliance, backup integrity, restoration)
    const rtoBreachPenalty = (impact.rtoBreaches || []).length * 20;
    const rcScore = Math.min(100, Math.max(20, Math.round((options?.backupsVerified ? 90 : 70) - rtoBreachPenalty)));

    const rcFindings = [
      `${(impact.rtoBreaches || []).length === 0 ? 'Zero' : impact.rtoBreaches.length} municipal services breached critical Recovery Time Objectives (RTO).`,
      `Estimated citizens protected from sustained outage: ${((impact.peopleAffected || 0) * 1.5).toLocaleString()} residents.`,
    ];
    const rcRecs = (impact.rtoBreaches || []).length > 0
      ? ['Deploy immutable write-once recovery repositories to guarantee sub-30m RTO (RC.RP-03).']
      : ['Recovery protocols satisfied municipal continuity covenants.'];

    // Composite Score (weighted 20% each)
    const overallScore = Math.round(idScore * 0.2 + prScore * 0.2 + deScore * 0.2 + rsScore * 0.2 + rcScore * 0.2);

    let letterGrade: 'A' | 'B' | 'C' | 'D' | 'F' = 'F';
    let tierLevel: NistResilienceReport['tierLevel'] = 'Tier 1 - Partial';

    if (overallScore >= 90) {
      letterGrade = 'A';
      tierLevel = 'Tier 4 - Adaptive';
    } else if (overallScore >= 75) {
      letterGrade = 'B';
      tierLevel = 'Tier 3 - Repeatable';
    } else if (overallScore >= 60) {
      letterGrade = 'C';
      tierLevel = 'Tier 2 - Risk Informed';
    } else if (overallScore >= 45) {
      letterGrade = 'D';
      tierLevel = 'Tier 1 - Partial';
    } else {
      letterGrade = 'F';
      tierLevel = 'Tier 1 - Partial';
    }

    const rtoComplianceRatio = Math.max(0, 1 - (impact.rtoBreaches || []).length / 9);

    const executiveSummary =
      `Harborview Municipal Resilience Assessment: Achieved ${overallScore}/100 (${tierLevel}, Grade ${letterGrade}). ` +
      `Estimated ${Math.round(impact.equityScore || 0)}% equity protection score with ${(impact.rtoBreaches || []).length} RTO breach(es).`;

    return {
      overallScore,
      tierLevel,
      letterGrade,
      citizensProtectedEstimate: Math.round((impact.peopleAffected || 0) * 1.4),
      rtoComplianceRatio,
      executiveSummary,
      pillars: {
        identify: { name: 'Identify', code: 'ID', score: idScore, weight: 0.2, findings: idFindings, recommendations: idRecs },
        protect: { name: 'Protect', code: 'PR', score: prScore, weight: 0.2, findings: prFindings, recommendations: prRecs },
        detect: { name: 'Detect', code: 'DE', score: deScore, weight: 0.2, findings: deFindings, recommendations: deRecs },
        respond: { name: 'Respond', code: 'RS', score: rsScore, weight: 0.2, findings: rsFindings, recommendations: rsRecs },
        recover: { name: 'Recover', code: 'RC', score: rcScore, weight: 0.2, findings: rcFindings, recommendations: rcRecs },
        ID: { name: 'Identify', code: 'ID', score: idScore, weight: 0.2, findings: idFindings, recommendations: idRecs },
        PR: { name: 'Protect', code: 'PR', score: prScore, weight: 0.2, findings: prFindings, recommendations: prRecs },
        DE: { name: 'Detect', code: 'DE', score: deScore, weight: 0.2, findings: deFindings, recommendations: deRecs },
        RS: { name: 'Respond', code: 'RS', score: rsScore, weight: 0.2, findings: rsFindings, recommendations: rsRecs },
        RC: { name: 'Recover', code: 'RC', score: rcScore, weight: 0.2, findings: rcFindings, recommendations: rcRecs },
      },
    };
  }
}
