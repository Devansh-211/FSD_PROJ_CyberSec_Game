// src/components/dock/WindowMenu.tsx
// Top window menu dropdown using unified DropdownMenu primitive

import React from 'react';
import { LayoutGrid, ChevronDown, Check, Lock, RotateCcw, Plus } from 'lucide-react';
import { PANEL_REGISTRY, PanelRegistryItem } from './panelRegistry';
import { DOCK_PRESETS, LayoutPreset } from './presets';
import { DropdownMenu } from '../ui/overlay/DropdownMenu';
import type { OperationState } from '../../engine/types';

interface WindowMenuProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  activePanels: Set<string>;
  activeOperation: OperationState | null;
  isOp0: boolean;
  onTogglePanel: (item: PanelRegistryItem) => void;
  onApplyPreset: (preset: LayoutPreset) => void;
  onAddTerminal: () => void;
  currentSessions?: number;
  maxSessions?: number;
}

export const WindowMenu: React.FC<WindowMenuProps> = ({
  isOpen,
  onToggle,
  onClose,
  activePanels,
  activeOperation,
  isOp0,
  onTogglePanel,
  onApplyPreset,
  onAddTerminal,
  currentSessions,
  maxSessions,
}) => {
  return (
    <DropdownMenu
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      placement="bottom-start"
      offsetPx={6}
      dataOverlay="window-menu"
      className="w-72 p-2 space-y-2 bg-[#121215] border-[#27272A]"
      trigger={
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-[#D4D4D8] hover:text-[#FAFAFA] hover:bg-[#18181B] transition-colors font-mono font-medium text-xs"
          title="Open Window & Panel Manager"
        >
          <LayoutGrid size={13} className="text-[#10B981]" />
          <span>WINDOW</span>
          <ChevronDown size={12} />
        </button>
      }
    >
      {({ close }) => (
        <>
          <div>
            <span className="text-xs font-mono text-[#A1A1AA] uppercase tracking-wider block px-2 pb-1">
              PANELS
            </span>
            <div className="space-y-0.5 max-h-52 overflow-y-auto pr-1">
              {PANEL_REGISTRY.map(item => {
                const unlocked = activeOperation ? item.isUnlocked(activeOperation, isOp0) : false;
                const isOpenPanel = activePanels.has(item.id);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTogglePanel(item)}
                    className={`w-full text-left px-2 py-1 rounded-sm text-xs font-mono flex items-center justify-between ${
                      !unlocked
                        ? 'text-[#A1A1AA] opacity-60 cursor-not-allowed'
                        : 'text-[#D4D4D8] hover:bg-[#18181B] hover:text-[#FAFAFA]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      {!unlocked && <Lock size={12} className="text-[#A1A1AA] shrink-0" />}
                      <span className="truncate">{item.title}</span>
                    </span>
                    {isOpenPanel && <Check size={12} className="text-[#10B981] shrink-0 ml-1" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[#27272A]">
            <span className="text-xs font-mono text-[#A1A1AA] uppercase tracking-wider block px-2 pb-1">
              LAYOUT PRESETS
            </span>
            <div className="space-y-0.5">
              {DOCK_PRESETS.map(preset => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onApplyPreset(preset);
                    close();
                  }}
                  className="w-full text-left px-2 py-1 rounded-sm text-xs font-mono text-[#D4D4D8] hover:bg-[#18181B] hover:text-[#FAFAFA] block"
                >
                  <span className="font-semibold block">{preset.name}</span>
                  <span className="text-xs text-[#A1A1AA] block truncate">{preset.description}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-1.5 border-t border-[#27272A] flex items-center justify-between px-2 font-mono">
            <button
              type="button"
              onClick={() => {
                onApplyPreset(DOCK_PRESETS[0]);
                close();
              }}
              className="text-xs text-[#D4D4D8] hover:text-[#FAFAFA] flex items-center gap-1"
            >
              <RotateCcw size={12} /> Reset Default
            </button>
            <button
              type="button"
              onClick={() => {
                onAddTerminal();
                close();
              }}
              disabled={currentSessions !== undefined && maxSessions !== undefined && currentSessions >= maxSessions}
              className={`text-xs flex items-center gap-1 transition-colors ${
                currentSessions !== undefined && maxSessions !== undefined && currentSessions >= maxSessions
                  ? 'text-[#A1A1AA] opacity-50 cursor-not-allowed'
                  : 'text-[#10B981] hover:underline'
              }`}
              title={currentSessions !== undefined && maxSessions !== undefined && currentSessions >= maxSessions ? `RAM limit reached (${maxSessions} max)` : 'Spawn new terminal session'}
            >
              <Plus size={12} /> New Terminal {currentSessions !== undefined && maxSessions !== undefined ? `(${currentSessions}/${maxSessions})` : ''}
            </button>
          </div>
        </>
      )}
    </DropdownMenu>
  );
};
