// src/components/screens/CampaignScreen.tsx
// 20-Chapter Linear Campaign Operations Screen

import React, { useState, useEffect } from 'react';
import {
  Shield,
  Lock,
  CheckCircle,
  Play,
  ArrowLeft,
  Cpu,
  Award,
  AlertTriangle,
  Clock,
  Sparkles,
  ChevronRight,
  Database
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { useCampaignStore } from '../../store/campaignStore';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { useGameStore, type ContractBrief } from '../../store/gameStore';
import { ALL_CHAPTERS, getChaptersForAct, getRequiredTierForAct } from '../../data/campaign';
import { useRigStore } from '../../store/rigStore';
import { audioSynth } from '../../engine/audio';

export const CampaignScreen: React.FC = () => {
  const { currentProfile } = useProfileStore();
  const { setScreen, addToast } = useUIStore();
  const { startOperation } = useGameStore();
  const {
    activeProfileId,
    unlockedChapter,
    completedChapters,
    setActiveChapter,
    triggerStoryBeat,
    initializeForProfile
  } = useCampaignStore();

  useEffect(() => {
    if (currentProfile?.id && activeProfileId !== currentProfile.id) {
      initializeForProfile(currentProfile.id);
    }
  }, [currentProfile?.id, activeProfileId, initializeForProfile]);

  const [selectedAct, setSelectedAct] = useState<number>(1);

  const playerRigTier = useRigStore(s => s.currentTier);

  const actChapters = getChaptersForAct(selectedAct);
  const requiredActTier = getRequiredTierForAct(selectedAct);
  const isRigUnderpowered = playerRigTier < requiredActTier;

  const handleLaunchChapter = async (chapter: typeof ALL_CHAPTERS[0]) => {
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

    const brief: ContractBrief = {
      id: chapter.id,
      title: `CHAPTER ${chapter.number}: ${chapter.title.toUpperCase()}`,
      clientName: 'Wren & The Collective',
      targetCompany: chapter.targetCompany,
      industry: chapter.industry,
      difficulty: chapter.tier,
      description: chapter.briefing,
      crownJewel: chapter.crownJewel,
      rewardCredits: chapter.rewards.credits,
      rewardRep: chapter.rewards.rep,
      rewardXP: chapter.rewards.xp,
      seed: chapter.seed,
      parTimeSeconds: chapter.parTimeSeconds,
    };

    setActiveChapter(chapter.number);
    await startOperation(profile.id, brief);
    triggerStoryBeat('on_start', chapter.number);

    addToast(
      `Campaign Chapter ${chapter.number} Initialized`,
      `Infiltration target: ${chapter.targetCompany}`,
      'info'
    );
    setScreen('workspace');
  };

  const getMedalBadge = (medal?: 'gold' | 'silver' | 'bronze') => {
    switch (medal) {
      case 'gold':
        return <Badge variant="amber" size="sm">★ GOLD MEDAL</Badge>;
      case 'silver':
        return <Badge variant="cyan" size="sm">★ SILVER MEDAL</Badge>;
      case 'bronze':
        return <Badge variant="gray" size="sm">★ BRONZE MEDAL</Badge>;
      default:
        return null;
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] p-4 sm:p-8 select-none overflow-y-auto">
      <div className="max-w-6xl mx-auto w-full space-y-6">
        {/* Navigation & Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[#27272A] pb-4">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowLeft size={14} />}
              onClick={() => {
                audioSynth.playKeystroke();
                setScreen('hub');
              }}
            >
              MISSIONS
            </Button>
            <div>
              <h2 className="font-mono text-xl font-bold text-[#FAFAFA] tracking-wider flex items-center gap-2">
                <Shield size={20} className="text-[#10B981]" />
                GRIDSHIELD CAMPAIGN // 20-CHAPTER PROGRESSION
              </h2>
              <span className="font-mono text-xs text-[#A1A1AA]">
                Linear narrative progression tied directly to hardware tier evolution
              </span>
            </div>
          </div>

          {/* Telemetry info */}
          <div className="flex items-center gap-3">
            <div className="bg-[#121215] border border-[#27272A] rounded-sm px-3 py-1.5 flex items-center gap-2">
              <Cpu size={14} className="text-[#38BDF8]" />
              <span className="font-mono text-xs text-[#D4D4D8]">CURRENT RIG:</span>
              <Badge variant="blue" size="sm">TIER {playerRigTier}</Badge>
            </div>
            <div className="bg-[#121215] border border-[#27272A] rounded-sm px-3 py-1.5 flex items-center gap-2">
              <Award size={14} className="text-[#F59E0B]" />
              <span className="font-mono text-xs text-[#D4D4D8]">CLEARED:</span>
              <span className="font-mono text-xs font-bold text-[#FAFAFA]">
                {Object.keys(completedChapters).length} / 20
              </span>
            </div>
          </div>
        </div>

        {/* Act Switcher Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-xs">
          {[
            { act: 1, name: 'ACT I', subtitle: 'The Basement', tier: 'T1' },
            { act: 2, name: 'ACT II', subtitle: 'The Uplink', tier: 'T2' },
            { act: 3, name: 'ACT III', subtitle: 'The Syndicate', tier: 'T3' },
            { act: 4, name: 'ACT IV', subtitle: 'The Nexus', tier: 'T4' },
            { act: 5, name: 'ACT V', subtitle: 'The Black Sun', tier: 'T5' },
          ].map(tab => {
            const isCurrent = selectedAct === tab.act;
            return (
              <button
                key={tab.act}
                onClick={() => {
                  audioSynth.playKeystroke();
                  setSelectedAct(tab.act);
                }}
                className={`p-3 rounded-sm border text-left transition-colors ${
                  isCurrent
                    ? 'bg-[#10B981]/10 border-[#10B981] text-[#FAFAFA]'
                    : 'bg-[#121215] border-[#27272A] text-[#D4D4D8] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold uppercase tracking-wider">{tab.name}</span>
                  <span className="text-xs text-[#38BDF8]">{tab.tier}</span>
                </div>
                <div className="text-xs text-[#A1A1AA] truncate">{tab.subtitle}</div>
              </button>
            );
          })}
        </div>

        {/* Hardware Checkpoint Warning Banner */}
        {isRigUnderpowered && (
          <div className="bg-[#F59E0B]/10 border border-[#F59E0B] rounded-md p-3.5 flex items-center justify-between gap-3 text-xs font-mono">
            <div className="flex items-center gap-2.5 text-[#F59E0B]">
              <AlertTriangle size={18} className="shrink-0" />
              <span>
                <strong>HARDWARE CHECKPOINT:</strong> Act {selectedAct} operations expect Tier {requiredActTier} hardware capabilities. Your current rig is Tier {playerRigTier}. Upgrades in Rig &amp; Skills are recommended.
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                audioSynth.playKeystroke();
                setScreen('bazaar');
              }}
            >
              OPEN RIG & SKILLS
            </Button>
          </div>
        )}

        {/* Chapters Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {actChapters.map(chapter => {
            const isUnlocked = chapter.number <= unlockedChapter;
            const progress = completedChapters[chapter.number];
            const isCompleted = !!progress?.completed;

            return (
              <Card
                key={chapter.id}
                accentColor={isCompleted ? 'green' : isUnlocked ? 'blue' : 'none'}
                className={`flex flex-col justify-between transition-colors ${
                  !isUnlocked ? 'opacity-70 bg-[#121215]' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#10B981]">
                        CHAPTER {chapter.number}
                      </span>
                      <span className="text-xs text-[#A1A1AA]">•</span>
                      <span className="font-mono text-xs text-[#38BDF8] uppercase">
                        {chapter.industry}
                      </span>
                    </div>

                    {isCompleted ? (
                      <div className="flex items-center gap-1.5">
                        {getMedalBadge(progress.medal)}
                        <CheckCircle size={16} className="text-[#10B981]" />
                      </div>
                    ) : isUnlocked ? (
                      <Badge variant="green" size="sm">AVAILABLE</Badge>
                    ) : (
                      <Badge variant="gray" size="sm">
                        <Lock size={11} className="inline mr-1" />
                        LOCKED
                      </Badge>
                    )}
                  </div>

                  <h3 className="font-mono text-base font-bold text-[#FAFAFA] mb-0.5">
                    {chapter.title}
                  </h3>
                  <div className="font-mono text-xs text-[#A1A1AA] mb-2.5">
                    {chapter.subtitle} // Target: {chapter.targetCompany}
                  </div>

                  <p className="font-mono text-xs text-[#D4D4D8] leading-relaxed mb-3">
                    {chapter.briefing}
                  </p>

                  <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-2.5 font-mono text-xs mb-3">
                    <span className="text-[#F43F5E] font-bold block mb-1 text-xs tracking-wider uppercase">
                      CROWN JEWEL OBJECTIVE:
                    </span>
                    <span className="text-[#FAFAFA]">{chapter.crownJewel}</span>
                  </div>

                  <div className="text-xs font-mono text-[#A1A1AA] italic mb-3">
                    {chapter.teachingGoal}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between font-mono text-xs py-2 border-t border-[#27272A] mb-3">
                    <div className="flex items-center gap-1 text-[#A1A1AA]">
                      <Clock size={12} />
                      <span>Par: {Math.round(chapter.parTimeSeconds / 60)}m</span>
                    </div>
                    <div className="flex items-center gap-2 font-bold">
                      <span className="text-[#38BDF8]">¤ {chapter.rewards.credits}</span>
                      <span className="text-[#F59E0B]">✦ {chapter.rewards.rep}</span>
                      <span className="text-[#10B981]">+{chapter.rewards.xp} XP</span>
                    </div>
                  </div>

                  {isUnlocked ? (
                    <Button
                      variant={isCompleted ? 'secondary' : 'primary'}
                      size="md"
                      icon={<Play size={14} />}
                      onClick={() => handleLaunchChapter(chapter)}
                      className="w-full"
                    >
                      {isCompleted ? 'REPLAY CHAPTER' : 'DEPLOY OPERATION'}
                    </Button>
                  ) : (
                    <div className="bg-[#18181B] border border-[#27272A] rounded-sm py-2 text-center font-mono text-xs text-[#A1A1AA] flex items-center justify-center gap-1.5">
                      <Lock size={12} />
                      <span>COMPLETE CHAPTER {chapter.number - 1} TO UNLOCK</span>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
};
