// src/store/hacknetStore.ts
// Zustand store for Hacknet OS mechanics: RAM memory management, active trace tracking,
// theme styling, in-game mail contracts, and port breaker state.

import { create } from 'zustand';
import { audioSynth } from '../engine/audio';
import { useGameStore } from './gameStore';

export type HacknetTheme = 'hacknet_classic' | 'bit_blue' | 'matrix_green' | 'crimson' | 'amber';

export interface ActiveProcess {
  pid: number;
  name: string;
  ramMb: number;
  progress: number; // 0 - 100
  targetHostId?: string;
  targetPort?: string;
  startedAt: number;
  durationMs: number;
}

export interface HacknetEmail {
  id: string;
  from: string;
  subject: string;
  date: string;
  body: string;
  read: boolean;
  attachmentTool?: string;
  contractReward?: {
    credits: number;
    rep: number;
    xp: number;
  };
  claimed?: boolean;
}

export interface HacknetState {
  // RAM Memory Visualizer
  totalRam: number;
  activeProcesses: ActiveProcess[];
  nextPid: number;

  // Active Trace Tracker
  isTracing: boolean;
  traceTimeRemaining: number; // seconds
  traceMaxTime: number; // seconds
  traceTargetHostId: string | null;
  traceLocked: boolean; // whether player is temporarily locked out due to expired trace

  // Theme & Mode
  theme: HacknetTheme;
  hacknetMode: boolean;

  // Target Breakers & Port State
  targetOpenPorts: Record<string, string[]>; // hostId -> array of open port strings ('22', '21', etc.)

  // Mail & Story Contracts
  emails: HacknetEmail[];

  // Actions
  setTotalRam: (mb: number) => void;
  startProcess: (
    name: string,
    ramMb: number,
    durationMs: number,
    targetHostId?: string,
    targetPort?: string,
    onComplete?: () => void
  ) => { success: boolean; pid?: number; message: string };
  killProcess: (pid: number) => void;
  updateProcessProgress: (pid: number, progress: number) => void;

  startTrace: (targetHostId: string, durationSeconds?: number) => void;
  stopTrace: () => void;
  tickTrace: (deltaSeconds: number) => void;
  setTraceLocked: (locked: boolean) => void;

  setTheme: (theme: HacknetTheme) => void;
  toggleHacknetMode: () => void;

  openPort: (hostId: string, port: string) => void;
  isPortOpen: (hostId: string, port: string) => boolean;

  readEmail: (id: string) => void;
  claimContract: (id: string) => { credits: number; rep: number; xp: number; tool?: string } | null;
}

const INITIAL_EMAILS: HacknetEmail[] = [
  {
    id: 'email_bit_01',
    from: 'bit@automated-failsafe.net',
    subject: 'URGENT: Automated Security Failsafe Sequence',
    date: 'OCT 17 02:41:09',
    body: `Operator,\n\nIf you are receiving this message, I am dead. My vital monitor heartbeat has expired.\n\nI have configured my emergency daemon to route this system image and toolset to a capable operator. Embedded within this system is "PortHack.exe" - my personal root compromise engine. It requires sufficient network ports to be broken before it can collapse the remote kernel.\n\nYour first objective is to locate my previous workspace on the network. Connect to the gateway, probe its defenses, break its listening ports, and execute PortHack.\n\nDo not let them trace your connection. Wipe all logs in /log before disconnecting.\n\n- Bit`,
    read: false,
    attachmentTool: 'PortHack.exe',
    contractReward: {
      credits: 500,
      rep: 25,
      xp: 400
    },
    claimed: false
  },
  {
    id: 'email_csec_02',
    from: 'dispatch@csec.org',
    subject: 'CONTRACT: Port Bouncer & Peripheral Penetration',
    date: 'OCT 17 03:15:22',
    body: `Greetings Operator.\n\nCSEC Syndicate is monitoring your telemetry. We have uploaded "SSHcrack.exe" and "WebServerWorm.exe" into your /bin toolchain.\n\nUse SSHcrack on port 22 and WebServerWorm on port 80 to breach target infrastructure. When you achieve root access on a corporate host, extract any intellectual property from /var/data and delete the access logs.\n\nPayment will be wired automatically upon contract verification.\n\n- CSEC Collective`,
    read: false,
    attachmentTool: 'SSHcrack.exe',
    contractReward: {
      credits: 750,
      rep: 35,
      xp: 600
    },
    claimed: false
  },
  {
    id: 'email_entropy_03',
    from: 'nexus@entropy-underground.io',
    subject: 'TOOL DROP: FTPBounce & Database Exploits',
    date: 'OCT 17 04:02:11',
    body: `Hey,\n\nEntropy security researchers just cracked the FTP bounce vulnerability and SQL memory corruption vectors. We've compiled "FTPBounce.exe" and "SQL_MemCorrupt.exe" for your rig.\n\nWatch your RAM bar when running multiple crackers simultaneously - if memory runs out, kill non-essential processes or upgrade your rig's RAM at the Bazaar.\n\nStay quiet,\n- Entropy Team`,
    read: false,
    attachmentTool: 'FTPBounce.exe',
    contractReward: {
      credits: 1000,
      rep: 50,
      xp: 800
    },
    claimed: false
  }
];

const processIntervals = new Map<number, NodeJS.Timeout>();

export const useHacknetStore = create<HacknetState>((set, get) => ({
  totalRam: 1000,
  activeProcesses: [],
  nextPid: 101,

  isTracing: false,
  traceTimeRemaining: 0,
  traceMaxTime: 60,
  traceTargetHostId: null,
  traceLocked: false,

  theme: 'hacknet_classic',
  hacknetMode: true,

  targetOpenPorts: {},
  emails: INITIAL_EMAILS,

  setTotalRam: (mb: number) => set({ totalRam: mb }),

  startProcess: (name, ramMb, durationMs, targetHostId, targetPort, onComplete) => {
    if (!Number.isFinite(ramMb) || ramMb <= 0) {
      return { success: false, message: 'Invalid RAM allocation' };
    }
    const state = get();
    const currentAllocated = state.activeProcesses.reduce((acc, p) => acc + p.ramMb, 0);

    if (currentAllocated + ramMb > state.totalRam) {
      audioSynth.playAlert('warning');
      return {
        success: false,
        message: 'OUT OF MEMORY: Terminate running processes (kill <pid>) or upgrade RAM.'
      };
    }

    const pid = state.nextPid;
    const process: ActiveProcess = {
      pid,
      name,
      ramMb,
      progress: 0,
      targetHostId,
      targetPort,
      startedAt: Date.now(),
      durationMs
    };

    set({
      activeProcesses: [...state.activeProcesses, process],
      nextPid: pid + 1
    });

    audioSynth.playCommandSubmit();

    // Progress animation interval
    const intervalTime = 100;
    const totalSteps = Math.max(1, durationMs / intervalTime);
    let step = 0;

    const interval = setInterval(() => {
      step++;
      const progress = Math.min(100, Math.round((step / totalSteps) * 100));
      get().updateProcessProgress(pid, progress);

      if (step >= totalSteps) {
        clearInterval(interval);
        processIntervals.delete(pid);
        get().killProcess(pid);
        if (targetHostId && targetPort) {
          get().openPort(targetHostId, targetPort);
        }
        audioSynth.playCompromise();
        if (onComplete) onComplete();
      }
    }, intervalTime);

    processIntervals.set(pid, interval);

    return {
      success: true,
      pid,
      message: `Executing ${name} [PID ${pid}, ${ramMb}MB allocated]...`
    };
  },

  killProcess: (pid: number) => {
    const timer = processIntervals.get(pid);
    if (timer) {
      clearInterval(timer);
      processIntervals.delete(pid);
    }
    set(state => ({
      activeProcesses: state.activeProcesses.filter(p => p.pid !== pid)
    }));
  },

  updateProcessProgress: (pid: number, progress: number) => {
    set(state => ({
      activeProcesses: state.activeProcesses.map(p =>
        p.pid === pid ? { ...p, progress } : p
      )
    }));
  },

  startTrace: (targetHostId: string, durationSeconds: number = 60) => {
    const existing = get().isTracing;
    if (existing && get().traceTargetHostId === targetHostId) return;

    audioSynth.playTraceKlaxon();
    set({
      isTracing: true,
      traceTimeRemaining: durationSeconds,
      traceMaxTime: durationSeconds,
      traceTargetHostId: targetHostId,
      traceLocked: false
    });
  },

  stopTrace: () => {
    set({
      isTracing: false,
      traceTimeRemaining: 0,
      traceTargetHostId: null
    });
  },

  tickTrace: (deltaSeconds: number) => {
    const state = get();
    if (!state.isTracing) return;

    const newTime = Math.max(0, state.traceTimeRemaining - deltaSeconds);
    if (newTime <= 0) {
      audioSynth.playAlert('critical');
      set({
        isTracing: false,
        traceTimeRemaining: 0,
        traceLocked: true
      });
      // Sever tunnel back to local workstation
      useGameStore.getState().setActiveHost('host_workstation');
      // Apply OpSec detection penalty
      useGameStore.getState().updateDetection(25, 'network', 'Security trace expired: Emergency lockout enforced');

      // Unlock after 8 seconds emergency cooldown
      setTimeout(() => {
        get().setTraceLocked(false);
      }, 8000);
    } else {
      set({ traceTimeRemaining: newTime });
    }
  },

  setTraceLocked: (locked: boolean) => set({ traceLocked: locked }),

  setTheme: (theme: HacknetTheme) => set({ theme }),

  toggleHacknetMode: () => set(state => ({ hacknetMode: !state.hacknetMode })),

  openPort: (hostId: string, port: string) => {
    set(state => {
      const current = state.targetOpenPorts[hostId] || [];
      if (current.includes(port)) return state;
      return {
        targetOpenPorts: {
          ...state.targetOpenPorts,
          [hostId]: [...current, port]
        }
      };
    });
  },

  isPortOpen: (hostId: string, port: string) => {
    const ports = get().targetOpenPorts[hostId] || [];
    return ports.includes(port);
  },

  readEmail: (id: string) => {
    set(state => ({
      emails: state.emails.map(e => (e.id === id ? { ...e, read: true } : e))
    }));
  },

  claimContract: (id: string) => {
    const email = get().emails.find(e => e.id === id);
    if (!email || email.claimed || !email.contractReward) return null;

    set(state => ({
      emails: state.emails.map(e => (e.id === id ? { ...e, claimed: true } : e))
    }));

    audioSynth.playObjectiveComplete();
    return {
      ...email.contractReward,
      tool: email.attachmentTool
    };
  }
}));
