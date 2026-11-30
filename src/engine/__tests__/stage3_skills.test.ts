// src/engine/__tests__/stage3_skills.test.ts
// Stage 3 Verification Test Suite: Skills That Really Work (D4)

import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../../db/database';
import { useProfileStore } from '../../store/profileStore';
import { useRigStore } from '../../store/rigStore';
import { useSkillTreeStore } from '../../store/skillTreeStore';
import { SKILL_TREE_V2, LEGACY_SKILL_MODIFIERS } from '../../data/skills/branches';
import { getActiveCapabilities, invalidateCapabilitiesCache } from '../modifiers/capabilities';
import { computeCapabilities } from '../modifiers/modifierEngine';
import { DEFAULT_T1_RIG } from '../modifiers/modifierAdapters';
import { CommandRouter } from '../commandRouter';
import { CrackEngine } from '../rig/crackEngine';
import { OperationState, Credential } from '../types';

describe('Stage 3 - Skills That Really Work (D4)', () => {
  const dummyState: OperationState = {
    id: 'op_skills_test',
    profileId: 'prof_test',
    seed: 'SKILL-TEST-SEED',
    title: 'SKILL TEST ENGAGEMENT',
    clientName: 'Testing Client',
    targetCompany: 'Target Corp',
    industry: 'Technology',
    difficulty: 2,
    status: 'active',
    startedAt: new Date().toISOString(),
    elapsedSeconds: 0,
    parTimeSeconds: 600,
    activeHostId: 'host_workstation',
    currentDirectory: '/home/operator',
    detection: {
      network: 0,
      host: 0,
      identity: 0,
      web: 0,
      email: 0,
      overall: 0,
      tier: 'green',
      burnedAssets: [],
      socFeed: [],
    },
    hosts: {
      host_workstation: {
        id: 'host_workstation',
        hostname: 'operator.workstation',
        ip: '10.0.0.5',
        os: 'Linux',
        subnet: '10.0.0.0/24',
        status: 'compromised',
        compromiseLevel: 'user',
        isPivoted: false,
        services: [
          { port: 22, name: 'ssh', version: 'OpenSSH 8.9p1', banner: 'SSH-2.0-OpenSSH', protocol: 'tcp', state: 'open' },
          { port: 80, name: 'http', version: 'nginx 1.18.0', banner: 'nginx', protocol: 'tcp', state: 'open' },
        ],
      },
    },
    facts: [],
    credentials: [],
    objectives: [],
  };

  beforeEach(async () => {
    await db.profiles.clear();
    invalidateCapabilitiesCache();

    useRigStore.setState({
      rig: { ...DEFAULT_T1_RIG },
      inventory: [],
      wallet: { credits: 2000, rep: 10, shadowCredits: 0, notoriety: 0 },
      currentTier: 1,
      isPhantomRig: false,
    });

    const testProfile = {
      id: 'prof_test',
      handle: 'operator',
      avatar: 'default',
      rank: 'Junior Operator' as const,
      credits: 2000,
      xp: 500,
      rep: 10,
      unlockedSkills: ['recon_efficient'],
      arsenal: [],
      lastPlayed: new Date().toISOString(),
      hasSeenSafetyNotice: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await db.profiles.put(testProfile);
    useProfileStore.setState({ currentProfile: testProfile });

    useSkillTreeStore.setState({
      unlockedNodeIds: ['recon_efficient'],
      skillPoints: 5,
      respecCount: 0,
    });
  });

  it('proves every skill in SKILL_TREE_V2 contains valid metadata and typed modifiers', () => {
    expect(SKILL_TREE_V2.length).toBeGreaterThanOrEqual(10);

    for (const node of SKILL_TREE_V2) {
      expect(node.id).toBeDefined();
      expect(node.name.length).toBeGreaterThan(0);
      expect(node.branch).toBeDefined();
      expect(node.costPoints).toBeGreaterThanOrEqual(1);
      expect(node.modifiers.length).toBeGreaterThanOrEqual(1);

      // Verify each modifier has valid target, op, and value
      for (const mod of node.modifiers) {
        expect(mod.id).toBeDefined();
        expect(mod.target).toBeDefined();
        expect(['add', 'mult', 'min', 'max', 'set']).toContain(mod.op);
        expect(typeof mod.value).toBe('number');
      }
    }
  });

  it('verifies Recon branch skills accelerate nmap scan speed, reduce noise, and emit terminal telemetry tags', () => {
    // 1. Base scan with only starter skill
    const capsBase = getActiveCapabilities();
    expect(capsBase.scanSpeed).toBe(1.15); // Efficient Recon baseline

    const resBase = CommandRouter.execute('nmap 10.0.0.5', dummyState, 'operator', [], capsBase);
    expect(resBase.output).toContain('[*] [skill: Efficient Recon] scan throughput +15%');
    expect(resBase.events?.heatDelta).toBe(12);

    // 2. Add Quiet Scanner (-20% noise on nmap)
    const quietMod = SKILL_TREE_V2.find(n => n.id === 'recon_quiet_scanner')!;
    const capsQuiet = computeCapabilities({
      modifiers: [...quietMod.modifiers],
    });
    expect(capsQuiet.commandOverrides['nmap']?.noiseMult).toBe(0.80);

    const resQuiet = CommandRouter.execute('nmap 10.0.0.5', dummyState, 'operator', [], capsQuiet);
    expect(resQuiet.events?.heatDelta).toBe(10); // 12 * 0.80 = 9.6 -> 10
    expect(resQuiet.output).toContain('[*] [skill: Quiet Scanner] noise -20%');

    // 3. Keystone: Asynchronous Blitz (+50% scan speed, +35% noise)
    const blitzMod = SKILL_TREE_V2.find(n => n.id === 'recon_keystone_blitz')!;
    const capsBlitz = computeCapabilities({
      modifiers: [...blitzMod.modifiers],
    });
    expect(capsBlitz.scanSpeed).toBe(1.50);
    expect(capsBlitz.noiseMult).toBe(1.35);

    const resBlitz = CommandRouter.execute('nmap 10.0.0.5', dummyState, 'operator', [], capsBlitz);
    expect(resBlitz.output).toContain('[*] [skill: Asynchronous Blitz] scan speed +50%, detection heat +35%');
    expect(resBlitz.events?.heatDelta).toBe(16); // 12 * 1.35 = 16.2 -> 16
  });

  it('verifies Identity branch accelerates password cracking duration and expands session slots', () => {
    const testCred: Credential = {
      id: 'cred_test_pwd',
      username: 'corp_user',
      password: 'password',
      hash: '5f4dcc3b5aa765d61d8327deb882cf99',
      hashType: 'ntlm',
      isCracked: false,
      role: 'user',
    };

    // 1. Without Rule Crafting (crackRate = 1.0)
    const t1NoSkill = CrackEngine.calculateCrackJob({
      hashMode: 1000,
      hashName: 'NTLM',
      targetCred: testCred,
      wordlist: 'rockyou.txt',
      hasRules: false,
      crackRate: 1.0,
      caps: computeCapabilities({ modifiers: [] }),
    });
    expect(t1NoSkill.simDuration).toBe(30);

    // 2. With Rule Crafting (+25% crack speed -> crackRate = 1.25)
    const ruleSkill = SKILL_TREE_V2.find(n => n.id === 'identity_rule_crafting')!;
    const capsRule = computeCapabilities({ modifiers: [...ruleSkill.modifiers] });
    expect(capsRule.crackRate).toBe(1.25);

    const t1WithSkill = CrackEngine.calculateCrackJob({
      hashMode: 1000,
      hashName: 'NTLM',
      targetCred: testCred,
      wordlist: 'rockyou.txt',
      hasRules: false,
      crackRate: capsRule.crackRate,
      caps: capsRule,
    });
    expect(t1WithSkill.simDuration).toBe(24); // 30 / 1.25 = 24s
    expect(t1WithSkill.simDuration).toBeLessThan(t1NoSkill.simDuration);

    // 3. Lean Tooling (+1 terminal session)
    const leanSkill = SKILL_TREE_V2.find(n => n.id === 'identity_lean_tooling')!;
    const capsLean = computeCapabilities({ modifiers: [...leanSkill.modifiers] });
    expect(capsLean.maxSessions).toBe(2); // 1 baseline + 1 = 2
  });

  it('verifies Network branch Living off the Land reduces host noise and annotates host commands', () => {
    const lotlSkill = SKILL_TREE_V2.find(n => n.id === 'network_lotl')!;
    const capsLotl = computeCapabilities({ modifiers: [...lotlSkill.modifiers] });
    expect(capsLotl.noiseMult).toBe(0.90);

    const resLotl = CommandRouter.execute('whoami', dummyState, 'operator', [], capsLotl);
    expect(resLotl.output).toContain('[*] [skill: Living off the Land] host detection footprint -10%');

    // Ghost tunneling
    const ghostSkill = SKILL_TREE_V2.find(n => n.id === 'network_keystone_ghost')!;
    const capsGhost = computeCapabilities({ modifiers: [...ghostSkill.modifiers] });
    expect(capsGhost.proxyHops).toBe(2);
    expect(capsGhost.noiseMult).toBe(0.80);

    const resGhost = CommandRouter.execute('cat /etc/passwd', dummyState, 'operator', [], capsGhost);
    expect(resGhost.output).toContain('[*] [skill: Ghost Tunneling] multi-hop proxy cloaking active (-20% noise)');
  });

  it('verifies Social, Code, and Web branch skills boost success bonus, hint discounts, and parameter fuzzing', () => {
    // Social Graph Reader (+20% success bonus)
    const socialSkill = SKILL_TREE_V2.find(n => n.id === 'social_graph_reader')!;
    const capsSocial = computeCapabilities({ modifiers: [...socialSkill.modifiers] });
    expect(capsSocial.successBonus).toBe(20);

    // Code Clean Hands (+25% hint discount)
    const codeSkill = SKILL_TREE_V2.find(n => n.id === 'code_clean_hands')!;
    const capsCode = computeCapabilities({ modifiers: [...codeSkill.modifiers] });
    expect(capsCode.hintDiscount).toBe(25);

    // Web Parameter Tamperer (+15% success bonus and curl annotation)
    const webSkill = SKILL_TREE_V2.find(n => n.id === 'web_parameter_tamper')!;
    const capsWeb = computeCapabilities({ modifiers: [...webSkill.modifiers] });
    expect(capsWeb.successBonus).toBe(15);

    const resWeb = CommandRouter.execute('curl http://10.0.0.5', dummyState, 'operator', [], capsWeb);
    expect(resWeb.output).toContain('[*] [skill: Parameter Tamperer] automated parameter tampering active');
  });

  it('verifies legacy skill catalog backward compatibility through LEGACY_SKILL_MODIFIERS', () => {
    const legacyMods = [
      ...LEGACY_SKILL_MODIFIERS['recon_passive'],
      ...LEGACY_SKILL_MODIFIERS['stealth_proxies'],
      ...LEGACY_SKILL_MODIFIERS['wordlist_expansion'],
    ];

    const capsLegacy = computeCapabilities({ modifiers: legacyMods });
    expect(capsLegacy.scanSpeed).toBe(1.15);
    expect(capsLegacy.scanPortCap).toBe(200); // 100 baseline + 100
    expect(capsLegacy.noiseMult).toBe(0.75); // -25% noise
    expect(capsLegacy.crackRate).toBe(1.30); // +30% crack rate
    expect(capsLegacy.wordlistSize).toBe(60_000); // 10_000 baseline + 50_000
  });

  it('verifies respec resets skills, refunds points, and restores clean hardware capabilities', async () => {
    const unlockRes = await useSkillTreeStore.getState().unlockNode('recon_quiet_scanner');
    expect(unlockRes.success).toBe(true);

    const capsBeforeRespec = getActiveCapabilities();
    expect(capsBeforeRespec.commandOverrides['nmap']?.noiseMult).toBe(0.80);

    // Execute respec
    const respecRes = await useSkillTreeStore.getState().respecSkills();
    expect(respecRes.success).toBe(true);
    expect(respecRes.refundedPoints).toBeGreaterThanOrEqual(1);

    const capsAfterRespec = getActiveCapabilities();
    // After respec with no skills, scanSpeed returns to 1.0 baseline
    expect(capsAfterRespec.scanSpeed).toBe(1.0);
    expect(capsAfterRespec.commandOverrides['nmap']).toBeUndefined();
  });
});
