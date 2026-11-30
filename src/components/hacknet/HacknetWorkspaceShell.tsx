// src/components/hacknet/HacknetWorkspaceShell.tsx
// Legacy Hacknet Workspace Shell (Detached from WorkspaceScreen; kept R1-safe)

import React, { useState } from 'react';
import {
  Network,
  FileText,
  Database,
  LifeBuoy,
  Flag,
} from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { audioSynth } from '../../engine/audio';

import { HacknetDisplayPane } from './HacknetDisplayPane';
import { TerminalPane } from '../dock/panels/TerminalPane';
import { NetworkGraph } from '../network/NetworkGraph';
import { EvidencePane, ObjectivesPane } from '../dock/panels/AuxPanels';

interface HacknetWorkspaceShellProps {
  onOpenHelpLadder?: () => void;
  onFinishOperation?: () => void;
  onAbortOperation?: () => void;
}

export const HacknetWorkspaceShell: React.FC<HacknetWorkspaceShellProps> = ({
  onOpenHelpLadder,
  onFinishOperation,
  onAbortOperation,
}) => {
  const { activeOperation, setActiveHost } = useGameStore();
  const [lowerTab, setLowerTab] = useState<'network' | 'objectives' | 'evidence'>('network');

  if (!activeOperation) return null;

  const currentHost = activeOperation.hosts[activeOperation.activeHostId] || Object.values(activeOperation.hosts)[0];
  const activeObjective = activeOperation.objectives.find(o => !o.isCompleted) || activeOperation.objectives[0];
  const allCompleted = activeOperation.objectives.every(o => o.isCompleted);

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] text-[#FAFAFA] font-mono select-none overflow-hidden relative">
      <header className="h-9 bg-[#121215] border-b border-[#27272A] px-3 flex items-center justify-between shrink-0 select-none z-20">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-[#F43F5E] font-bold text-xs">{activeOperation.title}</span>
          {activeObjective && (
            <div className="hidden lg:flex items-center gap-1.5 text-xs text-[#A1A1AA] bg-[#18181B] px-2 py-0.5 rounded border border-[#27272A] truncate max-w-lg">
              <span className="text-[#38BDF8] font-bold uppercase">GOAL:</span>
              <span className="text-[#FAFAFA] truncate">{activeObjective.description}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenHelpLadder && (
            <button
              type="button"
              onClick={onOpenHelpLadder}
              className="px-2 py-1 bg-[#18181B] hover:bg-[#27272A] text-[#38BDF8] rounded-sm text-xs font-bold flex items-center gap-1"
            >
              <LifeBuoy size={12} />
              <span>HINTS</span>
            </button>
          )}
          {onFinishOperation && (
            <button
              type="button"
              onClick={onFinishOperation}
              className="px-2.5 py-1 rounded-sm text-xs font-bold flex items-center gap-1 bg-[#18181B] hover:bg-[#27272A] text-[#FAFAFA]"
            >
              <Flag size={12} />
              <span>{allCompleted ? 'FINISH & DEBRIEF' : 'CONCLUDE'}</span>
            </button>
          )}
          {onAbortOperation && (
            <button
              type="button"
              onClick={onAbortOperation}
              className="px-2 py-1 bg-[#F43F5E]/15 hover:bg-[#F43F5E] text-[#F43F5E] hover:text-[#FAFAFA] rounded-sm text-xs font-bold"
            >
              ABORT
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 flex gap-2 p-2 min-h-0 min-w-0 overflow-hidden">
        <section className="w-[45%] min-w-[380px] flex flex-col gap-2 min-h-0 shrink-0">
          <div className="flex-1 min-h-0 rounded-sm overflow-hidden border border-[#27272A] bg-[#09090B] flex flex-col">
            <TerminalPane instanceId="tty1" hostId={currentHost.id} />
          </div>
        </section>

        <section className="flex-1 min-w-0 flex flex-col gap-2 min-h-0 overflow-hidden">
          <div className="h-[50%] min-h-[220px] rounded-sm overflow-hidden border border-[#27272A] bg-[#09090B]">
            <HacknetDisplayPane />
          </div>

          <div className="flex-1 min-h-[200px] rounded-sm overflow-hidden border border-[#27272A] bg-[#09090B] flex flex-col">
            <div className="bg-[#121215] border-b border-[#27272A] px-2 flex items-center justify-between shrink-0 select-none">
              <div className="flex items-center gap-1">
                {[
                  { id: 'network', label: 'NETWORK MAP', icon: <Network size={12} /> },
                  { id: 'objectives', label: 'OBJECTIVES', icon: <FileText size={12} /> },
                  { id: 'evidence', label: 'EVIDENCE BOARD', icon: <Database size={12} /> },
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      audioSynth.playKeystroke();
                      setLowerTab(tab.id as any);
                    }}
                    className={`px-2.5 py-1.5 text-xs font-bold flex items-center gap-1.5 border-b-2 ${
                      lowerTab === tab.id
                        ? 'border-[#38BDF8] text-[#38BDF8] bg-[#18181B]'
                        : 'border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden relative">
              {lowerTab === 'network' && (
                <NetworkGraph
                  hosts={activeOperation.hosts}
                  activeHostId={activeOperation.activeHostId}
                  adEdges={activeOperation.adEdges}
                  onSelectHost={setActiveHost}
                />
              )}
              {lowerTab === 'objectives' && <ObjectivesPane />}
              {lowerTab === 'evidence' && <EvidencePane />}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
