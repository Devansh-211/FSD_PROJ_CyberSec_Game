// src/engine/__tests__/stage3c_social_elicitation.test.ts
// Stage 3C Verification: Social Elicitation, Async Replies & Groundwork Delivery (D10)

import { describe, it, expect, beforeEach } from 'vitest';
import { ElicitationEngine } from '../social/elicitationEngine';
import type { OperationState, SocialNPC } from '../types';

describe('Stage 3C: Social Elicitation & Groundwork Phishing (D10)', () => {
  let mockState: OperationState;
  let testNpc: SocialNPC;

  beforeEach(() => {
    ElicitationEngine.reset();

    testNpc = {
      id: 'npc_sarah_connor',
      name: 'Sarah Connor',
      role: 'IT Systems Administrator',
      department: 'IT Infrastructure',
      email: 'sconnor@cyberdyne.corp',
      technicalLiteracy: 7,
      stressLevel: 8,
      authorityBias: 6,
      stressors: ['Upcoming SOC2 Audit', 'Cloud Identity Migration']
    };

    mockState = {
      id: 'op_stage3c_test',
      profileId: 'prof_test',
      seed: 'seed_stage3c',
      title: 'Social Engineering Operation',
      clientName: 'AuditClient',
      targetCompany: 'Cyberdyne Systems',
      industry: 'Defense & Robotics',
      difficulty: 3,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: 900,
      hosts: {},
      facts: [],
      credentials: [],
      objectives: [],
      detection: {
        network: 0,
        host: 0,
        identity: 0,
        web: 0,
        email: 0,
        overall: 0,
        tier: 'green',
        burnedAssets: [],
        socFeed: []
      },
      activeHostId: 'host_workstation',
      currentDirectory: '/home/operator',
      npcs: [testNpc],
      evidenceLocker: []
    };
  });

  // -------------------------------------------------------------------------
  // 1. Research Phase & Dossier Knowledge Gaps
  // -------------------------------------------------------------------------
  it('creates an NPC dossier tracking trust, suspicion, known facts, and knowledge gaps', () => {
    const dossier = ElicitationEngine.getOrCreateDossier(testNpc, mockState);

    expect(dossier.npc.id).toBe(testNpc.id);
    expect(dossier.trust).toBeGreaterThan(15);
    expect(dossier.suspicion).toBeGreaterThan(5);
    expect(dossier.knownFacts.length).toBeGreaterThan(0);
    expect(dossier.knowledgeGaps.length).toBeGreaterThan(0);
    expect(dossier.fragments.length).toBe(3);
    expect(dossier.channelBurned).toBe(false);
  });

  // -------------------------------------------------------------------------
  // 2. Live Elicitation Forecast
  // -------------------------------------------------------------------------
  it('forecasts trust and suspicion deltas based on attached facts and intent', () => {
    // 1. Message with real pinned facts and rapport intent -> positive trust, lowered suspicion
    const goodForecast = ElicitationEngine.forecastInteraction(
      testNpc.id,
      {
        channel: 'chat',
        intent: 'build_rapport',
        tone: 'casual',
        messageText: 'Hey Sarah, saw you were heading up the SOC2 prep.',
        pinnedFacts: ['Upcoming SOC2 Audit', 'IT Infrastructure']
      },
      mockState
    );

    expect(goodForecast.projectedTrustChange).toBeGreaterThan(15);
    expect(goodForecast.projectedSuspicionChange).toBeLessThan(0);
    expect(goodForecast.reasons.some((r) => r.includes('real corporate fact'))).toBe(true);
    expect(goodForecast.riskLevel).toBe('low');

    // 2. Cold payload delivery with no facts -> severe suspicion spike
    const badForecast = ElicitationEngine.forecastInteraction(
      testNpc.id,
      {
        channel: 'email',
        intent: 'deliver_payload',
        tone: 'urgent',
        messageText: 'Click this link immediately to verify your credentials.',
        pinnedFacts: []
      },
      mockState
    );

    expect(badForecast.projectedSuspicionChange).toBeGreaterThan(30);
    expect(badForecast.riskLevel).toMatch(/elevated|critical/);
  });

  // -------------------------------------------------------------------------
  // 3. Asynchronous Delayed Replies & Fragment Flow to Evidence
  // -------------------------------------------------------------------------
  it('schedules an asynchronous delayed reply and flows disclosed fragments to Evidence', () => {
    const dossier = ElicitationEngine.getOrCreateDossier(testNpc, mockState);
    // Artificially prime trust to qualify for fragment disclosure
    dossier.trust = 45;
    dossier.suspicion = 10;

    const sendRes = ElicitationEngine.sendMessage(
      testNpc.id,
      {
        channel: 'chat',
        intent: 'gather_info',
        tone: 'technical',
        messageText: 'Hey Sarah, which ticketing tool are you using for the SOC2 sprint?',
        pinnedFacts: ['IT Infrastructure']
      },
      mockState
    );

    expect(sendRes.sentMessage).toBeDefined();
    expect(sendRes.pendingReply).toBeDefined();
    expect(sendRes.pendingReply?.scheduledDeliverySimSeconds).toBeGreaterThan(mockState.elapsedSeconds);

    // Advance time by 30 seconds -> Reply is still pending
    const tooSoon = ElicitationEngine.advanceTime(30, mockState);
    expect(tooSoon.length).toBe(0);

    // Advance time past scheduled delivery -> Reply arrives!
    const deliveryDelta = (sendRes.pendingReply!.scheduledDeliverySimSeconds - mockState.elapsedSeconds) + 10;
    const delivered = ElicitationEngine.advanceTime(deliveryDelta, mockState);

    expect(delivered.length).toBe(1);
    expect(delivered[0].sender).toBe('npc');

    // Disclosed fragment must now exist as a chat_transcript in Evidence Locker!
    expect(mockState.evidenceLocker?.length).toBe(1);
    const ev = mockState.evidenceLocker![0];
    expect(ev.type).toBe('chat_transcript');
    expect(ev.rawContent).toContain('Jira/Confluence');
    expect(ev.status).toBe('new'); // Player must still review and pin it!
  });

  // -------------------------------------------------------------------------
  // 4. Suspicion Model & SOC Report Race (Channel Burn)
  // -------------------------------------------------------------------------
  it('burns communication channel and raises SOC detection when suspicion exceeds threshold', () => {
    const dossier = ElicitationEngine.getOrCreateDossier(testNpc, mockState);
    dossier.suspicion = 65; // High initial suspicion

    // Sending an ungrounded high-pressure message pushes suspicion over 75
    const sendRes = ElicitationEngine.sendMessage(
      testNpc.id,
      {
        channel: 'email',
        intent: 'deliver_payload',
        tone: 'urgent',
        messageText: 'URGENT: Executive password reset required now!',
        pinnedFacts: []
      },
      mockState
    );

    expect(sendRes.channelBurned).toBe(true);
    expect(dossier.channelBurned).toBe(true);
    expect(mockState.detection.email).toBe(25);
    expect(dossier.conversationHistory.some((m) => m.text.includes('quarantined by enterprise mail hygiene'))).toBe(true);
  });

  // -------------------------------------------------------------------------
  // 5. Groundwork Phishing: Warmed-up vs Cold Delivery
  // -------------------------------------------------------------------------
  it('demonstrates warmed-up delivery succeeds while cold delivery fails and alerts SOC', () => {
    // 1. Cold Delivery test
    const coldNpc: SocialNPC = {
      ...testNpc,
      id: 'npc_cold_target',
      email: 'cold@cyberdyne.corp'
    };
    const coldRes = ElicitationEngine.evaluatePhishingDelivery(coldNpc.id, mockState);
    expect(coldRes.success).toBe(false);
    expect(coldRes.narrative).toContain('COLD PHISHING DETECTED');

    // 2. Warmed-up Delivery test (high trust, low suspicion, groundwork done)
    const warmNpc: SocialNPC = {
      ...testNpc,
      id: 'npc_warm_target',
      email: 'warm@cyberdyne.corp'
    };
    const warmDossier = ElicitationEngine.getOrCreateDossier(warmNpc, mockState);
    warmDossier.trust = 75;
    warmDossier.suspicion = 20;
    warmDossier.fragments[0].discovered = true;
    warmDossier.fragments[1].discovered = true;

    const warmRes = ElicitationEngine.evaluatePhishingDelivery(warmNpc.id, mockState);
    expect(warmRes.success).toBe(true);
    expect(warmRes.credentials).toBeDefined();
    expect(warmRes.credentials.username).toBe('warm');
    expect(warmRes.narrative).toContain('WARMED-UP PRETEXT SUCCEEDED');
  });

  // -------------------------------------------------------------------------
  // 6. Defender Post-Action Tips
  // -------------------------------------------------------------------------
  it('provides actionable defensive hygiene recommendations', () => {
    const tips = ElicitationEngine.getDefenderTips(testNpc.id, mockState);
    expect(tips.length).toBeGreaterThan(2);
    expect(tips.some((t) => t.includes('callback procedures'))).toBe(true);
    expect(tips.some((t) => t.includes('FIDO2'))).toBe(true);
  });
});
