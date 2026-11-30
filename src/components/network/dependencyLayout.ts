// src/components/network/dependencyLayout.ts
// Topological layered layout for Municipal Services Dependency Graph (D1)
// Guaranteed non-overlapping bounding boxes for all services.

import { Service, ServiceDependencyEdge } from '../../engine/resilience/types';

export interface ServiceLayoutNode {
  id: string;
  service: Service;
  x: number;
  y: number;
  width: number;
  height: number;
  rank: number;
}

export interface DependencyLayoutResult {
  nodes: Record<string, ServiceLayoutNode>;
  ranks: Record<number, string[]>;
  width: number;
  height: number;
}

export function computeDependencyLayout(
  services: Record<string, Service>,
  edges: ServiceDependencyEdge[],
  options: {
    cardWidth?: number;
    cardHeight?: number;
    rankSeparation?: number;
    nodeSeparation?: number;
    startX?: number;
    startY?: number;
  } = {}
): DependencyLayoutResult {
  const cardWidth = options.cardWidth ?? 270;
  const cardHeight = options.cardHeight ?? 135;
  const rankSeparation = options.rankSeparation ?? 110;
  const nodeSeparation = options.nodeSeparation ?? 40;
  const startX = options.startX ?? 60;
  const startY = options.startY ?? 60;

  const serviceIds = Object.keys(services);
  const ranks: Record<string, number> = {};

  // Compute longest-path topological rank
  // Initialize with 0
  for (const id of serviceIds) {
    ranks[id] = 0;
  }

  // Iterate to relax ranks based on dependencies
  let updated = true;
  let iters = 0;
  const maxIters = serviceIds.length + 2;

  while (updated && iters < maxIters) {
    updated = false;
    iters++;

    for (const edge of edges) {
      const sourceRank = ranks[edge.source] ?? 0;
      const targetRank = ranks[edge.target] ?? 0;
      if (targetRank <= sourceRank) {
        ranks[edge.target] = sourceRank + 1;
        updated = true;
      }
    }
  }

  // Group service IDs by rank
  const rankBuckets: Record<number, string[]> = {};
  for (const id of serviceIds) {
    const r = ranks[id];
    if (!rankBuckets[r]) rankBuckets[r] = [];
    rankBuckets[r].push(id);
  }

  // Sort services in each rank by criticality / population for consistent aesthetic layout
  for (const r of Object.keys(rankBuckets)) {
    const rNum = Number(r);
    rankBuckets[rNum].sort((a, b) => {
      const svcA = services[a];
      const svcB = services[b];
      return (svcB.criticality * 1000000 + svcB.populationServed) - (svcA.criticality * 1000000 + svcA.populationServed);
    });
  }

  // Calculate layout coordinates
  const layoutNodes: Record<string, ServiceLayoutNode> = {};
  let maxX = 0;
  let maxY = 0;

  const sortedRankKeys = Object.keys(rankBuckets).map(Number).sort((a, b) => a - b);

  for (const r of sortedRankKeys) {
    const ids = rankBuckets[r];
    const x = startX + r * (cardWidth + rankSeparation);

    ids.forEach((id, idx) => {
      const y = startY + idx * (cardHeight + nodeSeparation);
      layoutNodes[id] = {
        id,
        service: services[id],
        x,
        y,
        width: cardWidth,
        height: cardHeight,
        rank: r,
      };

      if (x + cardWidth > maxX) maxX = x + cardWidth;
      if (y + cardHeight > maxY) maxY = y + cardHeight;
    });
  }

  return {
    nodes: layoutNodes,
    ranks: rankBuckets,
    width: maxX + startX,
    height: maxY + startY,
  };
}
