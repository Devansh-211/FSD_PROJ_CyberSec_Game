// src/engine/__tests__/terminal_oracle.test.ts
// Unit tests for queryTerminalOracle offline heuristics, tactical nextOptimalStep, and CommandRouter oracle/ask routing
import { describe, it, expect } from 'vitest';
import { queryTerminalOracle } from '../geminiHydrator';
import { CommandRouter } from '../commandRouter';
import { OracleSolver } from '../oracle';
import type { OperationState } from '../types';

describe('Terminal Oracle & LLM Query Engine', () => {
  const mockState: OperationState = {
    id: 'op_oracle_test_01',
    profileId: 'prof_oracle_user',
    seed: 'ORACLE-SEED-409',
    title: 'OPERATION CIPHER BLITZ',
    clientName: 'Apex Logistics',
    targetCompany: 'Apex Global Logistics',
    industry: 'Supply Chain',
    difficulty: 2,
    status: 'active',
    startedAt: new Date().toISOString(),
    elapsedSeconds: 30,
    parTimeSeconds: 600,
    activeHostId: 'host_workstation',
    currentDirectory: '/home/operator',
    detection: {
      network: 4,
      host: 2,
      identity: 0,
      web: 0,
      email: 0,
      overall: 3,
      tier: 'green',
      burnedAssets: [],
      socFeed: [],
    },
    facts: [],
    credentials: [],
    objectives: [
      {
        id: 'obj_recon_perimeter',
        description: 'Perform security probe on perimeter gateway (10.0.1.25)',
        isCompleted: false,
        isCrownJewel: false,
        category: 'recon',
        xpReward: 50,
        creditReward: 100,
      },
      {
        id: 'obj_privesc',
        description: 'Escalate privileges to root administrator',
        isCompleted: false,
        isCrownJewel: true,
        category: 'privesc',
        xpReward: 200,
        creditReward: 300,
      }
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
        files: {},
      },
      'host_gateway': {
        id: 'host_gateway',
        hostname: 'gw.apex.internal',
        ip: '10.0.1.25',
        os: 'Linux',
        subnet: '10.0.1.0/24',
        status: 'discovered',
        compromiseLevel: 'none',
        isPivoted: false,
        services: [
          { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9', state: 'open' },
          { port: 80, protocol: 'tcp', name: 'http', version: 'nginx 1.18', state: 'open' }
        ],
        files: {},
      }
    }
  };

  describe('queryTerminalOracle - Offline Educational Guidance', () => {
    it('returns structured recon guidance for nmap / port queries', async () => {
      const res = await queryTerminalOracle('nmap');
      expect(res.source).toBe('algorithmic');
      expect(res.text).toContain('[CONCEPT: RECONNAISSANCE & PORT DISCOVERY]');
      expect(res.text).toContain('nmap [-sS|-sV]');
      expect(res.text).toContain('Defensive Hardening');
    });

    it('returns structured database auditing guidance for sqli queries', async () => {
      const res = await queryTerminalOracle('how to do sqli');
      expect(res.source).toBe('algorithmic');
      expect(res.text).toContain('[CONCEPT: SQL INJECTION & DATABASE AUDITING]');
      expect(res.text).toContain('curl');
      expect(res.text).toContain('parameterized queries');
    });

    it('returns password cracking guidance for hashcat queries', async () => {
      const res = await queryTerminalOracle('hashcat password crack');
      expect(res.source).toBe('algorithmic');
      expect(res.text).toContain('[CONCEPT: CREDENTIAL CRACKING & HASH RECOVERY]');
      expect(res.text).toContain('hash-identify');
      expect(res.text).toContain('hashcat -m 1000');
      expect(res.text).toContain('Argon2id');
    });

    it('returns Active Directory guidance for kerberoast queries', async () => {
      const res = await queryTerminalOracle('kerberoast ticket');
      expect(res.source).toBe('algorithmic');
      expect(res.text).toContain('[CONCEPT: ACTIVE DIRECTORY & KERBEROASTING]');
      expect(res.text).toContain('GetUserSPNs.py');
      expect(res.text).toContain('secretsdump.py');
    });

    it('returns Blue Team incident guidance for defense / soc queries', async () => {
      const res = await queryTerminalOracle('defense countermeasures');
      expect(res.source).toBe('algorithmic');
      expect(res.text).toContain('[CONCEPT: BLUE TEAM INCIDENT RESPONSE & SOC DEFENSE]');
      expect(res.text).toContain('logs <host>');
      expect(res.text).toContain('ps <host>');
      expect(res.text).toContain('block <ip>');
      expect(res.text).toContain('isolate <host>');
      expect(res.text).toContain('patch <cve>');
      expect(res.text).toContain('revoke <user>');
    });

    it('returns OpSec and log audit guidance for trace / rm queries', async () => {
      const res = await queryTerminalOracle('security trace log evasion');
      expect(res.source).toBe('algorithmic');
      expect(res.text).toContain('[CONCEPT: SECURITY TRACE & LOG AUDIT TELEMETRY]');
      expect(res.text).toContain('rm /log/*');
    });

    it('returns process management guidance for kill / pid queries', async () => {
      const res = await queryTerminalOracle('kill process pid');
      expect(res.source).toBe('algorithmic');
      expect(res.text).toContain('[CONCEPT: PROCESS LIFECYCLE & RESOURCE MANAGEMENT]');
      expect(res.text).toContain('kill <pid>');
    });

    it('returns generic cybersecurity guidance for unrecognized general queries', async () => {
      const res = await queryTerminalOracle('quantum encryption satellites');
      expect(res.source).toBe('algorithmic');
      expect(res.text).toContain('[TERMINAL ORACLE // EDUCATIONAL INTELLIGENCE]');
      expect(res.text).toContain('Reconnaissance');
      expect(res.text).toContain('Blue Team Defense');
    });

    it('maps porthack to privilege escalation concept without being shadowed by port recon', async () => {
      const res = await queryTerminalOracle('porthack');
      expect(res.source).toBe('algorithmic');
      expect(res.text).toContain('[CONCEPT: PRIVILEGE ESCALATION & SUDO AUDITING]');
      expect(res.text).toContain('sudo -l');
      expect(res.text).not.toContain('RECONNAISSANCE & PORT DISCOVERY');
    });

    it('maps SSHcrack to SSH access concept without being shadowed by credential cracking', async () => {
      const res = await queryTerminalOracle('SSHcrack');
      expect(res.source).toBe('algorithmic');
      expect(res.text).toContain('[CONCEPT: SECURE SHELL (SSH) ACCESS & AUTHENTICATION]');
      expect(res.text).toContain('ssh <user@host>');
      expect(res.text).not.toContain('CREDENTIAL CRACKING & HASH RECOVERY');
    });

    it('maps WebServerWorm to HTTP web enumeration concept without false positive log wiping', async () => {
      const res = await queryTerminalOracle('WebServerWorm');
      expect(res.source).toBe('algorithmic');
      expect(res.text).toContain('[CONCEPT: WEB SERVER ENUMERATION & HTTP SERVICES]');
      expect(res.text).toContain('curl');
      expect(res.text).not.toContain('SECURITY TRACE & LOG AUDIT TELEMETRY');
    });

    it('cleanly falls through to educational overview for natural queries without false positive concept matches', async () => {
      const naturalQueries = [
        'how do I use the terminal',
        'check file permissions',
        'program',
        'report',
        'confirm',
        'socket',
        'rapid'
      ];
      for (const query of naturalQueries) {
        const res = await queryTerminalOracle(query);
        expect(res.source).toBe('algorithmic');
        expect(res.text).toContain('[TERMINAL ORACLE // EDUCATIONAL INTELLIGENCE]');
        expect(res.text).not.toContain('SECURITY TRACE & LOG AUDIT TELEMETRY');
        expect(res.text).not.toContain('BLUE TEAM INCIDENT RESPONSE & SOC DEFENSE');
        expect(res.text).not.toContain('SYSTEM MEMORY BUDGETING & RIG TIER CONCURRENCY');
        expect(res.text).not.toContain('RECONNAISSANCE & PORT DISCOVERY');
      }
    });
  });

  describe('Tactical Oracle Solver Integration', () => {
    it('invokes OracleSolver.nextOptimalStep when query is empty with state', async () => {
      const res = await queryTerminalOracle('', { state: mockState });
      expect(res.source).toBe('oracle');
      expect(res.text).toContain('[TACTICAL OBJECTIVE:');
      expect(res.text).toContain('Action Kind:');
    });

    it('invokes OracleSolver.nextOptimalStep for "hint" or "next" keywords', async () => {
      const hintRes = await queryTerminalOracle('hint', { state: mockState });
      expect(hintRes.source).toBe('oracle');
      expect(hintRes.text).toContain('[TACTICAL OBJECTIVE:');

      const nextRes = await queryTerminalOracle('next', { state: mockState });
      expect(nextRes.source).toBe('oracle');
      expect(nextRes.text).toContain('[TACTICAL OBJECTIVE:');
    });

    it('returns context requirement notice when query is empty and no state provided', async () => {
      const res = await queryTerminalOracle('');
      expect(res.source).toBe('oracle');
      expect(res.text).toContain('Tactical Oracle requires an active operation context');
    });
  });

  describe('CommandRouter Integration (oracle and ask)', () => {
    it('provides tactical next step guidance for "oracle" command without arguments', () => {
      const res = CommandRouter.execute('oracle', mockState, 'operator');
      expect(res.type).toBe('output');
      expect(res.output).toContain('[ORACLE TACTICAL GUIDANCE]');
      expect(res.output).toContain('Next Objective:');
      expect(res.output).toContain('Action Kind:');
    });

    it('provides tactical next step guidance for "ask" command without arguments', () => {
      const res = CommandRouter.execute('ask', mockState, 'operator');
      expect(res.type).toBe('output');
      expect(res.output).toContain('[ORACLE TACTICAL GUIDANCE]');
    });

    it('routes "oracle <query>" to queryTerminalOracle and formats output with source header', async () => {
      const res = await CommandRouter.execute('oracle nmap', mockState, 'operator');
      expect(res.type).toBe('output');
      expect(res.output).toContain('[ORACLE // ALGORITHMIC]');
      expect(res.output).toContain('[CONCEPT: RECONNAISSANCE & PORT DISCOVERY]');
    });

    it('routes "ask <query>" to queryTerminalOracle with cybersecurity concept matching', async () => {
      const res = await CommandRouter.execute('ask defense', mockState, 'operator');
      expect(res.type).toBe('output');
      expect(res.output).toContain('[ORACLE // ALGORITHMIC]');
      expect(res.output).toContain('BLUE TEAM INCIDENT RESPONSE & SOC DEFENSE');
      expect(res.output).toContain('block <ip>');
    });

    it('routes "oracle kerberoast" via executeAsync', async () => {
      const res = await CommandRouter.executeAsync('oracle kerberoast', mockState, 'operator');
      expect(res.type).toBe('output');
      expect(res.output).toContain('[ORACLE // ALGORITHMIC]');
      expect(res.output).toContain('ACTIVE DIRECTORY & KERBEROASTING');
    });

    it('lists oracle and ask commands in terminal help output', () => {
      const helpRes = CommandRouter.execute('help', mockState, 'operator');
      expect(helpRes.output).toContain('oracle [query]');
      expect(helpRes.output).toContain('ask <query>');
    });
  });
});
