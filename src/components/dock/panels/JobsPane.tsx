// src/components/dock/panels/JobsPane.tsx
// Dockable compute background jobs queue and sim-clock panel

import React, { useState, useEffect } from 'react';
import { Cpu, Play, Pause, CheckCircle2, Clock, FastForward, XCircle, Zap } from 'lucide-react';
import { JobsQueue, ComputeJob } from '../../../engine/rig/jobsQueue';
import { SimClock } from '../../../data/timing';
import { getActiveCapabilities } from '../../../engine/modifiers/capabilities';
import { useRigStore } from '../../../store/rigStore';
import { useGameStore } from '../../../store/gameStore';
import { audioSynth } from '../../../engine/audio';

export const JobsPane: React.FC = () => {
  const [jobs, setJobs] = useState<ComputeJob[]>([]);
  const [isPaused, setIsPaused] = useState<boolean>(SimClock.isPaused());
  const [clockSpeed, setClockSpeed] = useState<number>(SimClock.getSpeedMultiplier());
  const { currentTier } = useRigStore();
  const { activeOperation, updateDetection } = useGameStore();
  const caps = getActiveCapabilities();

  const refresh = () => {
    setJobs(JobsQueue.getJobs());
    setIsPaused(SimClock.isPaused());
    setClockSpeed(SimClock.getSpeedMultiplier());
  };

  useEffect(() => {
    refresh();
    const unsubscribeJobs = JobsQueue.subscribe(currentJobs => {
      setJobs(currentJobs);
    });
    const interval = setInterval(refresh, 500);
    return () => {
      unsubscribeJobs();
      clearInterval(interval);
    };
  }, []);

  const handleTogglePause = () => {
    audioSynth.playKeystroke();
    if (SimClock.isPaused()) {
      SimClock.resume();
      setIsPaused(false);
    } else {
      SimClock.pause();
      setIsPaused(true);
    }
  };

  const handleSetSpeed = (multiplier: 1 | 4 | 16) => {
    audioSynth.playKeystroke();
    SimClock.setSpeedMultiplier(multiplier);
    setClockSpeed(multiplier);
  };

  const handleFastForward = (seconds: number) => {
    audioSynth.playKeystroke();
    SimClock.advanceTime(seconds);
    JobsQueue.advanceTime(seconds);

    if (activeOperation) {
      const decayPerMin = caps.heatDecay * 3;
      const totalDecay = Math.round((seconds / 60) * decayPerMin);
      if (totalDecay > 0) {
        updateDetection(-totalDecay, 'network', 'Passive wait cool-off');
      }
    }

    refresh();
  };

  const handleCancelJob = (jobId: string) => {
    audioSynth.playAlert('warning');
    JobsQueue.killJob(jobId);
    refresh();
  };

  const runningCount = jobs.filter(j => j.state === 'running').length;

  return (
    <div className="w-full h-full p-3 flex flex-col font-mono text-xs select-none bg-[#09090B] overflow-y-auto space-y-3">
      {/* Header Telemetry */}
      <div className="flex items-center justify-between pb-2 border-b border-[#27272A]">
        <div className="flex items-center gap-2">
          <Cpu size={14} className="text-[#38BDF8]" />
          <span className="font-bold text-[#FAFAFA] uppercase text-xs">COMPUTE JOBS &amp; SIM CLOCK</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#D4D4D8]">
            SLOTS: <strong className="text-[#10B981]">{runningCount}/{caps.jobSlots}</strong> (CPU T{currentTier})
          </span>
        </div>
      </div>

      {/* Clock Controls & Stepper */}
      <div className="bg-[#121215] border border-[#27272A] rounded p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[#D4D4D8] text-xs">
            <Clock size={12} className="text-[#F59E0B]" />
            <span>Sim Time: <strong className="text-[#FAFAFA]">+{JobsQueue.getSimTime()}s</strong></span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleTogglePause}
              className={`px-2 py-0.5 border rounded text-xs font-bold flex items-center gap-1 transition-colors ${
                isPaused
                  ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#F59E0B]'
                  : 'bg-[#18181B] border-[#27272A] text-[#D4D4D8] hover:text-[#FAFAFA]'
              }`}
              title={isPaused ? 'Resume Simulation Clock' : 'Pause Simulation Clock'}
            >
              {isPaused ? <Play size={11} /> : <Pause size={11} />}
              {isPaused ? 'RESUME' : 'PAUSE'}
            </button>
            <div className="flex items-center bg-[#18181B] border border-[#27272A] rounded overflow-hidden">
              {([1, 4, 16] as const).map(speed => (
                <button
                  key={speed}
                  type="button"
                  onClick={() => handleSetSpeed(speed)}
                  className={`px-1.5 py-0.5 text-xs font-bold transition-colors ${
                    clockSpeed === speed
                      ? 'bg-[#38BDF8] text-[#09090B]'
                      : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                  }`}
                >
                  {speed}x
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Fast-Forward Buttons */}
        <div className="flex items-center justify-between pt-1.5 border-t border-[#27272A] text-xs text-[#A1A1AA]">
          <span>Fast-Forward:</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleFastForward(15)}
              className="px-2 py-0.5 bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] rounded text-xs text-[#38BDF8] transition-colors flex items-center gap-1"
              title="Step forward 15 sim seconds"
            >
              <FastForward size={11} /> +15s
            </button>
            <button
              type="button"
              onClick={() => handleFastForward(60)}
              className="px-2 py-0.5 bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] rounded text-xs text-[#10B981] transition-colors flex items-center gap-1"
              title="Step forward 60 sim seconds"
            >
              <FastForward size={11} /> +60s
            </button>
          </div>
        </div>
      </div>

      {/* Jobs List */}
      {jobs.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-[#A1A1AA]">
          <Cpu size={28} className="mb-2 opacity-60 text-[#38BDF8]" />
          <p className="text-xs font-semibold text-[#D4D4D8]">No active compute jobs in queue.</p>
          <p className="text-xs text-[#A1A1AA] mt-1 max-w-[260px]">
            Password cracking (hashcat), large network scans, and social phishing campaigns run asynchronously in CPU slots.
          </p>
        </div>
      ) : (
        <div className="space-y-2 flex-1">
          {jobs.map(job => {
            const isRunning = job.state === 'running';
            const isDone = job.state === 'done';
            const isQueued = job.state === 'queued';

            return (
              <div
                key={job.id}
                className={`p-2.5 rounded border text-xs transition-colors ${
                  isRunning
                    ? 'bg-[#121215] border-[#38BDF8]/50'
                    : isDone
                    ? 'bg-[#121215] border-[#10B981]/40 opacity-85'
                    : isQueued
                    ? 'bg-[#121215] border-[#F59E0B]/40'
                    : 'bg-[#121215] border-[#27272A] opacity-70'
                }`}
              >
                {/* Title & Status */}
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-bold text-[#FAFAFA] truncate text-xs mr-2" title={job.title}>
                    {job.title}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-xs uppercase font-bold px-1.5 py-0.5 rounded ${
                        isRunning
                          ? 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30'
                          : isDone
                          ? 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30'
                          : isQueued
                          ? 'bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30'
                          : 'bg-[#F43F5E]/15 text-[#F43F5E] border border-[#F43F5E]/30'
                      }`}
                    >
                      {job.state}
                    </span>
                    {(isRunning || isQueued) && (
                      <button
                        type="button"
                        onClick={() => handleCancelJob(job.id)}
                        className="text-[#A1A1AA] hover:text-[#F43F5E] transition-colors p-0.5"
                        title="Cancel job (kill)"
                        aria-label={`Cancel job ${job.id}`}
                      >
                        <XCircle size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-[#18181B] h-1.5 rounded-full overflow-hidden mb-1.5">
                  <div
                    className={`h-full transition-all duration-300 ${
                      isDone
                        ? 'bg-[#10B981]'
                        : isRunning
                        ? 'bg-[#38BDF8]'
                        : isQueued
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#F43F5E]'
                    }`}
                    style={{ width: `${job.progress}%` }}
                  />
                </div>

                {/* Footer details & Bottleneck Stat Badge */}
                <div className="flex items-center justify-between text-xs text-[#A1A1AA] pt-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate max-w-[120px] text-[#D4D4D8]">
                      Target: {job.target}
                    </span>
                    <span
                      title={`Why does this take time? ${job.teachingNote}`}
                      className="px-1.5 py-0.5 rounded bg-[#18181B] border border-[#27272A] text-[#38BDF8] font-semibold text-xs cursor-help flex items-center gap-1"
                    >
                      <Zap size={11} />
                      {job.bottleneckStat}
                    </span>
                  </div>
                  <span className="shrink-0 font-semibold text-[#FAFAFA]">
                    {isDone ? (
                      <span className="text-[#10B981] flex items-center gap-1">
                        <CheckCircle2 size={12} /> 100%
                      </span>
                    ) : isRunning ? (
                      `ETA: ${job.remainingDuration}s (${job.progress}%)`
                    ) : isQueued ? (
                      'QUEUED'
                    ) : (
                      'TERMINATED'
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
