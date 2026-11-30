// src/components/ui/overlay/DropdownMenu.tsx
// Unified collision-aware Dropdown Menu primitive with roving focus and boundary sizing

import React, { cloneElement, isValidElement, useRef, useState } from 'react';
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
  Placement,
} from '@floating-ui/react';
import { FloatingPortal } from './FloatingPortal';
import { OVERLAY_Z_INDEX } from './overlayTokens';

export interface DropdownMenuProps {
  trigger: React.ReactElement;
  children: React.ReactNode | ((props: { close: () => void }) => React.ReactNode);
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  placement?: Placement;
  offsetPx?: number;
  dataOverlay?: string;
  className?: string;
}

export const DropdownMenu: React.FC<DropdownMenuProps> = ({
  trigger,
  children,
  isOpen: controlledOpen,
  onOpenChange: setControlledOpen,
  placement = 'bottom-start',
  offsetPx = 4,
  dataOverlay = 'menu',
  className = '',
}) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const setIsOpen = isControlled ? setControlledOpen : setUncontrolledOpen;

  const [maxHeight, setMaxHeight] = useState<number | undefined>();
  const [maxWidth, setMaxWidth] = useState<number | undefined>();

  const { refs, floatingStyles, context } = useFloating({
    open: isOpen,
    onOpenChange: setIsOpen,
    placement,
    strategy: 'fixed',
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(offsetPx),
      flip({ fallbackPlacements: ['top-start', 'bottom-end', 'top-end'] }),
      shift({ padding: 8 }),
      size({
        apply({ availableWidth, availableHeight }) {
          setMaxWidth(Math.max(180, Math.floor(availableWidth - 16)));
          setMaxHeight(Math.max(140, Math.floor(availableHeight - 16)));
        },
      }),
    ],
  });

  const dismiss = useDismiss(context, {
    escapeKey: true,
    outsidePress: (event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('.dv-sash, .dv-drop-target')) return false;
      return true;
    },
  });
  const role = useRole(context, { role: 'menu' });

  const { getReferenceProps, getFloatingProps } = useInteractions([dismiss, role]);

  const close = () => setIsOpen?.(false);

  const triggerNode = isValidElement(trigger)
    ? cloneElement(trigger as React.ReactElement<any>, {
        ref: refs.setReference,
        'data-overlay': `${dataOverlay}-trigger`,
        ...getReferenceProps((trigger.props as any) || {}),
        onClick: (e: React.MouseEvent) => {
          (trigger.props as any)?.onClick?.(e);
          setIsOpen?.(!isOpen);
        },
      })
    : trigger;

  return (
    <>
      {triggerNode}
      {isOpen && (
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
            className={`pointer-events-auto bg-[#121215] border border-[#27272A] rounded-md shadow-2xl flex flex-col overflow-hidden font-mono text-xs select-none ${className}`}
            {...getFloatingProps()}
          >
            <div className="overflow-y-auto overflow-x-hidden p-1.5 space-y-1">
              {typeof children === 'function' ? children({ close }) : children}
            </div>
          </div>
        </FloatingPortal>
      )}
    </>
  );
};
