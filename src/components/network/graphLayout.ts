// src/components/network/graphLayout.ts
// Deterministic Swimlane Layout Engine for PHANTOM // OS Topology Graph
import { HostNode } from '../../engine/types';

export type SubnetLaneId = 'rig' | 'dmz' | 'corp' | 'workstations' | 'vault';

export interface SwimlaneDef {
  id: SubnetLaneId;
  label: string;
  subnetLabel: string;
  order: number;
  x: number;
  y: number;
  width: number;
  height: number;
  nodeIds: string[];
}

export interface NodePosition {
  x: number;
  y: number;
  width: number;
  height: number;
  laneId: SubnetLaneId;
}

export interface LayoutOptions {
  cardWidth?: number;        // default 260
  cardHeight?: number;       // default 108
  nodeSeparation?: number;   // vertical gap >= 48 (default 56)
  rankSeparation?: number;   // horizontal lane gap >= 120 (default 130)
  lanePaddingX?: number;     // default 20
  lanePaddingTop?: number;   // default 52 (header for lane label & subnet)
  lanePaddingBottom?: number;// default 28
  startX?: number;           // default 40
  startY?: number;           // default 40
  safetyMargin?: number;     // collision buffer (default 24)
}

export interface LayoutResult {
  positions: Record<string, NodePosition>;
  lanes: SwimlaneDef[];
  totalWidth: number;
  totalHeight: number;
  overlapCount: number;
}

export const LANE_CONFIGS: Record<SubnetLaneId, { label: string; defaultSubnet: string; order: number }> = {
  rig: { label: 'OPERATOR RIG', defaultSubnet: '10.0.0.0/24', order: 0 },
  dmz: { label: 'PERIMETER DMZ', defaultSubnet: '10.0.1.0/24', order: 1 },
  corp: { label: 'CORPORATE CORE', defaultSubnet: '10.0.2.0/24', order: 2 },
  workstations: { label: 'INTERNAL WORKSTATIONS', defaultSubnet: '10.0.2.0/24', order: 3 },
  vault: { label: 'SECURE VAULT', defaultSubnet: '10.0.3.0/24', order: 4 },
};

/**
 * Deterministically maps any host to its respective architectural swimlane.
 */
export function assignHostToLane(host: HostNode): SubnetLaneId {
  // 1. Operator Rig
  if (
    host.id === 'host_workstation' ||
    host.hostname.toLowerCase() === 'workstation.local' ||
    host.subnet.startsWith('10.0.0.') ||
    host.id.includes('rig')
  ) {
    return 'rig';
  }

  // 2. Crown Jewel / Core Vault
  if (
    host.isCrownJewel ||
    host.id === 'host_crown' ||
    host.hostname.toLowerCase().startsWith('dc01') ||
    host.hostname.toLowerCase().startsWith('db-secure') ||
    host.id.includes('vault')
  ) {
    return 'vault';
  }

  // 3. Perimeter DMZ
  if (
    host.id === 'host_gateway' ||
    host.id === 'host_omega' ||
    host.hostname.toLowerCase().startsWith('gateway') ||
    host.subnet.endsWith('.1.0/24')
  ) {
    return 'dmz';
  }

  // 4. Internal Workstations
  if (
    host.id.includes('ws') ||
    host.hostname.toLowerCase().startsWith('ws') ||
    host.hostname.toLowerCase().includes('client') ||
    host.hostname.toLowerCase().includes('desktop')
  ) {
    return 'workstations';
  }

  // 5. Corporate Servers (App server, mail, backup, database replica, etc.)
  return 'corp';
}

/**
 * Calculates deterministic, overlap-free swimlane positions for all hosts.
 */
export function computeSwimlaneLayout(
  hosts: Record<string, HostNode>,
  measuredSizes?: Record<string, { width: number; height: number }>,
  options: LayoutOptions = {}
): LayoutResult {
  const cardWidth = options.cardWidth ?? 260;
  const cardHeight = options.cardHeight ?? 108;
  const nodeSeparation = Math.max(48, options.nodeSeparation ?? 56);
  const rankSeparation = Math.max(120, options.rankSeparation ?? 130);
  const lanePaddingX = options.lanePaddingX ?? 20;
  const lanePaddingTop = options.lanePaddingTop ?? 52;
  const lanePaddingBottom = options.lanePaddingBottom ?? 28;
  const startX = options.startX ?? 40;
  const startY = options.startY ?? 40;
  const safetyMargin = options.safetyMargin ?? 24;

  const hostList = Object.values(hosts);
  if (hostList.length === 0) {
    return { positions: {}, lanes: [], totalWidth: 0, totalHeight: 0, overlapCount: 0 };
  }

  // Group hosts deterministically into lanes
  const laneOrder: SubnetLaneId[] = ['rig', 'dmz', 'corp', 'workstations', 'vault'];
  const laneHosts: Record<SubnetLaneId, HostNode[]> = {
    rig: [],
    dmz: [],
    corp: [],
    workstations: [],
    vault: [],
  };

  // Sort hosts deterministically by ID to ensure stable output
  const sortedHosts = [...hostList].sort((a, b) => a.id.localeCompare(b.id));

  sortedHosts.forEach(host => {
    const lane = assignHostToLane(host);
    laneHosts[lane].push(host);
  });

  // Only render active lanes, but maintain strict left-to-right ordering
  const activeLanes = laneOrder.filter(laneId => laneHosts[laneId].length > 0);

  const positions: Record<string, NodePosition> = {};
  const lanes: SwimlaneDef[] = [];
  let currentLaneX = startX;
  let maxGraphHeight = 0;

  activeLanes.forEach(laneId => {
    const hostsInLane = laneHosts[laneId];
    const cfg = LANE_CONFIGS[laneId];

    // Determine representative subnet for the lane
    const representativeSubnet = hostsInLane[0]?.subnet || cfg.defaultSubnet;

    // Calculate maximum width of nodes in this lane
    let maxNodeWidthInLane = cardWidth;
    hostsInLane.forEach(h => {
      const measured = measuredSizes?.[h.id];
      if (measured?.width) {
        maxNodeWidthInLane = Math.max(maxNodeWidthInLane, measured.width);
      }
    });

    const laneWidth = maxNodeWidthInLane + lanePaddingX * 2;
    let nodeY = startY + lanePaddingTop;

    hostsInLane.forEach((host, idx) => {
      const measured = measuredSizes?.[host.id];
      const w = measured?.width || cardWidth;
      const h = measured?.height || cardHeight;

      // Center the node within the lane
      const nodeX = currentLaneX + lanePaddingX + (maxNodeWidthInLane - w) / 2;

      positions[host.id] = {
        x: Math.round(nodeX),
        y: Math.round(nodeY),
        width: w,
        height: h,
        laneId,
      };

      nodeY += h + nodeSeparation;
    });

    const laneHeight = nodeY - nodeSeparation + lanePaddingBottom - startY;
    maxGraphHeight = Math.max(maxGraphHeight, laneHeight);

    lanes.push({
      id: laneId,
      label: cfg.label,
      subnetLabel: representativeSubnet,
      order: cfg.order,
      x: Math.round(currentLaneX),
      y: Math.round(startY),
      width: Math.round(laneWidth),
      height: Math.round(laneHeight),
      nodeIds: hostsInLane.map(h => h.id),
    });

    currentLaneX += laneWidth + rankSeparation;
  });

  // Normalize all swimlane heights to maxGraphHeight for uniform visual appearance
  lanes.forEach(l => {
    l.height = Math.max(l.height, maxGraphHeight);
  });

  // Safety net: Iterative collision resolution pass
  // Guarantees zero overlaps and enforces safetyMargin while keeping lane order intact
  const resolvedPositions = resolveCollisions(positions, safetyMargin);

  // Recalculate overlaps
  const overlapCount = countOverlaps(resolvedPositions, safetyMargin);

  const totalWidth = currentLaneX - rankSeparation + startX;
  const totalHeight = startY + maxGraphHeight + 40;

  return {
    positions: resolvedPositions,
    lanes,
    totalWidth,
    totalHeight,
    overlapCount,
  };
}

/**
 * Iterative collision resolution algorithm.
 * Nudges nodes downward within lanes if vertical margins are violated,
 * and maintains horizontal lane independence.
 */
export function resolveCollisions(
  initialPositions: Record<string, NodePosition>,
  margin: number
): Record<string, NodePosition> {
  const positions: Record<string, NodePosition> = JSON.parse(JSON.stringify(initialPositions));
  const nodeIds = Object.keys(positions);
  const maxIterations = 20;

  for (let iter = 0; iter < maxIterations; iter++) {
    let hasOverlap = false;

    for (let i = 0; i < nodeIds.length; i++) {
      for (let j = i + 1; j < nodeIds.length; j++) {
        const idA = nodeIds[i];
        const idB = nodeIds[j];
        const a = positions[idA];
        const b = positions[idB];

        const overlapX = (a.width + b.width) / 2 + margin - Math.abs((a.x + a.width / 2) - (b.x + b.width / 2));
        const overlapY = (a.height + b.height) / 2 + margin - Math.abs((a.y + a.height / 2) - (b.y + b.height / 2));

        if (overlapX > 0 && overlapY > 0) {
          hasOverlap = true;

          // If in the same lane or close horizontally, push the lower one down
          if (a.y <= b.y) {
            b.y += Math.ceil(overlapY);
          } else {
            a.y += Math.ceil(overlapY);
          }
        }
      }
    }

    if (!hasOverlap) break;
  }

  return positions;
}

/**
 * Checks for any bounding box overlaps including the safety margin.
 */
export function countOverlaps(
  positions: Record<string, NodePosition>,
  margin: number
): number {
  let count = 0;
  const nodeIds = Object.keys(positions);

  for (let i = 0; i < nodeIds.length; i++) {
    for (let j = i + 1; j < nodeIds.length; j++) {
      const a = positions[nodeIds[i]];
      const b = positions[nodeIds[j]];

      const leftA = a.x;
      const rightA = a.x + a.width;
      const topA = a.y;
      const bottomA = a.y + a.height;

      const leftB = b.x;
      const rightB = b.x + b.width;
      const topB = b.y;
      const bottomB = b.y + b.height;

      const overlapX = Math.max(0, Math.min(rightA, rightB) - Math.max(leftA, leftB) + margin);
      const overlapY = Math.max(0, Math.min(bottomA, bottomB) - Math.max(topA, topB) + margin);

      if (
        rightA + margin > leftB &&
        leftA < rightB + margin &&
        bottomA + margin > topB &&
        topA < bottomB + margin
      ) {
        count++;
      }
    }
  }

  return count;
}
