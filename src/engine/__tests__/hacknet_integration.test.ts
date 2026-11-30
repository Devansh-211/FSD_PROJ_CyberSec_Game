// src/engine/__tests__/hacknet_integration.test.ts
// Integration test suite verifying Hacknet arcade shortcuts are deprecated with educational CLI guidance,
// while trace clearance, process kill, and store RAM mechanics remain intact.

import { describe, it, expect, beforeEach } from 'vitest';
import { CommandRouter } from '../commandRouter';
import { useHacknetStore } from '../../store/hacknetStore';
import type { OperationState, HostNode } from '../types';

describe('Educational Sandbox Realignment — Hacknet Deprecation & Legacy Store Mechanics', () => {
  let mockState: OperationState;

  beforeEach(() => {
    useHacknetStore.setState({
      totalRam: 1000,
      activeProcesses: [],
      nextPid: 101,
      isTracing: false,
      traceTimeRemaining: 0,
      traceLocked: false,
      targetOpenPorts: {},
      theme: 'hacknet_classic'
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
      hostname: 'gateway.cerberus.corp',
      ip: '10.0.1.25',
      subnet: '10.0.1.0/24',
      os: 'Linux',
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: false,
      services: [
        { port: 22, name: 'ssh', version: 'OpenSSH 8.2', protocol: 'tcp', state: 'open' },
        { port: 80, name: 'http', version: 'Apache 2.4.41', protocol: 'tcp', state: 'open' }
      ],
      files: {
        '/home/notes.txt': 'secret key',
        '/log/access.log': 'audit trace'
      },
      isCrownJewel: false
    };

    mockState = {
      id: 'op_test_hacknet',
      profileId: 'test_operator',
      seed: 'SEED-TEST-001',
      title: 'TEST EDUCATIONAL REALIGNMENT',
      clientName: 'Bit Failsafe',
      targetCompany: 'Cerberus Corp',
      industry: 'Technology',
      difficulty: 1,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: 600,
      activeHostId: 'host_workstation',
      currentDirectory: '/home',
      hosts: {
        host_workstation: workstation,
        host_gateway: targetGateway
      },
      facts: [],
      credentials: [],
      objectives: [
        { id: 'obj_foothold', description: 'Establish Foothold on Gateway', isCompleted: false, isCrownJewel: false, category: 'initial_access', xpReward: 100, creditReward: 100 }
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
  });

  it('deprecates "connect <ip>" and "probe" with authentic CLI guidance', () => {
    const connRes = CommandRouter.execute('connect 10.0.1.25', mockState, 'operator');
    expect(connRes.type).toBe('error');
    expect(connRes.output).toContain('disabled in Educational Sandbox mode');
    expect(connRes.output).toContain('nmap');
    expect(connRes.output).toContain('ssh');
    expect(connRes.events?.newActiveHostId).toBeUndefined();

    mockState.activeHostId = 'host_gateway';
    const probeRes = CommandRouter.execute('probe', mockState, 'operator');
    expect(probeRes.type).toBe('error');
    expect(probeRes.output).toContain('disabled in Educational Sandbox mode');
    expect(probeRes.output).toContain('nmap');
  });

  it('disconnects from remote target via "dc" and returns to local workstation', () => {
    mockState.activeHostId = 'host_gateway';
    useHacknetStore.getState().startTrace('host_gateway', 45);
    expect(useHacknetStore.getState().isTracing).toBe(true);

    const res = CommandRouter.execute('dc', mockState, 'operator');
    expect(res.type).toBe('system');
    expect(res.output).toContain('Disconnected from gateway.cerberus.corp');
    expect(res.events?.newActiveHostId).toBe('host_workstation');
    expect(useHacknetStore.getState().isTracing).toBe(false);
  });

  it('deprecates all Hacknet port breakers and PortHack with authentic educational CLI errors', () => {
    mockState.activeHostId = 'host_gateway';

    const deprecatedCmds = [
      'porthack',
      'porthack.exe',
      'SSHcrack 22',
      'FTPBounce 21',
      'WebServerWorm 80',
      'SMTPoverflow 25',
      'SQL_MemCorrupt 1433',
      'forkbomb'
    ];

    for (const cmd of deprecatedCmds) {
      const res = CommandRouter.execute(cmd, mockState, 'operator');
      expect(res.type).toBe('error');
      expect(res.output).toContain('disabled in Educational Sandbox mode');
      expect(res.events?.compromiseHostId).toBeUndefined();
    }

    expect(useHacknetStore.getState().isPortOpen('host_gateway', '22')).toBe(false);
    expect(useHacknetStore.getState().isPortOpen('host_gateway', '80')).toBe(false);
    expect(useHacknetStore.getState().isTracing).toBe(false);
  });

  it('clears active trace when wiping logs with "rm access.log" or "rm *"', () => {
    mockState.activeHostId = 'host_gateway';
    useHacknetStore.getState().startTrace('host_gateway', 60);
    expect(useHacknetStore.getState().isTracing).toBe(true);

    const rmRes = CommandRouter.execute('rm access.log', mockState, 'operator');
    expect(rmRes.type).toBe('success');
    expect(rmRes.output).toContain('Active network trace cleared');
    expect(useHacknetStore.getState().isTracing).toBe(false);
  });

  it('manages RAM allocation and allows terminating processes via "kill <pid>"', () => {
    const procRes = useHacknetStore.getState().startProcess('TestCracker.exe', 300, 10000, 'host_gateway');
    expect(procRes.success).toBe(true);
    expect(useHacknetStore.getState().activeProcesses.length).toBe(1);

    const pid = procRes.pid!;
    const killRes = CommandRouter.execute(`kill ${pid}`, mockState, 'operator');
    expect(killRes.type).toBe('system');
    expect(killRes.output).toContain(`Terminated process TestCracker.exe [PID ${pid}]`);
    expect(useHacknetStore.getState().activeProcesses.length).toBe(0);
  });

  it('claims story contracts in email client and deposits rewards', () => {
    const store = useHacknetStore.getState();
    const bitEmail = store.emails.find(e => e.id === 'email_bit_01');
    expect(bitEmail).toBeDefined();
    expect(bitEmail?.claimed).toBe(false);

    const reward = store.claimContract('email_bit_01');
    expect(reward).toBeDefined();
    expect(reward?.credits).toBe(500);

    const updated = useHacknetStore.getState().emails.find(e => e.id === 'email_bit_01');
    expect(updated?.claimed).toBe(true);
  });
});
