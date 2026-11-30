// src/engine/tutorial/__tests__/tutorialEngine.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { TutorialEngine } from '../tutorialEngine';
import { OPERATION_ZERO_LESSONS } from '../lessons';
import { GLOSSARY_DICTIONARY, getGlossaryEntry } from '../glossary';

describe('TutorialEngine Micro-Lessons', () => {
  beforeEach(() => {
    TutorialEngine.setLessonIndex(0);
  });

  it('defines all 12 micro-lessons sequentially for Operation 0', () => {
    const lessons = TutorialEngine.getAllLessons();
    expect(lessons.length).toBe(12);
    expect(lessons[0].id).toBe('ls_look_around');
    expect(lessons[1].id).toBe('cat_read_note');
    expect(lessons[2].id).toBe('nmap_knock_door');
    expect(lessons[11].id).toBe('debrief_reflection');
  });

  it('fuzzy matches and accepts equivalent commands for Lesson 1 (ls)', () => {
    // Equivalent commands that should pass
    expect(TutorialEngine.evaluateCommand('ls').isMatch).toBe(true);

    TutorialEngine.setLessonIndex(0);
    expect(TutorialEngine.evaluateCommand('ls -la').isMatch).toBe(true);

    TutorialEngine.setLessonIndex(0);
    expect(TutorialEngine.evaluateCommand('ls -l ./').isMatch).toBe(true);

    TutorialEngine.setLessonIndex(0);
    expect(TutorialEngine.evaluateCommand('dir').isMatch).toBe(true);
  });

  it('returns fail hints when command is invalid for current lesson', () => {
    const res = TutorialEngine.evaluateCommand('open file');
    expect(res.isMatch).toBe(false);
    expect(res.wrenComment).toBeDefined();
    expect(res.failHint?.message).toContain('use "ls" to list files');
  });

  it('completes quiz and advances to next lesson', () => {
    TutorialEngine.setLessonIndex(3); // Lesson 4: ports_what_doors_mean
    expect(TutorialEngine.getCurrentLesson().id).toBe('ports_what_doors_mean');

    const quizRes = TutorialEngine.completeQuiz();
    expect(quizRes.completedLesson.id).toBe('ports_what_doors_mean');
    expect(quizRes.nextLesson.id).toBe('grep_search_keys');
  });

  it('allows skipping a lesson without blocking progression', () => {
    TutorialEngine.setLessonIndex(0);
    const nextLesson = TutorialEngine.skipCurrentLesson();
    expect(nextLesson.id).toBe('cat_read_note');
    expect(TutorialEngine.getLessonIndex()).toBe(1);
  });
});

describe('Jargon Glossary Dictionary', () => {
  it('contains at least 40 security terms with plain definitions and analogies', () => {
    const terms = Object.keys(GLOSSARY_DICTIONARY);
    expect(terms.length).toBeGreaterThanOrEqual(40);
  });

  it('resolves common security terms case-insensitively', () => {
    const port = getGlossaryEntry('PORT');
    expect(port).toBeDefined();
    expect(port?.plain).toContain('numbered');
    expect(port?.analogy).toContain('door');

    const pivot = getGlossaryEntry('pivot');
    expect(pivot).toBeDefined();
    expect(pivot?.category).toBe('attack');
  });
});
