// src/components/hacknet/HacknetBootModal.tsx
// Legacy Boot Modal (Detached from LandingScreen; R4 cleaned)

import React, { useState } from 'react';
import { Terminal, Zap, X } from 'lucide-react';
import { useProfileStore } from '../../store/profileStore';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';

interface HacknetBootModalProps {
  onClose: () => void;
}

export const HacknetBootModal: React.FC<HacknetBootModalProps> = ({ onClose }) => {
  const { currentProfile, createProfile } = useProfileStore();
  const { generateContracts, startOperation } = useGameStore();
  const { setScreen } = useUIStore();

  const [handle, setHandle] = useState<string>(currentProfile?.handle || 'Operator');
  const [isBooting, setIsBooting] = useState<boolean>(false);

  const handleBoot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBooting) return;
    setIsBooting(true);
    audioSynth.playCommandSubmit();

    try {
      let profile = currentProfile;
      if (!profile) {
        const cleanHandle = handle.trim() || 'Operator';
        profile = await createProfile(cleanHandle);
      }

      generateContracts(profile.rep);
      const contract = useGameStore.getState().contractsList[0];
      if (contract) {
        await startOperation(profile.id, contract);
      }

      setScreen('workspace');
      onClose();
    } catch (err) {
      console.error('Failed to launch workspace:', err);
      setIsBooting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/90 backdrop-blur-md select-none font-mono">
      <div className="max-w-lg w-full bg-[#121215] border border-[#27272A] rounded-md p-6 relative text-xs text-[#D4D4D8] space-y-4">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors"
          aria-label="Close"
        >
          <X size={16} />
        </button>

        <div className="flex items-center gap-3 pb-3 border-b border-[#27272A]">
          <div className="w-10 h-10 rounded-sm bg-[#38BDF8]/15 border border-[#38BDF8] text-[#38BDF8] flex items-center justify-center">
            <Terminal size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#FAFAFA] tracking-widest uppercase">
              GRIDSHIELD // SANDBOX INITIALIZATION
            </h2>
            <span className="text-xs text-[#38BDF8] block mt-0.5">
              DUAL-HAT EDUCATIONAL WORKSPACE
            </span>
          </div>
        </div>

        <form onSubmit={handleBoot} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs text-[#38BDF8] uppercase font-bold tracking-wider block">
              ENTER OPERATOR HANDLE:
            </label>
            <div className="flex items-center bg-[#09090B] border border-[#27272A] rounded-sm px-2.5 py-2">
              <span className="text-[#10B981] font-bold mr-2">&gt;</span>
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                maxLength={20}
                placeholder="Enter handle..."
                className="bg-transparent text-[#FAFAFA] font-mono text-xs focus:outline-none flex-1"
                autoFocus
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isBooting}
            className="w-full py-3 rounded-sm font-bold text-xs tracking-widest uppercase transition-colors flex items-center justify-center gap-2 bg-[#10B981] text-[#09090B] hover:opacity-90"
          >
            <Zap size={14} />
            <span>{isBooting ? 'INITIALIZING WORKSPACE...' : 'LAUNCH RED LAB'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
