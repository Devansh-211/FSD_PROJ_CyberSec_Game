// src/components/screens/HubScreen.tsx
// Unified Missions Console — All, Fundamentals Dojo, Campaign, Municipal Pack, Freelance, Blue Defense

import React, { useEffect, useState, useMemo } from 'react';
import {
  Crosshair,
  Shield,
  Play,
  RotateCw,
  Search,
  Lock,
  AlertTriangle,
  Clock,
  Layers,
  Zap,
  Globe,
  KeyRound,
  FileText,
  CheckCircle,
  Wifi,
  HardDrive,
  Cpu,
  ShieldAlert,
  Award,
  Building2,
  Database,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { useGameStore, type ContractBrief } from '../../store/gameStore';
import { useRigStore } from '../../store/rigStore';
import { useCampaignStore } from '../../store/campaignStore';
import { useDefenseStore, PRESET_SCENARIOS } from '../../store/defenseStore';
import { audioSynth } from '../../engine/audio';
import { evaluateContractGating } from '../../engine/campaign/contractGating';
import { getActiveCapabilities } from '../../engine/modifiers/capabilities';
import { FREELANCE_GIGS, calculateGigReward } from '../../data/gigs';
import { ALL_CHAPTERS, MUNICIPAL_MISSIONS } from '../../data/campaign';
import { CustomSeedModal } from '../modals/CustomSeedModal';
import { PastReportsModal } from '../modals/PastReportsModal';

export type MissionFilterCategory =
  | 'all'
  | 'dojo'
  | 'campaign'
  | 'municipal'
  | 'gigs'
  | 'defense'
  | 'it_admin';

export interface UnifiedContractItem {
  id: string;
  category: 'dojo' | 'bounty' | 'campaign' | 'municipal' | 'gig' | 'defense' | 'it_admin';
  title: string;
  clientName: string;
  targetCompany: string;
  industry: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  description: string;
  crownJewel: string;
  rewardCredits: number;
  rewardRep: number;
  rewardXP: number;
  seed: string;
  parTimeSeconds: number;
  chapterNumber?: number;
  targetHost?: string;
  targetIP?: string;
  taskType?: string;
  teachingGoal?: string;
  sector?: string;
}

const DOJO_DRILLS: UnifiedContractItem[] = [
  {
    id: 'dojo_fundamentals_range',
    category: 'dojo',
    title: 'FUNDAMENTALS DOJO // INTERACTIVE PRACTICE RANGE',
    clientName: 'GRIDSHIELD Training Cadre',
    targetCompany: 'Isolated Practice Range (Zero Heat)',
    industry: 'Fundamentals / CLI Basics',
    difficulty: 1,
    description:
      'Build CLI muscle memory across 10 guided micro-quests: grep credential discovery, nmap port sweeps, hashcat cracking, SSH host-key validation, sudo privilege inspection, and evidence pinning with zero detection penalty.',
    crownJewel: 'Master core Red & Blue CLI syntax and prediction intuition in a zero-risk sandbox',
    rewardCredits: 0,
    rewardRep: 0,
    rewardXP: 850,
    seed: 'DOJO-PRACTICE-RANGE',
    parTimeSeconds: 300,
    targetHost: 'dojo.local',
    targetIP: '10.0.99.5',
    teachingGoal: 'Teaches grep, nmap, hashcat, ssh, sudo -l, and shell history triage from scratch.',
  },
];

const IT_ADMIN_DRILLS: UnifiedContractItem[] = [
  {
    id: 'it_admin_foundations',
    category: 'it_admin',
    title: 'ENTERPRISE ACCESS LAB // IT IAM & DATABASE GOVERNANCE',
    clientName: 'Apex Financial Services Inc.',
    targetCompany: 'Corporate Identity Directory & Data Warehouse',
    industry: 'Identity & Access Management (IAM) / Database Administration',
    difficulty: 1,
    description:
      'Act as Corporate IT Administrator. Enforce the Principle of Least Privilege across 6 access tiers, manage Active Directory security groups, mandate MFA, restrict interactive shells, and manage granular table-level SQL permissions (SELECT, INSERT, UPDATE, DELETE, DROP) to fulfill critical helpdesk compliance tickets.',
    crownJewel: 'Resolve 5 real-world compliance tickets, harden database tables, and achieve 100% IT security posture',
    rewardCredits: 1500,
    rewardRep: 25,
    rewardXP: 1000,
    seed: 'IT-ADMIN-ACCESS-01',
    parTimeSeconds: 600,
    targetHost: 'corp-ad01.internal',
    targetIP: '10.0.50.10',
    teachingGoal: 'Teaches RBAC, 6 access tiers, MFA enforcement, shell revocation, and granular SQL grant/revoke policies.',
  },
];

export const HubScreen: React.FC = () => {
  const { currentProfile } = useProfileStore();
  const { setScreen, addToast } = useUIStore();
  const { contractsList, generateContracts, startOperation, abortOperation, activeOperation } = useGameStore();
  const {
    activeProfileId,
    setActiveChapter,
    triggerStoryBeat,
    initializeForProfile,
  } = useCampaignStore();
  const playerRigTier = useRigStore((s) => s.currentTier);

  useEffect(() => {
    if (currentProfile?.id && activeProfileId !== currentProfile.id) {
      initializeForProfile(currentProfile.id);
    }
  }, [currentProfile?.id, activeProfileId, initializeForProfile]);

  const [activeTab, setActiveTab] = useState<MissionFilterCategory>('all');
  const [selectedContractId, setSelectedContractId] = useState<string>('');
  const [industryFilter, setIndustryFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSeedModalOpen, setIsSeedModalOpen] = useState<boolean>(false);
  const [isReportsModalOpen, setIsReportsModalOpen] = useState<boolean>(false);
  const [showAbortPrompt, setShowAbortPrompt] = useState<boolean>(false);

  // Initialize procedural contracts
  useEffect(() => {
    if (contractsList.length === 0) {
      generateContracts(currentProfile?.rep || 10);
    }
  }, [contractsList.length, generateContracts, currentProfile?.rep]);

  // Read active hardware capabilities for pre-flight checklist
  const activeCaps = useMemo(() => {
    try {
      return getActiveCapabilities();
    } catch {
      return null;
    }
  }, [playerRigTier]);

  // Build unified mission registry across Dojo, Campaign, Municipal Pack, Freelance/Bounties, and Blue Defense
  const allMissions = useMemo<UnifiedContractItem[]>(() => {
    const items: UnifiedContractItem[] = [...DOJO_DRILLS, ...IT_ADMIN_DRILLS];

    // 1. Campaign Chapters
    for (const ch of ALL_CHAPTERS) {
      items.push({
        id: ch.id,
        category: 'campaign',
        title: `ACT ${ch.act} // CH ${ch.number}: ${ch.title.toUpperCase()}`,
        clientName: 'Wren & The Collective',
        targetCompany: ch.targetCompany,
        industry: ch.industry,
        difficulty: ch.tier,
        description: ch.briefing,
        crownJewel: ch.crownJewel,
        rewardCredits: ch.rewards.credits,
        rewardRep: ch.rewards.rep,
        rewardXP: ch.rewards.xp,
        seed: ch.seed,
        parTimeSeconds: ch.parTimeSeconds,
        chapterNumber: ch.number,
        teachingGoal: ch.teachingGoal,
      });
    }

    // 2. Municipal Scenario Pack (12 Harborview Infrastructure Audits)
    for (const mun of MUNICIPAL_MISSIONS) {
      items.push({
        id: mun.id,
        category: 'municipal',
        title: `MUNICIPAL // ${mun.title.toUpperCase()}`,
        clientName: 'Harborview Resilience Initiative',
        targetCompany: mun.targetCompany,
        industry: mun.industry,
        difficulty: mun.tier,
        description: mun.briefing,
        crownJewel: mun.crownJewel,
        rewardCredits: mun.rewards.credits,
        rewardRep: mun.rewards.rep,
        rewardXP: mun.rewards.xp,
        seed: mun.seed,
        parTimeSeconds: mun.parTimeSeconds,
        targetIP: mun.inScopeCidr,
        teachingGoal: mun.teachingGoal,
        sector: mun.sector,
      });
    }

    // 3. Procedural Bounties (grouped under Freelance / All)
    for (const c of contractsList) {
      items.push({
        id: c.id,
        category: 'bounty',
        title: c.title,
        clientName: c.clientName,
        targetCompany: c.targetCompany,
        industry: c.industry,
        difficulty: c.difficulty,
        description: c.description,
        crownJewel: c.crownJewel,
        rewardCredits: c.rewardCredits,
        rewardRep: c.rewardRep,
        rewardXP: c.rewardXP,
        seed: c.seed,
        parTimeSeconds: c.parTimeSeconds,
      });
    }

    // 4. Freelance Micro-Gigs
    for (const gig of FREELANCE_GIGS) {
      const reward = calculateGigReward(gig, 0);
      items.push({
        id: gig.id,
        category: 'gig',
        title: `FREELANCE // ${gig.title.toUpperCase()}`,
        clientName: gig.client,
        targetCompany: gig.client,
        industry: `${gig.taskType.toUpperCase()} Field Operation`,
        difficulty: gig.difficulty,
        description: gig.description,
        crownJewel: `Execute targeted ${gig.taskType} probe on ${gig.targetHost} (${gig.targetIP})`,
        rewardCredits: reward.credits,
        rewardRep: 5,
        rewardXP: reward.xp,
        seed: `GIG-${gig.id.toUpperCase()}`,
        parTimeSeconds: gig.timeLimitSimMinutes * 60,
        targetHost: gig.targetHost,
        targetIP: gig.targetIP,
        taskType: gig.taskType,
      });
    }

    // 5. Blue Defense Scenarios
    for (const def of Object.values(PRESET_SCENARIOS)) {
      items.push({
        id: def.id,
        category: 'defense',
        title: def.title,
        clientName: def.client,
        targetCompany: def.client,
        industry: 'Blue Lab Incident Response',
        difficulty: def.difficulty as 1 | 2 | 3 | 4 | 5,
        description: def.description,
        crownJewel: `Investigate logs/processes and neutralize ${def.incidents.length} active intrusion vectors.`,
        rewardCredits: 1200,
        rewardRep: 35,
        rewardXP: 800,
        seed: `DEF-${def.id.toUpperCase()}`,
        parTimeSeconds: def.timeLimitSeconds,
      });
    }

    return items;
  }, [contractsList]);

  // Filtered mission catalog
  const filteredMissions = useMemo(() => {
    return allMissions.filter((item) => {
      if (activeTab === 'dojo' && item.category !== 'dojo') return false;
      if (activeTab === 'it_admin' && item.category !== 'it_admin') return false;
      if (activeTab === 'campaign' && item.category !== 'campaign') return false;
      if (activeTab === 'municipal' && item.category !== 'municipal') return false;
      if (activeTab === 'gigs' && item.category !== 'gig' && item.category !== 'bounty') return false;
      if (activeTab === 'defense' && item.category !== 'defense') return false;

      if (industryFilter !== 'all' && !item.industry.toLowerCase().includes(industryFilter.toLowerCase())) {
        return false;
      }

      if (difficultyFilter !== 'all' && item.difficulty.toString() !== difficultyFilter) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.targetCompany.toLowerCase().includes(q) ||
          item.industry.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.crownJewel.toLowerCase().includes(q)
        );
      }

      return true;
    });
  }, [allMissions, activeTab, industryFilter, difficultyFilter, searchQuery]);

  // Auto-select current selection or fallback to first filtered mission
  const selectedMission = useMemo(() => {
    if (selectedContractId) {
      const match = filteredMissions.find((m) => m.id === selectedContractId);
      if (match) return match;
    }
    return filteredMissions[0] || null;
  }, [filteredMissions, selectedContractId]);

  const selectedGating = useMemo(() => {
    if (!selectedMission) return null;
    if (selectedMission.category === 'dojo' || selectedMission.category === 'defense') {
      return { allowed: true, isStretch: false, requiredRigTier: 1, deadlineMultiplier: 1.0 };
    }
    return evaluateContractGating(selectedMission.difficulty, playerRigTier);
  }, [selectedMission, playerRigTier]);

  const handleDeploy = async (mission: UnifiedContractItem, deadlineMultiplier: number = 1.0) => {
    let profile = currentProfile;
    if (!profile) {
      const list = useProfileStore.getState().profilesList;
      if (list.length > 0) {
        profile = list[0];
        await useProfileStore.getState().selectProfile(profile.id);
      } else {
        profile = await useProfileStore.getState().createProfile('Operator');
        await useProfileStore.getState().selectProfile(profile.id);
      }
    }
    if (!profile) return;

    audioSynth.playCommandSubmit();

    if (mission.category === 'dojo') {
      setScreen('dojo');
      return;
    }

    if (mission.category === 'it_admin') {
      addToast('IT Admin Mode Loaded', 'Access Management & Database Console Online', 'info');
      setScreen('it_admin');
      return;
    }

    if (mission.category === 'defense') {
      const { loadScenario } = useDefenseStore.getState();
      loadScenario(mission.id);
      addToast('Blue Lab Staged', `SIEM Telemetry Online: ${mission.title}`, 'info');
      setScreen('defense');
      return;
    }

    if (activeOperation) {
      setShowAbortPrompt(true);
      return;
    }

    if (mission.category === 'campaign' && mission.chapterNumber) {
      setActiveChapter(mission.chapterNumber);
      triggerStoryBeat('on_start', mission.chapterNumber);
    }

    const brief: ContractBrief = {
      id: mission.id,
      title: mission.title,
      clientName: mission.clientName,
      targetCompany: mission.targetCompany,
      industry: mission.industry,
      difficulty: mission.difficulty,
      description: mission.description,
      crownJewel: mission.crownJewel,
      rewardCredits: mission.rewardCredits,
      rewardRep: mission.rewardRep,
      rewardXP: mission.rewardXP,
      seed: mission.seed,
      parTimeSeconds:
        deadlineMultiplier !== 1.0
          ? Math.round(mission.parTimeSeconds * deadlineMultiplier)
          : mission.parTimeSeconds,
    };

    await startOperation(profile.id, brief);
    addToast('Red Lab Initialized', `Connection established with ${mission.targetCompany}`, 'info');
    setScreen('workspace');
  };

  const handleAbortAndDeployNew = async () => {
    if (!selectedMission) return;
    await abortOperation();
    setShowAbortPrompt(false);
    const deadlineMultiplier = selectedGating?.deadlineMultiplier || 1.0;
    await handleDeploy(selectedMission, deadlineMultiplier);
  };

  const formatDurationMinutes = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs > 0 ? secs + 's' : '00s'}`;
  };

  const renderDifficultyStars = (diff: number) => {
    return (
      <div className="flex items-center gap-0.5">
        {Array.from({ length: 5 }, (_, i) => (
          <span
            key={i}
            className={`text-xs ${i < diff ? 'text-[#F43F5E]' : 'text-[#27272A]'}`}
          >
            ▲
          </span>
        ))}
      </div>
    );
  };

  const getCategoryBadge = (cat: UnifiedContractItem['category']) => {
    switch (cat) {
      case 'it_admin':
        return <Badge variant="blue" size="sm" className="bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/40">IT ADMIN</Badge>;
      case 'defense':
        return <Badge variant="blue" size="sm">BLUE LAB</Badge>;
      case 'dojo':
        return <Badge variant="green" size="sm">DOJO</Badge>;
      case 'municipal':
        return <Badge variant="cyan" size="sm">MUNICIPAL</Badge>;
      case 'campaign':
        return <Badge variant="red" size="sm">CAMPAIGN</Badge>;
      case 'gig':
        return <Badge variant="amber" size="sm">FREELANCE</Badge>;
      default:
        return <Badge variant="red" size="sm">RED LAB</Badge>;
    }
  };

  const filterTabs: {
    id: MissionFilterCategory;
    label: string;
    count: number;
    icon: React.ReactNode;
  }[] = [
    { id: 'all', label: 'ALL', count: allMissions.length, icon: <Crosshair size={13} /> },
    { id: 'it_admin', label: 'IT ADMIN', count: IT_ADMIN_DRILLS.length, icon: <Database size={13} /> },
    { id: 'dojo', label: 'FUNDAMENTALS DOJO', count: DOJO_DRILLS.length, icon: <Award size={13} /> },
    { id: 'campaign', label: 'CAMPAIGN', count: ALL_CHAPTERS.length, icon: <Shield size={13} /> },
    { id: 'municipal', label: 'MUNICIPAL PACK', count: MUNICIPAL_MISSIONS.length, icon: <Building2 size={13} /> },
    {
      id: 'gigs',
      label: 'FREELANCE',
      count: FREELANCE_GIGS.length + contractsList.length,
      icon: <Zap size={13} />,
    },
    {
      id: 'defense',
      label: 'BLUE DEFENSE',
      count: Object.keys(PRESET_SCENARIOS).length,
      icon: <ShieldAlert size={13} />,
    },
  ];

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] p-3 sm:p-5 select-none overflow-y-auto">
      <div className="max-w-7xl mx-auto w-full space-y-4 pb-10">
        {/* Top Operator Snapshot & Quick Actions */}
        <div className="bg-[#121215] border border-[#27272A] rounded-md p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          {currentProfile && (
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-sm bg-[#18181B] border border-[#10B981]/50 flex items-center justify-center font-mono font-bold text-[#10B981] text-base">
                {currentProfile.handle.substring(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-bold text-[#FAFAFA] tracking-wide">
                    {currentProfile.handle}
                  </span>
                  <Badge variant="green" size="sm">ONLINE</Badge>
                  <Badge variant="gray" size="sm">{currentProfile.rank}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#A1A1AA] mt-1">
                  <span>EXP: <strong className="text-[#FAFAFA]">{currentProfile.xp} XP</strong></span>
                  <span>•</span>
                  <span>CREDITS: <strong className="text-[#10B981]">¤ {currentProfile.credits}</strong></span>
                  <span>•</span>
                  <span>REP: <strong className="text-[#F59E0B]">✦ {currentProfile.rep}</strong></span>
                  <span>•</span>
                  <span>RIG: <strong className="text-[#38BDF8]">TIER {playerRigTier}</strong></span>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            {activeOperation && (
              <Button
                variant="red"
                size="sm"
                icon={<Play size={13} />}
                onClick={() => {
                  audioSynth.playCommandSubmit();
                  setScreen('workspace');
                }}
              >
                RESUME RED LAB ({activeOperation.targetCompany})
              </Button>
            )}

            <Button
              variant="secondary"
              size="sm"
              icon={<Cpu size={13} className="text-[#10B981]" />}
              onClick={() => {
                audioSynth.playCommandSubmit();
                setScreen('bazaar');
              }}
            >
              RIG & SKILLS
            </Button>

            <Button
              variant="secondary"
              size="sm"
              icon={<RotateCw size={13} />}
              onClick={() => {
                audioSynth.playKeystroke();
                generateContracts(currentProfile?.rep || 10, true);
                addToast('Contracts Refreshed', 'Generated fresh procedural contracts', 'info');
              }}
              title="Refresh procedural contract pool"
            >
              REFRESH POOL
            </Button>

            <Button
              variant="secondary"
              size="sm"
              icon={<KeyRound size={13} />}
              onClick={() => {
                audioSynth.playKeystroke();
                setIsSeedModalOpen(true);
              }}
            >
              CUSTOM SEED
            </Button>

            <Button
              variant="secondary"
              size="sm"
              icon={<FileText size={13} className="text-[#38BDF8]" />}
              onClick={() => {
                audioSynth.playKeystroke();
                setIsReportsModalOpen(true);
              }}
            >
              AUDIT VAULT
            </Button>
          </div>
        </div>

        {/* Sub-Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#27272A] pb-2.5 font-mono text-xs">
          {filterTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  audioSynth.playKeystroke();
                  setActiveTab(tab.id);
                }}
                className={`px-3 py-1.5 rounded-sm font-bold uppercase tracking-wider flex items-center gap-2 transition-colors border ${
                  isActive
                    ? tab.id === 'defense'
                      ? 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]'
                      : tab.id === 'it_admin'
                      ? 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]'
                      : 'bg-[#18181B] text-[#FAFAFA] border-[#10B981]'
                    : 'bg-[#121215] text-[#D4D4D8] border-[#27272A] hover:text-[#FAFAFA] hover:border-[#3F3F46]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span className="text-xs text-[#A1A1AA]">({tab.count})</span>
              </button>
            );
          })}
        </div>

        {/* Master-Detail Mission Catalog */}
        <div className="flex flex-col lg:flex-row gap-5 items-start">
          {/* Master Column (Left) */}
          <div className="w-full lg:w-[440px] shrink-0 space-y-3 font-mono">
            {/* Search & Filters */}
            <div className="bg-[#121215] border border-[#27272A] rounded-md p-3 space-y-2.5">
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-2.5 text-[#A1A1AA]" />
                <input
                  type="text"
                  placeholder="Search missions, target, industry..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#18181B] border border-[#27272A] rounded-sm pl-8 pr-3 py-1.5 text-xs text-[#FAFAFA] placeholder-[#A1A1AA] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              {/* Sector Filter Chips */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[#A1A1AA] uppercase mr-1">Sector:</span>
                {[
                  { id: 'all', label: 'ALL' },
                  { id: 'financial', label: 'FINTECH' },
                  { id: 'defense', label: 'DEFENSE' },
                  { id: 'health', label: 'HEALTH' },
                  { id: 'public', label: 'PUBLIC' },
                ].map((sec) => (
                  <button
                    key={sec.id}
                    onClick={() => {
                      audioSynth.playKeystroke();
                      setIndustryFilter(sec.id);
                    }}
                    className={`px-2 py-0.5 rounded-sm text-xs transition-colors border ${
                      industryFilter === sec.id
                        ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/50 font-bold'
                        : 'bg-[#18181B] text-[#D4D4D8] border-[#27272A] hover:text-[#FAFAFA]'
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>

              {/* Tier Filter Chips */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[#A1A1AA] uppercase mr-1">Tier:</span>
                {[
                  { id: 'all', label: 'ALL' },
                  { id: '1', label: 'T1' },
                  { id: '2', label: 'T2' },
                  { id: '3', label: 'T3' },
                  { id: '4', label: 'T4' },
                  { id: '5', label: 'T5' },
                ].map((tier) => (
                  <button
                    key={tier.id}
                    onClick={() => {
                      audioSynth.playKeystroke();
                      setDifficultyFilter(tier.id);
                    }}
                    className={`px-2 py-0.5 rounded-sm text-xs transition-colors border ${
                      difficultyFilter === tier.id
                        ? 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/50 font-bold'
                        : 'bg-[#18181B] text-[#D4D4D8] border-[#27272A] hover:text-[#FAFAFA]'
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mission Cards List */}
            <div className="space-y-2.5 max-h-[720px] overflow-y-auto pr-1">
              {filteredMissions.length === 0 ? (
                <div className="bg-[#121215] border border-[#27272A] rounded-md p-8 text-center text-xs text-[#A1A1AA]">
                  No missions match the active filters.
                </div>
              ) : (
                filteredMissions.map((mission) => {
                  const isSelected = selectedContractId === mission.id;
                  const isDojoOrDef = mission.category === 'dojo' || mission.category === 'defense';
                  const gating = isDojoOrDef
                    ? { allowed: true, isStretch: false, requiredRigTier: 1 }
                    : evaluateContractGating(mission.difficulty, playerRigTier);

                  return (
                    <div
                      key={mission.id}
                      onClick={() => {
                        audioSynth.playKeystroke();
                        setSelectedContractId(mission.id);
                      }}
                      className={`rounded-md p-3 cursor-pointer transition-colors border ${
                        isSelected
                          ? mission.category === 'defense'
                            ? 'bg-[#18181B] border-[#38BDF8]'
                            : 'bg-[#18181B] border-[#10B981]'
                          : !gating.allowed
                          ? 'bg-[#121215] border-[#27272A] opacity-80 hover:border-[#3F3F46]'
                          : 'bg-[#121215] border-[#27272A] hover:border-[#3F3F46]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-bold text-[#A1A1AA] uppercase truncate">
                          {mission.industry}
                        </span>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {getCategoryBadge(mission.category)}
                          {!gating.allowed ? (
                            <Badge variant="red" size="sm">
                              <Lock size={11} className="mr-0.5 inline" /> T{gating.requiredRigTier}
                            </Badge>
                          ) : gating.isStretch ? (
                            <Badge variant="amber" size="sm">STRETCH</Badge>
                          ) : (
                            <Badge variant="gray" size="sm">T{mission.difficulty}</Badge>
                          )}
                        </div>
                      </div>

                      <h4 className="text-xs font-bold text-[#FAFAFA] uppercase tracking-wide truncate mb-0.5">
                        {mission.title}
                      </h4>

                      <div className="text-xs text-[#D4D4D8] truncate mb-2">
                        Target: {mission.targetCompany}
                      </div>

                      <div className="flex items-center justify-between text-xs pt-2 border-t border-[#27272A]">
                        <span className="text-[#A1A1AA] tabular-nums">
                          {formatDurationMinutes(mission.parTimeSeconds)}
                        </span>

                        <div className="flex items-center gap-2 font-bold tabular-nums">
                          {mission.rewardCredits > 0 && (
                            <span className="text-[#38BDF8]">¤ {mission.rewardCredits}</span>
                          )}
                          {mission.rewardRep > 0 && (
                            <span className="text-[#F59E0B]">✦ {mission.rewardRep}</span>
                          )}
                          <span className="text-[#10B981]">+{mission.rewardXP} XP</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Detail Pane (Right) */}
          <div className="flex-1 w-full min-w-0 font-mono">
            {selectedMission ? (
              <div className="bg-[#121215] border border-[#27272A] rounded-md p-5 sm:p-6 space-y-5">
                {/* Detail Header */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-[#27272A] pb-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      {getCategoryBadge(selectedMission.category)}
                      <span className="text-xs font-bold text-[#A1A1AA] uppercase">
                        {selectedMission.industry}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#FAFAFA] tracking-wide">
                      {selectedMission.title}
                    </h3>
                    <div className="text-xs text-[#10B981] font-semibold mt-0.5">
                      Target Organization: {selectedMission.targetCompany} (Client: {selectedMission.clientName})
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                    <div className="bg-[#18181B] border border-[#27272A] rounded-sm px-3 py-1.5 text-right">
                      <span className="text-xs text-[#A1A1AA] uppercase block">Difficulty</span>
                      <div className="flex items-center gap-1">
                        {renderDifficultyStars(selectedMission.difficulty)}
                        <span className="text-[#FAFAFA] font-bold text-xs ml-1">T{selectedMission.difficulty}</span>
                      </div>
                    </div>

                    <div className="bg-[#18181B] border border-[#27272A] rounded-sm px-3 py-1.5 text-right">
                      <span className="text-xs text-[#A1A1AA] uppercase block">Par Time</span>
                      <span className="text-[#FAFAFA] font-bold text-xs flex items-center gap-1 tabular-nums">
                        <Clock size={12} className="text-[#10B981]" />
                        {formatDurationMinutes(selectedMission.parTimeSeconds)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Hardware Gating Status Banner */}
                {selectedGating && selectedMission.category !== 'dojo' && selectedMission.category !== 'defense' && (
                  <div>
                    {!selectedGating.allowed ? (
                      <div className="bg-[#F43F5E]/10 border border-[#F43F5E]/50 rounded-md p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#FAFAFA]">
                        <div className="flex items-start gap-2.5">
                          <Lock size={18} className="text-[#F43F5E] shrink-0 mt-0.5 sm:mt-0" />
                          <div>
                            <strong className="text-[#F43F5E] uppercase block mb-0.5">
                              CLEARANCE RESTRICTED // RIG HARDWARE INADEQUATE
                            </strong>
                            <span className="text-[#D4D4D8]">
                              Target defenses require at least <strong className="text-[#FAFAFA]">Tier {selectedGating.requiredRigTier}</strong> hardware. Your rig is operating at <strong className="text-[#38BDF8]">Tier {playerRigTier}</strong>.
                            </span>
                          </div>
                        </div>
                        <Button
                          variant="red"
                          size="sm"
                          icon={<Cpu size={13} />}
                          onClick={() => {
                            audioSynth.playKeystroke();
                            setScreen('bazaar');
                          }}
                          className="shrink-0"
                        >
                          UPGRADE IN RIG & SKILLS
                        </Button>
                      </div>
                    ) : selectedGating.isStretch ? (
                      <div className="bg-[#F59E0B]/10 border border-[#F59E0B]/50 rounded-md p-3.5 flex items-center gap-3 text-xs text-[#FAFAFA]">
                        <AlertTriangle size={18} className="text-[#F59E0B] shrink-0" />
                        <div>
                          <strong className="text-[#F59E0B] uppercase block mb-0.5">
                            STRETCH CONTRACT HAZARD // PENALTIES ENFORCED
                          </strong>
                          <span className="text-[#D4D4D8]">
                            Target Tier {selectedGating.requiredRigTier} exceeds your Tier {playerRigTier} Rig. Operation deadline compressed by <strong>-25%</strong>, and SOC heat rate elevated by <strong>+30%</strong>.
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#10B981]/10 border border-[#10B981]/40 rounded-md p-3 flex items-center gap-3 text-xs text-[#D4D4D8]">
                        <CheckCircle size={16} className="text-[#10B981] shrink-0" />
                        <div>
                          <strong className="text-[#10B981] uppercase">OPTIMAL HARDWARE MATCH: </strong>
                          <span>
                            Rig Tier {playerRigTier} satisfies target security requirements with full par time.
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Crown Jewel / Objective */}
                <div
                  className={`bg-[#18181B] border-l-4 border-y border-r border-[#27272A] rounded-sm p-4 space-y-1 ${
                    selectedMission.category === 'defense'
                      ? 'border-l-[#38BDF8]'
                      : selectedMission.category === 'dojo'
                      ? 'border-l-[#10B981]'
                      : selectedMission.category === 'it_admin'
                      ? 'border-l-[#38BDF8]'
                      : 'border-l-[#F43F5E]'
                  }`}
                >
                  <span
                    className={`text-xs font-bold uppercase tracking-wider block ${
                      selectedMission.category === 'defense'
                        ? 'text-[#38BDF8]'
                        : selectedMission.category === 'dojo'
                        ? 'text-[#10B981]'
                        : selectedMission.category === 'it_admin'
                        ? 'text-[#38BDF8]'
                        : 'text-[#F43F5E]'
                    }`}
                  >
                    PRIMARY OBJECTIVE:
                  </span>
                  <p className="text-sm font-bold text-[#FAFAFA] leading-relaxed">
                    {selectedMission.crownJewel}
                  </p>
                </div>

                {/* Operation Briefing */}
                <div className="space-y-1.5 text-xs">
                  <span className="text-[#A1A1AA] uppercase tracking-wider block font-bold">
                    SCOPED ENGAGEMENT BRIEFING:
                  </span>
                  <p className="text-[#D4D4D8] leading-relaxed bg-[#18181B] border border-[#27272A] rounded-sm p-3">
                    {selectedMission.description}
                  </p>
                  {selectedMission.teachingGoal && (
                    <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-2.5 text-xs text-[#10B981]">
                      <strong>Learning Focus:</strong> {selectedMission.teachingGoal}
                    </div>
                  )}
                </div>

                {/* Target Profile & Rewards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3 space-y-2">
                    <span className="text-xs text-[#A1A1AA] uppercase tracking-wider font-bold block">
                      TARGET NETWORK PROFILE
                    </span>
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#A1A1AA]">Perimeter Gateway:</span>
                        <span className="text-[#FAFAFA] truncate">
                          {selectedMission.targetHost ||
                            `${selectedMission.targetCompany.toLowerCase().replace(/[^a-z0-9]/g, '')}-gw.internal`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#A1A1AA]">In-Scope Subnet:</span>
                        <span className="text-[#38BDF8] tabular-nums">{selectedMission.targetIP || '10.0.1.0/24'}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#A1A1AA]">Simulation Seed:</span>
                        <span className="text-[#F59E0B] font-mono truncate">{selectedMission.seed}</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3 space-y-2">
                    <span className="text-xs text-[#A1A1AA] uppercase tracking-wider font-bold block">
                      COMPENSATION & PROGRESSION
                    </span>
                    <div className="space-y-1 text-xs tabular-nums">
                      <div className="flex items-center justify-between">
                        <span className="text-[#A1A1AA]">Capital Payout:</span>
                        <span className="text-[#38BDF8] font-bold">¤ {selectedMission.rewardCredits} CR</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#A1A1AA]">Reputation Gain:</span>
                        <span className="text-[#F59E0B] font-bold">✦ {selectedMission.rewardRep} REP</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#A1A1AA]">Experience Gain:</span>
                        <span className="text-[#10B981] font-bold">+{selectedMission.rewardXP} XP</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pre-Flight Hardware Verification Checklist */}
                {activeCaps && (
                  <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[#A1A1AA] uppercase tracking-wider font-bold flex items-center gap-1.5">
                        <Cpu size={13} className="text-[#10B981]" />
                        PRE-FLIGHT RIG TELEMETRY
                      </span>
                      <span className="text-xs text-[#10B981] font-semibold">ALL SUBSYSTEMS ONLINE</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs pt-1.5 border-t border-[#27272A]">
                      <div className="flex items-center gap-1.5 text-[#D4D4D8]">
                        <Cpu size={12} className="text-[#38BDF8]" />
                        <span>CPU: {activeCaps.jobSlots} Core{activeCaps.jobSlots > 1 ? 's' : ''}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[#D4D4D8]">
                        <Zap size={12} className="text-[#F59E0B]" />
                        <span>GPU: {activeCaps.crackRate} H/s</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[#D4D4D8]">
                        <Layers size={12} className="text-[#10B981]" />
                        <span>RAM: {activeCaps.maxSessions} Shell{activeCaps.maxSessions > 1 ? 's' : ''}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[#D4D4D8]">
                        <Wifi size={12} className="text-[#38BDF8]" />
                        <span>Uplink: {activeCaps.scanSpeed.toFixed(1)}x</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[#D4D4D8]">
                        <HardDrive size={12} className="text-[#D4D4D8]" />
                        <span>Disk: {activeCaps.storageCap} MB</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[#D4D4D8]">
                        <Shield size={12} className="text-[#10B981]" />
                        <span>Cloak: {activeCaps.proxyHops} Hop{activeCaps.proxyHops !== 1 ? 's' : ''}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Launch Action Footer */}
                <div className="pt-3 border-t border-[#27272A] flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="text-xs text-[#A1A1AA] text-center sm:text-left">
                    {selectedGating?.allowed ? (
                      <span>
                        {selectedMission.category === 'defense'
                          ? 'Launches Blue Lab CLI workstation with live SIEM alert telemetry.'
                          : selectedMission.category === 'dojo'
                          ? 'Opens zero-detection interactive CLI fundamentals range.'
                          : selectedMission.category === 'it_admin'
                          ? 'Launches Enterprise IT Directory & Database Management Suite.'
                          : 'Provisions isolated synthetic network in memory for manual CLI exploitation.'}
                      </span>
                    ) : (
                      <span className="text-[#F43F5E]">Hardware upgrades required before clearance can be granted.</span>
                    )}
                  </div>

                  <div className="w-full sm:w-auto shrink-0">
                    {!selectedGating?.allowed ? (
                      <Button
                        variant="red"
                        size="md"
                        icon={<Lock size={15} />}
                        onClick={() => {
                          audioSynth.playKeystroke();
                          setScreen('bazaar');
                        }}
                        className="w-full sm:w-auto"
                      >
                        UPGRADE IN RIG & SKILLS
                      </Button>
                    ) : selectedMission.category === 'defense' ? (
                      <Button
                        variant="blue"
                        size="md"
                        icon={<Shield size={15} />}
                        onClick={() => handleDeploy(selectedMission, 1.0)}
                        className="w-full sm:w-auto"
                      >
                        LAUNCH BLUE LAB
                      </Button>
                    ) : selectedMission.category === 'dojo' ? (
                      <Button
                        variant="primary"
                        size="md"
                        icon={<Award size={15} />}
                        onClick={() => handleDeploy(selectedMission, 1.0)}
                        className="w-full sm:w-auto"
                      >
                        OPEN FUNDAMENTALS DOJO
                      </Button>
                    ) : selectedMission.category === 'it_admin' ? (
                      <Button
                        variant="primary"
                        size="md"
                        icon={<Database size={15} />}
                        onClick={() => handleDeploy(selectedMission, 1.0)}
                        className="w-full sm:w-auto bg-[#38BDF8] hover:bg-[#0284C7] text-[#09090B] font-bold border-[#38BDF8]"
                      >
                        LAUNCH IT ADMIN LAB
                      </Button>
                    ) : selectedGating?.isStretch ? (
                      <Button
                        variant="secondary"
                        size="md"
                        icon={<Play size={15} />}
                        onClick={() => handleDeploy(selectedMission, selectedGating.deadlineMultiplier)}
                        className="w-full sm:w-auto bg-[#F59E0B] hover:bg-[#D97706] text-[#09090B] border-[#F59E0B] font-bold"
                      >
                        LAUNCH STRETCH (-25% DEADLINE)
                      </Button>
                    ) : (
                      <Button
                        variant="red"
                        size="md"
                        icon={<Play size={15} />}
                        onClick={() => handleDeploy(selectedMission, 1.0)}
                        className="w-full sm:w-auto"
                      >
                        LAUNCH RED LAB
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-[#121215] border border-[#27272A] rounded-md p-12 text-center text-xs text-[#A1A1AA]">
                Select a mission from the catalog to inspect scope and deploy.
              </div>
            )}
          </div>
        </div>

        {/* Conflict Abort Modal */}
        {showAbortPrompt && (
          <div className="fixed inset-0 z-50 bg-[#09090B]/85 backdrop-blur-sm flex items-center justify-center p-4 select-none">
            <div className="bg-[#121215] border border-[#F43F5E] rounded-md max-w-md w-full p-5 font-mono space-y-4">
              <div className="flex items-center gap-2 text-[#F43F5E]">
                <AlertTriangle size={20} />
                <h4 className="font-bold text-sm uppercase tracking-wider">ACTIVE ENGAGEMENT IN PROGRESS</h4>
              </div>

              <p className="text-xs text-[#D4D4D8] leading-relaxed">
                You currently have an active engagement running against{' '}
                <strong className="text-[#FAFAFA]">{activeOperation?.targetCompany}</strong>.
                Launching a new operation will abort current progress and disconnect from active hosts.
              </p>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#27272A]">
                <Button variant="secondary" size="sm" onClick={() => setShowAbortPrompt(false)}>
                  CANCEL
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setShowAbortPrompt(false);
                    setScreen('workspace');
                  }}
                >
                  RESUME CURRENT
                </Button>
                <Button variant="red" size="sm" onClick={handleAbortAndDeployNew}>
                  ABORT & LAUNCH NEW
                </Button>
              </div>
            </div>
          </div>
        )}

        <CustomSeedModal isOpen={isSeedModalOpen} onClose={() => setIsSeedModalOpen(false)} />

        <PastReportsModal
          isOpen={isReportsModalOpen}
          onClose={() => setIsReportsModalOpen(false)}
          profileId={currentProfile?.id || ''}
        />
      </div>
    </div>
  );
};
