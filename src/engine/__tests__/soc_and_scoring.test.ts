// src/engine/__tests__/soc_and_scoring.test.ts
import { describe, it, expect } from 'vitest';
import { SOCEngine } from '../socEngine';
import { ScoringEngine } from '../scoring';
import { DetectionState, OperationState } from '../types';

describe('SOCEngine & Detection Heat Model', () => {
  it('correctly calculates weighted overall detection heat', () => {
    const detection: DetectionState = {
      network: 40,  // 40 * 0.25 = 10
      host: 20,     // 20 * 0.25 = 5
      identity: 30, // 30 * 0.20 = 6
      web: 50,      // 50 * 0.20 = 10
      email: 0,     // 0 * 0.10 = 0
      overall: 0,
      tier: 'green',
      burnedAssets: [],
      socFeed: [],
    };

    const overall = SOCEngine.calculateOverall(detection);
    expect(overall).toBe(31); // 10 + 5 + 6 + 10 = 31
    expect(SOCEngine.getTier(overall)).toBe('passive');
  });

  it('triggers burn tier when detection reaches 100', () => {
    expect(SOCEngine.getTier(100)).toBe('burn');
    expect(SOCEngine.getTier(75)).toBe('active');
    expect(SOCEngine.getTier(45)).toBe('investigating');
    expect(SOCEngine.getTier(20)).toBe('passive');
  });

  it('applies passive decay correctly', () => {
    const detection: DetectionState = {
      network: 20,
      host: 15,
      identity: 10,
      web: 5,
      email: 0,
      overall: 15,
      tier: 'green',
      burnedAssets: [],
      socFeed: [],
    };

    const decayed = SOCEngine.applyDecay(detection);
    expect(decayed.network).toBe(17);
    expect(decayed.host).toBe(12);
    expect(decayed.identity).toBe(7);
  });

  it('executes counterplay actions to mitigate heat', () => {
    const detection: DetectionState = {
      network: 50,
      host: 40,
      identity: 30,
      web: 10,
      email: 25,
      overall: 38,
      tier: 'green',
      burnedAssets: [],
      socFeed: [],
    };

    // 1. VPN Hop
    const vpnHop = SOCEngine.executeCounterplay(detection, 'vpn_hop');
    expect(vpnHop.next.network).toBe(30);
    expect(vpnHop.cost).toBe(50);

    // 2. Proxy Chain
    const proxyChain = SOCEngine.executeCounterplay(detection, 'proxy_chain');
    expect(proxyChain.next.network).toBe(40);
    expect(proxyChain.cost).toBe(30);

    // 3. Burner Domain
    const burnerDomain = SOCEngine.executeCounterplay(detection, 'burner_domain');
    expect(burnerDomain.next.email).toBe(5);
    expect(burnerDomain.cost).toBe(100);

    // 4. Log Purge — Clean execution (roll >= 0.30)
    const logPurgeClean = SOCEngine.executeCounterplay(detection, 'purge_logs', 0.8);
    expect(logPurgeClean.next.host).toBe(15);
    expect(logPurgeClean.cost).toBe(0);
    expect(logPurgeClean.detected).toBe(false);

    // 5. Log Purge — Detected by EDR (roll < 0.30)
    const logPurgeDetected = SOCEngine.executeCounterplay(detection, 'purge_logs', 0.1);
    expect(logPurgeDetected.next.host).toBe(55);
    expect(logPurgeDetected.detected).toBe(true);
    expect(logPurgeDetected.next.socFeed.length).toBeGreaterThan(0);

    // 6. LOLBin Evasion
    const lolbin = SOCEngine.executeCounterplay(detection, 'lolbin_evasion');
    expect(lolbin.next.host).toBe(30);
    expect(lolbin.cost).toBe(0);

    // 7. Business Hours Timing
    const waitTiming = SOCEngine.executeCounterplay(detection, 'wait_timing');
    expect(waitTiming.next.identity).toBe(15);
    expect(waitTiming.cost).toBe(0);
    expect(waitTiming.timeAdvanceSeconds).toBe(60);
  });
});

describe('ScoringEngine', () => {
  it('awards PHANTOM grade for flawless stealth and 100% objectives', () => {
    const state: OperationState = {
      id: 'op_test',
      profileId: 'prof_test',
      seed: 'SEED',
      title: 'Test Op',
      clientName: 'Client',
      targetCompany: 'Target Corp',
      industry: 'Tech',
      difficulty: 2,
      status: 'completed',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 300,
      parTimeSeconds: 600,
      hosts: {},
      facts: [
        { id: '1', key: '1', label: '1', value: '1', discoveredAt: 1, category: 'network' },
        { id: '2', key: '2', label: '2', value: '2', discoveredAt: 2, category: 'credential' },
        { id: '3', key: '3', label: '3', value: '3', discoveredAt: 3, category: 'service' },
        { id: '4', key: '4', label: '4', value: '4', discoveredAt: 4, category: 'intel' },
      ],
      credentials: [],
      objectives: [
        { id: '1', description: 'Recon', isCompleted: true, isCrownJewel: false, category: 'recon', xpReward: 100, creditReward: 100 },
        { id: '2', description: 'Crown', isCompleted: true, isCrownJewel: true, category: 'exfil', xpReward: 500, creditReward: 500 },
      ],
      detection: {
        network: 10,
        host: 5,
        identity: 0,
        web: 0,
        email: 0,
        overall: 10,
        tier: 'green',
        burnedAssets: [],
        socFeed: [],
      },
      activeHostId: 'gw',
      currentDirectory: '/root',
    };

    const result = ScoringEngine.calculate(state);
    expect(result.grade).toBe('PHANTOM');
    expect(result.totalScore).toBeGreaterThanOrEqual(9000);
    expect(result.categories.objectives.score).toBe(5000);
  });
});
