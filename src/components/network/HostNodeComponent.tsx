// src/components/network/HostNodeComponent.tsx
// Industrial-grade Host Node Card for Network Map
import React, { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Server, Crown, Globe } from 'lucide-react';
import { HostNode } from '../../engine/types';
import { Tooltip } from '../ui/overlay/Tooltip';

interface HostNodeProps {
  data: {
    host: HostNode;
    isSelected: boolean;
    isActive?: boolean;
    isDimmed?: boolean;
    isHighlighted?: boolean;
    onSelect: (hostId: string) => void;
  };
}

export function formatHostnameWithWbr(hostname: string) {
  const parts = hostname.split(/([.-])/);
  return (
    <>
      {parts.map((part, i) => (
        <React.Fragment key={i}>
          {part}
          {(part === '.' || part === '-') && <wbr />}
        </React.Fragment>
      ))}
    </>
  );
}

export const HostNodeComponent = memo(({ data }: HostNodeProps) => {
  const { host, isSelected, isActive, isDimmed, isHighlighted, onSelect } = data;

  const getBorderColor = () => {
    if (isSelected) return 'border-[#38BDF8] ring-2 ring-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.35)]';
    if (isActive) return 'border-[#10B981] ring-2 ring-[#10B981]/70 shadow-[0_0_10px_rgba(16,185,129,0.25)]';
    if (isHighlighted) return 'border-[#FAFAFA] ring-1 ring-[#FAFAFA]/40';
    if (host.compromiseLevel === 'root') return 'border-[#F43F5E]';
    if (host.compromiseLevel === 'user') return 'border-[#10B981]';
    if (host.isCrownJewel) return 'border-[#F59E0B]';
    return 'border-[#27272A] hover:border-[#3F3F46]';
  };

  const getStatusBadge = () => {
    if (host.status === 'burned') {
      return { text: 'BURNED', bg: 'bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/40' };
    }
    if (host.compromiseLevel === 'root') {
      return { text: 'ROOT ACCESS', bg: 'bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/40' };
    }
    if (host.compromiseLevel === 'user') {
      return { text: 'USER FOOTHOLD', bg: 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40' };
    }
    if (host.status === 'reconned') {
      return { text: 'SCANNED', bg: 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/40' };
    }
    return { text: 'DISCOVERED', bg: 'bg-[#18181B] text-[#A1A1AA] border-[#27272A]' };
  };

  const badge = getStatusBadge();

  return (
    <div
      onClick={() => onSelect(host.id)}
      className={`relative w-[260px] min-w-[260px] max-w-[260px] min-h-[116px] bg-[#121215] rounded-md border p-2.5 font-mono select-none transition-colors cursor-pointer flex flex-col justify-between ${getBorderColor()} ${
        isDimmed ? 'opacity-35 grayscale' : 'opacity-100'
      }`}
      style={{ boxSizing: 'border-box' }}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="target-left"
        className="!opacity-0 !w-1 !h-1 !border-none !pointer-events-none"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="source-right"
        className="!opacity-0 !w-1 !h-1 !border-none !pointer-events-none"
      />

      {/* Row 1: Icon, Hostname & IP, TTY / Vault Pill */}
      <div className="flex items-start justify-between gap-1.5 min-w-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-6 h-6 rounded-sm bg-[#18181B] border border-[#27272A] flex items-center justify-center shrink-0">
            {host.isCrownJewel ? (
              <Crown size={12} className="text-[#F59E0B]" />
            ) : host.id === 'host_gateway' ? (
              <Globe size={12} className="text-[#10B981]" />
            ) : (
              <Server size={12} className="text-[#D4D4D8]" />
            )}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <h4
              className="text-xs font-bold text-[#FAFAFA] tracking-tight truncate block"
              title={host.hostname}
            >
              {formatHostnameWithWbr(host.hostname)}
            </h4>
            <span className="text-xs text-[#A1A1AA] font-mono tabular-nums block mt-0.5">
              {host.ip}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isActive && (
            <span className="text-xs font-mono font-bold text-[#10B981] bg-[#10B981]/15 px-1.5 py-0.5 rounded-sm border border-[#10B981]/40 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
              TTY
            </span>
          )}
          {host.isCrownJewel && (
            <span className="text-xs font-mono font-bold text-[#F59E0B] bg-[#F59E0B]/15 px-1.5 py-0.5 rounded-sm border border-[#F59E0B]/40">
              VAULT
            </span>
          )}
        </div>
      </div>

      {/* Row 2: Status Badge & OS */}
      <div className="flex items-center justify-between gap-1.5 text-xs my-1.5">
        <span
          className={`text-xs font-mono font-medium tracking-wide px-1.5 py-0.5 rounded-sm border ${badge.bg}`}
        >
          {badge.text}
        </span>
        <span className="text-xs text-[#A1A1AA] truncate font-mono" title={host.os}>
          {host.os.replace(' Server', '')}
        </span>
      </div>

      {/* Row 3: Services Summary with Port Tooltip */}
      <Tooltip
        placement="top-end"
        offsetPx={6}
        dataOverlay="node-ports-tooltip"
        content={
          host.services.length > 0 ? (
            <div className="w-48 space-y-1 font-mono text-xs">
              <div className="text-xs text-[#A1A1AA] uppercase font-bold tracking-wider pb-0.5 border-b border-[#27272A]">
                Listening Ports
              </div>
              {host.services.slice(0, 5).map(s => (
                <div key={s.port} className="flex items-center justify-between">
                  <span className="text-[#10B981] tabular-nums font-bold">{s.port}/{s.protocol}</span>
                  <span className="text-[#D4D4D8] truncate ml-1">{s.name}</span>
                </div>
              ))}
              {host.services.length > 5 && (
                <div className="text-xs text-[#A1A1AA] italic text-right">
                  +{host.services.length - 5} more
                </div>
              )}
            </div>
          ) : null
        }
      >
        <div className="pt-1.5 border-t border-[#27272A] flex items-center justify-between text-xs text-[#A1A1AA] font-mono cursor-pointer">
          <span>Ports:</span>
          <span className="text-[#D4D4D8] font-semibold tabular-nums hover:text-[#FAFAFA] transition-colors">
            {host.services.length} services
          </span>
        </div>
      </Tooltip>
    </div>
  );
});

HostNodeComponent.displayName = 'HostNodeComponent';
