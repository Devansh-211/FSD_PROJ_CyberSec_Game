// src/components/suites/CodeEditorView.tsx
// Accessible code editor with line numbers, bidirectional scroll, and sticky header

import React, { useState, useRef, useEffect } from 'react';
import { FileCode, Copy, Check } from 'lucide-react';
import { audioSynth } from '../../engine/audio';

interface CodeEditorViewProps {
  code: string;
  onChange: (code: string) => void;
  filename: string;
  language: string;
}

export const CodeEditorView: React.FC<CodeEditorViewProps> = ({
  code,
  onChange,
  filename,
  language
}) => {
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);

  const lines = code.split('\n');
  const lineCount = Math.max(1, lines.length);

  // Sync scroll between line numbers gutter and textarea
  const handleScroll = () => {
    if (textareaRef.current && lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      audioSynth.playKeystroke();
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#07090E] border border-[#1E293B] rounded-md overflow-hidden font-mono min-h-0 min-w-0">
      {/* Sticky Header */}
      <div className="h-8 bg-[#151B27] border-b border-[#1E293B] px-3 flex items-center justify-between text-xs shrink-0 select-none">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode size={13} className="text-[#00FF66] shrink-0" />
          <span className="font-semibold text-white truncate text-[12px]">{filename}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] uppercase px-1.5 py-0.2 rounded bg-[#07090E] text-[#00E5FF] border border-[#1E293B] shrink-0 hidden sm:inline">
            {language}
          </span>
          <span className="text-[10px] text-[#8CA0BA] uppercase micro-label hidden lg:inline">EDITABLE SOURCE</span>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-white px-2 py-0.5 rounded hover:bg-[#1E293B] transition-colors"
            title="Copy code to clipboard"
          >
            {copied ? <Check size={12} className="text-[#00FF66]" /> : <Copy size={12} />}
            <span>{copied ? 'COPIED' : 'COPY'}</span>
          </button>
        </div>
      </div>

      {/* Code Editor Body: Line numbers + Pre-formatted Scrollable Textarea */}
      <div className="flex-1 flex overflow-hidden relative min-h-0">
        {/* Line Numbers Gutter */}
        <div
          ref={lineNumbersRef}
          className="w-10 bg-[#0A0E15] border-r border-[#1E293B] py-3 text-right pr-2 text-[#64748B] select-none overflow-hidden shrink-0 font-mono text-[13px] leading-relaxed"
          aria-hidden="true"
        >
          {Array.from({ length: lineCount }).map((_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>

        {/* Code Input */}
        <textarea
          ref={textareaRef}
          value={code}
          onChange={(e) => onChange(e.target.value)}
          onScroll={handleScroll}
          className="flex-1 p-3 bg-transparent text-[#E2E8F0] font-mono text-[13px] leading-relaxed focus:outline-none resize-none overflow-auto selection:bg-[#00FF66]/20 whitespace-pre"
          style={{
            wordBreak: 'normal',
            overflowWrap: 'normal',
            tabSize: 2
          }}
          spellCheck={false}
          aria-label="Code Editor"
        />
      </div>
    </div>
  );
};
