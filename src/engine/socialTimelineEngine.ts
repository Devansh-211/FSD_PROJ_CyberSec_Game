// src/engine/socialTimelineEngine.ts
// Staged Phishing Timeline state machine with NPC schedule and report race physics (D3)

import { SocialNPC, PhishingCampaignRequest, PhishingPretext, PRETEXT_TEMPLATES } from './socialEngine';
import { SeededRandom } from './prng';

export type PhishingStage = 'sent' | 'delivered' | 'opened' | 'clicked' | 'captured' | 'reported';

export interface PhishingTimelineEvent {
  stage: PhishingStage;
  simTimestamp: number;
  message: string;
}

export interface PhishingTimelineState {
  id: string;
  targetNpcId: string;
  targetNpcName: string;
  pretextId: string;
  pretextTitle: string;
  spoofedSender: string;
  currentStage: PhishingStage;
  stageProgress: number; // 0 - 100% within current stage
  totalSimElapsed: number;
  isComplete: boolean;
  isSuccess: boolean;
  outcomeNarrative: string;
  eventsLog: PhishingTimelineEvent[];
  harvestedCredentials?: { username: string; password: string; role: string };
  heatDelta: number;
  reportProbability: number;
  isReported: boolean;
  stageDurations: {
    deliverySeconds: number;
    openSeconds: number;
    clickOrReportSeconds: number;
    captureSeconds: number;
  };
}

export class SocialTimelineEngine {
  public static createTimeline(
    npc: SocialNPC,
    campaign: PhishingCampaignRequest,
    arsenal: string[] = [],
    initialSimTime: number = 0,
    personalizationBoost: number = 0
  ): PhishingTimelineState {
    const pretext = PRETEXT_TEMPLATES.find(p => p.id === campaign.pretextId) || PRETEXT_TEMPLATES[0];
    const rng = new SeededRandom(`${campaign.targetNpcId}_${campaign.pretextId}_${initialSimTime}`);

    // Evaluation factors
    const basePersonalization = Math.min(1.0, campaign.personalizationTags.length * 0.35 + personalizationBoost);
    const pretextMatch = npc.department.toLowerCase() === pretext.recommendedDepartment.toLowerCase() ? 1.0 : 0.4;
    const urgencyAppropriate = (pretext.urgencyLevel / 10) * 0.8;
    const authorityMatch = (pretext.authorityLevel / 10) * (npc.authorityBias / 10);
    const stressVulnerability = (npc.stressLevel / 10) * 0.4;
    const techDefense = (npc.technicalLiteracy / 10) * 0.6;

    const targetDomain = npc.email.split('@')[1] || 'target.corp';
    const isInternalExact = campaign.spoofedSender.endsWith(`@${targetDomain}`);
    const domainTrust = isInternalExact ? 0.3 : -0.15;

    const payloadRisk = campaign.weaponization === 'installer_dropper' ? 0.35 : 0.05;

    // Report probability: target employee reports email to SOC
    const rawReportProb = (techDefense * 0.8 + payloadRisk + (isInternalExact ? 0 : 0.25)) - (stressVulnerability + urgencyAppropriate * 0.3);
    const reportProbability = Math.max(0.05, Math.min(0.90, rawReportProb));

    // Success score
    const successScore = (basePersonalization * 0.35) + (pretextMatch * 0.25) + (authorityMatch * 0.2) + (stressVulnerability * 0.2) + domainTrust - (techDefense * 0.3);
    const willReport = rng.next() < reportProbability && successScore < 0.65;
    const isSuccess = !willReport && successScore >= 0.50;

    // Seeded stage durations (in sim seconds)
    // Delivery: 5 - 15s
    const deliverySeconds = Math.round(5 + rng.next() * 10);
    // Open delay: affected by stress and authority (15 - 45s)
    const openSeconds = Math.round(15 + (10 - npc.stressLevel) * 2 + rng.next() * 10);
    // Click / Report delay: 20 - 60s
    const clickOrReportSeconds = Math.round(20 + npc.technicalLiteracy * 3 + rng.next() * 15);
    // Capture delay: 10 - 25s
    const captureSeconds = Math.round(10 + rng.next() * 15);

    const initialEvents: PhishingTimelineEvent[] = [
      {
        stage: 'sent',
        simTimestamp: initialSimTime,
        message: `Spearphishing payload dispatched to ${npc.email} from spoofed header <${campaign.spoofedSender}>.`,
      }
    ];

    let outcomeNarrative = '';
    let harvestedCredentials: { username: string; password: string; role: string } | undefined;
    let heatDelta = 6;

    if (willReport) {
      outcomeNarrative = `TARGET DETECTED MALICIOUS PRETEXT: ${npc.name} observed suspicious indicators in the spoofed headers and flagged the message to the corporate SOC. The domain has quarantined the link.`;
      heatDelta = 22; // High heat penalty
    } else if (isSuccess) {
      outcomeNarrative = `CREDENTIALS HARVESTED: ${npc.name} authenticated against the cloned corporate SSO portal. Token and cleartext credentials extracted.`;
      harvestedCredentials = {
        username: npc.email.split('@')[0],
        password: `${npc.name.replace(/\s+/g, '')}2026!`,
        role: npc.role.toLowerCase().includes('admin') || npc.role.toLowerCase().includes('cio') ? 'admin' : 'user',
      };
      heatDelta = 8;
    } else {
      outcomeNarrative = `PRETEXT IGNORED: ${npc.name} archived or deleted the message without interacting with the weaponized payload.`;
      heatDelta = 4;
    }

    return {
      id: `phish_${Date.now()}_${rng.next().toString(36).substring(2, 6)}`,
      targetNpcId: npc.id,
      targetNpcName: npc.name,
      pretextId: pretext.id,
      pretextTitle: pretext.name,
      spoofedSender: campaign.spoofedSender,
      currentStage: 'sent',
      stageProgress: 0,
      totalSimElapsed: 0,
      isComplete: false,
      isSuccess,
      outcomeNarrative,
      eventsLog: initialEvents,
      harvestedCredentials,
      heatDelta,
      reportProbability,
      isReported: willReport,
      stageDurations: {
        deliverySeconds,
        openSeconds,
        clickOrReportSeconds,
        captureSeconds,
      },
    };
  }

  /**
   * Advances the timeline state by deltaSimSeconds
   */
  public static tick(
    timeline: PhishingTimelineState,
    deltaSimSeconds: number,
    currentSimClockTime: number
  ): PhishingTimelineState {
    if (timeline.isComplete || deltaSimSeconds <= 0) {
      return timeline;
    }

    const updated = { ...timeline };
    updated.totalSimElapsed += deltaSimSeconds;

    const { deliverySeconds, openSeconds, clickOrReportSeconds, captureSeconds } = updated.stageDurations;

    // Stage progression logic (cascades cleanly across any time-step)
    if (updated.currentStage === 'sent' && updated.totalSimElapsed >= deliverySeconds) {
      updated.currentStage = 'delivered';
      updated.eventsLog.push({
        stage: 'delivered',
        simTimestamp: currentSimClockTime,
        message: `Email accepted by target MTA [Exchange Online / Office 365]. SPF/DKIM validation bypassed.`,
      });
    }

    if (updated.currentStage === 'delivered') {
      const stageElapsed = updated.totalSimElapsed - deliverySeconds;
      if (stageElapsed >= openSeconds) {
        updated.currentStage = 'opened';
        updated.eventsLog.push({
          stage: 'opened',
          simTimestamp: currentSimClockTime,
          message: `Target ${updated.targetNpcName} opened email in Outlook client. 1x1 tracking pixel retrieved.`,
        });
      }
    }

    if (updated.currentStage === 'opened') {
      const stageElapsed = updated.totalSimElapsed - (deliverySeconds + openSeconds);
      if (stageElapsed >= clickOrReportSeconds) {
        if (updated.isReported) {
          updated.currentStage = 'reported';
          updated.isComplete = true;
          updated.eventsLog.push({
            stage: 'reported',
            simTimestamp: currentSimClockTime,
            message: `[ALERT] ${updated.targetNpcName} flagged the email as suspicious! Incident response alerted; C2 domain blocked.`,
          });
        } else {
          updated.currentStage = 'clicked';
          updated.eventsLog.push({
            stage: 'clicked',
            simTimestamp: currentSimClockTime,
            message: `Target ${updated.targetNpcName} clicked weaponized link. Redirected to credential harvesting clone.`,
          });
        }
      }
    }

    if (updated.currentStage === 'clicked') {
      const stageElapsed = updated.totalSimElapsed - (deliverySeconds + openSeconds + clickOrReportSeconds);
      if (stageElapsed >= captureSeconds) {
        updated.currentStage = 'captured';
        updated.isComplete = true;
        updated.eventsLog.push({
          stage: 'captured',
          simTimestamp: currentSimClockTime,
          message: `[SUCCESS] SSO authentication token and password captured for ${updated.targetNpcName}!`,
        });
      }
    }

    // Compute progress % within active stage
    let currentStageTarget = deliverySeconds;
    let currentStageElapsed = updated.totalSimElapsed;
    if (updated.currentStage === 'delivered') {
      currentStageTarget = openSeconds;
      currentStageElapsed = updated.totalSimElapsed - deliverySeconds;
    } else if (updated.currentStage === 'opened') {
      currentStageTarget = clickOrReportSeconds;
      currentStageElapsed = updated.totalSimElapsed - (deliverySeconds + openSeconds);
    } else if (updated.currentStage === 'clicked') {
      currentStageTarget = captureSeconds;
      currentStageElapsed = updated.totalSimElapsed - (deliverySeconds + openSeconds + clickOrReportSeconds);
    }

    updated.stageProgress = Math.min(100, Math.round((currentStageElapsed / Math.max(1, currentStageTarget)) * 100));

    return updated;
  }
}
