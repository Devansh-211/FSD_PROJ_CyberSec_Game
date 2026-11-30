// src/components/modals/DevDiagnosticsModal.tsx
// Developer Diagnostics & Onboarding Analytics Panel (B16, C4)

import React, { useState, useEffect } from 'react';
import {
  Wrench,
  X,
  Database,
  Play,
  RotateCcw,
  ShieldAlert,
  Download,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Activity
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useUIStore } from '../../store/uiStore';
import { useGameStore } from '../../store/gameStore';
import { TutorialEngine } from '../../engine/tutorial/tutorialEngine';
import { OnboardingAnalytics } from '../../engine/tutorial/analytics';
import type { OnboardingMetricRecord } from '../../db/database';
import { audioSynth } from '../../engine/audio';

export const DevDiagnosticsModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose
}) => {
  const { setScreen } = useUIStore();
  const { activeOperation, updateDetection } = useGameStore();

  const [metrics, setMetrics] = useState<OnboardingMetricRecord[]>([]);
  const [summary, setSummary] = useState({ totalRecorded: 0, avgTimeSeconds: 0, clearRatingPercentage: 100 });
  const [overflowCount, setOverflowCount] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen]);

  const loadData = async () => {
    const data = await OnboardingAnalytics.getAllMetrics();
    const sum = await OnboardingAnalytics.getSummary();
    setMetrics(data);
    setSummary(sum);
  };

  const handleRunOverflowDetector = () => {
    audioSynth.playKeystroke();
    let count = 0;
    if (typeof document !== 'undefined') {
      document.querySelectorAll('body *').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.right > window.innerWidth + 1) {
          console.warn('DOM Overflow detected:', el, Math.round(r.right), 'window:', window.innerWidth);
          count++;
        }
      });
    }
    setOverflowCount(count);
  };

  const handleExportJSON = () => {
    audioSynth.playCommandSubmit();
    const report = {
      exportedAt: new Date().toISOString(),
      summary,
      metrics,
      activeOperationId: activeOperation?.id,
      currentLessonIndex: TutorialEngine.getLessonIndex(),
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `phantom_onboarding_diagnostics_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  const allLessons = TutorialEngine.getAllLessons();
  const currentIdx = TutorialEngine.getLessonIndex();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B]/85 backdrop-blur-sm font-mono select-none">
      <div className="w-full max-w-3xl bg-[#121215] border border-[#10B981]/50 rounded-md p-4 max-h-[85vh] flex flex-col overflow-hidden text-xs">
        {/* Header */}
        <div className="flex items-center justify-between pb-2.5 border-b border-[#27272A] mb-3 shrink-0">
          <div className="flex items-center gap-2 text-[#FAFAFA]">
            <Wrench size={16} className="text-[#10B981]" />
            <h3 className="font-bold text-sm uppercase tracking-wider">
              DEVELOPER DIAGNOSTICS &amp; ANALYTICS
            </h3>
          </div>
          <button onClick={onClose} className="text-[#A1A1AA] hover:text-[#FAFAFA] p-1">
            <X size={16} />
          </button>
        </div>

        {/* Content Scrollable Body */}
        <div className="flex-1 overflow-y-auto space-y-5 pr-1">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-[#18181B] border border-[#27272A] rounded-md p-3">
              <span className="text-xs text-[#A1A1AA] uppercase block">Recorded Lessons</span>
              <span className="text-xl font-bold text-[#38BDF8]">{summary.totalRecorded}</span>
            </div>
            <div className="bg-[#18181B] border border-[#27272A] rounded-md p-3">
              <span className="text-xs text-[#A1A1AA] uppercase block">Average Time Per Lesson</span>
              <span className="text-xl font-bold text-[#F59E0B]">{summary.avgTimeSeconds}s</span>
            </div>
            <div className="bg-[#18181B] border border-[#27272A] rounded-md p-3">
              <span className="text-xs text-[#A1A1AA] uppercase block">Clarity Rating (Thumbs Up)</span>
              <span className="text-xl font-bold text-[#10B981]">{summary.clearRatingPercentage}%</span>
            </div>
          </div>

          {/* Tutorial Lesson Jumper */}
          <div className="bg-[#18181B] border border-[#27272A] rounded-md p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#FAFAFA] text-xs uppercase flex items-center gap-2">
                <Play size={13} className="text-[#10B981]" />
                OPERATION 0 LESSON JUMPER (CURRENT: #{currentIdx + 1})
              </span>
              <button
                onClick={() => {
                  TutorialEngine.setLessonIndex(0);
                  loadData();
                }}
                className="text-xs text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1"
              >
                <RotateCcw size={12} /> Reset to Lesson 1
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {allLessons.map((l, i) => (
                <button
                  key={l.id}
                  onClick={() => {
                    audioSynth.playKeystroke();
                    TutorialEngine.setLessonIndex(i);
                    loadData();
                  }}
                  className={`p-2 rounded-sm text-left border transition-colors ${
                    i === currentIdx
                      ? 'bg-[#09090B] border-[#10B981] text-[#10B981] font-bold'
                      : 'bg-[#09090B] border-[#27272A] text-[#D4D4D8] hover:text-[#FAFAFA]'
                  }`}
                >
                  <div className="text-xs truncate">#{i + 1} {l.title}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Screen Switcher */}
          <div className="bg-[#18181B] border border-[#27272A] rounded-md p-4 space-y-2">
            <span className="font-bold text-[#FAFAFA] text-xs uppercase block">
              SCREEN &amp; ROUTE JUMPER
            </span>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Landing (/landing)', screen: 'landing' },
                { label: 'Profiles (/profiles)', screen: 'profile_select' },
                { label: 'Missions (/hub)', screen: 'hub' },
                { label: 'Red Lab (/workspace)', screen: 'workspace' },
                { label: 'Blue Lab (/defense)', screen: 'defense' },
                { label: 'Rig & Skills (/hub/bazaar)', screen: 'bazaar' },
                { label: 'Dojo (/hub/dojo)', screen: 'dojo' },
                { label: 'Debrief (/debrief)', screen: 'debrief' },
              ].map(item => (
                <button
                  key={item.screen}
                  onClick={() => {
                    audioSynth.playCommandSubmit();
                    setScreen(item.screen as any);
                    onClose();
                  }}
                  className="px-2.5 py-1 bg-[#09090B] hover:bg-[#27272A] border border-[#27272A] rounded-sm text-xs text-[#38BDF8] transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* SOC Heat Override */}
          {activeOperation && (
            <div className="bg-[#18181B] border border-[#27272A] rounded-md p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#FAFAFA] text-xs uppercase flex items-center gap-2">
                  <ShieldAlert size={14} className="text-[#F43F5E]" />
                  SIMULATE SOC HEAT SPIKE (CURRENT: {activeOperation.detection.overall}%)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => updateDetection(-30, 'network', 'Dev heat reset')}
                >
                  -30% HEAT
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => updateDetection(25, 'network', 'Dev simulated probe')}
                  className="text-[#F59E0B] border-[#F59E0B]/40 hover:bg-[#F59E0B]/10"
                >
                  +25% NOISE SPIKE
                </Button>
                <Button
                  variant="red"
                  size="sm"
                  onClick={() => updateDetection(50, 'host', 'Dev critical detection')}
                >
                  +50% CRITICAL ALARM
                </Button>
              </div>
            </div>
          )}

          {/* Dev Overflow Detector */}
          <div className="bg-[#18181B] border border-[#27272A] rounded-md p-4 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-bold text-[#FAFAFA] text-xs uppercase block">
                  DOM OVERFLOW DETECTOR
                </span>
                <p className="text-xs text-[#A1A1AA]">
                  Scans all DOM elements to assert zero horizontal layout overflow.
                </p>
              </div>

              <Button
                variant="blue"
                size="sm"
                onClick={handleRunOverflowDetector}
              >
                RUN DETECTOR
              </Button>
            </div>

            {overflowCount !== null && (
              <div className={`p-2.5 rounded-sm border text-xs ${
                overflowCount === 0
                  ? 'bg-[#10B981]/10 border-[#10B981] text-[#10B981]'
                  : 'bg-[#F43F5E]/10 border-[#F43F5E] text-[#F43F5E]'
              }`}>
                {overflowCount === 0
                  ? 'PASS: 0 DOM overflows found. Bounding rectangles contained inside viewport.'
                  : `WARNING: ${overflowCount} elements exceed viewport width. Check console for element tags.`}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-[#27272A] flex items-center justify-between shrink-0">
          <Button
            variant="secondary"
            size="sm"
            icon={<Download size={13} />}
            onClick={handleExportJSON}
          >
            EXPORT METRICS JSON
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={onClose}
          >
            CLOSE DIAGNOSTICS
          </Button>
        </div>
      </div>
    </div>
  );
};
