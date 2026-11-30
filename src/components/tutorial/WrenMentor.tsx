// src/components/tutorial/WrenMentor.tsx
// Wren — The In-World Red Team Mentor Dialogue Bubble (Modern Tactical Workbench)

import React, { useState } from 'react';
import { Sparkles, X, HelpCircle, ChevronRight, MessageSquare, Terminal } from 'lucide-react';
import { audioSynth } from '../../engine/audio';

export interface WrenMentorProps {
  message?: string;
  intent?: string;
  analogy?: string;
  explainMore?: string;
  triggerReason?: string;
  onDismiss?: () => void;
}

export const WrenMentor: React.FC<WrenMentorProps> = ({
  message,
  intent,
  analogy,
  explainMore,
  triggerReason,
  onDismiss,
}) => {
  const [expanded, setExpanded] = useState<boolean>(false);

  if (!message) return null;

  return (
    <div className="fixed bottom-4 right-4 z-40 max-w-sm w-full bg-[#121215] border border-[#38BDF8]/40 shadow-xl rounded-md p-3 font-mono text-xs animate-in slide-in-from-bottom duration-200">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#27272A]">
        <div className="flex items-center gap-1.5">
          <Terminal size={14} className="text-[#38BDF8]" />
          <span className="font-bold text-[#FAFAFA] tracking-wide text-xs">
            WREN // RED ADVISOR
          </span>
          {intent && (
            <span className="px-1.5 py-0.2 bg-[#38BDF8]/15 text-[#38BDF8] rounded-xs text-[10px] font-semibold">
              {intent.toUpperCase()}
            </span>
          )}
        </div>
        <button
          onClick={() => {
            audioSynth.playKeystroke();
            onDismiss?.();
          }}
          className="text-[#71717A] hover:text-[#FAFAFA] p-0.5 rounded-xs"
          title="Dismiss Mentor"
        >
          <X size={14} />
        </button>
      </div>

      <div className="py-2 text-[#D4D4D8] leading-relaxed break-words">
        {message}
      </div>

      {triggerReason && (
        <div className="text-[10px] text-[#71717A] italic mb-1.5">
          Context: {triggerReason}
        </div>
      )}

      {(analogy || explainMore) && (
        <div className="pt-1.5 border-t border-[#27272A]/70">
          <button
            onClick={() => {
              audioSynth.playKeystroke();
              setExpanded(!expanded);
            }}
            className="flex items-center gap-1 text-[11px] text-[#38BDF8] hover:underline"
          >
            <ChevronRight size={12} className={`transition-transform ${expanded ? 'rotate-90' : ''}`} />
            <span>{expanded ? 'Hide field doctrine' : 'Explain tradecraft doctrine'}</span>
          </button>

          {expanded && (
            <div className="mt-2 space-y-1.5 text-[11px] text-[#A1A1AA] bg-[#09090B] p-2 rounded-xs border border-[#27272A]">
              {analogy && (
                <div>
                  <strong className="text-[#FAFAFA]">Mental Model:</strong> {analogy}
                </div>
              )}
              {explainMore && (
                <div>
                  <strong className="text-[#FAFAFA]">Technical Depth:</strong> {explainMore}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
