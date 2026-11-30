// src/components/screens/DebriefScreen.tsx
// Dual-Hat Engagement Debrief & Remediation Report (Red Lab + Blue Lab + Walkthrough Attribution)

import React, { useState, useEffect, useMemo } from 'react';
import {
  Download,
  ArrowRight,
  ShieldCheck,
  BarChart3,
  AlertTriangle,
  Copy,
  Check,
  Sparkles,
  FileText,
  Terminal,
  Shield,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { useSkillTreeStore } from '../../store/skillTreeStore';
import { SKILL_TREE_V2, SKILL_BRANCHES, SkillNodeV2 } from '../../data/skills/branches';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useGameStore } from '../../store/gameStore';
import { useDefenseStore } from '../../store/defenseStore';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';
import { ScoringEngine, ScoreBreakdown } from '../../engine/scoring';
import { saveReport } from '../../db/persistence';
import type { ReportRecord } from '../../engine/types';
import { analyzeFailureBottleneck } from '../../engine/campaign/contractGating';
import { useRigStore } from '../../store/rigStore';
import { useCampaignStore } from '../../store/campaignStore';
import { AchievementEngine } from '../../engine/achievements';
import { eventBus } from '../../engine/eventBus';
import { CommunityImpactCard } from './CommunityImpactCard';
import { generatePotentialImpact, computeCommunityImpact } from '../../engine/resilience/impactEngine';
import { HARBORVIEW_SERVICES, HARBORVIEW_MODEL } from '../../engine/resilience/harborview';
import { ResilienceScoreEngine } from '../../engine/resilience/resilienceScore';

export const DebriefScreen: React.FC = () => {
  const { activeOperation, completeOperation } = useGameStore();
  const { activeScenario: defenseActive, lastCompletedScenario } = useDefenseStore();
  const { currentProfile } = useProfileStore();
  const { setScreen, addToast } = useUIStore();

  const defenseScenario = lastCompletedScenario || defenseActive;
  const hasRed = Boolean(activeOperation);
  const hasBlue = Boolean(defenseScenario);

  const defaultMode: 'red' | 'blue' =
    hasBlue && (!hasRed || (Boolean(lastCompletedScenario) && activeOperation?.status !== 'completed'))
      ? 'blue'
      : 'red';

  const [debriefMode, setDebriefMode] = useState<'red' | 'blue'>(defaultMode);
  const [isExported, setIsExported] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [showFullPreview, setShowFullPreview] = useState<boolean>(false);

  useEffect(() => {
    setDebriefMode(defaultMode);
  }, [defaultMode]);

  const isBlueMode = debriefMode === 'blue' && hasBlue && defenseScenario !== null;

  const isWalkthroughAssisted = isBlueMode
    ? Boolean(defenseScenario?.walkthroughAssisted)
    : Boolean(activeOperation?.walkthroughAssisted);

  const scoreResult: ScoreBreakdown = useMemo(() => {
    return activeOperation
      ? ScoringEngine.calculate(activeOperation)
      : {
          totalScore: 7850,
          grade: 'SILVER',
          categories: {
            objectives: { score: 4000, max: 5000, description: '2/3 scoped objectives satisfied' },
            stealth: { score: 1700, max: 2000, description: 'Peak detection heat: 20%, Burns: 0' },
            timeEfficiency: { score: 1200, max: 1500, description: 'Completed in 320s (Par: 600s)' },
            techniqueBreadth: { score: 650, max: 1000, description: '3 discrete intel artifacts uncovered' },
            toolEconomy: { score: 300, max: 500, description: 'Zero operational assets compromised' },
          },
          metrics: {
            objectivesCompleted: 2,
            totalObjectives: 3,
            peakHeat: 20,
            burnedAssetsCount: 0,
            elapsedSeconds: 320,
            parSeconds: 600,
          },
        };
  }, [activeOperation]);

  const { totalScore, grade, categories } = scoreResult;

  const getGradeStyle = (g: string) => {
    switch (g) {
      case 'PHANTOM':
        return 'text-[#10B981]';
      case 'GOLD':
        return 'text-[#F59E0B]';
      case 'SILVER':
        return 'text-[#38BDF8]';
      case 'BRONZE':
        return 'text-[#D4D4D8]';
      default:
        return 'text-[#F43F5E]';
    }
  };

  const { activeChapterNumber, completeChapter } = useCampaignStore();

  const bottleneck = useMemo(() => {
    if (isBlueMode || !activeOperation) return null;
    const isExceeded = activeOperation.elapsedSeconds >= activeOperation.parTimeSeconds;
    const isLowGrade = grade === 'BRONZE' || grade === 'FAILED';
    if (!isExceeded && !isLowGrade && activeOperation.detection.tier !== 'burn') return null;

    const playerRigTier = useRigStore.getState().currentTier;

    return analyzeFailureBottleneck({
      rigTier: playerRigTier,
      elapsedSeconds: activeOperation.elapsedSeconds,
      parTimeSeconds: activeOperation.parTimeSeconds,
      detectionTier: activeOperation.detection.tier,
      uncrackedHashesCount: activeOperation.credentials.filter((c) => !c.isCracked).length,
    });
  }, [isBlueMode, activeOperation, grade]);

  const treeSkills = useSkillTreeStore((s) => s.unlockedNodeIds) || [];
  const profileSkills = currentProfile?.unlockedSkills || [];
  const skillPoints = useSkillTreeStore((s) => s.skillPoints);

  const activeSkillsList = useMemo(() => {
    const merged = Array.from(new Set([...treeSkills, ...profileSkills]));
    return merged
      .map((id) => SKILL_TREE_V2.find((n) => n.id === id))
      .filter((n): n is SkillNodeV2 => Boolean(n));
  }, [treeSkills, profileSkills]);

  const isOpZero = activeOperation?.title.includes('First Light') || activeOperation?.difficulty === 1;

  const communityImpact = useMemo(() => {
    if (isBlueMode && defenseScenario) {
      const preservedPct = Math.max(0, Math.round(100 - defenseScenario.exfiltratedDataPercent));
      return computeCommunityImpact(HARBORVIEW_SERVICES, preservedPct);
    }
    if (!activeOperation) {
      return computeCommunityImpact(HARBORVIEW_SERVICES, 60);
    }
    const compromisedHosts = Object.values(activeOperation.hosts || {})
      .filter((h) => h.compromiseLevel === 'user' || h.compromiseLevel === 'root')
      .map((h) => h.id);

    return generatePotentialImpact(compromisedHosts, HARBORVIEW_SERVICES, HARBORVIEW_MODEL.dependencyEdges);
  }, [isBlueMode, defenseScenario, activeOperation]);

  const nistReport = useMemo(() => {
    if (activeOperation) {
      return ResilienceScoreEngine.calculate(activeOperation, communityImpact);
    }
    return null;
  }, [activeOperation, communityImpact]);

  const findings = useMemo(() => {
    if (isOpZero) {
      return [
        {
          id: 1,
          name: 'Cleartext Credentials Stored in Unencrypted Workspace File',
          severity: 'High' as const,
          cvss: '7.8',
          cwe: 'CWE-522',
          mitre: 'T1552.001',
          affectedAsset: 'workstation.local (/home/operator/notes.txt)',
          description:
            'Reconnaissance of the operator environment uncovered plaintext staging account credentials (operator:Summer2024!).',
          poc: 'cat notes.txt | grep -i password',
          impact: 'Adversary gains authenticated foothold across internal enterprise networks.',
          remediation:
            'Enforce centralized secrets management and prohibit cleartext credential files on endpoints.',
        },
        {
          id: 2,
          name: 'Misconfigured Sudoers Policy Permitting Passwordless Root Execution',
          severity: 'Critical' as const,
          cvss: '9.0',
          cwe: 'CWE-250',
          mitre: 'T1548.003',
          affectedAsset: 'omega-srv01.target.local (/etc/sudoers)',
          description:
            "User 'operator' was configured with NOPASSWD: ALL in /etc/sudoers, granting immediate elevation to root authority.",
          poc: 'sudo -l && sudo cat /root/flag.txt',
          impact: 'Complete administrative host takeover and arbitrary privileged command execution.',
          remediation:
            'Enforce least privilege in sudoers. Require authentication and restrict administrative binaries.',
        },
        {
          id: 3,
          name: 'Unrestricted Perimeter Exposure of Remote Administration Services (SSH / SMB)',
          severity: 'Medium' as const,
          cvss: '6.5',
          cwe: 'CWE-284',
          mitre: 'T1021.004',
          affectedAsset: 'omega-srv01.target.local (Ports 22, 445)',
          description:
            'Target machine exposed SSH (port 22) and SMB (port 445) directly without allowlisting or rate limiting.',
          poc: 'nmap -sS -p 22,445 10.0.1.25',
          impact: 'Direct external attack surface exposed to credential attacks and lateral movement.',
          remediation:
            'Restrict administrative ports behind Zero Trust Network Access (ZTNA) or VPN with MFA.',
        },
      ];
    }

    const companyDomain =
      activeOperation?.targetCompany.toLowerCase().replace(/[^a-z0-9]/g, '') || 'enterprise';

    return [
      {
        id: 1,
        name: 'Service Account Kerberos Pre-Authentication & RC4 Encryption (Kerberoasting)',
        severity: 'High' as const,
        cvss: '8.2',
        cwe: 'CWE-522',
        mitre: 'T1558.003',
        affectedAsset: `dc01.${companyDomain}.local (Active Directory)`,
        description:
          'Active Directory accounts with registered ServicePrincipalNames permitted TGS ticket requests encrypted with crackable RC4 keys.',
        poc: 'GetUserSPNs.py -request && hashcat -m 13100 kerberoast_hashes.txt',
        impact: 'Offline password cracking yielding plaintext service account credentials.',
        remediation:
          'Migrate service accounts to gMSA with 128-bit passwords and enforce AES256 Kerberos encryption.',
      },
      {
        id: 2,
        name: 'Over-Privileged Domain Delegation Permitting AD Replication (DCSync)',
        severity: 'Critical' as const,
        cvss: '9.8',
        cwe: 'CWE-269',
        mitre: 'T1003.006',
        affectedAsset: `dc01.${companyDomain}.local (NTDS.DIT)`,
        description:
          'Delegated principals possessed DS-Replication-Get-Changes-All rights against the domain controller.',
        poc: 'secretsdump.py dc01 -just-dc-ntds',
        impact: 'Full Active Directory domain compromise and krbtgt hash extraction.',
        remediation:
          'Remove replication ACEs from non-DC accounts and alert on Event ID 4662 replication requests.',
      },
      {
        id: 3,
        name: 'Lack of Network Microsegmentation Between DMZ and Core Subnets',
        severity: 'High' as const,
        cvss: '8.0',
        cwe: 'CWE-284',
        mitre: 'T1021.002',
        affectedAsset: 'Perimeter Gateway / Internal Subnet',
        description:
          'Compromise of the perimeter node allowed direct routing into internal corporate and domain subnets.',
        poc: 'ssh operator@gateway && nmap 10.0.2.0/24',
        impact: 'Lateral movement across trust boundaries to high-value servers.',
        remediation:
          'Enforce stateful firewall microsegmentation between DMZ hosts and internal core databases.',
      },
      {
        id: 4,
        name: 'Sensitive Configuration Backup File Exposed in Webroot',
        severity: 'Medium' as const,
        cvss: '6.5',
        cwe: 'CWE-538',
        mitre: 'T1552.001',
        affectedAsset: 'app-srv.corp (/var/www/html/config.php.bak)',
        description:
          'Web server directory contained exposed backup files with cleartext database connection strings.',
        poc: 'curl http://app-srv:8080/config.php.bak',
        impact: 'Credential disclosure enabling unauthorized backend access.',
        remediation:
          'Block serving .bak/.tmp/dotfiles at the web proxy and remove backup artifacts from web roots.',
      },
    ];
  }, [isOpZero, activeOperation]);

  const markdownReport = useMemo(() => {
    const dateStr = new Date().toISOString().split('T')[0];
    const operator = currentProfile?.handle || 'operator';
    const rank = currentProfile?.rank || 'Operator';
    const completionMode = isWalkthroughAssisted
      ? 'Walkthrough-Assisted (Give Up & Learn)'
      : 'Independent CLI Completion';

    if (isBlueMode && defenseScenario) {
      const incidentRows = defenseScenario.incidents
        .map(
          (inc) =>
            `| ${inc.id} | ${inc.targetHost} | ${inc.technique} | ${inc.severity.toUpperCase()} | ${
              inc.resolved ? 'CONTAINED' : 'UNRESOLVED'
            } |`
        )
        .join('\n');

      return `# BLUE TEAM INCIDENT RESPONSE REPORT
## ${defenseScenario.client} — ${defenseScenario.title}
### Date: ${dateStr}
### Responder: ${operator} (Rank: ${rank})
### Completion Mode: ${completionMode}
---

## EXECUTIVE SUMMARY
Incident response containment was executed in Blue Lab against **${defenseScenario.title}** for **${defenseScenario.client}**.
- **Outcome:** ${defenseScenario.status.toUpperCase()} (${defenseScenario.threatLevel.toUpperCase()})
- **Mitigation Score:** ${defenseScenario.mitigationScore}
- **Data Exfiltrated:** ${defenseScenario.exfiltratedDataPercent}%
- **Elapsed Time:** ${defenseScenario.elapsedSeconds}s / ${defenseScenario.timeLimitSeconds}s

## INCIDENT VECTORS & CONTAINMENT
| ID | Host | MITRE Technique | Severity | Status |
|----|------|-----------------|----------|--------|
${incidentRows}

## ACTIONS LOG
${defenseScenario.actionsTaken.map((a) => `- ${a}`).join('\n') || '- No containment actions logged.'}

---
*Generated by GRIDSHIELD // OS Dual-Hat Cybersecurity Sandbox.*
`;
    }

    const company = activeOperation?.targetCompany || 'Target Organization';
    const opTitle = activeOperation?.title || 'OPERATION REVIEW';
    const durationMins = Math.ceil((activeOperation?.elapsedSeconds || 320) / 60);

    const findingsSummaryRows = findings
      .map((f) => `| ${f.id} | ${f.name} | ${f.severity} | ${f.cvss} | ${f.mitre} |`)
      .join('\n');

    const detailedFindings = findings
      .map(
        (f) => `### ${f.id}. ${f.name}
**Severity:** ${f.severity} | **CVSS:** ${f.cvss}
**Affected Asset:** \`${f.affectedAsset}\`
**CWE:** ${f.cwe} | **MITRE ATT&CK:** ${f.mitre}

#### Description
${f.description}

#### Proof of Concept
\`\`\`bash
${f.poc}
\`\`\`

#### Impact
${f.impact}

#### Remediation
${f.remediation}
---`
      )
      .join('\n\n');

    return `# PENETRATION TEST REPORT
## ${company} — ${opTitle}
### Date: ${dateStr}
### Conducted by: ${operator} (Rank: ${rank})
### Completion Mode: ${completionMode}
---

## EXECUTIVE SUMMARY
An authorized red team engagement was conducted against **${company}** by **${operator}**, achieving **${totalScore.toLocaleString()} / 10,000 points** (**${grade}**).

## SCOPE & METHODOLOGY
- **Target Organization:** ${company}
- **Engagement:** ${opTitle}
- **Duration:** ${durationMins} minutes
- **Completion Verification:** ${completionMode}

## FINDINGS SUMMARY
| # | Finding | Severity | CVSS | MITRE |
|---|---------|----------|------|-------|
${findingsSummaryRows}

## DETAILED FINDINGS
${detailedFindings}

---
*Report generated by GRIDSHIELD // OS Dual-Hat Cybersecurity Sandbox.*
`;
  }, [
    isBlueMode,
    defenseScenario,
    activeOperation,
    currentProfile,
    findings,
    totalScore,
    grade,
    isWalkthroughAssisted,
  ]);

  // Persist Red Lab report to IndexedDB when viewing Red debrief
  useEffect(() => {
    if (isBlueMode || !activeOperation || !currentProfile) return;

    const reportRecord: ReportRecord = {
      id: `rep_${activeOperation.id}`,
      profileId: currentProfile.id,
      operationId: activeOperation.id,
      title: activeOperation.title,
      targetCompany: activeOperation.targetCompany,
      score: totalScore,
      grade: grade as ReportRecord['grade'],
      findingsCount: findings.length,
      markdownContent: markdownReport,
      walkthroughAssisted: Boolean(activeOperation.walkthroughAssisted),
      createdAt: new Date().toISOString(),
    };

    saveReport(reportRecord).catch((err) => {
      console.warn('Failed to persist debrief report to IndexedDB:', err);
    });

    eventBus.emit({
      type: 'OPERATION_FINISHED',
      operationId: activeOperation.id,
      won: grade !== 'FAILED',
    });
  }, [isBlueMode, activeOperation, currentProfile, totalScore, grade, findings.length, markdownReport]);

  const handleDownloadReport = () => {
    audioSynth.playCommandSubmit();
    const blob = new Blob([markdownReport], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const prefix = isBlueMode ? 'BLUE_LAB_IR_REPORT' : 'RED_LAB_PENTEST_REPORT';
    const targetName = isBlueMode
      ? defenseScenario?.client.replace(/[^a-zA-Z0-9]/g, '_') || 'CLIENT'
      : activeOperation?.targetCompany.replace(/[^a-zA-Z0-9]/g, '_') || 'TARGET';
    a.download = `${prefix}_${targetName}_${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setIsExported(true);
    addToast('Report Downloaded', 'Markdown debrief report saved', 'success');

    if (currentProfile) {
      AchievementEngine.unlock(currentProfile.id, 'DUAL_HAT_MASTER');
    }
  };

  const handleCopyReport = async () => {
    audioSynth.playKeystroke();
    try {
      await navigator.clipboard.writeText(markdownReport);
      setIsCopied(true);
      addToast('Copied to Clipboard', 'Full Markdown debrief copied to clipboard', 'info');
      setTimeout(() => setIsCopied(false), 2500);

      if (currentProfile) {
        AchievementEngine.unlock(currentProfile.id, 'DUAL_HAT_MASTER');
      }
    } catch {
      addToast('Clipboard Error', 'Unable to access system clipboard', 'error');
    }
  };

  const handleProceedToHub = async () => {
    audioSynth.playCommandSubmit();
    if (!isBlueMode && activeOperation) {
      // Disallow campaign chapter advancement if walkthrough assistance was used
      if (activeChapterNumber && totalScore >= 4000 && !isWalkthroughAssisted) {
        completeChapter(
          activeChapterNumber,
          Math.round(totalScore / 100),
          activeOperation.elapsedSeconds || 300
        );
      }
      await completeOperation();
    }
    setScreen('hub');
  };

  const resolvedIncidents = defenseScenario
    ? defenseScenario.incidents.filter((i) => i.resolved).length
    : 0;
  const totalIncidents = defenseScenario ? defenseScenario.incidents.length : 0;

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] p-4 sm:p-8 select-none overflow-y-auto">
      <div className="max-w-5xl mx-auto w-full space-y-6 pb-10">
        {/* Optional Mode Switcher if both Red & Blue debrief data exist */}
        {hasRed && hasBlue && (
          <div className="flex items-center justify-center gap-2 font-mono text-xs">
            <button
              onClick={() => setDebriefMode('red')}
              className={`px-3 py-1.5 rounded-sm border font-bold transition-colors ${
                !isBlueMode
                  ? 'bg-[#F43F5E]/15 border-[#F43F5E] text-[#FAFAFA]'
                  : 'bg-[#121215] border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              RED LAB DEBRIEF
            </button>
            <button
              onClick={() => setDebriefMode('blue')}
              className={`px-3 py-1.5 rounded-sm border font-bold transition-colors ${
                isBlueMode
                  ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-[#FAFAFA]'
                  : 'bg-[#121215] border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              BLUE LAB DEBRIEF
            </button>
          </div>
        )}

        {/* Debrief Header + Independent vs Walkthrough-Assisted Badge */}
        <div className="text-center space-y-2.5">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Badge variant={isBlueMode ? 'blue' : 'red'} size="md">
              {isBlueMode ? 'BLUE LAB DEBRIEF // INCIDENT CONTAINED' : 'RED LAB DEBRIEF // ENGAGEMENT CONCLUDED'}
            </Badge>
            <Badge variant={isWalkthroughAssisted ? 'amber' : 'green'} size="md">
              {isWalkthroughAssisted
                ? 'WALKTHROUGH-ASSISTED (GIVE UP & LEARN)'
                : 'INDEPENDENT COMPLETION'}
            </Badge>
          </div>

          <h2 className="font-mono text-2xl sm:text-3xl font-bold text-[#FAFAFA] uppercase tracking-tight">
            {isBlueMode
              ? defenseScenario?.title || 'BLUE TEAM INCIDENT REVIEW'
              : activeOperation?.title || 'ENGAGEMENT REVIEW'}
          </h2>

          <p className="font-mono text-xs text-[#D4D4D8]">
            Target:{' '}
            <span className={isBlueMode ? 'text-[#38BDF8] font-semibold' : 'text-[#F43F5E] font-semibold'}>
              {isBlueMode ? defenseScenario?.client : activeOperation?.targetCompany || 'Sandbox Network'}
            </span>{' '}
            | Operator: <span className="text-[#FAFAFA] font-semibold">{currentProfile?.handle || 'operator'}</span>
          </p>

          <p className="font-mono text-xs text-[#A1A1AA]">
            {isWalkthroughAssisted
              ? 'This engagement utilized the interactive Give Up & Learn walkthrough to demonstrate expected steps.'
              : 'Completed independently through manual CLI investigation and command execution.'}
          </p>
        </div>

        {/* Summary Score / Containment Banner */}
        {isBlueMode && defenseScenario ? (
          <div className="bg-[#121215] border border-[#27272A] rounded-md p-5 flex flex-col sm:flex-row items-center justify-around gap-6 text-center font-mono">
            <div>
              <span className="text-xs text-[#A1A1AA] uppercase block mb-1">CONTAINMENT STATUS</span>
              <div
                className={`text-3xl sm:text-4xl font-bold tracking-wider uppercase ${
                  defenseScenario.status === 'victory' ? 'text-[#10B981]' : 'text-[#F43F5E]'
                }`}
              >
                {defenseScenario.status === 'victory' ? 'CONTAINED' : 'COMPROMISED'}
              </div>
              <div className="text-sm font-bold text-[#FAFAFA] mt-1 tabular-nums">
                {defenseScenario.mitigationScore.toLocaleString()} MITIGATION PTS
              </div>
            </div>

            <div className="h-20 w-[1px] bg-[#27272A] hidden sm:block" />

            <div className="grid grid-cols-2 gap-4 text-xs text-left tabular-nums">
              <div>
                <span className="text-[#A1A1AA] block uppercase">THREATS RESOLVED:</span>
                <span className="text-base font-bold text-[#FAFAFA]">
                  {resolvedIncidents} / {totalIncidents}
                </span>
              </div>
              <div>
                <span className="text-[#A1A1AA] block uppercase">EXFILTRATION:</span>
                <span className="text-base font-bold text-[#38BDF8]">
                  {defenseScenario.exfiltratedDataPercent}%
                </span>
              </div>
              <div>
                <span className="text-[#A1A1AA] block uppercase">RESPONSE TIME:</span>
                <span className="text-base font-bold text-[#10B981]">
                  {defenseScenario.elapsedSeconds}s
                </span>
              </div>
              <div>
                <span className="text-[#A1A1AA] block uppercase">COMPLETION MODE:</span>
                <span className="text-base font-bold text-[#FAFAFA]">
                  {isWalkthroughAssisted ? 'Guided' : 'Independent'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-[#121215] border border-[#27272A] rounded-md p-5 flex flex-col sm:flex-row items-center justify-around gap-6 text-center font-mono">
            <div>
              <span className="text-xs text-[#A1A1AA] uppercase block mb-1">PERFORMANCE GRADE</span>
              <div className={`text-4xl sm:text-5xl font-bold tracking-wider ${getGradeStyle(grade)}`}>
                {grade}
              </div>
              <div className="text-base font-bold text-[#FAFAFA] mt-1 tabular-nums">
                {totalScore.toLocaleString()} / 10,000 PTS
              </div>
            </div>

            <div className="h-20 w-[1px] bg-[#27272A] hidden sm:block" />

            <div className="grid grid-cols-2 gap-4 text-xs text-left tabular-nums">
              <div>
                <span className="text-[#A1A1AA] block uppercase">OBJECTIVES:</span>
                <span className="text-base font-bold text-[#FAFAFA]">
                  {scoreResult.metrics.objectivesCompleted} / {scoreResult.metrics.totalObjectives}
                </span>
              </div>
              <div>
                <span className="text-[#A1A1AA] block uppercase">PEAK HEAT:</span>
                <span className="text-base font-bold text-[#F59E0B]">{scoreResult.metrics.peakHeat}%</span>
              </div>
              <div>
                <span className="text-[#A1A1AA] block uppercase">REWARD XP:</span>
                <span className="text-base font-bold text-[#10B981]">
                  +{scoreResult.metrics.objectivesCompleted * 100} XP
                </span>
              </div>
              <div>
                <span className="text-[#A1A1AA] block uppercase">BOUNTY PAYOUT:</span>
                <span className="text-base font-bold text-[#38BDF8]">
                  ¤ {scoreResult.metrics.objectivesCompleted * 150} CR
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Hardware Bottleneck Debrief Card (Red Lab) */}
        {bottleneck && (
          <div className="bg-[#121215] border border-[#F59E0B]/50 rounded-md p-4 font-mono text-xs space-y-3">
            <div className="flex items-center justify-between border-b border-[#27272A] pb-2">
              <div className="flex items-center gap-2 text-[#F59E0B] font-bold uppercase tracking-wider">
                <AlertTriangle size={16} />
                <span>HARDWARE BOTTLENECK ANALYSIS // {bottleneck.primaryBottleneck}</span>
              </div>
              <Badge variant="amber" size="sm">DIAGNOSTIC</Badge>
            </div>
            <p className="text-[#D4D4D8] leading-relaxed">{bottleneck.advice}</p>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#27272A]">
              <span className="text-xs text-[#A1A1AA]">
                Recommended Subsystem Upgrade:{' '}
                <strong className="text-[#38BDF8] uppercase font-bold">{bottleneck.recommendedSlot}</strong>
              </span>
              <Button
                variant="blue"
                size="sm"
                onClick={() => {
                  audioSynth.playCommandSubmit();
                  setScreen('bazaar');
                }}
              >
                OPEN RIG & SKILLS
              </Button>
            </div>
          </div>
        )}

        {/* 5-Pillar Score Breakdown (Red Lab) */}
        {!isBlueMode && (
          <div className="bg-[#121215] border border-[#27272A] rounded-md p-5 font-mono text-xs space-y-3">
            <div className="flex items-center justify-between border-b border-[#27272A] pb-2">
              <h4 className="font-bold text-[#FAFAFA] uppercase tracking-wider flex items-center gap-2">
                <BarChart3 size={15} className="text-[#38BDF8]" />
                5-PILLAR EVALUATION METRICS
              </h4>
              <span className="text-[#38BDF8] font-bold text-xs tabular-nums">{totalScore} PTS</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {Object.entries(categories).map(([key, cat]) => {
                const pct = Math.round((cat.score / cat.max) * 100);
                return (
                  <div key={key} className="bg-[#18181B] p-3 rounded-sm border border-[#27272A]">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[#FAFAFA] font-bold uppercase tracking-wider text-xs">
                        {key.replace(/([A-Z])/g, ' $1')}
                      </span>
                      <span className="text-[#10B981] font-bold text-xs tabular-nums">
                        {cat.score} / {cat.max}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#09090B] rounded-sm overflow-hidden mb-1.5 border border-[#27272A]">
                      <div className="h-full bg-[#10B981]" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-xs text-[#D4D4D8] break-words">{cat.description}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SIDE-BY-SIDE DUAL-HAT REVIEW: RED HAT FINDINGS + BLUE HAT DETECTION & REMEDIATION */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 font-mono text-xs">
          {/* Left Column: Red Hat Findings / Adversary TTPs */}
          <div className="bg-[#121215] border border-[#F43F5E]/40 rounded-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#27272A] pb-2">
              <h4 className="font-bold text-[#FAFAFA] uppercase tracking-wider flex items-center gap-2">
                <Terminal size={15} className="text-[#F43F5E]" />
                RED HAT FINDINGS & TTPs
              </h4>
              <Badge variant="red" size="sm">OFFENSE</Badge>
            </div>

            {isBlueMode && defenseScenario ? (
              <div className="space-y-3">
                {defenseScenario.incidents.map((inc) => (
                  <div
                    key={inc.id}
                    className="bg-[#18181B] border-l-2 border-l-[#F43F5E] border border-[#27272A] rounded-sm p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#FAFAFA] text-xs">{inc.technique}</span>
                      <Badge variant="red" size="sm">{inc.severity.toUpperCase()}</Badge>
                    </div>
                    <div className="text-xs text-[#A1A1AA]">
                      Host: <strong className="text-[#D4D4D8]">{inc.targetHost}</strong> | Identifier:{' '}
                      <code className="text-[#F43F5E]">{inc.targetIdentifier}</code>
                    </div>
                    <p className="text-xs text-[#D4D4D8] leading-relaxed">{inc.description}</p>
                    {inc.rawLog && (
                      <div className="bg-[#09090B] border border-[#27272A] p-2 rounded-sm text-xs text-[#A1A1AA]">
                        {inc.rawLog}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {findings.map((f) => (
                  <div
                    key={f.id}
                    className="bg-[#18181B] border-l-2 border-l-[#F43F5E] border border-[#27272A] rounded-sm p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#FAFAFA] text-xs">
                        {f.id}. {f.name}
                      </span>
                      <Badge variant={f.severity === 'Critical' || f.severity === 'High' ? 'red' : 'amber'} size="sm">
                        {f.mitre}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#D4D4D8] leading-relaxed">{f.description}</p>
                    <div className="bg-[#09090B] border border-[#27272A] p-2 rounded-sm text-xs text-[#F43F5E]">
                      PoC: {f.poc}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Blue Hat Detection & Remediation */}
          <div className="bg-[#121215] border border-[#38BDF8]/40 rounded-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#27272A] pb-2">
              <h4 className="font-bold text-[#FAFAFA] uppercase tracking-wider flex items-center gap-2">
                <ShieldCheck size={15} className="text-[#38BDF8]" />
                BLUE HAT DETECTION & REMEDIATION
              </h4>
              <Badge variant="blue" size="sm">DEFENSE</Badge>
            </div>

            {isBlueMode && defenseScenario ? (
              <div className="space-y-3">
                {defenseScenario.incidents.map((inc) => (
                  <div
                    key={inc.id}
                    className="bg-[#18181B] border-l-2 border-l-[#38BDF8] border border-[#27272A] rounded-sm p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#FAFAFA] text-xs flex items-center gap-1.5">
                        <CheckCircle2
                          size={13}
                          className={inc.resolved ? 'text-[#10B981]' : 'text-[#F59E0B]'}
                        />
                        {inc.requiredAction.toUpperCase()} {inc.targetIdentifier}
                      </span>
                      <Badge variant={inc.resolved ? 'green' : 'amber'} size="sm">
                        {inc.resolved ? 'CONTAINED' : 'OPEN'}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#D4D4D8] leading-relaxed">
                      {inc.mitreMitigation ||
                        `Apply ${inc.requiredAction} containment against ${inc.targetIdentifier} on ${inc.targetHost} and verify host logs show zero ongoing persistence.`}
                    </p>
                  </div>
                ))}

                {defenseScenario.actionsTaken.length > 0 && (
                  <div className="bg-[#09090B] border border-[#27272A] rounded-sm p-3 space-y-1">
                    <span className="text-xs font-bold text-[#38BDF8] uppercase block">
                      CONTAINMENT TIMELINE
                    </span>
                    {defenseScenario.actionsTaken.map((act, idx) => (
                      <div key={idx} className="text-xs text-[#D4D4D8]">
                        {act}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {findings.map((f) => (
                  <div
                    key={f.id}
                    className="bg-[#18181B] border-l-2 border-l-[#38BDF8] border border-[#27272A] rounded-sm p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#FAFAFA] text-xs">{f.cwe} REMEDIATION</span>
                      <Badge variant="blue" size="sm">BLUE HAT</Badge>
                    </div>
                    <p className="text-xs text-[#10B981] leading-relaxed">{f.remediation}</p>
                  </div>
                ))}

                <div className="bg-[#09090B] border border-[#27272A] rounded-sm p-3 space-y-1.5">
                  <span className="text-xs font-bold text-[#38BDF8] uppercase block">
                    SIEM ALERTS GENERATED ({activeOperation?.detection.socFeed.length || 0})
                  </span>
                  {activeOperation?.detection.socFeed && activeOperation.detection.socFeed.length > 0 ? (
                    activeOperation.detection.socFeed.slice(-5).map((alert) => (
                      <div key={alert.id} className="text-xs text-[#D4D4D8]">
                        <span className="text-[#A1A1AA] tabular-nums">[{alert.timestamp}]</span>{' '}
                        <span className="text-[#38BDF8] font-semibold">{alert.source}:</span> {alert.message}
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-[#A1A1AA]">
                      Low-noise CLI execution triggered minimal perimeter SIEM correlation events.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Community Potential Impact Assessment */}
        <CommunityImpactCard metrics={communityImpact} isRedTeam={!isBlueMode} nistReport={nistReport} />

        {/* Operator Skills Utilization Card */}
        <div className="bg-[#121215] border border-[#27272A] rounded-md p-5 font-mono text-xs space-y-3">
          <div className="flex items-center justify-between border-b border-[#27272A] pb-2">
            <h4 className="font-bold text-[#FAFAFA] uppercase tracking-wider flex items-center gap-2">
              <Sparkles size={15} className="text-[#10B981]" />
              OPERATOR SKILLS UTILIZATION
            </h4>
            <span className="text-[#38BDF8] font-bold text-xs">
              {activeSkillsList.length} SKILL{activeSkillsList.length === 1 ? '' : 'S'} ACTIVE
            </span>
          </div>

          {activeSkillsList.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {activeSkillsList.map((skill) => {
                const branchMeta = SKILL_BRANCHES[skill.branch];
                return (
                  <div
                    key={skill.id}
                    className="bg-[#18181B] p-3 rounded-sm border border-[#27272A] flex flex-col justify-between gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#FAFAFA] text-xs">{skill.name}</span>
                      <Badge variant="gray" size="sm">{branchMeta?.title || skill.branch}</Badge>
                    </div>
                    <p className="text-[#D4D4D8] text-xs leading-relaxed">{skill.description}</p>
                    {skill.samplePreview && (
                      <div className="text-xs bg-[#09090B] px-2 py-1 rounded-sm text-[#10B981] font-mono border border-[#27272A]">
                        {skill.samplePreview.afterText}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-[#18181B] p-4 rounded-sm border border-[#27272A] flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
              <div>
                <p className="text-[#FAFAFA] font-bold mb-1">No Active Operator Skills</p>
                <p className="text-[#A1A1AA] text-xs">
                  Unlocking skills in Rig & Skills grants scan acceleration, noise reduction, and resilience bonuses.
                </p>
              </div>
              <Button
                variant="blue"
                size="sm"
                onClick={() => {
                  audioSynth.playCommandSubmit();
                  setScreen('bazaar');
                }}
              >
                VISIT RIG & SKILLS
              </Button>
            </div>
          )}

          {skillPoints > 0 && (
            <div className="bg-[#F59E0B]/10 border border-[#F59E0B]/40 rounded-sm p-2.5 flex items-center justify-between text-xs text-[#F59E0B]">
              <span className="flex items-center gap-1.5">
                <Sparkles size={13} />
                <span>
                  You have <strong>{skillPoints} unspent skill point{skillPoints > 1 ? 's' : ''}</strong> available in Rig & Skills.
                </span>
              </span>
              <button
                onClick={() => {
                  audioSynth.playCommandSubmit();
                  setScreen('bazaar');
                }}
                className="underline hover:text-[#FAFAFA] font-bold ml-2 shrink-0"
              >
                ALLOCATE NOW -&gt;
              </button>
            </div>
          )}
        </div>

        {/* Live Report Preview Toggle */}
        <div className="bg-[#121215] border border-[#27272A] rounded-md p-4 font-mono text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#D4D4D8] font-semibold flex items-center gap-2">
              <FileText size={15} className="text-[#38BDF8]" />
              Executive Report Preview (NIST SP 800-115 / MITRE)
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowFullPreview((prev) => !prev)}
            >
              {showFullPreview ? 'HIDE PREVIEW' : 'PREVIEW MARKDOWN'}
            </Button>
          </div>

          {showFullPreview && (
            <div className="mt-3 bg-[#09090B] p-4 rounded-sm border border-[#27272A] max-h-80 overflow-y-auto">
              <pre className="text-xs text-[#D4D4D8] whitespace-pre-wrap font-mono leading-relaxed select-text">
                {markdownReport}
              </pre>
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              variant="secondary"
              size="md"
              icon={<Download size={16} />}
              onClick={handleDownloadReport}
              className="flex-1 sm:flex-initial"
            >
              {isExported ? 'DOWNLOAD AGAIN (.MD)' : 'DOWNLOAD REPORT (.MD)'}
            </Button>
            <Button
              variant="secondary"
              size="md"
              icon={isCopied ? <Check size={16} className="text-[#10B981]" /> : <Copy size={16} />}
              onClick={handleCopyReport}
              className="flex-1 sm:flex-initial"
            >
              {isCopied ? 'COPIED' : 'COPY MARKDOWN'}
            </Button>
          </div>

          <Button
            variant="primary"
            size="md"
            icon={<ArrowRight size={16} />}
            onClick={handleProceedToHub}
            className="w-full sm:w-auto"
          >
            RETURN TO MISSIONS
          </Button>
        </div>
      </div>
    </div>
  );
};
