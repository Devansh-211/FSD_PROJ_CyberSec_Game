// src/engine/resilience/__tests__/impactEngine.test.ts
// Unit tests for cascade propagation, RTO/RPO breaches, equity weighting, and determinism (Stage 1 gate)

import { describe, it, expect } from 'vitest';
import {
  propagateCascades,
  computeCommunityImpact,
  generatePotentialImpact,
} from '../impactEngine';
import { HARBORVIEW_SERVICES, HARBORVIEW_MODEL } from '../harborview';
import { Service, ServiceDependencyEdge } from '../types';

describe('Resilience & Impact Engine (Stage 1 Gate)', () => {
  it('propagates cascading failure from Power Substation to Water and Transit', () => {
    const cascaded = propagateCascades(
      HARBORVIEW_SERVICES,
      HARBORVIEW_MODEL.dependencyEdges,
      ['svc-power-substation']
    );

    // Power substation is direct failure -> offline
    expect(cascaded['svc-power-substation'].status).toBe('offline');

    // Water treatment has critical edge from power and has manualFallback -> degraded
    expect(cascaded['svc-water-treatment'].status).toBe('degraded');

    // Public transit has critical edge from power and no manualFallback -> offline
    expect(cascaded['svc-public-transit'].status).toBe('offline');

    // Emergency dispatch has manualFallback -> degraded
    expect(cascaded['svc-emergency-dispatch'].status).toBe('degraded');

    // Hospital has power + water + dispatch dependencies, manualFallback=true -> degraded
    expect(cascaded['svc-hospital-network'].status).toBe('degraded');
  });

  it('drops dependent with no manualFallback to offline when critical dependency fails', () => {
    const testServices: Record<string, Service> = {
      'svc-parent': {
        id: 'svc-parent',
        name: 'Parent Service',
        sector: 'power',
        populationServed: 10000,
        criticality: 4,
        vulnerableIndex: 0.5,
        dependencies: [],
        rtoMinutes: 30,
        rpoMinutes: 15,
        hostIds: ['host-1'],
        status: 'operational',
      },
      'svc-child-no-fallback': {
        id: 'svc-child-no-fallback',
        name: 'Child Without Fallback',
        sector: 'transit',
        populationServed: 5000,
        criticality: 3,
        vulnerableIndex: 0.2,
        dependencies: ['svc-parent'],
        rtoMinutes: 60,
        rpoMinutes: 30,
        manualFallback: false,
        hostIds: ['host-2'],
        status: 'operational',
      },
      'svc-child-with-fallback': {
        id: 'svc-child-with-fallback',
        name: 'Child With Fallback',
        sector: 'hospital',
        populationServed: 2000,
        criticality: 5,
        vulnerableIndex: 0.9,
        dependencies: ['svc-parent'],
        rtoMinutes: 20,
        rpoMinutes: 10,
        manualFallback: true,
        hostIds: ['host-3'],
        status: 'operational',
      },
    };

    const edges: ServiceDependencyEdge[] = [
      { source: 'svc-parent', target: 'svc-child-no-fallback', critical: true },
      { source: 'svc-parent', target: 'svc-child-with-fallback', critical: true },
    ];

    const cascaded = propagateCascades(testServices, edges, ['svc-parent']);
    expect(cascaded['svc-child-no-fallback'].status).toBe('offline');
    expect(cascaded['svc-child-with-fallback'].status).toBe('degraded');
  });

  it('accurately identifies RTO and RPO breaches', () => {
    const testServices: Record<string, Service> = {
      'svc-quick': {
        id: 'svc-quick',
        name: 'Quick RTO Service',
        sector: 'dispatch',
        populationServed: 50000,
        criticality: 5,
        vulnerableIndex: 0.9,
        dependencies: [],
        rtoMinutes: 15,
        rpoMinutes: 5,
        hostIds: ['host-cad'],
        status: 'offline',
        downtimeMinutes: 45, // Exceeds 15
        dataLossMinutes: 20, // Exceeds 5
      },
      'svc-tolerant': {
        id: 'svc-tolerant',
        name: 'Tolerant Service',
        sector: 'portal',
        populationServed: 20000,
        criticality: 2,
        vulnerableIndex: 0.3,
        dependencies: [],
        rtoMinutes: 240,
        rpoMinutes: 120,
        hostIds: ['host-web'],
        status: 'degraded',
        downtimeMinutes: 30, // Well within 240
        dataLossMinutes: 10, // Well within 120
      },
    };

    const impact = computeCommunityImpact(testServices, 60);

    expect(impact.rtoBreaches.length).toBe(1);
    expect(impact.rtoBreaches[0].serviceId).toBe('svc-quick');
    expect(impact.rtoBreaches[0].excessMinutes).toBe(30);

    expect(impact.rpoBreaches.length).toBe(1);
    expect(impact.rpoBreaches[0].serviceId).toBe('svc-quick');
    expect(impact.rpoBreaches[0].excessMinutes).toBe(15);
  });

  it('weights vulnerable facilities heavily in equity score', () => {
    // Scenario A: Only general transit is down (vulnerableIndex: 0.40)
    const scenarioTransit: Record<string, Service> = {
      'svc-transit': {
        ...HARBORVIEW_SERVICES['svc-public-transit'],
        status: 'offline',
        downtimeMinutes: 60,
      },
    };

    // Scenario B: Only hospital network is down (vulnerableIndex: 1.0)
    const scenarioHospital: Record<string, Service> = {
      'svc-hospital': {
        ...HARBORVIEW_SERVICES['svc-hospital-network'],
        status: 'offline',
        downtimeMinutes: 60,
      },
    };

    const impactTransit = computeCommunityImpact(scenarioTransit, 60);
    const impactHospital = computeCommunityImpact(scenarioHospital, 60);

    // Hospital impact should have a much higher vulnerableFacilityImpact
    expect(impactHospital.vulnerableFacilityImpact).toBeGreaterThan(impactTransit.vulnerableFacilityImpact);

    // Hospital downtime creates a much lower equity score (more severe equity penalty)
    expect(impactHospital.equityScore).toBeLessThan(impactTransit.equityScore);
  });

  it('guarantees deterministic outcomes across identical seeds', () => {
    const cascaded1 = propagateCascades(
      HARBORVIEW_SERVICES,
      HARBORVIEW_MODEL.dependencyEdges,
      ['svc-emergency-dispatch']
    );
    const cascaded2 = propagateCascades(
      HARBORVIEW_SERVICES,
      HARBORVIEW_MODEL.dependencyEdges,
      ['svc-emergency-dispatch']
    );

    const impactA = computeCommunityImpact(cascaded1, 90, 'fixed-seed-xyz');
    const impactB = computeCommunityImpact(cascaded2, 90, 'fixed-seed-xyz');

    expect(impactA.peopleAffected).toBe(impactB.peopleAffected);
    expect(impactA.equityScore).toBe(impactB.equityScore);
    expect(impactA.vulnerableFacilityImpact).toBe(impactB.vulnerableFacilityImpact);
    expect(impactA.remediationPriorities).toEqual(impactB.remediationPriorities);
  });

  it('generates potential impact and remediation priorities for Red Team access', () => {
    // Pretend red-team operator compromised host_water_scada
    const potential = generatePotentialImpact(
      ['host_water_scada'],
      HARBORVIEW_SERVICES,
      HARBORVIEW_MODEL.dependencyEdges
    );

    expect(potential.peopleAffected).toBeGreaterThan(100000);
    expect(potential.potentialImpactNarrative).toContain('POTENTIAL ADVERSARY IMPACT');
    expect(potential.potentialImpactNarrative).toContain('Bay Area Water Purification');
    expect(potential.remediationPriorities.length).toBeGreaterThan(0);
    // Hospital and Water should be near top of priorities due to community vulnerability
    expect(potential.remediationPriorities[0].communityRisk).toBe('critical');
  });
});
