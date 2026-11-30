// src/components/network/NetworkGraph.tsx
// Enterprise Swimlane Attack Path Graph (Read-Only Node Inspection)
import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  Node,
  Edge,
  MarkerType,
  BackgroundVariant,
  MiniMap,
  ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { HostNodeComponent } from './HostNodeComponent';
import { TopologyEdge } from './TopologyEdge';
import { NodeDetailInspector, HostRelationItem } from './NodeDetailInspector';
import { HostNode, ADEdge } from '../../engine/types';
import { computeSwimlaneLayout } from './graphLayout';
import { deriveGraphEdges, GraphViewFilter } from './edgeDerivation';
import { Popover } from '../ui/overlay/Popover';
import {
  Filter,
  Zap,
  Key,
  Users,
  Layers,
  Crosshair,
  RefreshCw,
  Bug,
  ChevronUp,
} from 'lucide-react';
import { audioSynth } from '../../engine/audio';
import { DependencyGraphView } from './DependencyGraphView';
import { HARBORVIEW_MODEL } from '../../engine/resilience/harborview';
import { Service } from '../../engine/resilience/types';

interface NetworkGraphProps {
  hosts: Record<string, HostNode>;
  activeHostId?: string;
  adEdges?: ADEdge[];
  onSelectHost?: (hostId: string) => void;
  showDebugOverlay?: boolean;
}

const nodeTypes = {
  hostNode: HostNodeComponent,
};

const edgeTypes = {
  topologyEdge: TopologyEdge,
};

export const NetworkGraph: React.FC<NetworkGraphProps> = ({
  hosts,
  activeHostId,
  adEdges,
  onSelectHost,
  showDebugOverlay = false,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<GraphViewFilter>('all');
  const [viewMode, setViewMode] = useState<'network' | 'dependency'>('network');
  const [isDebugMode, setIsDebugMode] = useState<boolean>(showDebugOverlay);
  const [userDraggedOffsets, setUserDraggedOffsets] = useState<Record<string, { x: number; y: number }>>({});
  const [viewport, setViewport] = useState({ x: 0, y: 0, zoom: 1 });
  const rfInstanceRef = useRef<ReactFlowInstance | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 50 && entry.contentRect.height > 50 && rfInstanceRef.current) {
          rfInstanceRef.current.fitView({ padding: 0.2 });
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const layoutResult = useMemo(() => {
    return computeSwimlaneLayout(hosts, undefined, {
      cardWidth: 260,
      cardHeight: 116,
      rankSeparation: 130,
      nodeSeparation: 56,
      safetyMargin: 24,
    });
  }, [hosts]);

  const derivedData = useMemo(() => {
    return deriveGraphEdges(hosts, adEdges || [], {
      activeFilter,
      activeHostId,
      selectedNodeId,
      hoveredNodeId,
    });
  }, [hosts, adEdges, activeFilter, activeHostId, selectedNodeId, hoveredNodeId]);

  const filterCounts = useMemo(() => {
    const allCount = Object.keys(hosts).length;
    const attackData = deriveGraphEdges(hosts, adEdges || [], { activeFilter: 'attack_paths', activeHostId });
    const aclData = deriveGraphEdges(hosts, adEdges || [], { activeFilter: 'privileges', activeHostId });
    const sessionData = deriveGraphEdges(hosts, adEdges || [], { activeFilter: 'sessions', activeHostId });

    return {
      all: allCount,
      attack_paths: attackData.visibleNodeIds.size,
      privileges: aclData.visibleNodeIds.size,
      sessions: sessionData.visibleNodeIds.size,
    };
  }, [hosts, adEdges, activeHostId]);

  const handleSelectHost = useCallback((hostId: string) => {
    audioSynth.playKeystroke();
    setSelectedNodeId(hostId);
    if (onSelectHost) onSelectHost(hostId);
  }, [onSelectHost]);

  const handleAutoArrange = useCallback(() => {
    audioSynth.playKeystroke();
    setUserDraggedOffsets({});
    setTimeout(() => {
      rfInstanceRef.current?.fitView({ padding: 0.2, duration: 250 });
    }, 50);
  }, []);

  const nodes = useMemo<Node[]>(() => {
    return Object.values(hosts).map((host) => {
      const basePos = layoutResult.positions[host.id] || { x: 0, y: 0 };
      const dragOffset = userDraggedOffsets[host.id] || { x: 0, y: 0 };
      const isVisible = derivedData.visibleNodeIds.has(host.id);
      const isAttack = derivedData.attackPathNodeIds.has(host.id);
      const isDimmed = activeFilter !== 'all' && !isVisible;

      return {
        id: host.id,
        type: 'hostNode',
        position: {
          x: basePos.x + dragOffset.x,
          y: basePos.y + dragOffset.y,
        },
        data: {
          host,
          isSelected: selectedNodeId === host.id,
          isActive: activeHostId === host.id,
          isDimmed,
          isHighlighted: isAttack,
          onSelect: handleSelectHost,
        },
      };
    });
  }, [hosts, layoutResult, userDraggedOffsets, derivedData, activeFilter, selectedNodeId, activeHostId, handleSelectHost]);

  const edges = useMemo<Edge[]>(() => {
    return derivedData.edges.map((derived) => {
      const isConnectedToSelected = selectedNodeId === derived.source || selectedNodeId === derived.target;
      const isConnectedToHovered = hoveredNodeId === derived.source || hoveredNodeId === derived.target;
      const isHighlighted = isConnectedToSelected || isConnectedToHovered;
      const isDimmed = !derived.isAttackPath && activeFilter === 'attack_paths';

      return {
        id: derived.id,
        source: derived.source,
        target: derived.target,
        sourceHandle: 'source-right',
        targetHandle: 'target-left',
        type: 'topologyEdge',
        animated: derived.styleToken.animated,
        data: {
          ...derived,
          isHighlighted,
          isDimmed,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: isHighlighted ? '#FAFAFA' : derived.isAttackPath ? '#10B981' : derived.styleToken.markerColor,
        },
      };
    });
  }, [derivedData, selectedNodeId, hoveredNodeId, activeFilter]);

  const { inboundRelations, outboundRelations } = useMemo(() => {
    if (!selectedNodeId) return { inboundRelations: [], outboundRelations: [] };

    const inRel: HostRelationItem[] = derivedData.edges
      .filter(e => e.target === selectedNodeId && hosts[e.source])
      .map(e => ({
        id: e.id,
        type: e.type,
        label: e.label,
        otherHost: hosts[e.source],
      }));

    const outRel: HostRelationItem[] = derivedData.edges
      .filter(e => e.source === selectedNodeId && hosts[e.target])
      .map(e => ({
        id: e.id,
        type: e.type,
        label: e.label,
        otherHost: hosts[e.target],
      }));

    return { inboundRelations: inRel, outboundRelations: outRel };
  }, [selectedNodeId, derivedData, hosts]);

  const selectedHost = selectedNodeId ? hosts[selectedNodeId] : null;

  const liveServices = useMemo(() => {
    const compromisedHosts = Object.values(hosts || {}).filter(
      h => h.compromiseLevel === 'user' || h.compromiseLevel === 'root'
    );
    const updated: Record<string, Service> = JSON.parse(JSON.stringify(HARBORVIEW_MODEL.services));
    for (const h of compromisedHosts) {
      const lower = `${h.id} ${h.hostname}`.toLowerCase();
      if (lower.includes('portal') || lower.includes('dmz')) {
        if (updated['portal']) updated['portal'].status = 'degraded';
      }
      if (lower.includes('power') || lower.includes('substation') || lower.includes('grid')) {
        if (updated['power']) updated['power'].status = 'offline';
      }
      if (lower.includes('water') || lower.includes('aqueduct')) {
        if (updated['water']) updated['water'].status = 'degraded';
      }
      if (lower.includes('dispatch') || lower.includes('cad') || lower.includes('eoc')) {
        if (updated['dispatch']) updated['dispatch'].status = 'degraded';
      }
      if (lower.includes('hospital') || lower.includes('clinic')) {
        if (updated['hospital']) updated['hospital'].status = 'degraded';
      }
      if (lower.includes('transit') || lower.includes('metro')) {
        if (updated['transit']) updated['transit'].status = 'degraded';
      }
    }
    return updated;
  }, [hosts]);

  return (
    <div ref={containerRef} className="relative w-full h-full bg-[#09090B] select-none overflow-hidden font-mono">
      {/* Top Filter & View Toolbar */}
      <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5 bg-[#121215] border border-[#27272A] rounded-sm p-1 max-w-[calc(100%-20px)] overflow-x-auto no-scrollbar">
        <div className="flex items-center bg-[#18181B] rounded-sm p-0.5 border border-[#27272A] shrink-0">
          <button
            type="button"
            onClick={() => {
              audioSynth.playKeystroke();
              setViewMode('network');
            }}
            className={`px-2 py-0.5 text-xs rounded-sm font-bold uppercase transition-colors ${
              viewMode === 'network' ? 'bg-[#10B981] text-[#09090B]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            Network
          </button>
          <button
            type="button"
            onClick={() => {
              audioSynth.playKeystroke();
              setViewMode('dependency');
            }}
            className={`px-2 py-0.5 text-xs rounded-sm font-bold uppercase transition-colors ${
              viewMode === 'dependency' ? 'bg-[#38BDF8] text-[#09090B]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            City Dependencies
          </button>
        </div>

        <span className="text-[#3F3F46] mx-0.5 shrink-0">|</span>

        {viewMode === 'network' && (
          <>
            <span className="text-xs text-[#A1A1AA] px-1.5 flex items-center gap-1 font-bold uppercase tracking-wider shrink-0">
              <Filter size={12} className="text-[#10B981]" />
              Filter:
            </span>

            <button
              type="button"
              onClick={() => {
                audioSynth.playKeystroke();
                setActiveFilter('all');
              }}
              className={`px-2 py-0.5 text-xs rounded-sm font-medium transition-colors shrink-0 tabular-nums ${
                activeFilter === 'all'
                  ? 'bg-[#18181B] text-[#10B981] border border-[#27272A]'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]'
              }`}
            >
              All ({filterCounts.all})
            </button>

            <button
              type="button"
              onClick={() => {
                audioSynth.playKeystroke();
                setActiveFilter('attack_paths');
              }}
              className={`px-2 py-0.5 text-xs rounded-sm font-medium transition-colors flex items-center gap-1 shrink-0 tabular-nums ${
                activeFilter === 'attack_paths'
                  ? 'bg-[#18181B] text-[#10B981] border border-[#27272A]'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]'
              }`}
            >
              <Zap size={12} className="text-[#10B981]" />
              Attack Paths ({filterCounts.attack_paths})
            </button>

            <button
              type="button"
              onClick={() => {
                audioSynth.playKeystroke();
                setActiveFilter('privileges');
              }}
              className={`px-2 py-0.5 text-xs rounded-sm font-medium transition-colors flex items-center gap-1 shrink-0 tabular-nums ${
                activeFilter === 'privileges'
                  ? 'bg-[#18181B] text-[#10B981] border border-[#27272A]'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]'
              }`}
            >
              <Key size={12} className="text-[#A1A1AA]" />
              ACLs ({filterCounts.privileges})
            </button>

            <button
              type="button"
              onClick={() => {
                audioSynth.playKeystroke();
                setActiveFilter('sessions');
              }}
              className={`px-2 py-0.5 text-xs rounded-sm font-medium transition-colors flex items-center gap-1 shrink-0 tabular-nums ${
                activeFilter === 'sessions'
                  ? 'bg-[#18181B] text-[#10B981] border border-[#27272A]'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]'
              }`}
            >
              <Users size={12} className="text-[#38BDF8]" />
              Sessions ({filterCounts.sessions})
            </button>

            <span className="text-[#3F3F46] mx-0.5 shrink-0">|</span>

            <button
              type="button"
              onClick={() => {
                audioSynth.playKeystroke();
                rfInstanceRef.current?.fitView({ padding: 0.2, duration: 250 });
              }}
              className="px-2 py-0.5 text-xs rounded-sm font-medium text-[#D4D4D8] hover:text-[#FAFAFA] hover:bg-[#18181B] border border-[#27272A] flex items-center gap-1 transition-colors shrink-0"
              title="Recenter and Fit View"
            >
              <Crosshair size={12} className="text-[#10B981]" />
              Recenter
            </button>

            <button
              type="button"
              onClick={handleAutoArrange}
              className="px-2 py-0.5 text-xs rounded-sm font-medium text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] border border-transparent hover:border-[#27272A] flex items-center gap-1 transition-colors shrink-0"
              title="Reset Manual Dragging to Structured Swimlanes"
            >
              <RefreshCw size={12} />
              Auto-arrange
            </button>

            <button
              type="button"
              onClick={() => setIsDebugMode(prev => !prev)}
              className={`px-1.5 py-0.5 text-xs rounded-sm transition-colors shrink-0 ${
                isDebugMode ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
              title="Toggle Layout Diagnostics & Bounding Boxes"
              aria-label="Toggle Layout Diagnostics"
            >
              <Bug size={12} />
            </button>
          </>
        )}
      </div>

      {viewMode === 'dependency' ? (
        <DependencyGraphView services={liveServices} />
      ) : (
        <>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            nodesConnectable={false}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            onInit={(instance) => {
              rfInstanceRef.current = instance;
              setViewport(instance.getViewport());
              setTimeout(() => {
                instance.fitView({ padding: 0.2 });
                setViewport(instance.getViewport());
              }, 60);
            }}
            onMove={(_, vp) => setViewport(vp)}
            onNodeClick={(_, node) => handleSelectHost(node.id)}
            onNodeMouseEnter={(_, node) => setHoveredNodeId(node.id)}
            onNodeMouseLeave={() => setHoveredNodeId(null)}
            onNodeDragStop={(_, node) => {
              const original = layoutResult.positions[node.id];
              if (original) {
                setUserDraggedOffsets(prev => ({
                  ...prev,
                  [node.id]: {
                    x: node.position.x - original.x,
                    y: node.position.y - original.y,
                  },
                }));
              }
            }}
            minZoom={0.2}
            maxZoom={1.8}
            className="w-full h-full"
          >
            <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="#27272A" />

            <Controls
              position="bottom-right"
              showInteractive={false}
              className="!bg-[#121215] !border-[#27272A] !fill-[#A1A1AA] !rounded-sm !m-3"
            />

            {Object.keys(hosts).length > 20 && (
              <MiniMap
                position="top-right"
                nodeColor="#27272A"
                maskColor="rgba(9, 9, 11, 0.85)"
                className="!bg-[#121215] !border-[#27272A] !rounded-sm !m-3"
              />
            )}
          </ReactFlow>

          {/* Swimlane Background Bands & Headers Overlay */}
          <div
            className="absolute inset-0 pointer-events-none overflow-hidden"
            style={{
              transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
              transformOrigin: '0 0',
            }}
          >
            {layoutResult.lanes.map((lane) => (
              <div
                key={lane.id}
                style={{
                  position: 'absolute',
                  left: lane.x,
                  top: lane.y,
                  width: lane.width,
                  height: lane.height,
                }}
                className="rounded-md border border-[#27272A]/60 bg-[#121215]/30 flex flex-col justify-between p-2"
              >
                <div className="flex items-center justify-between pb-1.5 border-b border-[#27272A]/60">
                  <span className="text-xs font-mono font-bold tracking-wider uppercase text-[#A1A1AA]">
                    {lane.label}
                  </span>
                  <span className="text-xs font-mono text-[#A1A1AA] tabular-nums">
                    {lane.subnetLabel}
                  </span>
                </div>
                {isDebugMode && (
                  <div className="text-xs font-mono text-[#10B981] self-end">
                    {lane.width}x{lane.height}px | {lane.nodeIds.length} nodes
                  </div>
                )}
              </div>
            ))}
          </div>

          {isDebugMode && (
            <div className="absolute bottom-16 right-3 z-30 bg-[#121215] border border-[#10B981]/50 rounded-sm p-2.5 font-mono text-xs text-[#FAFAFA] space-y-1">
              <div className="flex items-center justify-between text-[#10B981] font-bold border-b border-[#27272A] pb-1">
                <span>LAYOUT DIAGNOSTICS</span>
                <span>OVERLAPS: {layoutResult.overlapCount}</span>
              </div>
              <div>Lanes: {layoutResult.lanes.length} | Nodes: {Object.keys(hosts).length}</div>
              <div>Canvas: {layoutResult.totalWidth}x{layoutResult.totalHeight}px</div>
              <div>Rank Sep: 130px | Node Sep: 56px</div>
            </div>
          )}

          {/* Edge Legend Popover */}
          <div className="absolute bottom-3 left-3 z-20">
            <Popover
              placement="top-start"
              offsetPx={6}
              dataOverlay="edge-legend"
              trigger={
                <button
                  type="button"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#121215] border border-[#27272A] hover:bg-[#18181B] rounded text-xs font-bold text-[#FAFAFA] font-mono uppercase tracking-wider"
                  title="Toggle Edge Legend"
                >
                  <Layers size={12} className="text-[#10B981]" />
                  <span>Edge Legend</span>
                  <ChevronUp size={12} className="text-[#A1A1AA]" />
                </button>
              }
              content={
                <div className="p-2 grid grid-cols-2 gap-2 text-xs w-72 bg-[#121215]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3.5 h-0.5 bg-[#38BDF8] shrink-0" />
                    <span className="text-[#D4D4D8]">Session (Blue)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3.5 h-0.5 border-t border-dashed border-[#38BDF8] shrink-0" />
                    <span className="text-[#D4D4D8]">Pivot (Dashed)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3.5 h-0.5 bg-[#F43F5E] shrink-0" />
                    <span className="text-[#D4D4D8]">AdminTo (Red)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3.5 h-0.5 border-t border-dashed border-[#10B981] shrink-0" />
                    <span className="text-[#D4D4D8]">HasSession (Green)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3.5 h-0.5 bg-[#F43F5E] shrink-0" />
                    <span className="text-[#F43F5E] font-bold">DCSync</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3.5 h-0.5 bg-[#38BDF8] shrink-0" />
                    <span className="text-[#D4D4D8]">MemberOf (Blue)</span>
                  </div>
                </div>
              }
            />
          </div>

          {/* Read-Only Floating Node Detail Inspector */}
          {selectedHost && (
            <NodeDetailInspector
              selectedHost={selectedHost}
              inboundRelations={inboundRelations}
              outboundRelations={outboundRelations}
              onClose={() => setSelectedNodeId(null)}
            />
          )}
        </>
      )}
    </div>
  );
};
