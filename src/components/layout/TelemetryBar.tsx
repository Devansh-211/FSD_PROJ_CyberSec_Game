// src/components/layout/TelemetryBar.tsx
import React, { useEffect, useState } from 'react';
import { ShieldAlert, Clock, Cpu, Volume2, VolumeX, Shield } from 'lucide-react';
import { clsx } from 'clsx';
import { audioSynth } from '../../engine/audio';
import { useRigStore } from '../../store/rigStore';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { useDefenseStore } from '../../store/defenseStore';

interface TelemetryBarProps {
  detectionOverall?: number; // 0 - 100
  tier?: 'green' | 'amber' | 'red' | 'burn';
  activeHost?: string;
  ipAddress?: string;
}

const formatMMSS = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

export const TelemetryBar: React.FC<TelemetryBarProps> = ({
  detectionOverall = 5,
  tier = 'green',
  activeHost = 'workstation',
  ipAddress = '10.0.1.1',
}) => {
  const { currentTier } = useRigStore();
  const { activeOperation } = useGameStore();
  const { currentScreen } = useUIStore();
  const { activeScenario, selectedHostId } = useDefenseStore();

  const [timeStr, setTimeStr] = useState<string>('');
  const [isMuted, setIsMuted] = useState<boolean>(() => audioSynth.getMuted());

  const isBlueLab = currentScreen === 'defense';
  const defenseHost = isBlueLab && activeScenario
    ? (activeScenario.hosts[selectedHostId] || Object.values(activeScenario.hosts)[0])
    : null;

  const displayHost = defenseHost ? defenseHost.name : activeHost;
  const displayIp = defenseHost ? defenseHost.ip : ipAddress;
  const displayRole = isBlueLab ? 'Blue Team' : 'Red Team';

  const parTime = activeOperation?.parTimeSeconds || 600;
  const elapsed = activeOperation?.elapsedSeconds || 0;
  const remaining = Math.max(0, parTime - elapsed);
  const isOvertime = Boolean(activeOperation && elapsed > parTime);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(now.toTimeString().split(' ')[0] + ' UTC');
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <footer className="h-7 bg-[#09090B] border-t border-[#27272A] flex items-center justify-between px-3 font-mono text-xs text-[#D4D4D8] select-none shrink-0 z-40 tabular-nums">
      {/* Left: Detection Heat + Par Time */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-1.5">
          <ShieldAlert
            size={13}
            className={
              tier === 'green'
                ? 'text-[#10B981]'
                : tier === 'amber'
                ? 'text-[#F59E0B]'
                : 'text-[#F43F5E]'
            }
          />
          <span className="font-semibold text-[#FAFAFA]">DETECTION HEAT:</span>
          <div className="w-16 h-1.5 bg-[#18181B] rounded-sm overflow-hidden border border-[#27272A] hidden sm:flex">
            <div
              className={clsx('h-full transition-all duration-300', {
                'bg-[#10B981]': tier === 'green',
                'bg-[#F59E0B]': tier === 'amber',
                'bg-[#F43F5E]': tier === 'red' || tier === 'burn',
              })}
              style={{ width: `${Math.min(100, Math.max(2, detectionOverall))}%` }}
            />
          </div>
          <span
            className={clsx('font-bold tabular-nums', {
              'text-[#10B981]': tier === 'green',
              'text-[#F59E0B]': tier === 'amber',
              'text-[#F43F5E]': tier === 'red' || tier === 'burn',
            })}
          >
            {detectionOverall}%
          </span>
        </div>

        {activeOperation && (
          <div
            className={clsx('hidden md:flex items-center gap-1.5 px-2 py-0.5 rounded-sm border', {
              'bg-[#F43F5E]/15 border-[#F43F5E] text-[#F43F5E]': isOvertime,
              'bg-[#18181B] border-[#27272A] text-[#FAFAFA]': !isOvertime,
            })}
          >
            <Clock size={12} className={isOvertime ? 'text-[#F43F5E]' : 'text-[#10B981]'} />
            <span className="text-[#A1A1AA]">PAR TIME:</span>
            <strong className="tabular-nums">
              {isOvertime ? `+${formatMMSS(elapsed - parTime)}` : formatMMSS(remaining)}
            </strong>
          </div>
        )}
      </div>

      {/* Center: Host + Role + Sandbox */}
      <div className="hidden lg:flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-1.5">
          <Cpu size={12} className="text-[#A1A1AA]" />
          <span className="text-[#A1A1AA]">HOST:</span>
          <span className="text-[#FAFAFA] font-semibold truncate max-w-[160px]">{displayHost}</span>
          <span className="text-[#A1A1AA] tabular-nums">({displayIp})</span>
        </div>

        <span className="text-[#3F3F46]">|</span>

        <div className="flex items-center gap-1.5">
          <span className="text-[#A1A1AA]">ROLE:</span>
          <span className={isBlueLab ? 'text-[#38BDF8] font-semibold' : 'text-[#F43F5E] font-semibold'}>
            {displayRole}
          </span>
        </div>

        <span className="text-[#3F3F46]">|</span>

        <div className="flex items-center gap-1.5">
          <Shield size={12} className="text-[#10B981]" />
          <span className="text-[#A1A1AA]">SANDBOX:</span>
          <span className="text-[#10B981] font-semibold">100% Local</span>
        </div>
      </div>

      {/* Right: Rig Tier + Audio + UTC Clock */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-1 bg-[#18181B] border border-[#27272A] px-2 py-0.5 rounded-sm">
          <span className="text-[#A1A1AA]">RIG:</span>
          <span className="text-[#10B981] font-bold tabular-nums">T{currentTier}</span>
        </div>

        <button
          onClick={() => {
            const nextMuted = audioSynth.toggleMute();
            setIsMuted(nextMuted);
          }}
          className="px-1.5 py-0.5 hover:text-[#FAFAFA] rounded-sm hover:bg-[#18181B] text-[#D4D4D8] transition-colors flex items-center gap-1 focus:outline-none"
          title={isMuted ? 'Unmute Audio Synthesizer' : 'Mute Audio Synthesizer'}
          aria-label={isMuted ? 'Unmute Audio' : 'Mute Audio'}
        >
          {isMuted ? (
            <VolumeX size={12} className="text-[#F43F5E]" />
          ) : (
            <Volume2 size={12} className="text-[#10B981]" />
          )}
          <span className="hidden sm:inline text-xs">
            AUDIO: {isMuted ? 'Muted' : 'On'}
          </span>
        </button>

        <div className="hidden md:flex items-center gap-1 text-[#A1A1AA]">
          <Clock size={12} />
          <span className="text-[#D4D4D8] tabular-nums">{timeStr}</span>
        </div>
      </div>
    </footer>
  );
};
