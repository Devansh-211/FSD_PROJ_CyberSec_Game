// src/components/workspace/SuiteTabStrip.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  Network,
  Database,
  ShieldAlert,
  Code,
  Mail,
  FileText,
  Lock,
  MoreHorizontal,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { audioSynth } from '../../engine/audio';

export type WorkspaceTabId = 'network' | 'loot' | 'soc' | 'code_audit' | 'social' | 'briefing';

interface TabItem {
  id: WorkspaceTabId;
  label: string;
  icon: React.ReactNode;
  badge?: number | string;
  locked?: boolean;
  lockHint?: string;
}

interface SuiteTabStripProps {
  activeTab: WorkspaceTabId | null;
  onSelectTab: (tab: WorkspaceTabId) => void;
  hostsCount: number;
  factsCount: number;
  alertsCount: number;
  objectivesCount: number;
  isOperationZero: boolean;
  isFocusMode: boolean;
  onToggleFocusMode: () => void;
  onShowLockedToast: (title: string, msg: string) => void;
}

export const SuiteTabStrip: React.FC<SuiteTabStripProps> = ({
  activeTab,
  onSelectTab,
  hostsCount,
  factsCount,
  alertsCount,
  objectivesCount,
  isOperationZero,
  isFocusMode,
  onToggleFocusMode,
  onShowLockedToast
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLButtonElement>(null);
  const [containerWidth, setContainerWidth] = useState(540);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    activeTabRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }, [activeTab]);

  const tabs: TabItem[] = [
    {
      id: 'network',
      label: 'GRAPH',
      icon: <Network size={13} />,
      badge: hostsCount
    },
    {
      id: 'loot',
      label: 'EVIDENCE',
      icon: <Database size={13} />,
      badge: factsCount
    },
    {
      id: 'soc',
      label: 'SOC SIEM',
      icon: <ShieldAlert size={13} />,
      badge: alertsCount > 0 ? alertsCount : undefined
    },
    {
      id: 'code_audit',
      label: 'CODE',
      icon: <Code size={13} />,
      locked: isOperationZero,
      lockHint: 'Unlocks after completing Operation 0'
    },
    {
      id: 'social',
      label: 'SOCIAL',
      icon: <Mail size={13} />,
      locked: isOperationZero,
      lockHint: 'Unlocks after completing Operation 0'
    },
    {
      id: 'briefing',
      label: 'OBJECTIVES',
      icon: <FileText size={13} />,
      badge: objectivesCount
    }
  ];

  // Determine display mode based on width
  const isCompact = containerWidth < 540;
  const isNarrow = containerWidth < 380;

  // Under 380px, split into visible tabs and "More" menu
  const visibleTabs = isNarrow ? tabs.slice(0, 3) : tabs;
  const overflowTabs = isNarrow ? tabs.slice(3) : [];

  const handleTabClick = (tab: TabItem) => {
    if (tab.locked) {
      onShowLockedToast('Suite Locked', tab.lockHint || 'This tactical suite is locked.');
      return;
    }
    audioSynth.playKeystroke();
    onSelectTab(tab.id);
    setMoreOpen(false);
  };

  return (
    <div
      ref={containerRef}
      className="h-9 bg-[#121215] border-b border-[#27272A] flex items-center justify-between px-2 min-w-0 select-none relative z-10"
    >
      {/* Tabs Container */}
      <div className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto no-scrollbar">
        {visibleTabs.map(tab => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              ref={isActive ? activeTabRef : null}
              onClick={() => handleTabClick(tab)}
              className={`px-2.5 py-1 text-xs font-mono font-medium rounded-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#18181B] text-[#10B981] border border-[#27272A] border-b-transparent'
                  : tab.locked
                  ? 'text-[#A1A1AA] opacity-60 cursor-not-allowed hover:bg-transparent'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]'
              }`}
              title={tab.locked ? tab.lockHint : `${tab.label} Suite`}
            >
              {tab.locked ? <Lock size={12} className="text-[#A1A1AA]" /> : tab.icon}
              {(!isCompact || isActive) && <span>{tab.label}</span>}
              {tab.badge !== undefined && (
                <span className={`px-1.5 py-0.5 rounded-sm text-xs font-mono flex items-center justify-center font-bold tabular-nums ${
                  isActive ? 'bg-[#10B981]/20 text-[#10B981]' : 'bg-[#27272A] text-[#D4D4D8]'
                }`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}

        {/* More dropdown for narrow containers */}
        {overflowTabs.length > 0 && (
          <div className="relative">
            <button
              onClick={() => setMoreOpen(!moreOpen)}
              className="px-2 py-1 text-xs font-mono font-medium rounded-sm text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] flex items-center gap-1 shrink-0"
              title="More Suites"
            >
              <MoreHorizontal size={14} />
              <span>MORE</span>
            </button>

            {moreOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMoreOpen(false)} />
                <div className="absolute right-0 top-8 z-40 bg-[#121215] border border-[#27272A] rounded-md p-1 w-44 space-y-0.5">
                  {overflowTabs.map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => handleTabClick(tab)}
                      className={`w-full text-left px-2.5 py-1.5 text-xs font-mono rounded-sm flex items-center justify-between ${
                        activeTab === tab.id
                          ? 'bg-[#18181B] text-[#10B981]'
                          : tab.locked
                          ? 'text-[#A1A1AA] opacity-60 cursor-not-allowed'
                          : 'text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#FAFAFA]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {tab.locked ? <Lock size={12} /> : tab.icon}
                        <span>{tab.label}</span>
                      </div>
                      {tab.badge !== undefined && (
                        <span className="text-xs font-mono tabular-nums bg-[#27272A] px-1.5 py-0.5 rounded-sm text-[#D4D4D8]">
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Focus Mode button */}
      <button
        onClick={() => {
          audioSynth.playKeystroke();
          onToggleFocusMode();
        }}
        className="p-1 text-[#A1A1AA] hover:text-[#FAFAFA] rounded ml-1 shrink-0"
        title={isFocusMode ? 'Restore split layout (F)' : 'Focus mode: Expand suite pane (F)'}
        aria-label="Toggle Focus Mode"
      >
        {isFocusMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
      </button>
    </div>
  );
};
