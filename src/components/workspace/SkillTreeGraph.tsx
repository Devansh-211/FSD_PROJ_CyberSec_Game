// src/components/workspace/SkillTreeGraph.tsx
// Interactive Branching SVG Skill Tree Visualization (Modern Tactical Workbench)

import React, { useState, useMemo } from 'react';
import { Award, CheckCircle2, Lock, Sparkles, ChevronRight, Zap } from 'lucide-react';
import { SkillNodeV2, SkillBranchId, SKILL_BRANCHES } from '../../data/skills/branches';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface SkillTreeGraphProps {
  nodes: SkillNodeV2[];
  unlockedNodeIds: string[];
  skillPoints: number;
  onUnlockNode: (node: SkillNodeV2) => void;
  activeBranchFilter?: SkillBranchId | 'all';
}

export const SkillTreeGraph: React.FC<SkillTreeGraphProps> = ({
  nodes,
  unlockedNodeIds,
  skillPoints,
  onUnlockNode,
  activeBranchFilter = 'all',
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Group nodes by tier (Tier 1, Tier 2, Tier 3, Tier 4)
  const tiers = useMemo(() => {
    const map: Record<number, SkillNodeV2[]> = { 1: [], 2: [], 3: [], 4: [] };
    const filtered = activeBranchFilter === 'all'
      ? nodes
      : nodes.filter((n) => n.branch === activeBranchFilter);

    for (const node of filtered) {
      if (map[node.tier]) {
        map[node.tier].push(node);
      }
    }
    return map;
  }, [nodes, activeBranchFilter]);

  const selectedNode = useMemo(() => {
    return nodes.find((n) => n.id === selectedNodeId) || null;
  }, [nodes, selectedNodeId]);

  const isNodeAvailable = (node: SkillNodeV2): boolean => {
    if (unlockedNodeIds.includes(node.id)) return false;
    for (const prereq of node.prerequisites) {
      if (!unlockedNodeIds.includes(prereq)) return false;
    }
    return true;
  };

  return (
    <div className="flex flex-col lg:flex-row gap-5 font-mono text-xs items-start">
      {/* SVG & Tier Layout Canvas (Left) */}
      <div className="flex-1 w-full bg-[#121215] border border-[#27272A] rounded-md p-5 overflow-x-auto min-h-[460px]">
        <div className="min-w-[620px] space-y-8">
          {[1, 2, 3, 4].map((tierNum) => {
            const tierNodes = tiers[tierNum] || [];
            if (tierNodes.length === 0) return null;

            return (
              <div key={tierNum} className="space-y-2">
                <div className="flex items-center gap-2 border-b border-[#27272A] pb-1.5 text-xs">
                  <span className="text-[#38BDF8] font-bold">TIER {tierNum}</span>
                  <span className="text-[#A1A1AA] uppercase">
                    {tierNum === 1 ? 'Foundational Techniques' : tierNum === 2 ? 'Operational Proficiencies' : tierNum === 3 ? 'Advanced Systems & Keystones' : 'Mastery Directives'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  {tierNodes.map((node) => {
                    const isUnlocked = unlockedNodeIds.includes(node.id);
                    const canUnlock = isNodeAvailable(node);
                    const isSelected = selectedNodeId === node.id;
                    const branchMeta = SKILL_BRANCHES[node.branch];

                    return (
                      <div
                        key={node.id}
                        onClick={() => setSelectedNodeId(node.id)}
                        className={`p-3 rounded-md border cursor-pointer transition-all flex flex-col justify-between gap-2 select-none relative ${
                          isUnlocked
                            ? 'bg-[#10B981]/10 border-[#10B981] shadow-[0_0_12px_rgba(16,185,129,0.15)]'
                            : canUnlock
                            ? isSelected
                              ? 'bg-[#18181B] border-[#38BDF8] ring-1 ring-[#38BDF8]'
                              : 'bg-[#18181B] border-[#3F3F46] hover:border-[#38BDF8]'
                            : 'bg-[#09090B] border-[#27272A] opacity-60 hover:opacity-80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className="text-[10px] font-bold uppercase tracking-wider truncate"
                            style={{ color: branchMeta?.color || '#38BDF8' }}
                          >
                            {node.branch}
                          </span>
                          {isUnlocked ? (
                            <CheckCircle2 size={13} className="text-[#10B981] shrink-0" />
                          ) : canUnlock ? (
                            <span className="text-[10px] font-bold text-[#F59E0B] px-1 bg-[#F59E0B]/10 rounded border border-[#F59E0B]/30 shrink-0">
                              {node.costPoints} SP
                            </span>
                          ) : (
                            <Lock size={12} className="text-[#A1A1AA] shrink-0" />
                          )}
                        </div>

                        <div>
                          <h4 className="font-bold text-[#FAFAFA] text-xs leading-tight mb-1 truncate">
                            {node.name}
                          </h4>
                          <span className="text-[#A1A1AA] text-[11px] uppercase block">
                            {node.type}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Skill Inspector Drawer (Right) */}
      <div className="w-full lg:w-80 shrink-0 bg-[#121215] border border-[#27272A] rounded-md p-5 space-y-4">
        {selectedNode ? (
          <>
            <div className="border-b border-[#27272A] pb-3">
              <div className="flex items-center justify-between gap-2 mb-1">
                <Badge variant="blue" size="sm">TIER {selectedNode.tier}</Badge>
                <span
                  className="text-xs font-bold uppercase"
                  style={{ color: SKILL_BRANCHES[selectedNode.branch]?.color || '#38BDF8' }}
                >
                  {SKILL_BRANCHES[selectedNode.branch]?.title || selectedNode.branch}
                </span>
              </div>
              <h3 className="font-bold text-sm text-[#FAFAFA]">{selectedNode.name}</h3>
              <span className="text-xs text-[#A1A1AA] uppercase">{selectedNode.type} Directive</span>
            </div>

            <p className="text-xs text-[#D4D4D8] leading-relaxed">
              {selectedNode.description}
            </p>

            {selectedNode.keystoneDrawback && (
              <div className="p-2.5 rounded bg-[#F59E0B]/10 border border-[#F59E0B]/40 text-xs text-[#F59E0B] space-y-1">
                <span className="font-bold uppercase block">KEYSTONE SYSTEM CONSTRAINT</span>
                <p>{selectedNode.keystoneDrawback}</p>
              </div>
            )}

            {selectedNode.samplePreview && (
              <div className="p-2.5 rounded bg-[#09090B] border border-[#27272A] text-xs space-y-1">
                <span className="text-[#A1A1AA] text-[10px] uppercase block font-semibold">Live Operational Impact</span>
                <div className="text-[#F43F5E] line-through">{selectedNode.samplePreview.beforeText}</div>
                <div className="text-[#10B981] font-bold">{selectedNode.samplePreview.afterText}</div>
              </div>
            )}

            <div className="pt-2 border-t border-[#27272A] space-y-2">
              {unlockedNodeIds.includes(selectedNode.id) ? (
                <div className="w-full py-2 bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/40 rounded text-center font-bold text-xs flex items-center justify-center gap-1.5">
                  <CheckCircle2 size={14} />
                  <span>DIRECTIVE UNLOCKED &amp; ACTIVE</span>
                </div>
              ) : isNodeAvailable(selectedNode) ? (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={skillPoints < selectedNode.costPoints}
                  onClick={() => onUnlockNode(selectedNode)}
                  className="w-full"
                  icon={<Zap size={14} />}
                >
                  {skillPoints >= selectedNode.costPoints
                    ? `ACQUIRE DIRECTIVE (${selectedNode.costPoints} SP)`
                    : `INSUFFICIENT SP (NEED ${selectedNode.costPoints})`}
                </Button>
              ) : (
                <div className="p-2.5 rounded bg-[#18181B] border border-[#27272A] text-xs text-[#A1A1AA] space-y-1">
                  <span className="text-[#F59E0B] font-bold flex items-center gap-1">
                    <Lock size={12} /> PREREQUISITES REQUIRED:
                  </span>
                  <ul className="list-disc list-inside space-y-0.5 text-[#D4D4D8]">
                    {selectedNode.prerequisites.map((p) => {
                      const pNode = nodes.find((n) => n.id === p);
                      const pUnlocked = unlockedNodeIds.includes(p);
                      return (
                        <li key={p} className={pUnlocked ? 'text-[#10B981]' : 'text-[#F43F5E]'}>
                          {pNode?.name || p} {pUnlocked ? '✓' : '(Locked)'}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="py-12 text-center text-[#A1A1AA] space-y-2">
            <Award size={32} className="mx-auto text-[#3F3F46]" />
            <p className="font-bold text-[#FAFAFA]">SELECT A DIRECTIVE</p>
            <p className="text-xs">Click any node in the skill tree to view modifiers, prerequisites, and allocate skill points.</p>
          </div>
        )}
      </div>
    </div>
  );
};
