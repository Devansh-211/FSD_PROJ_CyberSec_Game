import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { clsx } from 'clsx';
import { audioSynth } from '../../engine/audio';
import { FloatingPortal } from './overlay/FloatingPortal';
import { OVERLAY_Z_INDEX } from './overlay/overlayTokens';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  headerColor?: 'green' | 'cyan' | 'amber' | 'crimson' | 'red' | 'blue';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'md',
  headerColor = 'green',
}) => {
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

  const maxWidthClass = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
  }[maxWidth];

  const headerColors = {
    green: 'text-[#10B981] border-b-[#27272A]',
    cyan: 'text-[#38BDF8] border-b-[#27272A]',
    blue: 'text-[#38BDF8] border-b-[#27272A]',
    amber: 'text-[#F59E0B] border-b-[#27272A]',
    crimson: 'text-[#F43F5E] border-b-[#27272A]',
    red: 'text-[#F43F5E] border-b-[#27272A]',
  }[headerColor];

  const handleClose = () => {
    audioSynth.playKeystroke();
    onClose();
  };

  return (
    <FloatingPortal>
      <div
        className="fixed inset-0 flex items-center justify-center p-4 select-none pointer-events-auto"
        style={{ zIndex: OVERLAY_Z_INDEX.modal }}
        data-overlay="modal"
      >
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-[#09090B]/85 backdrop-blur-sm transition-opacity"
          onClick={handleClose}
        />

        {/* Dialog Body */}
        <div
          className={clsx(
            'relative w-full bg-[#121215] border border-[#27272A] rounded-md overflow-hidden z-10',
            maxWidthClass
          )}
        >
          {/* Header */}
          <div className={clsx('flex items-center justify-between px-4 py-3 border-b bg-[#18181B]', headerColors)}>
            <div>
              <h3 className="font-mono text-sm font-bold uppercase tracking-wider flex items-center gap-2 text-[#FAFAFA]">
                <span className="inline-block w-2 h-2 rounded-full bg-current" aria-hidden="true" />
                {title}
              </h3>
              {subtitle && <p className="text-xs text-[#A1A1AA] font-mono mt-0.5">{subtitle}</p>}
            </div>
            <button
              onClick={handleClose}
              aria-label="Close modal"
              className="text-[#A1A1AA] hover:text-[#FAFAFA] p-1 rounded-sm hover:bg-[#27272A] transition-colors"
            >
              <X size={16} />
            </button>
          </div>

          {/* Content */}
          <div className="p-4 max-h-[80vh] overflow-y-auto">
            {children}
          </div>
        </div>
      </div>
    </FloatingPortal>
  );
};
