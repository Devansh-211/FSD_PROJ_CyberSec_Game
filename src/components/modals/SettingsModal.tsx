import React, { useState } from 'react';
import { Volume2, VolumeX, Download, Upload, Trash2, Sparkles, Key, Eye, EyeOff } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useUIStore } from '../../store/uiStore';
import { useProfileStore } from '../../store/profileStore';
import { audioSynth } from '../../engine/audio';
import { exportProfileData, importProfileData } from '../../db/persistence';
import { db } from '../../db/database';
import { getStoredGeminiKey, setStoredGeminiKey, isGeminiEnabled, setGeminiEnabled } from '../../engine/geminiHydrator';

export const SettingsModal: React.FC = () => {
  const { activeModal, closeModal, addToast } = useUIStore();
  const { currentProfile, loadAllProfiles } = useProfileStore();

  const [volume, setVolume] = useState<number>(0.5);
  const [isMuted, setIsMuted] = useState<boolean>(audioSynth.getMuted());
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [confirmPurgeOpen, setConfirmPurgeOpen] = useState<boolean>(false);

  const [geminiKey, setGeminiKey] = useState<string>(getStoredGeminiKey());
  const [geminiOn, setGeminiOn] = useState<boolean>(isGeminiEnabled());
  const [showKey, setShowKey] = useState<boolean>(false);

  if (activeModal !== 'settings') return null;

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    audioSynth.setVolume(val);
  };

  const handleToggleMute = () => {
    const muted = audioSynth.toggleMute();
    setIsMuted(muted);
  };

  const handleExport = async () => {
    if (!currentProfile) return;
    try {
      setIsExporting(true);
      const jsonStr = await exportProfileData(currentProfile.id);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gridshield_profile_${currentProfile.handle}_${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('Backup Exported', 'Profile archive saved with CRC32 verification', 'success');
    } catch (err: any) {
      addToast('Export Failed', err.message || 'Error exporting profile', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsImporting(true);
      const text = await file.text();
      const imported = await importProfileData(text);
      await loadAllProfiles();
      addToast('Profile Imported', `Restored profile: ${imported.handle}`, 'success');
      closeModal();
    } catch (err: any) {
      addToast('Import Failed', err.message || 'Invalid or corrupt backup JSON', 'error');
    } finally {
      setIsImporting(false);
    }
  };

  const handleFactoryReset = async () => {
    await db.delete();
    window.location.reload();
  };

  return (
    <Modal
      isOpen={activeModal === 'settings'}
      onClose={closeModal}
      title="SYSTEM CONFIGURATION"
      subtitle="AUDIO // AI HYDRATOR // DATA ARCHIVE"
      maxWidth="md"
      headerColor="green"
    >
      <div className="space-y-6 font-mono text-xs">
        {/* Audio Section */}
        <div className="space-y-3">
          <span className="text-[#10B981] font-bold uppercase tracking-wider block border-b border-[#27272A] pb-1">
            AUDIO SYNTHESIZER
          </span>
          <div className="flex items-center justify-between">
            <span className="text-[#D4D4D8]">Master SFX Volume</span>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={handleVolumeChange}
                className="w-32 accent-[#10B981] cursor-pointer"
              />
              <span className="w-10 text-right font-bold text-[#FAFAFA] tabular-nums">
                {Math.round(volume * 100)}%
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[#D4D4D8]">Mute Audio</span>
            <Button
              variant={isMuted ? 'red' : 'secondary'}
              size="sm"
              icon={isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              onClick={handleToggleMute}
            >
              {isMuted ? 'MUTED' : 'ENABLED'}
            </Button>
          </div>
        </div>

        {/* Gemini AI Narrative Enrichment Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-[#27272A] pb-1">
            <span className="text-[#38BDF8] font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles size={14} />
              GEMINI AI HYDRATOR (OPTIONAL)
            </span>
            <Button
              variant={geminiOn ? 'blue' : 'secondary'}
              size="sm"
              onClick={() => {
                const next = !geminiOn;
                setGeminiOn(next);
                setGeminiEnabled(next);
                addToast('AI Hydrator', next ? 'Gemini content enrichment enabled' : 'Switched to 100% offline procedural hydrator', 'info');
              }}
            >
              {geminiOn ? 'ACTIVE' : 'OFFLINE MODE'}
            </Button>
          </div>

          <p className="text-xs text-[#D4D4D8] leading-relaxed">
            GRIDSHIELD // OS is 100% playable offline. When an API key is provided, Gemini enriches procedural company backgrounds, IT memos, and debriefs locally.
          </p>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[#A1A1AA] text-xs">Google Gemini API Key</span>
              {geminiKey && (
                <button
                  type="button"
                  onClick={() => {
                    setGeminiKey('');
                    setStoredGeminiKey('');
                    addToast('API Key Cleared', 'Removed local Gemini key', 'info');
                  }}
                  className="text-xs text-[#F43F5E] hover:underline"
                >
                  Clear Key
                </button>
              )}
            </div>

            <div className="relative flex items-center">
              <input
                type={showKey ? 'text' : 'password'}
                value={geminiKey}
                onChange={(e) => {
                  const val = e.target.value;
                  setGeminiKey(val);
                  setStoredGeminiKey(val);
                }}
                placeholder="AIzaSy..."
                className="w-full pl-8 pr-10 py-1.5 bg-[#18181B] border border-[#27272A] rounded-sm text-[#FAFAFA] text-xs font-mono placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#38BDF8]"
              />
              <Key size={13} className="absolute left-2.5 text-[#A1A1AA]" />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2.5 text-[#A1A1AA] hover:text-[#FAFAFA]"
              >
                {showKey ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </div>
          </div>
        </div>

        {/* Persistence Section */}
        <div className="space-y-3">
          <span className="text-[#10B981] font-bold uppercase tracking-wider block border-b border-[#27272A] pb-1">
            PERSISTENCE & ARCHIVE
          </span>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Download size={14} />}
              onClick={handleExport}
              disabled={!currentProfile || isExporting}
              className="flex-1"
            >
              EXPORT PROFILE (CRC32)
            </Button>

            <label className="flex-1">
              <input
                type="file"
                accept=".json"
                onChange={handleImportFile}
                className="hidden"
                disabled={isImporting}
              />
              <span className="inline-flex w-full items-center justify-center font-mono font-medium tracking-wider uppercase text-xs px-2.5 py-1.5 gap-1.5 rounded-sm bg-[#18181B] text-[#FAFAFA] border border-[#27272A] hover:bg-[#27272A] hover:border-[#3F3F46] cursor-pointer select-none">
                <Upload size={14} />
                RESTORE ARCHIVE
              </span>
            </label>
          </div>
        </div>

        {/* Danger Zone */}
        <div className="space-y-2 pt-2 border-t border-[#F43F5E]/30">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[#F43F5E] font-bold block text-xs">PURGE RUNTIME STORAGE</span>
              <span className="text-[#A1A1AA] text-xs">Wipes all profiles and resets IndexedDB</span>
            </div>
            {!confirmPurgeOpen ? (
              <Button
                variant="red"
                size="sm"
                icon={<Trash2 size={13} />}
                onClick={() => setConfirmPurgeOpen(true)}
              >
                PURGE
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmPurgeOpen(false)}
                >
                  CANCEL
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={<Trash2 size={13} />}
                  onClick={handleFactoryReset}
                >
                  CONFIRM PURGE
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
