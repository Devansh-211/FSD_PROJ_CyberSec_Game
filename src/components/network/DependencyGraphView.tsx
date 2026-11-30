// src/components/network/DependencyGraphView.tsx
// Interactive Municipal Services & Cascade Dependency Graph

import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  Node,
  Edge,
  MarkerType,
  BackgroundVariant,
  ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { ServiceNodeComponent } from './ServiceNodeComponent';
import { computeDependencyLayout } from './dependencyLayout';
import { Service, ServiceDependencyEdge } from '../../engine/resilience/types';
import { HARBORVIEW_MODEL } from '../../engine/resilience/harborview';
import { audioSynth } from '../../engine/audio';
import { Crosshair, ShieldAlert, Activity } from 'lucide-react';

interface DependencyGraphViewProps {
  services?: Record<string, Service>;
  edges?: ServiceDependencyEdge[];
  selectedServiceId?: string | null;
  onSelectService?: (serviceId: string) => void;
}

const nodeTypes = {
  serviceNode: ServiceNodeComponent,
};

export const DependencyGraphView: React.FC<DependencyGraphViewProps> = ({
  services = HARBORVIEW_MODEL.services,
  edges = HARBORVIEW_MODEL.dependencyEdges,
  selectedServiceId,
  onSelectService,
}) => {
  const [activeSelectedId, setActiveSelectedId] = useState<string | null>(selectedServiceId || null);
  const [filterCriticalOnly, setFilterCriticalOnly] = useState<boolean>(false);
  const rfInstanceRef = useRef<ReactFlowInstance | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedServiceId !== undefined) {
      setActiveSelectedId(selectedServiceId);
    }
  }, [selectedServiceId]);

  const layout = useMemo(() => {
    return computeDependencyLayout(services, edges, {
      cardWidth: 270,
      cardHeight: 135,
      nodeSeparation: 45,
      rankSeparation: 120,
      startX: 60,
      startY: 60,
    });
  }, [services, edges]);

  const nodes = useMemo<Node[]>(() => {
    return Object.values(layout.nodes).map(layoutNode => {
      const svc = layoutNode.service;
      const isSelected = activeSelectedId === svc.id;
      const isDimmed = filterCriticalOnly && svc.criticality < 4;

      return {
        id: svc.id,
        type: 'serviceNode',
        position: { x: layoutNode.x, y: layoutNode.y },
        data: {
          service: svc,
          selected: isSelected,
          onSelect: (id: string) => {
            audioSynth.playKeystroke();
            setActiveSelectedId(id);
            onSelectService?.(id);
          },
        },
        style: {
          opacity: isDimmed ? 0.35 : 1.0,
          transition: 'opacity 0.2s ease',
        },
      };
    });
  }, [layout, activeSelectedId, filterCriticalOnly, onSelectService]);

  const rfEdges = useMemo<Edge[]>(() => {
    return edges.map((e, index) => {
      const isConnected = activeSelectedId === e.source || activeSelectedId === e.target;
      const strokeColor = e.critical ? '#F43F5E' : '#38BDF8';

      return {
        id: `dep-edge-${e.source}-${e.target}-${index}`,
        source: e.source,
        target: e.target,
        animated: e.critical || isConnected,
        style: {
          stroke: isConnected ? '#FAFAFA' : strokeColor,
          strokeWidth: isConnected ? 2.5 : e.critical ? 2 : 1.5,
          strokeDasharray: e.critical ? '5 5' : undefined,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: isConnected ? '#FAFAFA' : strokeColor,
        },
      };
    });
  }, [edges, activeSelectedId]);

  const handleRecenter = useCallback(() => {
    audioSynth.playKeystroke();
    rfInstanceRef.current?.fitView({ padding: 0.2, duration: 250 });
  }, []);

  return (
    <div ref={containerRef} className="w-full h-full relative bg-[#09090B] select-none">
      {/* Dependency Toolbar */}
      <div className="absolute top-2 left-2 z-10 flex items-center gap-1.5 p-1 bg-[#121215] border border-[#27272A] rounded-md font-mono text-xs">
        <div className="flex items-center gap-1.5 px-2 py-0.5 text-[#38BDF8] font-bold">
          <Activity size={13} />
          <span>CITY SERVICES (HARBORVIEW)</span>
        </div>

        <span className="text-[#3F3F46]">|</span>

        <button
          type="button"
          onClick={() => {
            audioSynth.playKeystroke();
            setFilterCriticalOnly(prev => !prev);
          }}
          className={`px-2 py-0.5 rounded text-xs transition-colors flex items-center gap-1 ${
            filterCriticalOnly
              ? 'bg-[#F43F5E]/15 text-[#F43F5E] border border-[#F43F5E]/40'
              : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]'
          }`}
        >
          <ShieldAlert size={12} className={filterCriticalOnly ? 'text-[#F43F5E]' : 'text-[#A1A1AA]'} />
          <span>Critical Only (Crit 4+)</span>
        </button>

        <span className="text-[#3F3F46]">|</span>

        <button
          type="button"
          onClick={handleRecenter}
          className="px-2 py-0.5 rounded text-xs text-[#D4D4D8] hover:text-[#FAFAFA] hover:bg-[#18181B] flex items-center gap-1 transition-colors"
          title="Recenter view"
        >
          <Crosshair size={12} className="text-[#38BDF8]" />
          <span>Recenter</span>
        </button>
      </div>

      {/* React Flow Viewport */}
      <ReactFlow
        nodes={nodes}
        edges={rfEdges}
        nodeTypes={nodeTypes}
        onInit={instance => {
          rfInstanceRef.current = instance;
          setTimeout(() => instance.fitView({ padding: 0.2 }), 50);
        }}
        minZoom={0.2}
        maxZoom={2.0}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="#27272A" />
        <Controls showInteractive={false} className="!bg-[#121215] !border-[#27272A] !fill-[#A1A1AA]" />
      </ReactFlow>
    </div>
  );
};
