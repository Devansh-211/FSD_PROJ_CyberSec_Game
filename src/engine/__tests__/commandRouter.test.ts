// src/engine/__tests__/commandRouter.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { CommandRouter } from '../commandRouter';
import { OperationState } from '../types';
import { OracleSolver } from '../oracle';
import { SkeletonBuilder } from '../skeleton';
import { useGameStore } from '../../store/gameStore';
import { DEFAULT_CAPABILITIES } from '../modifiers/capabilities';

describe('CommandRouter Engine', () => {
  const mockState: OperationState = {
    id: 'op_test_01',
    profileId: 'prof_test',
    seed: 'TEST-SEED-1234',
    title: 'OPERATION FIRST LIGHT // TEST',
    clientName: 'Red Team Academy',
    targetCompany: 'Omega Corp',
    industry: 'Logistics',
    difficulty: 1,
    status: 'active',
    startedAt: new Date().toISOString(),
    elapsedSeconds: 0,
    parTimeSeconds: 600,
    activeHostId: 'host_workstation',
    currentDirectory: '/home/operator',
    detection: {
      network: 10,
      host: 5,
      identity: 0,
      web: 0,
      email: 0,
      overall: 8,
      tier: 'green',
      burnedAssets: [],
      socFeed: [],
    },
    facts: [],
    credentials: [],
    objectives: [
      {
        id: 'obj_recon_perimeter',
        description: 'Perform port scan on public perimeter target (10.0.1.25)',
        isCompleted: false,
        isCrownJewel: false,
        category: 'recon',
        xpReward: 50,
        creditReward: 100,
      },
      {
        id: 'obj_foothold',
        description: 'Discover backup credentials and authenticate via SSH',
        isCompleted: false,
        isCrownJewel: false,
        category: 'initial_access',
        xpReward: 100,
        creditReward: 150,
      },
      {
        id: 'obj_crown',
        description: 'Capture proof flag from /root/flag.txt',
        isCompleted: false,
        isCrownJewel: true,
        category: 'exfil',
        xpReward: 250,
        creditReward: 350,
      },
    ],
    hosts: {
      'host_workstation': {
        id: 'host_workstation',
        hostname: 'workstation.local',
        ip: '10.0.1.10',
        os: 'Linux',
        subnet: '10.0.1.0/24',
        status: 'compromised',
        compromiseLevel: 'user',
        isPivoted: false,
        services: [],
        files: {
          'readme.txt': '[ENGAGEMENT BRIEFING]\nTarget Scope: 10.0.1.25\nObjective: Root Flag',
          'notes.txt': '[SCRATCHPAD]\nStaging password: operator:Summer2024!\nDeploy server on 10.0.1.25',
          '.bash_history': 'sudo -l\ncat /etc/sudoers\nssh operator@10.0.1.25\n',
        }
      },
      'host_omega': {
        id: 'host_omega',
        hostname: 'omega-srv01.target.local',
        ip: '10.0.1.25',
        os: 'Linux',
        subnet: '10.0.1.0/24',
        status: 'discovered',
        compromiseLevel: 'none',
        isPivoted: false,
        isCrownJewel: true,
        services: [
          { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9p1', state: 'open' },
          { port: 80, protocol: 'tcp', name: 'http', version: 'nginx/1.18.0', banner: 'Omega Logistics API', state: 'open' },
          { port: 445, protocol: 'tcp', name: 'microsoft-ds', version: 'Samba smbd 4.15.5', state: 'open' },
        ],
        files: {
          '/etc/issue': 'Ubuntu 22.04.3 LTS \\n \\l\nAuthorized Personnel Only.\n',
          '/etc/sudoers': 'operator ALL=(ALL:ALL) NOPASSWD: ALL\n',
          '/root/flag.txt': 'PHANTOM{first_light_perimeter_mastered_2026}\n[OPERATION 0 CROWN JEWEL VERIFIED]\n',
        }
      }
    }
  };

  it('lists files and hidden files with ls and ls -la', () => {
    const resStandard = CommandRouter.execute('ls', mockState, 'operator');
    expect(resStandard.output).toContain('readme.txt');
    expect(resStandard.output).toContain('notes.txt');
    expect(resStandard.output).not.toContain('.bash_history');

    const resAll = CommandRouter.execute('ls -la', mockState, 'operator');
    expect(resAll.output).toContain('readme.txt');
    expect(resAll.output).toContain('.bash_history');
  });

  it('reads local files with relative cat and discovers facts', () => {
    const res = CommandRouter.execute('cat readme.txt', mockState, 'operator');
    expect(res.output).toContain('Target Scope: 10.0.1.25');
    expect(res.events?.fact?.key).toBe('target_ip_discovered');
  });

  it('greps for leaked passwords and emits credentials fact', () => {
    const res = CommandRouter.execute('grep -i password notes.txt', mockState, 'operator');
    expect(res.output).toContain('operator:Summer2024!');
    expect(res.events?.fact?.category).toBe('credential');
    expect(res.events?.fact?.value).toContain('Summer2024!');
  });

  it('executes nmap against target IP and discovers open ports', () => {
    const res = CommandRouter.execute('nmap 10.0.1.25', mockState, 'operator');
    expect(res.output).toContain('22/tcp');
    expect(res.output).toContain('80/tcp');
    expect(res.output).toContain('445/tcp');
    expect(res.events?.completeObjectiveId).toBe('obj_recon_perimeter');

    // Flag parsing: nmap -sS -sV
    const resFlags = CommandRouter.execute('nmap -sS -sV 10.0.1.25', mockState, 'operator');
    expect(resFlags.output).toContain('22/tcp');
    expect(resFlags.output).toContain('OpenSSH');

    // Specific port filter: nmap -p 22
    const resPort = CommandRouter.execute('nmap -p 22 10.0.1.25', mockState, 'operator');
    expect(resPort.output).toContain('22/tcp');
    expect(resPort.output).not.toContain('80/tcp');

    // Subnet ping sweep: nmap -sn 10.0.1.0/24
    const resSweep = CommandRouter.execute('nmap -sn 10.0.1.0/24', mockState, 'operator');
    expect(resSweep.output).toContain('Initiating Host Discovery on 10.0.1.0/24');
    expect(resSweep.output).toContain('10.0.1.25');

    // Non-existent target
    const resDown = CommandRouter.execute('nmap 192.168.99.99', mockState, 'operator');
    expect(resDown.output).toContain('Host 192.168.99.99 seems down');
  });

  it('authenticates via ssh, switches active host, and establishes foothold', () => {
    const res = CommandRouter.execute('ssh operator@10.0.1.25', mockState, 'operator');
    expect(res.output).toContain('Established interactive TTY shell');
    expect(res.events?.compromiseHostId).toBe('host_omega');
    expect(res.events?.compromiseLevel).toBe('user');
    expect(res.events?.newActiveHostId).toBe('host_omega');
    expect(res.events?.completeObjectiveId).toBe('obj_foothold');

    // Direct IP without user@ prefix
    const resIpOnly = CommandRouter.execute('ssh 10.0.1.25', mockState, 'operator');
    expect(resIpOnly.output).toContain('Established interactive TTY shell');

    // With -p 22 flag
    const resPortFlag = CommandRouter.execute('ssh -p 22 operator@10.0.1.25', mockState, 'operator');
    expect(resPortFlag.output).toContain('Established interactive TTY shell');

    // Root login rejection
    const resRoot = CommandRouter.execute('ssh root@10.0.1.25', mockState, 'operator');
    expect(resRoot.type).toBe('error');
    expect(resRoot.output).toContain('Direct root login disabled via SSH');

    // Non-existent host resolution error
    const resUnknown = CommandRouter.execute('ssh operator@nonexistent.corp', mockState, 'operator');
    expect(resUnknown.type).toBe('error');
    expect(resUnknown.output).toContain('Could not resolve hostname');
  });

  it('handles whoami and id correctly for user and root sessions', () => {
    const resUser = CommandRouter.execute('whoami', mockState, 'ghost');
    expect(resUser.output).toBe('ghost');

    const stateOnTarget: OperationState = {
      ...mockState,
      activeHostId: 'host_omega',
    };
    const resRemote = CommandRouter.execute('whoami', stateOnTarget, 'ghost');
    expect(resRemote.output).toBe('operator');

    const resId = CommandRouter.execute('id', stateOnTarget, 'ghost');
    expect(resId.output).toContain('uid=1001(operator)');
  });

  it('checks sudo privileges with sudo -l', () => {
    const stateOnTarget: OperationState = {
      ...mockState,
      activeHostId: 'host_omega',
    };
    const res = CommandRouter.execute('sudo -l', stateOnTarget, 'operator');
    expect(res.output).toContain('NOPASSWD: /bin/bash, /usr/bin/python3, /bin/cat, ALL');
  });

  it('delegates sudo cat /root/flag.txt to capture crown jewel', () => {
    const stateOnTarget: OperationState = {
      ...mockState,
      activeHostId: 'host_omega',
    };
    const res = CommandRouter.execute('sudo cat /root/flag.txt', stateOnTarget, 'operator');
    expect(res.output).toContain('PHANTOM{first_light_perimeter_mastered_2026}');
    expect(res.events?.completeObjectiveId).toBe('obj_crown');
    expect(res.events?.compromiseLevel).toBe('root');
  });

  it('exits back to operator workstation with exit command', () => {
    const stateOnTarget: OperationState = {
      ...mockState,
      activeHostId: 'host_omega',
    };
    const res = CommandRouter.execute('exit', stateOnTarget, 'operator');
    expect(res.output).toContain('Connection to omega-srv01.target.local (10.0.1.25) closed');
    expect(res.events?.newActiveHostId).toBe('host_workstation');
  });

  it('displays comprehensive telemetry report with status command', () => {
    const res = CommandRouter.execute('status', mockState, 'operator');
    expect(res.output).toContain('PHANTOM // OS ENGAGEMENT TELEMETRY');
    expect(res.output).toContain('Network Heat:');
    expect(res.output).toContain('Mapped Network Hosts:');
  });

  it('executes Linux reconnaissance commands (pwd, uname, ps, ss, ip, env, history, find, head, tail)', () => {
    // 1. pwd
    const resPwd = CommandRouter.execute('pwd', mockState, 'operator');
    expect(resPwd.output).toBe('/home/operator');

    // 2. uname
    const resUname = CommandRouter.execute('uname -a', mockState, 'operator');
    expect(resUname.output).toContain('Linux');
    expect(resUname.output).toContain('x86_64');

    // 3. ps
    const resPs = CommandRouter.execute('ps aux', mockState, 'operator');
    expect(resPs.output).toContain('PID');
    expect(resPs.output).toContain('/sbin/init');
    expect(resPs.output).toContain('/bin/bash');

    // 4. ss / netstat
    const resSs = CommandRouter.execute('ss', mockState, 'operator');
    expect(resSs.output).toContain('State');
    expect(resSs.output).toContain('Local Address:Port');

    // 5. ip a
    const resIp = CommandRouter.execute('ip a', mockState, 'operator');
    expect(resIp.output).toContain('127.0.0.1/8');
    expect(resIp.output).toContain('10.0.1.10/24');

    // 6. env
    const resEnv = CommandRouter.execute('env', mockState, 'operator');
    expect(resEnv.output).toContain('SHELL=/bin/bash');
    expect(resEnv.output).toContain('USER=operator');

    // 7. history
    const resHist = CommandRouter.execute('history', mockState, 'operator');
    expect(resHist.output).toContain('sudo -l');

    // 8. find
    const resFind = CommandRouter.execute('find . -name "*.txt"', mockState, 'operator');
    expect(resFind.output).toContain('readme.txt');
    expect(resFind.output).toContain('notes.txt');

    // 9. head and tail
    const resHead = CommandRouter.execute('head -n 1 readme.txt', mockState, 'operator');
    expect(resHead.output).toContain('[ENGAGEMENT BRIEFING]');

    const resTail = CommandRouter.execute('tail -n 1 readme.txt', mockState, 'operator');
    expect(resTail.output).toContain('Objective: Root Flag');
  });

  it('presents the authentic Dual-Hat CLI help matrix without Hacknet arcade shortcuts', () => {
    const helpRes = CommandRouter.execute('help', mockState, 'operator');
    expect(helpRes.type).toBe('output');
    expect(helpRes.output).toContain('GRIDSHIELD // OS DUAL-HAT CLI COMMAND MATRIX');
    expect(helpRes.output).toContain('hash-identify');
    expect(helpRes.output).toContain('GetUserSPNs.py');
    expect(helpRes.output).toContain('logs <host_id|ip>');
    expect(helpRes.output).toContain('inspect <incident_id>');
    expect(helpRes.output).not.toContain('HACKNET // PHANTOM OS COMMAND MATRIX');
    expect(helpRes.output).not.toContain('porthack');
    expect(helpRes.output).not.toContain('SSHcrack');
  });

  it('classifies MD5, SHA-256, NTLM, sha512crypt, bcrypt, and Kerberos TGS hashes via hash-identify', () => {
    const md5Res = CommandRouter.execute('hash-identify 482a4d0f6b4d32a4e9b8f2c1a3e5d7a9', mockState, 'operator');
    expect(md5Res.type).toBe('success');
    expect(md5Res.output).toContain('-m 0');
    expect(md5Res.events?.heatDelta).toBeGreaterThan(0);

    const sha256Res = CommandRouter.execute('hash-identify ' + 'a'.repeat(64), mockState, 'operator');
    expect(sha256Res.type).toBe('success');
    expect(sha256Res.output).toContain('SHA-256');
    expect(sha256Res.output).toContain('-m 1400');

    const bcryptRes = CommandRouter.execute('hash-identify $2b$12$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ01234', mockState, 'operator');
    expect(bcryptRes.type).toBe('success');
    expect(bcryptRes.output).toContain('bcrypt');
    expect(bcryptRes.output).toContain('-m 3200');

    const krbRes = CommandRouter.execute('hash-identify $krb5tgs$23$*svc_sql$CORP.LOCAL*abcd', mockState, 'operator');
    expect(krbRes.type).toBe('success');
    expect(krbRes.output).toContain('Kerberos 5 TGS-REP');
    expect(krbRes.output).toContain('-m 13100');

    const ntlmRes = CommandRouter.execute('hash-identify aad3b435b51404eeaad3b435b51404ee:31d6cfe0d16ae931b73c59d7e0c089c0', mockState, 'operator');
    expect(ntlmRes.type).toBe('success');
    expect(ntlmRes.output).toContain('NTLM');
    expect(ntlmRes.output).toContain('-m 1000');
  });

  it('emits structured Blue Team SIEM alerts in gameStore.updateDetection even for low-noise commands and propagates walkthroughAssisted', async () => {
    const clonedOp: OperationState = JSON.parse(JSON.stringify(mockState));
    useGameStore.setState({ activeOperation: clonedOp });

    // Low-noise grep (delta 2) and sudo -l (delta 2) must emit structured SOC alerts
    const grepRes = CommandRouter.execute('grep -i password notes.txt', clonedOp, 'operator');
    expect(grepRes.events?.heatDelta).toBe(2);
    useGameStore.getState().updateDetection(grepRes.events!.heatDelta!, grepRes.events!.channel!, grepRes.events!.reason!);

    const sudoRes = CommandRouter.execute('sudo -l', { ...clonedOp, activeHostId: 'host_omega' }, 'operator');
    expect(sudoRes.events?.heatDelta).toBe(2);
    useGameStore.getState().updateDetection(sudoRes.events!.heatDelta!, sudoRes.events!.channel!, sudoRes.events!.reason!);

    const feed = useGameStore.getState().activeOperation?.detection.socFeed || [];
    expect(feed.length).toBeGreaterThanOrEqual(2);
    expect(feed[0].ruleName).toBe('AUDITD_SUDO_ELEVATION');
    expect(feed[0].mitreTechnique).toBe('T1548.003');
    expect(feed[1].ruleName).toBe('EDR_CREDENTIAL_PATTERN_SEARCH');
    expect(feed[1].mitreTechnique).toBe('T1552.001');

    // Walkthrough assisted tracking + ReportRecord propagation
    useGameStore.getState().markWalkthroughAssisted();
    expect(useGameStore.getState().activeOperation?.walkthroughAssisted).toBe(true);

    const report = await useGameStore.getState().completeOperation();
    expect(report?.walkthroughAssisted).toBe(true);
  });

  it('builds Tier-1-safe Red Lab walkthrough steps and non-workstation OracleSolver nextOptimalStep', () => {
    const freshOp: OperationState = JSON.parse(JSON.stringify(mockState));
    freshOp.evidenceLocker = [];
    const nextStep = OracleSolver.nextOptimalStep(freshOp);
    expect(nextStep.command).toBe('nmap -sS 10.0.1.25');
    expect(nextStep.command).not.toContain('-p-');

    const op0Steps = OracleSolver.buildRedWalkthroughSteps(freshOp);
    expect(op0Steps.length).toBe(7);
    expect(op0Steps.map(s => s.command)).toEqual([
      'ls',
      'cat readme.txt',
      'nmap 10.0.1.25',
      'grep -i password notes.txt',
      'ssh operator@10.0.1.25',
      'sudo -l',
      'sudo cat /root/flag.txt',
    ]);
    // Every command in Op 0 walkthrough passes Tier 1 CommandGate
    for (const step of op0Steps) {
      const res = CommandRouter.execute(step.command, mockState, 'operator', [], DEFAULT_CAPABILITIES);
      expect(res.output).not.toContain('COMMAND REFUSED BY HARDWARE SUBSYSTEM');
    }

    // Procedural Windows AD operation walkthrough (difficulty 3)
    const skel = SkeletonBuilder.build('PH-WALKTHROUGH-AD', 3);
    const procOp: OperationState = {
      ...mockState,
      id: 'op_proc_walkthrough',
      title: skel.title,
      difficulty: 3,
      hosts: skel.hosts,
      credentials: skel.credentials,
      objectives: skel.objectives,
      adEdges: skel.adEdges,
    };
    const adSteps = OracleSolver.buildRedWalkthroughSteps(procOp);
    expect(adSteps.length).toBeGreaterThanOrEqual(6);
    expect(adSteps.some(s => s.command.startsWith('nmap -sS '))).toBe(true);
    expect(adSteps.some(s => s.command.includes('GetUserSPNs.py'))).toBe(true);
    expect(adSteps.some(s => s.command.includes('secretsdump.py'))).toBe(true);
    expect(adSteps.every(s => !s.command.includes('-p-'))).toBe(true);
  });
});

