// src/engine/tutorial/tutorialEngine.ts
// Event-Driven Tutorial Engine with Fuzzy Matching & Wren Dialogue (B13, B9)

import { OPERATION_ZERO_LESSONS } from './lessons';
import type { Lesson, LessonStatus, FailHint } from './types';
import { OnboardingAnalytics } from './analytics';

export interface CommandEvaluationResult {
  isMatch: boolean;
  lessonCompleted?: Lesson;
  nextLesson?: Lesson;
  failHint?: FailHint;
  wrenComment?: string;
  meaningBeat?: string;
}

export class TutorialEngine {
  private static currentIndex: number = 0;
  private static lessonStatuses: Record<string, LessonStatus> = {};
  private static lastWrenMessageTime: number = 0;
  private static failedAttemptsInRow: number = 0;
  private static initialized: boolean = false;

  public static getCurrentLesson(): Lesson {
    if (!this.initialized) {
      this.initialized = true;
      const first = OPERATION_ZERO_LESSONS[this.currentIndex];
      if (first) {
        OnboardingAnalytics.startLesson(first.id);
      }
    }
    return OPERATION_ZERO_LESSONS[this.currentIndex] || OPERATION_ZERO_LESSONS[OPERATION_ZERO_LESSONS.length - 1];
  }

  public static getLessonIndex(): number {
    return this.currentIndex;
  }

  public static getAllLessons(): Lesson[] {
    return OPERATION_ZERO_LESSONS;
  }

  public static setLessonIndex(idx: number): void {
    if (idx >= 0 && idx < OPERATION_ZERO_LESSONS.length) {
      this.currentIndex = idx;
      this.initialized = true;
      const target = OPERATION_ZERO_LESSONS[idx];
      if (target) {
        OnboardingAnalytics.startLesson(target.id);
      }
    }
  }

  /**
   * Evaluates player-submitted command against current lesson's accept rules
   */
  public static evaluateCommand(cmd: string, gameState?: any): CommandEvaluationResult {
    const currentLesson = this.getCurrentLesson();
    const cleanCmd = cmd.trim();

    // Check acceptance patterns with fuzzy regex
    let isMatch = false;
    for (const rule of currentLesson.acceptPatterns) {
      if (rule.commandRegex) {
        const regex = rule.commandRegex instanceof RegExp ? rule.commandRegex : new RegExp(rule.commandRegex);
        if (regex.test(cleanCmd)) {
          isMatch = true;
          break;
        }
      } else if (rule.predicate && gameState) {
        if (rule.predicate(cleanCmd, gameState)) {
          isMatch = true;
          break;
        }
      }
    }

    if (isMatch) {
      this.failedAttemptsInRow = 0;
      this.lessonStatuses[currentLesson.id] = 'done';
      const completed = currentLesson;

      // Track finish in local analytics
      OnboardingAnalytics.finishLesson(completed.id, false);

      // Advance to next lesson if available
      if (this.currentIndex < OPERATION_ZERO_LESSONS.length - 1) {
        this.currentIndex += 1;
        const next = this.getCurrentLesson();
        OnboardingAnalytics.startLesson(next.id);
      }
      const next = this.getCurrentLesson();

      return {
        isMatch: true,
        lessonCompleted: completed,
        nextLesson: next,
        wrenComment: completed.meaning,
        meaningBeat: completed.meaning,
      };
    }

    // Command didn't match current lesson — record fail attempt & check fail hints
    this.failedAttemptsInRow += 1;
    OnboardingAnalytics.recordFailedAttempt(currentLesson.id);

    let hint: FailHint | undefined;

    for (const fh of currentLesson.failHints) {
      if (cleanCmd.toLowerCase().includes(fh.match.toLowerCase())) {
        hint = fh;
        break;
      }
    }

    // Default gentle guidance if 3 fails in a row
    let wrenNudge: string | undefined;
    if (this.failedAttemptsInRow >= 3) {
      wrenNudge = `Remember: our current goal is to ${currentLesson.goalPlain.toLowerCase()} ${
        currentLesson.tryIt ? `You can type "${currentLesson.tryIt.command}".` : ''
      }`;
    }

    return {
      isMatch: false,
      failHint: hint,
      wrenComment: hint?.message || wrenNudge,
    };
  }

  /**
   * Advances lesson when player completes an interactive quiz
   */
  public static completeQuiz(): { completedLesson: Lesson; nextLesson: Lesson } {
    const currentLesson = this.getCurrentLesson();
    this.lessonStatuses[currentLesson.id] = 'done';
    OnboardingAnalytics.finishLesson(currentLesson.id, false);

    if (this.currentIndex < OPERATION_ZERO_LESSONS.length - 1) {
      this.currentIndex += 1;
      const next = this.getCurrentLesson();
      OnboardingAnalytics.startLesson(next.id);
    }
    return {
      completedLesson: currentLesson,
      nextLesson: this.getCurrentLesson(),
    };
  }

  /**
   * Skip current lesson without penalty
   */
  public static skipCurrentLesson(): Lesson {
    const currentLesson = this.getCurrentLesson();
    this.lessonStatuses[currentLesson.id] = 'skipped';
    OnboardingAnalytics.finishLesson(currentLesson.id, true);

    if (this.currentIndex < OPERATION_ZERO_LESSONS.length - 1) {
      this.currentIndex += 1;
      const next = this.getCurrentLesson();
      OnboardingAnalytics.startLesson(next.id);
    }
    return this.getCurrentLesson();
  }

  /**
   * Can Wren send a message without exceeding rate limits?
   */
  public static canWrenSpeak(): boolean {
    const now = Date.now();
    if (now - this.lastWrenMessageTime > 15000) {
      this.lastWrenMessageTime = now;
      return true;
    }
    return false;
  }
}
