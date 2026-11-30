// src/components/workspace/ResultExplainer.tsx
// Non-Executing Result Explainer Strip teaching output meaning and next concepts to investigate

import React, { useState } from 'react';
import {
  Lightbulb,
  AlertTriangle,
  CheckCircle,
  Info,
  ChevronDown,
  ChevronUp,
  Copy,
  Check
} from 'lucide-react';
import { audioSynth } from '../../engine/audio';

export interface ResultAnnotation {
  type: 'interesting' | 'risky' | 'useful';
  label: string;
  explanation: string;
}

export interface ResultExplainerProps {
  command: string;
  outputType: 'output' | 'error' | 'success' | 'system';
  guidanceLevel?: 'hand_holding' | 'balanced' | 'minimal' | 'off';
}

export const ResultExplainer: React.FC<ResultExplainerProps> = ({
  command,
  outputType,
  guidanceLevel = 'balanced'
}) => {
  const [expanded, setExpanded] = useState(guidanceLevel === 'hand_holding');
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const cleanCmd = command.trim().toLowerCase();

  if (guidanceLevel === 'off') return null;

  // Generate dynamic contextual explanation and annotations
  let meaning = '';
  let annotations: ResultAnnotation[] = [];
  let suggestions: { label: string; cmd: string }[] = [];

  if (outputType === 'error') {
    meaning = 'The command could not execute. Check syntax spelling, target IP/filename, or prerequisites.';
    if (cleanCmd.startsWith('cat') && !cleanCmd.includes('.')) {
      meaning = 'File not found. Include the file extension, such as "cat readme.txt".';
      suggestions = [{ label: 'Read briefing', cmd: 'cat readme.txt' }];
    } else if (cleanCmd.startsWith('ssh') && !cleanCmd.includes('@')) {
      meaning = 'SSH requires a username, e.g. "ssh operator@10.0.1.25".';
      suggestions = [{ label: 'Connect as operator', cmd: 'ssh operator@10.0.1.25' }];
    }
  } else if (cleanCmd.startsWith('nmap')) {
    meaning = 'Nmap scanned the target and identified active listening services.';
    annotations = [
      { type: 'useful', label: 'Port 22 SSH', explanation: 'Remote shell service; requires valid discovered credentials.' },
      { type: 'interesting', label: 'Port 80 HTTP', explanation: 'Web server hosting pages, backups, or API endpoints.' },
      { type: 'risky', label: 'SYN Telemetry', explanation: 'Port probes trigger firewall and IDS connection logs.' },
    ];
    suggestions = [
      { label: 'Inspect Web Service', cmd: 'curl http://10.0.1.25' },
      { label: 'Search Local Notes', cmd: 'grep -i password notes.txt' },
    ];
  } else if (cleanCmd.startsWith('ls')) {
    meaning = 'Directory listing returned files in the current folder.';
    annotations = [
      { type: 'interesting', label: 'readme.txt', explanation: 'Briefing files define authorized scope and target IPs.' },
      { type: 'useful', label: 'notes.txt', explanation: 'Scratchpads often contain staging accounts or hints.' },
    ];
    suggestions = [
      { label: 'Read Client Briefing', cmd: 'cat readme.txt' },
      { label: 'Search for Passwords', cmd: 'grep -i password notes.txt' },
    ];
  } else if (cleanCmd.startsWith('cat')) {
    meaning = 'File content printed to terminal. Review carefully for IPs, credentials, or flags.';
    annotations = [
      { type: 'useful', label: 'Extracted Intel', explanation: 'Relevant artifacts are logged to the Evidence Board.' },
    ];
    suggestions = [
      { label: 'Probe Exposed Ports', cmd: 'nmap 10.0.1.25' },
      { label: 'Authenticate via SSH', cmd: 'ssh operator@10.0.1.25' },
    ];
  } else if (cleanCmd.startsWith('hash-identify')) {
    meaning = 'Identified the cryptographic hash algorithm and matching Hashcat mode (-m).';
    annotations = [
      { type: 'useful', label: 'Hash Mode', explanation: 'Use the identified -m mode when running hashcat offline.' },
    ];
    suggestions = [
      { label: 'Crack Offline with Hashcat', cmd: 'hashcat -m 1000 <hashfile> rockyou.txt' },
    ];
  } else if (cleanCmd.startsWith('hashcat') || cleanCmd.startsWith('john')) {
    meaning = 'Offline dictionary cracking completed against captured credential material.';
    annotations = [
      { type: 'useful', label: 'Offline Work', explanation: 'Password cracking runs locally on your Rig GPU with zero network heat.' },
    ];
    suggestions = [
      { label: 'Authenticate to Target', cmd: 'ssh <user>@<ip>' },
    ];
  } else if (cleanCmd.startsWith('sudo -l')) {
    meaning = 'Sudo privileges enumerated. NOPASSWD entries reveal direct root escalation paths.';
    annotations = [
      { type: 'useful', label: 'Privilege Escalation', explanation: 'Commands listed with NOPASSWD run as root without a password.' },
    ];
    suggestions = [
      { label: 'Read Vault Flag as Root', cmd: 'sudo cat /root/flag.txt' },
    ];
  } else if (cleanCmd.startsWith('whoami')) {
    meaning = 'Identified active shell account. Low-privilege users should inspect sudo or SUID vectors.';
    suggestions = [
      { label: 'Check Sudo Rights', cmd: 'sudo -l' },
      { label: 'Inspect Shell History', cmd: 'cat .bash_history' },
    ];
  } else {
    meaning = 'Command completed. Check Mission Compass and Evidence Board to plan your next step.';
    suggestions = [
      { label: 'Check OpSec Heat', cmd: 'status' },
      { label: 'View Command Matrix', cmd: 'help' },
    ];
  }

  const handleCopySyntax = (cmd: string) => {
    audioSynth.playKeystroke();
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(cmd).catch(() => {});
    }
    setCopiedCmd(cmd);
    setTimeout(() => {
      setCopiedCmd(prev => (prev === cmd ? null : prev));
    }, 1500);
  };

  return (
    <div className="my-1.5 p-2.5 bg-[#121215] border border-[#27272A] rounded text-xs font-mono select-none">
      {/* Top summary row */}
      <div
        onClick={() => setExpanded(!expanded)}
        className="flex items-center justify-between cursor-pointer text-[#D4D4D8] hover:text-[#FAFAFA] transition-colors gap-2"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Info size={14} className="text-[#38BDF8] shrink-0" />
          <span className="text-[#38BDF8] font-bold text-xs uppercase shrink-0">
            WHAT THIS MEANS:
          </span>
          <span className="text-[#D4D4D8] text-xs break-words">
            {meaning}
          </span>
        </div>

        <button
          type="button"
          className="text-[#A1A1AA] hover:text-[#FAFAFA] p-0.5 shrink-0"
          aria-label={expanded ? 'Collapse explanation' : 'Expand explanation'}
        >
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {/* Expanded breakdown & non-executing concept chips */}
      {expanded && (
        <div className="mt-2 pt-2 border-t border-[#27272A] space-y-2">
          {/* Annotated Callouts */}
          {annotations.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {annotations.map((ann, i) => (
                <div
                  key={i}
                  className="bg-[#18181B] border border-[#27272A] rounded px-2.5 py-1 flex items-center gap-1.5 text-xs"
                  title={ann.explanation}
                >
                  {ann.type === 'useful' && <CheckCircle size={12} className="text-[#10B981] shrink-0" />}
                  {ann.type === 'interesting' && <Lightbulb size={12} className="text-[#38BDF8] shrink-0" />}
                  {ann.type === 'risky' && <AlertTriangle size={12} className="text-[#F43F5E] shrink-0" />}
                  <span className="font-bold text-[#FAFAFA]">{ann.label}:</span>
                  <span className="text-[#D4D4D8]">{ann.explanation}</span>
                </div>
              ))}
            </div>
          )}

          {/* Non-Executing Guidance Concepts */}
          {suggestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="text-xs text-[#A1A1AA] font-semibold">Next Concept to Investigate:</span>
              {suggestions.map((sug, i) => {
                const isCopied = copiedCmd === sug.cmd;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleCopySyntax(sug.cmd)}
                    className="bg-[#09090B] hover:bg-[#18181B] border border-[#27272A] hover:border-[#3F3F46] text-[#D4D4D8] hover:text-[#FAFAFA] px-2.5 py-1 rounded text-xs flex items-center gap-1.5 transition-colors"
                    title="Copy syntax clue to clipboard (type manually in terminal)"
                  >
                    {isCopied ? (
                      <Check size={12} className="text-[#10B981] shrink-0" />
                    ) : (
                      <Copy size={12} className="text-[#38BDF8] shrink-0" />
                    )}
                    <span>{sug.label}:</span>
                    <code className="text-[#FAFAFA] font-bold">{sug.cmd}</code>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
