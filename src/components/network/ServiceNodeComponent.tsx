// src/components/network/ServiceNodeComponent.tsx
// React Flow Node Component for Municipal Services in Dependency View

import React from 'react';
import { Handle, Position } from '@xyflow/react';
import {
  Zap,
  Droplets,
  Bus,
  PhoneCall,
  Activity,
  Anchor,
  Compass,
  FileText,
  Trash2,
  Users,
  AlertTriangle,
  CheckCircle,
  AlertOctagon,
  LucideIcon,
} from 'lucide-react';
import { Service, ServiceSector } from '../../engine/resilience/types';

const SECTOR_ICONS: Record<ServiceSector, LucideIcon> = {
  power: Zap,
  water: Droplets,
  transit: Bus,
  dispatch: PhoneCall,
  hospital: Activity,
  port: Anchor,
  traffic: Compass,
  portal: FileText,
  waste: Trash2,
};

const SECTOR_COLORS: Record<ServiceSector, { border: string; bg: string; text: string; badge: string }> = {
  power: { border: 'border-amber-500/50', bg: 'bg-[#121215]', text: 'text-[#F59E0B]', badge: 'bg-[#F59E0B]/15 text-[#F59E0B]' },
  water: { border: 'border-sky-500/50', bg: 'bg-[#121215]', text: 'text-[#38BDF8]', badge: 'bg-[#38BDF8]/15 text-[#38BDF8]' },
  transit: { border: 'border-emerald-500/50', bg: 'bg-[#121215]', text: 'text-[#10B981]', badge: 'bg-[#10B981]/15 text-[#10B981]' },
  dispatch: { border: 'border-rose-500/50', bg: 'bg-[#121215]', text: 'text-[#F43F5E]', badge: 'bg-[#F43F5E]/15 text-[#F43F5E]' },
  hospital: { border: 'border-rose-500/50', bg: 'bg-[#121215]', text: 'text-[#F43F5E]', badge: 'bg-[#F43F5E]/15 text-[#F43F5E]' },
  port: { border: 'border-sky-500/50', bg: 'bg-[#121215]', text: 'text-[#38BDF8]', badge: 'bg-[#38BDF8]/15 text-[#38BDF8]' },
  traffic: { border: 'border-amber-500/50', bg: 'bg-[#121215]', text: 'text-[#F59E0B]', badge: 'bg-[#F59E0B]/15 text-[#F59E0B]' },
  portal: { border: 'border-[#3F3F46]', bg: 'bg-[#121215]', text: 'text-[#D4D4D8]', badge: 'bg-[#27272A] text-[#D4D4D8]' },
  waste: { border: 'border-amber-500/50', bg: 'bg-[#121215]', text: 'text-[#F59E0B]', badge: 'bg-[#F59E0B]/15 text-[#F59E0B]' },
};

export interface ServiceNodeData {
  service: Service;
  selected?: boolean;
  onSelect?: (serviceId: string) => void;
}

export const ServiceNodeComponent: React.FC<{ data: ServiceNodeData }> = ({ data }) => {
  const { service, selected } = data;
  const sectorTheme = SECTOR_COLORS[service.sector] || SECTOR_COLORS.power;
  const Icon = SECTOR_ICONS[service.sector] || Zap;

  const status = service.status || 'operational';
  const statusColor = {
    operational: 'text-[#10B981] bg-[#10B981]/15 border-[#10B981]/40',
    degraded: 'text-[#F59E0B] bg-[#F59E0B]/15 border-[#F59E0B]/40',
    offline: 'text-[#F43F5E] bg-[#F43F5E]/15 border-[#F43F5E]/40',
  }[status];

  const StatusIcon = {
    operational: CheckCircle,
    degraded: AlertTriangle,
    offline: AlertOctagon,
  }[status];

  return (
    <div
      onClick={() => data.onSelect?.(service.id)}
      className={`w-[270px] rounded-md border font-mono select-none transition-colors cursor-pointer ${
        selected ? 'ring-2 ring-[#38BDF8]' : ''
      } ${sectorTheme.border} ${sectorTheme.bg} p-3`}
    >
      <Handle type="target" position={Position.Left} className="!w-2 !h-2 !bg-[#38BDF8] !border-none" />

      {/* Header with Sector icon & Status */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#27272A]">
        <div className="flex items-center gap-2">
          <div className={`p-1 rounded ${sectorTheme.badge}`}>
            <Icon size={14} className={sectorTheme.text} />
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
            {service.sector}
          </span>
        </div>
        <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-xs border uppercase font-bold ${statusColor}`}>
          <StatusIcon size={12} />
          <span>{status}</span>
        </div>
      </div>

      {/* Service Name */}
      <div className="text-xs font-bold text-[#FAFAFA] tracking-wide truncate mb-2" title={service.name}>
        {service.name}
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-2 text-xs mb-2">
        <div className="bg-[#18181B] px-2 py-1 rounded border border-[#27272A] flex items-center gap-1.5">
          <Users size={12} className="text-[#38BDF8]" />
          <span className="text-[#D4D4D8]">{(service.populationServed / 1000).toFixed(0)}k pop</span>
        </div>

        <div className="bg-[#18181B] px-2 py-1 rounded border border-[#27272A] flex items-center justify-between">
          <span className="text-[#A1A1AA]">RTO:</span>
          <span className="text-[#FAFAFA] font-bold">{service.rtoMinutes}m</span>
        </div>
      </div>

      {/* Vulnerable Index & Criticality Footer */}
      <div className="flex items-center justify-between pt-1.5 text-xs text-[#A1A1AA] border-t border-[#27272A]">
        <div className="flex items-center gap-1">
          <span className="text-[#A1A1AA]">Vuln:</span>
          <span className={service.vulnerableIndex >= 0.8 ? 'text-[#F43F5E] font-bold' : 'text-[#D4D4D8]'}>
            {(service.vulnerableIndex * 100).toFixed(0)}%
          </span>
        </div>
        <div className="flex items-center gap-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <span
              key={i}
              className={`w-1.5 h-1.5 rounded-full ${
                i < service.criticality ? 'bg-[#F59E0B]' : 'bg-[#27272A]'
              }`}
            />
          ))}
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="!w-2 !h-2 !bg-[#10B981] !border-none" />
    </div>
  );
};
