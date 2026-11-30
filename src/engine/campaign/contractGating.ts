// src/engine/campaign/contractGating.ts
// Pure evaluator for Contract hardware gating and failure bottleneck attribution

import type { ComputedCapabilities } from '../modifiers/types';

export interface ContractGatingResult {
  allowed: boolean;
  isStretch: boolean;
  requiredRigTier: number;
  playerRigTier: number;
  reason?: string;
  deadlineMultiplier: number;
  heatMultiplier: number;
}

export function evaluateContractGating(
  contractDifficulty: number,
  playerRigTier: number
): ContractGatingResult {
  const contractTier = Math.max(1, Math.min(5, Math.floor(contractDifficulty)));
  const playerTier = Math.max(1, Math.min(5, Math.floor(playerRigTier)));

  if (contractTier <= playerTier) {
    return {
      allowed: true,
      isStretch: false,
      requiredRigTier: contractTier,
      playerRigTier: playerTier,
      deadlineMultiplier: 1.0,
      heatMultiplier: 1.0,
    };
  } else if (contractTier === playerTier + 1) {
    return {
      allowed: true,
      isStretch: true,
      requiredRigTier: contractTier,
      playerRigTier: playerTier,
      reason: `STRETCH CONTRACT: Tier ${contractTier} target exceeds your Tier ${playerTier} Rig. Deadline compressed (-25%), SOC detection alert rate elevated (+30%).`,
      deadlineMultiplier: 0.75,
      heatMultiplier: 1.3,
    };
  } else {
    return {
      allowed: false,
      isStretch: false,
      requiredRigTier: contractTier,
      playerRigTier: playerTier,
      reason: `RIG INADEQUATE: Tier ${contractTier} operation requires at least Tier ${contractTier - 1} hardware. Upgrade your components in the Hardware Bazaar.`,
      deadlineMultiplier: 1.0,
      heatMultiplier: 1.0,
    };
  }
}

export interface BottleneckDebrief {
  primaryBottleneck: string;
  advice: string;
  recommendedSlot: 'cpu' | 'gpu' | 'ram' | 'uplink' | 'storage' | 'cloak';
}

export function analyzeFailureBottleneck(params: {
  rigTier: number;
  elapsedSeconds: number;
  parTimeSeconds: number;
  detectionTier: string;
  caps?: ComputedCapabilities;
  uncrackedHashesCount?: number;
  portsScannedCount?: number;
}): BottleneckDebrief {
  const { rigTier, detectionTier, uncrackedHashesCount = 0, caps } = params;

  if (detectionTier === 'burn' || detectionTier === 'red') {
    return {
      primaryBottleneck: 'Signal Signature & Heat Cloaking',
      advice: 'The defensive SOC detected your activity before objectives were secured. Upgrade your Cloak hardware to damp detection spikes and accelerate passive heat decay.',
      recommendedSlot: 'cloak',
    };
  }

  if (uncrackedHashesCount > 0 && caps && caps.crackRate < 10) {
    return {
      primaryBottleneck: 'Cryptographic Hash Cracking Throughput',
      advice: 'Hashcat computations exceeded the mission window. A GPU upgrade to Tier 2 or 3 will accelerate dictionary and mask attacks by up to 40x.',
      recommendedSlot: 'gpu',
    };
  }

  if (caps && caps.scanSpeed <= 1.0) {
    return {
      primaryBottleneck: 'Network Uplink Latency & Port Enumeration',
      advice: 'Port scans and subnet sweeps took too long, consuming critical operation minutes. Upgrading your Uplink slot will increase reconnaissance scan speed.',
      recommendedSlot: 'uplink',
    };
  }

  if (caps && caps.maxSessions <= 1) {
    return {
      primaryBottleneck: 'Memory & Concurrent Session Capacity',
      advice: 'Operating with a single active session forced serial pivots. Upgrading RAM provides additional session handles and larger topology memory.',
      recommendedSlot: 'ram',
    };
  }

  return {
    primaryBottleneck: `Tier ${rigTier} Rig Compute Architecture`,
    advice: 'Target defensive layers outpaced your hardware throughput. Visit the Hardware Bazaar to upgrade your weakest subsystem components.',
    recommendedSlot: 'cpu',
  };
}
