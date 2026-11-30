// src/components/suites/SocialStudioSuite.tsx
// Redesigned Social Engineering & Spearphishing Studio (C2.3)

import React, { useState } from 'react';
import {
  Mail,
  Send,
  User,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Sparkles,
  Key,
  ChevronDown,
  ChevronUp,
  FileCode,
  ShieldAlert,
  HelpCircle,
  RefreshCw,
  Copy,
  Check,
  X
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import {
  SocialNPC,
  PRETEXT_TEMPLATES,
  SocialEngineeringEngine,
  PhishingCampaignResult,
  generateNPCsForCompany
} from '../../engine/socialEngine';
import {
  SocialTimelineEngine,
  PhishingTimelineState,
  PhishingStage
} from '../../engine/socialTimelineEngine';
import { JobsQueue } from '../../engine/rig/jobsQueue';
import { useProfileStore } from '../../store/profileStore';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';

const MOCK_NPCS: SocialNPC[] = [
  {
    id: 'npc_1',
    name: 'David Vance',
    role: 'IT Systems Administrator',
    department: 'IT Infrastructure',
    email: 'd.vance@target.corp',
    technicalLiteracy: 9,
    stressLevel: 8,
    authorityBias: 5,
    stressors: ['Server Migration Outage Window', 'Domain Controller Patching'],
  },
  {
    id: 'npc_2',
    name: 'Elena Rostova',
    role: 'Treasury & Accounts Specialist',
    department: 'Finance & Accounting',
    email: 'e.rostova@target.corp',
    technicalLiteracy: 4,
    stressLevel: 9,
    authorityBias: 8,
    stressors: ['Quarterly Financial Audit Deadline', 'Overdue Vendor Invoices'],
  },
  {
    id: 'npc_3',
    name: 'Marcus Chen',
    role: 'HR People Operations Coordinator',
    department: 'Human Resources',
    email: 'm.chen@target.corp',
    technicalLiteracy: 3,
    stressLevel: 6,
    authorityBias: 7,
    stressors: ['Annual Employee Review Cycle', 'New Hire Onboarding'],
  },
  {
    id: 'npc_4',
    name: 'Sarah Miller',
    role: 'Cloud DevOps Engineer',
    department: 'DevOps & Cloud',
    email: 's.miller@target.corp',
    technicalLiteracy: 8,
    stressLevel: 7,
    authorityBias: 4,
    stressors: ['Kubernetes Cluster Memory Leak', 'AWS Billing Alert Variance'],
  }
];

export const SocialStudioSuite: React.FC = () => {
  const { currentProfile, addXP, addCredits } = useProfileStore();
  const { activeOperation, updateDetection, discoverFact, addCredential } = useGameStore();
  const { addToast } = useUIStore();

  const npcsList: SocialNPC[] = React.useMemo(() => {
    if (activeOperation?.npcs && activeOperation.npcs.length > 0) {
      return activeOperation.npcs;
    }
    if (activeOperation?.targetCompany) {
      return generateNPCsForCompany(activeOperation.targetCompany, activeOperation.industry, activeOperation.seed);
    }
    return MOCK_NPCS;
  }, [activeOperation?.npcs, activeOperation?.targetCompany, activeOperation?.industry, activeOperation?.seed]);

  const [selectedNpcId, setSelectedNpcId] = useState<string>(npcsList[1]?.id || npcsList[0]?.id || 'npc_1');
  const npc = npcsList.find(n => n.id === selectedNpcId) || npcsList[0] || MOCK_NPCS[0];

  React.useEffect(() => {
    if (!npcsList.some(n => n.id === selectedNpcId) && npcsList.length > 0) {
      setSelectedNpcId(npcsList[0].id);
      const hostDom = npcsList[0].email.split('@')[1] || 'target.corp';
      setSpoofedSender(`ceo-office@${hostDom}`);
    }
  }, [npcsList, selectedNpcId]);

  const [selectedPretextId, setSelectedPretextId] = useState<string>('exec_wire_urgency');
  const [spoofedSender, setSpoofedSender] = useState<string>(() => `ceo-office@${npc.email.split('@')[1] || 'target.corp'}`);
  const [weaponization, setWeaponization] = useState<'credential_harvester' | 'macro_document' | 'installer_dropper'>('credential_harvester');
  const [personalizationTags, setPersonalizationTags] = useState<string[]>(['use_real_department', 'reference_stressor']);
  const [lastResult, setLastResult] = useState<PhishingCampaignResult | null>(null);
  const [timelineState, setTimelineState] = useState<PhishingTimelineState | null>(null);
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [previewExpanded, setPreviewExpanded] = useState<boolean>(true);
  const [expandedPretexts, setExpandedPretexts] = useState<Record<string, boolean>>({});

  const pretext = PRETEXT_TEMPLATES.find(p => p.id === selectedPretextId) || PRETEXT_TEMPLATES[0];

  // Lookalike domain calculation
  const targetDomain = npc.email.split('@')[1] || 'target.corp';
  const lookalikeDomains = [
    `admin@${targetDomain}`,
    `security-alert@${targetDomain}`,
    `payroll@${targetDomain.replace('.', '-internal.')}`,
    `helpdesk@${targetDomain.replace('.corp', '-support.net')}`,
  ];

  // SPF / DKIM / DMARC verification
  const isInternalExact = spoofedSender.endsWith(`@${targetDomain}`);
  const spfStatus = isInternalExact ? 'pass' : 'softfail';
  const dkimStatus = isInternalExact ? 'pass' : 'neutral';
  const dmarcStatus = isInternalExact ? 'pass' : 'quarantine';

  // Suspicion forecast
  const isPretextDeptMatch = npc.department.toLowerCase() === pretext.recommendedDepartment.toLowerCase();
  const isInstallerDropper = weaponization === 'installer_dropper';
  let suspicionForecast: 'Low' | 'Medium' | 'High' = 'Low';
  let suspicionReason = 'Pretext matches department workflow with authentic internal domain.';

  if (isInstallerDropper && npc.technicalLiteracy >= 6) {
    suspicionForecast = 'High';
    suspicionReason = 'Technical employee will immediately flag executable attachments.';
  } else if (!isInternalExact) {
    suspicionForecast = 'Medium';
    suspicionReason = 'External domain will display Outlook external sender caution banner.';
  } else if (!isPretextDeptMatch) {
    suspicionForecast = 'Medium';
    suspicionReason = 'Pretext category is unusual for target employee department.';
  }

  const toggleTag = (tag: string) => {
    audioSynth.playKeystroke();
    setPersonalizationTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const handleDispatch = async () => {
    setIsDispatching(true);
    setLastResult(null);
    audioSynth.playCommandSubmit();

    const userArsenal = currentProfile?.arsenal || [];
    const timeline = SocialTimelineEngine.createTimeline(
      npc,
      {
        targetNpcId: npc.id,
        pretextId: pretext.id,
        spoofedSender,
        weaponization,
        personalizationTags,
      },
      userArsenal,
      JobsQueue.getSimTime()
    );

    setTimelineState(timeline);

    const totalDur = timeline.stageDurations.deliverySeconds +
      timeline.stageDurations.openSeconds +
      timeline.stageDurations.clickOrReportSeconds +
      (timeline.isReported ? 0 : timeline.stageDurations.captureSeconds);

    JobsQueue.addJob({
      kind: 'phish',
      commandLine: `spearphish --target=${npc.email} --pretext=${pretext.id}`,
      title: `Spearphish: ${npc.name}`,
      target: npc.email,
      simDuration: totalDur,
      cpuSlots: 1,
      bottleneckStat: 'Uplink',
      teachingNote: 'Phishing timing models email transmission delays, victim work schedule habits, and SOC triage windows.',
      terminalOutput: timeline.isReported ? `[-] Spearphish reported by ${npc.name}` : `[+] Credentials captured from ${npc.name}`,
    });
  };

  // Real-time timeline progress ticker
  React.useEffect(() => {
    if (!timelineState || timelineState.isComplete) return;

    const interval = setInterval(() => {
      setTimelineState(prev => {
        if (!prev || prev.isComplete) return prev;
        const next = SocialTimelineEngine.tick(prev, 4, JobsQueue.getSimTime());

        if (next.isComplete && !prev.isComplete) {
          setIsDispatching(false);
          if (next.isSuccess) {
            audioSynth.playObjectiveComplete();
            addXP(150);
            addCredits(200);
            updateDetection(next.heatDelta, 'web', `Spearphish compromise against ${npc.name}`);

            if (next.harvestedCredentials) {
              const credRole: 'admin' | 'user' =
                npc.role.toLowerCase().includes('admin') ||
                npc.role.toLowerCase().includes('cio') ||
                npc.role.toLowerCase().includes('officer')
                  ? 'admin'
                  : 'user';

              addCredential({
                id: `cred_phish_${npc.id}_${Date.now()}`,
                username: next.harvestedCredentials.username,
                password: next.harvestedCredentials.password,
                isCracked: true,
                domain: targetDomain,
                role: credRole,
              });

              discoverFact({
                id: `cred_${Date.now()}`,
                key: `creds_${npc.id}`,
                label: `Harvested SSO: ${next.harvestedCredentials.username}`,
                value: `user:${next.harvestedCredentials.username} | pass:${next.harvestedCredentials.password}`,
                category: 'credential',
                discoveredAt: Date.now(),
              });
            }
            addToast('Spearphishing Succeeded', `Credentials captured from ${npc.name}`, 'success');
          } else {
            audioSynth.playAlert('critical');
            updateDetection(next.heatDelta, 'email', `Target ${npc.name} reported phishing pretext`);
            addToast('Campaign Detected', `${npc.name} reported phishing email to internal SOC!`, 'error');
          }
        }
        return next;
      });
    }, 400);

    return () => clearInterval(interval);
  }, [timelineState, npc, addXP, addCredits, updateDetection, addCredential, discoverFact, addToast, targetDomain]);

  return (
    <div className="w-full h-full flex flex-col bg-[#0F141C] font-mono text-xs select-none overflow-hidden">
      {/* Scrollable Container with Guided Stepper */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 pb-16">
        {/* Step 0: Target Employee Picker */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-[#8CA0BA] font-bold uppercase tracking-wider micro-label">
              TARGET EMPLOYEE OSINT DOSSIER
            </span>
            <span className="text-xs text-[#00E5FF] font-semibold">
              Select Victim
            </span>
          </div>

          <div
            className="grid gap-2.5"
            style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 14rem), 1fr))' }}
          >
            {npcsList.map(n => (
              <button
                key={n.id}
                onClick={() => {
                  audioSynth.playKeystroke();
                  setSelectedNpcId(n.id);
                  setSpoofedSender(`ceo-office@${n.email.split('@')[1]}`);
                  setLastResult(null);
                }}
                className={`p-3 rounded-md text-left border transition-all min-w-[14rem] flex flex-col justify-between ${
                  selectedNpcId === n.id
                    ? 'bg-[#151B27] border-[#00FF66] shadow-[0_0_10px_rgba(0,255,102,0.15)]'
                    : 'bg-[#151B27]/40 border-[#1E293B] hover:border-[#64748B]'
                }`}
              >
                <div className="font-bold text-white text-sm break-words leading-snug">{n.name}</div>
                <div className="text-xs text-[#CBD5E1] break-words mt-1">{n.role}</div>
                <div className="text-xs text-[#8CA0BA] break-all mt-1">{n.email}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Dossier Header Card (Step 3: Vertical stack of Name, Role, Email) */}
        <div className="bg-[#151B27] border border-[#2D3B50] rounded-md p-4 space-y-3">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-md bg-[#07090E] border border-[#00E5FF]/40 flex items-center justify-center font-bold text-[#00E5FF] text-lg shrink-0">
              {npc.name.substring(0, 2).toUpperCase()}
            </div>
            {/* Vertically stacked Name, Role, Email with copy affordance */}
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <div className="font-bold text-white text-base break-words leading-tight">{npc.name}</div>
              <div className="text-xs text-[#00FF66] font-semibold break-words">{npc.role} &bull; {npc.department}</div>
              <div className="text-xs text-[#8CA0BA] flex items-center gap-2 break-all" title={npc.email}>
                <span className="token">{npc.email}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigator.clipboard.writeText(npc.email);
                    addToast('Copied', 'Email copied to clipboard', 'info');
                  }}
                  className="p-1 text-[#94A3B8] hover:text-white rounded hover:bg-[#1E293B] shrink-0"
                  title="Copy email to clipboard"
                  aria-label="Copy email"
                >
                  <Copy size={13} />
                </button>
              </div>
            </div>
          </div>

          {/* Labeled Meter Bars */}
          <div className="space-y-2 pt-2 border-t border-[#1E293B]">
            <div>
              <div className="flex justify-between text-xs text-[#CBD5E1] mb-1">
                <span>Technical Skepticism:</span>
                <strong className="text-white">{npc.technicalLiteracy} / 10</strong>
              </div>
              <div className="w-full h-2 bg-[#07090E] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#00E5FF] transition-all"
                  style={{ width: `${npc.technicalLiteracy * 10}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#CBD5E1] mb-1">
                <span>Workplace Stress Level:</span>
                <strong className="text-[#F59E0B]">{npc.stressLevel} / 10</strong>
              </div>
              <div className="w-full h-2 bg-[#07090E] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#F59E0B] transition-all"
                  style={{ width: `${npc.stressLevel * 10}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#CBD5E1] mb-1">
                <span>Authority Deference Bias:</span>
                <strong className="text-[#B026FF]">{npc.authorityBias} / 10</strong>
              </div>
              <div className="w-full h-2 bg-[#07090E] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#B026FF] transition-all"
                  style={{ width: `${npc.authorityBias * 10}%` }}
                />
              </div>
            </div>
          </div>

          {/* Active Stressor */}
          <div className="pt-2 border-t border-[#1E293B]">
            <span className="text-xs text-[#8CA0BA] uppercase micro-label block mb-1.5">Observed Operational Stressors:</span>
            <div className="flex flex-wrap gap-2">
              {npc.stressors.map((s, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 bg-[#07090E] border border-[#2D3B50] rounded text-xs text-[#E2E8F0] break-words"
                >
                  ⚠ {s}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Step 1: Pretext Selection (Never truncate titles, clamp-2 with expand) */}
        <div className="space-y-2">
          <span className="text-xs text-[#8CA0BA] font-bold uppercase tracking-wider micro-label block">
            STEP 1 // CHOOSE PRETEXT TEMPLATE
          </span>
          <div className="space-y-2.5">
            {PRETEXT_TEMPLATES.map(p => {
              const isSelected = selectedPretextId === p.id;
              const matchesDept = npc.department.toLowerCase() === p.recommendedDepartment.toLowerCase();
              const isExpanded = expandedPretexts[p.id];

              return (
                <div
                  key={p.id}
                  onClick={() => {
                    audioSynth.playKeystroke();
                    setSelectedPretextId(p.id);
                  }}
                  className={`p-3.5 rounded-md border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-[#151B27] border-[#00E5FF] shadow-[0_0_12px_rgba(0,229,255,0.12)]'
                      : 'bg-[#151B27]/40 border-[#1E293B] hover:border-[#64748B]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                    <span className="font-bold text-white text-sm break-words whitespace-normal leading-snug">
                      {p.name}
                    </span>
                    {matchesDept && (
                      <Badge variant="green" size="sm" className="shrink-0 self-start sm:self-auto">DEPT MATCH</Badge>
                    )}
                  </div>
                  <div className={`text-xs text-[#CBD5E1] leading-relaxed ${isExpanded ? '' : 'clamp-2'}`}>
                    Subject: &ldquo;{p.subject}&rdquo;
                  </div>
                  {p.subject.length > 50 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedPretexts(prev => ({ ...prev, [p.id]: !prev[p.id] }));
                      }}
                      className="mt-1 text-xs text-[#00E5FF] hover:underline"
                    >
                      {isExpanded ? 'Show less' : 'Show more'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 2: Spoofed Sender & Auth Chips */}
        <div className="space-y-2">
          <span className="text-xs text-[#8CA0BA] font-bold uppercase tracking-wider micro-label block">
            STEP 2 // SPOOFED SENDER & EMAIL AUTHENTICATION
          </span>

          <div className="relative flex items-center">
            <input
              type="text"
              value={spoofedSender}
              onChange={(e) => setSpoofedSender(e.target.value)}
              className="w-full px-3 py-2 pr-9 bg-[#07090E] border border-[#2D3B50] rounded text-white text-sm focus:outline-none focus:border-[#00FF66] token"
              placeholder="e.g. it-security@target.corp"
            />
            {spoofedSender && (
              <button
                onClick={() => setSpoofedSender('')}
                className="absolute right-2.5 text-[#94A3B8] hover:text-white p-1"
                title="Clear input"
                aria-label="Clear input"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Lookalike domain quick-picks */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-[#8CA0BA]">Lookalike Presets:</span>
            {lookalikeDomains.map((dom, i) => (
              <button
                key={i}
                onClick={() => {
                  audioSynth.playKeystroke();
                  setSpoofedSender(dom);
                }}
                className="px-2.5 py-1 bg-[#151B27] hover:bg-[#1E293B] border border-[#1E293B] rounded text-xs text-[#00E5FF] token transition-colors"
                title={dom}
              >
                {dom}
              </button>
            ))}
          </div>

          {/* Live SPF / DKIM / DMARC verification chips */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="text-[#8CA0BA]">Mail Gateway:</span>
            <span className={`px-2 py-0.5 rounded font-bold micro-label ${spfStatus === 'pass' ? 'bg-[#00FF66]/20 text-[#00FF66]' : 'bg-[#F59E0B]/20 text-[#F59E0B]'}`}>
              SPF: {spfStatus.toUpperCase()}
            </span>
            <span className={`px-2 py-0.5 rounded font-bold micro-label ${dkimStatus === 'pass' ? 'bg-[#00FF66]/20 text-[#00FF66]' : 'bg-[#F59E0B]/20 text-[#F59E0B]'}`}>
              DKIM: {dkimStatus.toUpperCase()}
            </span>
            <span className={`px-2 py-0.5 rounded font-bold micro-label ${dmarcStatus === 'pass' ? 'bg-[#00FF66]/20 text-[#00FF66]' : 'bg-[#FF2A55]/20 text-[#FF2A55]'}`}>
              DMARC: {dmarcStatus.toUpperCase()}
            </span>
          </div>
        </div>

        {/* Step 3: Payload Weaponization (Auto-fit min-width: 14rem, 2-line labels) */}
        <div className="space-y-2">
          <span className="text-xs text-[#8CA0BA] font-bold uppercase tracking-wider micro-label block">
            STEP 3 // WEAPONIZATION PAYLOAD
          </span>

          <div
            className="grid gap-2.5"
            style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 14rem), 1fr))' }}
          >
            {/* Credential Harvester */}
            <div
              onClick={() => {
                audioSynth.playKeystroke();
                setWeaponization('credential_harvester');
              }}
              className={`p-3.5 rounded-md border cursor-pointer transition-all min-w-[14rem] flex flex-col justify-between ${
                weaponization === 'credential_harvester'
                  ? 'bg-[#151B27] border-[#00FF66] shadow-[0_0_10px_rgba(0,255,102,0.15)]'
                  : 'bg-[#151B27]/40 border-[#1E293B] hover:border-[#64748B]'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-white whitespace-normal min-h-[1.75rem] flex items-center">
                  SSO Phish Portal
                </span>
                <Badge variant="green" size="sm">LOW NOISE</Badge>
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed clamp-2">
                Cloned login portal harvesting Active Directory passwords.
              </p>
            </div>

            {/* Macro Document */}
            <div
              onClick={() => {
                audioSynth.playKeystroke();
                setWeaponization('macro_document');
              }}
              className={`p-3.5 rounded-md border cursor-pointer transition-all min-w-[14rem] flex flex-col justify-between ${
                weaponization === 'macro_document'
                  ? 'bg-[#151B27] border-[#F59E0B] shadow-[0_0_10px_rgba(245,158,11,0.15)]'
                  : 'bg-[#151B27]/40 border-[#1E293B] hover:border-[#64748B]'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-white whitespace-normal min-h-[1.75rem] flex items-center">
                  VBA Macro Document
                </span>
                <Badge variant="amber" size="sm">MED NOISE</Badge>
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed clamp-2">
                Encrypted Word document executing in-memory shellcode.
              </p>
            </div>

            {/* Installer Dropper */}
            <div
              onClick={() => {
                audioSynth.playKeystroke();
                setWeaponization('installer_dropper');
              }}
              className={`p-3.5 rounded-md border cursor-pointer transition-all min-w-[14rem] flex flex-col justify-between ${
                weaponization === 'installer_dropper'
                  ? 'bg-[#151B27] border-[#FF2A55] shadow-[0_0_10px_rgba(255,42,85,0.15)]'
                  : 'bg-[#151B27]/40 border-[#1E293B] hover:border-[#64748B]'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-white whitespace-normal min-h-[1.75rem] flex items-center">
                  Client Exe Dropper
                </span>
                <Badge variant="crimson" size="sm">HIGH RISK</Badge>
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed clamp-2">
                Executable binary masquerading as corporate client software.
              </p>
            </div>
          </div>
        </div>

        {/* Step 4: Personalization Hooks & Meter */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#8CA0BA] font-bold uppercase tracking-wider micro-label">
              STEP 4 // OSINT PERSONALIZATION HOOKS
            </span>
            <span className="text-xs text-[#00FF66] font-bold">
              Personalization: {personalizationTags.length * 40}%
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'use_real_department', label: 'Reference Actual Department' },
              { id: 'reference_stressor', label: 'Leverage Stressor / Deadlines' },
              { id: 'mimic_boss', label: 'Sign as Direct Executive Supervisor' },
            ].map(tag => {
              const active = personalizationTags.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  onClick={() => toggleTag(tag.id)}
                  className={`px-3 py-1.5 rounded text-xs border transition-colors ${
                    active
                      ? 'bg-[#00FF66]/20 border-[#00FF66] text-white font-semibold'
                      : 'bg-[#07090E] border-[#2D3B50] text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {active ? '✓ ' : '+ '} {tag.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 5: Review & Suspicion Forecast */}
        <div className="bg-[#151B27] border border-[#2D3B50] rounded-md p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#8CA0BA] font-bold uppercase micro-label">
              SUSPICION FORECAST:
            </span>
            <Badge
              variant={suspicionForecast === 'Low' ? 'green' : suspicionForecast === 'Medium' ? 'amber' : 'crimson'}
              size="sm"
            >
              {suspicionForecast} SUSPICION
            </Badge>
          </div>
          <p className="text-xs text-[#E2E8F0] leading-relaxed">
            {suspicionReason}
          </p>
        </div>

        {/* Staged Phishing Timeline (D3) */}
        {timelineState && (
          <div className="bg-[#151B27] border border-[#2D3B50] rounded-md p-4 font-mono space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#2D3B50]">
              <div className="flex items-center gap-2">
                <Mail size={15} className="text-[#00E5FF]" />
                <span className="font-bold text-white uppercase text-xs">
                  SPEARPHISHING TIMELINE: {timelineState.targetNpcName}
                </span>
              </div>
              <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                timelineState.isComplete
                  ? timelineState.isSuccess
                    ? 'bg-[#00FF66]/20 text-[#00FF66] border border-[#00FF66]/40'
                    : 'bg-[#FF2A55]/20 text-[#FF2A55] border border-[#FF2A55]/40'
                  : 'bg-[#00E5FF]/20 text-[#00E5FF] border border-[#00E5FF]/40 animate-pulse'
              }`}>
                {timelineState.isComplete
                  ? timelineState.isSuccess
                    ? 'HARVEST COMPLETE'
                    : 'FLAGGED / BLOCKED'
                  : `ACTIVE (${timelineState.currentStage.toUpperCase()})`}
              </span>
            </div>

            {/* Stages Breadcrumbs */}
            <div className="grid grid-cols-5 gap-1.5 pt-1">
              {[
                { stage: 'sent', label: '1. DISPATCH' },
                { stage: 'delivered', label: '2. DELIVERED' },
                { stage: 'opened', label: '3. OPENED' },
                { stage: 'clicked', label: '4. CLICKED' },
                { stage: timelineState.isReported && timelineState.isComplete ? 'reported' : 'captured', label: timelineState.isReported && timelineState.isComplete ? '5. REPORTED' : '5. HARVEST' },
              ].map(st => {
                const stageOrder = ['sent', 'delivered', 'opened', 'clicked', 'captured', 'reported'];
                const curIdx = stageOrder.indexOf(timelineState.currentStage);
                const stIdx = stageOrder.indexOf(st.stage as any);
                const isPassed = curIdx > stIdx || (timelineState.isComplete && (st.stage === 'captured' || st.stage === 'reported'));
                const isCurrent = timelineState.currentStage === st.stage;
                const isReportStage = st.stage === 'reported';

                return (
                  <div
                    key={st.stage}
                    className={`p-1.5 rounded text-center border text-[10px] font-bold transition-all ${
                      isReportStage && (isCurrent || isPassed)
                        ? 'bg-[#FF2A55]/20 border-[#FF2A55] text-[#FF2A55]'
                        : isCurrent
                        ? 'bg-[#00E5FF]/20 border-[#00E5FF] text-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.2)]'
                        : isPassed
                        ? 'bg-[#00FF66]/10 border-[#00FF66]/40 text-[#00FF66]'
                        : 'bg-[#07090E] border-[#1E293B] text-[#64748B]'
                    }`}
                  >
                    {st.label}
                  </div>
                );
              })}
            </div>

            {/* Stage Progress Bar */}
            {!timelineState.isComplete && (
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-[#8CA0BA]">
                  <span>Stage: <strong>{timelineState.currentStage.toUpperCase()}</strong></span>
                  <span>{timelineState.stageProgress}% complete</span>
                </div>
                <div className="w-full bg-[#07090E] h-1.5 rounded-full overflow-hidden border border-[#2D3B50]">
                  <div
                    className="h-full bg-[#00E5FF] transition-all duration-300"
                    style={{ width: `${timelineState.stageProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Narrative / Credentials Output */}
            {timelineState.isComplete && (
              <div className={`p-3 rounded border text-xs space-y-2 ${
                timelineState.isSuccess
                  ? 'bg-[#00FF66]/10 border-[#00FF66]/40 text-white'
                  : 'bg-[#FF2A55]/10 border-[#FF2A55]/40 text-white'
              }`}>
                <p className="leading-relaxed text-[11px]">{timelineState.outcomeNarrative}</p>

                {timelineState.harvestedCredentials && (
                  <div className="bg-[#07090E] border border-[#00FF66]/50 rounded p-2 text-xs">
                    <span className="text-[#00FF66] font-bold block mb-1 text-[10px]">HARVESTED SSO CREDENTIAL:</span>
                    <div className="text-[#00E5FF] font-mono">
                      Username: <strong>{timelineState.harvestedCredentials.username}</strong>
                    </div>
                    <div className="text-[#00E5FF] font-mono">
                      Password: <strong>{timelineState.harvestedCredentials.password}</strong>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Event Log */}
            <div className="bg-[#07090E] border border-[#1E293B] rounded p-2 text-[10px] space-y-1 max-h-32 overflow-y-auto">
              <span className="text-[#8CA0BA] font-bold block mb-1">MTA & VICTIM TELEMETRY LOG:</span>
              {timelineState.eventsLog.map((ev, i) => (
                <div key={i} className="text-[#CBD5E1] flex items-start gap-1.5">
                  <span className="text-[#64748B]">[{ev.simTimestamp}s]</span>
                  <span className={ev.stage === 'reported' ? 'text-[#FF2A55]' : ev.stage === 'captured' ? 'text-[#00FF66]' : 'text-[#94A3B8]'}>
                    {ev.message}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sticky Bottom Bar */}
      <div className="h-14 bg-[#151B27] border-t border-[#1E293B] px-4 flex items-center justify-between shrink-0">
        <button
          onClick={() => {
            audioSynth.playKeystroke();
            setLastResult(null);
            setSpoofedSender(`admin@${targetDomain}`);
            setPersonalizationTags(['use_real_department']);
          }}
          className="text-xs text-[#94A3B8] hover:text-white flex items-center gap-1.5"
        >
          <RefreshCw size={12} />
          Reset Campaign
        </button>

        <div className="flex items-center gap-3">
          {currentProfile?.arsenal?.includes('zero_day_macro') && (
            <Badge variant="gray" size="sm" className="hidden sm:inline-flex items-center">
              <Sparkles size={11} className="mr-1 inline text-[#10B981]" /> ZERO-DAY MACRO (+0.15 SCORE)
            </Badge>
          )}

          <Button
            variant="primary"
            size="md"
            glow
            disabled={isDispatching}
            icon={<Send size={14} />}
            onClick={handleDispatch}
          >
            {isDispatching ? 'DISPATCHING EMAIL...' : 'TRANSMIT SPEARPHISH'}
          </Button>
        </div>
      </div>
    </div>
  );
};
