// src/components/dock/TabContextMenu.tsx
// Context menu for dockview tabs using unified ContextMenu primitive

import React from 'react';
import {
  SplitSquareHorizontal,
  SplitSquareVertical,
  ExternalLink,
  Maximize2,
  X,
} from 'lucide-react';
import { ContextMenu } from '../ui/overlay/ContextMenu';

interface TabContextMenuProps {
  x: number;
  y: number;
  panelId: string;
  onClose: () => void;
  onSplitRight: (panelId: string) => void;
  onSplitDown: (panelId: string) => void;
  onPopout: (panelId: string) => void;
  onMaximize: () => void;
  onClosePanel: (panelId: string) => void;
}

export const TabContextMenu: React.FC<TabContextMenuProps> = ({
  x,
  y,
  panelId,
  onClose,
  onSplitRight,
  onSplitDown,
  onPopout,
  onMaximize,
  onClosePanel,
}) => {
  return (
    <ContextMenu
      x={x}
      y={y}
      isOpen={true}
      onClose={onClose}
      dataOverlay="tab-context-menu"
      className="w-48 bg-[#121215] border-[#27272A]"
    >
      <button
        type="button"
        onClick={() => { onSplitRight(panelId); onClose(); }}
        className="w-full text-left px-2 py-1.5 rounded-sm text-xs text-[#D4D4D8] hover:bg-[#18181B] hover:text-[#FAFAFA] flex items-center gap-2"
      >
        <SplitSquareHorizontal size={13} className="text-[#10B981]" />
        <span>Split Right</span>
      </button>

      <button
        type="button"
        onClick={() => { onSplitDown(panelId); onClose(); }}
        className="w-full text-left px-2 py-1.5 rounded-sm text-xs text-[#D4D4D8] hover:bg-[#18181B] hover:text-[#FAFAFA] flex items-center gap-2"
      >
        <SplitSquareVertical size={13} className="text-[#10B981]" />
        <span>Split Down</span>
      </button>

      <button
        type="button"
        onClick={() => { onPopout(panelId); onClose(); }}
        className="w-full text-left px-2 py-1.5 rounded-sm text-xs text-[#D4D4D8] hover:bg-[#18181B] hover:text-[#FAFAFA] flex items-center gap-2"
      >
        <ExternalLink size={13} className="text-[#38BDF8]" />
        <span>Pop Out Window</span>
      </button>

      <button
        type="button"
        onClick={() => { onMaximize(); onClose(); }}
        className="w-full text-left px-2 py-1.5 rounded-sm text-xs text-[#D4D4D8] hover:bg-[#18181B] hover:text-[#FAFAFA] flex items-center gap-2"
      >
        <Maximize2 size={13} className="text-[#F59E0B]" />
        <span>Maximize [F]</span>
      </button>

      <div className="my-1 border-t border-[#27272A]" />

      <button
        type="button"
        onClick={() => { onClosePanel(panelId); onClose(); }}
        className="w-full text-left px-2 py-1.5 rounded-sm text-xs text-[#F43F5E] hover:bg-[#F43F5E]/10 flex items-center gap-2"
      >
        <X size={13} />
        <span>Close Panel</span>
      </button>
    </ContextMenu>
  );
};
