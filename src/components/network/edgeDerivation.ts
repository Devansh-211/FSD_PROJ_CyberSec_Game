// src/components/network/edgeDerivation.ts
// Comprehensive Edge Derivation and Fog-of-War Engine for Topology Graph (Design D2)
import { HostNode, ADEdge, ADEdgeType } from '../../engine/types';

export type EdgeTypeCategory = 'session' | 'pivot' | 'privilege' | 'structure';

export type GraphViewFilter = 'all' | 'attack_paths' | 'privileges' | 'sessions';

export interface EdgeStyleToken {
  stroke: string;
  strokeWidth: number;
  strokeDasharray?: string;
  animated: boolean;
  label: string;
  category: EdgeTypeCategory;
  markerColor: string;
  badgeBg: string;
  badgeText: string;
  lineStyle: 'solid' | 'dashed' | 'dotted';
}

export const TOPOLOGY_EDGE_STYLES: Record<string, EdgeStyleToken> = {
  Session: {
    stroke: '#06B6D4', // Cyan
    strokeWidth: 2,
    animated: true,
    label: 'SESSION',
    category: 'session',
    markerColor: '#06B6D4',
    badgeBg: 'bg-cyan-950/60 border-cyan-800/60',
    badgeText: 'text-cyan-400',
    lineStyle: 'solid',
  },
  Pivot: {
    stroke: '#3B82F6', // Blue
    strokeWidth: 2,
    strokeDasharray: '4 4',
    animated: false,
    label: 'PIVOT TUNNEL',
    category: 'pivot',
    markerColor: '#3B82F6',
    badgeBg: 'bg-blue-950/60 border-blue-800/60',
    badgeText: 'text-blue-400',
    lineStyle: 'dashed',
  },
  AdminTo: {
    stroke: '#EF4444', // Red
    strokeWidth: 2,
    animated: false,
    label: 'AdminTo',
    category: 'privilege',
    markerColor: '#EF4444',
    badgeBg: 'bg-red-950/60 border-red-800/60',
    badgeText: 'text-red-400',
    lineStyle: 'solid',
  },
  HasSession: {
    stroke: '#10B981', // Emerald
    strokeWidth: 2,
    strokeDasharray: '6 4',
    animated: false,
    label: 'HasSession',
    category: 'privilege',
    markerColor: '#10B981',
    badgeBg: 'bg-emerald-950/60 border-emerald-800/60',
    badgeText: 'text-emerald-400',
    lineStyle: 'dashed',
  },
  MemberOf: {
    stroke: '#60A5FA',
    strokeWidth: 1.5,
    animated: false,
    label: 'MemberOf',
    category: 'structure',
    markerColor: '#60A5FA',
    badgeBg: 'bg-zinc-900 border-zinc-700',
    badgeText: 'text-blue-300',
    lineStyle: 'solid',
  },
  CanRDP: {
    stroke: '#06B6D4',
    strokeWidth: 2,
    strokeDasharray: '3 3',
    animated: false,
    label: 'CanRDP',
    category: 'privilege',
    markerColor: '#06B6D4',
    badgeBg: 'bg-cyan-950/60 border-cyan-800/60',
    badgeText: 'text-cyan-300',
    lineStyle: 'dotted',
  },
  GenericAll: {
    stroke: '#DC2626',
    strokeWidth: 2.5,
    animated: false,
    label: 'GenericAll',
    category: 'privilege',
    markerColor: '#DC2626',
    badgeBg: 'bg-red-950/80 border-red-700',
    badgeText: 'text-red-300 font-bold',
    lineStyle: 'solid',
  },
  ForceChangePassword: {
    stroke: '#F59E0B',
    strokeWidth: 2,
    strokeDasharray: '5 3',
    animated: false,
    label: 'ForceChangePwd',
    category: 'privilege',
    markerColor: '#F59E0B',
    badgeBg: 'bg-amber-950/60 border-amber-800/60',
    badgeText: 'text-amber-400',
    lineStyle: 'dashed',
  },
  WriteDACL: {
    stroke: '#D97706',
    strokeWidth: 2,
    animated: false,
    label: 'WriteDACL',
    category: 'privilege',
    markerColor: '#D97706',
    badgeBg: 'bg-amber-950/60 border-amber-800/60',
    badgeText: 'text-amber-300',
    lineStyle: 'solid',
  },
  DCSync: {
    stroke: '#DC2626',
    strokeWidth: 2.5,
    animated: true,
    label: 'DCSync ⚡',
    category: 'privilege',
    markerColor: '#DC2626',
    badgeBg: 'bg-red-950/80 border-red-700',
    badgeText: 'text-red-400 font-bold',
    lineStyle: 'solid',
  },
};

export interface DerivedEdge {
  id: string;
  source: string;
  target: string;
  type: string;
  label: string;
  detail?: string;
  isAttackPath: boolean;
  parallelIndex: number;
  parallelCount: number;
  labelFraction: number; // 0.35 or 0.65
  curveOffset: number;   // -20, 0, 20
  styleToken: EdgeStyleToken;
}

export interface EdgeDerivationOptions {
  activeFilter?: GraphViewFilter;
  selectedNodeId?: string | null;
  hoveredNodeId?: string | null;
  activeHostId?: string;
}

/**
 * Derives the complete, sanitized, overlap-free set of edges from current operation state.
 */
export function deriveGraphEdges(
  hosts: Record<string, HostNode>,
  adEdgesFromState: ADEdge[] = [],
  options: EdgeDerivationOptions = {}
): {
  edges: DerivedEdge[];
  attackPathNodeIds: Set<string>;
  visibleNodeIds: Set<string>;
} {
  const activeFilter = options.activeFilter ?? 'all';
  const activeHostId = options.activeHostId ?? 'host_workstation';
  const rawEdges: Array<{ id: string; source: string; target: string; type: string; label: string; detail?: string }> = [];
  const seenIds = new Set<string>();

  // Helper to add edge while enforcing validation rules:
  // - No self loops: source != target
  // - Both hosts must exist in hosts dictionary (fog of war)
  // - No duplicate IDs
  const addEdge = (id: string, source: string, target: string, type: string, label: string, detail?: string) => {
    if (source === target) return; // Strict self-loop rejection
    if (!hosts[source] || !hosts[target]) return; // Strict fog-of-war rejection
    if (seenIds.has(id)) return; // Strict duplicate rejection

    seenIds.add(id);
    rawEdges.push({ id, source, target, type, label, detail });
  };

  // 1. Session Edges from Operator Rig
  // Connects operator rig to every host with an active foothold or current TTY session
  const wsHost = hosts['host_workstation'];
  const gwHost = hosts['host_gateway'] || Object.values(hosts).find(h => h.id !== 'host_workstation');

  if (wsHost && gwHost) {
    addEdge(
      'edge_session_workstation_gateway',
      wsHost.id,
      gwHost.id,
      'Session',
      'SESSION (SSH)',
      'Active operator session to perimeter'
    );
  }

  // Also add session edges for any internal host player currently has a shell on
  Object.values(hosts).forEach(h => {
    if (h.id !== 'host_workstation' && (h.compromiseLevel === 'user' || h.compromiseLevel === 'root' || h.id === activeHostId)) {
      if (h.pivotSourceId && hosts[h.pivotSourceId]) {
        addEdge(
          `edge_session_pivot_${h.pivotSourceId}_${h.id}`,
          h.pivotSourceId,
          h.id,
          'Session',
          `SHELL (${h.compromiseLevel.toUpperCase()})`,
          `Interactive foothold on ${h.hostname}`
        );
      }
    }
  });

  // 2. Topology Pivot Edges
  Object.values(hosts).forEach(h => {
    if (h.pivotSourceId && hosts[h.pivotSourceId]) {
      addEdge(
        `edge_pivot_${h.pivotSourceId}_${h.id}`,
        h.pivotSourceId,
        h.id,
        'Pivot',
        'PIVOT TUNNEL',
        `Network route between ${hosts[h.pivotSourceId].hostname} and ${h.hostname}`
      );
    }
  });

  // 3. Active Directory / Access Control Edges
  adEdgesFromState.forEach(adEdge => {
    addEdge(
      adEdge.id,
      adEdge.source,
      adEdge.target,
      adEdge.type,
      adEdge.label || adEdge.type,
      adEdge.detail
    );
  });

  // 4. Compute Shortest Attack Path to Crown Jewel using BFS
  const crownHost = Object.values(hosts).find(h => h.isCrownJewel);
  const attackPathEdges = new Set<string>();
  const attackPathNodeIds = new Set<string>();

  if (crownHost) {
    const queue: Array<{ current: string; path: string[]; edgeIds: string[] }> = [
      { current: 'host_workstation', path: ['host_workstation'], edgeIds: [] }
    ];
    const visited = new Set<string>(['host_workstation']);
    let shortestPathFound: { path: string[]; edgeIds: string[] } | null = null;

    while (queue.length > 0) {
      const { current, path, edgeIds } = queue.shift()!;
      if (current === crownHost.id) {
        shortestPathFound = { path, edgeIds };
        break;
      }

      // Find all outbound edges from current
      const outbound = rawEdges.filter(e => e.source === current);
      for (const edge of outbound) {
        if (!visited.has(edge.target)) {
          visited.add(edge.target);
          queue.push({
            current: edge.target,
            path: [...path, edge.target],
            edgeIds: [...edgeIds, edge.id],
          });
        }
      }
    }

    if (shortestPathFound) {
      shortestPathFound.edgeIds.forEach(id => attackPathEdges.add(id));
      shortestPathFound.path.forEach(id => attackPathNodeIds.add(id));
    }
  }

  // 5. Filter Edges and Determine Visible Nodes
  const visibleNodeIds = new Set<string>();
  let filteredEdges = rawEdges;

  if (activeFilter === 'attack_paths') {
    filteredEdges = rawEdges.filter(e => attackPathEdges.has(e.id));
    filteredEdges.forEach(e => {
      visibleNodeIds.add(e.source);
      visibleNodeIds.add(e.target);
    });
  } else if (activeFilter === 'privileges') {
    filteredEdges = rawEdges.filter(e => {
      const style = TOPOLOGY_EDGE_STYLES[e.type];
      return style?.category === 'privilege';
    });
    filteredEdges.forEach(e => {
      visibleNodeIds.add(e.source);
      visibleNodeIds.add(e.target);
    });
  } else if (activeFilter === 'sessions') {
    filteredEdges = rawEdges.filter(e => e.type === 'Session' || e.type === 'HasSession');
    filteredEdges.forEach(e => {
      visibleNodeIds.add(e.source);
      visibleNodeIds.add(e.target);
    });
  } else {
    // All view: all discovered hosts are visible
    Object.keys(hosts).forEach(id => visibleNodeIds.add(id));
  }

  // 6. Handle Parallel Edges & Stagger Labels to PREVENT OVERLAPS
  // Group edges by sorted pair (source <-> target)
  const pairGroups = new Map<string, typeof filteredEdges>();
  filteredEdges.forEach(e => {
    const pairKey = [e.source, e.target].sort().join(':::');
    if (!pairGroups.has(pairKey)) {
      pairGroups.set(pairKey, []);
    }
    pairGroups.get(pairKey)!.push(e);
  });

  const finalEdges: DerivedEdge[] = [];

  pairGroups.forEach((edgesInPair) => {
    const count = edgesInPair.length;

    edgesInPair.forEach((edge, index) => {
      const styleToken = TOPOLOGY_EDGE_STYLES[edge.type] || TOPOLOGY_EDGE_STYLES.Pivot;
      const isAttack = attackPathEdges.has(edge.id);

      // Separate curves for parallel edges:
      // Single edge: offset 0
      // 2 edges: -24px, +24px
      // 3 edges: -30px, 0px, +30px
      let curveOffset = 0;
      let labelFraction = 0.5;

      if (count === 2) {
        curveOffset = index === 0 ? -24 : 24;
        labelFraction = index === 0 ? 0.35 : 0.65; // Stagger labels along length
      } else if (count > 2) {
        curveOffset = (index - (count - 1) / 2) * 26;
        labelFraction = 0.25 + (index / (count - 1)) * 0.5;
      }

      finalEdges.push({
        ...edge,
        isAttackPath: isAttack,
        parallelIndex: index,
        parallelCount: count,
        labelFraction,
        curveOffset,
        styleToken,
      });
    });
  });

  return {
    edges: finalEdges,
    attackPathNodeIds,
    visibleNodeIds,
  };
}
