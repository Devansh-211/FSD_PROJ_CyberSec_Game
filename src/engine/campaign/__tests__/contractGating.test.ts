// src/engine/campaign/__tests__/contractGating.test.ts
import { describe, it, expect } from 'vitest';
import {
  evaluateContractGating,
  analyzeFailureBottleneck,
} from '../contractGating';
import { computeCapabilities } from '../../modifiers/modifierEngine';

describe('Contract Hardware Gating (Stage 3)', () => {
  it('allows contracts at or below player rig tier without hazard penalty', () => {
    // Player on T2 Rig attempting T1 contract
    const resultT1 = evaluateContractGating(1, 2);
    expect(resultT1.allowed).toBe(true);
    expect(resultT1.isStretch).toBe(false);
    expect(resultT1.deadlineMultiplier).toBe(1.0);
    expect(resultT1.heatMultiplier).toBe(1.0);

    // Player on T2 Rig attempting T2 contract
    const resultT2 = evaluateContractGating(2, 2);
    expect(resultT2.allowed).toBe(true);
    expect(resultT2.isStretch).toBe(false);
    expect(resultT2.deadlineMultiplier).toBe(1.0);
    expect(resultT2.heatMultiplier).toBe(1.0);
  });

  it('flags contracts 1 tier above rig tier as Stretch with compressed deadline and elevated heat', () => {
    // Player on T1 Rig attempting T2 contract
    const result = evaluateContractGating(2, 1);
    expect(result.allowed).toBe(true);
    expect(result.isStretch).toBe(true);
    expect(result.deadlineMultiplier).toBe(0.75); // -25% time
    expect(result.heatMultiplier).toBe(1.3); // +30% detection heat
    expect(result.reason).toContain('STRETCH CONTRACT');
  });

  it('hard-locks contracts 2 or more tiers above rig tier with teaching advice', () => {
    // Player on T1 Rig attempting T3 contract
    const resultT3 = evaluateContractGating(3, 1);
    expect(resultT3.allowed).toBe(false);
    expect(resultT3.isStretch).toBe(false);
    expect(resultT3.reason).toContain('RIG INADEQUATE');

    // Player on T1 Rig attempting T5 contract
    const resultT5 = evaluateContractGating(5, 1);
    expect(resultT5.allowed).toBe(false);
    expect(resultT5.isStretch).toBe(false);
  });

  it('attributes failure bottlenecks accurately based on telemetry', () => {
    // 1. Detection burn bottleneck -> Cloak
    const burnBottleneck = analyzeFailureBottleneck({
      rigTier: 1,
      elapsedSeconds: 400,
      parTimeSeconds: 600,
      detectionTier: 'burn',
    });
    expect(burnBottleneck.recommendedSlot).toBe('cloak');
    expect(burnBottleneck.primaryBottleneck).toContain('Signal Signature');

    // 2. Uncracked hashes with weak GPU -> GPU
    const t1Caps = computeCapabilities({ modifiers: [] });
    const gpuBottleneck = analyzeFailureBottleneck({
      rigTier: 1,
      elapsedSeconds: 650,
      parTimeSeconds: 600,
      detectionTier: 'green',
      uncrackedHashesCount: 2,
      caps: t1Caps,
    });
    expect(gpuBottleneck.recommendedSlot).toBe('gpu');
    expect(gpuBottleneck.primaryBottleneck).toContain('Cryptographic');

    // 3. Scan latency with slow Uplink -> Uplink
    const uplinkBottleneck = analyzeFailureBottleneck({
      rigTier: 1,
      elapsedSeconds: 650,
      parTimeSeconds: 600,
      detectionTier: 'amber',
      uncrackedHashesCount: 0,
      caps: t1Caps, // scanSpeed is 1.0 <= 1.0
    });
    expect(uplinkBottleneck.recommendedSlot).toBe('uplink');
    expect(uplinkBottleneck.primaryBottleneck).toContain('Network Uplink');
  });
});
