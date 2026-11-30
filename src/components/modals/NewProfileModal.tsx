// src/components/modals/NewProfileModal.tsx
import React, { useState } from 'react';
import { UserPlus, Sparkles, Terminal } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';

const AVATARS = [
  { id: 'specter', label: 'Specter', icon: '👻' },
  { id: 'cypher', label: 'Cypher', icon: '⚡' },
  { id: 'shadow', label: 'Shadow', icon: '🕶️' },
  { id: 'phoenix', label: 'Phoenix', icon: '🔥' },
  { id: 'kraken', label: 'Kraken', icon: '🐙' },
  { id: 'null', label: 'NullByte', icon: '💀' },
];

const HANDLE_SUGGESTIONS = [
  'c1ph3r_01', 'zer0_trace', 'specter_net', 'ghost_kernel',
  'null_pointer', 'root_runner', 'neon_shadow', 'binary_wraith'
];

export const NewProfileModal: React.FC = () => {
  const { activeModal, closeModal, setScreen, addToast } = useUIStore();
  const { createProfile } = useProfileStore();

  const [handle, setHandle] = useState<string>('');
  const [passcode, setPasscode] = useState<string>('');
  const [selectedAvatar, setSelectedAvatar] = useState<string>('specter');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  if (activeModal !== 'new_profile') return null;

  const handleRandomHandle = () => {
    audioSynth.playKeystroke();
    const chosen = HANDLE_SUGGESTIONS[Math.floor(Math.random() * HANDLE_SUGGESTIONS.length)];
    setHandle(chosen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = handle.trim();
    if (!clean) return;

    try {
      setIsSubmitting(true);
      const newProf = await createProfile(clean, selectedAvatar, passcode.trim() || undefined);
      audioSynth.playObjectiveComplete();
      addToast('Operator Initialized', `Welcome to the Red Team, ${newProf.handle}`, 'success');
      closeModal();
      setScreen('hub');
    } catch (err: any) {
      addToast('Creation Error', err.message || 'Failed to create profile', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={activeModal === 'new_profile'}
      onClose={closeModal}
      title="OPERATOR PROVISIONING"
      subtitle="CREATE RED TEAM DOSSIER"
      maxWidth="md"
      headerColor="green"
    >
      <form onSubmit={handleSubmit} className="space-y-5 font-mono text-xs">
        {/* Handle input */}
        <div className="space-y-1.5">
          <label className="text-[#D4D4D8] font-bold uppercase tracking-wider block">
            OPERATOR CALLSIGN / HANDLE
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#10B981] font-mono pointer-events-none">
                &gt;
              </span>
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="e.g. ghost_operator"
                maxLength={20}
                required
                className="w-full bg-[#18181B] border border-[#27272A] focus:border-[#10B981] rounded-sm pl-7 pr-3 py-2 text-[#FAFAFA] font-mono placeholder:text-[#A1A1AA] focus:outline-none"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="md"
              icon={<Sparkles size={14} />}
              onClick={handleRandomHandle}
              title="Generate random callsign"
            >
              RND
            </Button>
          </div>
        </div>

        {/* Avatar Selection */}
        <div className="space-y-2">
          <label className="text-[#D4D4D8] font-bold uppercase tracking-wider block">
            IDENTITY EMBLEM
          </label>
          <div className="grid grid-cols-3 gap-2">
            {AVATARS.map(av => (
              <button
                key={av.id}
                type="button"
                onClick={() => {
                  audioSynth.playKeystroke();
                  setSelectedAvatar(av.id);
                }}
                className={`flex items-center gap-2 p-2.5 rounded-sm border transition-colors ${
                  selectedAvatar === av.id
                    ? 'bg-[#10B981]/15 border-[#10B981] text-[#FAFAFA]'
                    : 'bg-[#18181B] border-[#27272A] text-[#D4D4D8] hover:border-[#3F3F46]'
                }`}
              >
                <span className="text-xl">{av.icon}</span>
                <span className="font-mono text-xs font-semibold">{av.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Passcode input (optional security) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[#D4D4D8] font-bold uppercase tracking-wider block">
              OPERATOR PASSCODE / PIN (OPTIONAL)
            </label>
            <span className="text-xs text-[#A1A1AA]">Encrypts dossier with salted hash</span>
          </div>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#38BDF8] font-mono pointer-events-none">
              #
            </span>
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Leave empty or enter secret passcode..."
              maxLength={32}
              className="w-full bg-[#18181B] border border-[#27272A] focus:border-[#38BDF8] rounded-sm pl-7 pr-3 py-2 text-[#FAFAFA] font-mono placeholder:text-[#A1A1AA] focus:outline-none"
            />
          </div>
        </div>

        {/* Perks description */}
        <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3 text-xs text-[#D4D4D8] space-y-1">
          <div className="text-[#38BDF8] font-bold">INITIAL STIPEND &amp; LOADOUT:</div>
          <div>• Starting Balance: <span className="text-[#FAFAFA] font-semibold">¤ 500 Credits</span></div>
          <div>• Starting Standing: <span className="text-[#FAFAFA] font-semibold">✦ 10 Reputation</span></div>
          <div>• Base Toolset: <span className="text-[#FAFAFA] font-semibold">Nmap Scanner, Hashcat v6, Blue Lab SIEM</span></div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={closeModal}
          >
            CANCEL
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={!handle.trim() || isSubmitting}
            icon={<UserPlus size={14} />}
          >
            INITIALIZE OPERATOR
          </Button>
        </div>
      </form>
    </Modal>
  );
};
