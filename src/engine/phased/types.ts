// src/engine/phased/types.ts
// Phase definitions, interactive prompts, and workflow chain types (D8)

import type { OperationState, DiscoveredFact } from '../types';

export type PromptKind = 'yesno' | 'password' | 'choice';

export interface PromptDef {
  kind: PromptKind;
  text: string;
  defaultValue?: string;
  options?: string[];
  maskInput?: boolean;
}

export interface FailureModeDef {
  id: string;
  when: string; // condition predicate name or threshold
  message: string;
  teaches: string;
}

export interface PhaseDef {
  id: string;
  label: string;
  simDuration: number;            // sim seconds, scaled by rig/skills, seeded jitter
  stream: string[];               // timestamped output lines emitted during the phase
  prompt?: PromptDef;             // interactive input (fingerprint confirmation, password, etc)
  failureModes?: FailureModeDef[];
  partialResults?: string;        // facts/artifacts available if cancelled mid-phase
  canCancel: boolean;
  teachingNote?: string;          // annotation printed when Teach Mode is active
}

export interface PhasedCommandPlan {
  commandId: string;
  binary: string;
  args: string[];
  targetHostId?: string;
  targetIp?: string;
  phases: PhaseDef[];
  totalSimDuration: number;
  finalType: 'output' | 'success' | 'error';
  finalOutput: string;
  finalEvents?: Record<string, any>;
  onCompletionFact?: Partial<DiscoveredFact>;
}

export interface ActivePhasedExecution {
  id: string;
  plan: PhasedCommandPlan;
  currentPhaseIndex: number;
  phaseElapsedSimSeconds: number;
  totalElapsedSimSeconds: number;
  state: 'running' | 'awaiting_prompt' | 'paused' | 'cancelled' | 'completed' | 'failed';
  activePrompt?: PromptDef;
  streamLog: string[];
  bufferedLines: string[];
  isBackground: boolean;
  teachMode: boolean;
  cancelledAtSimSecond?: number;
  partialResultsEmitted: string[];
  failedAttemptsCount: number;
}

export type PhasedExecution = ActivePhasedExecution;

export interface WorkflowStep {
  id: string;
  name: string;
  command: string;
  purpose: string;
  whereThisFits: string;
  youNeedFirst: string[];
  educationalConcept: string;
}

export interface WorkflowChain {
  id: string;
  name: string;
  description: string;
  category: 'recon' | 'access' | 'pivot' | 'privesc' | 'exfil';
  steps: WorkflowStep[];
}
