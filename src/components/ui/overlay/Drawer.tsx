// src/components/ui/overlay/Drawer.tsx
// Unified Drawer primitive anchored to viewport or parent panel container (Design D1, D2)

import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { FloatingPortal } from './FloatingPortal';
import { OVERLAY_Z_INDEX } from './overlayTokens';

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  width?: string;
  dataOverlay?: string;
}

export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  width = '320px',
  dataOverlay = 'drawer',
}) => {
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <FloatingPortal>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 pointer-events-auto transition-opacity"
        style={{ zIndex: OVERLAY_Z_INDEX.drawer - 1 }}
        onClick={onClose}
      />

      {/* Drawer Body */}
      <div
        ref={drawerRef}
        style={{
          width,
          zIndex: OVERLAY_Z_INDEX.drawer,
        }}
        data-overlay={dataOverlay}
        className="fixed top-0 right-0 h-full max-w-[calc(100vw-24px)] bg-[#121215] border-l border-[#27272A] shadow-2xl flex flex-col font-mono text-xs pointer-events-auto animate-in slide-in-from-right duration-200 select-text"
      >
        {/* Sticky Header */}
        <div className="flex items-start justify-between p-3.5 border-b border-[#27272A] bg-[#18181B] shrink-0">
          <div className="min-w-0 flex-1 pr-2">
            <h4 className="font-bold text-[#FAFAFA] text-xs flex items-center gap-1.5 truncate">
              {title}
            </h4>
            {subtitle && (
              <span className="text-xs text-[#A1A1AA] font-mono tabular-nums block mt-0.5 truncate">
                {subtitle}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-[#A1A1AA] hover:text-[#FAFAFA] p-1 rounded-sm hover:bg-[#27272A] transition-colors"
            title="Close drawer"
          >
            <X size={14} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {children}
        </div>
      </div>
    </FloatingPortal>
  );
};
