// src/components/ui/overlay/ContextMenu.tsx
// Virtual-positioned Context Menu primitive for right-clicks (Design D1)

import React, { useEffect, useState } from 'react';
import {
  useFloating,
  autoUpdate,
  offset,
  flip,
  shift,
  size,
  useDismiss,
  useRole,
  useInteractions,
} from '@floating-ui/react';
import { FloatingPortal } from './FloatingPortal';
import { OVERLAY_Z_INDEX } from './overlayTokens';

export interface ContextMenuProps {
  x: number;
  y: number;
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  dataOverlay?: string;
  className?: string;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  x,
  y,
  isOpen,
  onClose,
  children,
  dataOverlay = 'context-menu',
  className = '',
}) => {
  const [maxHeight, setMaxHeight] = useState<number | undefined>();
  const [maxWidth, setMaxWidth] = useState<number | undefined>();

  const { refs, floatingStyles, context } = useFloating({
    open: isOpen,
    onOpenChange: (open) => {
      if (!open) onClose();
    },
    strategy: 'fixed',
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(2),
      flip({ fallbackPlacements: ['top-start', 'bottom-end', 'top-end'] }),
      shift({ padding: 8 }),
      size({
        apply({ availableWidth, availableHeight }) {
          setMaxWidth(Math.max(160, Math.floor(availableWidth - 16)));
          setMaxHeight(Math.max(120, Math.floor(availableHeight - 16)));
        },
      }),
    ],
  });

  const dismiss = useDismiss(context, {
    escapeKey: true,
    outsidePress: true,
  });
  const role = useRole(context, { role: 'menu' });

  const { getFloatingProps } = useInteractions([dismiss, role]);

  useEffect(() => {
    refs.setPositionReference({
      getBoundingClientRect() {
        return {
          width: 0,
          height: 0,
          x,
          y,
          top: y,
          left: x,
          right: x,
          bottom: y,
        };
      },
    });
  }, [x, y, refs]);

  if (!isOpen) return null;

  return (
    <FloatingPortal>
      <div
        ref={refs.setFloating}
        style={{
          ...floatingStyles,
          zIndex: OVERLAY_Z_INDEX.menu,
          maxHeight: maxHeight ? `${maxHeight}px` : undefined,
          maxWidth: maxWidth ? `${maxWidth}px` : undefined,
        }}
        data-overlay={dataOverlay}
        className={`pointer-events-auto bg-[#121215] border border-[#27272A] rounded-md shadow-2xl p-1.5 flex flex-col font-mono text-xs select-none ${className}`}
        {...getFloatingProps()}
      >
        <div className="overflow-y-auto space-y-0.5">
          {children}
        </div>
      </div>
    </FloatingPortal>
  );
};
