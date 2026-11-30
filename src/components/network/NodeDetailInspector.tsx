// src/components/network/NodeDetailInspector.tsx
// Strictly Read-Only Inspector component for docked panel & right-side drawer

import React from 'react';
import { Server } from 'lucide-react';
import { HostNode } from '../../engine/types';
import { TOPOLOGY_EDGE_STYLES } from './edgeDerivation';
import { Drawer } from '../ui/overlay/Drawer';

export interface HostRelationItem {
  id: string;
  type: string;
  label: string;
  otherHost: HostNode;
}

interface NodeDetailInspectorProps {
  selectedHost: HostNode;
  inboundRelations: HostRelationItem[];
  outboundRelations: HostRelationItem[];
  onClose?: () => void;
  mode?: 'panel' | 'drawer';
}

export const NodeDetailInspectorContent: React.FC<{
  selectedHost: HostNode;
  inboundRelations: HostRelationItem[];
  outboundRelations: HostRelationItem[];
}> = ({
  selectedHost,
  inboundRelations,
  outboundRelations,
}) => {
  return (
    <div className="space-y-3 font-mono text-xs select-text">
      {/* Overview Grid */}
      <div className="grid grid-cols-2 gap-2 bg-[#18181B] p-2.5 rounded-sm border border-[#27272A]">
        <div>
          <span className="text-xs text-[#A1A1AA] uppercase block">Platform:</span>
          <span className="text-[#FAFAFA] font-medium text-xs truncate block">{selectedHost.os}</span>
        </div>
        <div>
          <span className="text-xs text-[#A1A1AA] uppercase block">Subnet:</span>
          <span className="text-[#38BDF8] text-xs font-mono tabular-nums truncate block">{selectedHost.subnet}</span>
        </div>
        <div>
          <span className="text-xs text-[#A1A1AA] uppercase block">IP Address:</span>
          <span className="text-[#FAFAFA] text-xs font-mono tabular-nums truncate block">{selectedHost.ip}</span>
        </div>
        <div>
          <span className="text-xs text-[#A1A1AA] uppercase block">Access:</span>
          <span className={`text-xs font-bold uppercase truncate block ${
            selectedHost.compromiseLevel === 'root'
              ? 'text-[#F43F5E]'
              : selectedHost.compromiseLevel === 'user'
              ? 'text-[#10B981]'
              : 'text-[#A1A1AA]'
          }`}>
            {selectedHost.compromiseLevel || 'None'}
          </span>
        </div>
      </div>

      {/* Inbound AD Relationships */}
      <div>
        <span className="text-xs text-[#A1A1AA] uppercase font-bold tracking-wider block mb-1">
          Inbound Access ({inboundRelations.length}):
        </span>
        {inboundRelations.length === 0 ? (
          <div className="text-xs text-[#A1A1AA] italic bg-[#18181B] p-2 rounded-sm border border-[#27272A]">
            No inbound AD relationships mapped.
          </div>
        ) : (
          <div className="space-y-1">
            {inboundRelations.map(rel => {
              const cfg = TOPOLOGY_EDGE_STYLES[rel.type] || TOPOLOGY_EDGE_STYLES.Pivot;
              return (
                <div
                  key={rel.id}
                  className="bg-[#18181B] p-2 rounded-sm flex items-center justify-between border border-[#27272A]"
                >
                  <span className="text-[#FAFAFA] font-mono text-xs truncate max-w-[9rem]">
                    &larr; {rel.otherHost.hostname}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded-sm text-xs font-bold border ${cfg.badgeBg} ${cfg.badgeText}`}>
                    {rel.label || cfg.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Outbound Rights */}
      <div>
        <span className="text-xs text-[#A1A1AA] uppercase font-bold tracking-wider block mb-1">
          Outbound Rights ({outboundRelations.length}):
        </span>
        {outboundRelations.length === 0 ? (
          <div className="text-xs text-[#A1A1AA] italic bg-[#18181B] p-2 rounded-sm border border-[#27272A]">
            No outbound privileges mapped.
          </div>
        ) : (
          <div className="space-y-1">
            {outboundRelations.map(rel => {
              const cfg = TOPOLOGY_EDGE_STYLES[rel.type] || TOPOLOGY_EDGE_STYLES.Pivot;
              return (
                <div
                  key={rel.id}
                  className="bg-[#18181B] p-2 rounded-sm flex items-center justify-between border border-[#27272A]"
                >
                  <span className="text-[#FAFAFA] font-mono text-xs truncate max-w-[9rem]">
                    &rarr; {rel.otherHost.hostname}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded-sm text-xs font-bold border ${cfg.badgeBg} ${cfg.badgeText}`}>
                    {rel.label || cfg.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Detected Services */}
      <div>
        <span className="text-xs text-[#A1A1AA] uppercase font-bold tracking-wider block mb-1">
          Listening Ports ({selectedHost.services.length}):
        </span>
        <div className="space-y-1 max-h-40 overflow-y-auto">
          {selectedHost.services.length === 0 ? (
            <div className="text-xs text-[#A1A1AA] italic bg-[#18181B] p-2 rounded-sm border border-[#27272A]">
              No open ports discovered. Run nmap in the terminal.
            </div>
          ) : (
            selectedHost.services.map(s => (
              <div
                key={s.port}
                className="bg-[#18181B] px-2.5 py-1.5 rounded-sm flex items-center justify-between text-xs border border-[#27272A]"
              >
                <span className="text-[#10B981] font-mono tabular-nums font-bold">{s.port}/{s.protocol}</span>
                <span className="text-[#D4D4D8] truncate ml-2">{s.name} {s.version ? `(${s.version})` : ''}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Read-only CLI note */}
      <div className="pt-2 border-t border-[#27272A] text-xs text-[#A1A1AA]">
        Use Terminal CLI (<code className="text-[#FAFAFA]">nmap {selectedHost.ip}</code>, <code className="text-[#FAFAFA]">ssh</code>) to interact with this host.
      </div>
    </div>
  );
};

export const NodeDetailInspector: React.FC<NodeDetailInspectorProps> = ({
  selectedHost,
  inboundRelations,
  outboundRelations,
  onClose,
  mode = 'drawer',
}) => {
  if (mode === 'panel') {
    return (
      <div className="w-full h-full bg-[#09090B] p-3 overflow-y-auto flex flex-col font-mono" data-panel-id="inspector">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#27272A]">
          <div className="flex items-center gap-2 min-w-0">
            <Server size={14} className="text-[#10B981] shrink-0" />
            <h3 className="text-xs font-bold text-[#FAFAFA] truncate">{selectedHost.hostname}</h3>
          </div>
          <span className="text-xs text-[#38BDF8]">{selectedHost.ip}</span>
        </div>
        <div className="flex-1 overflow-y-auto">
          <NodeDetailInspectorContent
            selectedHost={selectedHost}
            inboundRelations={inboundRelations}
            outboundRelations={outboundRelations}
          />
        </div>
      </div>
    );
  }

  return (
    <Drawer
      isOpen={true}
      onClose={onClose || (() => {})}
      title={selectedHost.hostname}
      subtitle={`IP: ${selectedHost.ip} • Subnet: ${selectedHost.subnet}`}
      width="340px"
      dataOverlay="node-detail-drawer"
    >
      <NodeDetailInspectorContent
        selectedHost={selectedHost}
        inboundRelations={inboundRelations}
        outboundRelations={outboundRelations}
      />
    </Drawer>
  );
};
