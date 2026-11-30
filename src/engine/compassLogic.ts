// src/engine/compassLogic.ts
// Pure logic for deriving Kill-Chain Phase, Current Goal, and Context-Aware Next Ideas

import type { OperationState, HostNode, Credential, OperationObjective } from './types';
import { OracleSolver } from './oracle';

export interface KillChainStage {
  id: string;
  label: string;
  iconName: string;
  status: 'completed' | 'current' | 'future';
}

export interface CompassSuggestion {
  cmd: string;
  reason: string;
}

export const KILL_CHAIN_PHASES = [
  { id: 'recon', label: 'Recon', iconName: 'Search' },
  { id: 'access', label: 'Access', iconName: 'Key' },
  { id: 'explore', label: 'Explore', iconName: 'Compass' },
  { id: 'climb', label: 'Climb', iconName: 'Zap' },
  { id: 'objective', label: 'Objective', iconName: 'Flag' },
  { id: 'escape', label: 'Escape', iconName: 'ShieldCheck' },
];

/**
 * Derives the active kill-chain phase index (0..5) based on actual state and event progress
 */
export function deriveKillChainStage(
  operation: OperationState,
  isOperationZero: boolean = false,
  currentLessonOrder?: number
): { currentStageIndex: number; stages: KillChainStage[] } {
  const allCompleted = operation.objectives.length > 0 && operation.objectives.every(o => o.isCompleted);
  const hosts = Object.values(operation.hosts);
  const crownHost = hosts.find(h => h.isCrownJewel);
  const remoteHosts = hosts.filter(h => h.id !== 'host_workstation');
  const compromisedRemote = remoteHosts.filter(h => h.status === 'compromised' || h.status === 'admin_access');
  const rootRemote = remoteHosts.filter(h => h.status === 'admin_access');

  // Check current unmet objective category
  const currObjective = operation.objectives.find(o => !o.isCompleted);

  let stageIndex = 0;

  if (allCompleted) {
    stageIndex = 5; // Escape
  } else if (isOperationZero && currentLessonOrder !== undefined) {
    if (currentLessonOrder >= 12) stageIndex = 5;
    else if (currentLessonOrder === 11) stageIndex = 4;
    else if (currentLessonOrder === 10) stageIndex = 3;
    else if (currentLessonOrder >= 7) stageIndex = 2;
    else if (currentLessonOrder >= 5) stageIndex = 1;
    else stageIndex = 0;
  } else if (crownHost && crownHost.status === 'admin_access') {
    stageIndex = 4; // Objective (captured root on crown)
  } else if (currObjective) {
    switch (currObjective.category) {
      case 'recon':
        stageIndex = 0;
        break;
      case 'initial_access':
        stageIndex = 1; // Access / Foothold
        break;
      case 'pivot':
        stageIndex = 2; // Explore / Lateral movement
        break;
      case 'privesc':
        stageIndex = 3; // Climb / Privilege escalation
        break;
      case 'loot':
      case 'exfil':
        stageIndex = 4; // Objective / Crown jewel
        break;
      default:
        // Fallback using host state
        if (rootRemote.length > 0) stageIndex = 3;
        else if (compromisedRemote.length > 0) stageIndex = 2;
        else if (operation.facts.some(f => f.category === 'credential')) stageIndex = 1;
        else stageIndex = 0;
    }
  } else {
    // Host state fallback
    if (rootRemote.length > 0) stageIndex = 3;
    else if (compromisedRemote.length > 0) stageIndex = 2;
    else if (operation.facts.some(f => f.category === 'service' || f.category === 'network')) stageIndex = 1;
    else stageIndex = 0;
  }

  const stages: KillChainStage[] = KILL_CHAIN_PHASES.map((phase, idx) => ({
    id: phase.id,
    label: phase.label,
    iconName: phase.iconName,
    status: idx < stageIndex ? 'completed' : idx === stageIndex ? 'current' : 'future',
  }));

  return { currentStageIndex: stageIndex, stages };
}

/**
 * Derives context-aware Next Ideas strictly from CURRENT unmet objective and KNOWN player facts.
 * Never suggests cat /root/flag.txt during foothold goals or commands requiring unknown entities.
 */
export function deriveNextIdeas(
  operation: OperationState,
  isOperationZero: boolean = false,
  tutorialTryIt?: { command: string; reason: string }
): CompassSuggestion[] {
  const allCompleted = operation.objectives.length > 0 && operation.objectives.every(o => o.isCompleted);
  if (allCompleted) {
    return [
      { cmd: 'status', reason: 'Review complete engagement statistics before concluding' }
    ];
  }

  // Tutorial lesson override
  if (isOperationZero && tutorialTryIt) {
    return [
      { cmd: tutorialTryIt.command, reason: tutorialTryIt.reason || 'Execute tactical lesson command' },
      { cmd: 'help', reason: 'Open offensive command matrix' }
    ];
  }

  const hosts = Object.values(operation.hosts);
  const activeHost = operation.hosts[operation.activeHostId] || hosts[0];
  const perimeterHost = hosts.find(h => h.id === 'host_omega' || h.id === 'host_gateway') || hosts.find(h => h.id !== 'host_workstation');
  const crownHost = hosts.find(h => h.isCrownJewel);
  const targetIp = perimeterHost?.ip || '10.0.1.25';

  const currObj = operation.objectives.find(o => !o.isCompleted);
  const objCategory = currObj?.category || 'recon';

  // Authoritative task-specific next step derived from operation walk-through
  // Only override if the oracle's next step aligns with the current unmet objective phase
  // In Operation First Light, if we are in 'pivot' / explore phase, prefer explore commands (ls, ps, chisel, GetUserSPNs)
  const redSteps = OracleSolver.buildRedWalkthroughSteps(operation);
  const nextTargetStep = redSteps.find(s => !s.completed);
  if (nextTargetStep && nextTargetStep.command && objCategory !== 'pivot') {
    // If we are in recon/access, ensure we do not jump straight to sudo/flag
    const isUnmetObjectiveLoot = objCategory === 'loot' || objCategory === 'exfil';
    if (!nextTargetStep.command.includes('flag.txt') || isUnmetObjectiveLoot) {
      const upcoming = redSteps.filter(s => !s.completed).slice(0, 3);
      const filtered = upcoming.filter(u => !u.command.includes('flag.txt') || isUnmetObjectiveLoot);
      if (filtered.length > 0) {
        return filtered.map(u => ({
          cmd: u.command,
          reason: `${u.title}: ${u.whatWasExpected}`
        }));
      }
    }
  }

  const knownCredFact = operation.facts.find(f => f.category === 'credential');
  const knownServiceFact = operation.facts.find(f => f.category === 'service');
  const hasCrackedCred = operation.credentials.some(c => c.isCracked);
  const crackedCred = operation.credentials.find(c => c.isCracked);
  const uncrackedCred = operation.credentials.find(c => !c.isCracked);

function deduplicateSuggestions(suggestions: CompassSuggestion[]): CompassSuggestion[] {
  const seen = new Set<string>();
  return suggestions.filter(s => {
    if (seen.has(s.cmd)) return false;
    seen.add(s.cmd);
    return true;
  });
}

  // 1. RECON PHASE (Objective: Port scanning / Reconnaissance)
  if (objCategory === 'recon') {
    const suggestions: CompassSuggestion[] = [
      { cmd: `nmap ${targetIp}`, reason: `Scan perimeter gateway (${targetIp}) to identify open ports and services` }
    ];
    if (activeHost.files && activeHost.files['readme.txt']) {
      suggestions.push({ cmd: 'cat readme.txt', reason: 'Inspect local briefing notes for authorized target IP scopes' });
    }
    if (activeHost.files && activeHost.files['scope.txt']) {
      suggestions.push({ cmd: 'cat scope.txt', reason: 'Review client engagement scope directives' });
    }
    if (suggestions.length < 3) {
      suggestions.push({ cmd: `curl http://${targetIp}/`, reason: 'Probe default HTTP web service on perimeter gateway' });
    }
    return deduplicateSuggestions(suggestions);
  }

  // 2. INITIAL ACCESS PHASE (Objective: Foothold / SSH authentication)
  if (objCategory === 'initial_access') {
    // If player already discovered credentials
    if (knownCredFact || hasCrackedCred) {
      const credUser = crackedCred?.username || 'operator';
      return [
        { cmd: `ssh ${credUser}@${targetIp}`, reason: `Authenticate to target (${targetIp}) using verified credentials` },
        { cmd: 'whoami', reason: 'Verify current shell identity and permissions' }
      ];
    }

    if (uncrackedCred) {
      return [
        { cmd: `crack ${uncrackedCred.username}`, reason: `Interactive quick crack for user ${uncrackedCred.username}` },
        { cmd: `hashcat -m 1000 ${uncrackedCred.username}.hash rockyou.txt`, reason: `Crack captured hash for ${uncrackedCred.username} using GPU dictionary attack` },
        { cmd: 'grep -i password notes.txt', reason: 'Search local notes for developer staging passwords' }
      ];
    }

    // Player needs to locate credentials first from known files
    return [
      { cmd: 'grep -i password notes.txt', reason: 'Search local notes for developer staging passwords' },
      { cmd: 'cat notes.txt', reason: 'Read developer scratchpad for cleartext credentials' },
      { cmd: `curl http://${targetIp}/robots.txt`, reason: 'Check web perimeter for exposed configuration backups' }
    ];
  }

  // 3. EXPLORE / LATERAL MOVEMENT / CREDENTIAL ACCESS (pivot)
  if (objCategory === 'pivot' || (objCategory as string) === 'explore' || (objCategory as string) === 'lateral_movement') {
    const suggestions: CompassSuggestion[] = [];

    if (uncrackedCred) {
      suggestions.push({
        cmd: `hashcat -m 1000 ${uncrackedCred.username}.hash rockyou.txt`,
        reason: `Crack captured hash for ${uncrackedCred.username} using GPU dictionary attack`
      });
      suggestions.push({
        cmd: `crack ${uncrackedCred.username}`,
        reason: `Interactive quick crack for user ${uncrackedCred.username}`
      });
    }

    // Check for internal hosts to pivot to
    const internalHosts = hosts.filter(h => h.id !== 'host_workstation' && h.id !== activeHost.id);
    const nextInternal = internalHosts.find(h => h.status === 'discovered') || internalHosts[0];
    if (nextInternal) {
      suggestions.push({
        cmd: `nmap ${nextInternal.ip}`,
        reason: `Scan internal target (${nextInternal.hostname || nextInternal.ip}) through pivot tunnel`
      });
    }

    suggestions.push(
      { cmd: 'GetUserSPNs.py -request', reason: 'Request Kerberos Service Principal Name tickets (Kerberoasting)' },
      { cmd: 'ls -la', reason: 'Audit current directory for hidden configuration scripts and keys' },
      { cmd: 'ps aux', reason: 'Inspect running host processes for high-privilege services' }
    );

    return deduplicateSuggestions(suggestions);
  }

  // 4. CLIMB / PRIVILEGE ESCALATION (privesc)
  if (objCategory === 'privesc' || (objCategory as string) === 'privilege_escalation') {
    return deduplicateSuggestions([
      { cmd: 'sudo -l', reason: 'Audit allowed sudo privileges for instant root escalation vectors' },
      { cmd: 'find / -perm -4000 2>/dev/null', reason: 'Search filesystem for vulnerable SUID binaries' },
      { cmd: 'sudo cat /etc/sudoers', reason: 'Check sudoers configuration for NOPASSWD exemptions' },
      { cmd: 'id', reason: 'Verify current user group memberships and privileges' }
    ]);
  }

  // 5. OBJECTIVE / CROWN JEWEL CAPTURE (loot, exfil)
  if (objCategory === 'loot' || objCategory === 'exfil' || (objCategory as string) === 'crown_jewel') {
    // 1. Check if active host contains the crown jewel file
    const crownFileEntry = Object.entries(activeHost.files || {}).find(([path, content]) =>
      content.includes('FLAG{') || content.includes('PHANTOM{') || path.endsWith('.vault') || path.endsWith('flag.txt') || path.endsWith('.db')
    );
    if (crownFileEntry) {
      return [
        { cmd: `cat ${crownFileEntry[0]}`, reason: 'Read root client proof flag to complete engagement' }
      ];
    }

    // 2. Check if crownHost has known file
    if (crownHost && crownHost.files) {
      const hostCrownEntry = Object.entries(crownHost.files).find(([path, content]) =>
        content.includes('FLAG{') || content.includes('PHANTOM{') || path.endsWith('.vault') || path.endsWith('flag.txt') || path.endsWith('.db')
      );
      if (hostCrownEntry && activeHost.id === crownHost.id) {
        return [
          { cmd: `cat ${hostCrownEntry[0]}`, reason: 'Read root client proof flag to complete engagement' }
        ];
      }
    }

    // 3. Direct active host flag.txt
    if (activeHost.files && activeHost.files['/root/flag.txt']) {
      return [
        { cmd: 'cat /root/flag.txt', reason: 'Read root client proof flag to complete engagement' }
      ];
    }

    // 4. Active Directory Domain Controller DCSync vector
    if (crownHost && (crownHost.os?.includes('Windows') || crownHost.services?.some(s => s.port === 88 || s.port === 389 || s.port === 445))) {
      return deduplicateSuggestions([
        { cmd: `secretsdump.py ${crownHost.ip}`, reason: `Perform DCSync Active Directory replication on ${crownHost.hostname || crownHost.ip}` },
        { cmd: 'cat /root/flag.txt', reason: 'Read root client proof flag to complete engagement' }
      ]);
    }

    return deduplicateSuggestions([
      { cmd: 'cat /root/flag.txt', reason: 'Read root client proof flag to complete engagement' },
      { cmd: `secretsdump.py ${crownHost?.ip || '10.0.3.10'}`, reason: 'Perform DCSync Active Directory replication to dump NTDS database' },
      { cmd: 'cat /var/data/manifest.db', reason: 'Extract encrypted corporate shipping database manifest' }
    ]);
  }

  return [
    { cmd: 'status', reason: 'Check current OpSec heat and completed objectives' },
    { cmd: 'help', reason: 'Review offensive command reference guide' }
  ];
}
