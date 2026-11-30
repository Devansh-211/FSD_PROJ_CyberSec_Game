// src/components/ui/overlay/Tooltip.tsx
// Unified collision-aware tooltip primitive using @floating-ui/react

import React, { cloneElement, isValidElement, useState } from 'react';
import {
  useFloating,
  autoUpdate,
  offset,
  flip,
  shift,
  useHover,
  useFocus,
  useDismiss,
  useRole,
  useInteractions,
  Placement,
} from '@floating-ui/react';
import { FloatingPortal } from './FloatingPortal';
import { OVERLAY_Z_INDEX } from './overlayTokens';

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  placement?: Placement;
  offsetPx?: number;
  delayMs?: number;
  dataOverlay?: string;
  disabled?: boolean;
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  placement = 'top',
  offsetPx = 6,
  delayMs = 150,
  dataOverlay = 'tooltip',
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const { refs, floatingStyles, context } = useFloating({
    open: isOpen && !disabled,
    onOpenChange: setIsOpen,
    placement,
    strategy: 'fixed',
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(offsetPx),
      flip({ fallbackPlacements: ['bottom', 'right', 'left'] }),
      shift({ padding: 6 }),
    ],
  });

  const hover = useHover(context, { move: false, delay: { open: delayMs, close: 50 } });
  const focus = useFocus(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: 'tooltip' });

  const { getReferenceProps, getFloatingProps } = useInteractions([
    hover,
    focus,
    dismiss,
    role,
  ]);

  if (!content || disabled) {
    return children;
  }

  const triggerNode = isValidElement(children)
    ? cloneElement(children as React.ReactElement<any>, {
        ref: refs.setReference,
        'data-overlay': `${dataOverlay}-trigger`,
        ...getReferenceProps((children.props as any) || {}),
      })
    : children;

  return (
    <>
      {triggerNode}
      {isOpen && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={{
              ...floatingStyles,
              zIndex: OVERLAY_Z_INDEX.tooltip,
            }}
            data-overlay={dataOverlay}
            className="pointer-events-none select-none px-2 py-1 bg-[#18181B] border border-[#3F3F46] rounded text-xs text-[#FAFAFA] font-mono shadow-xl max-w-xs break-words"
            {...getFloatingProps()}
          >
            {content}
          </div>
        </FloatingPortal>
      )}
    </>
  );
};
