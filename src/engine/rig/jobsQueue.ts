// src/engine/rig/jobsQueue.ts
// Background compute jobs queue and simulated execution engine (D3)

import { eventBus } from '../eventBus';

export type JobKind = 'crack' | 'scan' | 'exfil' | 'tunnel' | 'phish';
export type JobState = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';
export type BottleneckStat = 'GPU' | 'Uplink' | 'CPU' | 'RAM' | 'Storage';

export interface ComputeJob {
  id: string;
  kind: JobKind;
  commandLine: string;
  title: string;
  target: string;
  simDuration: number; // total sim seconds
  remainingDuration: number; // remaining sim seconds
  progress: number; // 0 - 100%
  state: JobState;
  status?: JobState | 'pending' | 'completed'; // Backwards compatibility alias
  cpuSlots: number;
  resultPayload?: any;
  terminalOutput?: string;
  failureReason?: string;
  bottleneckStat: BottleneckStat;
  teachingNote: string;
  createdAt: number;
}

export interface AddJobParams {
  kind: JobKind;
  commandLine?: string;
  title: string;
  target: string;
  simDuration: number;
  cpuSlots?: number;
  resultPayload?: any;
  terminalOutput?: string;
  bottleneckStat?: BottleneckStat;
  teachingNote?: string;
  remainingDeadlineSimSeconds?: number;
}

export type JobsQueueSubscriber = (jobs: ComputeJob[]) => void;

export class JobsQueue {
  private static jobs: ComputeJob[] = [];
  private static maxConcurrent: number = 1;
  private static simTimeSeconds: number = 0;
  private static subscribers: Set<JobsQueueSubscriber> = new Set();

  public static initialize(jobSlots: number = 1, initialSimTime: number = 0) {
    this.maxConcurrent = Math.max(1, jobSlots);
    this.simTimeSeconds = initialSimTime;
    this.jobs = [];
    this.notifySubscribers();
  }

  public static setMaxConcurrent(slots: number) {
    this.maxConcurrent = Math.max(1, slots);
    this.updateRunningJobs();
    this.notifySubscribers();
  }

  public static getMaxConcurrent(): number {
    return this.maxConcurrent;
  }

  public static getJobs(): ComputeJob[] {
    return [...this.jobs];
  }

  public static getJob(id: string): ComputeJob | undefined {
    return this.jobs.find(j => j.id === id);
  }

  public static getRunningJobs(): ComputeJob[] {
    return this.jobs.filter(j => j.state === 'running');
  }

  public static getSimTime(): number {
    return this.simTimeSeconds;
  }

  public static subscribe(subscriber: JobsQueueSubscriber): () => void {
    this.subscribers.add(subscriber);
    subscriber(this.getJobs());
    return () => {
      this.subscribers.delete(subscriber);
    };
  }

  private static notifySubscribers() {
    const current = this.getJobs();
    for (const sub of this.subscribers) {
      try {
        sub(current);
      } catch (err) {
        console.error('[JobsQueue] subscriber error:', err);
      }
    }
  }

  public static addJob(
    paramsOrKind: AddJobParams | JobKind,
    posTitle?: string,
    posTarget?: string,
    posSimDuration?: number
  ): { job: ComputeJob; accepted: boolean; message: string; deadlineWarning?: string } {
    let params: AddJobParams;
    if (typeof paramsOrKind === 'string') {
      params = {
        kind: paramsOrKind,
        commandLine: `${paramsOrKind} ${posTarget || ''}`,
        title: posTitle || 'Compute Job',
        target: posTarget || 'unknown',
        simDuration: posSimDuration || 30,
      };
    } else {
      params = paramsOrKind;
    }

    const totalSim = Math.max(1, Math.round(params.simDuration));
    const cpuSlots = params.cpuSlots || 1;

    let deadlineWarning: string | undefined;
    if (params.remainingDeadlineSimSeconds !== undefined && totalSim > params.remainingDeadlineSimSeconds) {
      deadlineWarning = `Estimated duration (${totalSim}s) exceeds remaining operation deadline (${Math.round(params.remainingDeadlineSimSeconds)}s). Risk of mission timeout!`;
    }

    const runningSlots = this.jobs
      .filter(j => j.state === 'running')
      .reduce((sum, j) => sum + j.cpuSlots, 0);

    const canRunImmediately = runningSlots + cpuSlots <= this.maxConcurrent;

    const newJob: ComputeJob = {
      id: `job_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      kind: params.kind,
      commandLine: params.commandLine || `${params.kind} ${params.target}`,
      title: params.title,
      target: params.target,
      simDuration: totalSim,
      remainingDuration: totalSim,
      progress: 0,
      state: canRunImmediately ? 'running' : 'queued',
      status: canRunImmediately ? 'running' : 'pending',
      cpuSlots,
      resultPayload: params.resultPayload,
      terminalOutput: params.terminalOutput,
      bottleneckStat: params.bottleneckStat || 'CPU',
      teachingNote: params.teachingNote || 'Job execution rate is constrained by hardware processing capacity.',
      createdAt: this.simTimeSeconds,
    };

    this.jobs.push(newJob);

    eventBus.emit({
      type: 'NOTIFICATION',
      title: canRunImmediately ? 'BACKGROUND JOB STARTED' : 'JOB QUEUED',
      message: `${params.title} [${params.commandLine}] (ETA: ${totalSim}s)`,
      severity: deadlineWarning ? 'warning' : 'info',
    });

    this.notifySubscribers();

    return {
      job: newJob,
      accepted: true,
      message: canRunImmediately
        ? `[+] Started background job [${newJob.id}] "${params.title}" (ETA: ${totalSim}s).`
        : `[*] Queued background job [${newJob.id}] "${params.title}". Awaiting available CPU slots (${runningSlots}/${this.maxConcurrent} occupied).`,
      deadlineWarning,
    };
  }

  /**
   * Advances simulation time by deltaSeconds, updating progress and revealing results ONLY at completion
   */
  public static advanceTime(deltaSeconds: number): {
    completedJobs: ComputeJob[];
    failedJobs: ComputeJob[];
  } {
    if (deltaSeconds <= 0) return { completedJobs: [], failedJobs: [] };

    this.simTimeSeconds += deltaSeconds;
    const completedJobs: ComputeJob[] = [];
    const failedJobs: ComputeJob[] = [];

    for (const job of this.jobs) {
      if (job.state === 'running') {
        job.remainingDuration = Math.max(0, job.remainingDuration - deltaSeconds);
        job.progress = Math.min(
          100,
          Math.round(((job.simDuration - job.remainingDuration) / job.simDuration) * 100)
        );

        if (job.remainingDuration === 0) {
          job.state = 'done';
          job.status = 'completed';
          completedJobs.push(job);

          eventBus.emit({
            type: 'NOTIFICATION',
            title: 'JOB COMPLETED',
            message: `${job.title} finished (${job.commandLine}).`,
            severity: 'success',
          });

          // Disclose results upon completion
          eventBus.emit({
            type: 'COMMAND_EXECUTED',
            command: job.commandLine,
            hostId: job.target,
            output: job.terminalOutput || `[+] Job ${job.id} completed.`,
          });
        }
      }
    }

    this.updateRunningJobs();
    this.notifySubscribers();

    return { completedJobs, failedJobs };
  }

  public static killJob(jobId: string): boolean {
    const job = this.jobs.find(j => j.id === jobId);
    if (job && (job.state === 'running' || job.state === 'queued')) {
      job.state = 'cancelled';
      job.status = 'cancelled';
      job.failureReason = 'Cancelled by operator via kill command.';
      this.updateRunningJobs();
      this.notifySubscribers();

      eventBus.emit({
        type: 'NOTIFICATION',
        title: 'JOB CANCELLED',
        message: `Terminated job ${jobId} (${job.title}).`,
        severity: 'info',
      });
      return true;
    }
    return false;
  }

  public static clear(): void {
    this.jobs = [];
    this.notifySubscribers();
  }

  private static updateRunningJobs() {
    let activeSlots = this.jobs
      .filter(j => j.state === 'running')
      .reduce((sum, j) => sum + j.cpuSlots, 0);

    for (const job of this.jobs) {
      if (job.state === 'queued' && activeSlots + job.cpuSlots <= this.maxConcurrent) {
        job.state = 'running';
        job.status = 'running';
        activeSlots += job.cpuSlots;
      }
    }
  }
}
