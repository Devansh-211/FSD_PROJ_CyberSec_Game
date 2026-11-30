// src/engine/__tests__/gemini_hydrator.test.ts
import { describe, it, expect } from 'vitest';
import { enrichTargetWithGemini, getAlgorithmicFallback } from '../geminiHydrator';

describe('GeminiHydrator & Offline Fallback Architecture', () => {
  it('returns valid algorithmic fallback content without API key', async () => {
    const res = await enrichTargetWithGemini('Apex Logistics', 'Supply Chain', 'Dump database manifest', '');

    expect(res.isAIGenerated).toBe(false);
    expect(res.executiveBriefing).toContain('Apex Logistics');
    expect(res.memos.length).toBeGreaterThanOrEqual(2);
    expect(res.npcDialogues.admin).toBeDefined();
    expect(res.dualHatRemediationGuidance.length).toBeGreaterThanOrEqual(2);
  });

  it('guarantees purely fictional entities in algorithmic fallback', () => {
    const fallback = getAlgorithmicFallback('Titan Defense', 'Aerospace', 'Steal root key');

    expect(fallback.executiveBriefing).toContain('Titan Defense');
    for (const memo of fallback.memos) {
      expect(memo.sender).toContain('.internal');
      expect(memo.content.length).toBeGreaterThan(20);
    }
    expect(fallback.dualHatRemediationGuidance.length).toBeGreaterThanOrEqual(3);
  });
});
