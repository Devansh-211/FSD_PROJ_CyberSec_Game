// src/components/dock/panels/TerminalPane.tsx
// Multi-instance CLI terminal pane for Red Lab Dockview workspace (No Hacknet coupling)

import React, { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';
import { useGameStore } from '../../../store/gameStore';
import { useProfileStore } from '../../../store/profileStore';
import { audioSynth } from '../../../engine/audio';
import { CommandRouter } from '../../../engine/commandRouter';
import { ResultExplainer } from '../../workspace/ResultExplainer';
import { eventBus } from '../../../engine/eventBus';
import { TutorialEngine } from '../../../engine/tutorial/tutorialEngine';
import { JobsQueue } from '../../../engine/rig/jobsQueue';
import { PhasedExecutionEngine } from '../../../engine/phased/phasedExecutionEngine';
import { PhasedExecution } from '../../../engine/phased/types';
import { getActiveCapabilities } from '../../../engine/modifiers/capabilities';
import { EvidenceEngine } from '../../../engine/evidence/evidenceEngine';

export interface TerminalLine {
  id: string;
  type: 'input' | 'output' | 'error' | 'success' | 'system';
  text: string;
  prompt?: string;
  commandAssociated?: string;
}

interface TerminalPaneProps {
  instanceId?: string;
  hostId?: string;
  initialPrompt?: string;
}

function renderClickableTokens(text: string, onTokenClick: (token: string) => void) {
  const tokenRegex = /(\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b|(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]+\.(?:txt|php|bak|db|sh|py|conf)\b|\$[1-6]\$[a-zA-Z0-9./]+\$[a-zA-Z0-9./]+)/g;
  const parts: (string | React.ReactNode)[] = [];
  let lastIdx = 0;
  let match;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.substring(lastIdx, match.index));
    }
    const token = match[0];
    parts.push(
      <span
        key={match.index}
        onClick={(e) => {
          e.stopPropagation();
          onTokenClick(token);
        }}
        className="cursor-pointer text-[#38BDF8] hover:underline hover:bg-[#38BDF8]/15 px-0.5 rounded transition-colors inline font-semibold"
        title={`Click to stage "${token}" in command input (never auto-executes)`}
      >
        {token}
      </span>
    );
    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    parts.push(text.substring(lastIdx));
  }

  return parts.length > 0 ? parts : text;
}

export const TerminalPane: React.FC<TerminalPaneProps> = ({
  instanceId = 'tty1',
  hostId
}) => {
  const {
    activeOperation,
    compromiseHost,
    completeObjective,
    discoverFact,
    setActiveHost,
    crackCredential,
    setCurrentDirectory,
  } = useGameStore();
  const { currentProfile, addXP } = useProfileStore();

  const currentHost = hostId && activeOperation?.hosts[hostId]
    ? activeOperation.hosts[hostId]
    : (activeOperation ? activeOperation.hosts[activeOperation.activeHostId] || Object.values(activeOperation.hosts)[0] : null);

  const isRoot = currentHost?.compromiseLevel === 'root';
  const promptUser = isRoot ? 'root' : (currentHost?.id === 'host_workstation' ? (currentProfile?.handle || 'operator') : 'operator');
  const promptHost = currentHost?.hostname ? currentHost.hostname.split('.')[0] : 'workstation';
  const promptChar = isRoot ? '#' : '$';
  const rawDir = activeOperation?.currentDirectory || (isRoot ? '/root' : '/home/operator');
  const displayDir = (rawDir === '/home/operator' && !isRoot) || (rawDir === '/root' && isRoot) ? '~' : rawDir;
  const currentPrompt = `[${promptUser}@${promptHost} ${displayDir}]${promptChar}`;

  const [inputVal, setInputVal] = useState<string>('');
  const [history, setHistory] = useState<TerminalLine[]>([
    { id: '1', type: 'system', text: `GRIDSHIELD // OS RED LAB SHELL [${instanceId.toUpperCase()}]` },
    { id: '2', type: 'system', text: `SESSION HOST: ${currentHost?.hostname || 'workstation.local'} (${currentHost?.ip || '10.0.1.10'})` },
    { id: '3', type: 'output', text: `[*] Local operator shell ready. Type "help" or "ls" to begin reconnaissance.` },
  ]);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const terminalEndRef = useRef<HTMLDivElement>(null);
  const handleCommandRef = useRef<(cmd: string) => void>(() => {});

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  // Listen for walkthrough execution events dispatched by GiveUpWalkthroughModal
  useEffect(() => {
    const handleExternalCmd = (e: Event) => {
      const customEvent = e as CustomEvent<{ command: string }>;
      if (customEvent.detail?.command) {
        handleCommandRef.current(customEvent.detail.command);
      }
    };
    window.addEventListener('phantom:terminal-input', handleExternalCmd);
    return () => window.removeEventListener('phantom:terminal-input', handleExternalCmd);
  }, []);

  // Listen for JobsQueue background job completions
  useEffect(() => {
    const knownDoneIds = new Set<string>(JobsQueue.getJobs().filter(j => j.state === 'done').map(j => j.id));

    const unsubscribe = JobsQueue.subscribe(currentJobs => {
      const newlyCompleted = currentJobs.filter(j => j.state === 'done' && !knownDoneIds.has(j.id));
      if (newlyCompleted.length > 0) {
        for (const job of newlyCompleted) {
          knownDoneIds.add(job.id);
          if (job.resultPayload?.credentialId && job.resultPayload?.password) {
            crackCredential(job.resultPayload.credentialId, job.resultPayload.password);
          }
          setHistory(prev => [
            ...prev,
            {
              id: `job_done_${job.id}_${Date.now()}`,
              type: 'success',
              text: `[+] [BACKGROUND JOB COMPLETED] ${job.title} [${job.id}]\n    ${job.terminalOutput ? 'Credential recovered and added to Evidence Board.' : 'Task finished successfully.'}`
            }
          ]);
        }
      }
    });

    return () => unsubscribe();
  }, [crackCredential]);

  const [teachMode, setTeachMode] = useState<boolean>(true);
  const [activePhasedExec, setActivePhasedExec] = useState<PhasedExecution | null>(null);

  // Background ticker for phased foreground commands
  useEffect(() => {
    if (!activePhasedExec || activePhasedExec.state !== 'running') return;

    const interval = setInterval(() => {
      PhasedExecutionEngine.advanceTime(0.5, {
        onStream: (line: string) => {
          setHistory(prev => [
            ...prev,
            {
              id: `${Date.now()}_${Math.random()}`,
              type: line.includes('[TEACH MODE]') ? 'system' : line.includes('Permission denied') ? 'error' : 'output',
              text: line
            }
          ]);
        },
        onPrompt: () => {
          audioSynth.playRadarPing();
        },
        onExecutionComplete: (exec: PhasedExecution) => {
          audioSynth.playObjectiveComplete();
          if (exec.plan.finalEvents) {
            const ev = exec.plan.finalEvents;
            if (ev.channel && ev.reason) {
              const delta = typeof ev.heatDelta === 'number' ? ev.heatDelta : 0;
              const meta = (ev.mitreTechnique || ev.ruleName || ev.targetHost)
                ? {
                    mitreTechnique: ev.mitreTechnique,
                    ruleName: ev.ruleName,
                    targetHost: ev.targetHost,
                  }
                : undefined;
              useGameStore.getState().updateDetection(
                delta,
                ev.channel,
                ev.reason,
                meta
              );
              if (delta >= 12) {
                audioSynth.playAlert(delta >= 20 ? 'critical' : 'warning');
              }
            }
            if (ev.compromiseHostId && ev.compromiseLevel) {
              compromiseHost(ev.compromiseHostId, ev.compromiseLevel);
              eventBus.emit({ type: 'HOST_COMPROMISED', hostId: ev.compromiseHostId, level: ev.compromiseLevel });
              audioSynth.playCompromise();
            }
            if (ev.newActiveHostId) {
              setActiveHost(ev.newActiveHostId);
            }
            if (ev.completeObjectiveId) {
              completeObjective(ev.completeObjectiveId);
              eventBus.emit({ type: 'OBJECTIVE_COMPLETED', objectiveId: ev.completeObjectiveId });
              audioSynth.playObjectiveComplete();
            }
            if (ev.fact) {
              discoverFact(ev.fact);
              eventBus.emit({ type: 'FACT_DISCOVERED', fact: ev.fact });
              audioSynth.playKeystroke();
            }
            if (ev.crackedCredentialId && ev.crackedPassword) {
              crackCredential(ev.crackedCredentialId, ev.crackedPassword);
              eventBus.emit({ type: 'CREDENTIAL_CRACKED', credentialId: ev.crackedCredentialId, password: ev.crackedPassword });
              audioSynth.playObjectiveComplete();
            }
          }

          eventBus.emit({
            type: 'COMMAND_EXECUTED',
            command: exec.plan.binary + (exec.plan.args.length ? ' ' + exec.plan.args.join(' ') : ''),
            hostId: exec.plan.targetHostId || currentHost?.id || 'host_workstation',
            output: exec.plan.finalOutput,
          });

          setActivePhasedExec(null);
        }
      });
    }, 500);

    return () => clearInterval(interval);
  }, [activePhasedExec, compromiseHost, setActiveHost, crackCredential, completeObjective, discoverFact, currentHost]);

  const handleCommand = (rawCmd: string) => {
    const cmd = rawCmd.trim();
    if (!cmd || !activeOperation) return;

    audioSynth.playKeystroke();
    setCommandHistory(prev => [...prev, cmd]);
    setHistoryIndex(-1);

    // If awaiting interactive prompt response
    if (activePhasedExec && activePhasedExec.state === 'awaiting_prompt') {
      const promptRes = PhasedExecutionEngine.submitPromptResponse(activePhasedExec.id, cmd, {
        onStream: (line: string) => {
          setHistory(prev => [
            ...prev,
            { id: `${Date.now()}_${Math.random()}`, type: promptRes.success ? 'output' : 'error', text: line }
          ]);
        }
      });
      if (promptRes.success) {
        audioSynth.playKeystroke();
      } else {
        audioSynth.playAlert('warning');
        const currentExec = PhasedExecutionEngine.getExecution(activePhasedExec.id);
        if (!currentExec || currentExec.state === 'failed') {
          setActivePhasedExec(null);
        }
      }
      return;
    }

    if (cmd.toLowerCase() === 'clear') {
      setHistory([]);
      return;
    }

    const newLines: TerminalLine[] = [
      { id: Date.now().toString(), type: 'input', text: cmd, prompt: currentPrompt, commandAssociated: cmd }
    ];

    // Evaluate command with Tutorial Engine in Operation 0
    const isOperationZero = activeOperation.title.includes('First Light') || activeOperation.difficulty === 1;
    if (isOperationZero) {
      const evalRes = TutorialEngine.evaluateCommand(cmd);
      if (evalRes.isMatch && evalRes.lessonCompleted) {
        if (evalRes.lessonCompleted.reward?.xp) {
          addXP(evalRes.lessonCompleted.reward.xp);
        }
        eventBus.emit({
          type: 'LESSON_COMPLETED',
          lesson: evalRes.lessonCompleted,
        });
        eventBus.emit({
          type: 'NOTIFICATION',
          title: `LESSON ${evalRes.lessonCompleted.order}/12 COMPLETE`,
          message: evalRes.lessonCompleted.title,
          severity: 'success',
        });
      }
    }

    // Check if command is a multi-phase process
    const binary = cmd.split(/\s+/)[0].toLowerCase();
    // Only route to phased execution for specific interactive commands where phased mode is enabled
    // Standard nmap, curl, hashcat, john, ssh fallback to CommandRouter if immediateError occurs or when standard execution is desired
    if (PhasedExecutionEngine.canExecutePhased(binary)) {
      const planRes = PhasedExecutionEngine.createPlan(
        cmd,
        activeOperation,
        getActiveCapabilities(),
        { teachMode }
      );

      // If phased planning fails with immediate error, fallback to synchronous CommandRouter
      if (!planRes.immediateError && planRes.plan) {
        const execution = PhasedExecutionEngine.startExecution(
          planRes.plan,
          {
            onStream: (line: string) => {
              setHistory(prev => [
                ...prev,
                { id: `${Date.now()}_${Math.random()}`, type: line.includes('[TEACH MODE]') ? 'system' : 'output', text: line }
              ]);
            },
            onPrompt: () => {
              audioSynth.playRadarPing();
            }
          },
          { teachMode }
        );
        setActivePhasedExec(execution);
        setHistory(prev => [...prev, ...newLines]);
        return;
      }
    }

    const operatorArsenal = currentProfile?.arsenal || [];
    const result = CommandRouter.execute(cmd, activeOperation, currentProfile?.handle || 'operator', operatorArsenal);

    if (result.output) {
      newLines.push({
        id: (Date.now() + 1).toString(),
        type: result.type,
        text: result.output,
        commandAssociated: cmd,
      });
    }

    if (result && typeof (result as any).then === 'function' && (cmd.toLowerCase().startsWith('oracle') || cmd.toLowerCase().startsWith('ask'))) {
      (result as any).then((asyncRes: any) => {
        if (asyncRes && asyncRes.output) {
          setHistory(prev => {
            const filtered = prev.filter(l => !l.text.includes('[ORACLE // QUERY IN PROGRESS]'));
            return [
              ...filtered,
              {
                id: (Date.now() + 2).toString(),
                type: asyncRes.type,
                text: asyncRes.output,
                commandAssociated: cmd,
              }
            ];
          });
        }
      });
    }

    eventBus.emit({
      type: 'COMMAND_EXECUTED',
      command: cmd,
      hostId: currentHost?.id || 'host_workstation',
      output: result.output || '',
    });

    if (cmd.toLowerCase().startsWith('curl')) {
      const urlPart = cmd.split(/\s+/)[1] || 'http://10.0.1.25/';
      eventBus.emit({
        type: 'HTTP_REQUEST_SENT',
        request: {
          method: cmd.includes('-X POST') || cmd.includes('-d') ? 'POST' : 'GET',
          url: urlPart.startsWith('http') ? urlPart : `http://${urlPart}`,
          status: result.type === 'error' ? 404 : 200,
          length: `${(result.output || '').length}B`,
          mime: (result.output || '').includes('<?php') ? 'application/x-httpd-php' : (result.output || '').includes('{') ? 'application/json' : 'text/plain',
          timestamp: new Date().toLocaleTimeString(),
        }
      });
    }

    if (result.events) {
      const evAny = result.events as any;
      const {
        heatDelta,
        channel,
        reason,
        compromiseHostId,
        compromiseLevel,
        completeObjectiveId,
        fact,
        newActiveHostId,
        crackedCredentialId,
        crackedPassword
      } = evAny;

      if (channel && reason) {
        const delta = typeof heatDelta === 'number' ? heatDelta : 0;
        const meta = (evAny.mitreTechnique || evAny.ruleName || evAny.targetHost)
          ? {
              mitreTechnique: evAny.mitreTechnique,
              ruleName: evAny.ruleName,
              targetHost: evAny.targetHost,
            }
          : undefined;
        useGameStore.getState().updateDetection(
          delta,
          channel,
          reason,
          meta
        );
        if (delta >= 12) {
          audioSynth.playAlert(delta >= 20 ? 'critical' : 'warning');
        }
      }
      if (compromiseHostId && compromiseLevel) {
        compromiseHost(compromiseHostId, compromiseLevel);
        eventBus.emit({ type: 'HOST_COMPROMISED', hostId: compromiseHostId, level: compromiseLevel });
        audioSynth.playCompromise();
      }
      if (evAny.reconHostId) {
        useGameStore.getState().reconHost(evAny.reconHostId);
      }
      if (newActiveHostId) {
        setActiveHost(newActiveHostId);
      }
      if (evAny.newCurrentDirectory !== undefined) {
        setCurrentDirectory(evAny.newCurrentDirectory);
      }
      if (completeObjectiveId) {
        completeObjective(completeObjectiveId);
        eventBus.emit({ type: 'OBJECTIVE_COMPLETED', objectiveId: completeObjectiveId });
        audioSynth.playObjectiveComplete();
      }
      if (fact) {
        discoverFact(fact);
        eventBus.emit({ type: 'FACT_DISCOVERED', fact });
        audioSynth.playKeystroke();
      }
      if (crackedCredentialId && crackedPassword) {
        crackCredential(crackedCredentialId, crackedPassword);
        eventBus.emit({ type: 'CREDENTIAL_CRACKED', credentialId: crackedCredentialId, password: crackedPassword });
        audioSynth.playObjectiveComplete();
      }
    }

    setHistory(prev => [...prev, ...newLines]);
  };
  handleCommandRef.current = handleCommand;

  // Clicking tokens ONLY stages text into the input bar (never auto-executes)
  const handleTokenClick = (token: string) => {
    audioSynth.playKeystroke();
    setInputVal(prev => (prev ? `${prev} ${token}` : token));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Ctrl+C: Cancel current foreground execution or clear input
    if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      audioSynth.playKeystroke();
      if (activePhasedExec) {
        const res = PhasedExecutionEngine.cancelExecution(activePhasedExec.id, {
          onStream: (line: string) => {
            setHistory(prev => [
              ...prev,
              { id: `${Date.now()}_${Math.random()}`, type: 'system', text: line }
            ]);
          }
        });
        if (res.cancelled && res.partialResults && activeOperation) {
          EvidenceEngine.ingestEvidence({
            title: `Partial Telemetry: ${activePhasedExec.plan.binary}`,
            type: 'scan_result',
            sourceCommand: activePhasedExec.plan.binary,
            rawContent: res.partialResults,
            tags: ['interrupted', activePhasedExec.plan.binary, 'partial']
          }, activeOperation);
        }
        setActivePhasedExec(null);
      } else {
        setHistory(prev => [
          ...prev,
          { id: `${Date.now()}_${Math.random()}`, type: 'input', text: inputVal + '^C', prompt: currentPrompt }
        ]);
        setInputVal('');
      }
      return;
    }

    // Ctrl+B: Background active phased command or check background jobs
    if (e.ctrlKey && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      audioSynth.playKeystroke();
      if (activePhasedExec) {
        PhasedExecutionEngine.backgroundExecution(activePhasedExec.id);
        const binName = activePhasedExec.plan.binary;
        setActivePhasedExec(null);
        setHistory(prev => [
          ...prev,
          {
            id: `ctrl_b_${Date.now()}`,
            type: 'system',
            text: `[^B] Process [${binName}] backgrounded. Prompt returned.`
          }
        ]);
        return;
      }

      const runningJobs = JobsQueue.getRunningJobs();
      if (runningJobs.length > 0) {
        eventBus.emit({
          type: 'NOTIFICATION',
          title: 'JOB BACKGROUNDED',
          message: 'Process sent to background compute slot. Type "jobs" or "fg" to inspect.',
          severity: 'info',
        });
        setHistory(prev => [
          ...prev,
          {
            id: `ctrl_b_${Date.now()}`,
            type: 'system',
            text: `[^B] Process backgrounded. Prompt returned. Running compute jobs: ${runningJobs.length} active.`
          }
        ]);
      } else {
        setHistory(prev => [
          ...prev,
          {
            id: `ctrl_b_${Date.now()}`,
            type: 'system',
            text: `[^B] No foreground jobs to background.`
          }
        ]);
      }
      return;
    }

    if (e.key === 'Enter') {
      handleCommand(inputVal);
      setInputVal('');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const trimmed = inputVal.trimStart();
      if (!trimmed) return;

      const tokens = trimmed.split(/\s+/);
      const lastToken = tokens[tokens.length - 1];
      const isFirstToken = tokens.length === 1;

      let candidates: string[] = [];
      if (isFirstToken) {
        candidates = [
          'cd', 'ls', 'cat', 'grep', 'find', 'nmap', 'curl', 'ssh', 'whoami', 'id',
          'sudo', 'ps', 'hash-identify', 'hashcat', 'crack', 'john', 'jobs', 'fg', 'kill', 'nc', 'dig', 'whois',
          'chisel', 'pivot', 'tunnel', 'proxychains', 'GetUserSPNs.py', 'clear', 'help', 'status', 'mitre', 'codex', 'pwd', 'uname'
        ];
      } else {
        const hostFiles = Object.keys(currentHost?.files || {}).map(f => f.split('/').pop() || f);
        const ips = Object.values(activeOperation?.hosts || {}).map(h => h.ip);
        candidates = Array.from(new Set([...hostFiles, ...ips, 'rockyou.txt', 'hash.txt', 'readme.txt', 'notes.txt', '-la', '-l', '-sS', '-sV', 'su', 'operator@10.0.1.25']));
      }

      const match = candidates.find(c => c.toLowerCase().startsWith(lastToken.toLowerCase()));
      if (match) {
        audioSynth.playKeystroke();
        tokens[tokens.length - 1] = match;
        const nextVal = tokens.join(' ') + (isFirstToken ? ' ' : '');
        setInputVal(nextVal);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (commandHistory.length === 0) return;
      const nextIdx = historyIndex === -1 ? commandHistory.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIdx);
      setInputVal(commandHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex === -1) return;
      const nextIdx = historyIndex + 1;
      if (nextIdx >= commandHistory.length) {
        setHistoryIndex(-1);
        setInputVal('');
      } else {
        setHistoryIndex(nextIdx);
        setInputVal(commandHistory[nextIdx]);
      }
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] font-mono text-xs select-none overflow-hidden min-h-0">
      {/* Terminal Buffer */}
      <div className="flex-1 p-3 overflow-y-auto text-sm space-y-1.5 text-[#D4D4D8] min-w-0 select-text">
        {history.map(item => (
          <div key={item.id} className="min-w-0">
            <div
              className={`terminal-output whitespace-pre-wrap leading-relaxed ${
                item.type === 'input'
                  ? 'text-[#10B981] font-semibold'
                  : item.type === 'error'
                  ? 'text-[#F43F5E]'
                  : item.type === 'success'
                  ? 'text-[#38BDF8] font-semibold'
                  : item.type === 'system'
                  ? 'text-[#F59E0B]'
                  : 'text-[#D4D4D8]'
              }`}
              style={{ overflowWrap: 'anywhere' }}
            >
              {item.type === 'input' && item.prompt ? (
                <div className="flex items-baseline gap-2">
                  <span className="text-[#10B981] font-bold select-none shrink-0">{item.prompt}</span>
                  <span className="text-[#FAFAFA] font-semibold">{item.text}</span>
                </div>
              ) : (
                renderClickableTokens(item.text, handleTokenClick)
              )}
            </div>

            {item.type !== 'input' && item.commandAssociated && (
              <ResultExplainer
                command={item.commandAssociated}
                outputType={item.type}
              />
            )}
          </div>
        ))}
        <div ref={terminalEndRef} />
      </div>

      {/* Input Line */}
      <div className="h-10 border-t flex items-center px-3 gap-2 shrink-0 bg-[#121215] border-[#27272A]">
        <span className={`text-xs font-mono font-bold select-none shrink-0 ${
          isRoot ? 'text-[#F43F5E]' : 'text-[#10B981]'
        }`}>
          {currentPrompt}
        </span>
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type command (e.g. ls, nmap <ip>, grep, hash-identify, hashcat, ssh, sudo, help)..."
          className="flex-1 bg-transparent text-xs font-mono text-[#FAFAFA] placeholder:text-[#A1A1AA] focus:outline-none min-w-0"
        />
        <button
          type="button"
          onClick={() => {
            audioSynth.playKeystroke();
            setTeachMode(prev => !prev);
          }}
          className={`px-2 py-0.5 rounded text-xs font-mono tracking-wider transition-colors shrink-0 border ${
            teachMode
              ? 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/40'
              : 'bg-[#18181B] text-[#A1A1AA] border-[#27272A] hover:text-[#FAFAFA]'
          }`}
          title="Toggle Educational Teach Mode"
        >
          TEACH: {teachMode ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => {
            handleCommand(inputVal);
            setInputVal('');
          }}
          className="text-[#10B981] hover:text-[#FAFAFA] p-1 rounded transition-colors shrink-0"
          title="Submit typed command"
          aria-label="Submit command"
        >
          <Send size={14} />
        </button>
      </div>
    </div>
  );
};
