// src/engine/scoring.ts
// Mathematical scoring engine for operation debrief and grading

import { OperationState } from './types';

export interface ScoreBreakdown {
  totalScore: number;
  grade: 'PHANTOM' | 'GOLD' | 'SILVER' | 'BRONZE' | 'FAILED';
  categories: {
    objectives: { score: number; max: number; description: string };
    stealth: { score: number; max: number; description: string };
    timeEfficiency: { score: number; max: number; description: string };
    techniqueBreadth: { score: number; max: number; description: string };
    toolEconomy: { score: number; max: number; description: string };
  };
  metrics: {
    objectivesCompleted: number;
    totalObjectives: number;
    peakHeat: number;
    burnedAssetsCount: number;
    elapsedSeconds: number;
    parSeconds: number;
  };
}

export class ScoringEngine {
  public static calculate(state: OperationState): ScoreBreakdown {
    const totalObjs = state.objectives.length || 1;
    const completedObjs = state.objectives.filter(o => o.isCompleted).length;
    const objRatio = completedObjs / totalObjs;

    // 1. Objectives (50% = 5,000 points)
    const objScore = Math.round(objRatio * 5000);

    // 2. Stealth (20% = 2,000 points)
    const peakHeat = state.detection.overall;
    const burnedCount = state.detection.burnedAssets.length;
    let stealthScore = Math.max(0, 2000 - (peakHeat * 15) - (burnedCount * 500));
    stealthScore = Math.round(stealthScore);

    // 3. Time Efficiency (15% = 1,500 points)
    const par = state.parTimeSeconds || 600;
    const elapsed = state.elapsedSeconds || 240;
    let timeRatio = par > elapsed ? 1.0 : Math.max(0.2, par / Math.max(1, elapsed));
    const timeScore = Math.round(timeRatio * 1500);

    // 4. Technique Breadth (10% = 1,000 points)
    const factsCount = state.facts.length;
    const techScore = Math.min(1000, Math.round((factsCount / 4) * 1000));

    // 5. Tool Economy (5% = 500 points)
    const toolScore = burnedCount === 0 ? 500 : 250;

    let totalScore = Math.min(10000, objScore + stealthScore + timeScore + techScore + toolScore);

    // If engagement utilized Give Up & Learn walkthrough assistance, penalty applies (no full victory score)
    if (state.walkthroughAssisted) {
      totalScore = Math.min(1000, Math.round(totalScore * 0.1));
    }

    // Grade Determination
    let grade: 'PHANTOM' | 'GOLD' | 'SILVER' | 'BRONZE' | 'FAILED' = 'SILVER';
    if (state.walkthroughAssisted) {
      grade = 'FAILED';
    } else if (completedObjs === 0) {
      grade = 'FAILED';
    } else if (totalScore >= 9000 && peakHeat < 30 && burnedCount === 0) {
      grade = 'PHANTOM';
    } else if (totalScore >= 8000) {
      grade = 'GOLD';
    } else if (totalScore >= 6000) {
      grade = 'SILVER';
    } else {
      grade = 'BRONZE';
    }

    return {
      totalScore,
      grade,
      categories: {
        objectives: {
          score: objScore,
          max: 5000,
          description: `${completedObjs}/${totalObjs} scoped objectives satisfied`,
        },
        stealth: {
          score: stealthScore,
          max: 2000,
          description: `Peak OpSec heat: ${peakHeat}%, Burns: ${burnedCount}`,
        },
        timeEfficiency: {
          score: timeScore,
          max: 1500,
          description: `Completed in ${Math.round(elapsed)}s (Par: ${par}s)`,
        },
        techniqueBreadth: {
          score: techScore,
          max: 1000,
          description: `${factsCount} discrete intel artifacts uncovered`,
        },
        toolEconomy: {
          score: toolScore,
          max: 500,
          description: burnedCount === 0 ? 'Zero operational assets compromised' : 'Assets neutralized by SOC',
        },
      },
      metrics: {
        objectivesCompleted: completedObjs,
        totalObjectives: totalObjs,
        peakHeat,
        burnedAssetsCount: burnedCount,
        elapsedSeconds: elapsed,
        parSeconds: par,
      },
    };
  }
}
