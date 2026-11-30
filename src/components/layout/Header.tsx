import React from 'react';
import { Settings, Shield, BookOpen, Terminal as TerminalIcon, Crosshair, Cpu, Database, Cloud, HardDrive } from 'lucide-react';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { useGameStore } from '../../store/gameStore';
import { useRigStore } from '../../store/rigStore';
import { audioSynth } from '../../engine/audio';

export const Header: React.FC = () => {
  const { currentProfile, isCloudSynced } = useProfileStore();
  const { currentScreen, setScreen, openModal } = useUIStore();
  const { activeOperation } = useGameStore();
  const currentTier = useRigStore((s) => s.currentTier);

  const navTabs = [
    {
      id: 'hub' as const,
      label: 'MISSIONS',
      icon: <Crosshair size={13} />,
      isActive: currentScreen === 'hub' || currentScreen === 'dojo' || currentScreen === 'campaign',
      activeClass: 'bg-[#18181B] text-[#FAFAFA] border-[#10B981]',
    },
    {
      id: 'workspace' as const,
      label: 'RED LAB',
      icon: <TerminalIcon size={13} />,
      isActive: currentScreen === 'workspace',
      hasActive: Boolean(activeOperation),
      activeDotColor: '#F43F5E',
      activeClass: 'bg-[#F43F5E]/15 text-[#FAFAFA] border-[#F43F5E]',
    },
    {
      id: 'defense' as const,
      label: 'BLUE & ADMIN',
      icon: <Shield size={13} />,
      isActive: currentScreen === 'defense' || currentScreen === 'it_admin',
      activeClass: 'bg-[#38BDF8]/15 text-[#FAFAFA] border-[#38BDF8]',
    },
    {
      id: 'bazaar' as const,
      label: 'RIG & SKILLS',
      icon: <Cpu size={13} />,
      isActive: currentScreen === 'bazaar',
      activeClass: 'bg-[#18181B] text-[#FAFAFA] border-[#10B981]',
    },
  ];

  return (
    <header className="h-11 bg-[#121215] border-b border-[#27272A] flex items-center justify-between px-3 gap-2 select-none shrink-0 z-40">
      {/* Left: Brand & Sandbox Pill */}
      <div className="flex items-center gap-2.5 min-w-0 shrink-0">
        <button
          onClick={() => setScreen(currentProfile ? 'hub' : 'landing')}
          className="flex items-center gap-2 group text-left focus:outline-none whitespace-nowrap"
        >
          <div className="w-6 h-6 rounded-sm bg-[#10B981]/15 border border-[#10B981]/50 flex items-center justify-center text-[#10B981] group-hover:border-[#10B981] transition-colors shrink-0">
            <TerminalIcon size={13} />
          </div>
          <span className="font-mono text-xs font-bold tracking-wider text-[#FAFAFA] group-hover:text-[#10B981] transition-colors">
            GRIDSHIELD <span className="text-[#10B981]">//</span> OS
          </span>
        </button>

        <span className="px-2 py-0.5 rounded-sm bg-[#10B981]/15 border border-[#10B981]/40 font-mono text-xs font-semibold text-[#10B981] tracking-wider uppercase whitespace-nowrap">
          SANDBOX
        </span>
      </div>

      {/* Center: 4-Tab Primary Navigation */}
      {currentProfile && (
        <nav aria-label="Primary Navigation" className="flex items-center gap-1 font-mono text-xs shrink-0">
          {navTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                audioSynth.playKeystroke();
                setScreen(tab.id);
              }}
              className={`px-2.5 py-1 rounded-sm flex items-center gap-1.5 transition-colors text-xs border whitespace-nowrap ${
                tab.isActive
                  ? `${tab.activeClass} font-semibold`
                  : 'text-[#D4D4D8] hover:text-[#FAFAFA] hover:bg-[#18181B] border-transparent'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.hasActive && (
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: tab.activeDotColor || '#10B981' }}
                  title="Active engagement in progress"
                />
              )}
            </button>
          ))}
        </nav>
      )}

      {/* Right: Operator Pill + 3 Clean Utility Buttons */}
      <div className="flex items-center gap-2 shrink-0">
        {currentProfile ? (
          <button
            onClick={() => {
              audioSynth.playKeystroke();
              setScreen('profile_select');
            }}
            className="flex items-center gap-2 bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] hover:border-[#3F3F46] px-2.5 py-1 rounded-sm font-mono text-xs transition-colors whitespace-nowrap"
            title="Switch Operator Profile"
          >
            <span className="font-semibold text-[#FAFAFA]">{currentProfile.handle}</span>
            <span className="text-[#A1A1AA] hidden xl:inline">· {currentProfile.rank}</span>
            <span className="text-[#10B981] font-semibold tabular-nums">¤ {currentProfile.credits}</span>
            <span className="text-[#38BDF8] font-semibold tabular-nums">T{currentTier}</span>
            <span
              className={`px-1.5 py-0.2 rounded text-[10px] font-bold flex items-center gap-1 border ${
                isCloudSynced
                  ? 'bg-[#38BDF8]/10 text-[#38BDF8] border-[#38BDF8]/30'
                  : 'bg-[#A1A1AA]/10 text-[#A1A1AA] border-[#A1A1AA]/30'
              }`}
              title={isCloudSynced ? 'Connected to Neon Postgres Cloud' : 'Local IndexedDB Offline Mode'}
            >
              {isCloudSynced ? <Cloud size={10} /> : <HardDrive size={10} />}
              {isCloudSynced ? 'CLOUD' : 'LOCAL'}
            </span>
          </button>
        ) : (
          <button
            onClick={() => {
              audioSynth.playKeystroke();
              setScreen('login');
            }}
            className="flex items-center gap-2 bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/40 text-[#10B981] px-2.5 py-1 rounded-sm font-mono text-xs font-bold transition-colors whitespace-nowrap"
            title="Authenticate Operator Session"
          >
            <span>SIGN IN / AUTH</span>
          </button>
        )}

        <div className="flex items-center gap-1 pl-1 border-l border-[#27272A]">
          <button
            onClick={() => {
              audioSynth.playKeystroke();
              setScreen('admin');
            }}
            className="p-1.5 rounded-sm text-[#F59E0B] hover:text-[#FAFAFA] hover:bg-[#F59E0B]/20 transition-colors"
            title="Game Master Admin Console (Ctrl+Shift+A)"
            aria-label="Admin Console"
          >
            <Cpu size={15} />
          </button>

          <button
            onClick={() => openModal('codex')}
            className="p-1.5 rounded-sm text-[#D4D4D8] hover:text-[#FAFAFA] hover:bg-[#18181B] transition-colors"
            title="Field Manual & MITRE ATT&CK Codex"
            aria-label="Field Manual & Codex"
          >
            <BookOpen size={15} />
          </button>

          <button
            onClick={() => openModal('safety')}
            className="p-1.5 rounded-sm text-[#D4D4D8] hover:text-[#10B981] hover:bg-[#18181B] transition-colors"
            title="Safety Sandbox & Rules of Engagement"
            aria-label="Safety Notice"
          >
            <Shield size={15} />
          </button>

          <button
            onClick={() => openModal('settings')}
            className="p-1.5 rounded-sm text-[#D4D4D8] hover:text-[#FAFAFA] hover:bg-[#18181B] transition-colors"
            title="Settings"
            aria-label="Settings"
          >
            <Settings size={15} />
          </button>
        </div>
      </div>
    </header>
  );
};
