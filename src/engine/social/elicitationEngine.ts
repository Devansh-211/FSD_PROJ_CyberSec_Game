// src/engine/social/elicitationEngine.ts
// Deterministic Social Elicitation, Offline NPC Modeling & Phishing Pipeline (D10)

import type { OperationState, SocialNPC } from '../types';
import type {
  ElicitationChannel,
  ElicitationIntent,
  ElicitationTone,
  KnowledgeFragment,
  ConversationMessage,
  PendingReply,
  NPCDossier,
  ComposerParams,
  ElicitationForecast
} from './types';
import { EvidenceEngine } from '../evidence/evidenceEngine';
import { eventBus } from '../eventBus';

export class ElicitationEngine {
  private static dossiers: Map<string, NPCDossier> = new Map();

  public static reset() {
    this.dossiers.clear();
  }

  /**
   * Retrieve or initialize an NPC dossier for an operation.
   */
  public static getOrCreateDossier(
    npc: SocialNPC,
    state: OperationState
  ): NPCDossier {
    const key = `${state.id}_${npc.id}`;
    if (this.dossiers.has(key)) {
      return this.dossiers.get(key)!;
    }

    // Default knowledge fragments based on role/department
    const fragments = this.generateFragmentsForRole(npc);

    const dossier: NPCDossier = {
      npc,
      trust: Math.round(20 + npc.authorityBias * 1.5),
      suspicion: Math.round(10 + npc.technicalLiteracy * 1.2),
      rapport: 15,
      workload: Math.min(10, Math.max(1, npc.stressLevel)),
      securityTraining: Math.min(10, Math.max(1, npc.technicalLiteracy)),
      scheduleStatus: npc.stressLevel > 7 ? 'busy' : 'available',
      knownFacts: [`Works in ${npc.department}`, `Role: ${npc.role}`, `Email: ${npc.email}`],
      knowledgeGaps: [
        'Internal IT ticketing and password reset policy',
        'Multi-factor authentication (MFA) provider and token procedures',
        'Executive meeting schedule and out-of-office dates',
        'Workstation naming conventions and host IP assignment'
      ],
      fragments,
      conversationHistory: [],
      pendingReplies: [],
      channelBurned: false
    };

    this.dossiers.set(key, dossier);
    return dossier;
  }

  /**
   * Forecast trust and suspicion deltas before sending (Live Elicitation Forecast).
   */
  public static forecastInteraction(
    npcId: string,
    params: ComposerParams,
    state: OperationState
  ): ElicitationForecast {
    const npc = state.npcs?.find((n) => n.id === npcId) || {
      id: npcId,
      name: 'Corporate Contact',
      role: 'Staff Member',
      department: 'Corporate',
      email: `${npcId}@target.corp`,
      technicalLiteracy: 5,
      stressLevel: 5,
      authorityBias: 5,
      stressors: []
    };

    const dossier = this.getOrCreateDossier(npc, state);
    const reasons: string[] = [];
    let trustDelta = 0;
    let suspicionDelta = 0;

    // 1. Facts Grounding Analysis
    if (params.pinnedFacts && params.pinnedFacts.length > 0) {
      trustDelta += params.pinnedFacts.length * 10;
      suspicionDelta -= params.pinnedFacts.length * 4;
      reasons.push(`Referencing ${params.pinnedFacts.length} real corporate fact(s) establishes legitimate workplace pretext (+${params.pinnedFacts.length * 10} trust).`);
    } else {
      suspicionDelta += 12;
      trustDelta -= 5;
      reasons.push('No verified facts or context pinned to message; request appears ungrounded (+12 suspicion).');
    }

    // 2. Channel & Intent Alignment
    if (params.intent === 'build_rapport') {
      trustDelta += 12;
      suspicionDelta -= 6;
      reasons.push('Building rapport slowly calms vigilance (-6 suspicion, +12 trust).');
    } else if (params.intent === 'deliver_payload') {
      if (dossier.trust < 55) {
        suspicionDelta += 35;
        trustDelta -= 15;
        reasons.push('Premature payload delivery! Delivering weaponized links before trust is established triggers security alarms (+35 suspicion).');
      } else {
        reasons.push('Warmed-up delivery: Solid rapport significantly lowers recipient verification checks.');
      }
    } else if (params.intent === 'gather_info') {
      if (dossier.trust < 35) {
        suspicionDelta += 18;
        reasons.push('Probing for internal system procedures without sufficient rapport raises red flags (+18 suspicion).');
      } else {
        trustDelta += 5;
        reasons.push('Target perceives your request as routine internal collaboration.');
      }
    }

    // 3. Tone and Authority Bias
    if (params.tone === 'urgent') {
      if (npc.stressLevel > 6) {
        trustDelta += 8;
        suspicionDelta += 10;
        reasons.push('Urgency pressures rushed target, but increases SOC reporting risk (+10 suspicion).');
      } else {
        suspicionDelta += 15;
        reasons.push('Unjustified urgency trips corporate security training instincts (+15 suspicion).');
      }
    }

    const projectedSusp = Math.max(0, Math.min(100, dossier.suspicion + suspicionDelta));
    let riskLevel: 'low' | 'moderate' | 'elevated' | 'critical' = 'low';
    if (projectedSusp >= 75) riskLevel = 'critical';
    else if (projectedSusp >= 50) riskLevel = 'elevated';
    else if (projectedSusp >= 30) riskLevel = 'moderate';

    return {
      projectedTrustChange: trustDelta,
      projectedSuspicionChange: suspicionDelta,
      reasons,
      riskLevel
    };
  }

  /**
   * Compose and send a message.
   * Generates a deterministic reply scheduled with an asynchronous sim-time delay (D10).
   */
  public static sendMessage(
    npcId: string,
    params: ComposerParams,
    state: OperationState
  ): { sentMessage: ConversationMessage; pendingReply?: PendingReply; channelBurned?: boolean } {
    const npc = state.npcs?.find((n) => n.id === npcId) || {
      id: npcId,
      name: 'Corporate Contact',
      role: 'Staff Member',
      department: 'Corporate',
      email: `${npcId}@target.corp`,
      technicalLiteracy: 5,
      stressLevel: 5,
      authorityBias: 5,
      stressors: []
    };

    const dossier = this.getOrCreateDossier(npc, state);

    if (dossier.channelBurned) {
      return {
        sentMessage: {
          id: `msg_err_${Date.now()}`,
          sender: 'operator',
          channel: params.channel,
          text: params.messageText,
          pinnedFactsUsed: params.pinnedFacts,
          simTimestamp: state.elapsedSeconds || 0
        },
        channelBurned: true
      };
    }

    // Calculate deltas from forecast
    const forecast = this.forecastInteraction(npcId, params, state);
    dossier.trust = Math.max(0, Math.min(100, dossier.trust + forecast.projectedTrustChange));
    dossier.suspicion = Math.max(0, Math.min(100, dossier.suspicion + forecast.projectedSuspicionChange));

    const sentMessage: ConversationMessage = {
      id: `msg_op_${Date.now()}`,
      sender: 'operator',
      channel: params.channel,
      intent: params.intent,
      tone: params.tone,
      text: params.messageText,
      pinnedFactsUsed: params.pinnedFacts,
      simTimestamp: state.elapsedSeconds || 0,
      trustDelta: forecast.projectedTrustChange,
      suspicionDelta: forecast.projectedSuspicionChange
    };

    dossier.conversationHistory.push(sentMessage);

    // Check for SOC report burn race (suspicion >= 75)
    if (dossier.suspicion >= 75) {
      dossier.channelBurned = true;
      if (state.detection) {
        state.detection.email = Math.min(100, (state.detection.email || 0) + 25);
        state.detection.overall = Math.max(state.detection.overall || 0, state.detection.email);
      }
      eventBus.emit({
        type: 'NOTIFICATION',
        title: 'SOC REPORT TRIGGERED',
        message: `${npc.name} identified suspicious pretext anomalies and reported the communication to the Information Security Operations Center. Channel burned.`,
        severity: 'error'
      });
      eventBus.emit({
        type: 'DETECTION_CHANGED',
        delta: 25,
        channel: 'email',
        reason: `Target employee ${npc.name} reported suspicious pretext to SOC`
      });

      const replyText = `[AUTOMATED NOTICE]: This message thread has been quarantined by enterprise mail hygiene rules for investigation. Ticket #SEC-9921 opened.`;
      const burnReply: ConversationMessage = {
        id: `msg_burn_${Date.now()}`,
        sender: 'npc',
        channel: params.channel,
        text: replyText,
        pinnedFactsUsed: [],
        simTimestamp: (state.elapsedSeconds || 0) + 10
      };
      dossier.conversationHistory.push(burnReply);
      return { sentMessage, channelBurned: true };
    }

    // Determine if an undisclosed fragment is revealed
    let revealedFragment: KnowledgeFragment | undefined;
    if (params.intent === 'gather_info' || params.intent === 'build_rapport') {
      const eligible = dossier.fragments.find(
        (f) => !f.discovered && dossier.trust >= f.disclosureThresholdTrust && dossier.suspicion <= f.maxSuspicionAllowed
      );
      if (eligible) {
        eligible.discovered = true;
        revealedFragment = eligible;
      }
    }

    // Compose NPC reply text deterministically
    const replyText = this.generateDeterministicReply(npc, dossier, params, revealedFragment);

    // Asynchronous delay: 60 - 240 sim seconds (scaled by workload)
    const delaySeconds = Math.round(60 + dossier.workload * 18);
    const scheduledDeliverySimSeconds = (state.elapsedSeconds || 0) + delaySeconds;

    const replyMessage: ConversationMessage = {
      id: `msg_npc_${Date.now()}`,
      sender: 'npc',
      channel: params.channel,
      text: replyText,
      pinnedFactsUsed: [],
      simTimestamp: scheduledDeliverySimSeconds,
      revealedFragment
    };

    const pendingReply: PendingReply = {
      id: `reply_${Date.now()}`,
      npcId: npc.id,
      channel: params.channel,
      scheduledDeliverySimSeconds,
      replyMessage
    };

    dossier.pendingReplies.push(pendingReply);

    return { sentMessage, pendingReply };
  }

  /**
   * Advance simulation time and deliver any ready asynchronous replies.
   */
  public static advanceTime(
    simSecondsDelta: number,
    state: OperationState
  ): ConversationMessage[] {
    const delivered: ConversationMessage[] = [];
    const currentSimSeconds = (state.elapsedSeconds || 0) + simSecondsDelta;

    for (const dossier of this.dossiers.values()) {
      const remaining: PendingReply[] = [];

      for (const pending of dossier.pendingReplies) {
        if (pending.scheduledDeliverySimSeconds <= currentSimSeconds) {
          dossier.conversationHistory.push(pending.replyMessage);
          delivered.push(pending.replyMessage);

          // If a fragment was disclosed, ingest transcript into Evidence Locker!
          if (pending.replyMessage.revealedFragment) {
            const frag = pending.replyMessage.revealedFragment;
            EvidenceEngine.ingestEvidence(
              {
                title: `Social Transcript: ${frag.label} (${dossier.npc.name})`,
                type: 'chat_transcript',
                sourceCommand: `social_${pending.channel}`,
                rawContent: `[Channel: ${pending.channel.toUpperCase()}]\n${dossier.npc.name} (${dossier.npc.email}):\n"${pending.replyMessage.text}"\n\nDISCLOSED FRAGMENT:\n${frag.label}: ${frag.factValue}`,
                tags: ['social', 'intel', 'elicitation']
              },
              state
            );
          }

          eventBus.emit({
            type: 'NOTIFICATION',
            title: `SOCIAL INTEL RECEIVED (${pending.channel.toUpperCase()})`,
            message: `New response received from ${dossier.npc.name}.`,
            severity: 'info'
          });
        } else {
          remaining.push(pending);
        }
      }

      dossier.pendingReplies = remaining;
    }

    return delivered;
  }

  /**
   * Final step: Phishing payload delivery evaluation.
   * Warmed-up deliveries succeed at high rates (>85%); cold deliveries fail and report (>70%).
   */
  public static evaluatePhishingDelivery(
    npcId: string,
    state: OperationState
  ): { success: boolean; score: number; credentials?: any; narrative: string } {
    const npc = state.npcs?.find((n) => n.id === npcId) || {
      id: npcId,
      name: 'Corporate Contact',
      role: 'Staff Member',
      department: 'Corporate',
      email: `${npcId}@target.corp`,
      technicalLiteracy: 5,
      stressLevel: 5,
      authorityBias: 5,
      stressors: []
    };

    const dossier = this.getOrCreateDossier(npc, state);

    if (dossier.channelBurned) {
      return {
        success: false,
        score: 0.1,
        narrative: `DELIVERY ABORTED: Communication channel was burned by a previous SOC alert.`
      };
    }

    // Groundwork factors: trust, suspicion, discovered fragments
    const trustFactor = dossier.trust / 100;
    const suspicionFactor = dossier.suspicion / 100;
    const groundworkCount = dossier.fragments.filter((f) => f.discovered).length;
    const groundworkBonus = groundworkCount * 0.15;

    const finalScore = trustFactor * 0.6 + groundworkBonus - suspicionFactor * 0.5;

    if (finalScore >= 0.55 && dossier.suspicion < 45) {
      // Warmed-up success!
      const cred = {
        username: dossier.npc.email.split('@')[0],
        password: `${dossier.npc.name.split(' ')[0]}Autumn2024!`,
        role: dossier.npc.department.toLowerCase().includes('it') ? 'admin' : 'user'
      };

      // Add credential to state
      if (!state.credentials) state.credentials = [];
      state.credentials.push({
        id: `cred_phish_${Date.now()}`,
        username: cred.username,
        password: cred.password,
        isCracked: true,
        role: cred.role as any
      });

      return {
        success: true,
        score: finalScore,
        credentials: cred,
        narrative: `WARMED-UP PRETEXT SUCCEEDED: Groundwork and established trust prevented target skepticism. ${dossier.npc.name} entered corporate SSO credentials into the credential harvester portal.`
      };
    } else {
      // Cold / suspicious failure -> triggers SOC report
      dossier.channelBurned = true;
      if (state.detection) {
        state.detection.email = Math.min(100, (state.detection.email || 0) + 20);
        state.detection.overall = Math.max(state.detection.overall || 0, state.detection.email);
      }
      eventBus.emit({
        type: 'DETECTION_CHANGED',
        delta: 20,
        channel: 'email',
        reason: `Cold phishing link sent to ${dossier.npc.name} without sufficient groundwork.`
      });

      return {
        success: false,
        score: Math.max(0.05, finalScore),
        narrative: `COLD PHISHING DETECTED: Lack of prior rapport or contextual grounding caused ${dossier.npc.name} to forward the unverified link to IT Security. Phishing campaign flagged.`
      };
    }
  }

  /**
   * Defender post-action advice and security hygiene takeaways.
   */
  public static getDefenderTips(npcId: string, state: OperationState): string[] {
    return [
      'Implement out-of-band callback procedures: Employees should verify unexpected requests via secondary phone/in-person channels.',
      'Enforce strict IT ticketing boundaries: IT teams must never ask users for passwords or bypass standard MFA push challenges.',
      'Educate on social elicitation tactics: Train personnel to recognize casual conversational probing regarding internal software versions and schedules.',
      'Use FIDO2 / WebAuthn hardware tokens: Hardware-backed MFA tokens cannot be intercepted by credential harvester reverse-proxies.'
    ];
  }

  // --- Internal helpers ---
  private static generateFragmentsForRole(npc: SocialNPC): KnowledgeFragment[] {
    return [
      {
        id: `frag_tools_${npc.id}`,
        key: 'internal_tools',
        label: 'Internal IT Stack & Ticketing Tool',
        factValue: `${npc.department} uses Jira/Confluence and SentinelOne EDR across workstations.`,
        disclosureThresholdTrust: 35,
        maxSuspicionAllowed: 40,
        discovered: false
      },
      {
        id: `frag_mfa_${npc.id}`,
        key: 'mfa_process',
        label: 'MFA Authentication & Token Reset Procedure',
        factValue: `Duo Push authentication enforced; IT Helpdesk requires manager approval for token bypass.`,
        disclosureThresholdTrust: 50,
        maxSuspicionAllowed: 35,
        discovered: false
      },
      {
        id: `frag_naming_${npc.id}`,
        key: 'naming_scheme',
        label: 'Corporate Host Naming Scheme',
        factValue: `Internal workstations use 'WS-<DEPT>-<ID>' on the 10.0.1.0/24 subnet.`,
        disclosureThresholdTrust: 65,
        maxSuspicionAllowed: 30,
        discovered: false
      }
    ];
  }

  private static generateDeterministicReply(
    npc: SocialNPC,
    dossier: NPCDossier,
    params: ComposerParams,
    revealedFragment?: KnowledgeFragment
  ): string {
    if (revealedFragment) {
      return `Hi,\n\nFollowing up on that: ${revealedFragment.factValue} Hope that clarifies what you needed. Let me know if anything else comes up.\n\nBest,\n${npc.name}`;
    }

    if (params.intent === 'build_rapport') {
      return `Hey! Good to hear from you. Things have been pretty hectic around ${npc.department} lately, but hanging in there. Talk soon!\n\n-${npc.name}`;
    }

    if (dossier.suspicion > 45) {
      return `Hello,\n\nI'm not entirely clear on who authorized this inquiry. Could you please route this request through our formal department ticketing queue?\n\nRegards,\n${npc.name}`;
    }

    return `Thanks for reaching out. I'm currently in meetings, but I'll review and follow up with you as soon as I can.\n\n-${npc.name}`;
  }
}
