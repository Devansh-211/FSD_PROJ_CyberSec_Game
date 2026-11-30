// src/components/screens/DefenseScreen.tsx
// Blue Lab — CLI-First SOC Incident Response & Defense Workstation

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Server,
  Terminal as TerminalIcon,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  BookOpen,
  FileText,
  ArrowRight,
  HelpCircle,
} from 'lucide-react';
import { useDefenseStore, DefenseIncident, DefenseHost } from '../../store/defenseStore';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { saveDefenseScenarioLog } from '../../db/persistence';
import { audioSynth } from '../../engine/audio';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { GiveUpWalkthroughModal } from '../workspace/GiveUpWalkthroughModal';
import { ImpactMeter } from '../network/ImpactMeter';
import { computeCommunityImpact } from '../../engine/resilience/impactEngine';
import { HARBORVIEW_SERVICES } from '../../engine/resilience/harborview';
import { OracleSolver } from '../../engine/oracle';

interface TerminalLine {
  text: string;
  type: 'cmd' | 'success' | 'error' | 'info' | 'bluehat';
}

const INITIAL_BANNER: TerminalLine[] = [
  { text: 'BLUE LAB // SIEM INCIDENT RESPONSE WORKSTATION ONLINE', type: 'info' },
  { text: 'Inspect host logs ("logs <host>"), processes ("ps <host>"), and alert telemetry ("inspect <incident_id>").', type: 'info' },
  { text: 'Type "help" to view investigation & containment CLI syntax.', type: 'info' },
];

export const DefenseScreen: React.FC = () => {
  const {
    activeScenario,
    selectedHostId,
    loadScenario,
    selectHost,
    tick,
    executeCountermeasure,
    reconnectHost,
    inspectLogs,
    inspectProcesses,
    inspectIncident,
    resetScenario,
  } = useDefenseStore();

  const { currentProfile, addCredits, addRep, addXP } = useProfileStore();
  const { setScreen, addToast } = useUIStore();

  const [terminalInput, setTerminalInput] = useState('');
  const [terminalHistory, setTerminalHistory] = useState<TerminalLine[]>(INITIAL_BANNER);
  const [showWalkthrough, setShowWalkthrough] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);

  const terminalEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load default scenario if none active
  useEffect(() => {
    if (!activeScenario) {
      loadScenario('def_scenario_01');
    }
  }, [activeScenario, loadScenario]);

  // Reset claiming guard when scenario changes or restarts
  useEffect(() => {
    if (activeScenario?.status === 'active') {
      setIsClaiming(false);
    }
  }, [activeScenario?.id, activeScenario?.status]);

  // Real-time ticking (every 1 second)
  useEffect(() => {
    if (!activeScenario || activeScenario.status !== 'active') return;
    const timer = setInterval(() => {
      tick(1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activeScenario, tick]);

  // Auto-scroll terminal stream
  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [terminalHistory]);

  const executeDefenseCommand = useCallback((rawCmd: string) => {
    const raw = rawCmd.trim();
    if (!raw) return;

    setTerminalHistory(prev => [...prev, { text: `analyst@bluelab:~$ ${raw}`, type: 'cmd' }]);
    audioSynth.playKeystroke();

    const parts = raw.split(/\s+/);
    const action = parts[0].toLowerCase();
    const target = parts.slice(1).join(' ').trim();

    if (action === 'hint' || action === 'hints' || action === 'next') {
      if (activeScenario) {
        const blueSteps = OracleSolver.buildBlueWalkthroughSteps(activeScenario);
        const nextUnresolved = blueSteps.find(s => !s.completed);
        if (nextUnresolved) {
          setTerminalHistory(prev => [
            ...prev,
            { text: `[NEXT DEFENSE ACTION]: ${nextUnresolved.title}`, type: 'info' },
            { text: `Command to run: ${nextUnresolved.command}`, type: 'bluehat' },
            { text: `Reason: ${nextUnresolved.whatWasExpected}`, type: 'info' }
          ]);
        } else {
          setTerminalHistory(prev => [
            ...prev,
            { text: '[+] All active threats have been mitigated and contained!', type: 'success' }
          ]);
        }
      }
      return;
    }

    if (action === 'help') {
      setTerminalHistory(prev => [
        ...prev,
        {
          text: `BLUE LAB CLI — INVESTIGATION & CONTAINMENT SYNTAX:
INVESTIGATION:
  logs <host_id>         - Inspect syslog / auth / WAF logs on host (e.g. logs gateway)
  ps <host_id>           - List active processes & PIDs on host (e.g. ps vault_db)
  inspect <incident_id>  - View raw SIEM alert & MITRE triage details (e.g. inspect inc_01)

CONTAINMENT & REMEDIATION:
  block <ip>             - Block hostile external IP at perimeter firewall
  isolate <host_id>      - Quarantine compromised host from internal subnet
  reconnect <host_id>    - Restore quarantined host after containment
  patch <cve_id>         - Deploy security hotfix for vulnerable service
  revoke <username>      - Revoke compromised credentials / active tokens
  kill <pid>             - Terminate rogue background process by PID
  clear                  - Clear terminal output`,
          type: 'info',
        },
      ]);
      return;
    }

    if (action === 'clear') {
      setTerminalHistory([]);
      return;
    }

    if (action === 'logs') {
      if (!target) {
        setTerminalHistory(prev => [
          ...prev,
          { text: '[-] Missing host identifier. Usage: logs <host_id> (e.g. logs gateway)', type: 'error' },
        ]);
        return;
      }
      const res = inspectLogs(target);
      setTerminalHistory(prev => [
        ...prev,
        { text: res.message, type: res.success ? 'info' : 'error' },
      ]);
      return;
    }

    if (action === 'ps') {
      if (!target) {
        setTerminalHistory(prev => [
          ...prev,
          { text: '[-] Missing host identifier. Usage: ps <host_id> (e.g. ps vault_db)', type: 'error' },
        ]);
        return;
      }
      const res = inspectProcesses(target);
      setTerminalHistory(prev => [
        ...prev,
        { text: res.message, type: res.success ? 'info' : 'error' },
      ]);
      return;
    }

    if (action === 'inspect') {
      if (!target) {
        setTerminalHistory(prev => [
          ...prev,
          { text: '[-] Missing incident ID. Usage: inspect <incident_id> (e.g. inspect inc_01)', type: 'error' },
        ]);
        return;
      }
      const res = inspectIncident(target);
      setTerminalHistory(prev => [
        ...prev,
        { text: res.message, type: res.success ? 'info' : 'error' },
      ]);
      return;
    }

    if (action === 'reconnect') {
      if (!target) {
        setTerminalHistory(prev => [
          ...prev,
          { text: '[-] Missing host identifier. Usage: reconnect <host_id>', type: 'error' },
        ]);
        return;
      }
      const res = reconnectHost(target);
      setTerminalHistory(prev => [
        ...prev,
        { text: res.message, type: res.success ? 'success' : 'error' },
      ]);
      return;
    }

    if (['block', 'isolate', 'patch', 'revoke', 'kill'].includes(action)) {
      if (!target) {
        setTerminalHistory(prev => [
          ...prev,
          { text: `[-] Error: Missing target identifier for "${action}". Example: ${action} <target>`, type: 'error' },
        ]);
        return;
      }
      const res = executeCountermeasure(action as 'block' | 'isolate' | 'patch' | 'revoke' | 'kill', target);
      setTerminalHistory(prev => [
        ...prev,
        { text: res.message, type: res.success ? 'bluehat' : 'error' },
      ]);
      return;
    }

    setTerminalHistory(prev => [
      ...prev,
      { text: `[-] Unknown command: "${action}". Type "help" for Blue Lab CLI syntax.`, type: 'error' },
    ]);
  }, [executeCountermeasure, inspectIncident, inspectLogs, inspectProcesses, reconnectHost]);

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = terminalInput.trim();
    if (!raw) return;
    setTerminalInput('');
    executeDefenseCommand(raw);
  };

  const handleResetScenario = (scenarioId: string) => {
    loadScenario(scenarioId);
    setTerminalHistory(INITIAL_BANNER);
  };

  const handleVictoryConclude = async (destination: 'debrief' | 'hub') => {
    if (!activeScenario || isClaiming) return;
    setIsClaiming(true);

    try {
      await saveDefenseScenarioLog({
        id: `def_log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        scenarioId: activeScenario.id,
        profileId: currentProfile?.id || 'default_profile',
        title: activeScenario.title,
        client: activeScenario.client,
        threatLevel: activeScenario.threatLevel,
        status: activeScenario.status,
        mitigationScore: activeScenario.mitigationScore,
        exfiltratedDataPercent: activeScenario.exfiltratedDataPercent,
        elapsedSeconds: activeScenario.elapsedSeconds,
        incidentsCount: activeScenario.incidents.length,
        resolvedIncidentsCount: activeScenario.incidents.filter(i => i.resolved).length,
        actionsTaken: [...activeScenario.actionsTaken],
        walkthroughAssisted: Boolean(activeScenario.walkthroughAssisted),
        timestamp: new Date().toISOString(),
      });

      if (!activeScenario.walkthroughAssisted) {
        await addCredits(1200);
        await addRep(35);
        await addXP(800);
        addToast('Incident Contained', 'Bounty payout wired: ¤1200, +35 Rep, +800 XP', 'success');
      } else {
        addToast('Walkthrough Completed', 'Guided walkthrough concluded. No completion rewards issued.', 'info');
      }
      resetScenario();
      setScreen(destination);
    } finally {
      setIsClaiming(false);
    }
  };

  const handleAbandon = () => {
    resetScenario();
    setScreen('hub');
  };

  if (!activeScenario) return null;

  const getSeverityBadge = (sev: DefenseIncident['severity']) => {
    switch (sev) {
      case 'critical': return <Badge variant="red" size="sm">CRITICAL</Badge>;
      case 'high': return <Badge variant="amber" size="sm">HIGH</Badge>;
      case 'medium': return <Badge variant="blue" size="sm">MEDIUM</Badge>;
      default: return <Badge variant="gray" size="sm">LOW</Badge>;
    }
  };

  const getHostStatusStyle = (status: DefenseHost['status'], isSelected: boolean) => {
    const selectedRing = isSelected ? 'ring-1 ring-[#38BDF8]' : '';
    switch (status) {
      case 'isolated': return `border-[#A1A1AA] bg-[#18181B] text-[#D4D4D8] ${selectedRing}`;
      case 'breached': return `border-[#F43F5E] bg-[#F43F5E]/10 text-[#F43F5E] ${selectedRing}`;
      case 'warning': return `border-[#F59E0B] bg-[#F59E0B]/10 text-[#F59E0B] ${selectedRing}`;
      default: return `border-[#10B981] bg-[#10B981]/10 text-[#10B981] ${selectedRing}`;
    }
  };

  const remainingSeconds = Math.max(0, activeScenario.timeLimitSeconds - activeScenario.elapsedSeconds);
  const unresolvedCount = activeScenario.incidents.filter(i => !i.resolved).length;

  const computedImpact = useMemo(() => {
    if (!activeScenario) return null;
    const preserved = Math.max(0, Math.round(100 - activeScenario.exfiltratedDataPercent));
    return computeCommunityImpact(HARBORVIEW_SERVICES, preserved);
  }, [activeScenario?.exfiltratedDataPercent]);

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] text-[#FAFAFA] font-mono select-none overflow-hidden">
      {/* Top Blue Lab Header (44px) */}
      <header className="h-11 bg-[#121215] border-b border-[#27272A] px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold text-[#FAFAFA] min-w-0">
            <span className="w-2 h-2 rounded-full bg-[#38BDF8] shrink-0" />
            <span className="text-[#38BDF8] shrink-0">BLUE LAB //</span>
            <span className="truncate">{activeScenario.title}</span>
          </div>
          <span className="text-[#3F3F46] hidden md:inline">|</span>
          <span className="text-xs text-[#A1A1AA] hidden md:inline truncate">{activeScenario.client}</span>
          {activeScenario.walkthroughAssisted && (
            <Badge variant="amber" size="sm">WALKTHROUGH ASSISTED</Badge>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[#A1A1AA]">THREAT:</span>
            <span
              className={`font-bold uppercase ${
                activeScenario.threatLevel === 'contained'
                  ? 'text-[#10B981]'
                  : activeScenario.threatLevel === 'critical' || activeScenario.threatLevel === 'compromised'
                  ? 'text-[#F43F5E]'
                  : 'text-[#F59E0B]'
              }`}
            >
              {activeScenario.threatLevel}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-[#FAFAFA] bg-[#18181B] px-2.5 py-1 rounded-sm border border-[#27272A]">
            <Clock size={12} className={remainingSeconds < 60 ? 'text-[#F43F5E]' : 'text-[#38BDF8]'} />
            <span className="tabular-nums font-bold">
              {Math.floor(remainingSeconds / 60)}:{(remainingSeconds % 60).toString().padStart(2, '0')}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => handleResetScenario('def_scenario_01')}
              className={`px-2 py-1 text-xs rounded-sm font-bold border transition-colors ${
                activeScenario.id === 'def_scenario_01'
                  ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-[#38BDF8]'
                  : 'border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] bg-[#18181B]'
              }`}
            >
              NIGHTWATCH
            </button>
            <button
              onClick={() => handleResetScenario('def_scenario_02')}
              className={`px-2 py-1 text-xs rounded-sm font-bold border transition-colors ${
                activeScenario.id === 'def_scenario_02'
                  ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-[#38BDF8]'
                  : 'border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] bg-[#18181B]'
              }`}
            >
              AEGIS
            </button>
            <button
              onClick={() => handleResetScenario('def_scenario_03_harborview')}
              className={`px-2 py-1 text-xs rounded-sm font-bold border transition-colors ${
                activeScenario.id === 'def_scenario_03_harborview'
                  ? 'bg-[#10B981]/15 border-[#10B981] text-[#10B981]'
                  : 'border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] bg-[#18181B]'
              }`}
            >
              HARBORVIEW
            </button>
          </div>
        </div>
      </header>

      {/* Exfiltration & Score Ribbon */}
      <div className="bg-[#121215] border-b border-[#27272A] px-4 py-2 flex items-center justify-between gap-4 text-xs shrink-0">
        <div className="flex items-center gap-3 flex-1 max-w-2xl">
          <div className="flex items-center gap-1.5 font-bold text-[#F43F5E] shrink-0">
            <ShieldAlert size={14} />
            <span>EXFILTRATION:</span>
          </div>
          <div className="flex-1 bg-[#18181B] h-2.5 rounded-sm overflow-hidden border border-[#27272A]">
            <div
              className={`h-full transition-all duration-300 ${
                activeScenario.exfiltratedDataPercent > 70
                  ? 'bg-[#F43F5E]'
                  : activeScenario.exfiltratedDataPercent > 40
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#38BDF8]'
              }`}
              style={{ width: `${activeScenario.exfiltratedDataPercent}%` }}
            />
          </div>
          <span className="font-bold tabular-nums w-12 text-right">
            {activeScenario.exfiltratedDataPercent.toFixed(1)}%
          </span>
        </div>

        {computedImpact && (
          <div className="hidden lg:block shrink-0">
            <ImpactMeter metrics={computedImpact} compact />
          </div>
        )}

        <div className="flex items-center gap-4 text-xs shrink-0">
          <div className="text-[#D4D4D8]">
            MITIGATION SCORE:{' '}
            <strong className="text-[#10B981] font-bold tabular-nums">
              {activeScenario.mitigationScore}
            </strong>
          </div>
          <button
            onClick={() => handleResetScenario(activeScenario.id)}
            className="p-1.5 text-[#A1A1AA] hover:text-[#FAFAFA] rounded-sm hover:bg-[#18181B] border border-transparent hover:border-[#27272A] transition-colors flex items-center gap-1"
            title="Reset Scenario"
          >
            <RotateCcw size={13} />
            <span className="hidden sm:inline">RESET</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace (50% Left Telemetry / 50% Right Investigation & Containment CLI) */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
        {/* Left Pane: Host Status Matrix (Read-Only) & SIEM Alert Feed */}
        <div className="w-full lg:w-1/2 border-b lg:border-b-0 lg:border-r border-[#27272A] flex flex-col overflow-hidden bg-[#09090B] min-h-0">
          {/* Network Host Status Strip */}
          <div className="p-3 border-b border-[#27272A] bg-[#121215] shrink-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#D4D4D8] tracking-wider uppercase flex items-center gap-1.5">
                <Server size={13} className="text-[#38BDF8]" />
                ENTERPRISE HOST STATUS
              </span>
              <span className="text-xs text-[#A1A1AA]">
                Use CLI: <code className="text-[#38BDF8]">logs &lt;host_id&gt;</code> · <code className="text-[#38BDF8]">ps &lt;host_id&gt;</code>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {Object.values(activeScenario.hosts).map((host) => {
                const isSelected = selectedHostId === host.id;
                return (
                  <button
                    key={host.id}
                    type="button"
                    onClick={() => selectHost(host.id)}
                    className={`p-2 rounded-sm border flex flex-col justify-between text-left transition-colors ${getHostStatusStyle(host.status, isSelected)}`}
                    title={`${host.name} (${host.ip}) — ${host.role}. Inspect via CLI: logs ${host.id}`}
                  >
                    <div className="min-w-0 w-full">
                      <span className="text-xs font-bold text-[#FAFAFA] block truncate">{host.id}</span>
                      <span className="text-xs text-[#A1A1AA] tabular-nums block truncate">{host.ip}</span>
                      <span className="text-xs text-[#D4D4D8] block truncate mt-0.5">{host.role}</span>
                    </div>
                    <div className="mt-2 pt-1 border-t border-[#27272A] w-full">
                      <span className="text-xs font-bold uppercase">{host.status}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SIEM Incident Alert & Evidence Feed (Strictly Read-Only — Zero One-Click Execute Buttons) */}
          <div className="flex-1 flex flex-col overflow-hidden min-h-0">
            <div className="px-3 py-2 bg-[#121215] border-b border-[#27272A] flex items-center justify-between shrink-0">
              <span className="text-xs font-bold text-[#D4D4D8] tracking-wider uppercase flex items-center gap-1.5">
                <ShieldAlert size={13} className="text-[#F43F5E]" />
                SIEM ALERT & EVIDENCE FEED
              </span>
              <span className="text-xs text-[#A1A1AA] tabular-nums">
                {unresolvedCount} Active Threat Vector{unresolvedCount === 1 ? '' : 's'}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {activeScenario.incidents.map((incident) => (
                <div
                  key={incident.id}
                  className={`p-3 rounded-sm border transition-colors ${
                    incident.resolved
                      ? 'bg-[#121215] border-[#10B981]/40 opacity-75'
                      : 'bg-[#121215] border-[#F43F5E]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      {incident.resolved ? (
                        <CheckCircle2 size={15} className="text-[#10B981] shrink-0" />
                      ) : (
                        <AlertTriangle size={15} className="text-[#F43F5E] shrink-0" />
                      )}
                      <span
                        className={`text-xs font-bold break-words ${
                          incident.resolved ? 'text-[#10B981] line-through' : 'text-[#FAFAFA]'
                        }`}
                      >
                        [{incident.id}] {incident.technique}
                      </span>
                    </div>
                    <div className="shrink-0">{getSeverityBadge(incident.severity)}</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#A1A1AA] mb-1.5">
                    <span className="tabular-nums">TIME: <strong className="text-[#D4D4D8]">{incident.timestamp}</strong></span>
                    <span>HOST: <strong className="text-[#38BDF8]">{incident.targetHost}</strong></span>
                  </div>

                  <p className="text-xs text-[#D4D4D8] leading-relaxed mb-2">
                    {incident.description}
                  </p>

                  {incident.rawLog && (
                    <div className="bg-[#09090B] border border-[#27272A] rounded-sm p-2 text-xs text-[#A1A1AA] font-mono mb-2 break-words">
                      <span className="text-[#38BDF8] font-bold">RAW LOG: </span>
                      {incident.rawLog}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-[#27272A] text-xs gap-2">
                    <span className="text-[#A1A1AA] flex items-center gap-1.5 min-w-0">
                      <FileText size={12} className="text-[#38BDF8] shrink-0" />
                      <span className="truncate">
                        {incident.investigationHint ||
                          `Investigate: logs ${incident.targetHost} | ps ${incident.targetHost} | inspect ${incident.id}`}
                      </span>
                    </span>
                    {incident.resolved ? (
                      <span className="text-[#10B981] font-bold uppercase shrink-0">CONTAINED</span>
                    ) : (
                      <span className="text-[#F59E0B] font-semibold uppercase shrink-0">INVESTIGATE VIA CLI</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Pane: Investigation & Defense CLI */}
        <div
          className="w-full lg:w-1/2 flex flex-col bg-[#09090B] overflow-hidden min-h-0"
          onClick={() => inputRef.current?.focus()}
        >
          <div className="px-3 py-2 bg-[#121215] border-b border-[#27272A] flex items-center justify-between text-xs shrink-0">
            <span className="font-bold text-[#38BDF8] uppercase tracking-wider flex items-center gap-1.5">
              <TerminalIcon size={13} />
              INCIDENT RESPONSE SHELL (CLI)
            </span>
            <span className="text-[#A1A1AA]">
              logs · ps · inspect · block · isolate · patch · revoke · kill
            </span>
          </div>

          {/* Terminal Output Stream */}
          <div className="flex-1 p-3 overflow-y-auto space-y-1.5 text-xs font-mono select-text">
            {terminalHistory.map((line, idx) => (
              <div
                key={idx}
                className={`whitespace-pre-wrap leading-relaxed break-words ${
                  line.type === 'cmd'
                    ? 'text-[#FAFAFA] font-bold'
                    : line.type === 'success'
                    ? 'text-[#10B981]'
                    : line.type === 'bluehat'
                    ? 'text-[#38BDF8] bg-[#121215] border-l-2 border-[#38BDF8] p-2 rounded-sm'
                    : line.type === 'error'
                    ? 'text-[#F43F5E]'
                    : 'text-[#D4D4D8]'
                }`}
              >
                {line.text}
              </div>
            ))}
            <div ref={terminalEndRef} />
          </div>

          {/* Terminal Input Form */}
          <form
            onSubmit={handleCommandSubmit}
            className="h-11 border-t border-[#27272A] bg-[#121215] px-3 flex items-center gap-2 shrink-0"
          >
            <span className="text-[#38BDF8] font-bold text-xs flex items-center gap-1 shrink-0">
              <TerminalIcon size={13} />
              def&gt;
            </span>
            <input
              ref={inputRef}
              type="text"
              value={terminalInput}
              onChange={(e) => setTerminalInput(e.target.value)}
              placeholder="Type command (e.g. logs gateway, ps vault_db, inspect inc_01, block <ip>)..."
              className="flex-1 bg-transparent text-[#FAFAFA] text-xs focus:outline-none placeholder-[#A1A1AA] font-mono min-w-0"
              autoFocus
            />
            <Button type="submit" variant="blue" size="sm">
              RUN
            </Button>
          </form>
        </div>
      </div>

      {/* Footer Action Bar */}
      <footer className="h-11 bg-[#121215] border-t border-[#27272A] px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<HelpCircle size={13} />}
            onClick={() => setShowWalkthrough(true)}
            className="bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/50 hover:bg-[#F59E0B]/25 hover:border-[#F59E0B]"
          >
            Give Up & Learn
          </Button>
          <span className="text-xs text-[#A1A1AA] hidden md:inline">
            Stuck? Open the guided walkthrough to inspect expected reasoning and step-by-step containment.
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<RotateCcw size={13} />}
            onClick={() => handleResetScenario(activeScenario.id)}
          >
            RESET
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleAbandon}
          >
            RETURN TO MISSIONS
          </Button>
        </div>
      </footer>

      {/* Shared Give Up & Learn Modal (Blue Mode) */}
      <GiveUpWalkthroughModal
        isOpen={showWalkthrough}
        mode="blue"
        onClose={() => setShowWalkthrough(false)}
        onExecuteStep={executeDefenseCommand}
      />

      {/* Victory Modal */}
      {activeScenario.status === 'victory' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/90 backdrop-blur-sm font-mono">
          <div className="max-w-lg w-full bg-[#121215] border border-[#10B981] rounded-md p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-sm bg-[#10B981]/15 border border-[#10B981] text-[#10B981] flex items-center justify-center mx-auto">
              <ShieldCheck size={28} />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-center gap-2">
                <Badge variant={activeScenario.walkthroughAssisted ? 'amber' : 'green'} size="sm">
                  {activeScenario.walkthroughAssisted
                    ? 'WALKTHROUGH-ASSISTED (GIVE UP & LEARN)'
                    : 'INDEPENDENT COMPLETION'}
                </Badge>
              </div>
              <h2 className="text-lg font-bold text-[#FAFAFA] tracking-wider uppercase pt-1">
                NETWORK PERIMETER CONTAINED
              </h2>
            </div>
            <p className="text-xs text-[#D4D4D8] leading-relaxed">
              All active threat vectors have been neutralized and adversary exfiltration was halted.
            </p>
            <div className="p-3 bg-[#18181B] rounded-sm border border-[#27272A] flex justify-around text-xs">
              <div>
                <span className="text-[#A1A1AA] block text-xs">MITIGATION SCORE</span>
                <strong className="text-[#10B981] text-sm tabular-nums">{activeScenario.mitigationScore}</strong>
              </div>
              <div>
                <span className="text-[#A1A1AA] block text-xs">BOUNTY EARNED</span>
                <strong className="text-[#F59E0B] text-sm tabular-nums">¤1,200 CR</strong>
              </div>
              <div>
                <span className="text-[#A1A1AA] block text-xs">REP REWARD</span>
                <strong className="text-[#38BDF8] text-sm tabular-nums">+35 REP</strong>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button
                variant="blue"
                className="w-full flex-1"
                disabled={isClaiming}
                icon={<BookOpen size={14} />}
                onClick={() => handleVictoryConclude('debrief')}
              >
                VIEW DEBRIEF
              </Button>
              <Button
                variant="primary"
                className="w-full flex-1"
                disabled={isClaiming}
                icon={<ArrowRight size={14} />}
                onClick={() => handleVictoryConclude('hub')}
              >
                RETURN TO MISSIONS
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Defeat Modal */}
      {activeScenario.status === 'failed' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/90 backdrop-blur-sm font-mono">
          <div className="max-w-md w-full bg-[#121215] border border-[#F43F5E] rounded-md p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-sm bg-[#F43F5E]/15 border border-[#F43F5E] text-[#F43F5E] flex items-center justify-center mx-auto">
              <XCircle size={28} />
            </div>
            <h2 className="text-lg font-bold text-[#FAFAFA] tracking-wider uppercase">
              NETWORK COMPROMISED // EXFILTRATION COMPLETE
            </h2>
            <p className="text-xs text-[#D4D4D8] leading-relaxed">
              Adversary achieved 100% data exfiltration before containment countermeasures were completed.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button
                variant="red"
                className="w-full flex-1"
                onClick={() => handleResetScenario(activeScenario.id)}
              >
                RETRY SCENARIO
              </Button>
              <Button
                variant="secondary"
                className="w-full flex-1"
                onClick={handleAbandon}
              >
                RETURN TO MISSIONS
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
