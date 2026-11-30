// src/components/ui/Jargon.tsx
// Interactive Jargon Helper with Hover Definitions and Everyday Analogies (B7)

import React, { useState } from 'react';
import { BookOpen, Sparkles } from 'lucide-react';
import { getGlossaryEntry } from '../../engine/tutorial/glossary';
import { useUIStore } from '../../store/uiStore';

interface JargonProps {
  term: string;
  children?: React.ReactNode;
}

export const Jargon: React.FC<JargonProps> = ({ term, children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const entry = getGlossaryEntry(term);
  const { openModal } = useUIStore();

  if (!entry) {
    return <span>{children || term}</span>;
  }

  return (
    <span
      className="relative inline-block"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
    >
      <span className="jargon-term font-semibold text-[#38BDF8] transition-colors">
        {children || entry.term}
      </span>

      {isOpen && (
        <span
          role="tooltip"
          className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 p-3 bg-[#121215] border border-[#3F3F46] rounded-md shadow-2xl text-left font-mono normal-case pointer-events-auto block"
        >
          {/* Header */}
          <span className="flex items-center justify-between pb-1.5 border-b border-[#27272A] mb-2">
            <span className="text-xs font-bold text-[#FAFAFA] flex items-center gap-1.5">
              <Sparkles size={12} className="text-[#38BDF8]" />
              {entry.term}
            </span>
            <span className="text-xs uppercase px-2 py-0.5 rounded-sm bg-[#18181B] text-[#D4D4D8] border border-[#27272A]">
              {entry.category}
            </span>
          </span>

          {/* Plain definition */}
          <span className="text-xs text-[#D4D4D8] leading-relaxed block mb-2">
            {entry.plain}
          </span>

          {/* Everyday analogy */}
          <span className="bg-[#18181B] border border-[#27272A] rounded-sm p-2 text-xs text-[#F59E0B] leading-normal block mb-2">
            <strong className="text-[#FAFAFA] block mb-0.5">Analogy:</strong>
            {entry.analogy}
          </span>

          {/* Codex link */}
          <button
            onClick={() => {
              setIsOpen(false);
              openModal('codex');
            }}
            className="text-xs text-[#10B981] hover:underline flex items-center gap-1 font-semibold"
          >
            <BookOpen size={12} />
            Learn more in Field Manual (Codex)
          </button>
        </span>
      )}
    </span>
  );
};
