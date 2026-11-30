// src/engine/__tests__/hacknet_ram_and_trace.test.ts
// Comprehensive unit tests for Hacknet OS RAM budgeting, process management,
// active trace tracking & evasion, breaker memory gating, and emergency lockout.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useHacknetStore } from '../../store/hacknetStore';
import { useGameStore } from '../../store/gameStore';
import { CommandRouter } from '../commandRouter';
import type { OperationState, HostNode } from '../types';

describe('Hacknet OS RAM Budgeting & Process Gating', () => {
  beforeEach(() => {
    useHacknetStore.setState({
      totalRam: 500,
      activeProcesses: [],
      nextPid: 101,
      isTracing: false,
      traceTimeRemaining: 0,
      traceLocked: false,
      targetOpenPorts: {},
      theme: 'hacknet_classic'
    });
  });

  it('allocates RAM when sufficient capacity is available', () => {
    const res = useHacknetStore.getState().startProcess('ProcA.exe', 300, 5000);
    expect(res.success).toBe(true);
    expect(res.pid).toBe(101);
    expect(useHacknetStore.getState().activeProcesses.length).toBe(1);

    const allocated = useHacknetStore.getState().activeProcesses.reduce((acc, p) => acc + p.ramMb, 0);
    expect(allocated).toBe(300);
  });

  it('enforces strict out-of-memory error when process exceeds total RAM', () => {
    // 300MB allocated of 500MB
    const firstRes = useHacknetStore.getState().startProcess('ProcA.exe', 300, 5000);
    expect(firstRes.success).toBe(true);

    // Attempt to allocate 250MB more (300 + 250 = 550 > 500)
    const secondRes = useHacknetStore.getState().startProcess('ProcB.exe', 250, 5000);
    expect(secondRes.success).toBe(false);
    expect(secondRes.message).toBe('OUT OF MEMORY: Terminate running processes (kill <pid>) or upgrade RAM.');

    // Only first process remains allocated
    expect(useHacknetStore.getState().activeProcesses.length).toBe(1);
    const allocated = useHacknetStore.getState().activeProcesses.reduce((acc, p) => acc + p.ramMb, 0);
    expect(allocated).toBe(300);
  });

  it('immediately frees RAM when terminating process via killProcess(pid)', () => {
    const resA = useHacknetStore.getState().startProcess('ProcA.exe', 250, 5000);
    const resB = useHacknetStore.getState().startProcess('ProcB.exe', 200, 5000);
    expect(resA.success).toBe(true);
    expect(resB.success).toBe(true);
    expect(useHacknetStore.getState().activeProcesses.length).toBe(2);

    let allocated = useHacknetStore.getState().activeProcesses.reduce((acc, p) => acc + p.ramMb, 0);
    expect(allocated).toBe(450);

    // Terminate ProcA
    useHacknetStore.getState().killProcess(resA.pid!);
    expect(useHacknetStore.getState().activeProcesses.length).toBe(1);
    allocated = useHacknetStore.getState().activeProcesses.reduce((acc, p) => acc + p.ramMb, 0);
    expect(allocated).toBe(200);

    // Now allocation of 250MB succeeds again
    const resC = useHacknetStore.getState().startProcess('ProcC.exe', 250, 5000);
    expect(resC.success).toBe(true);
    allocated = useHacknetStore.getState().activeProcesses.reduce((acc, p) => acc + p.ramMb, 0);
    expect(allocated).toBe(450);
  });

  it('rejects negative, zero, NaN, and non-finite RAM allocations in startProcess', () => {
    for (const badRam of [-500, 0, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const res = useHacknetStore.getState().startProcess('InvalidProc.exe', badRam, 5000);
      expect(res.success).toBe(false);
      expect(res.message).toBe('Invalid RAM allocation');
    }
    expect(useHacknetStore.getState().activeProcesses.length).toBe(0);
  });
});

describe('Hacknet Active Security Trace & Evasion Mechanics', () => {
  let mockState: OperationState;

  beforeEach(() => {
    useHacknetStore.setState({
      totalRam: 1000,
      activeProcesses: [],
      nextPid: 101,
      isTracing: false,
      traceTimeRemaining: 0,
      traceLocked: false,
      targetOpenPorts: {}
    });

    const workstation: HostNode = {
      id: 'host_workstation',
      hostname: 'workstation.local',
      ip: '10.0.1.5',
      subnet: '10.0.1.0/24',
      os: 'Ubuntu',
      status: 'compromised',
      compromiseLevel: 'root',
      isPivoted: false,
      services: [],
      files: {},
      isCrownJewel: false
    };

    const targetGateway: HostNode = {
      id: 'host_gateway',
      hostname: 'gw.target.corp',
      ip: '10.0.1.50',
      subnet: '10.0.1.0/24',
      os: 'Linux',
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: false,
      services: [
        { port: 22, name: 'ssh', version: 'OpenSSH 8.2', protocol: 'tcp', state: 'open' }
      ],
      files: {
        '/log/access.log': 'audit entry'
      },
      isCrownJewel: false
    };

    mockState = {
      id: 'op_test_trace',
      profileId: 'test_operator',
      seed: 'SEED-TRACE-001',
      title: 'TEST TRACE SIMULATION',
      clientName: 'Test Client',
      targetCompany: 'Target Corp',
      industry: 'Technology',
      difficulty: 1,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: 600,
      activeHostId: 'host_gateway',
      currentDirectory: '/home',
      hosts: {
        host_workstation: workstation,
        host_gateway: targetGateway
      },
      facts: [],
      credentials: [],
      objectives: [],
      detection: {
        network: 10,
        host: 0,
        identity: 0,
        web: 0,
        email: 0,
        overall: 10,
        tier: 'green',
        burnedAssets: [],
        socFeed: []
      },
      evidenceLocker: []
    };

    useGameStore.setState({ activeOperation: mockState });
  });

  it('starts trace and decrements timer with tickTrace', () => {
    useHacknetStore.getState().startTrace('host_gateway', 45);
    const store = useHacknetStore.getState();
    expect(store.isTracing).toBe(true);
    expect(store.traceTimeRemaining).toBe(45);
    expect(store.traceTargetHostId).toBe('host_gateway');

    // Tick by 5 seconds
    useHacknetStore.getState().tickTrace(5);
    expect(useHacknetStore.getState().traceTimeRemaining).toBe(40);
  });

  it('evades active trace when wiping logs with "rm /log/*" or "rm /log/access.log"', () => {
    useHacknetStore.getState().startTrace('host_gateway', 50);
    expect(useHacknetStore.getState().isTracing).toBe(true);

    const res = CommandRouter.execute('rm /log/*', mockState, 'operator');
    expect(res.type).toBe('success');
    expect(res.output).toContain('Active network trace cleared. Forensic footprint eradicated.');
    expect(useHacknetStore.getState().isTracing).toBe(false);

    // Also verify explicit log filenames and /logs/ paths clear trace
    useHacknetStore.getState().startTrace('host_gateway', 50);
    const res2 = CommandRouter.execute('rm /var/logs/auth.log', mockState, 'operator');
    expect(res2.type).toBe('success');
    expect(res2.output).toContain('Active network trace cleared.');
    expect(useHacknetStore.getState().isTracing).toBe(false);
  });

  it('does NOT abort active trace when removing non-log files containing "log" substring (e.g. blog.txt, catalog.db)', () => {
    useHacknetStore.getState().startTrace('host_gateway', 50);
    expect(useHacknetStore.getState().isTracing).toBe(true);

    const resBlog = CommandRouter.execute('rm /home/operator/blog.txt', mockState, 'operator');
    expect(resBlog.type).toBe('success');
    expect(resBlog.output).toBe('[+] File removed: /home/operator/blog.txt');
    expect(useHacknetStore.getState().isTracing).toBe(true);

    const resCatalog = CommandRouter.execute('rm /var/data/catalog.db', mockState, 'operator');
    expect(resCatalog.type).toBe('success');
    expect(resCatalog.output).toBe('[+] File removed: /var/data/catalog.db');
    expect(useHacknetStore.getState().isTracing).toBe(true);
  });

  it('triggers emergency lockout, severs tunnel, and applies OpSec penalty when trace expires', () => {
    useHacknetStore.getState().startTrace('host_gateway', 5);
    expect(useGameStore.getState().activeOperation?.activeHostId).toBe('host_gateway');
    const initialNetworkHeat = useGameStore.getState().activeOperation?.detection.network || 0;

    // Tick trace past 0
    useHacknetStore.getState().tickTrace(6);

    const store = useHacknetStore.getState();
    expect(store.isTracing).toBe(false);
    expect(store.traceTimeRemaining).toBe(0);
    expect(store.traceLocked).toBe(true);

    // Verifies tunnel severed back to host_workstation
    expect(useGameStore.getState().activeOperation?.activeHostId).toBe('host_workstation');

    // Verifies +25 OpSec detection penalty applied
    const updatedNetworkHeat = useGameStore.getState().activeOperation?.detection.network || 0;
    expect(updatedNetworkHeat).toBe(initialNetworkHeat + 25);
  });
});

describe('CommandRouter Deprecation & Process Kill Gating', () => {
  let mockState: OperationState;

  beforeEach(() => {
    useHacknetStore.setState({
      totalRam: 300, // Constrained RAM for testing process termination
      activeProcesses: [],
      nextPid: 101,
      isTracing: false,
      traceTimeRemaining: 0,
      traceLocked: false,
      targetOpenPorts: {}
    });

    const workstation: HostNode = {
      id: 'host_workstation',
      hostname: 'workstation.local',
      ip: '10.0.1.5',
      subnet: '10.0.1.0/24',
      os: 'Ubuntu',
      status: 'compromised',
      compromiseLevel: 'root',
      isPivoted: false,
      services: [],
      files: {},
      isCrownJewel: false
    };

    const targetGateway: HostNode = {
      id: 'host_gateway',
      hostname: 'gw.target.corp',
      ip: '10.0.1.50',
      subnet: '10.0.1.0/24',
      os: 'Linux',
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: false,
      services: [
        { port: 22, name: 'ssh', version: 'OpenSSH 8.2', protocol: 'tcp', state: 'open' },
        { port: 21, name: 'ftp', version: 'vsftpd 3.0.3', protocol: 'tcp', state: 'open' },
        { port: 80, name: 'http', version: 'Apache 2.4.41', protocol: 'tcp', state: 'open' }
      ],
      files: {},
      isCrownJewel: false
    };

    mockState = {
      id: 'op_test_breakers',
      profileId: 'test_operator',
      seed: 'SEED-BREAKERS-001',
      title: 'TEST BREAKERS SIMULATION',
      clientName: 'Test Client',
      targetCompany: 'Target Corp',
      industry: 'Technology',
      difficulty: 1,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: 600,
      activeHostId: 'host_gateway',
      currentDirectory: '/home',
      hosts: {
        host_workstation: workstation,
        host_gateway: targetGateway
      },
      facts: [],
      credentials: [],
      objectives: [
        { id: 'obj_foothold', description: 'Establish Target Foothold', isCompleted: false, isCrownJewel: false, category: 'initial_access', xpReward: 100, creditReward: 100 }
      ],
      detection: {
        network: 0,
        host: 0,
        identity: 0,
        web: 0,
        email: 0,
        overall: 0,
        tier: 'green',
        burnedAssets: [],
        socFeed: []
      },
      evidenceLocker: []
    };

    useGameStore.setState({ activeOperation: mockState });
  });

  it('refuses deprecated arcade breakers (SSHcrack, FTPBounce, porthack) with educational CLI guidance', () => {
    const res1 = CommandRouter.execute('SSHcrack 22', mockState, 'operator');
    expect(res1.type).toBe('error');
    expect(res1.output).toContain('SSHcrack is disabled in Educational Sandbox mode');
    expect(res1.output).toContain('nmap');
    expect(res1.output).toContain('ssh');
    expect(useHacknetStore.getState().isPortOpen('host_gateway', '22')).toBe(false);

    const res2 = CommandRouter.execute('FTPBounce 21', mockState, 'operator');
    expect(res2.type).toBe('error');
    expect(res2.output).toContain('FTPBounce is disabled in Educational Sandbox mode');
    expect(useHacknetStore.getState().isPortOpen('host_gateway', '21')).toBe(false);

    const res3 = CommandRouter.execute('porthack', mockState, 'operator');
    expect(res3.type).toBe('error');
    expect(res3.output).toContain('PortHack is disabled in Educational Sandbox mode');
    expect(mockState.hosts['host_gateway'].compromiseLevel).toBe('none');
  });

  it('frees RAM with "kill <pid>" allowing subsequent processes to start', () => {
    // Total RAM: 300MB; allocate 220MB -> 80MB remaining
    const start1 = useHacknetStore.getState().startProcess('AuditWorker.exe', 220, 10000);
    expect(start1.success).toBe(true);
    const pid = start1.pid!;

    // Terminate running process via CommandRouter
    const killRes = CommandRouter.execute(`kill ${pid}`, mockState, 'operator');
    expect(killRes.type).toBe('system');
    expect(killRes.output).toContain(`Terminated process AuditWorker.exe [PID ${pid}]. 220MB RAM freed.`);
    expect(useHacknetStore.getState().activeProcesses.length).toBe(0);

    // Now 210MB process succeeds
    const start2 = useHacknetStore.getState().startProcess('TelemetryProbe.exe', 210, 10000);
    expect(start2.success).toBe(true);
  });

  it('also supports "kill -9 <pid>" syntax', () => {
    const startRes = useHacknetStore.getState().startProcess('Worker.exe', 220, 10000);
    const pid = startRes.pid!;

    const killRes = CommandRouter.execute(`kill -9 ${pid}`, mockState, 'operator');
    expect(killRes.type).toBe('system');
    expect(killRes.output).toContain(`Terminated process Worker.exe [PID ${pid}]. 220MB RAM freed.`);
    expect(useHacknetStore.getState().activeProcesses.length).toBe(0);
  });
});
