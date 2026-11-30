// src/engine/resilience/types.ts
// Municipal services, dependency graphs, and community impact models (D1, D2)

export type ServiceSector =
  | 'power'
  | 'water'
  | 'transit'
  | 'dispatch'
  | 'hospital'
  | 'port'
  | 'traffic'
  | 'portal'
  | 'waste';

export interface Service {
  id: string;
  name: string;
  sector: ServiceSector;
  populationServed: number;
  criticality: 1 | 2 | 3 | 4 | 5;
  vulnerableIndex: number; // 0 to 1 (hospitals, shelters, elder care, schools)
  dependencies: string[]; // service IDs this service depends on
  rtoMinutes: number; // Recovery Time Objective
  rpoMinutes: number; // Recovery Point Objective
  manualFallback?: boolean;
  hostIds: string[]; // infrastructure host IDs running this service
  status?: 'operational' | 'degraded' | 'offline';
  downtimeMinutes?: number;
  dataLossMinutes?: number;
}

export interface ServiceDependencyEdge {
  source: string; // provider service ID
  target: string; // dependent service ID
  critical: boolean; // if true, provider outage takes dependent completely offline
}

export interface RTOBreach {
  serviceId: string;
  name: string;
  rtoMinutes: number;
  actualDowntime: number;
  excessMinutes: number;
}

export interface RPOBreach {
  serviceId: string;
  name: string;
  rpoMinutes: number;
  actualDataLoss: number;
  excessMinutes: number;
}

export interface CommunityImpactMetrics {
  peopleAffected: number;
  serviceDowntimeMinutes: number;
  criticalServicesImpacted: number;
  vulnerableFacilityImpact: number; // weighted sum of population * vulnerableIndex
  equityScore: number; // 0-100 score prioritizing protection of high-vulnerability facilities
  rtoBreaches: RTOBreach[];
  rpoBreaches: RPOBreach[];
  potentialImpactNarrative: string; // Narrative explanation of potential community risk
  remediationPriorities: Array<{
    serviceId: string;
    serviceName: string;
    communityRisk: 'critical' | 'high' | 'medium' | 'low';
    recommendation: string;
  }>;
}

export interface MunicipalCityModel {
  cityId: string;
  cityName: string; // "Harborview"
  programName: string; // "GridShield Initiative"
  totalPopulation: number;
  services: Record<string, Service>;
  dependencyEdges: ServiceDependencyEdge[];
}
