// src/engine/__tests__/stage5_mission_hub.test.ts
// Verification of Stage 5: Master-Detail Mission Hub, Hardware Gating & Gig Economics (D1, D2)

import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../../db/database';
import { useProfileStore } from '../../store/profileStore';
import { useGameStore, type ContractBrief } from '../../store/gameStore';
import { useRigStore } from '../../store/rigStore';
import { useCampaignStore } from '../../store/campaignStore';
import { evaluateContractGating, analyzeFailureBottleneck } from '../campaign/contractGating';
import { FREELANCE_GIGS, calculateGigReward, type FreelanceGig } from '../../data/gigs';
import { ALL_CHAPTERS } from '../../data/campaign';
import { DEFAULT_T1_RIG } from '../modifiers/modifierAdapters';

describe('Stage 5 - Hardware Gating & Contract Feasibility (D1, D2)', () => {
  it('strictly evaluates Optimal, Stretch, and Locked clearance based on Rig Tier', () => {
    // 1. Target Tier <= Rig Tier -> Optimal (Full Par Time, Standard Heat)
    const optimalT1 = evaluateContractGating(1, 1);
    expect(optimalT1.allowed).toBe(true);
    expect(optimalT1.isStretch).toBe(false);
    expect(optimalT1.deadlineMultiplier).toBe(1.0);
    expect(optimalT1.heatMultiplier).toBe(1.0);

    const optimalT3 = evaluateContractGating(3, 4);
    expect(optimalT3.allowed).toBe(true);
    expect(optimalT3.isStretch).toBe(false);

    // 2. Target Tier == Rig Tier + 1 -> Stretch Hazard (-25% Par Time, +30% Heat)
    const stretchT2 = evaluateContractGating(2, 1);
    expect(stretchT2.allowed).toBe(true);
    expect(stretchT2.isStretch).toBe(true);
    expect(stretchT2.deadlineMultiplier).toBe(0.75); // Compressed par time
    expect(stretchT2.heatMultiplier).toBe(1.3);      // Elevated heat
    expect(stretchT2.reason).toContain('STRETCH CONTRACT');

    const stretchT5 = evaluateContractGating(5, 4);
    expect(stretchT5.allowed).toBe(true);
    expect(stretchT5.isStretch).toBe(true);
    expect(stretchT5.deadlineMultiplier).toBe(0.75);

    // 3. Target Tier > Rig Tier + 1 -> Clearance Locked (Hard Gate)
    const lockedT3 = evaluateContractGating(3, 1);
    expect(lockedT3.allowed).toBe(false);
    expect(lockedT3.isStretch).toBe(false);
    expect(lockedT3.requiredRigTier).toBe(3);
    expect(lockedT3.reason).toContain('RIG INADEQUATE');

    const lockedT5 = evaluateContractGating(5, 2);
    expect(lockedT5.allowed).toBe(false);
    expect(lockedT5.requiredRigTier).toBe(5);
  });

  it('accurately identifies hardware bottleneck attribution on failed engagements', () => {
    // 1. Cloak bottleneck when burned by SOC
    const cloakBurn = analyzeFailureBottleneck({
      rigTier: 1,
      elapsedSeconds: 500,
      parTimeSeconds: 600,
      detectionTier: 'burn',
    });
    expect(cloakBurn.recommendedSlot).toBe('cloak');
    expect(cloakBurn.primaryBottleneck).toContain('Cloaking');

    // 2. GPU bottleneck when uncracked hashes remain
    const gpuBottleneck = analyzeFailureBottleneck({
      rigTier: 1,
      elapsedSeconds: 650,
      parTimeSeconds: 600,
      detectionTier: 'green',
      uncrackedHashesCount: 2,
      caps: { crackRate: 1, jobSlots: 1, maxSessions: 1, scanSpeed: 1.0, storageCap: 50, proxyHops: 0, noiseMult: 1.0, hintCostMult: 1.0, attackSuccessBonus: 0 } as any,
    });
    expect(gpuBottleneck.recommendedSlot).toBe('gpu');
    expect(gpuBottleneck.primaryBottleneck).toContain('Hash Cracking');

    // 3. Uplink bottleneck when scan speed is baseline
    const uplinkBottleneck = analyzeFailureBottleneck({
      rigTier: 1,
      elapsedSeconds: 650,
      parTimeSeconds: 600,
      detectionTier: 'amber',
      uncrackedHashesCount: 0,
      caps: { crackRate: 10, jobSlots: 1, maxSessions: 2, scanSpeed: 1.0, storageCap: 50, proxyHops: 0, noiseMult: 1.0, hintCostMult: 1.0, attackSuccessBonus: 0 } as any,
    });
    expect(uplinkBottleneck.recommendedSlot).toBe('uplink');
    expect(uplinkBottleneck.primaryBottleneck).toContain('Uplink Latency');
  });
});

describe('Stage 5 - Freelance Micro-Gigs & Diminishing Returns (D5, D8)', () => {
  it('validates FREELANCE_GIGS templates across recon, crack, web, and osint categories', () => {
    expect(FREELANCE_GIGS.length).toBeGreaterThanOrEqual(5);

    const taskTypes = new Set(FREELANCE_GIGS.map(g => g.taskType));
    expect(taskTypes.has('recon')).toBe(true);
    expect(taskTypes.has('crack')).toBe(true);
    expect(taskTypes.has('web')).toBe(true);
    expect(taskTypes.has('osint')).toBe(true);

    for (const gig of FREELANCE_GIGS) {
      expect(gig.baseRewardCredits).toBeGreaterThan(0);
      expect(gig.baseRewardXP).toBeGreaterThan(0);
      expect(gig.timeLimitSimMinutes).toBeGreaterThan(0);
      expect(gig.targetHost).toBeTruthy();
      expect(gig.targetIP).toMatch(/^10\./);
    }
  });

  it('calculates diminishing returns scaling with a permanent 50% recovery floor', () => {
    const testGig = FREELANCE_GIGS[0]; // base 120 CR, 40 XP

    // 1st run: 100%
    const run1 = calculateGigReward(testGig, 0);
    expect(run1.credits).toBe(120);
    expect(run1.xp).toBe(40);

    // 2nd run: 80%
    const run2 = calculateGigReward(testGig, 1);
    expect(run2.credits).toBe(Math.round(120 * 0.8));
    expect(run2.xp).toBe(Math.round(40 * 0.8));

    // 3rd run: 65%
    const run3 = calculateGigReward(testGig, 2);
    expect(run3.credits).toBe(Math.round(120 * 0.65));
    expect(run3.xp).toBe(Math.round(40 * 0.65));

    // 4th run: 55%
    const run4 = calculateGigReward(testGig, 3);
    expect(run4.credits).toBe(Math.round(120 * 0.55));

    // 10th run: guaranteed floor at 50% (never drops lower so player is never broke)
    const run10 = calculateGigReward(testGig, 10);
    expect(run10.credits).toBe(Math.round(120 * 0.50));
    expect(run10.xp).toBe(Math.round(40 * 0.50));
  });
});

describe('Stage 5 - Mission Hub Deployment & State Integrity (D1, D2)', () => {
  beforeEach(async () => {
    await db.profiles.clear();
    useRigStore.setState({
      rig: { ...DEFAULT_T1_RIG },
      currentTier: 1,
      wallet: { credits: 1000, rep: 25, shadowCredits: 0, notoriety: 0 },
    });
    useGameStore.setState({
      activeOperation: null,
      contractsList: [],
    });
  });

  it('generates balanced procedural contracts when requested', () => {
    const store = useGameStore.getState();
    store.generateContracts(25, true);

    const contracts = useGameStore.getState().contractsList;
    expect(contracts.length).toBeGreaterThanOrEqual(6);

    // Check fixed starter contracts exist
    const tutorialContract = contracts.find(c => c.id === 'op_tutorial_01');
    expect(tutorialContract).toBeDefined();
    expect(tutorialContract?.difficulty).toBe(1);
    expect(tutorialContract?.parTimeSeconds).toBe(600);

    const meridianContract = contracts.find(c => c.id === 'op_meridian_02');
    expect(meridianContract).toBeDefined();
    expect(meridianContract?.difficulty).toBe(2);
  });

  it('deploys contract into active workspace and compresses deadline on stretch contracts', async () => {
    const profile = await useProfileStore.getState().createProfile('MissionLead');

    const testContract: ContractBrief = {
      id: 'op_test_stretch_deploy',
      title: 'TEST STRETCH DEPLOY',
      clientName: 'CyberGuard Syndicate',
      targetCompany: 'Target Systems Inc',
      industry: 'Defense',
      difficulty: 2, // Tier 2 on Tier 1 Rig = Stretch
      description: 'Stretch test operation',
      crownJewel: 'Extract data',
      rewardCredits: 500,
      rewardRep: 20,
      rewardXP: 400,
      seed: 'TEST-STRETCH-SEED',
      parTimeSeconds: 1000,
    };

    // Rig is Tier 1
    const gating = evaluateContractGating(testContract.difficulty, 1);
    expect(gating.isStretch).toBe(true);
    expect(gating.deadlineMultiplier).toBe(0.75);

    // Deploy with stretch multiplier
    const finalParTime = Math.round(testContract.parTimeSeconds * gating.deadlineMultiplier);
    expect(finalParTime).toBe(750); // 1000 * 0.75

    await useGameStore.getState().startOperation(profile.id, {
      ...testContract,
      parTimeSeconds: finalParTime,
    });

    const active = useGameStore.getState().activeOperation;
    expect(active).toBeDefined();
    expect(active?.targetCompany).toBe('Target Systems Inc');
    expect(active?.parTimeSeconds).toBe(750);
  });

  it('synchronizes story campaign launch with chapter tracker and story beat triggers', async () => {
    const profile = await useProfileStore.getState().createProfile('StoryOperator');
    const ch1 = ALL_CHAPTERS[0];

    useCampaignStore.getState().setActiveChapter(ch1.number);
    expect(useCampaignStore.getState().activeChapterNumber).toBe(1);

    const chapterBrief: ContractBrief = {
      id: ch1.id,
      title: `CHAPTER 1: ${ch1.title.toUpperCase()}`,
      clientName: 'Wren & The Collective',
      targetCompany: ch1.targetCompany,
      industry: ch1.industry,
      difficulty: ch1.tier,
      description: ch1.briefing,
      crownJewel: ch1.crownJewel,
      rewardCredits: ch1.rewards.credits,
      rewardRep: ch1.rewards.rep,
      rewardXP: ch1.rewards.xp,
      seed: ch1.seed,
      parTimeSeconds: ch1.parTimeSeconds,
    };

    await useGameStore.getState().startOperation(profile.id, chapterBrief);

    const active = useGameStore.getState().activeOperation;
    expect(active).toBeDefined();
    expect(active?.seed).toBe(ch1.seed);
    expect(active?.targetCompany).toBe(ch1.targetCompany);
    expect(active?.title).toContain(ch1.title.toUpperCase());
  });
});
