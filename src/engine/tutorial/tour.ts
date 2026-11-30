// src/engine/tutorial/tour.ts
// Workspace Guided Tour with Action-Gated Progress Checks (D11)

import type { OperationState } from '../types';

export interface TourStep {
  id: string;
  order: number;
  title: string;
  targetPane: 'terminal' | 'graph' | 'evidence' | 'social' | 'soc' | 'compass';
  description: string;
  actionRequirement: string;
  gateCheck: (state: OperationState) => boolean;
  educationalConcept: string;
}

export const WORKSPACE_TOUR_STEPS: TourStep[] = [
  {
    id: 'tour_terminal',
    order: 1,
    title: 'Command Terminal & Phased Processes',
    targetPane: 'terminal',
    description: 'Execute realistic multi-phase commands with streaming telemetry, interactive host-key and password prompts.',
    actionRequirement: 'Execute an initial reconnaissance command (e.g. nmap or whois)',
    gateCheck: (state) => Object.values(state.hosts).some((h) => h.services.length > 0) || state.elapsedSeconds > 0,
    educationalConcept: 'Commands are asynchronous multi-phase processes rather than instant one-shot queries.'
  },
  {
    id: 'tour_evidence',
    order: 2,
    title: 'Evidence Locker & Knowledge Extraction',
    targetPane: 'evidence',
    description: 'Triage raw loot artifacts, identify hash algorithms, and manually pin verified facts to your Case Board.',
    actionRequirement: 'Review an evidence artifact and pin at least one fact to the Case Board',
    gateCheck: (state) =>
      (state.evidenceLocker?.some((e) => e.status === 'reviewed' || e.status === 'used') ?? false) &&
      state.facts.length > 0,
    educationalConcept: 'Facts do not appear automatically; human analyst extraction verifies evidence chain-of-custody.'
  },
  {
    id: 'tour_social',
    order: 3,
    title: 'Social Elicitation & Groundwork Pretexting',
    targetPane: 'social',
    description: 'Converse with corporate contacts, build rapport, discover knowledge fragments, and prepare warmed-up access.',
    actionRequirement: 'Engage with an NPC contact to discover a knowledge fragment or review a chat transcript',
    gateCheck: (state) =>
      (state.evidenceLocker?.some((e) => e.type === 'chat_transcript') ?? false) ||
      (state.npcs?.length ?? 0) > 0,
    educationalConcept: 'Groundwork and established trust dramatically lower recipient suspicion and reporting risk.'
  },
  {
    id: 'tour_compass',
    order: 4,
    title: 'Mission Compass & Tactical Assistance',
    targetPane: 'compass',
    description: 'Follow the 6-stage Kill Chain and utilize the 4-rung Help Ladder whenever you need guidance.',
    actionRequirement: 'Inspect active kill chain phase and current objective',
    gateCheck: (state) => state.objectives.length > 0,
    educationalConcept: 'Kill-chain alignment guides strategic red team methodology.'
  }
];

export class WorkspaceTourEngine {
  private static currentStepIndex = 0;

  public static getStep(index: number): TourStep | undefined {
    return WORKSPACE_TOUR_STEPS[index];
  }

  public static getCurrentStep(): TourStep {
    return WORKSPACE_TOUR_STEPS[this.currentStepIndex] || WORKSPACE_TOUR_STEPS[0];
  }

  public static canAdvance(state: OperationState): boolean {
    const current = this.getCurrentStep();
    return current ? current.gateCheck(state) : false;
  }

  public static advance(state: OperationState): { advanced: boolean; nextStep?: TourStep } {
    if (this.canAdvance(state)) {
      this.currentStepIndex = Math.min(WORKSPACE_TOUR_STEPS.length - 1, this.currentStepIndex + 1);
      return { advanced: true, nextStep: this.getCurrentStep() };
    }
    return { advanced: false, nextStep: this.getCurrentStep() };
  }

  public static reset() {
    this.currentStepIndex = 0;
  }
}
