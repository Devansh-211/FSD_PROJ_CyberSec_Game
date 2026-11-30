// src/components/screens/LandingScreen.tsx
// Dual-Hat Educational Cybersecurity Sandbox Gateway

import React, { useState, useEffect } from 'react';
import {
  Terminal,
  Shield,
  Play,
  Crosshair,
  Cpu,
  HardDrive,
  Users,
  Radio,
  BookOpen,
  ArrowRight,
  Award,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { useRigStore } from '../../store/rigStore';
import { useGameStore } from '../../store/gameStore';
import { audioSynth } from '../../engine/audio';

export const LandingScreen: React.FC = () => {
  const { currentProfile, profilesList } = useProfileStore();
  const { setScreen, openModal } = useUIStore();
  const { currentTier, wallet } = useRigStore();
  const { activeOperation } = useGameStore();

  const [timeStr, setTimeStr] = useState<string>('');

  useEffect(() => {
    const update = () => {
      const d = new Date();
      setTimeStr(d.toISOString().replace('T', ' ').substring(0, 19) + ' UTC');
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  const TARGET_PERIMETERS = [
    {
      id: 'omega-fin',
      name: 'Omega Financial Global',
      host: '10.0.1.25',
      domain: 'omega-edge01.internal',
      category: 'ENTERPRISE BANKING',
      difficulty: 'TIER 1 (STARTER)',
      vectors: ['Nmap Discovery', 'Credential Hygiene', 'Sudo Privilege Escalation'],
    },
    {
      id: 'apex-logistics',
      name: 'Apex Freight Systems',
      host: '10.0.4.15',
      domain: 'gateway.apexlogistics.com',
      category: 'SUPPLY CHAIN ICS',
      difficulty: 'TIER 2 (INTERMEDIATE)',
      vectors: ['Web Enumeration', 'Hashcat Recovery', 'SSH Lateral Movement'],
    },
    {
      id: 'vaultcore-sec',
      name: 'VaultCore Defense Labs',
      host: '172.16.8.20',
      domain: 'dc01.vaultcore.labs',
      category: 'ACTIVE DIRECTORY',
      difficulty: 'TIER 3 (ADVANCED)',
      vectors: ['Kerberoasting (SPNs)', 'DCSync Analysis', 'SIEM Correlation'],
    },
    {
      id: 'harborview-soc',
      name: 'Harborview Municipal SOC',
      host: '192.0.2.10',
      domain: 'soc.harborview.gov',
      category: 'BLUE LAB DEFENSE',
      difficulty: 'DUAL-HAT LABS',
      vectors: ['Log Inspection', 'Process Triage', 'MITRE D3FEND Containment'],
    },
  ];

  const TELEMETRY_FEED = [
    { time: '04:12:01', src: 'KERNEL', msg: 'In-memory sandbox initialized. Local IndexedDB persistence ready.' },
    { time: '04:12:03', src: 'OPSEC', msg: 'Virtual subnet simulator online. Zero outbound packet emissions.' },
    { time: '04:12:08', src: 'RED LAB', msg: 'Authentic CLI engine ready: nmap, curl, grep, hash-identify, hashcat, ssh, sudo.' },
    { time: '04:12:14', src: 'BLUE LAB', msg: 'SIEM incident telemetry active: logs, ps, inspect, block, isolate, patch, revoke, kill.' },
    { time: '04:12:19', src: 'DUAL-HAT', msg: 'Every offensive command linked to Blue Team SIEM alerts and CWE remediations.' },
  ];

  return (
    <div className="h-full w-full overflow-hidden flex flex-col bg-[#09090B] text-[#FAFAFA] font-sans select-none">
      {/* Top Gateway Header */}
      <header className="h-11 bg-[#121215] border-b border-[#27272A] px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-sm bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center text-[#10B981]">
              <Terminal size={13} />
            </div>
            <span className="font-mono text-xs font-bold tracking-wider text-[#FAFAFA]">
              GRIDSHIELD <span className="text-[#10B981]">//</span> OS
            </span>
          </div>

          <span className="text-[#3F3F46] font-mono text-xs">|</span>

          <div className="flex items-center gap-2 text-xs font-mono text-[#D4D4D8]">
            <span className="text-xs text-[#A1A1AA]">GATEWAY CONSOLE</span>
            <Badge variant="green" size="sm">100% LOCAL SANDBOX</Badge>
          </div>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <Button
            variant="primary"
            size="sm"
            icon={<Crosshair size={13} />}
            onClick={() => {
              audioSynth.playCommandSubmit();
              setScreen('hub');
            }}
          >
            ENTER SANDBOX MISSIONS
          </Button>
          <span className="text-[#A1A1AA] tabular-nums text-xs hidden md:inline">{timeStr}</span>
          <button
            onClick={() => openModal('safety')}
            className="text-[#D4D4D8] hover:text-[#FAFAFA] flex items-center gap-1 transition-colors text-xs"
          >
            <Shield size={13} className="text-[#10B981]" />
            <span className="hidden sm:inline">ETHICS & SAFETY</span>
          </button>
          <button
            onClick={() => openModal('about')}
            className="text-[#D4D4D8] hover:text-[#FAFAFA] transition-colors text-xs hidden sm:inline"
          >
            SYSTEM INFO
          </button>
        </div>
      </header>

      {/* Main Split-Pane Workspace */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
        {/* Left Control Sidebar */}
        <aside className="w-full md:w-80 shrink-0 bg-[#121215] border-b md:border-b-0 md:border-r border-[#27272A] flex flex-col p-3.5 gap-3.5 overflow-y-auto">
          {/* Educational Sandbox Gateway Card */}
          <div className="bg-[#18181B] border border-[#27272A] rounded-md p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-mono text-xs text-[#10B981] tracking-wider font-bold">
                <Terminal size={13} />
                <span>DUAL-HAT SANDBOX</span>
              </div>
              <Badge variant="green" size="sm">CLI-FIRST</Badge>
            </div>
            <p className="text-xs font-mono text-[#D4D4D8] leading-relaxed">
              Practice authentic Red Team intrusion workflows and Blue Team SIEM incident response from first principles.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <Button
                variant="primary"
                size="md"
                icon={<Crosshair size={14} />}
                onClick={() => {
                  audioSynth.playCommandSubmit();
                  setScreen('hub');
                }}
                fullWidth
              >
                ENTER SANDBOX MISSIONS
              </Button>
              <Button
                variant="blue"
                size="sm"
                icon={<Award size={14} />}
                onClick={() => {
                  audioSynth.playCommandSubmit();
                  setScreen('dojo');
                }}
                fullWidth
              >
                PRACTICE DOJO
              </Button>
            </div>
          </div>

          {/* Operator Dossier Panel */}
          <div>
            <div className="text-xs font-mono uppercase tracking-wider text-[#A1A1AA] mb-2">
              OPERATOR DOSSIER
            </div>

            <div className="bg-[#18181B] border border-[#27272A] rounded-md p-3 flex flex-col gap-2.5">
              {currentProfile ? (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-sm bg-[#121215] border border-[#3F3F46] flex items-center justify-center font-mono font-bold text-xs text-[#10B981]">
                        {currentProfile.handle.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-mono text-xs font-bold text-[#FAFAFA]">
                          {currentProfile.handle}
                        </div>
                        <div className="text-xs font-mono text-[#A1A1AA]">
                          {currentProfile.rank}
                        </div>
                      </div>
                    </div>
                    <Badge variant="green" size="sm">READY</Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 font-mono text-xs pt-2 border-t border-[#27272A]">
                    <div>
                      <span className="text-xs text-[#A1A1AA] block">CREDITS</span>
                      <strong className="text-[#FAFAFA] tabular-nums">¤{currentProfile.credits}</strong>
                    </div>
                    <div>
                      <span className="text-xs text-[#A1A1AA] block">EXP</span>
                      <strong className="text-[#FAFAFA] tabular-nums">{currentProfile.xp}</strong>
                    </div>
                    <div>
                      <span className="text-xs text-[#A1A1AA] block">REP</span>
                      <strong className="text-[#FAFAFA] tabular-nums">{currentProfile.rep}</strong>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 pt-1">
                    {activeOperation && (
                      <Button
                        variant="red"
                        size="sm"
                        icon={<Play size={12} />}
                        onClick={() => {
                          audioSynth.playCommandSubmit();
                          setScreen('workspace');
                        }}
                      >
                        RESUME RED LAB
                      </Button>
                    )}

                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Users size={12} />}
                      onClick={() => {
                        audioSynth.playKeystroke();
                        setScreen('profile_select');
                      }}
                    >
                      SWITCH DOSSIER ({profilesList.length})
                    </Button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col gap-2 text-center py-2">
                  <div className="text-xs text-[#D4D4D8] font-mono">
                    No active operator session mounted.
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<Play size={12} />}
                    onClick={() => {
                      audioSynth.playCommandSubmit();
                      setScreen('profile_select');
                    }}
                  >
                    SELECT OR CREATE PROFILE
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Hardware Rig Summary */}
          <div>
            <div className="text-xs font-mono uppercase tracking-wider text-[#A1A1AA] mb-2">
              HARDWARE RIG TELEMETRY
            </div>

            <div className="bg-[#18181B] border border-[#27272A] rounded-md p-2.5 space-y-1.5 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">RIG TIER:</span>
                <span className="text-[#10B981] font-bold tabular-nums">TIER {currentTier}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">WALLET BALANCE:</span>
                <span className="text-[#FAFAFA] tabular-nums">¤{wallet.credits}</span>
              </div>

              <div className="pt-2 border-t border-[#27272A]">
                <button
                  onClick={() => {
                    audioSynth.playKeystroke();
                    setScreen('bazaar');
                  }}
                  className="w-full text-left text-xs text-[#10B981] hover:underline flex items-center justify-between"
                >
                  <span>OPEN RIG & SKILLS</span>
                  <ArrowRight size={12} />
                </button>
              </div>
            </div>
          </div>

          {/* Security & Sandbox Charter */}
          <div className="mt-auto pt-2 border-t border-[#27272A]">
            <div className="text-xs font-mono uppercase tracking-wider text-[#A1A1AA] mb-1.5">
              ISOLATION GUARANTEE
            </div>
            <p className="text-xs font-mono text-[#D4D4D8] leading-relaxed">
              All targets, services, and networks are in-memory simulations. Zero packet emissions to the external web.
            </p>
          </div>
        </aside>

        {/* Center / Right Dashboard */}
        <main className="flex-1 bg-[#09090B] flex flex-col overflow-hidden min-h-0">
          <div className="h-9 bg-[#121215] border-b border-[#27272A] px-4 flex items-center justify-between shrink-0">
            <span className="text-xs font-mono uppercase tracking-wider text-[#A1A1AA]">
              SANDBOX TARGET REGISTRY & TELEMETRY
            </span>
            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="text-[#D4D4D8] flex items-center gap-1.5">
                <Radio size={12} className="text-[#10B981]" />
                <span className="tabular-nums">4 TRAINING ENVIRONMENTS READY</span>
              </span>
            </div>
          </div>

          <div className="flex-1 p-3 grid grid-cols-1 lg:grid-cols-2 gap-3 overflow-y-auto">
            {/* Target Perimeters Pane */}
            <div className="bg-[#121215] border border-[#27272A] rounded-md flex flex-col overflow-hidden">
              <div className="h-8 bg-[#18181B] border-b border-[#27272A] px-3 flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-[#D4D4D8]">
                  PERIMETER TARGET MATRICES
                </span>
                <span className="text-xs font-mono text-[#A1A1AA]">SYNTHETIC VMS</span>
              </div>

              <div className="p-2.5 space-y-2 flex-1 overflow-y-auto">
                {TARGET_PERIMETERS.map((target) => (
                  <div
                    key={target.id}
                    className="p-2.5 bg-[#18181B] border border-[#27272A] rounded-sm flex flex-col gap-1.5 hover:border-[#3F3F46] transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                        <span className="font-mono text-xs font-bold text-[#FAFAFA]">
                          {target.name}
                        </span>
                      </div>
                      <Badge variant="gray" size="sm">{target.difficulty}</Badge>
                    </div>

                    <div className="flex items-center gap-3 font-mono text-xs text-[#D4D4D8]">
                      <span>IP: <strong className="text-[#FAFAFA] tabular-nums">{target.host}</strong></span>
                      <span>•</span>
                      <span>HOST: <span className="text-[#D4D4D8]">{target.domain}</span></span>
                    </div>

                    <div className="flex flex-wrap gap-1 mt-0.5">
                      {target.vectors.map((v, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 text-xs font-mono bg-[#121215] border border-[#27272A] text-[#A1A1AA] rounded-sm"
                        >
                          {v}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Telemetry / Kernel Event Stream */}
            <div className="bg-[#121215] border border-[#27272A] rounded-md flex flex-col overflow-hidden">
              <div className="h-8 bg-[#18181B] border-b border-[#27272A] px-3 flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-[#D4D4D8]">
                  KERNEL LOGS & AUDIT TIMELINE
                </span>
                <span className="text-xs font-mono text-[#10B981] font-semibold">
                  ONLINE
                </span>
              </div>

              <div className="p-2.5 flex-1 font-mono text-xs space-y-2 overflow-y-auto bg-[#09090B]">
                {TELEMETRY_FEED.map((log, index) => (
                  <div key={index} className="flex items-start gap-2 text-xs leading-relaxed">
                    <span className="text-[#A1A1AA] tabular-nums shrink-0">{log.time}</span>
                    <span className="text-[#38BDF8] shrink-0">[{log.src}]</span>
                    <span className="text-[#D4D4D8]">{log.msg}</span>
                  </div>
                ))}

                <div className="pt-2 text-xs text-[#A1A1AA] border-t border-[#27272A]">
                  -- [STATION READY] Select Missions or Practice Dojo to begin --
                </div>
              </div>
            </div>

            {/* Dual-Hat Offensive & Defensive Architecture */}
            <div className="bg-[#121215] border border-[#27272A] rounded-md p-3 flex flex-col gap-2">
              <div className="text-xs font-mono uppercase tracking-wider text-[#A1A1AA]">
                DUAL-HAT PEDAGOGICAL ARCHITECTURE
              </div>
              <p className="font-mono text-xs text-[#D4D4D8] leading-relaxed">
                Every offensive operation in GRIDSHIELD // OS is paired with realistic SOC event logs, CWE citations, and defensive remediations. Learn how adversaries operate and how blue teams investigate and contain attacks.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-xs">
                <div className="p-2.5 bg-[#18181B] border border-[#F43F5E]/40 rounded-sm">
                  <span className="text-[#F43F5E] font-bold block mb-0.5">RED TEAM (OFFENSE)</span>
                  <span className="text-[#D4D4D8]">Nmap recon, Hashcat cracking, SSH pivoting, Kerberoasting.</span>
                </div>
                <div className="p-2.5 bg-[#18181B] border border-[#38BDF8]/40 rounded-sm">
                  <span className="text-[#38BDF8] font-bold block mb-0.5">BLUE TEAM (DEFENSE)</span>
                  <span className="text-[#D4D4D8]">SIEM log triage, process inspection, MITRE D3FEND containment.</span>
                </div>
              </div>
            </div>

            {/* Quick Dispatch Station Grid */}
            <div className="bg-[#121215] border border-[#27272A] rounded-md p-3 flex flex-col justify-between gap-2">
              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-[#A1A1AA] mb-2">
                  SYSTEM MODULE DISPATCH
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Crosshair size={13} className="text-[#10B981]" />}
                    onClick={() => {
                      audioSynth.playKeystroke();
                      setScreen('hub');
                    }}
                    className="justify-start text-xs"
                  >
                    MISSIONS
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Terminal size={13} className="text-[#F43F5E]" />}
                    onClick={() => {
                      audioSynth.playKeystroke();
                      setScreen('workspace');
                    }}
                    className="justify-start text-xs"
                  >
                    RED LAB
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Shield size={13} className="text-[#38BDF8]" />}
                    onClick={() => {
                      audioSynth.playKeystroke();
                      setScreen('defense');
                    }}
                    className="justify-start text-xs"
                  >
                    BLUE LAB
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<HardDrive size={13} className="text-[#10B981]" />}
                    onClick={() => {
                      audioSynth.playKeystroke();
                      setScreen('bazaar');
                    }}
                    className="justify-start text-xs"
                  >
                    RIG & SKILLS
                  </Button>
                </div>
              </div>

              <div className="pt-2 border-t border-[#27272A] flex items-center justify-between text-xs font-mono text-[#A1A1AA]">
                <span>GRIDSHIELD // OS</span>
                <span>CLIENT-SIDE SANDBOX</span>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};
