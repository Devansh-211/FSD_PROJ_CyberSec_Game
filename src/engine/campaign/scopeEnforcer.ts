// src/engine/campaign/scopeEnforcer.ts
// Chapter 12 Set-Piece: Rules of Engagement (ROE) Scope Discipline & Out-of-Bounds Enforcer

export interface ScopePolicy {
  operationId: string;
  allowedSubnets: string[];
  allowedHosts: string[];
  strictlyForbiddenHosts?: string[];
}

export interface ScopeViolation {
  targetIp: string;
  isFatal: boolean;
  heatDelta: number;
  reason: string;
}

export class ScopeEnforcer {
  /**
   * Checks whether an action against targetIp is permitted by the ROE
   */
  public static checkTarget(
    targetIp: string,
    policy: ScopePolicy
  ): { inScope: boolean; violation?: ScopeViolation } {
    // 1. Check explicit forbidden targets
    if (policy.strictlyForbiddenHosts && policy.strictlyForbiddenHosts.includes(targetIp)) {
      return {
        inScope: false,
        violation: {
          targetIp,
          isFatal: true,
          heatDelta: 75,
          reason: `CRITICAL ROE VIOLATION: Interacting with forbidden critical infrastructure asset (${targetIp}). Immediate legal burn triggered.`,
        },
      };
    }

    // 2. Check explicit allowed hosts
    if (policy.allowedHosts.includes(targetIp)) {
      return { inScope: true };
    }

    // 3. Check allowed subnets (e.g. '10.0.1.0/24' matching '10.0.1.X')
    const inSubnet = policy.allowedSubnets.some(subnet => {
      const prefix = subnet.split('/')[0].split('.').slice(0, 3).join('.');
      return targetIp.startsWith(prefix);
    });

    if (inSubnet) {
      return { inScope: true };
    }

    // Out of scope
    return {
      inScope: false,
      violation: {
        targetIp,
        isFatal: false,
        heatDelta: 40,
        reason: `ROE SCOPE BREACH: Target ${targetIp} is outside the authorized Rules of Engagement scope boundaries. Defense SOC alerted.`,
      },
    };
  }
}
