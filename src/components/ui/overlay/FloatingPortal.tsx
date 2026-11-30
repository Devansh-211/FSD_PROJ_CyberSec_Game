// src/components/ui/overlay/FloatingPortal.tsx
// Renders portal into current element's ownerDocument or dedicated overlay root

import React, { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOverlayRoot } from './OverlayContext';

export interface FloatingPortalProps {
  children: React.ReactNode;
  container?: HTMLElement | null;
}

export const FloatingPortal: React.FC<FloatingPortalProps> = ({ children, container }) => {
  const defaultRoot = useOverlayRoot();
  const [mounted, setMounted] = useState(false);

  useLayoutEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const target = container || defaultRoot;
  if (!target) return null;

  return createPortal(children, target);
};
