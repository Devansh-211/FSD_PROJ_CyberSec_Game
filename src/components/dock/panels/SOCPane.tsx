// src/components/dock/panels/SOCPane.tsx
// Dual-Hat Defender Telemetry Monitor: Live SIEM heat meters, triggered rules, & CLI evasion guidance (Zero R1 click-to-run buttons)

import React from 'react';
import { ShieldAlert, Terminal, BookOpen } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { useGameStore } from '../../../store/gameStore';

const DUAL_HAT_CHANNELS = [
  {
    key: 'network' as const,
    label: 'Network Perimeter',
    siemRule: 'IDS SYN Scan / Port Sweep Detection',
    triggerNote: 'Spikes on aggressive nmap sweeps or repeated probe bursts.',
    cliEvasion: 'Use scoped scans (nmap <ip>) or slower timing (nmap -T2) and pivot via chisel.',
  },
  {
    key: 'host' as const,
    label: 'Host & Endpoint EDR',
    siemRule: 'auditd / Process Execution Telemetry',
    triggerNote: 'Spikes on sudo enumeration, privileged file reads, or log tampering.',
    cliEvasion: 'Enumerate passively first (whoami, id, ls -la) before running privileged actions.',
  },
  {
    key: 'identity' as const,
    label: 'Identity & Kerberos',
    siemRule: 'Auth / Windows Event ID 4769 (TGS)',
    triggerNote: 'Spikes on failed SSH logins, Kerberoasting (GetUserSPNs.py), or DCSync.',
    cliEvasion: 'Verify discovered credentials before ssh; crack harvested hashes offline with hashcat.',
  },
  {
    key: 'web' as const,
    label: 'Web Application Gateway',
    siemRule: 'WAF / HTTP Access Anomaly Rules',
    triggerNote: 'Spikes on noisy HTTP directory fuzzing or SQLi/payload probing.',
    cliEvasion: 'Inspect targeted endpoints deliberately with curl instead of blind brute forcing.',
  },
  {
    key: 'email' as const,
    label: 'Email & Spearphishing',
    siemRule: 'DMARC / Phishing Gateway Scoring',
    triggerNote: 'Spikes on suspicious pretext messages sent to high-literacy staff.',
    cliEvasion: 'Tailor pretexts to verified employee stressors from OSINT.',
  },
];

export const SOCPane: React.FC = () => {
  const { activeOperation } = useGameStore();

  if (!activeOperation) return null;

  return (
    <div className="w-full h-full p-4 space-y-4 overflow-y-auto font-mono text-xs select-none bg-[#09090B] pb-16">
      {/* SIEM Heat Meters Card */}
      <div className="bg-[#121215] border border-[#27272A] rounded-md p-3.5 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[#27272A]">
          <div className="flex items-center gap-2">
            <ShieldAlert size={15} className="text-[#38BDF8]" />
            <span className="text-[#38BDF8] font-bold text-xs tracking-wider uppercase">
              DUAL-HAT DEFENDER SIEM TELEMETRY
            </span>
          </div>
          <Badge
            variant={
              activeOperation.detection.tier === 'burn' || activeOperation.detection.tier === 'red'
                ? 'crimson'
                : activeOperation.detection.tier === 'amber'
                ? 'amber'
                : 'green'
            }
          >
            {activeOperation.detection.tier === 'burn'
              ? 'BURN TIER'
              : activeOperation.detection.tier === 'red'
              ? 'ACTIVE RESPONSE'
              : activeOperation.detection.tier === 'amber'
              ? 'INVESTIGATING'
              : 'PASSIVE LOGGING'}
          </Badge>
        </div>

        {/* 5-Channel Visual Heat Bars */}
        <div className="space-y-2.5">
          {DUAL_HAT_CHANNELS.map(ch => {
            const val = activeOperation.detection[ch.key];
            return (
              <div key={ch.key} className="space-y-1">
                <div className="flex justify-between text-xs text-[#D4D4D8]">
                  <span>{ch.label}</span>
                  <span
                    className={
                      val >= 70
                        ? 'text-[#F43F5E] font-bold tabular-nums'
                        : val >= 40
                        ? 'text-[#F59E0B] font-bold tabular-nums'
                        : 'text-[#10B981] font-bold tabular-nums'
                    }
                  >
                    {val}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#09090B] rounded-full overflow-hidden border border-[#27272A]">
                  <div
                    className={`h-full transition-all duration-300 ${
                      val >= 70
                        ? 'bg-[#F43F5E]'
                        : val >= 40
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#10B981]'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, val))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-2 border-t border-[#27272A] flex items-center justify-between text-xs">
          <span className="text-[#A1A1AA]">Blended OpSec Risk Score:</span>
          <span className="font-bold text-sm text-[#38BDF8] tabular-nums">
            {activeOperation.detection.overall}%
          </span>
        </div>
      </div>

      {/* Live SOC Alert Feed */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#D4D4D8] uppercase tracking-wider">
            LIVE SIEM ALERTS ({activeOperation.detection.socFeed.length})
          </span>
          <span className="text-xs text-[#A1A1AA]">Blue Team view of your CLI commands</span>
        </div>

        {activeOperation.detection.socFeed.length === 0 ? (
          <div className="p-3 bg-[#121215] border border-[#27272A] rounded text-center text-[#A1A1AA] text-xs">
            No security telemetry events logged yet. Commands you run appear here as Blue Team SIEM detections.
          </div>
        ) : (
          activeOperation.detection.socFeed.map(alert => (
              <div
                key={alert.id}
                className="bg-[#121215] border border-[#27272A] rounded-md p-3 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[#A1A1AA]">
                  <span className="font-semibold text-[#FAFAFA] truncate">{alert.source}</span>
                  <span className="text-xs tabular-nums shrink-0">{alert.timestamp}</span>
                </div>

                <div className="flex items-start gap-2">
                  <Badge
                    variant={
                      alert.severity === 'critical'
                        ? 'crimson'
                        : alert.severity === 'high'
                        ? 'amber'
                        : alert.severity === 'medium'
                        ? 'cyan'
                        : 'gray'
                    }
                    size="sm"
                  >
                    {alert.severity.toUpperCase()}
                  </Badge>
                  <span className="text-[#D4D4D8] flex-1 break-words leading-relaxed">
                    {alert.message}
                  </span>
                </div>

                {(alert.ruleName || alert.mitreTechnique || alert.targetHost || alert.sourceIp) && (
                  <div className="pt-1.5 border-t border-[#27272A] flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
                    {alert.ruleName && (
                      <span className="bg-[#18181B] border border-[#27272A] px-2 py-0.5 rounded text-[#38BDF8]">
                        Rule: {alert.ruleName}
                      </span>
                    )}
                    {alert.mitreTechnique && (
                      <span className="bg-[#18181B] border border-[#27272A] px-2 py-0.5 rounded text-[#F43F5E]">
                        MITRE: {alert.mitreTechnique}
                      </span>
                    )}
                    {alert.targetHost && (
                      <span className="bg-[#18181B] border border-[#27272A] px-2 py-0.5 rounded text-[#D4D4D8]">
                        Host: {alert.targetHost}
                      </span>
                    )}
                    {alert.sourceIp && (
                      <span className="bg-[#18181B] border border-[#27272A] px-2 py-0.5 rounded text-[#A1A1AA]">
                        Src: {alert.sourceIp}
                      </span>
                    )}
                  </div>
                )}
              </div>
          ))
        )}
      </div>

      {/* Dual-Hat Educational Reference: Telemetry Rules & CLI Evasion (Read-Only) */}
      <div className="bg-[#121215] border border-[#27272A] rounded-md p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 pb-1.5 border-b border-[#27272A]">
          <BookOpen size={14} className="text-[#10B981]" />
          <span className="text-xs text-[#10B981] font-bold uppercase tracking-wider">
            HOW SIEM RULES TRIGGER &amp; CLI EVASION CONCEPTS
          </span>
        </div>
        <div className="space-y-2">
          {DUAL_HAT_CHANNELS.slice(0, 4).map(ch => (
            <div key={ch.key} className="bg-[#18181B] border border-[#27272A] rounded p-2.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#FAFAFA] text-xs">{ch.label}</span>
                <span className="text-xs text-[#38BDF8]">{ch.siemRule}</span>
              </div>
              <p className="text-xs text-[#D4D4D8] leading-relaxed">{ch.triggerNote}</p>
              <div className="flex items-start gap-1.5 text-xs text-[#A1A1AA] pt-0.5">
                <Terminal size={12} className="text-[#10B981] shrink-0 mt-0.5" />
                <span>CLI OpSec: {ch.cliEvasion}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
