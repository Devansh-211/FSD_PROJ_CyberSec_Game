// src/components/hacknet/HacknetRamBar.tsx
// Legacy RAM Bar (Detached from active workspace; R4 cleaned)

import React from 'react';
import { Cpu, Activity } from 'lucide-react';
import { useHacknetStore, ActiveProcess } from '../../store/hacknetStore';

export const HacknetRamBar: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { totalRam, activeProcesses } = useHacknetStore();

  const allocatedRam = activeProcesses.reduce((acc, p) => acc + p.ramMb, 0);
  const usedPercent = Math.min(100, Math.round((allocatedRam / totalRam) * 100));

  return (
    <div className={`bg-[#121215] border border-[#27272A] rounded-sm p-2 font-mono text-xs select-none ${className}`}>
      <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-[#27272A]">
        <div className="flex items-center gap-1.5">
          <Cpu size={14} className="text-[#38BDF8]" />
          <span className="font-bold tracking-wider text-[#FAFAFA] text-xs">
            RIG MEMORY ALLOCATION
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#A1A1AA]">USED:</span>
          <span className={`font-bold tabular-nums ${usedPercent > 80 ? 'text-[#F43F5E]' : 'text-[#38BDF8]'}`}>
            {allocatedRam} MB / {totalRam} MB
          </span>
          <span className="text-[#A1A1AA]">({usedPercent}%)</span>
        </div>
      </div>

      <div className="w-full h-2 bg-[#18181B] rounded-sm overflow-hidden border border-[#27272A] relative mb-2">
        <div
          className={`h-full transition-all duration-300 ${usedPercent > 85 ? 'bg-[#F43F5E]' : 'bg-[#38BDF8]'}`}
          style={{ width: `${usedPercent}%` }}
        />
      </div>

      {activeProcesses.length === 0 ? (
        <div className="text-xs text-[#A1A1AA] flex items-center justify-between py-1 px-2 bg-[#09090B] rounded border border-[#27272A]">
          <span className="flex items-center gap-1">
            <Activity size={12} className="text-[#A1A1AA]" />
            MEMORY STANDBY // NO RUNNING PROCESSES
          </span>
          <span className="text-[#D4D4D8]">{totalRam - allocatedRam} MB AVAILABLE</span>
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {activeProcesses.map((proc: ActiveProcess) => (
            <div
              key={proc.pid}
              className="flex-1 min-w-[140px] max-w-[240px] bg-[#18181B] border border-[#38BDF8]/50 rounded-sm p-1.5 relative overflow-hidden flex flex-col justify-between"
            >
              <div
                className="absolute left-0 top-0 bottom-0 bg-[#38BDF8]/15 transition-all duration-150 pointer-events-none"
                style={{ width: `${proc.progress}%` }}
              />
              <div className="flex items-center justify-between relative z-10">
                <span className="font-bold text-xs truncate text-[#38BDF8]">
                  {proc.name}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-[#D4D4D8] mt-1 relative z-10">
                <span>PID: {proc.pid}</span>
                <span className="font-semibold">{proc.ramMb} MB</span>
                <span className="text-[#38BDF8] font-bold">{proc.progress}%</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
