// src/components/workspace/GiveUpWalkthroughModal.tsx
// Dedicated "Give Up & Learn // Interactive Walkthrough" Modal for both Red Lab and Blue Lab.

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Play,
  Shield,
  Terminal,
  X,
} from 'lucide-react';
import { OracleSolver, WalkthroughStep } from '../../engine/oracle';
import { useGameStore } from '../../store/gameStore';
import { useDefenseStore } from '../../store/defenseStore';

export interface GiveUpWalkthroughModalProps {
  isOpen: boolean;
  mode: 'red' | 'blue';
  onClose: () => void;
  onExecuteStep: (command: string) => void;
}

export const GiveUpWalkthroughModal: React.FC<GiveUpWalkthroughModalProps> = ({
  isOpen,
  mode,
  onClose,
  onExecuteStep,
}) => {
  const activeOperation = useGameStore((s) => s.activeOperation);
  const markRedAssisted = useGameStore((s) => s.markWalkthroughAssisted);

  const activeScenario = useDefenseStore((s) => s.activeScenario);
  const markBlueAssisted = useDefenseStore((s) => s.markWalkthroughAssisted);

  const alreadyAssisted =
    mode === 'red'
      ? Boolean(activeOperation?.walkthroughAssisted)
      : Boolean(activeScenario?.walkthroughAssisted);

  // Two-stage confirmation state: 1 = initial warning, 2 = final confirmation, 3 = revealed walkthrough
  const [stage, setStage] = useState<1 | 2 | 3>(alreadyAssisted ? 3 : 1);
  const [executedIds, setExecutedIds] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      setStage(alreadyAssisted ? 3 : 1);
    }
  }, [isOpen, alreadyAssisted, mode]);

  const steps: WalkthroughStep[] = useMemo(() => {
    if (mode === 'red') {
      return activeOperation ? OracleSolver.buildRedWalkthroughSteps(activeOperation) : [];
    }
    return activeScenario ? OracleSolver.buildBlueWalkthroughSteps(activeScenario) : [];
  }, [mode, activeOperation, activeScenario]);

  if (!isOpen) return null;

  const accentHex = mode === 'red' ? '#F43F5E' : '#38BDF8';
  const modeLabel = mode === 'red' ? 'RED LAB // OFFENSIVE WALKTHROUGH' : 'BLUE LAB // DEFENSIVE WALKTHROUGH';
  const engagementTitle =
    mode === 'red'
      ? activeOperation?.title || 'NO ACTIVE RED LAB OPERATION'
      : activeScenario?.title || 'NO ACTIVE BLUE LAB SCENARIO';

  const handleConfirmWalkthrough = () => {
    if (mode === 'red') {
      markRedAssisted();
    } else {
      markBlueAssisted();
    }
    setStage(3);
  };

  const handleRunStep = (step: WalkthroughStep) => {
    // Explicitly guarantee assisted flag is permanently marked upon executing any walkthrough step
    if (mode === 'red') {
      markRedAssisted();
    } else {
      markBlueAssisted();
    }
    onExecuteStep(step.command);
    setExecutedIds((prev) => (prev.includes(step.id) ? prev : [...prev, step.id]));
  };

  const firstUnfinishedIndex = steps.findIndex(
    (s) => !s.completed && !executedIds.includes(s.id)
  );
  const activeStepIndex = firstUnfinishedIndex === -1 ? Math.max(0, steps.length - 1) : firstUnfinishedIndex;
  const activeStep = steps[activeStepIndex];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/90 backdrop-blur-sm font-mono text-xs text-[#FAFAFA]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="give-up-walkthrough-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#121215] border border-[#3F3F46] rounded-md shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-[#18181B] border-b border-[#27272A] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen size={18} style={{ color: accentHex }} className="shrink-0" />
            <div className="min-w-0">
              <div
                id="give-up-walkthrough-title"
                className="text-sm font-bold tracking-wider uppercase text-[#FAFAFA] truncate"
              >
                GIVE UP &amp; LEARN // INTERACTIVE WALKTHROUGH
              </div>
              <div className="text-xs text-[#A1A1AA] truncate">
                <span style={{ color: accentHex }} className="font-semibold">
                  {modeLabel}
                </span>
                {' · '}
                <span>{engagementTitle}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close walkthrough modal"
            className="p-1.5 rounded bg-[#121215] border border-[#27272A] text-[#D4D4D8] hover:text-[#FAFAFA] hover:border-[#3F3F46] transition-colors shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {stage === 1 && (
            <div className="bg-[#18181B] border border-[#F59E0B]/50 rounded-md p-5 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle size={20} className="text-[#F59E0B] shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-[#FAFAFA] uppercase tracking-wide">
                    Stage 1 of 2: Guided Walkthrough Disclosure
                  </h3>
                  <p className="text-xs text-[#D4D4D8] leading-relaxed">
                    Entering <strong className="text-[#FAFAFA]">Give Up &amp; Learn</strong> will reveal the complete
                    expected methodology, tactical reasoning, MITRE concepts, and exact commands for this engagement,
                    alongside step-by-step <strong className="text-[#FAFAFA]">Run Step</strong> controls.
                  </p>
                  <p className="text-xs text-[#F59E0B] leading-relaxed">
                    Your engagement debrief will honestly record this session as{' '}
                    <strong>Walkthrough-Assisted</strong> rather than independent completion.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#27272A]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded bg-[#121215] border border-[#3F3F46] text-xs font-semibold text-[#D4D4D8] hover:text-[#FAFAFA] transition-colors"
                >
                  Keep Trying Independently
                </button>
                <button
                  type="button"
                  onClick={() => setStage(2)}
                  className="px-4 py-2 rounded bg-[#F59E0B] text-[#09090B] text-xs font-bold hover:opacity-90 transition-opacity flex items-center gap-1.5"
                >
                  <span>I Understand — Continue</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}

          {stage === 2 && (
            <div className="bg-[#18181B] border border-[#3F3F46] rounded-md p-5 space-y-4">
              <div className="flex items-start gap-3">
                <Shield size={20} style={{ color: accentHex }} className="shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-[#FAFAFA] uppercase tracking-wide">
                    Stage 2 of 2: Confirm Guided Walkthrough Mode
                  </h3>
                  <p className="text-xs text-[#D4D4D8] leading-relaxed">
                    Confirm that you want to unlock the full step-by-step solution and mark this engagement as{' '}
                    <span className="text-[#FAFAFA] font-semibold">Walkthrough-Assisted</span>. You will still be
                    able to inspect every command&apos;s output in your terminal and review why each step works.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#27272A]">
                <button
                  type="button"
                  onClick={() => setStage(1)}
                  className="px-3.5 py-2 rounded bg-[#121215] border border-[#3F3F46] text-xs font-semibold text-[#D4D4D8] hover:text-[#FAFAFA] transition-colors"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleConfirmWalkthrough}
                  style={{ backgroundColor: accentHex }}
                  className="px-4 py-2 rounded text-[#09090B] text-xs font-bold hover:opacity-90 transition-opacity flex items-center gap-1.5"
                >
                  <BookOpen size={14} />
                  <span>Confirm &amp; Reveal Walkthrough</span>
                </button>
              </div>
            </div>
          )}

          {stage === 3 && (
            <>
              {steps.length === 0 ? (
                <div className="bg-[#18181B] border border-[#27272A] rounded-md p-6 text-center space-y-2">
                  <p className="text-sm font-bold text-[#FAFAFA]">No Active Engagement Found</p>
                  <p className="text-xs text-[#A1A1AA]">
                    Deploy a mission or defense scenario from MISSIONS before launching the interactive walkthrough.
                  </p>
                </div>
              ) : (
                <>
                  {/* Active Step Overview ("What Was Expected" + Reasoning + MITRE) */}
                  {activeStep && (
                    <div className="bg-[#18181B] border border-[#3F3F46] rounded-md p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#27272A]">
                        <div className="flex items-center gap-2">
                          <span
                            className="px-2 py-0.5 rounded text-xs font-bold text-[#09090B]"
                            style={{ backgroundColor: accentHex }}
                          >
                            CURRENT FOCUS · STEP {activeStep.stepNumber}/{steps.length}
                          </span>
                          <span className="text-xs font-bold text-[#FAFAFA]">{activeStep.title}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-[#121215] border border-[#27272A] text-xs text-[#D4D4D8]">
                          {activeStep.mitreConcept}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="bg-[#121215] border border-[#27272A] rounded p-3 space-y-1">
                          <div className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                            What Was Expected
                          </div>
                          <p className="text-xs text-[#D4D4D8] leading-relaxed">
                            {activeStep.whatWasExpected}
                          </p>
                        </div>
                        <div className="bg-[#121215] border border-[#27272A] rounded p-3 space-y-1">
                          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: accentHex }}>
                            Tactical Reasoning
                          </div>
                          <p className="text-xs text-[#D4D4D8] leading-relaxed">
                            {activeStep.reasoning}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Ordered Step List */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                      <span className="font-bold uppercase tracking-wider text-[#FAFAFA]">
                        Ordered Solution Steps ({steps.length})
                      </span>
                      <span className="text-[#10B981]">
                        {steps.filter((s) => s.completed || executedIds.includes(s.id)).length} / {steps.length} Completed
                      </span>
                    </div>

                    {steps.map((step, idx) => {
                      const isDone = Boolean(step.completed || executedIds.includes(step.id));
                      const isCurrent = idx === activeStepIndex && !isDone;

                      return (
                        <div
                          key={step.id}
                          className={`rounded-md border p-4 space-y-2.5 transition-colors ${
                            isDone
                              ? 'bg-[#121215] border-[#10B981]/50'
                              : isCurrent
                              ? 'bg-[#18181B] border-[#3F3F46]'
                              : 'bg-[#121215] border-[#27272A]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {isDone ? (
                                <CheckCircle2 size={16} className="text-[#10B981] shrink-0" />
                              ) : (
                                <Terminal size={16} style={{ color: accentHex }} className="shrink-0" />
                              )}
                              <span className="text-xs font-bold text-[#FAFAFA]">
                                {step.stepNumber}. {step.title}
                              </span>
                            </div>

                            <span className="px-2 py-0.5 rounded bg-[#09090B] border border-[#27272A] text-xs text-[#A1A1AA]">
                              {step.mitreConcept}
                            </span>
                          </div>

                          <p className="text-xs text-[#D4D4D8] leading-relaxed">
                            <strong className="text-[#FAFAFA]">Expected:</strong> {step.whatWasExpected}
                          </p>
                          <p className="text-xs text-[#A1A1AA] leading-relaxed">
                            <strong className="text-[#D4D4D8]">Reasoning:</strong> {step.reasoning}
                          </p>

                          {/* Command + Run Step button (ONLY permitted here per R1/R2) */}
                          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#09090B] border border-[#27272A] rounded p-2.5">
                            <code className="text-xs font-bold text-[#FAFAFA] break-all">
                              $ {step.command}
                            </code>
                            <button
                              type="button"
                              onClick={() => handleRunStep(step)}
                              style={{
                                backgroundColor: isDone ? '#18181B' : accentHex,
                                color: isDone ? '#FAFAFA' : '#09090B',
                              }}
                              className="px-3 py-1.5 rounded border border-[#3F3F46] text-xs font-bold flex items-center gap-1.5 hover:opacity-90 transition-opacity shrink-0"
                            >
                              <Play size={13} />
                              <span>Run Step: {step.command}</span>
                            </button>
                          </div>

                          {/* Why This Worked takeaway */}
                          <div className="bg-[#18181B] border border-[#27272A] rounded p-2.5 text-xs text-[#10B981] leading-relaxed">
                            <strong className="text-[#FAFAFA]">Why This Worked:</strong> {step.whyItWorked}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#18181B] border-t border-[#27272A] flex items-center justify-between text-xs text-[#A1A1AA] shrink-0">
          <span>
            Status:{' '}
            <strong className={alreadyAssisted || stage === 3 ? 'text-[#F59E0B]' : 'text-[#10B981]'}>
              {alreadyAssisted || stage === 3 ? 'Walkthrough-Assisted' : 'Independent Attempt'}
            </strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-[#121215] border border-[#3F3F46] text-xs font-semibold text-[#FAFAFA] hover:bg-[#27272A] transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
