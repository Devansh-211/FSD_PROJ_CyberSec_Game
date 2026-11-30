// src/engine/campaign/blueTeamEngine.ts
// Blue Team Defense Engine for Chapters 18 & 19 (Dual-Hat Incident Response & Remediation)

export interface IncidentAlert {
  id: string;
  timestamp: string;
  targetHost: string;
  technique: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  requiredAction: 'patch' | 'isolate' | 'revoke' | 'block';
  targetIdentifier: string;
  resolved: boolean;
}

export interface BlueTeamState {
  missionType: 'stage1' | 'stage2';
  threatLevel: 'low' | 'elevated' | 'critical' | 'contained' | 'compromised';
  exfiltratedDataPercent: number; // 0 - 100%
  incidents: IncidentAlert[];
  actionsTaken: string[];
  mitigationScore: number;
}

export class BlueTeamEngine {
  /**
   * Initializes a Blue Team defense scenario for Chapters 18 or 19
   */
  public static init(missionType: 'stage1' | 'stage2'): BlueTeamState {
    const isStage2 = missionType === 'stage2';

    const incidents: IncidentAlert[] = isStage2
      ? [
          {
            id: 'inc_01',
            timestamp: '00:00:15',
            targetHost: 'gateway-core.corp',
            technique: 'T1071.001 - Web C2 Beacon',
            severity: 'high',
            description: 'Adversary C2 beaconing to external IP 198.51.100.44 observed.',
            requiredAction: 'block',
            targetIdentifier: '198.51.100.44',
            resolved: false,
          },
          {
            id: 'inc_02',
            timestamp: '00:01:20',
            targetHost: 'workstation-fin.local',
            technique: 'T1558.003 - Kerberoasting Attack',
            severity: 'critical',
            description: 'Mass TGS ticket requests detected targeting svc_financial service account.',
            requiredAction: 'revoke',
            targetIdentifier: 'svc_financial',
            resolved: false,
          },
          {
            id: 'inc_03',
            timestamp: '00:02:45',
            targetHost: 'vault-db01.corp',
            technique: 'T1048 - Exfiltration over C2',
            severity: 'critical',
            description: 'Encrypted archives staging on customer vault database.',
            requiredAction: 'isolate',
            targetIdentifier: 'vault-db01',
            resolved: false,
          },
        ]
      : [
          {
            id: 'inc_01',
            timestamp: '00:00:10',
            targetHost: 'web-portal.corp',
            technique: 'T1190 - Exploit Public-Facing App',
            severity: 'high',
            description: 'SQL injection and unauthenticated path traversal against /api/v1/checkout.',
            requiredAction: 'patch',
            targetIdentifier: 'cve_2024_sql',
            resolved: false,
          },
          {
            id: 'inc_02',
            timestamp: '00:01:05',
            targetHost: 'jumpbox.corp',
            technique: 'T1021.004 - Lateral SSH Pivot',
            severity: 'high',
            description: 'Anomalous SSH session spawned from compromised web portal to jumpbox.',
            requiredAction: 'isolate',
            targetIdentifier: 'jumpbox',
            resolved: false,
          },
          {
            id: 'inc_03',
            timestamp: '00:02:10',
            targetHost: 'auth-dc01.corp',
            technique: 'T1110 - Brute Force Password Spray',
            severity: 'medium',
            description: 'Rapid failed logon spikes on operator administrative account.',
            requiredAction: 'revoke',
            targetIdentifier: 'admin_operator',
            resolved: false,
          },
        ];

    return {
      missionType,
      threatLevel: 'elevated',
      exfiltratedDataPercent: 0,
      incidents,
      actionsTaken: [],
      mitigationScore: 0,
    };
  }

  /**
   * Executes a defensive incident response countermeasure
   */
  public static executeDefense(
    state: BlueTeamState,
    action: 'patch' | 'isolate' | 'revoke' | 'block',
    target: string
  ): { success: boolean; message: string; nextState: BlueTeamState } {
    const next = { ...state, incidents: [...state.incidents], actionsTaken: [...state.actionsTaken] };

    const matchingIncident = next.incidents.find(
      i => !i.resolved && i.requiredAction === action && i.targetIdentifier.toLowerCase() === target.toLowerCase()
    );

    if (matchingIncident) {
      matchingIncident.resolved = true;
      next.mitigationScore += 3000;
      next.actionsTaken.push(`${action.toUpperCase()} ${target}`);

      const remaining = next.incidents.filter(i => !i.resolved).length;
      if (remaining === 0) {
        next.threatLevel = 'contained';
        return {
          success: true,
          message: `[+] THREAT VECTOR RESOLVED: ${matchingIncident.technique} neutralized. All adversary ingress routes contained!`,
          nextState: next,
        };
      }

      return {
        success: true,
        message: `[+] COUNTERMEASURE SUCCESSFUL: Neutralized ${matchingIncident.technique} on ${matchingIncident.targetHost}. ${remaining} active vectors remaining.`,
        nextState: next,
      };
    }

    return {
      success: false,
      message: `[-] INEFFECTIVE COUNTERMEASURE: Action "${action} ${target}" does not correlate to an active adversary intrusion vector.`,
      nextState: state,
    };
  }

  /**
   * Ticks adversarial progression during defense mode
   */
  public static tick(state: BlueTeamState, deltaSeconds: number): BlueTeamState {
    if (state.threatLevel === 'contained' || state.threatLevel === 'compromised') {
      return state;
    }

    const activeIncidents = state.incidents.filter(i => !i.resolved).length;
    if (activeIncidents === 0) {
      return { ...state, threatLevel: 'contained' };
    }

    const exfilRate = activeIncidents * 1.5; // percent per second
    const nextExfil = Math.min(100, state.exfiltratedDataPercent + exfilRate * (deltaSeconds / 10));

    const nextThreat = nextExfil >= 100
      ? 'compromised'
      : nextExfil > 60
      ? 'critical'
      : 'elevated';

    return {
      ...state,
      exfiltratedDataPercent: Math.round(nextExfil),
      threatLevel: nextThreat,
    };
  }
}
