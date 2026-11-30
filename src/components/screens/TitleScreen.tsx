// src/components/screens/TitleScreen.tsx
import React, { useEffect } from 'react';
import { Terminal, Shield, Play, Users, Settings, Award } from 'lucide-react';
import { Button } from '../ui/Button';
import { MatrixRain } from '../effects/MatrixRain';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';

export const TitleScreen: React.FC = () => {
  const { currentProfile, profilesList, loadAllProfiles } = useProfileStore();
  const { setScreen, openModal } = useUIStore();

  useEffect(() => {
    loadAllProfiles();
  }, [loadAllProfiles]);

  const handleStart = () => {
    if (!currentProfile) {
      openModal('new_profile');
    } else {
      setScreen('hub');
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-between p-8 bg-[#09090B] select-none overflow-hidden">
      {/* Background Matrix Rain */}
      <MatrixRain opacity={0.14} />

      {/* Top Bar Branding */}
      <div className="w-full max-w-5xl flex items-center justify-between z-10 font-mono text-xs text-[#A1A1AA]">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#10B981]" />
          <span className="text-[#10B981] font-bold">KERNEL STATUS: ONLINE</span>
          <span className="hidden sm:inline text-[#3F3F46]">|</span>
          <span className="hidden sm:inline text-[#D4D4D8]">SANDBOX ISOLATION ENFORCED</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="tabular-nums text-[#D4D4D8]">v1.0.4-RELEASE</span>
          <button
            onClick={() => openModal('safety')}
            className="text-[#D4D4D8] hover:text-[#FAFAFA] flex items-center gap-1 transition-colors"
          >
            <Shield size={12} className="text-[#10B981]" />
            <span>SAFETY NOTICE</span>
          </button>
        </div>
      </div>

      {/* Hero Title Section */}
      <div className="flex flex-col items-center text-center my-auto z-10 max-w-2xl">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-sm bg-[#18181B] border border-[#27272A] text-[#10B981] font-mono text-xs font-semibold uppercase tracking-widest mb-6">
          <Terminal size={13} />
          <span>DUAL-HAT CYBERSECURITY SANDBOX</span>
        </div>

        <h1 className="font-mono text-5xl sm:text-7xl font-black tracking-tight text-[#FAFAFA] uppercase">
          GRIDSHIELD <span className="text-[#10B981]">//</span> OS
        </h1>

        <p className="font-mono text-sm sm:text-base text-[#D4D4D8] mt-4 max-w-lg leading-relaxed">
          Practice authentic Red Team CLI exploitation and Blue Team SOC incident response in an isolated client-side simulation.
        </p>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-3 mt-8 w-full max-w-sm sm:max-w-md">
          <Button
            variant="primary"
            size="lg"
            icon={<Play size={16} />}
            onClick={handleStart}
            className="w-full flex-1"
          >
            {currentProfile ? `RESUME AS [${currentProfile.handle.toUpperCase()}]` : 'INITIALIZE OPERATOR'}
          </Button>

          <Button
            variant="secondary"
            size="lg"
            icon={<Users size={15} />}
            onClick={() => setScreen('profile_select')}
            className="w-full sm:w-auto"
          >
            DOSSIERS ({profilesList.length})
          </Button>
        </div>

        {/* Current profile quick strip */}
        {currentProfile && (
          <div className="mt-5 flex items-center gap-4 bg-[#121215] border border-[#27272A] px-3.5 py-1.5 rounded-sm font-mono text-xs text-[#D4D4D8]">
            <span className="text-[#FAFAFA] font-semibold flex items-center gap-1.5">
              <span className="text-[#10B981]">●</span> {currentProfile.handle}
            </span>
            <span className="text-[#3F3F46]">|</span>
            <span>RANK: <strong className="text-[#FAFAFA]">{currentProfile.rank}</strong></span>
            <span className="text-[#3F3F46]">|</span>
            <span>CREDITS: <strong className="text-[#FAFAFA] tabular-nums">¤{currentProfile.credits}</strong></span>
          </div>
        )}
      </div>

      {/* Footer Features Strip */}
      <div className="w-full max-w-4xl grid grid-cols-2 md:grid-cols-4 gap-2.5 z-10 font-mono text-xs">
        <div className="bg-[#121215] border border-[#27272A] rounded-md p-2.5 text-left">
          <span className="text-[#10B981] font-bold block mb-0.5">01 // DETERMINISTIC</span>
          <span className="text-[#A1A1AA] text-xs">Procedural topologies generated via Mulberry32 seeds</span>
        </div>
        <div className="bg-[#121215] border border-[#27272A] rounded-md p-2.5 text-left">
          <span className="text-[#FAFAFA] font-bold block mb-0.5">02 // CLIENT-SIDE</span>
          <span className="text-[#A1A1AA] text-xs">100% offline simulation. Zero external network calls</span>
        </div>
        <div className="bg-[#121215] border border-[#27272A] rounded-md p-2.5 text-left">
          <span className="text-[#FAFAFA] font-bold block mb-0.5">03 // DUAL-HAT</span>
          <span className="text-[#A1A1AA] text-xs">Every offensive vector paired with defensive remediations</span>
        </div>
        <div className="bg-[#121215] border border-[#27272A] rounded-md p-2.5 text-left">
          <span className="text-[#FAFAFA] font-bold block mb-0.5">04 // PERSISTENT</span>
          <span className="text-[#A1A1AA] text-xs">Operator dossiers & debrief reports saved in IndexedDB</span>
        </div>
      </div>
    </div>
  );
};

