// src/components/suites/CodeAuditorSuite.tsx
// Responsive Code Auditor Suite supporting stacked (<720px), 2-col (720-1100px), and 3-col (>1100px)

import React, { useState, useRef, useEffect } from 'react';
import {
  ShieldCheck,
  Play,
  HelpCircle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ChevronDown,
  Info,
  Sparkles
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import {
  CODE_AUDIT_CATALOG,
  CodeAuditor,
  AuditValidationResult,
  CodeAuditChallenge
} from '../../engine/codeAuditor';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';
import { CodeEditorView } from './CodeEditorView';

export const CodeAuditorSuite: React.FC = () => {
  const { addXP, addCredits } = useProfileStore();
  const { addToast } = useUIStore();

  const [selectedChallengeId, setSelectedChallengeId] = useState<string>('sqli_concat');
  const challenge = CODE_AUDIT_CATALOG.find(c => c.id === selectedChallengeId) || CODE_AUDIT_CATALOG[0];

  const [code, setCode] = useState<string>(challenge.vulnerableCode);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<AuditValidationResult | null>(null);
  const [completedChallenges, setCompletedChallenges] = useState<Set<string>>(new Set());

  // Responsive container width tracking
  const containerRef = useRef<HTMLDivElement>(null);
  const [panelWidth, setPanelWidth] = useState<number>(800);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        setPanelWidth(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const handleSelectChallenge = (c: CodeAuditChallenge) => {
    audioSynth.playKeystroke();
    setSelectedChallengeId(c.id);
    setCode(c.vulnerableCode);
    setShowHint(false);
    setTestResult(null);
  };

  const handleResetCode = () => {
    audioSynth.playKeystroke();
    setCode(challenge.vulnerableCode);
    setTestResult(null);
  };

  const handleValidate = async () => {
    audioSynth.playCommandSubmit();
    const result = CodeAuditor.validatePatch(challenge.id, code);
    setTestResult(result);

    if (result.passed) {
      audioSynth.playObjectiveComplete();
      if (!completedChallenges.has(challenge.id)) {
        await addXP(challenge.rewardXP);
        await addCredits(challenge.rewardCredits);
        setCompletedChallenges(prev => new Set([...prev, challenge.id]));
        addToast('Vulnerability Remediated!', `Earned +${challenge.rewardXP} XP and +¤ ${challenge.rewardCredits} Credits`, 'success');
      } else {
        addToast('Patch Verified', 'All security tests passed', 'success');
      }
    } else {
      audioSynth.playAlert('warning');
      addToast('Security Tests Failed', result.message, 'error');
    }
  };

  // Layout modes from panel width
  const isStacked = panelWidth < 720;
  const isThreeCol = panelWidth >= 1100;

  const ext = challenge.language === 'python' ? 'py' : challenge.language === 'nodejs' ? 'js' : 'src';
  const filename = `HANDLER_PATCH.${ext}`;

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex flex-col bg-[#07090E] font-mono text-xs overflow-hidden select-none relative"
      style={{ containerType: 'inline-size' }}
    >
      {/* UNDER 720px: Dropdown Selector Header */}
      {isStacked && (
        <div className="p-2.5 bg-[#0F141C] border-b border-[#1E293B] flex items-center justify-between gap-2 shrink-0">
          <div className="flex-1 min-w-0">
            <label className="text-[10px] text-[#8CA0BA] uppercase micro-label block mb-1">
              CHALLENGE ({completedChallenges.size}/{CODE_AUDIT_CATALOG.length})
            </label>
            <div className="relative">
              <select
                value={selectedChallengeId}
                onChange={(e) => {
                  const c = CODE_AUDIT_CATALOG.find(ch => ch.id === e.target.value);
                  if (c) handleSelectChallenge(c);
                }}
                className="w-full bg-[#151B27] border border-[#2D3B50] rounded px-2.5 py-1.5 text-xs text-white appearance-none focus:outline-none focus:border-[#00FF66] truncate pr-7"
              >
                {CODE_AUDIT_CATALOG.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.cwe} — {c.title} (CVSS {c.cvss})
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-2 top-2.5 text-[#8CA0BA] pointer-events-none" />
            </div>
          </div>
          <Badge variant={completedChallenges.has(challenge.id) ? 'green' : 'crimson'} size="sm">
            {completedChallenges.has(challenge.id) ? 'SOLVED' : `CVSS ${challenge.cvss}`}
          </Badge>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden min-h-0 min-w-0">
        {/* COLUMN 1: Challenge List (Visible when >= 720px, ~240px) */}
        {!isStacked && (
          <div className="w-60 bg-[#0F141C] border-r border-[#1E293B] p-2.5 flex flex-col shrink-0 overflow-y-auto pb-14">
            <span className="text-[11px] text-[#8CA0BA] font-bold uppercase tracking-wider block mb-2 micro-label">
              AUDIT CATALOG ({completedChallenges.size}/{CODE_AUDIT_CATALOG.length})
            </span>

            <div className="space-y-1.5 flex-1">
              {CODE_AUDIT_CATALOG.map(c => {
                const isCompleted = completedChallenges.has(c.id);
                const isSelected = selectedChallengeId === c.id;

                return (
                  <button
                    key={c.id}
                    onClick={() => handleSelectChallenge(c)}
                    className={`w-full text-left p-2 rounded border transition-all text-xs ${
                      isSelected
                        ? 'bg-[#00FF66]/15 border-[#00FF66] text-white'
                        : 'bg-[#151B27]/50 border-[#1E293B] text-[#CBD5E1] hover:border-[#2D3B50]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-bold text-[#00E5FF] token">{c.cwe}</span>
                      {isCompleted ? (
                        <span className="text-[#00FF66] text-[10px] flex items-center gap-0.5 font-semibold micro-label">
                          <CheckCircle2 size={11} /> SOLVED
                        </span>
                      ) : (
                        <span className="text-[#FF2A55] text-[10px] font-semibold micro-label">CVSS {c.cvss}</span>
                      )}
                    </div>
                    <div className="font-semibold text-white text-[12px] truncate leading-snug">{c.title}</div>
                    <div className="text-[10px] text-[#8CA0BA] mt-0.5 uppercase micro-label">{c.language}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* COLUMN 2 (in 3-col layout): Dedicated Description Column */}
        {isThreeCol && (
          <div className="w-[320px] max-w-[65ch] min-w-[28ch] bg-[#0A0E15] border-r border-[#1E293B] p-4 flex flex-col overflow-y-auto pb-14 shrink-0">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="crimson" size="sm">{challenge.cwe}</Badge>
                <Badge variant="cyan" size="sm">{challenge.language.toUpperCase()}</Badge>
                <Badge variant="amber" size="sm">+{challenge.rewardXP} XP</Badge>
              </div>

              <h3 className="font-bold text-white text-sm leading-snug break-words">
                {challenge.title}
              </h3>

              <div className="text-xs text-[#CBD5E1] leading-relaxed break-words space-y-2">
                <p>{challenge.description}</p>
              </div>

              {/* In-col Hint Box */}
              {showHint && (
                <div className="bg-[#00E5FF]/10 border border-[#00E5FF]/30 rounded p-3 text-xs text-[#00E5FF] space-y-1">
                  <div className="font-bold flex items-center gap-1">
                    <Info size={12} />
                    <span>DEFENSIVE GUIDANCE</span>
                  </div>
                  <p className="leading-relaxed">{challenge.hint}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CODE & ACTIONS PANEL (Stacked or Detail area) */}
        <div className="flex-1 flex flex-col overflow-hidden min-h-0 min-w-0 p-3 space-y-2.5 pb-14">
          {/* Stacked or 2-col Header & Description */}
          {!isThreeCol && (
            <div className="p-3 bg-[#0F141C] border border-[#1E293B] rounded-md shrink-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-white text-xs sm:text-sm break-words">{challenge.title}</h3>
                <Badge variant="crimson" size="sm">{challenge.cwe}</Badge>
                <Badge variant="cyan" size="sm">{challenge.language.toUpperCase()}</Badge>
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed break-words max-w-[65ch]">
                {challenge.description}
              </p>
            </div>
          )}

          {/* Hint Banner when shown in non-3-col mode */}
          {!isThreeCol && showHint && (
            <div className="bg-[#00E5FF]/10 border border-[#00E5FF]/30 rounded p-2.5 px-3 text-xs text-[#00E5FF] flex items-center justify-between shrink-0">
              <span className="break-words mr-2"><strong>Guidance:</strong> {challenge.hint}</span>
              <button onClick={() => setShowHint(false)} className="text-[#8CA0BA] hover:text-white p-1 shrink-0">✕</button>
            </div>
          )}

          {/* Code Editor */}
          <div className="flex-1 min-h-[160px] min-w-0 overflow-hidden flex flex-col">
            <CodeEditorView
              code={code}
              onChange={setCode}
              filename={filename}
              language={challenge.language}
            />
          </div>

          {/* Non-Floating Wrapping Actions Toolbar */}
          <div className="p-2 bg-[#0F141C] border border-[#1E293B] rounded-md flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                glow
                icon={<Play size={13} />}
                onClick={handleValidate}
              >
                RUN SECURITY TESTS
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<HelpCircle size={13} />}
                onClick={() => setShowHint(prev => !prev)}
              >
                {showHint ? 'HIDE HINT' : 'HINT'}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={<RefreshCw size={13} />}
                onClick={handleResetCode}
                title="Reset to original vulnerable code"
              >
                RESET
              </Button>
            </div>

            <div className="text-[11px] text-[#8CA0BA] shrink-0">
              REWARD: <strong className="text-[#00FF66]">+{challenge.rewardXP} XP</strong>
            </div>
          </div>

          {/* Test Case Results Drawer */}
          {testResult && (
            <div className={`p-3 rounded-md border font-mono text-xs shrink-0 animate-in slide-in-from-bottom duration-200 ${
              testResult.passed
                ? 'bg-[#00FF66]/10 border-[#00FF66] text-[#00FF66]'
                : 'bg-[#FF2A55]/10 border-[#FF2A55] text-[#FF2A55]'
            }`}>
              <div className="font-bold flex items-center gap-2 mb-1.5">
                {testResult.passed ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                <span>{testResult.message}</span>
              </div>

              <div className="space-y-1 mt-2">
                {testResult.testCaseResults.map(tc => (
                  <div key={tc.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] bg-[#07090E]/60 p-2 rounded">
                    <span className="text-white font-semibold">[{tc.name}]</span>
                    <span className={`break-words ${tc.passed ? 'text-[#00FF66]' : 'text-[#FF2A55]'}`}>
                      {tc.details}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
