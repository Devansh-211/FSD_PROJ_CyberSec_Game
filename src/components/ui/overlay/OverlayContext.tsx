// src/components/ui/overlay/OverlayContext.tsx
// Document-aware portal resolution for main and dockview pop-out windows

import React, { createContext, useContext, useEffect, useState } from 'react';

export interface OverlayContextValue {
  doc: Document;
  root: HTMLElement;
}

const OverlayContext = createContext<OverlayContextValue | null>(null);

export const OverlayProvider: React.FC<{
  children: React.ReactNode;
  targetDocument?: Document;
}> = ({ children, targetDocument }) => {
  const [value, setValue] = useState<OverlayContextValue>(() => {
    const doc = targetDocument || (typeof document !== 'undefined' ? document : null);
    if (!doc) return { doc: null as any, root: null as any };
    let root = doc.getElementById('overlay-root');
    if (!root) {
      root = doc.createElement('div');
      root.id = 'overlay-root';
      root.className = 'fixed inset-0 pointer-events-none select-none';
      root.style.zIndex = '9999';
      doc.body.appendChild(root);
    }
    return { doc, root };
  });

  useEffect(() => {
    const doc = targetDocument || document;
    let root = doc.getElementById('overlay-root');
    if (!root) {
      root = doc.createElement('div');
      root.id = 'overlay-root';
      root.className = 'fixed inset-0 pointer-events-none select-none';
      root.style.zIndex = '9999';
      doc.body.appendChild(root);
    }
    setValue({ doc, root });
  }, [targetDocument]);

  return (
    <OverlayContext.Provider value={value}>
      {children}
    </OverlayContext.Provider>
  );
};

export function useOverlayRoot(): HTMLElement | null {
  const ctx = useContext(OverlayContext);
  if (ctx?.root) return ctx.root;
  if (typeof document !== 'undefined') {
    let root = document.getElementById('overlay-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'overlay-root';
      root.className = 'fixed inset-0 pointer-events-none select-none';
      root.style.zIndex = '9999';
      document.body.appendChild(root);
    }
    return root;
  }
  return null;
}

export function useOverlayDocument(): Document {
  const ctx = useContext(OverlayContext);
  return ctx?.doc || (typeof document !== 'undefined' ? document : (null as any));
}
