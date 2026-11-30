// src/engine/__tests__/stage2b_phased_commands.test.ts
// Stage 2B Verification: Phased Command Engine, Prompts, Teach Mode & Workflow Chains (D8)

import { describe, it, expect, beforeEach } from 'vitest';
import { PhasedExecutionEngine } from '../phased/phasedExecutionEngine';
import { DEFAULT_CAPABILITIES } from '../modifiers/capabilities';
import { WORKFLOW_CHAINS, getWorkflowStep, getChainForCommand, getPrerequisitesForCommand, getWhereThisFits } from '../../data/chains';
import type { OperationState, HostNode } from '../types';

describe('Stage 2B: Realistic Multi-Phase Command Execution Engine (D8)', () => {
  let mockState: OperationState;

  beforeEach(() => {
    PhasedExecutionEngine.reset();

    const edgeHost: HostNode = {
      id: 'host_edge_01',
      hostname: 'edge-gateway.corp.local',
      ip: '10.0.1.5',
      os: 'Ubuntu',
      subnet: '10.0.1.0/24',
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: false,
      services: [
        { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9p1', state: 'open' },
        { port: 80, protocol: 'tcp', name: 'http', version: 'nginx 1.18.0', state: 'open' }
      ]
    };

    const dcHost: HostNode = {
      id: 'host_dc_01',
      hostname: 'dc01.corp.local',
      ip: '10.0.1.10',
      os: 'Windows Server',
      subnet: '10.0.1.0/24',
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: false,
      services: [
        { port: 88, protocol: 'tcp', name: 'kerberos', version: 'Microsoft Windows Kerberos', state: 'open' },
        { port: 389, protocol: 'tcp', name: 'ldap', version: 'Active Directory LDAP', state: 'open' }
      ]
    };

    const closedHost: HostNode = {
      id: 'host_closed_01',
      hostname: 'firewall.corp.local',
      ip: '10.0.1.1',
      os: 'Linux',
      subnet: '10.0.1.0/24',
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: false,
      services: [
        { port: 80, protocol: 'tcp', name: 'http', version: 'lighttpd', state: 'open' }
      ]
    };

    mockState = {
      id: 'op_test_stage2b',
      profileId: 'prof_test',
      seed: 'seed123',
      title: 'Phased Test Operation',
      clientName: 'TestClient',
      targetCompany: 'CorpSec',
      industry: 'Technology',
      difficulty: 2,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 100,
      parTimeSeconds: 3600,
      hosts: {
        [edgeHost.id]: edgeHost,
        [dcHost.id]: dcHost,
        [closedHost.id]: closedHost
      },
      activeHostId: edgeHost.id,
      objectives: [],
      credentials: [],
      facts: [],
      evidenceLocker: [],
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
      currentDirectory: '/home/operator'
    };
  });

  // -------------------------------------------------------------------------
  // 1. Workflow Chains and Pedagogical Mapping
  // -------------------------------------------------------------------------
  it('verifies all core workflow chains exist with documented steps and prerequisites', () => {
    expect(WORKFLOW_CHAINS.recon).toBeDefined();
    expect(WORKFLOW_CHAINS.access).toBeDefined();
    expect(WORKFLOW_CHAINS.privesc).toBeDefined();
    expect(WORKFLOW_CHAINS.pivot).toBeDefined();
    expect(WORKFLOW_CHAINS.exfil).toBeDefined();

    const reconChain = getChainForCommand('nmap');
    expect(reconChain?.id).toBe('recon');

    const accessChain = getChainForCommand('hashcat');
    expect(accessChain?.id).toBe('access');

    const privescChain = getChainForCommand('getuserspns.py');
    expect(privescChain?.id).toBe('privesc');

    const nmapPrereqs = getPrerequisitesForCommand('nmap -sn');
    expect(nmapPrereqs.length).toBeGreaterThan(0);
    expect(nmapPrereqs[0]).toContain('IP or CIDR');

    const where = getWhereThisFits('hashcat');
    expect(where).toContain('Step 4 of Access');
  });

  // -------------------------------------------------------------------------
  // 2. Realistic Failure Modes & Teaching Errors
  // -------------------------------------------------------------------------
  it('rejects commands with missing or wrong inputs with realistic teaching errors', () => {
    // SSH missing destination
    const sshEmpty = PhasedExecutionEngine.createPlan('ssh', mockState, DEFAULT_CAPABILITIES);
    expect(sshEmpty.immediateError).toContain('missing destination host operand');
    expect(sshEmpty.teaches).toBeDefined();

    // SSH to unknown/unresolved host
    const sshUnknown = PhasedExecutionEngine.createPlan('ssh 192.168.99.99', mockState, DEFAULT_CAPABILITIES);
    expect(sshUnknown.immediateError).toContain('Could not resolve hostname');
    expect(sshUnknown.teaches?.toLowerCase()).toContain('nmap host discovery first');

    // SSH to host with port 22 closed
    const sshClosed = PhasedExecutionEngine.createPlan('ssh 10.0.1.1', mockState, DEFAULT_CAPABILITIES);
    expect(sshClosed.immediateError).toContain('Connection refused');
    expect(sshClosed.teaches).toContain('port 22 (SSH) is closed or filtered');

    // Hashcat missing -m mode
    const hashcatNoMode = PhasedExecutionEngine.createPlan('hashcat hashes.txt words.txt', mockState, DEFAULT_CAPABILITIES);
    expect(hashcatNoMode.immediateError).toContain('Token length exception / No hashes loaded');
    expect(hashcatNoMode.teaches).toContain('hash-identify');

    // Hashcat missing wordlist operand
    const hashcatNoWordlist = PhasedExecutionEngine.createPlan('hashcat -m 1000 hashes.txt', mockState, DEFAULT_CAPABILITIES);
    expect(hashcatNoWordlist.immediateError).toContain('Missing operand');
  });

  // -------------------------------------------------------------------------
  // 3. Multi-Phase SSH Execution & Interactive Prompts
  // -------------------------------------------------------------------------
  it('executes SSH through all phases, prompts for host key, prompts for password, and establishes session', () => {
    const planned = PhasedExecutionEngine.createPlan('ssh operator@10.0.1.5', mockState, DEFAULT_CAPABILITIES, { teachMode: true });
    expect(planned.plan).toBeDefined();
    const plan = planned.plan!;

    expect(plan.phases.length).toBe(5);
    expect(plan.phases[0].id).toBe('ssh_resolve');
    expect(plan.phases[1].id).toBe('ssh_tcp_connect');
    expect(plan.phases[2].id).toBe('ssh_kex');
    expect(plan.phases[3].id).toBe('ssh_auth');
    expect(plan.phases[4].id).toBe('ssh_shell_init');

    const streamEvents: string[] = [];
    let promptReceived: any = null;

    const execution = PhasedExecutionEngine.startExecution(plan, {
      onStream: (line) => streamEvents.push(line),
      onPrompt: (p) => { promptReceived = p; }
    }, { teachMode: true });

    expect(execution.state).toBe('running');

    // Advance time through phase 0 (resolve)
    PhasedExecutionEngine.advanceTime(2.0, {
      onStream: (line) => streamEvents.push(line),
      onPrompt: (p) => { promptReceived = p; }
    });
    expect(execution.currentPhaseIndex).toBe(1);

    // Advance time through phase 1 (tcp connect)
    PhasedExecutionEngine.advanceTime(2.0, {
      onStream: (line) => streamEvents.push(line),
      onPrompt: (p) => { promptReceived = p; }
    });
    expect(execution.currentPhaseIndex).toBe(2);

    // Phase 2 is key exchange and has a prompt for unknown host
    expect(execution.state).toBe('awaiting_prompt');
    expect(promptReceived).toBeDefined();
    expect(promptReceived.kind).toBe('yesno');
    expect(promptReceived.text).toContain('Are you sure you want to continue connecting');

    // Submit 'yes' to host key prompt
    const promptRes = PhasedExecutionEngine.submitPromptResponse(execution.id, 'yes', {
      onStream: (line) => streamEvents.push(line)
    });
    expect(promptRes.success).toBe(true);
    expect(execution.state).toBe('running');
    expect(PhasedExecutionEngine.isHostInKnownHosts('10.0.1.5:22')).toBe(true);

    // Complete key exchange phase
    PhasedExecutionEngine.advanceTime(2.0, {
      onStream: (line) => streamEvents.push(line),
      onPrompt: (p) => { promptReceived = p; }
    });

    // Phase 3 is authentication password prompt
    expect(execution.currentPhaseIndex).toBe(3);
    expect(execution.state).toBe('awaiting_prompt');
    expect(promptReceived.kind).toBe('password');

    // Enter valid password
    const authRes = PhasedExecutionEngine.submitPromptResponse(execution.id, 'SuperSecretPass!', {
      onStream: (line) => streamEvents.push(line)
    });
    expect(authRes.success).toBe(true);
    expect(execution.state).toBe('running');

    // Complete authentication and shell init phases
    PhasedExecutionEngine.advanceTime(5.0, {
      onStream: (line) => streamEvents.push(line)
    });

    expect(execution.state).toBe('completed');
    expect(streamEvents.some((l) => l.includes('Pseudo-terminal (pty) allocated'))).toBe(true);
    expect(streamEvents.some((l) => l.includes('[TEACH MODE]:'))).toBe(true);
  });

  // -------------------------------------------------------------------------
  // 4. Ctrl+C Interruption & Partial Results Preservation
  // -------------------------------------------------------------------------
  it('supports Ctrl+C interruption and preserves partial results as evidence', () => {
    const planned = PhasedExecutionEngine.createPlan('nmap -sS -p- 10.0.1.5', mockState, DEFAULT_CAPABILITIES);
    expect(planned.plan).toBeDefined();
    const plan = planned.plan!;

    const streamEvents: string[] = [];
    const execution = PhasedExecutionEngine.startExecution(plan, {
      onStream: (line) => streamEvents.push(line)
    });

    // Advance through host discovery (Phase 0) into port scan (Phase 1)
    PhasedExecutionEngine.advanceTime(6.0, {
      onStream: (line) => streamEvents.push(line)
    });
    expect(execution.currentPhaseIndex).toBe(1);

    // Operator presses Ctrl+C mid-scan
    const cancelRes = PhasedExecutionEngine.cancelExecution(execution.id, {
      onStream: (line) => streamEvents.push(line)
    });

    expect(cancelRes.cancelled).toBe(true);
    expect(execution.state).toBe('cancelled');
    expect(cancelRes.partialResults).toContain('Discovered active hosts: 10.0.1.5');
    expect(streamEvents.some((l) => l.includes('^C [!] Command interrupted by operator'))).toBe(true);
    expect(streamEvents.some((l) => l.includes('[EVIDENCE CAPTURED]'))).toBe(true);
  });

  // -------------------------------------------------------------------------
  // 5. Ctrl+B Process Backgrounding
  // -------------------------------------------------------------------------
  it('supports Ctrl+B backgrounding without terminating the running phase', () => {
    const planned = PhasedExecutionEngine.createPlan('hashcat -m 1000 hashes.txt rockyou.txt', mockState, DEFAULT_CAPABILITIES);
    expect(planned.plan).toBeDefined();
    const plan = planned.plan!;

    const streamEvents: string[] = [];
    const execution = PhasedExecutionEngine.startExecution(plan, {
      onStream: (line) => streamEvents.push(line)
    });

    const bgSuccess = PhasedExecutionEngine.backgroundExecution(execution.id, {
      onStream: (line) => streamEvents.push(line)
    });

    expect(bgSuccess).toBe(true);
    expect(execution.isBackground).toBe(true);
    expect(streamEvents.some((l) => l.includes('[Ctrl+B] Process [hashcat] backgrounded'))).toBe(true);
  });

  // -------------------------------------------------------------------------
  // 6. Kerberoasting AD Pipeline
  // -------------------------------------------------------------------------
  it('executes GetUserSPNs.py pipeline and yields Kerberos ticket hash in Evidence', () => {
    const planned = PhasedExecutionEngine.createPlan('GetUserSPNs.py -request', mockState, DEFAULT_CAPABILITIES);
    expect(planned.plan).toBeDefined();
    const plan = planned.plan!;

    expect(plan.phases.some((p) => p.id === 'kerb_ldap_bind')).toBe(true);
    expect(plan.phases.some((p) => p.id === 'kerb_enum_spns')).toBe(true);
    expect(plan.phases.some((p) => p.id === 'kerb_tgs_request')).toBe(true);
    expect(plan.phases.some((p) => p.id === 'kerb_extract_hash')).toBe(true);

    const streamEvents: string[] = [];
    const execution = PhasedExecutionEngine.startExecution(plan, {
      onStream: (line) => streamEvents.push(line)
    });

    // Advance through entire pipeline
    PhasedExecutionEngine.advanceTime(20.0, {
      onStream: (line) => streamEvents.push(line)
    });

    expect(execution.state).toBe('completed');
    expect(streamEvents.some((l) => l.includes('$krb5tgs$23$'))).toBe(true);
  });
});
