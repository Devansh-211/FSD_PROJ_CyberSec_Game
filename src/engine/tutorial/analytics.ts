// src/engine/tutorial/analytics.ts
// Local Onboarding Analytics Engine (B16)

import { db, type OnboardingMetricRecord } from '../../db/database';

export class OnboardingAnalytics {
  private static lessonStartTimes: Record<string, number> = {};
  private static lessonFailCounts: Record<string, number> = {};
  private static lessonHintFlags: Record<string, boolean> = {};

  public static startLesson(lessonId: string): void {
    this.lessonStartTimes[lessonId] = Date.now();
    this.lessonFailCounts[lessonId] = 0;
    this.lessonHintFlags[lessonId] = false;
  }

  public static recordFailedAttempt(lessonId: string): void {
    this.lessonFailCounts[lessonId] = (this.lessonFailCounts[lessonId] || 0) + 1;
  }

  public static recordHintUsed(lessonId: string): void {
    this.lessonHintFlags[lessonId] = true;
  }

  public static async finishLesson(
    lessonId: string,
    skipped: boolean = false,
    userRating?: 'clear' | 'confusing'
  ): Promise<OnboardingMetricRecord> {
    const startTime = this.lessonStartTimes[lessonId] || Date.now();
    const duration = Math.max(1, Math.round((Date.now() - startTime) / 1000));
    const fails = this.lessonFailCounts[lessonId] || 0;
    const hintUsed = !!this.lessonHintFlags[lessonId];

    const record: OnboardingMetricRecord = {
      id: `metric_${lessonId}_${Date.now()}`,
      lessonId,
      timeSpentSeconds: duration,
      failedAttempts: fails,
      hintUsed,
      skipped,
      userRating,
      timestamp: new Date().toISOString(),
    };

    try {
      if (typeof window !== 'undefined' && 'indexedDB' in window) {
        await db.onboardingMetrics.add(record);
      }
    } catch (err) {
      // Gracefully ignore IndexedDB errors in headless/test environments
    }

    return record;
  }

  public static async recordRating(lessonId: string, rating: 'clear' | 'confusing'): Promise<void> {
    try {
      if (typeof window !== 'undefined' && 'indexedDB' in window) {
        const latest = await db.onboardingMetrics
          .where('lessonId')
          .equals(lessonId)
          .reverse()
          .first();

        if (latest) {
          await db.onboardingMetrics.update(latest.id, { userRating: rating });
        }
      }
    } catch (err) {
      // Gracefully ignore IndexedDB errors
    }
  }

  public static async getAllMetrics(): Promise<OnboardingMetricRecord[]> {
    try {
      if (typeof window !== 'undefined' && 'indexedDB' in window) {
        return await db.onboardingMetrics.toArray();
      }
      return [];
    } catch (err) {
      return [];
    }
  }

  public static async getSummary(): Promise<{
    totalRecorded: number;
    avgTimeSeconds: number;
    clearRatingPercentage: number;
  }> {
    const all = await this.getAllMetrics();
    if (all.length === 0) {
      return { totalRecorded: 0, avgTimeSeconds: 0, clearRatingPercentage: 100 };
    }

    const totalSeconds = all.reduce((sum, m) => sum + m.timeSpentSeconds, 0);
    const rated = all.filter(m => m.userRating !== undefined);
    const clearCount = rated.filter(m => m.userRating === 'clear').length;

    return {
      totalRecorded: all.length,
      avgTimeSeconds: Math.round(totalSeconds / all.length),
      clearRatingPercentage: rated.length > 0 ? Math.round((clearCount / rated.length) * 100) : 100,
    };
  }
}
