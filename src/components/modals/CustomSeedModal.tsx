// src/components/modals/CustomSeedModal.tsx
// Shareable Seed Deployer & Custom Procedural Operation Generator

import React, { useState, useEffect } from 'react';
import { Play, Sparkles, Copy, Check, Terminal, Shield, RefreshCw, Cpu, ExternalLink } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useGameStore, ContractBrief } from '../../store/gameStore';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';
import { generateShareableSeed, parseShareableSeed } from '../../engine/prng';
import { generateProceduralContract } from '../../engine/hydrator';

interface CustomSeedModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CustomSeedModal: React.FC<CustomSeedModalProps> = ({ isOpen, onClose }) => {
  const { currentProfile } = useProfileStore();
  const { deployCustomSeed } = useGameStore();
  const { setScreen, addToast } = useUIStore();

  const [seedInput, setSeedInput] = useState<string>('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [selectedIndustry, setSelectedIndustry] = useState<string>('FINANCE');
  const [selectedFocus, setSelectedFocus] = useState<'WEB' | 'AD' | 'CLOUD' | 'FULL'>('FULL');
  const [previewContract, setPreviewContract] = useState<ContractBrief | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // Initialize with a fresh seed when modal opens
  useEffect(() => {
    if (isOpen && !seedInput) {
      handleGenerateRandom();
    }
  }, [isOpen]);

  // Live preview updates when seed changes
  useEffect(() => {
    if (!seedInput.trim()) {
      setPreviewContract(null);
      return;
    }
    try {
      const parsed = parseShareableSeed(seedInput.trim());
      if (parsed) {
        setSelectedDifficulty(parsed.difficulty);
        setSelectedIndustry(parsed.industry);
        setSelectedFocus(parsed.focus);
      }
      const contract = generateProceduralContract(seedInput.trim());
      setPreviewContract(contract);
    } catch {
      setPreviewContract(null);
    }
  }, [seedInput]);

  const handleGenerateRandom = () => {
    audioSynth.playKeystroke();
    const newSeed = generateShareableSeed(selectedDifficulty, selectedIndustry, selectedFocus);
    setSeedInput(newSeed);
  };

  const handleCopySeed = async () => {
    if (!seedInput) return;
    try {
      await navigator.clipboard.writeText(seedInput);
      setCopied(true);
      audioSynth.playKeystroke();
      addToast('Seed Copied', 'Shareable seed copied to clipboard', 'info');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handlePasteSeed = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setSeedInput(text.trim());
        audioSynth.playKeystroke();
        addToast('Seed Pasted', text.trim(), 'info');
      }
    } catch {
      addToast('Clipboard Access Denied', 'Paste manually using Ctrl+V', 'error');
    }
  };

  const handleDeploy = async () => {
    if (!currentProfile || !previewContract) return;
    audioSynth.playCommandSubmit();
    try {
      await deployCustomSeed(currentProfile.id, previewContract.seed);
      addToast('Custom Operation Deployed', `Target: ${previewContract.targetCompany}`, 'success');
      onClose();
      setScreen('workspace');
    } catch (e) {
      addToast('Deployment Error', 'Failed to initialize procedural seed', 'error');
    }
  };

  const getDifficultyBadges = (diff: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <span
        key={i}
        className={`text-xs ${i < diff ? 'text-[#F43F5E]' : 'text-[#27272A]'}`}
      >
        ▲
      </span>
    ));
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="CUSTOM SEED // INTEL INJECTION"
      maxWidth="2xl"
    >
      <div className="space-y-5 text-sm">
        <p className="text-xs text-[#D4D4D8] leading-relaxed">
          Input or generate a shareable seed (<code className="text-[#10B981] font-mono">PHANTOM-[Diff]-[Industry]-[Focus]-[Seed]</code>) to deploy a deterministic target environment.
        </p>

        {/* Input Bar & Affordances */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[#A1A1AA] uppercase tracking-wider block">
            Shareable Seed Code
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value.toUpperCase())}
                placeholder="PHANTOM-3-FINANCE-FULL-8675309"
                className="w-full px-3 py-2 bg-[#18181B] border border-[#27272A] rounded-sm font-mono text-sm text-[#38BDF8] focus:outline-none focus:border-[#10B981] tracking-wider placeholder:text-[#A1A1AA]"
              />
            </div>

            <Button
              variant="secondary"
              size="sm"
              icon={copied ? <Check size={14} className="text-[#10B981]" /> : <Copy size={14} />}
              onClick={handleCopySeed}
              title="Copy seed"
            >
              {copied ? 'COPIED' : 'COPY'}
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={handlePasteSeed}
              title="Paste from clipboard"
            >
              PASTE
            </Button>

            <Button
              variant="blue"
              size="sm"
              icon={<Sparkles size={14} />}
              onClick={handleGenerateRandom}
              title="Generate new random seed"
            >
              RANDOM
            </Button>
          </div>
        </div>

        {/* Generator Controls */}
        <div className="bg-[#18181B] border border-[#27272A] rounded-md p-3 space-y-3">
          <div className="text-xs font-bold text-[#FAFAFA] uppercase flex items-center justify-between">
            <span>PROCEDURAL SEED GENERATOR PREFERENCES</span>
            <span className="text-[#10B981] font-mono">STANDARDIZED FORMAT</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <span className="text-xs text-[#A1A1AA] block mb-1">Difficulty Level</span>
              <div className="flex gap-1">
                {([1, 2, 3, 4, 5] as const).map(d => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setSelectedDifficulty(d);
                      const newSeed = generateShareableSeed(d, selectedIndustry, selectedFocus);
                      setSeedInput(newSeed);
                    }}
                    className={`flex-1 py-1 rounded-sm text-xs font-mono font-bold transition-colors border ${
                      selectedDifficulty === d
                        ? 'bg-[#F43F5E] border-[#F43F5E] text-[#FAFAFA]'
                        : 'bg-[#09090B] text-[#D4D4D8] hover:text-[#FAFAFA] border-[#27272A]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-xs text-[#A1A1AA] block mb-1">Industry Sector</span>
              <select
                value={selectedIndustry}
                onChange={(e) => {
                  setSelectedIndustry(e.target.value);
                  const newSeed = generateShareableSeed(selectedDifficulty, e.target.value, selectedFocus);
                  setSeedInput(newSeed);
                }}
                className="w-full px-2 py-1 bg-[#09090B] border border-[#27272A] rounded-sm text-[#FAFAFA] text-xs font-mono focus:outline-none focus:border-[#10B981]"
              >
                <option value="FINANCE">Finance &amp; Banking</option>
                <option value="LOGISTICS">Supply Chain &amp; Logistics</option>
                <option value="AEROSPACE">Aerospace &amp; Defense</option>
                <option value="SAAS">Cloud Infrastructure</option>
                <option value="HEALTHCARE">Health Sciences</option>
                <option value="ENERGY">Critical Energy Grid</option>
              </select>
            </div>

            <div>
              <span className="text-xs text-[#A1A1AA] block mb-1">Operational Focus</span>
              <select
                value={selectedFocus}
                onChange={(e) => {
                  const val = e.target.value as 'WEB' | 'AD' | 'CLOUD' | 'FULL';
                  setSelectedFocus(val);
                  const newSeed = generateShareableSeed(selectedDifficulty, selectedIndustry, val);
                  setSeedInput(newSeed);
                }}
                className="w-full px-2 py-1 bg-[#09090B] border border-[#27272A] rounded-sm text-[#FAFAFA] text-xs font-mono focus:outline-none focus:border-[#10B981]"
              >
                <option value="FULL">Full Spectrum (All Phases)</option>
                <option value="WEB">Web App / API Exploit</option>
                <option value="AD">Active Directory &amp; Kerberos</option>
                <option value="CLOUD">Cloud Secrets &amp; Services</option>
              </select>
            </div>
          </div>
        </div>

        {/* Target Dossier Preview */}
        {previewContract ? (
          <div className="bg-[#18181B] border border-[#10B981]/50 rounded-md p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-mono text-[#38BDF8] uppercase font-bold block">
                  {previewContract.industry}
                </span>
                <h4 className="font-mono text-base font-bold text-[#FAFAFA] mt-0.5">
                  {previewContract.title}
                </h4>
              </div>
              <div className="flex items-center gap-1" title={`Difficulty: ${previewContract.difficulty}/5`}>
                {getDifficultyBadges(previewContract.difficulty)}
              </div>
            </div>

            <p className="text-xs text-[#D4D4D8] leading-relaxed">
              {previewContract.description}
            </p>

            <div className="bg-[#121215] border border-[#27272A] rounded-sm p-2.5 font-mono text-xs">
              <span className="text-[#F43F5E] font-bold block mb-1">CROWN JEWEL OBJECTIVE:</span>
              <span className="text-[#FAFAFA]">{previewContract.crownJewel}</span>
            </div>

            <div className="flex items-center justify-between font-mono text-xs pt-2 border-t border-[#27272A]">
              <div className="flex items-center gap-3">
                <span className="text-[#38BDF8]">¤ {previewContract.rewardCredits} Credits</span>
                <span className="text-[#F59E0B]">✦ {previewContract.rewardRep} Rep</span>
                <span className="text-[#10B981]">+{previewContract.rewardXP} XP</span>
              </div>
              <span className="text-[#A1A1AA]">Par Time: ~{Math.round(previewContract.parTimeSeconds / 60)}m</span>
            </div>
          </div>
        ) : (
          <div className="bg-[#18181B] border border-[#27272A] rounded-md p-6 text-center text-xs text-[#A1A1AA] italic">
            Enter a valid seed above or click &ldquo;Random&rdquo; to preview the target engagement.
          </div>
        )}

        {/* Action Controls */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#27272A]">
          <Button variant="ghost" size="md" onClick={onClose}>
            CANCEL
          </Button>
          <Button
            variant="primary"
            size="md"
            icon={<Play size={15} />}
            disabled={!previewContract}
            onClick={handleDeploy}
          >
            DEPLOY ENGAGEMENT
          </Button>
        </div>
      </div>
    </Modal>
  );
};
