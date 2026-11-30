// src/components/screens/WorkspaceScreen.tsx
// Educational Dual-Hat Red Lab Console (Dockview Workspace + MissionCompass + Walkthrough)

import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Terminal
} from 'lucide-react';
import { Button } from '../ui/Button';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { useProfileStore } from '../../store/profileStore';
import { audioSynth } from '../../engine/audio';
import { MissionCompass } from '../workspace/MissionCompass';
import { ActiveSkillsStrip } from '../workspace/ActiveSkillsStrip';
import { HelpLadderModal } from '../workspace/HelpLadderModal';
import { GiveUpWalkthroughModal } from '../workspace/GiveUpWalkthroughModal';
import { DockWindowManager } from '../dock/DockWindowManager';

export const WorkspaceScreen: React.FC = () => {
  const {
    activeOperation,
    abortOperation,
    generateContracts,
    startOperation,
  } = useGameStore();

  const { setScreen, addToast } = useUIStore();
  const { currentProfile, addXP, addCredits, addRep, createProfile } = useProfileStore();

  const [showHelpLadder, setShowHelpLadder] = useState<boolean>(false);
  const [showWalkthrough, setShowWalkthrough] = useState<boolean>(false);
  const [abortModalOpen, setAbortModalOpen] = useState<boolean>(false);
  const [abortConfirmText, setAbortConfirmText] = useState<string>('');

  // Global Keyboard Shortcuts (Ctrl+H = Help Ladder)
  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setShowHelpLadder(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, []);

  if (!activeOperation) {
    const handleLaunchFirstLight = async () => {
      audioSynth.playCommandSubmit();
      let profile = currentProfile;
      if (!profile) {
        profile = await createProfile('Operator');
      }
      generateContracts(profile.rep);
      const contract = useGameStore.getState().contractsList[0];
      if (contract) {
        await startOperation(profile.id, contract);
      }
    };

    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center font-mono bg-[#09090B]">
        <div className="max-w-md w-full bg-[#121215] border border-[#27272A] rounded-md p-6 space-y-4">
          <div className="w-12 h-12 rounded-sm bg-[#F43F5E]/15 border border-[#F43F5E]/40 text-[#F43F5E] flex items-center justify-center mx-auto">
            <Terminal size={24} />
          </div>
          <h2 className="text-base font-bold text-[#FAFAFA] tracking-widest uppercase">
            NO ACTIVE RED LAB ENGAGEMENT
          </h2>
          <p className="text-xs text-[#D4D4D8] leading-relaxed">
            Stage an authorized Red Team lab from Missions or launch Operation First Light to begin practicing authentic CLI reconnaissance and privilege escalation.
          </p>
          <div className="pt-2 flex flex-col gap-2">
            <Button variant="primary" onClick={handleLaunchFirstLight}>
              LAUNCH OPERATION FIRST LIGHT
            </Button>
            <Button variant="secondary" onClick={() => setScreen('hub')}>
              BROWSE MISSIONS
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Only invoked by GiveUpWalkthroughModal's explicit "Run Step" action (R2)
  const handleWalkthroughStep = (rawCmd: string) => {
    const cmd = rawCmd.trim();
    if (!cmd) return;
    audioSynth.playKeystroke();
    window.dispatchEvent(new CustomEvent('phantom:terminal-input', { detail: { command: cmd } }));
  };

  const handleFinishOperation = async () => {
    const completedCount = activeOperation.objectives.filter(o => o.isCompleted).length;
    await addXP(activeOperation.objectives.reduce((sum, o) => o.isCompleted ? sum + o.xpReward : sum, 0));
    await addCredits(activeOperation.objectives.reduce((sum, o) => o.isCompleted ? sum + o.creditReward : sum, 0));
    await addRep(completedCount > 1 ? 25 : 10);

    addToast('Engagement Concluded', 'Dual-Hat debrief report generated for review', 'success');
    setScreen('debrief');
  };

  const activeHost = activeOperation.hosts[activeOperation.activeHostId] || Object.values(activeOperation.hosts)[0];
  const currentUser = activeHost?.compromiseLevel === 'root'
    ? 'root'
    : (activeHost?.id === 'host_workstation' ? (currentProfile?.handle || 'operator') : 'operator');

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] text-[#FAFAFA] overflow-hidden font-mono">
      <MissionCompass
        operation={activeOperation}
        currentUser={currentUser}
        onOpenHelpLadder={() => setShowHelpLadder(true)}
        onOpenWalkthrough={() => setShowWalkthrough(true)}
        onFinishOperation={handleFinishOperation}
        onAbortOperation={() => setAbortModalOpen(true)}
      />

      <ActiveSkillsStrip />

      <div className="flex-1 min-h-0 min-w-0 overflow-hidden">
        <DockWindowManager />
      </div>

      {showHelpLadder && (
        <HelpLadderModal
          operation={activeOperation}
          onOpenWalkthrough={() => {
            setShowHelpLadder(false);
            setShowWalkthrough(true);
          }}
          onClose={() => setShowHelpLadder(false)}
        />
      )}

      <GiveUpWalkthroughModal
        isOpen={showWalkthrough}
        mode="red"
        onClose={() => setShowWalkthrough(false)}
        onExecuteStep={handleWalkthroughStep}
      />

      {abortModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/85 backdrop-blur-sm">
          <div className="max-w-md w-full bg-[#121215] border border-[#F43F5E] rounded-md p-4 space-y-3">
            <div className="flex items-center gap-2 text-[#F43F5E] font-bold text-xs uppercase">
              <AlertTriangle size={16} />
              <span>CONFIRM ENGAGEMENT ABORT</span>
            </div>
            <p className="text-xs text-[#D4D4D8] leading-relaxed">
              Aborting this engagement will terminate all established lab sessions and mark the contract as <strong className="text-[#F43F5E]">FAILED</strong>.
            </p>
            <div className="space-y-1.5">
              <span className="text-xs text-[#A1A1AA]">
                Type <strong className="text-[#FAFAFA]">ABORT</strong> below to confirm:
              </span>
              <input
                type="text"
                value={abortConfirmText}
                onChange={(e) => setAbortConfirmText(e.target.value)}
                placeholder="Type ABORT..."
                className="w-full px-3 py-2 bg-[#09090B] border border-[#27272A] rounded text-[#FAFAFA] placeholder:text-[#A1A1AA] text-xs focus:outline-none focus:border-[#F43F5E]"
                autoFocus
              />
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setAbortModalOpen(false);
                  setAbortConfirmText('');
                }}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={abortConfirmText !== 'ABORT'}
                onClick={async () => {
                  setAbortModalOpen(false);
                  await abortOperation();
                  addToast('Operation Aborted', 'Engagement marked failed', 'error');
                  setScreen('hub');
                }}
              >
                Confirm Abort
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
