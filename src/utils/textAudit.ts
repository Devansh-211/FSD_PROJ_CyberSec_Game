// src/utils/textAudit.ts
export function auditText(
  root: any = typeof document !== 'undefined' ? document : null
): string[] {
  if (!root) return [];
  const issues: string[] = [];
  const elements = root.querySelectorAll ? root.querySelectorAll('body *') : [];
  
  elements.forEach((el: any) => {
    const childNodes = el.childNodes ? [...el.childNodes] : [];
    const hasText = childNodes.some((n: any) => n.nodeType === 3 && n.textContent && n.textContent.trim().length > 0);
    if (!hasText) return;
    const cs = typeof getComputedStyle !== 'undefined' ? getComputedStyle(el) : (el.style || {});
    const fs = parseFloat(cs.fontSize || '14');
    const scrollWidth = el.scrollWidth ?? el.clientWidth ?? 100;
    const clientWidth = el.clientWidth ?? 100;
    const overflowX = cs.overflowX || 'visible';
    const textOverflow = cs.textOverflow || 'clip';
    const textContent = el.textContent ? el.textContent.trim() : '';

    const clipped = overflowX !== 'visible' && scrollWidth > clientWidth + 1 && textOverflow !== 'ellipsis';
    const tooNarrow = clientWidth < fs * 9 && textContent.length > 14;
    const tooSmall = fs < 12;
    if (clipped || tooNarrow || tooSmall) {
      issues.push(`${clipped ? 'CLIPPED' : tooNarrow ? 'NARROW' : 'SMALL'}: ${el.tagName || 'DIV'}.${el.className || ''} "${textContent.slice(0, 40)}"`);
    }
  });

  if (typeof console !== 'undefined' && console.table) {
    console.table(issues);
  }
  return issues;
}

if (typeof window !== 'undefined') {
  (window as any).auditText = auditText;
}
