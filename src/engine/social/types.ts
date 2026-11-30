// src/engine/social/types.ts
// Social Elicitation, Dossier & Deterministic NPC Conversation domain types (D10)

import type { SocialNPC } from '../types';

export type ElicitationChannel = 'email' | 'chat' | 'phone';
export type ElicitationIntent = 'build_rapport' | 'gather_info' | 'request_action' | 'deliver_payload' | 'close';
export type ElicitationTone = 'formal' | 'casual' | 'urgent' | 'technical';

export interface KnowledgeFragment {
  id: string;
  key: string; // e.g. 'mfa_process', 'internal_tools', 'naming_scheme', 'vendor_name', 'admin_schedule', 'password_habits'
  label: string;
  factValue: string;
  disclosureThresholdTrust: number; // e.g. 45
  maxSuspicionAllowed: number;       // e.g. 60
  discovered: boolean;
}

export interface ConversationMessage {
  id: string;
  sender: 'operator' | 'npc';
  channel: ElicitationChannel;
  intent?: ElicitationIntent;
  tone?: ElicitationTone;
  text: string;
  pinnedFactsUsed: string[];
  simTimestamp: number;
  trustDelta?: number;
  suspicionDelta?: number;
  revealedFragment?: KnowledgeFragment;
}

export interface PendingReply {
  id: string;
  npcId: string;
  channel: ElicitationChannel;
  scheduledDeliverySimSeconds: number;
  replyMessage: ConversationMessage;
}

export interface NPCDossier {
  npc: SocialNPC;
  trust: number;            // 0 - 100
  suspicion: number;        // 0 - 100
  rapport: number;          // 0 - 100
  workload: number;         // 1 - 10
  securityTraining: number; // 1 - 10
  scheduleStatus: 'available' | 'busy' | 'in_meeting' | 'away';
  knownFacts: string[];     // IDs or labels of facts known about NPC
  knowledgeGaps: string[];  // Known unknowns
  fragments: KnowledgeFragment[];
  conversationHistory: ConversationMessage[];
  pendingReplies: PendingReply[];
  channelBurned: boolean;
}

export interface ComposerParams {
  channel: ElicitationChannel;
  intent: ElicitationIntent;
  tone: ElicitationTone;
  messageText: string;
  pinnedFacts: string[];
  targetFragmentKey?: string;
}

export interface ElicitationForecast {
  projectedTrustChange: number;
  projectedSuspicionChange: number;
  reasons: string[];
  riskLevel: 'low' | 'moderate' | 'elevated' | 'critical';
}
