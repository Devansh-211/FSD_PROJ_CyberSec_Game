// src/components/ui/overlay/Popover.tsx
// Unified collision-aware popover primitive using @floating-ui/react

import React, { cloneElement, isValidElement, useId, useState } from 'react';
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

export interface PopoverProps {
  trigger: React.ReactElement;
  content: React.ReactNode | ((props: { close: () => void }) => React.ReactNode);
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  placement?: Placement;
  offsetPx?: number;
  dataOverlay?: string;
  className?: string;
}

export const Popover: React.FC<PopoverProps> = ({
  trigger,
  content,
  isOpen: controlledOpen,
  onOpenChange: setControlledOpen,
  placement = 'bottom-start',
  offsetPx = 6,
  dataOverlay = 'popover',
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
      flip({ fallbackPlacements: ['top-start', 'right-start', 'left-start'] }),
      shift({ padding: 8 }),
      size({
        apply({ availableWidth, availableHeight }) {
          setMaxWidth(Math.max(200, Math.floor(availableWidth - 16)));
          setMaxHeight(Math.max(160, Math.floor(availableHeight - 16)));
        },
      }),
    ],
  });

  const dismiss = useDismiss(context, {
    escapeKey: true,
    outsidePress: (event) => {
      // Ignore clicks on dock sashes or drop-targets
      const target = event.target as HTMLElement | null;
      if (target?.closest('.dv-sash, .dv-drop-target')) return false;
      return true;
    },
  });
  const role = useRole(context, { role: 'dialog' });

  const { getReferenceProps, getFloatingProps } = useInteractions([dismiss, role]);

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

  const close = () => setIsOpen?.(false);

  return (
    <>
      {triggerNode}
      {isOpen && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={{
              ...floatingStyles,
              zIndex: OVERLAY_Z_INDEX.popover,
              maxHeight: maxHeight ? `${maxHeight}px` : undefined,
              maxWidth: maxWidth ? `${maxWidth}px` : undefined,
            }}
            data-overlay={dataOverlay}
            className={`pointer-events-auto bg-[#121215] border border-[#27272A] rounded-md shadow-2xl flex flex-col overflow-hidden font-mono text-xs ${className}`}
            {...getFloatingProps()}
          >
            <div className="overflow-y-auto overflow-x-hidden flex-1 p-2">
              {typeof content === 'function' ? content({ close }) : content}
            </div>
          </div>
        </FloatingPortal>
      )}
    </>
  );
};
