// src/components/screens/AdminPanelScreen.tsx
// High-Contrast Dark Obsidian Game Master & Developer Admin Panel

import React, { useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Cpu,
  Coins,
  Award,
  Zap,
  RotateCcw,
  Plus,
  Unlock,
  CheckCircle2,
  AlertTriangle,
  Play,
  Flame,
  Bug,
  Server,
  Database,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { useProfileStore } from '../../store/profileStore';
import { useGameStore } from '../../store/gameStore';
import { useDefenseStore } from '../../store/defenseStore';
import { useRigStore } from '../../store/rigStore';
import { useSkillTreeStore } from '../../store/skillTreeStore';
import { useUIStore } from '../../store/uiStore';
import { SKILL_TREE_V2 } from '../../data/skills/branches';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { audioSynth } from '../../engine/audio';

export const AdminPanelScreen: React.FC = () => {
  const { currentProfile, addCredits, addXP, addRep, selectProfile, profilesList } = useProfileStore();
  const { activeOperation, completeObjective, discoverFact, compromiseHost, crackCredential } = useGameStore();
  const { activeScenario, executeCountermeasure, resetScenario } = useDefenseStore();
  const { currentTier, wallet } = useRigStore();
  const { unlockNode, respecSkills } = useSkillTreeStore();
  const { setScreen, addToast } = useUIStore();

  const [activeTab, setActiveTab] = useState<'economy' | 'skills_rig' | 'red_lab' | 'blue_lab' | 'system'>('economy');
  const [customCredits, setCustomCredits] = useState<number>(5000);
  const [customXP, setCustomXP] = useState<number>(2500);
  const [customRep, setCustomRep] = useState<number>(100);

  const handleGrantCredits = async () => {
    audioSynth.playObjectiveComplete();
    await addCredits(customCredits);
    addToast('Admin Override', `Added ¤${customCredits} Credits to active wallet.`, 'success');
  };

  const handleGrantXP = async () => {
    audioSynth.playObjectiveComplete();
    await addXP(customXP);
    addToast('Admin Override', `Added ${customXP} XP to active operator.`, 'success');
  };

  const handleGrantRep = async () => {
    audioSynth.playObjectiveComplete();
    await addRep(customRep);
    addToast('Admin Override', `Added ${customRep} Rep to active operator.`, 'success');
  };

  const handleUnlockAllSkills = async () => {
    audioSynth.playObjectiveComplete();
    for (const node of SKILL_TREE_V2) {
      await unlockNode(node.id);
    }
    addToast('Admin Override', 'All 24 tactical skill nodes unlocked!', 'success');
  };

  const handleResetAllSkills = async () => {
    audioSynth.playAlert('warning');
    await respecSkills();
    addToast('Admin Override', 'Skill tree reset to baseline.', 'info');
  };

  const handleSetRigTier = async (tier: 1 | 2 | 3 | 4 | 5) => {
    audioSynth.playCommandSubmit();
    await useRigStore.getState().setRigTier(tier);
    addToast('Admin Override', `Rig hardware elevated to Tier ${tier}.`, 'success');
  };

  const handleCompleteNextObjective = () => {
    if (!activeOperation) {
      addToast('No Red Lab Op', 'Deploy a mission in MISSIONS first.', 'warning');
      return;
    }
    const uncompleted = activeOperation.objectives.find((o) => !o.isCompleted);
    if (!uncompleted) {
      addToast('All Completed', 'All scoped mission objectives are already satisfied.', 'info');
      return;
    }
    audioSynth.playObjectiveComplete();
    completeObjective(uncompleted.id);
    addToast('Objective Force-Completed', `Resolved: ${uncompleted.description}`, 'success');
  };

  const handleCompromiseAllHosts = () => {
    if (!activeOperation) {
      addToast('No Red Lab Op', 'Deploy a mission in MISSIONS first.', 'warning');
      return;
    }
    audioSynth.playCompromise();
    for (const host of Object.values(activeOperation.hosts)) {
      compromiseHost(host.id, 'root');
    }
    addToast('All Hosts Compromised', 'Granted root compromise across all subnet targets.', 'success');
  };

  const handleCrackAllCreds = () => {
    if (!activeOperation) {
      addToast('No Red Lab Op', 'Deploy a mission in MISSIONS first.', 'warning');
      return;
    }
    audioSynth.playObjectiveComplete();
    for (const cred of activeOperation.credentials) {
      crackCredential(cred.id, cred.password || 'Summer2024!Admin');
    }
    addToast('Credentials Cracked', 'All target password hashes recovered to Evidence Board.', 'success');
  };

  const handleResetHeat = () => {
    if (!activeOperation) {
      addToast('No Red Lab Op', 'Deploy a mission in MISSIONS first.', 'warning');
      return;
    }
    activeOperation.detection.network = 0;
    activeOperation.detection.host = 0;
    activeOperation.detection.identity = 0;
    activeOperation.detection.web = 0;
    activeOperation.detection.email = 0;
    activeOperation.detection.overall = 0;
    activeOperation.detection.tier = 'green';
    useGameStore.setState({ activeOperation: { ...activeOperation } });
    addToast('Heat Purged', 'OpSec detection meters reset to 0% (Silent Phantom).', 'success');
  };

  const handleResolveAllDefenseIncidents = () => {
    if (!activeScenario) {
      addToast('No Blue Lab Scenario', 'Select BLUE & ADMIN first.', 'warning');
      return;
    }
    audioSynth.playObjectiveComplete();
    for (const inc of activeScenario.incidents) {
      executeCountermeasure(inc.requiredAction, inc.targetIdentifier);
    }
    addToast('Threats Neutralized', 'All SIEM intrusion incidents mitigated.', 'success');
  };

  return (
    <div className="h-full w-full bg-[#09090B] text-[#FAFAFA] flex flex-col overflow-hidden font-mono text-xs select-none">
      {/* Top Console Header */}
      <header className="h-11 bg-[#121215] border-b border-[#27272A] px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-sm bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B]">
            <Bug size={14} />
          </div>
          <span className="font-bold text-xs tracking-wider text-[#FAFAFA] uppercase">
            ADMIN CONSOLE <span className="text-[#F59E0B]">//</span> GAME MASTER &amp; DEBUGGER
          </span>
          <Badge variant="amber" size="sm">DEV PRIVILEGED</Badge>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            icon={<ArrowRight size={13} />}
            onClick={() => setScreen('hub')}
          >
            RETURN TO MISSIONS
          </Button>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
        {/* Navigation Sidebar */}
        <aside className="w-full md:w-60 bg-[#121215] border-b md:border-b-0 md:border-r border-[#27272A] p-3 flex flex-col gap-1.5 shrink-0 overflow-y-auto">
          <div className="text-[11px] font-bold text-[#A1A1AA] uppercase tracking-wider mb-1 px-2">
            ADMIN DOMAINS
          </div>

          <button
            onClick={() => setActiveTab('economy')}
            className={`w-full text-left px-3 py-2 rounded flex items-center gap-2 transition-colors ${
              activeTab === 'economy'
                ? 'bg-[#18181B] text-[#10B981] font-bold border border-[#10B981]/40'
                : 'text-[#D4D4D8] hover:bg-[#18181B] hover:text-[#FAFAFA]'
            }`}
          >
            <Coins size={14} />
            <span>Economy &amp; Profile</span>
          </button>

          <button
            onClick={() => setActiveTab('skills_rig')}
            className={`w-full text-left px-3 py-2 rounded flex items-center gap-2 transition-colors ${
              activeTab === 'skills_rig'
                ? 'bg-[#18181B] text-[#10B981] font-bold border border-[#10B981]/40'
                : 'text-[#D4D4D8] hover:bg-[#18181B] hover:text-[#FAFAFA]'
            }`}
          >
            <Cpu size={14} />
            <span>Rig &amp; Skills</span>
          </button>

          <button
            onClick={() => setActiveTab('red_lab')}
            className={`w-full text-left px-3 py-2 rounded flex items-center gap-2 transition-colors ${
              activeTab === 'red_lab'
                ? 'bg-[#18181B] text-[#F43F5E] font-bold border border-[#F43F5E]/40'
                : 'text-[#D4D4D8] hover:bg-[#18181B] hover:text-[#FAFAFA]'
            }`}
          >
            <Terminal size={14} />
            <span>Red Lab Ops</span>
          </button>

          <button
            onClick={() => setActiveTab('blue_lab')}
            className={`w-full text-left px-3 py-2 rounded flex items-center gap-2 transition-colors ${
              activeTab === 'blue_lab'
                ? 'bg-[#18181B] text-[#38BDF8] font-bold border border-[#38BDF8]/40'
                : 'text-[#D4D4D8] hover:bg-[#18181B] hover:text-[#FAFAFA]'
            }`}
          >
            <ShieldCheck size={14} />
            <span>Blue Lab SIEM</span>
          </button>

          <div className="mt-auto pt-3 border-t border-[#27272A] text-[11px] text-[#A1A1AA]">
            Active: <span className="text-[#FAFAFA] font-bold">{currentProfile?.handle || 'None'}</span>
          </div>
        </aside>

        {/* Tab Content Viewport */}
        <main className="flex-1 p-5 overflow-y-auto bg-[#09090B]">
          {/* TAB 1: ECONOMY & PROFILE */}
          {activeTab === 'economy' && (
            <div className="max-w-3xl space-y-5">
              <div>
                <h3 className="text-sm font-bold text-[#FAFAFA] uppercase tracking-wide mb-1">
                  OPERATOR ECONOMY &amp; PROGRESSION CONTROLS
                </h3>
                <p className="text-xs text-[#A1A1AA]">
                  Instantly credit wallet currency, experience points, or reputation rankings.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 bg-[#121215] border border-[#27272A] rounded-md space-y-2.5">
                  <span className="text-xs text-[#A1A1AA] uppercase font-bold block">CREDITS WALLET</span>
                  <div className="text-xl font-bold text-[#10B981] tabular-nums">
                    ¤{currentProfile?.credits ?? 0}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={customCredits}
                      onChange={(e) => setCustomCredits(Number(e.target.value))}
                      className="w-24 bg-[#18181B] border border-[#27272A] rounded p-1.5 text-xs text-[#FAFAFA]"
                    />
                    <Button variant="primary" size="sm" onClick={handleGrantCredits}>
                      + ADD
                    </Button>
                  </div>
                </div>

                <div className="p-3.5 bg-[#121215] border border-[#27272A] rounded-md space-y-2.5">
                  <span className="text-xs text-[#A1A1AA] uppercase font-bold block">EXPERIENCE (XP)</span>
                  <div className="text-xl font-bold text-[#38BDF8] tabular-nums">
                    {currentProfile?.xp ?? 0} XP
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={customXP}
                      onChange={(e) => setCustomXP(Number(e.target.value))}
                      className="w-24 bg-[#18181B] border border-[#27272A] rounded p-1.5 text-xs text-[#FAFAFA]"
                    />
                    <Button variant="blue" size="sm" onClick={handleGrantXP}>
                      + ADD
                    </Button>
                  </div>
                </div>

                <div className="p-3.5 bg-[#121215] border border-[#27272A] rounded-md space-y-2.5">
                  <span className="text-xs text-[#A1A1AA] uppercase font-bold block">REPUTATION</span>
                  <div className="text-xl font-bold text-[#F59E0B] tabular-nums">
                    {currentProfile?.rep ?? 0} REP
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={customRep}
                      onChange={(e) => setCustomRep(Number(e.target.value))}
                      className="w-24 bg-[#18181B] border border-[#27272A] rounded p-1.5 text-xs text-[#FAFAFA]"
                    />
                    <Button variant="secondary" size="sm" onClick={handleGrantRep}>
                      + ADD
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: RIG & SKILLS */}
          {activeTab === 'skills_rig' && (
            <div className="max-w-3xl space-y-5">
              <div>
                <h3 className="text-sm font-bold text-[#FAFAFA] uppercase tracking-wide mb-1">
                  RIG HARDWARE &amp; SKILL TREE OVERRIDES
                </h3>
                <p className="text-xs text-[#A1A1AA]">
                  Force hardware tiers, max out capabilities, or toggle skill unlocks.
                </p>
              </div>

              <div className="p-4 bg-[#121215] border border-[#27272A] rounded-md space-y-3">
                <span className="text-xs text-[#FAFAFA] font-bold uppercase block">
                  HARDWARE RIG SPECIFICATION (CURRENT: TIER {currentTier})
                </span>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5].map((t) => (
                    <button
                      key={t}
                      onClick={() => handleSetRigTier(t as any)}
                      className={`px-3 py-1.5 rounded font-bold border transition-colors ${
                        currentTier === t
                          ? 'bg-[#10B981] text-[#09090B] border-[#10B981]'
                          : 'bg-[#18181B] text-[#D4D4D8] border-[#27272A] hover:border-[#3F3F46]'
                      }`}
                    >
                      TIER {t} {t === 5 ? '(PHANTOM MAX)' : ''}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 bg-[#121215] border border-[#27272A] rounded-md space-y-3">
                <span className="text-xs text-[#FAFAFA] font-bold uppercase block">
                  TACTICAL SKILL TREE (24 ACTIVE NODES)
                </span>
                <div className="flex gap-3">
                  <Button variant="primary" size="sm" icon={<Unlock size={14} />} onClick={handleUnlockAllSkills}>
                    UNLOCK ALL 24 SKILLS
                  </Button>
                  <Button variant="secondary" size="sm" icon={<RotateCcw size={14} />} onClick={handleResetAllSkills}>
                    RESET SKILLS TO ZERO
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: RED LAB */}
          {activeTab === 'red_lab' && (
            <div className="max-w-3xl space-y-5">
              <div>
                <h3 className="text-sm font-bold text-[#F43F5E] uppercase tracking-wide mb-1">
                  RED LAB ACTIVE OPERATION CONTROLS
                </h3>
                <p className="text-xs text-[#A1A1AA]">
                  {activeOperation
                    ? `Active Engagement: "${activeOperation.title}" against ${activeOperation.targetCompany}`
                    : 'No active Red Lab operation running. Launch a mission from MISSIONS to debug live.'}
                </p>
              </div>

              {activeOperation ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 bg-[#121215] border border-[#27272A] rounded-md space-y-2">
                      <span className="text-xs text-[#FAFAFA] font-bold block">MISSION PROGRESSION</span>
                      <Button variant="red" size="sm" fullWidth onClick={handleCompleteNextObjective}>
                        FORCE COMPLETE NEXT OBJECTIVE
                      </Button>
                      <Button variant="secondary" size="sm" fullWidth onClick={handleCompromiseAllHosts}>
                        COMPROMISE ALL TARGET HOSTS (ROOT)
                      </Button>
                    </div>

                    <div className="p-3.5 bg-[#121215] border border-[#27272A] rounded-md space-y-2">
                      <span className="text-xs text-[#FAFAFA] font-bold block">OPSEC &amp; CREDENTIALS</span>
                      <Button variant="secondary" size="sm" fullWidth onClick={handleCrackAllCreds}>
                        INSTANT-CRACK ALL PASSWORDS
                      </Button>
                      <Button variant="primary" size="sm" fullWidth onClick={handleResetHeat}>
                        PURGE ALL DETECTION HEAT (0%)
                      </Button>
                    </div>
                  </div>

                  <div className="p-3.5 bg-[#121215] border border-[#27272A] rounded-md space-y-2">
                    <span className="text-xs text-[#A1A1AA] uppercase font-bold block">OBJECTIVES STATUS</span>
                    <div className="space-y-1">
                      {activeOperation.objectives.map((o) => (
                        <div key={o.id} className="flex items-center justify-between text-xs p-1.5 bg-[#18181B] rounded">
                          <span className={o.isCompleted ? 'text-[#10B981]' : 'text-[#FAFAFA]'}>
                            {o.isCompleted ? '✓ ' : '○ '} {o.description}
                          </span>
                          <Badge variant={o.isCompleted ? 'green' : 'gray'} size="sm">
                            {o.isCompleted ? 'SATISFIED' : 'PENDING'}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <Button variant="primary" size="sm" onClick={() => setScreen('hub')}>
                  SELECT &amp; DEPLOY A MISSION
                </Button>
              )}
            </div>
          )}

          {/* TAB 4: BLUE LAB */}
          {activeTab === 'blue_lab' && (
            <div className="max-w-3xl space-y-5">
              <div>
                <h3 className="text-sm font-bold text-[#38BDF8] uppercase tracking-wide mb-1">
                  BLUE LAB SIEM &amp; INCIDENT DEBUGGER
                </h3>
                <p className="text-xs text-[#A1A1AA]">
                  Simulate intrusion alerts, force resolve threat incidents, or reset scenarios.
                </p>
              </div>

              <div className="p-4 bg-[#121215] border border-[#27272A] rounded-md space-y-3">
                <span className="text-xs text-[#FAFAFA] font-bold uppercase block">
                  INCIDENT RESPONSE OVERRIDES
                </span>
                <div className="flex gap-3">
                  <Button variant="blue" size="sm" onClick={handleResolveAllDefenseIncidents}>
                    CONTAIN &amp; RESOLVE ALL ACTIVE THREATS
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => resetScenario()}>
                    RESET DEFENSE SCENARIO
                  </Button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
