// src/components/workspace/MissionCompass.tsx
// Pinned Two-Row Mission Compass Orientation HUD with Kill-Chain & Non-Executing Syntax Hints

import React, { useState, useEffect, useRef } from 'react';
import {
  Compass,
  Database,
  Lightbulb,
  Copy,
  Check,
  Search,
  Key,
  Zap,
  Flag,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Radio,
  LifeBuoy,
  BookOpen,
  XCircle
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';
import type { OperationState } from '../../engine/types';
import { TutorialEngine } from '../../engine/tutorial/tutorialEngine';
import { deriveKillChainStage, deriveNextIdeas } from '../../engine/compassLogic';

interface MissionCompassProps {
  operation: OperationState;
  currentUser?: string;
  onOpenHelpLadder?: () => void;
  onOpenWalkthrough?: () => void;
  onFinishOperation?: () => void;
  onAbortOperation?: () => void;
}

export const MissionCompass: React.FC<MissionCompassProps> = ({
  operation,
  currentUser = 'operator',
  onOpenHelpLadder,
  onOpenWalkthrough,
  onFinishOperation,
  onAbortOperation,
}) => {
  const { setWorkspaceTab, addToast } = useUIStore();
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('phantom_compass_collapsed') === 'true';
  });
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(1280);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem('phantom_compass_collapsed', String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const isOperationZero = operation.title.includes('First Light') || operation.difficulty === 1;
  const currentLesson = isOperationZero ? TutorialEngine.getCurrentLesson() : null;

  // Derive Kill-Chain & Next Ideas from pure logic
  const { currentStageIndex, stages } = deriveKillChainStage(
    operation,
    isOperationZero,
    currentLesson?.order
  );

  const suggestions = deriveNextIdeas(
    operation,
    isOperationZero,
    currentLesson?.tryIt ? { command: currentLesson.tryIt.command, reason: currentLesson.intent } : undefined
  );

  // Active host & goal
  const activeHost = operation.hosts[operation.activeHostId] || Object.values(operation.hosts)[0];
  const allCompleted = operation.objectives.length > 0 && operation.objectives.every(o => o.isCompleted);

  let currentGoal = '';
  if (allCompleted) {
    currentGoal = 'All contract objectives secured. Conclude engagement for debrief.';
  } else if (isOperationZero && currentLesson) {
    currentGoal = `Lesson ${currentLesson.order}/12: ${currentLesson.goalPlain}`;
  } else {
    currentGoal = operation.objectives.find(o => !o.isCompleted)?.description || 'Infiltrate target network and capture crown jewel.';
  }

  // Risk state
  const heat = operation.detection.overall;
  let riskLabel = 'Safe';
  let riskBadgeVariant: 'green' | 'amber' | 'crimson' = 'green';
  if (heat >= 75) {
    riskLabel = 'In Danger';
    riskBadgeVariant = 'crimson';
  } else if (heat >= 40) {
    riskLabel = 'Noticed';
    riskBadgeVariant = 'amber';
  }

  // Recent discoveries
  const recentFacts = [...operation.facts].reverse();
  const latestFact = recentFacts.length > 0 ? recentFacts[0] : null;

  // Responsive layout rules (ensures 1280x720 fits controls cleanly without clipping)
  const isTight = containerWidth < 1200;
  const isNarrow = containerWidth < 960;
  const maxVisibleChips = isNarrow ? 1 : isTight ? 1 : 2;

  const visibleChips = suggestions.slice(0, maxVisibleChips);
  const overflowChips = suggestions.slice(maxVisibleChips);
  const showLatestInPopover = isTight && latestFact !== null;
  const hasPopoverContent = overflowChips.length > 0 || showLatestInPopover;

  const getStageIcon = (id: string, isDone: boolean) => {
    if (isDone) return <Check size={12} className="text-[#10B981] shrink-0" />;
    switch (id) {
      case 'recon': return <Search size={12} className="shrink-0" />;
      case 'access': return <Key size={12} className="shrink-0" />;
      case 'explore': return <Compass size={12} className="shrink-0" />;
      case 'climb': return <Zap size={12} className="shrink-0" />;
      case 'objective': return <Flag size={12} className="shrink-0" />;
      default: return <ShieldCheck size={12} className="shrink-0" />;
    }
  };

  // R1: Never auto-execute. Copy syntax clue to clipboard only.
  const handleCopyHint = (cmd: string) => {
    audioSynth.playKeystroke();
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(cmd).catch(() => {});
    }
    setCopiedCmd(cmd);
    setTimeout(() => {
      setCopiedCmd((prev) => (prev === cmd ? null : prev));
    }, 1800);
    addToast('Syntax Copied', `Copied "${cmd}" — type or paste in Terminal to run.`, 'info');
    setPopoverOpen(false);
  };

  return (
    <div
      ref={containerRef}
      className="bg-[#121215] border-b border-[#27272A] font-mono select-none text-xs z-20 relative"
      style={{ overflowWrap: 'anywhere' }}
    >
      {/* ROW 1: GOAL | Kill-Chain Breadcrumb | Host/User | KNOWNS | RISK (~38px) */}
      <div className="min-h-[38px] px-3 py-1 flex items-center justify-between gap-2.5 min-w-0">
        {/* Left Section: Goal & Breadcrumb */}
        <div className="flex items-center gap-2.5 flex-1 min-w-0 overflow-hidden">
          {/* Goal Chip */}
          <div
            className="flex items-center gap-1.5 min-w-0 shrink-0 max-w-[280px] lg:max-w-[440px] xl:max-w-[600px]"
            title={`GOAL: ${currentGoal}`}
          >
            <Compass size={14} className="text-[#F43F5E] shrink-0" />
            <span className="text-xs font-bold text-[#A1A1AA] uppercase shrink-0">GOAL:</span>
            <span className="font-semibold text-[#FAFAFA] truncate text-xs cursor-default">
              {currentGoal}
            </span>
          </div>

          <span className="text-[#3F3F46] hidden sm:inline shrink-0">|</span>

          {/* Kill-Chain Breadcrumb (Collapses gracefully when tight) */}
          <div className="flex items-center gap-1 min-w-0 shrink-0 overflow-hidden">
            {stages.map((stg, idx) => {
              const isCurrent = idx === currentStageIndex;
              const isDone = idx < currentStageIndex;
              const showText = !isTight || isCurrent;

              return (
                <React.Fragment key={stg.id}>
                  <div
                    className={`flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-xs font-bold transition-colors ${
                      isCurrent
                        ? 'bg-[#F43F5E] text-[#FAFAFA]'
                        : isDone
                        ? 'text-[#10B981] bg-[#18181B]'
                        : 'text-[#A1A1AA]'
                    }`}
                    title={`Stage ${idx + 1}: ${stg.label} (${stg.status})`}
                  >
                    {getStageIcon(stg.id, isDone)}
                    {showText && <span>{stg.label}</span>}
                  </div>
                  {idx < stages.length - 1 && (
                    <span className="text-[#3F3F46] text-xs shrink-0">&gt;</span>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Host & User */}
          <span className="text-xs text-[#A1A1AA] shrink-0 hidden xl:inline truncate">
            ACTIVE HOST: <strong className="text-[#FAFAFA]">{activeHost?.hostname ? activeHost.hostname.split('.')[0] : 'workstation'}</strong> (<strong className="text-[#10B981]">{currentUser}</strong>)
          </span>
        </div>

        {/* Right Section: Discoveries, Risk, Collapse Toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => {
              audioSynth.playKeystroke();
              setWorkspaceTab('loot');
            }}
            className="flex items-center gap-1.5 text-xs text-[#D4D4D8] hover:text-[#FAFAFA] shrink-0"
            title="Open Evidence Board (Discovered Facts)"
          >
            <Database size={13} className="shrink-0 text-[#38BDF8]" />
            <span>KNOWNS: <strong className="text-[#FAFAFA] tabular-nums">{operation.facts.length}</strong></span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0" title={`Overall OpSec Heat: ${heat}%`}>
            <span className="text-xs text-[#A1A1AA] uppercase hidden sm:inline">HEAT:</span>
            <Badge variant={riskBadgeVariant} size="sm">
              <span className="tabular-nums">{riskLabel} ({heat}%)</span>
            </Badge>
          </div>

          <button
            onClick={() => {
              audioSynth.playKeystroke();
              setCollapsed(prev => !prev);
            }}
            className="text-[#A1A1AA] hover:text-[#FAFAFA] p-1 rounded-sm hover:bg-[#18181B] transition-colors shrink-0"
            title={collapsed ? 'Expand Next Ideas & Controls' : 'Collapse Strip to One Line'}
            aria-label="Toggle Compass Strip"
          >
            {collapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
          </button>
        </div>
      </div>

      {/* ROW 2: NEXT IDEAS (Copy/Clue Only) + Hints / Give Up & Learn / Conclude / Abort (~38px) */}
      {!collapsed && (
        <div className="min-h-[38px] px-3 py-1 border-t border-[#27272A] flex items-center justify-between gap-2 min-w-0 bg-[#09090B]">
          {/* Left: Non-Executing Next Ideas Chips */}
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            <div className="flex items-center gap-1.5 shrink-0">
              <Lightbulb size={13} className="text-[#F59E0B] shrink-0" />
              <span className="text-xs font-bold text-[#F59E0B] uppercase shrink-0">NEXT IDEAS:</span>
            </div>

            <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
              {visibleChips.map((sug, i) => {
                const isCopied = copiedCmd === sug.cmd;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleCopyHint(sug.cmd)}
                    className="bg-[#121215] hover:bg-[#18181B] border border-[#27272A] hover:border-[#3F3F46] rounded-sm px-2 py-0.5 flex items-center gap-1.5 text-xs transition-colors shrink-0 max-w-[300px] text-left focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
                    title={`${sug.reason} — Click to copy syntax (manual terminal entry required)`}
                  >
                    {isCopied ? (
                      <Check size={12} className="text-[#10B981] shrink-0" />
                    ) : (
                      <Copy size={12} className="text-[#38BDF8] shrink-0" />
                    )}
                    <code className="text-[#FAFAFA] font-bold shrink-0 text-xs">{sug.cmd}</code>
                    <span className="text-[#A1A1AA] truncate text-xs hidden xl:inline flex-1 min-w-0">
                      — {sug.reason}
                    </span>
                  </button>
                );
              })}

              {/* +N More Popover Trigger */}
              {hasPopoverContent && (
                <button
                  type="button"
                  onClick={() => setPopoverOpen(prev => !prev)}
                  className="text-xs text-[#D4D4D8] hover:text-[#FAFAFA] px-2 py-0.5 border border-[#27272A] hover:border-[#3F3F46] rounded-sm bg-[#121215] shrink-0 font-semibold transition-colors focus:outline-none focus:ring-1 focus:ring-[#38BDF8] tabular-nums"
                  title="View additional concept hints and latest intel"
                >
                  +{overflowChips.length + (showLatestInPopover ? 1 : 0)} more
                </button>
              )}
            </div>

            {/* Latest Intel Ticker on very wide screens */}
            {!isTight && latestFact && (
              <button
                type="button"
                onClick={() => {
                  audioSynth.playKeystroke();
                  setWorkspaceTab('loot');
                }}
                className="hidden 2xl:flex max-w-[240px] items-center gap-1.5 text-xs text-[#A1A1AA] hover:text-[#FAFAFA] truncate shrink-0 ml-2"
                title={`Latest Intel: ${latestFact.label} (Click to open Evidence Board)`}
              >
                <Radio size={12} className="text-[#10B981] shrink-0" />
                <span className="text-xs uppercase shrink-0 text-[#A1A1AA]">Intel:</span>
                <span className="font-semibold text-[#D4D4D8] hover:text-[#10B981] truncate transition-colors">
                  {latestFact.label}
                </span>
              </button>
            )}
          </div>

          {/* Right: Guidance & Engagement Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenHelpLadder && (
              <button
                type="button"
                onClick={() => {
                  audioSynth.playKeystroke();
                  onOpenHelpLadder();
                }}
                className="px-2 py-0.5 rounded-sm bg-[#121215] hover:bg-[#18181B] border border-[#27272A] hover:border-[#38BDF8] text-[#38BDF8] text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap"
                title="Open Non-Executing Help Ladder (Ctrl+H)"
              >
                <LifeBuoy size={12} className="shrink-0" />
                <span>Hints (Ctrl+H)</span>
              </button>
            )}

            {onOpenWalkthrough && (
              <button
                type="button"
                onClick={() => {
                  audioSynth.playKeystroke();
                  onOpenWalkthrough();
                }}
                className="px-2 py-0.5 rounded-sm bg-[#F59E0B]/10 hover:bg-[#F59E0B]/20 border border-[#F59E0B]/50 text-[#F59E0B] text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap"
                title="Open Guided Interactive Walkthrough (marks engagement as walkthrough-assisted)"
              >
                <BookOpen size={12} className="shrink-0" />
                <span>Give Up &amp; Learn</span>
              </button>
            )}

            {onFinishOperation && (
              <button
                type="button"
                onClick={() => {
                  audioSynth.playCommandSubmit();
                  onFinishOperation();
                }}
                className={`px-2 py-0.5 rounded-sm text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap border ${
                  allCompleted
                    ? 'bg-[#10B981] text-[#09090B] border-[#10B981] hover:bg-[#10B981]/90'
                    : 'bg-[#121215] hover:bg-[#18181B] text-[#FAFAFA] border-[#27272A] hover:border-[#3F3F46]'
                }`}
                title="Conclude engagement and open Dual-Hat Debrief"
              >
                <Flag size={12} className="shrink-0" />
                <span>Conclude</span>
              </button>
            )}

            {onAbortOperation && (
              <button
                type="button"
                onClick={() => {
                  audioSynth.playKeystroke();
                  onAbortOperation();
                }}
                className="px-2 py-0.5 rounded-sm bg-[#F43F5E]/10 hover:bg-[#F43F5E]/20 border border-[#F43F5E]/40 text-[#F43F5E] text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap"
                title="Abort current Red Lab engagement"
              >
                <XCircle size={12} className="shrink-0" />
                <span>Abort</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Popover Menu for +N more & Latest Intel */}
      {popoverOpen && !collapsed && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/50"
            onClick={() => setPopoverOpen(false)}
          />
          <div className="absolute left-6 top-20 z-50 bg-[#121215] border border-[#3F3F46] rounded-md p-3 w-[380px] max-w-[90vw] space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#27272A]">
              <span className="text-xs font-bold text-[#D4D4D8] uppercase">SYNTAX HINTS (COPY ONLY)</span>
              <button
                type="button"
                onClick={() => setPopoverOpen(false)}
                className="text-[#A1A1AA] hover:text-[#FAFAFA] text-xs px-1"
                aria-label="Close Hints Popover"
              >
                ✕
              </button>
            </div>

            {overflowChips.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs text-[#A1A1AA] uppercase block">Click to copy syntax to clipboard:</span>
                {overflowChips.map((sug, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleCopyHint(sug.cmd)}
                    className="w-full bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] hover:border-[#3F3F46] rounded-sm p-2 text-left flex items-start gap-2 text-xs transition-colors"
                  >
                    <Copy size={12} className="text-[#38BDF8] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <code className="text-[#FAFAFA] font-bold block">{sug.cmd}</code>
                      <span className="text-[#A1A1AA] text-xs block">{sug.reason}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {showLatestInPopover && latestFact && (
              <div className="pt-2 border-t border-[#27272A]">
                <span className="text-xs text-[#A1A1AA] uppercase block mb-1">Latest Intel:</span>
                <button
                  type="button"
                  onClick={() => {
                    audioSynth.playKeystroke();
                    setWorkspaceTab('loot');
                    setPopoverOpen(false);
                  }}
                  className="w-full bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] rounded-sm p-2 text-left flex items-center gap-2 text-xs"
                >
                  <Radio size={13} className="text-[#10B981] shrink-0" />
                  <span className="text-[#FAFAFA] truncate font-medium">{latestFact.label}</span>
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
