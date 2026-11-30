// src/components/workspace/HelpLadderModal.tsx
// Non-Executing "I'm Stuck" Help Ladder Dialog; Rung 4 transitions cleanly to GiveUpWalkthroughModal

import React, { useState } from 'react';
import {
  LifeBuoy,
  X,
  Database,
  Compass,
  Terminal,
  BookOpen,
  Copy,
  Check
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { audioSynth } from '../../engine/audio';
import { useUIStore } from '../../store/uiStore';
import { OracleSolver } from '../../engine/oracle';
import type { OperationState } from '../../engine/types';

interface HelpLadderModalProps {
  operation: OperationState;
  onOpenWalkthrough: () => void;
  onClose: () => void;
}

export const HelpLadderModal: React.FC<HelpLadderModalProps> = ({
  operation,
  onOpenWalkthrough,
  onClose
}) => {
  const { setWorkspaceTab, addToast } = useUIStore();
  const [selectedRung, setSelectedRung] = useState<number>(1);
  const [copied, setCopied] = useState(false);

  const hosts = Object.values(operation.hosts);
  const entryHost = hosts[0];

  // Derive concept/syntax clue via OracleSolver with safe fallback
  const oracleStep = OracleSolver.nextOptimalStep(operation);
  const fallbackCmd = entryHost?.status === 'discovered'
    ? `nmap ${entryHost.ip}`
    : operation.facts.length === 0
    ? 'cat readme.txt'
    : 'sudo -l';
  const recommendedCmd = oracleStep.command || fallbackCmd;
  const activeGoal = operation.objectives.find(o => !o.isCompleted)?.description || 'All primary objectives completed.';

  const handleCopyClue = () => {
    audioSynth.playKeystroke();
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(recommendedCmd).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
    addToast('Syntax Copied', `Copied "${recommendedCmd}" to clipboard.`, 'info');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/85 backdrop-blur-sm font-mono select-none">
      <div className="w-full max-w-lg bg-[#121215] border border-[#27272A] rounded-md p-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#27272A] mb-4">
          <div className="flex items-center gap-2">
            <LifeBuoy size={18} className="text-[#38BDF8]" />
            <h3 className="font-bold text-[#FAFAFA] text-sm uppercase tracking-wider">
              TACTICAL ASSISTANCE // HELP LADDER
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#A1A1AA] hover:text-[#FAFAFA] p-1"
            aria-label="Close Help Ladder"
          >
            <X size={16} />
          </button>
        </div>

        <p className="text-xs text-[#D4D4D8] mb-4 leading-relaxed">
          Rungs 1–3 provide non-executing scaffolding so you can solve the step yourself. Need the full solution? Rung 4 opens the Interactive Walkthrough.
        </p>

        {/* 4 Rungs */}
        <div className="space-y-3 mb-5">
          {/* Rung 1 */}
          <div
            onClick={() => setSelectedRung(1)}
            className={`p-3 rounded-md border cursor-pointer transition-colors ${
              selectedRung === 1
                ? 'bg-[#18181B] border-[#38BDF8]'
                : 'bg-[#09090B] border-[#27272A] hover:border-[#3F3F46]'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-[#FAFAFA] flex items-center gap-2">
                <Database size={14} className="text-[#38BDF8]" />
                1. Review What You Know (Evidence Board)
              </span>
              <Badge variant="cyan" size="sm">ZERO PENALTY</Badge>
            </div>
            <p className="text-xs text-[#A1A1AA]">
              Inspect collected artifacts, discovered IPs, and stored credentials.
            </p>
            {selectedRung === 1 && (
              <div className="mt-3 pt-2 border-t border-[#27272A] flex justify-end">
                <Button
                  variant="cyan"
                  size="sm"
                  onClick={() => {
                    setWorkspaceTab('loot');
                    onClose();
                  }}
                >
                  OPEN EVIDENCE BOARD
                </Button>
              </div>
            )}
          </div>

          {/* Rung 2 */}
          <div
            onClick={() => setSelectedRung(2)}
            className={`p-3 rounded-md border cursor-pointer transition-colors ${
              selectedRung === 2
                ? 'bg-[#18181B] border-[#10B981]'
                : 'bg-[#09090B] border-[#27272A] hover:border-[#3F3F46]'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-[#FAFAFA] flex items-center gap-2">
                <Compass size={14} className="text-[#10B981]" />
                2. Clarify Current Objective
              </span>
              <Badge variant="green" size="sm">DIRECTION</Badge>
            </div>
            <p className="text-xs text-[#D4D4D8]">
              Active objective: <strong className="text-[#FAFAFA]">{activeGoal}</strong>
            </p>
          </div>

          {/* Rung 3 */}
          <div
            onClick={() => setSelectedRung(3)}
            className={`p-3 rounded-md border cursor-pointer transition-colors ${
              selectedRung === 3
                ? 'bg-[#18181B] border-[#F59E0B]'
                : 'bg-[#09090B] border-[#27272A] hover:border-[#3F3F46]'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-[#FAFAFA] flex items-center gap-2">
                <Terminal size={14} className="text-[#F59E0B]" />
                3. Concept &amp; Syntax Clue (Type Manually)
              </span>
              <Badge variant="amber" size="sm">SYNTAX CLUE</Badge>
            </div>
            <p className="text-xs text-[#D4D4D8] mb-2">
              {oracleStep.explanation}
            </p>
            <div className="bg-[#09090B] border border-[#27272A] rounded p-2 flex items-center justify-between gap-2">
              <code className="text-[#10B981] font-bold text-xs break-all">
                {recommendedCmd}
              </code>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopyClue();
                }}
                className="px-2 py-1 rounded bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] text-xs text-[#D4D4D8] hover:text-[#FAFAFA] flex items-center gap-1 shrink-0"
              >
                {copied ? <Check size={12} className="text-[#10B981]" /> : <Copy size={12} className="text-[#38BDF8]" />}
                <span>{copied ? 'Copied' : 'Copy Syntax'}</span>
              </button>
            </div>
          </div>

          {/* Rung 4: Transition to Give Up & Learn */}
          <div
            onClick={() => setSelectedRung(4)}
            className={`p-3 rounded-md border cursor-pointer transition-colors ${
              selectedRung === 4
                ? 'bg-[#18181B] border-[#F43F5E]'
                : 'bg-[#09090B] border-[#27272A] hover:border-[#3F3F46]'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-[#FAFAFA] flex items-center gap-2">
                <BookOpen size={14} className="text-[#F43F5E]" />
                4. Give Up &amp; Learn (Interactive Walkthrough)
              </span>
              <Badge variant="crimson" size="sm">ASSISTED</Badge>
            </div>
            <p className="text-xs text-[#D4D4D8]">
              Opens the guided step-by-step walkthrough with full reasoning and interactive step execution. Marks engagement as walkthrough-assisted.
            </p>
            {selectedRung === 4 && (
              <div className="mt-3 pt-2 border-t border-[#27272A] flex justify-end">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    audioSynth.playCommandSubmit();
                    onClose();
                    onOpenWalkthrough();
                  }}
                >
                  OPEN GIVE UP &amp; LEARN WALKTHROUGH
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-[#27272A] flex justify-between items-center text-xs text-[#A1A1AA]">
          <span>Shortcut: Press Ctrl+H anytime</span>
          <button
            type="button"
            onClick={onClose}
            className="text-[#D4D4D8] hover:text-[#FAFAFA] transition-colors font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
