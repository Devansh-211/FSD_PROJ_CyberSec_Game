// src/engine/resilience/impactEngine.ts
// Cascade propagation, RTO/RPO breach detection, and equity-weighted impact calculation (D1, D2)

import {
  Service,
  ServiceDependencyEdge,
  CommunityImpactMetrics,
  RTOBreach,
  RPOBreach,
} from './types';
import { SeededRandom } from '../prng';

/**
 * Propagate cascading failures through the service dependency graph.
 * If a dependency is offline, dependents cascade into 'degraded' or 'offline'
 * depending on critical edge flag and manualFallback capability.
 */
export function propagateCascades(
  services: Record<string, Service>,
  edges: ServiceDependencyEdge[],
  directDisruptedServiceIds: string[]
): Record<string, Service> {
  // Deep clone to avoid mutating original state
  const updated: Record<string, Service> = {};
  for (const [id, s] of Object.entries(services)) {
    updated[id] = { ...s };
  }

  // Mark directly disrupted services as offline
  for (const id of directDisruptedServiceIds) {
    if (updated[id]) {
      updated[id].status = 'offline';
    }
  }

  // Multi-pass propagation until convergence (DAG or bounded)
  let changed = true;
  let iterations = 0;
  const maxIterations = Object.keys(services).length + 2;

  while (changed && iterations < maxIterations) {
    changed = false;
    iterations++;

    for (const edge of edges) {
      const provider = updated[edge.source];
      const dependent = updated[edge.target];

      if (!provider || !dependent) continue;

      if (provider.status === 'offline') {
        if (edge.critical) {
          // If critical provider is offline, dependent drops to offline (or degraded if manualFallback exists)
          const targetStatus: 'degraded' | 'offline' = dependent.manualFallback ? 'degraded' : 'offline';
          if (dependent.status !== targetStatus) {
            dependent.status = targetStatus;
            changed = true;
          }
        } else {
          // Non-critical dependency drops dependent to degraded
          if (dependent.status === 'operational') {
            dependent.status = 'degraded';
            changed = true;
          }
        }
      } else if (provider.status === 'degraded' && dependent.status === 'operational') {
        dependent.status = 'degraded';
        changed = true;
      }
    }
  }

  return updated;
}

/**
 * Compute community impact metrics with equity weighting and RTO/RPO evaluation.
 */
export function computeCommunityImpact(
  services: Record<string, Service>,
  durationMinutes: number = 60,
  seed: string = 'gridshield-default-seed'
): CommunityImpactMetrics {
  const prng = new SeededRandom(seed);
  let totalPeopleAffected = 0;
  let totalServiceDowntime = 0;
  let criticalImpactedCount = 0;
  let vulnerableFacilityImpact = 0;
  const rtoBreaches: RTOBreach[] = [];
  const rpoBreaches: RPOBreach[] = [];

  const serviceList = Object.values(services);

  for (const svc of serviceList) {
    const isOffline = svc.status === 'offline';
    const isDegraded = svc.status === 'degraded';

    if (isOffline || isDegraded) {
      const severityMultiplier = isOffline ? 1.0 : 0.5;
      const affectedInService = Math.round(svc.populationServed * severityMultiplier);
      totalPeopleAffected += affectedInService;

      const svcDowntime = svc.downtimeMinutes ?? (isOffline ? durationMinutes : Math.round(durationMinutes * 0.5));
      totalServiceDowntime += svcDowntime;

      if (svc.criticality >= 4) {
        criticalImpactedCount++;
      }

      // Equity-weighted impact on vulnerable facilities (hospitals, schools, shelters)
      vulnerableFacilityImpact += affectedInService * svc.vulnerableIndex;

      // Check RTO breach
      if (svcDowntime > svc.rtoMinutes) {
        rtoBreaches.push({
          serviceId: svc.id,
          name: svc.name,
          rtoMinutes: svc.rtoMinutes,
          actualDowntime: svcDowntime,
          excessMinutes: svcDowntime - svc.rtoMinutes,
        });
      }

      // Check RPO breach
      const actualDataLoss = svc.dataLossMinutes ?? Math.round(svcDowntime * 0.4);
      if (actualDataLoss > svc.rpoMinutes) {
        rpoBreaches.push({
          serviceId: svc.id,
          name: svc.name,
          rpoMinutes: svc.rpoMinutes,
          actualDataLoss,
          excessMinutes: actualDataLoss - svc.rpoMinutes,
        });
      }
    }
  }

  // Calculate Equity Score: 0 to 100
  // Higher is better. Heavy penalty if high-vulnerability facilities (vulnerableIndex > 0.7) are impacted
  let totalVulnerableCapacity = 0;
  for (const svc of serviceList) {
    totalVulnerableCapacity += svc.populationServed * svc.vulnerableIndex;
  }

  const vulnerableRatio = totalVulnerableCapacity > 0
    ? Math.min(1.0, vulnerableFacilityImpact / totalVulnerableCapacity)
    : 0;

  const rawEquity = Math.max(0, 100 - (vulnerableRatio * 80) - (rtoBreaches.length * 5));
  const equityScore = Math.round(rawEquity);

  // Remediation priorities ordered by Community Risk (vulnerability + criticality)
  const remediationPriorities = serviceList
    .filter(s => s.status === 'offline' || s.status === 'degraded')
    .sort((a, b) => {
      const riskA = a.criticality * 20 + a.vulnerableIndex * 40;
      const riskB = b.criticality * 20 + b.vulnerableIndex * 40;
      return riskB - riskA;
    })
    .map(s => {
      let riskLevel: 'critical' | 'high' | 'medium' | 'low' = 'low';
      const score = s.criticality * 20 + s.vulnerableIndex * 40;
      if (score >= 120) riskLevel = 'critical';
      else if (score >= 90) riskLevel = 'high';
      else if (score >= 60) riskLevel = 'medium';

      return {
        serviceId: s.id,
        serviceName: s.name,
        communityRisk: riskLevel,
        recommendation: s.manualFallback
          ? `Deploy manual override protocol and isolate ${s.sector} control plane.`
          : `Implement redundant failover cluster; target RTO ${s.rtoMinutes}m is currently unbuffered.`,
      };
    });

  // Potential impact narrative
  const narrative = totalPeopleAffected === 0
    ? 'All municipal services operating normally. Community impact shielded.'
    : `Service disruption impacts approx. ${totalPeopleAffected.toLocaleString()} residents across ${criticalImpactedCount} critical systems. Vulnerable community impact factor: ${(vulnerableFacilityImpact / 1000).toFixed(1)}k weighted units.`;

  return {
    peopleAffected: totalPeopleAffected,
    serviceDowntimeMinutes: totalServiceDowntime,
    criticalServicesImpacted: criticalImpactedCount,
    vulnerableFacilityImpact: Math.round(vulnerableFacilityImpact),
    equityScore,
    rtoBreaches,
    rpoBreaches,
    potentialImpactNarrative: narrative,
    remediationPriorities,
  };
}

/**
 * Generate potential community impact for Red-Team debrief.
 * Analyzes access gained by compromised hosts and simulates what would happen
 * if an adversary executed denial-of-service or ransomware across those assets.
 */
export function generatePotentialImpact(
  compromisedHostIds: string[],
  services: Record<string, Service>,
  edges: ServiceDependencyEdge[]
): CommunityImpactMetrics {
  // Find which services map to compromised hosts
  const directlyExposedServiceIds: string[] = [];
  for (const svc of Object.values(services)) {
    const hasCompromisedHost = svc.hostIds.some(hId => compromisedHostIds.includes(hId));
    if (hasCompromisedHost) {
      directlyExposedServiceIds.push(svc.id);
    }
  }

  // Propagate cascades as a potential scenario
  const cascadedServices = propagateCascades(services, edges, directlyExposedServiceIds);
  const impact = computeCommunityImpact(cascadedServices, 90, 'potential-impact-seed');

  // Enrich narrative for Red-Team perspective
  if (directlyExposedServiceIds.length > 0) {
    const directNames = directlyExposedServiceIds.map(id => services[id]?.name || id).join(', ');
    impact.potentialImpactNarrative = `POTENTIAL ADVERSARY IMPACT: Control gained over [${directNames}] could cascade to affect ~${impact.peopleAffected.toLocaleString()} citizens and breach ${impact.rtoBreaches.length} Recovery Time Objectives.`;
  } else {
    impact.potentialImpactNarrative = 'No municipal services directly exposed by compromised hosts. Community risk contained.';
  }

  return impact;
}
