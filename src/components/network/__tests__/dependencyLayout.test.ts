// src/components/network/__tests__/dependencyLayout.test.ts
// Verifies Dependency layout non-overlap guarantee and positive margins (Stage 1 gate)

import { describe, it, expect } from 'vitest';
import { computeDependencyLayout } from '../dependencyLayout';
import { HARBORVIEW_SERVICES, HARBORVIEW_MODEL } from '../../../engine/resilience/harborview';

describe('Dependency Graph Layout (Stage 1 Gate)', () => {
  it('places all Harborview services without any overlap', () => {
    const layout = computeDependencyLayout(
      HARBORVIEW_SERVICES,
      HARBORVIEW_MODEL.dependencyEdges,
      {
        cardWidth: 270,
        cardHeight: 135,
        nodeSeparation: 40,
        rankSeparation: 110,
      }
    );

    const nodes = Object.values(layout.nodes);
    expect(nodes.length).toBe(Object.keys(HARBORVIEW_SERVICES).length);

    // Pairwise overlap detection
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];

        const aRight = a.x + a.width;
        const aBottom = a.y + a.height;
        const bRight = b.x + b.width;
        const bBottom = b.y + b.height;

        const overlapX = Math.max(0, Math.min(aRight, bRight) - Math.max(a.x, b.x));
        const overlapY = Math.max(0, Math.min(aBottom, bBottom) - Math.max(a.y, b.y));
        const overlapArea = overlapX * overlapY;

        expect(overlapArea).toBe(0);
      }
    }
  });

  it('guarantees positive safety margins between adjacent service cards', () => {
    const nodeSeparation = 40;
    const rankSeparation = 110;

    const layout = computeDependencyLayout(
      HARBORVIEW_SERVICES,
      HARBORVIEW_MODEL.dependencyEdges,
      {
        cardWidth: 270,
        cardHeight: 135,
        nodeSeparation,
        rankSeparation,
      }
    );

    // For nodes in the same rank, vertical distance between adjacent nodes must be >= nodeSeparation
    for (const rankIds of Object.values(layout.ranks)) {
      if (rankIds.length <= 1) continue;
      const sorted = rankIds.map(id => layout.nodes[id]).sort((a, b) => a.y - b.y);

      for (let i = 0; i < sorted.length - 1; i++) {
        const gap = sorted[i + 1].y - (sorted[i].y + sorted[i].height);
        expect(gap).toBeGreaterThanOrEqual(nodeSeparation);
      }
    }
  });
});
