// src/components/dock/PopoutPortal.tsx
// Renders React component into external popout window using createPortal

import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { OverlayProvider } from '../ui/overlay/OverlayContext';

interface PopoutPortalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const PopoutPortal: React.FC<PopoutPortalProps> = ({
  title,
  onClose,
  children
}) => {
  const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null);
  const windowRef = useRef<Window | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    let newWindow = windowRef.current;

    if (!newWindow || newWindow.closed) {
      newWindow = window.open(
        'about:blank',
        `phantom_popout_${Date.now()}`,
        'width=900,height=650,left=200,top=150,menubar=no,toolbar=no,location=no,status=no'
      );
      windowRef.current = newWindow;
    }

    if (!newWindow) {
      onClose();
      return;
    }

    newWindow.document.title = `${title} // GRIDSHIELD OS`;

    // Copy style sheets and fonts into popout window
    Array.from(document.querySelectorAll('link[rel="stylesheet"], style')).forEach(node => {
      try {
        newWindow!.document.head.appendChild(node.cloneNode(true));
      } catch (err) {
        if (import.meta.env.DEV) console.error('[POPOUT_STYLE_COPY_ERROR] Failed cloning stylesheet:', err);
      }
    });

    // Create mount root
    newWindow.document.body.className = 'bg-[#09090B] text-[#FAFAFA] m-0 p-0 overflow-hidden font-mono';
    let div = newWindow.document.getElementById('popout-root') as HTMLDivElement | null;
    if (!div) {
      div = newWindow.document.createElement('div');
      div.id = 'popout-root';
      div.className = 'w-screen h-screen overflow-hidden flex flex-col';
      newWindow.document.body.appendChild(div);
    }

    setContainerEl(div);

    // Forward keyboard shortcuts to parent window
    const handlePopoutKey = (e: KeyboardEvent) => {
      const forwardedEvent = new KeyboardEvent('keydown', {
        key: e.key,
        code: e.code,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        shiftKey: e.shiftKey,
        bubbles: true,
      });
      window.dispatchEvent(forwardedEvent);
    };
    newWindow.addEventListener('keydown', handlePopoutKey);

    // Return panel to main window when closed by user
    const checkClosedInterval = setInterval(() => {
      if (newWindow && newWindow.closed) {
        clearInterval(checkClosedInterval);
        onClose();
      }
    }, 400);

    return () => {
      isMountedRef.current = false;
      clearInterval(checkClosedInterval);
      setTimeout(() => {
        if (!isMountedRef.current && newWindow && !newWindow.closed) {
          newWindow.close();
        }
      }, 100);
    };
  }, [title, onClose]);

  if (!containerEl || !windowRef.current) return null;

  return createPortal(
    <OverlayProvider targetDocument={windowRef.current.document}>
      <div className="w-full h-full flex flex-col bg-[#09090B] overflow-hidden select-none">
        <div className="h-8 bg-[#121215] border-b border-[#27272A] px-3 flex items-center justify-between text-xs text-[#D4D4D8] shrink-0">
          <span className="font-bold text-[#10B981] truncate">{title} [DETACHED WINDOW]</span>
          <span className="text-xs text-[#A1A1AA]">GRIDSHIELD // OS RED LAB</span>
        </div>
        <div className="flex-1 overflow-hidden min-h-0 min-w-0">
          {children}
        </div>
      </div>
    </OverlayProvider>,
    containerEl
  );
};
