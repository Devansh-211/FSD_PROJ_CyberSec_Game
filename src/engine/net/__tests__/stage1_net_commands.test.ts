// src/engine/net/__tests__/stage1_net_commands.test.ts
// Stage 1 gate: ipcalc output matches library; ip a shows dual NICs; explain parses flags.

import { describe, it, expect, beforeEach } from 'vitest';
import { CommandRouter } from '../../commandRouter';
import { ipcalcText, subnetInfo, networkAddress, broadcastAddress, usableHosts } from '../ipmath';
import type { OperationState, HostNode, NetworkInterface } from '../../types';

// ─── Minimal operation state factory ─────────────────────────────────────────

function makeState(overrides: Partial<OperationState> = {}): OperationState {
  const host: HostNode = {
    id: 'host_workstation',
    hostname: 'workstation.local',
    ip: '192.0.2.10',
    os: 'Linux',
    subnet: '192.0.2.0/24',
    status: 'discovered',
    services: [{ port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9', state: 'open' }],
    compromiseLevel: 'none',
    isPivoted: false,
  };
  return {
    id: 'test_op',
    profileId: 'p1',
    seed: 'TEST',
    title: 'Test Op',
    clientName: 'Test Client',
    targetCompany: 'Test Co',
    industry: 'Tech',
    difficulty: 1,
    status: 'active',
    startedAt: new Date().toISOString(),
    elapsedSeconds: 0,
    parTimeSeconds: 600,
    hosts: { host_workstation: host },
    facts: [],
    credentials: [],
    objectives: [],
    detection: { network: 0, host: 0, identity: 0, web: 0, email: 0, overall: 0, tier: 'green', burnedAssets: [], socFeed: [] },
    activeHostId: 'host_workstation',
    currentDirectory: '/home/operator',
    ...overrides,
  };
}

// ─── ipcalc ──────────────────────────────────────────────────────────────────

describe('ipcalc command', () => {
  it('returns full subnet table matching ipmath library for /24', () => {
    const state = makeState();
    const res = CommandRouter.execute('ipcalc 192.0.2.0/24', state, 'operator');
    expect(res.type).toBe('output');
    const info = subnetInfo('192.0.2.0', 24);
    expect(res.output).toContain(info.mask);           // 255.255.255.0
    expect(res.output).toContain(info.broadcast);      // 192.0.2.255
    expect(res.output).toContain(String(info.usableHosts)); // 254
    expect(res.output).toContain('11000000');          // binary octet
  });

  it('returns full subnet table for /26', () => {
    const state = makeState();
    const res = CommandRouter.execute('ipcalc 192.0.2.0/26', state, 'operator');
    const info = subnetInfo('192.0.2.0', 26);
    expect(res.output).toContain(info.mask);           // 255.255.255.192
    expect(res.output).toContain(String(info.usableHosts)); // 62
    expect(res.output).toContain(info.broadcast);     // 192.0.2.63
  });

  it('marks /31 as point-to-point', () => {
    const state = makeState();
    const res = CommandRouter.execute('ipcalc 10.0.0.0/31', state, 'operator');
    expect(res.output).toContain('point-to-point');
    expect(res.output).toContain('2');
  });

  it('marks /32 as host route', () => {
    const state = makeState();
    const res = CommandRouter.execute('ipcalc 198.51.100.1/32', state, 'operator');
    expect(res.output).toContain('host route');
  });

  it('errors on bad CIDR', () => {
    const state = makeState();
    const res = CommandRouter.execute('ipcalc not-a-cidr', state, 'operator');
    expect(res.type).toBe('error');
  });

  it('returns usage on no args', () => {
    const state = makeState();
    const res = CommandRouter.execute('ipcalc', state, 'operator');
    expect(res.output).toContain('Usage');
  });

  // Parametric: ipcalc output must match library values for all test CIDRs
  const TEST_CIDRS = [
    '192.168.1.0/24',
    '192.168.1.0/26',
    '10.0.2.0/23',
    '172.16.0.0/12',
    '10.0.0.0/8',
    '192.0.2.0/27',
    '198.51.100.0/30',
  ];

  for (const cidr of TEST_CIDRS) {
    it(`ipcalc ${cidr} output matches library`, () => {
      const state = makeState();
      const res = CommandRouter.execute(`ipcalc ${cidr}`, state, 'operator');
      expect(res.type).not.toBe('error');
      const [ip, pfx] = cidr.split('/');
      const info = subnetInfo(ip, parseInt(pfx, 10));
      expect(res.output).toContain(info.mask);
      expect(res.output).toContain(info.broadcast);
      expect(res.output).toContain(String(info.usableHosts));
    });
  }
});

// ─── ip a / ifconfig – single NIC ────────────────────────────────────────────

describe('ip a command – single NIC', () => {
  it('shows host IP and correct broadcast from ipmath', () => {
    const state = makeState();
    const res = CommandRouter.execute('ip a', state, 'operator');
    expect(res.type).toBe('output');
    // IP should appear
    expect(res.output).toContain('192.0.2.10');
    // Broadcast: ipmath says 192.0.2.255
    expect(res.output).toContain('192.0.2.255');
    // CIDR prefix
    expect(res.output).toContain('/24');
  });

  it('ifconfig also works', () => {
    const state = makeState();
    const res = CommandRouter.execute('ifconfig', state, 'operator');
    expect(res.type).toBe('output');
    expect(res.output).toContain('192.0.2.10');
  });
});

// ─── ip a – dual NIC pivot host ──────────────────────────────────────────────

describe('ip a command – dual NIC pivot host', () => {
  it('shows both interfaces with correct subnets from ipmath', () => {
    const pivotHost: HostNode = {
      id: 'host_pivot',
      hostname: 'pivot.internal',
      ip: '192.0.2.50',       // WAN-facing
      os: 'Linux',
      subnet: '192.0.2.0/24',
      status: 'compromised',
      services: [],
      compromiseLevel: 'user',
      isPivoted: true,
      interfaces: [
        { name: 'eth0', ip: '192.0.2.50',    prefix: 24, mac: '02:42:c0:00:02:32' },
        { name: 'eth1', ip: '198.51.100.10', prefix: 24, mac: '02:42:c6:33:64:0a' },
      ],
    };
    const state = makeState({
      hosts: { host_pivot: pivotHost },
      activeHostId: 'host_pivot',
    });

    const res = CommandRouter.execute('ip a', state, 'operator');
    expect(res.type).toBe('output');

    // eth0 WAN side
    expect(res.output).toContain('192.0.2.50');
    expect(res.output).toContain('192.0.2.255');  // broadcast from ipmath

    // eth1 internal side (the hidden range the player must discover)
    expect(res.output).toContain('198.51.100.10');
    expect(res.output).toContain('198.51.100.255'); // broadcast from ipmath
    expect(res.output).toContain('eth1');
  });

  it('dual NIC shows different subnets that are not in scope of single-NIC range', () => {
    const pivotHost: HostNode = {
      id: 'host_pivot',
      hostname: 'pivot.internal',
      ip: '192.0.2.50',
      os: 'Linux',
      subnet: '192.0.2.0/24',
      status: 'compromised',
      services: [],
      compromiseLevel: 'user',
      isPivoted: true,
      interfaces: [
        { name: 'eth0', ip: '192.0.2.50',    prefix: 24 },
        { name: 'eth1', ip: '10.10.0.1',     prefix: 24 },
      ],
    };
    const state = makeState({
      hosts: { host_pivot: pivotHost },
      activeHostId: 'host_pivot',
    });

    const res = CommandRouter.execute('ip a', state, 'operator');
    expect(res.output).toContain('10.10.0.1');
    expect(res.output).toContain('10.10.0.255');  // broadcast from ipmath
  });
});

// ─── explain ─────────────────────────────────────────────────────────────────

describe('explain command', () => {
  it('explains nmap -sS flags', () => {
    const state = makeState();
    const res = CommandRouter.execute('explain nmap -sS -T4 192.0.2.1', state, 'operator');
    expect(res.type).toBe('output');
    expect(res.output).toContain('nmap');
    expect(res.output).toContain('-sS');
    expect(res.output).toContain('SYN');
    expect(res.output).toContain('-T4');
  });

  it('explains hashcat -m flag', () => {
    const state = makeState();
    const res = CommandRouter.execute('explain hashcat -m 1000 hash.txt rockyou.txt', state, 'operator');
    expect(res.output).toContain('NTLM');
    expect(res.output).toContain('-m');
  });

  it('explains ssh -L for port forwarding', () => {
    const state = makeState();
    const res = CommandRouter.execute('explain ssh -L -N', state, 'operator');
    expect(res.output).toContain('Local port forward');
    expect(res.output).toContain('-N');
  });

  it('returns usage on no args', () => {
    const state = makeState();
    const res = CommandRouter.execute('explain', state, 'operator');
    expect(res.output).toContain('Usage');
  });

  it('handles unknown flags gracefully', () => {
    const state = makeState();
    const res = CommandRouter.execute('explain nmap --unknown-flag', state, 'operator');
    expect(res.output).toContain('not in dictionary');
  });
});
