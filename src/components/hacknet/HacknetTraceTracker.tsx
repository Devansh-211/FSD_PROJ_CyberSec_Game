// src/components/hacknet/HacknetTraceTracker.tsx
// Legacy Trace Tracker (Detached from active workspace; R1/R4 cleaned)

import React, { useEffect } from 'react';
import { AlertTriangle, Radio, Lock } from 'lucide-react';
import { useHacknetStore } from '../../store/hacknetStore';

export const HacknetTraceTracker: React.FC<{ className?: string }> = ({ className = '' }) => {
  const {
    isTracing,
    traceTimeRemaining,
    traceMaxTime,
    traceLocked,
    tickTrace,
  } = useHacknetStore();

  useEffect(() => {
    if (!isTracing) return;
    const interval = setInterval(() => {
      tickTrace(0.1);
    }, 100);
    return () => clearInterval(interval);
  }, [isTracing, tickTrace]);

  if (!isTracing && !traceLocked) {
    return (
      <div className={`bg-[#121215] border border-[#27272A] rounded-sm p-2 font-mono text-xs flex items-center justify-between text-[#A1A1AA] select-none ${className}`}>
        <div className="flex items-center gap-2">
          <Radio size={14} className="text-[#10B981]" />
          <span className="text-xs font-bold text-[#FAFAFA]">NETWORK TELEMETRY STATUS:</span>
          <span className="text-[#10B981] text-xs font-bold">NOMINAL</span>
        </div>
        <span className="text-xs text-[#A1A1AA]">Monitor SIEM telemetry in SOC SIEM tab</span>
      </div>
    );
  }

  const minutes = Math.floor(traceTimeRemaining / 60);
  const seconds = Math.floor(traceTimeRemaining % 60);
  const hundredths = Math.floor((traceTimeRemaining * 100) % 100);
  const timeFormatted = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${hundredths.toString().padStart(2, '0')}`;
  const tracePercent = Math.min(100, Math.max(0, ((traceMaxTime - traceTimeRemaining) / traceMaxTime) * 100));

  return (
    <div className={`bg-[#121215] border-2 border-[#F43F5E] rounded-sm p-2.5 font-mono text-xs select-none ${className}`}>
      {traceLocked ? (
        <div className="flex items-center justify-between text-[#F43F5E]">
          <div className="flex items-center gap-2">
            <Lock size={16} />
            <div>
              <span className="font-bold text-xs uppercase tracking-wider block">
                GATEWAY LOCKOUT ACTIVE
              </span>
              <span className="text-xs text-[#D4D4D8]">
                Source trace completed by SOC. Terminal resetting...
              </span>
            </div>
          </div>
          <span className="text-xs font-bold bg-[#F43F5E]/15 px-2 py-1 rounded border border-[#F43F5E]">
            LOCKOUT
          </span>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#F43F5E]">
              <AlertTriangle size={16} />
              <div>
                <span className="font-bold text-xs tracking-wider uppercase block">
                  WARNING: ACTIVE TRACE DETECTED
                </span>
                <span className="text-xs text-[#D4D4D8]">
                  Target SOC is isolating your gateway IP address.
                </span>
              </div>
            </div>
            <span className="text-lg font-black tracking-widest text-[#F43F5E] tabular-nums font-mono">
              {timeFormatted}
            </span>
          </div>

          <div className="w-full h-2 bg-[#18181B] rounded-sm overflow-hidden border border-[#F43F5E]/50 relative">
            <div
              className="h-full bg-[#F43F5E] transition-all duration-100"
              style={{ width: `${tracePercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-[#D4D4D8]">
            <span>Use CLI commands to clean up or disconnect cleanly.</span>
            <span>{Math.round(tracePercent)}% TRACED</span>
          </div>
        </div>
      )}
    </div>
  );
};
