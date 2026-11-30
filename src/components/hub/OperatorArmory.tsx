// src/components/hub/OperatorArmory.tsx
// Operator Skill Tree V2 & Advanced Modules View

import React, { useState } from 'react';
import {
  Shield,
  Check,
  Lock,
  Sparkles,
  Layers,
  Cpu,
  RotateCw,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { useRigStore } from '../../store/rigStore';
import { useSkillTreeStore } from '../../store/skillTreeStore';
import { audioSynth } from '../../engine/audio';
import {
  SKILL_TREE_V2,
  SKILL_BRANCHES,
  type SkillNodeV2,
} from '../../data/skills/branches';
import { ARSENAL_CATALOG, type ArsenalItem } from '../../engine/skillsCatalog';

export const OperatorArmory: React.FC = () => {
  const { currentProfile, purchaseArsenalItem } = useProfileStore();
  const currentRigTier = useRigStore((s) => s.currentTier);
  const { addToast } = useUIStore();
  const { unlockedNodeIds, skillPoints, respecCount, unlockNode, respecSkills } = useSkillTreeStore();

  const [activeTab, setActiveTab] = useState<'skills' | 'arsenal'>('skills');

  if (!currentProfile) return null;

  const ownedArsenal = currentProfile.arsenal || [];

  const handleUnlockSkill = async (node: SkillNodeV2) => {
    audioSynth.playCommandSubmit();
    const res = await unlockNode(node.id);
    if (res.success) {
      addToast('Skill Unlocked', res.message, 'success');
    } else {
      addToast('Cannot Unlock', res.message, 'error');
    }
  };

  const handleRespec = async () => {
    audioSynth.playCommandSubmit();
    const res = await respecSkills();
    if (res.success) {
      addToast('Skills Reset', res.message, 'info');
    } else {
      addToast('Respec Failed', res.message, 'error');
    }
  };

  const handleBuyArsenal = async (item: ArsenalItem) => {
    if (currentRigTier < 5) {
      audioSynth.playAlert('warning');
      addToast('Clearance Required', 'Advanced Modules require Rig Tier 5', 'error');
      return;
    }

    audioSynth.playCommandSubmit();
    const res = await purchaseArsenalItem(item.id);
    if (res.success) {
      addToast('Module Acquired', res.message, 'success');
    } else {
      addToast('Acquisition Failed', res.message, 'error');
    }
  };

  return (
    <div className="bg-[#121215] border border-[#27272A] rounded-md p-5 font-mono select-none">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b border-[#27272A] gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              audioSynth.playKeystroke();
              setActiveTab('skills');
            }}
            className={`px-3 py-1.5 text-xs font-bold rounded-sm flex items-center gap-2 transition-colors border ${
              activeTab === 'skills'
                ? 'bg-[#18181B] text-[#10B981] border-[#10B981]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] border-transparent'
            }`}
          >
            <Layers size={14} />
            <span>
              SKILL TREE V2 ({unlockedNodeIds.length}/{SKILL_TREE_V2.length})
            </span>
          </button>

          <button
            onClick={() => {
              audioSynth.playKeystroke();
              setActiveTab('arsenal');
            }}
            className={`px-3 py-1.5 text-xs font-bold rounded-sm flex items-center gap-2 transition-colors border ${
              activeTab === 'arsenal'
                ? 'bg-[#18181B] text-[#38BDF8] border-[#38BDF8]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] border-transparent'
            }`}
          >
            <Cpu size={14} />
            <span>
              ADVANCED MODULES ({ownedArsenal.length}/{ARSENAL_CATALOG.length})
            </span>
            {currentRigTier < 5 && (
              <Badge variant="red" size="sm">
                <Lock size={11} className="mr-0.5 inline" /> T5
              </Badge>
            )}
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs tabular-nums">
          <span className="text-[#10B981] font-bold">{skillPoints} SP</span>
          <span className="text-[#3F3F46]">|</span>
          <span className="text-[#38BDF8] font-bold">¤ {currentProfile.credits}</span>
          <span className="text-[#3F3F46]">|</span>
          <span className="text-[#FAFAFA] font-bold">{currentProfile.xp} XP</span>
        </div>
      </div>

      {activeTab === 'skills' && (
        <div className="mt-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#A1A1AA]">
              Unlock specialized capabilities across Red and Blue engineering branches.
            </span>
            <Button
              variant="secondary"
              size="sm"
              icon={<RotateCw size={12} />}
              onClick={handleRespec}
              disabled={unlockedNodeIds.length === 0}
            >
              RESPEC ({respecCount === 0 ? 'FREE' : `¤${respecCount * 250}`})
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {SKILL_TREE_V2.map((node) => {
              const isUnlocked = unlockedNodeIds.includes(node.id);
              const prereqMet = node.prerequisites.every((p) => unlockedNodeIds.includes(p));
              const canAfford = skillPoints >= node.costPoints;
              const branchMeta = SKILL_BRANCHES[node.branch];

              return (
                <div
                  key={node.id}
                  className={`p-4 rounded-md border flex flex-col justify-between transition-colors ${
                    isUnlocked
                      ? 'bg-[#10B981]/5 border-[#10B981]/50'
                      : prereqMet
                      ? 'bg-[#18181B] border-[#27272A] hover:border-[#3F3F46]'
                      : 'bg-[#18181B]/60 border-[#27272A] opacity-70'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-[#FAFAFA] uppercase">{node.name}</span>
                      {isUnlocked ? (
                        <Badge variant="green" size="sm">
                          <Check size={11} className="mr-0.5 inline" /> UNLOCKED
                        </Badge>
                      ) : !prereqMet ? (
                        <Badge variant="red" size="sm">
                          <Lock size={11} className="mr-0.5 inline" /> LOCKED
                        </Badge>
                      ) : (
                        <Badge variant="blue" size="sm">{branchMeta.title.split('&')[0].trim()}</Badge>
                      )}
                    </div>

                    <p className="text-xs text-[#D4D4D8] leading-relaxed mb-3">{node.description}</p>

                    {node.samplePreview && (
                      <div className="bg-[#09090B] border border-[#27272A] rounded-sm p-2 text-xs text-[#10B981] mb-3">
                        {node.samplePreview.afterText}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#27272A] flex items-center justify-between">
                    <span className="text-xs text-[#FAFAFA] font-bold">{node.costPoints} SP</span>
                    {!isUnlocked && (
                      <Button
                        variant={canAfford && prereqMet ? 'primary' : 'secondary'}
                        size="sm"
                        disabled={!prereqMet || !canAfford}
                        onClick={() => handleUnlockSkill(node)}
                      >
                        UNLOCK
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'arsenal' && (
        currentRigTier < 5 ? (
          <div className="mt-5 py-10 px-6 rounded-md border border-[#F43F5E]/40 bg-[#F43F5E]/5 text-center flex flex-col items-center justify-center space-y-3">
            <div className="w-12 h-12 rounded-sm bg-[#F43F5E]/10 border border-[#F43F5E] flex items-center justify-center text-[#F43F5E]">
              <Lock size={24} />
            </div>
            <h3 className="text-base font-bold text-[#FAFAFA] tracking-wide">
              ADVANCED MODULES REQUIRE TIER 5 RIG
            </h3>
            <p className="text-xs text-[#D4D4D8] max-w-md leading-relaxed">
              Upgrade all 6 rig subsystems to Tier 5 in Rig & Skills to authorize Tier 5 research modules. Current Rig Tier: <span className="text-[#38BDF8] font-bold">Tier {currentRigTier}</span>.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {ARSENAL_CATALOG.map((item) => {
              const isOwned = ownedArsenal.includes(item.id);
              const canAfford = currentProfile.credits >= item.costCredits;
              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-md border flex flex-col justify-between ${
                    isOwned
                      ? 'bg-[#10B981]/5 border-[#10B981]/50'
                      : 'bg-[#18181B] border-[#27272A]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="blue" size="sm">{item.type}</Badge>
                      {isOwned && <Badge variant="green" size="sm">OWNED</Badge>}
                    </div>
                    <div className="text-xs font-bold text-[#FAFAFA] uppercase mb-2">{item.name}</div>
                    <p className="text-xs text-[#D4D4D8] leading-relaxed mb-3">{item.description}</p>
                    <div className="bg-[#09090B] border border-[#27272A] rounded-sm p-2 text-xs text-[#10B981] mb-3">
                      {item.statBonus}
                    </div>
                  </div>
                  <div className="pt-3 border-t border-[#27272A] flex items-center justify-between">
                    <span className="text-[#38BDF8] font-bold text-xs">¤ {item.costCredits}</span>
                    {!isOwned && (
                      <Button
                        variant={canAfford ? 'blue' : 'secondary'}
                        size="sm"
                        disabled={!canAfford}
                        onClick={() => handleBuyArsenal(item)}
                      >
                        ACQUIRE
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
};
