// src/components/workspace/ActiveSkillsStrip.tsx
// Active skills strip pinned in WorkspaceScreen showing live operator capabilities

import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Radio,
  Shield,
  Zap,
  Key,
  Terminal,
  Compass,
  Users,
  FileCode,
  Flame,
  Binary,
  KeyRound,
  Database,
  Globe,
  Sparkles,
  ChevronRight,
  LucideIcon
} from 'lucide-react';
import { useSkillTreeStore } from '../../store/skillTreeStore';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { SKILL_TREE_V2, SKILL_BRANCHES, SkillNodeV2 } from '../../data/skills/branches';

const ICON_MAP: Record<string, LucideIcon> = {
  Radio,
  Shield,
  Zap,
  Key,
  Terminal,
  Compass,
  Users,
  FileCode,
  Flame,
  Binary,
  KeyRound,
  Database,
  Globe,
};

export const ActiveSkillsStrip: React.FC = () => {
  const { setScreen } = useUIStore();
  const treeSkills = useSkillTreeStore((s) => s.unlockedNodeIds) || [];
  const profileSkills = useProfileStore((s) => s.currentProfile?.unlockedSkills) || [];
  const skillPoints = useSkillTreeStore((s) => s.skillPoints);

  const activeSkills = useMemo(() => {
    const mergedIds = Array.from(new Set([...treeSkills, ...profileSkills]));
    return mergedIds
      .map((id) => SKILL_TREE_V2.find((n) => n.id === id))
      .filter((n): n is SkillNodeV2 => Boolean(n));
  }, [treeSkills, profileSkills]);

  const getStatBadge = (skill: SkillNodeV2): string => {
    const mod = skill.modifiers[0];
    if (!mod) return 'Active';
    if (typeof mod.target === 'object') {
      if (mod.target.stat === 'noise') return `${mod.value < 1 ? '-' : '+'}${Math.round(Math.abs(1 - mod.value) * 100)}% Noise`;
      if (mod.target.stat === 'time') return `${mod.value < 1 ? '-' : '+'}${Math.round(Math.abs(1 - mod.value) * 100)}% Time`;
      return 'Active';
    }
    if (mod.target === 'scanSpeed') return `+${Math.round((mod.value - 1) * 100)}% Scan Speed`;
    if (mod.target === 'crackRate') return `+${Math.round((mod.value - 1) * 100)}% Hash Rate`;
    if (mod.target === 'noiseMult') return `${mod.value < 1 ? '-' : '+'}${Math.round(Math.abs(1 - mod.value) * 100)}% Noise`;
    if (mod.target === 'maxSessions') return `+${mod.value} Terminal`;
    if (mod.target === 'pathfinder') return 'Attack Paths';
    if (mod.target === 'successBonus') return `+${mod.value}% Success`;
    if (mod.target === 'hintDiscount') return `-${mod.value}% Hint Cost`;
    if (mod.target === 'containmentSpeed') return `+${Math.round((mod.value - 1) * 100)}% Containment`;
    if (mod.target === 'triageAccuracy') return `+${mod.value}% Triage Acc`;
    if (mod.target === 'cascadeDampening') return `+${Math.round(mod.value * 100)}% Cascade Interlock`;
    if (mod.target === 'budgetEfficiency') return `${mod.value < 1 ? '-' : '+'}${Math.round(Math.abs(1 - mod.value) * 100)}% Mit Cost`;
    return 'Active';
  };

  if (activeSkills.length === 0) {
    return (
      <div className="w-full bg-[#121215] border-b border-[#27272A] px-4 py-1.5 flex items-center justify-between text-xs font-mono">
        <div className="flex items-center gap-2 text-[#A1A1AA]">
          <Sparkles size={13} className="text-[#38BDF8]" />
          <span>Operator Skills: None active</span>
          {skillPoints > 0 && (
            <span className="text-[#F59E0B] font-bold">
              ({skillPoints} skill point{skillPoints > 1 ? 's' : ''} available)
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setScreen('bazaar')}
          className="text-[#38BDF8] hover:text-[#FAFAFA] flex items-center gap-1 transition-colors text-xs font-semibold"
        >
          <span>Open Rig &amp; Skills</span>
          <ChevronRight size={13} />
        </button>
      </div>
    );
  }

  return (
    <div
      className="w-full bg-[#121215] border-b border-[#27272A] px-4 py-1.5 flex items-center gap-2 overflow-x-auto select-none font-mono scrollbar-none"
      title="Active Operator Skills Altering Runtime Performance"
    >
      <div className="flex items-center gap-1.5 shrink-0 text-xs uppercase font-bold tracking-wider text-[#A1A1AA]">
        <Sparkles size={13} className="text-[#38BDF8]" />
        <span className="hidden md:inline">Active Skills:</span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {activeSkills.map((skill) => {
          const branchMeta = SKILL_BRANCHES[skill.branch];
          const IconComp = ICON_MAP[skill.icon] || Sparkles;
          const statText = getStatBadge(skill);
          const branchColor = branchMeta?.color || '#38BDF8';

          return (
            <motion.div
              key={skill.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs cursor-help transition-colors bg-[#18181B]"
              style={{
                borderColor: `${branchColor}55`,
              }}
              title={`${skill.name} (${branchMeta?.title || skill.branch})\n${skill.description}${skill.keystoneDrawback ? `\n[DRAWBACK]: ${skill.keystoneDrawback}` : ''}`}
            >
              <IconComp size={12} className="shrink-0" style={{ color: branchColor }} />
              <span className="font-bold text-[#FAFAFA] text-xs truncate max-w-[130px]">
                {skill.name}
              </span>
              <span
                className="text-xs px-1.5 py-0.5 rounded font-semibold"
                style={{
                  backgroundColor: `${branchColor}20`,
                  color: branchColor,
                }}
              >
                {statText}
              </span>
            </motion.div>
          );
        })}
      </div>

      {skillPoints > 0 && (
        <button
          type="button"
          onClick={() => setScreen('bazaar')}
          className="ml-auto shrink-0 flex items-center gap-1 px-2.5 py-0.5 rounded bg-[#F59E0B]/15 border border-[#F59E0B]/50 text-[#F59E0B] text-xs font-bold hover:bg-[#F59E0B]/25 transition-colors"
          title={`${skillPoints} unspent skill points ready to allocate in Rig & Skills`}
        >
          <span>+{skillPoints} SP</span>
          <ChevronRight size={12} />
        </button>
      )}
    </div>
  );
};
