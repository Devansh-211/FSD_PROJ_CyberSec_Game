// src/components/network/ImpactMeter.tsx
// Live Community Impact Meter HUD for operations

import React, { useState } from 'react';
import { Users, Clock, ShieldAlert, HeartHandshake, Info } from 'lucide-react';
import { CommunityImpactMetrics } from '../../engine/resilience/types';

interface ImpactMeterProps {
  metrics: CommunityImpactMetrics;
  compact?: boolean;
}

export const ImpactMeter: React.FC<ImpactMeterProps> = ({ metrics, compact = false }) => {
  const [showExplanation, setShowExplanation] = useState(false);

  const peopleColor = metrics.peopleAffected === 0
    ? 'text-[#10B981]'
    : metrics.peopleAffected > 100000
    ? 'text-[#F43F5E]'
    : 'text-[#F59E0B]';

  const equityColor = metrics.equityScore >= 80
    ? 'text-[#10B981] border-[#10B981]/40 bg-[#10B981]/10'
    : metrics.equityScore >= 50
    ? 'text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/10'
    : 'text-[#F43F5E] border-[#F43F5E]/40 bg-[#F43F5E]/10';

  if (compact) {
    return (
      <div className="flex items-center gap-3 px-2.5 py-1 bg-[#121215] border border-[#27272A] rounded font-mono text-xs select-none">
        <div className="flex items-center gap-1.5" title="People Affected by Outage">
          <Users size={12} className={peopleColor} />
          <span className={`font-bold ${peopleColor}`}>
            {metrics.peopleAffected === 0 ? '0' : (metrics.peopleAffected / 1000).toFixed(0) + 'k'}
          </span>
          <span className="text-[#A1A1AA]">affected</span>
        </div>

        <div className="flex items-center gap-1.5" title="Cumulative Service Downtime">
          <Clock size={12} className="text-[#38BDF8]" />
          <span className="text-[#FAFAFA] font-bold">{metrics.serviceDowntimeMinutes}m</span>
        </div>

        <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-xs font-bold ${equityColor}`}>
          <HeartHandshake size={12} />
          <span>{metrics.equityScore}% Equity</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex items-center gap-4 px-3 py-1.5 bg-[#121215] border border-[#27272A] rounded-md font-mono text-xs select-none">
      {/* People Affected */}
      <div className="flex items-center gap-2">
        <div className="p-1.5 rounded bg-[#18181B] border border-[#27272A]">
          <Users size={13} className={peopleColor} />
        </div>
        <div>
          <div className="text-xs uppercase text-[#A1A1AA] font-semibold tracking-wider">Citizens Impacted</div>
          <div className={`text-sm font-bold tracking-tight ${peopleColor}`}>
            {metrics.peopleAffected.toLocaleString()}
          </div>
        </div>
      </div>

      <div className="h-6 w-[1px] bg-[#27272A]" />

      {/* Cumulative Downtime */}
      <div className="flex items-center gap-2">
        <div className="p-1.5 rounded bg-[#18181B] border border-[#27272A]">
          <Clock size={13} className="text-[#38BDF8]" />
        </div>
        <div>
          <div className="text-xs uppercase text-[#A1A1AA] font-semibold tracking-wider">Outage Downtime</div>
          <div className="text-sm font-bold text-[#FAFAFA] tracking-tight">
            {metrics.serviceDowntimeMinutes} min
          </div>
        </div>
      </div>

      <div className="h-6 w-[1px] bg-[#27272A]" />

      {/* Critical Services Count */}
      <div className="flex items-center gap-2">
        <div className="p-1.5 rounded bg-[#18181B] border border-[#27272A]">
          <ShieldAlert size={13} className={metrics.criticalServicesImpacted > 0 ? 'text-[#F43F5E]' : 'text-[#A1A1AA]'} />
        </div>
        <div>
          <div className="text-xs uppercase text-[#A1A1AA] font-semibold tracking-wider">Critical Svcs</div>
          <div className="text-sm font-bold text-[#FAFAFA] tracking-tight">
            {metrics.criticalServicesImpacted}
          </div>
        </div>
      </div>

      <div className="h-6 w-[1px] bg-[#27272A]" />

      {/* Equity Weighted Score */}
      <div className="flex items-center gap-2">
        <div className={`flex items-center gap-1.5 px-2 py-1 rounded border ${equityColor}`}>
          <HeartHandshake size={13} />
          <div>
            <div className="text-xs uppercase tracking-wider font-bold">Equity Protection</div>
            <div className="text-sm font-bold">{metrics.equityScore}%</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowExplanation(prev => !prev)}
          className="text-[#A1A1AA] hover:text-[#38BDF8] transition-colors p-1"
          title="What is Equity Protection?"
          aria-label="What is Equity Protection?"
        >
          <Info size={13} />
        </button>
      </div>

      {/* Explanation Popover */}
      {showExplanation && (
        <div className="absolute top-full mt-2 right-0 w-80 bg-[#121215] border border-[#38BDF8]/50 rounded-md p-3 text-xs text-[#D4D4D8] z-50">
          <div className="font-bold text-[#38BDF8] mb-1 flex items-center gap-1">
            <HeartHandshake size={12} />
            <span>COMMUNITY EQUITY WEIGHTING</span>
          </div>
          <p className="leading-relaxed text-[#D4D4D8]">
            Scoring prioritizes lifeline services with high vulnerable indices (trauma hospitals, emergency dispatch, shelters) over administrative portals. Preventing outages in critical facilities preserves community equity score.
          </p>
        </div>
      )}
    </div>
  );
};
