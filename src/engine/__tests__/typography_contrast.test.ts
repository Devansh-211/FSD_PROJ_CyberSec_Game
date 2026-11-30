// src/engine/__tests__/typography_contrast.test.ts
import { describe, it, expect } from 'vitest';
import { auditText } from '../../utils/textAudit';

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function getLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function getContrastRatio(hex1: string, hex2: string): number {
  const [r1, g1, b1] = parseHex(hex1);
  const [r2, g2, b2] = parseHex(hex2);
  const l1 = getLuminance(r1, g1, b1);
  const l2 = getLuminance(r2, g2, b2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('Typography & Contrast Validation (WCAG AA 4.5:1 Pass)', () => {
  const obsidianBackgrounds = {
    'bg-primary': '#09090B',
    'bg-panel': '#121215',
    'bg-elevated': '#18181B',
  };

  const obsidianTextTokens = {
    'text-primary': '#FAFAFA',
    'text-secondary': '#D4D4D8',
    'text-muted': '#A1A1AA',
  };

  const obsidianAccentTokens = {
    'accent-red': '#F43F5E',
    'accent-blue': '#38BDF8',
    'accent-safe': '#10B981',
    'accent-warn': '#F59E0B',
  };

  it('validates High-Contrast Obsidian text tokens against dark surface backgrounds exceed 4.5:1 (WCAG AA)', () => {
    for (const [bgName, bgHex] of Object.entries(obsidianBackgrounds)) {
      for (const [textName, textHex] of Object.entries(obsidianTextTokens)) {
        const ratio = getContrastRatio(textHex, bgHex);
        expect(
          ratio,
          `Contrast between ${textName} (${textHex}) and ${bgName} (${bgHex}) was ${ratio.toFixed(2)}:1, expected >= 4.5:1`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('validates High-Contrast Obsidian tactical accents exceed 4.5:1 on base primary background', () => {
    for (const [accentName, accentHex] of Object.entries(obsidianAccentTokens)) {
      const ratio = getContrastRatio(accentHex, obsidianBackgrounds['bg-primary']);
      expect(
        ratio,
        `Accent ${accentName} (${accentHex}) on primary bg was ${ratio.toFixed(2)}:1, expected >= 4.5:1`
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('verifies auditText utility detects small, narrow, and clipped elements accurately', () => {
    const mockElements = [
      // Valid element: fontSize 14px, width 200px
      {
        tagName: 'P',
        className: 'valid-paragraph',
        textContent: 'Valid text with plenty of space',
        childNodes: [{ nodeType: 3, textContent: 'Valid text with plenty of space' }],
        clientWidth: 250,
        scrollWidth: 250,
        style: { fontSize: '14px', overflowX: 'visible' },
      },
      // Small element (< 12px)
      {
        tagName: 'SPAN',
        className: 'test-small',
        textContent: 'Illegible text snippet',
        childNodes: [{ nodeType: 3, textContent: 'Illegible text snippet' }],
        clientWidth: 150,
        scrollWidth: 150,
        style: { fontSize: '10px', overflowX: 'visible' },
      },
      // Narrow element (clientWidth < fs * 9 and text length > 14)
      {
        tagName: 'DIV',
        className: 'test-narrow',
        textContent: 'Mandatory Active Directory MFA Enrollment',
        childNodes: [{ nodeType: 3, textContent: 'Mandatory Active Directory MFA Enrollment' }],
        clientWidth: 80, // < 14 * 9 = 126
        scrollWidth: 80,
        style: { fontSize: '14px', overflowX: 'visible' },
      },
      // Clipped element (scrollWidth > clientWidth + 1 and no ellipsis)
      {
        tagName: 'DIV',
        className: 'test-clipped',
        textContent: '0x99248abfe91040182847582018475829104',
        childNodes: [{ nodeType: 3, textContent: '0x99248abfe91040182847582018475829104' }],
        clientWidth: 100,
        scrollWidth: 280,
        style: { fontSize: '14px', overflowX: 'hidden', textOverflow: 'clip' },
      },
    ];

    const mockRoot = {
      querySelectorAll: () => mockElements,
    };

    const issues = auditText(mockRoot);
    expect(issues.some(issue => issue.includes('SMALL') && issue.includes('test-small'))).toBe(true);
    expect(issues.some(issue => issue.includes('NARROW') && issue.includes('test-narrow'))).toBe(true);
    expect(issues.some(issue => issue.includes('CLIPPED') && issue.includes('test-clipped'))).toBe(true);
    expect(issues.some(issue => issue.includes('valid-paragraph'))).toBe(false);
  });
});
