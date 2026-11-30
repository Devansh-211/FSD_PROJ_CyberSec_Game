// src/components/screens/CommunityImpactCard.tsx
// Debrief card for Community & Potential Adversary Impact (D2)

import React, { useState } from 'react';
import {
  Users,
  ShieldCheck,
  AlertTriangle,
  Clock,
  HeartHandshake,
  ArrowRight,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { CommunityImpactMetrics } from '../../engine/resilience/types';
import { NistResilienceReport } from '../../engine/resilience/resilienceScore';

interface CommunityImpactCardProps {
  metrics: CommunityImpactMetrics;
  isRedTeam?: boolean;
  nistReport?: NistResilienceReport | null;
}

export const CommunityImpactCard: React.FC<CommunityImpactCardProps> = ({
  metrics,
  isRedTeam = false,
  nistReport,
}) => {
  const [showRemediations, setShowRemediations] = useState(false);

  const peopleCount = metrics.peopleAffected.toLocaleString();
  const equityPct = `${metrics.equityScore}%`;

  return (
    <div className="bg-[#121215] border border-[#27272A] rounded-md p-5 font-mono text-xs select-none">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#27272A]">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-sm bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/40">
            <HeartHandshake size={16} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#FAFAFA] uppercase tracking-wider">
              {isRedTeam ? 'COMMUNITY POTENTIAL IMPACT' : 'COMMUNITY RESILIENCE OUTCOME'}
            </h3>
            <p className="text-xs text-[#A1A1AA]">
              {isRedTeam
                ? 'Non-disruptive simulated assessment of blast radius & community risk'
                : 'Defensive protection metrics across Harborview municipal lifelines'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[#D4D4D8]">Equity Shield:</span>
          <span
            className={`px-2 py-0.5 rounded-sm text-xs font-bold border ${
              metrics.equityScore >= 80
                ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40'
                : 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40'
            }`}
          >
            {equityPct}
          </span>
        </div>
      </div>

      {/* Narrative Banner */}
      <div className="p-3 mb-4 rounded-sm bg-[#18181B] border border-[#27272A] text-xs leading-relaxed text-[#D4D4D8]">
        <div className="font-bold text-[#38BDF8] mb-1 flex items-center gap-1.5">
          <AlertTriangle size={13} className="text-[#38BDF8]" />
          <span>{isRedTeam ? 'ADVERSARY ACCESS ASSESSMENT' : 'INCIDENT SUMMARY'}</span>
        </div>
        {metrics.potentialImpactNarrative}
      </div>

      {/* Key Metric Gauges */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <div className="p-3 bg-[#18181B] border border-[#27272A] rounded-sm">
          <div className="flex items-center gap-1.5 text-xs text-[#A1A1AA] uppercase mb-1">
            <Users size={12} className="text-[#38BDF8]" />
            <span>{isRedTeam ? 'Citizens At Risk' : 'Citizens Impacted'}</span>
          </div>
          <div className="text-lg font-bold text-[#FAFAFA] tracking-tight tabular-nums">{peopleCount}</div>
        </div>

        <div className="p-3 bg-[#18181B] border border-[#27272A] rounded-sm">
          <div className="flex items-center gap-1.5 text-xs text-[#A1A1AA] uppercase mb-1">
            <Clock size={12} className="text-[#F59E0B]" />
            <span>Downtime Duration</span>
          </div>
          <div className="text-lg font-bold text-[#FAFAFA] tracking-tight tabular-nums">{metrics.serviceDowntimeMinutes}m</div>
        </div>

        <div className="p-3 bg-[#18181B] border border-[#27272A] rounded-sm">
          <div className="flex items-center gap-1.5 text-xs text-[#A1A1AA] uppercase mb-1">
            <ShieldAlert size={12} className="text-[#F43F5E]" />
            <span>Critical Svcs Impacted</span>
          </div>
          <div className="text-lg font-bold text-[#FAFAFA] tracking-tight tabular-nums">{metrics.criticalServicesImpacted}</div>
        </div>

        <div className="p-3 bg-[#18181B] border border-[#27272A] rounded-sm">
          <div className="flex items-center gap-1.5 text-xs text-[#A1A1AA] uppercase mb-1">
            <ShieldCheck size={12} className={metrics.rtoBreaches.length === 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'} />
            <span>RTO Breaches</span>
          </div>
          <div
            className={`text-lg font-bold tracking-tight ${
              metrics.rtoBreaches.length === 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
            }`}
          >
            {metrics.rtoBreaches.length === 0 ? '0 (Passed)' : `${metrics.rtoBreaches.length} Breached`}
          </div>
        </div>
      </div>

      {/* NIST CSF 2.0 5-Pillar Scorecard */}
      {nistReport && (
        <div className="p-4 mb-4 rounded-sm bg-[#18181B] border border-[#27272A] space-y-3">
          <div className="flex items-center justify-between border-b border-[#27272A] pb-2">
            <div>
              <span className="text-xs font-bold text-[#FAFAFA] uppercase tracking-wider block">
                NIST CSF 2.0 MUNICIPAL RESILIENCE SCORECARD
              </span>
              <span className="text-xs text-[#A1A1AA]">{nistReport.tierLevel}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#A1A1AA]">Grade:</span>
              <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/40">
                GRADE {nistReport.letterGrade} ({nistReport.overallScore}/100)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {Object.values(nistReport.pillars).map((pillar) => (
              <div key={pillar.code} className="bg-[#121215] p-2.5 rounded border border-[#27272A] text-center">
                <span className="text-xs text-[#A1A1AA] uppercase block font-semibold">{pillar.name}</span>
                <span className="text-sm font-bold text-[#38BDF8] tabular-nums">{pillar.score}%</span>
              </div>
            ))}
          </div>

          <p className="text-xs text-[#D4D4D8] leading-relaxed italic bg-[#09090B] p-2.5 rounded border border-[#27272A]">
            "{nistReport.executiveSummary}"
          </p>
        </div>
      )}

      {/* Remediation Priorities Accordion */}
      {metrics.remediationPriorities.length > 0 && (
        <div className="border border-[#27272A] rounded-sm overflow-hidden">
          <button
            onClick={() => setShowRemediations(prev => !prev)}
            className="w-full flex items-center justify-between px-3 py-2 bg-[#18181B] hover:bg-[#27272A] transition-colors text-left text-xs font-bold text-[#D4D4D8]"
          >
            <div className="flex items-center gap-1.5">
              <span className="text-[#38BDF8]">REMEDIATION PRIORITIES</span>
              <span className="text-[#A1A1AA]">(Ordered by Community Risk)</span>
            </div>
            {showRemediations ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {showRemediations && (
            <div className="p-3 bg-[#09090B] space-y-2">
              {metrics.remediationPriorities.map((item, idx) => {
                const badgeColor = {
                  critical: 'bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/40',
                  high: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
                  medium: 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/40',
                  low: 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40',
                }[item.communityRisk];

                return (
                  <div key={idx} className="p-2.5 rounded-sm bg-[#121215] border border-[#27272A] flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="font-bold text-[#FAFAFA] text-xs">{item.serviceName}</div>
                      <div className="text-xs text-[#D4D4D8]">{item.recommendation}</div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-sm text-xs font-bold uppercase border shrink-0 ${badgeColor}`}>
                      {item.communityRisk}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
