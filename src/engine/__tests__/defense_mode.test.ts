// src/engine/__tests__/defense_mode.test.ts
// Comprehensive unit test suite for Dedicated Defense Mode (SOC Blue Team Incident Response)
// Tests: Scenario loading, enterprise host matrix status transitions, countermeasure execution,
// exfiltration progression & defeat conditions, containment victory condition, CommandRouter integration,
// and Operations Hub deployment routing.

import { describe, it, expect, beforeEach } from 'vitest';
import { useDefenseStore, PRESET_SCENARIOS } from '../../store/defenseStore';
import { useHacknetStore } from '../../store/hacknetStore';
import { useUIStore } from '../../store/uiStore';
import { CommandRouter } from '../commandRouter';
import { OracleSolver } from '../oracle';
import { JobsQueue } from '../rig/jobsQueue';
import type { OperationState, HostNode } from '../types';

describe('Dedicated Defense Mode — Store Scenarios & Host Topology Matrix', () => {
  beforeEach(() => {
    useDefenseStore.getState().resetScenario();
  });

  it('loads Scenario 1 (OPERATION NIGHTWATCH) with correct metadata and enterprise hosts', () => {
    useDefenseStore.getState().loadScenario('def_scenario_01');
    const scenario = useDefenseStore.getState().activeScenario;

    expect(scenario).not.toBeNull();
    expect(scenario?.id).toBe('def_scenario_01');
    expect(scenario?.title).toBe('OPERATION NIGHTWATCH // PERIMETER INTRUSION');
    expect(scenario?.client).toBe('Global Logistics Enclave');
    expect(scenario?.difficulty).toBe(2);
    expect(scenario?.threatLevel).toBe('elevated');
    expect(scenario?.timeLimitSeconds).toBe(300);
    expect(scenario?.exfiltrationRate).toBe(0.35);
    expect(scenario?.exfiltratedDataPercent).toBe(0);
    expect(scenario?.elapsedSeconds).toBe(0);
    expect(scenario?.status).toBe('active');
    expect(scenario?.mitigationScore).toBe(0);
    expect(scenario?.actionsTaken).toEqual([]);

    // Verify 5 enterprise hosts
    const hosts = scenario!.hosts;
    expect(Object.keys(hosts)).toEqual(['gateway', 'web_portal', 'jumpbox', 'dc01', 'vault_db']);
    expect(hosts.gateway.status).toBe('warning');
    expect(hosts.web_portal.status).toBe('breached');
    expect(hosts.jumpbox.status).toBe('warning');
    expect(hosts.dc01.status).toBe('warning');
    expect(hosts.vault_db.status).toBe('secure');

    // Verify 5 incidents
    expect(scenario?.incidents.length).toBe(5);
    expect(scenario?.incidents.every(i => !i.resolved)).toBe(true);
  });

  it('loads Scenario 2 (OPERATION AEGIS) with correct metadata and ransomware topology', () => {
    useDefenseStore.getState().loadScenario('def_scenario_02');
    const scenario = useDefenseStore.getState().activeScenario;

    expect(scenario).not.toBeNull();
    expect(scenario?.id).toBe('def_scenario_02');
    expect(scenario?.title).toBe('OPERATION AEGIS // RANSOMWARE OUTBREAK');
    expect(scenario?.client).toBe('St. Jude Healthcare Trust');
    expect(scenario?.difficulty).toBe(3);
    expect(scenario?.threatLevel).toBe('critical');
    expect(scenario?.timeLimitSeconds).toBe(240);
    expect(scenario?.exfiltrationRate).toBe(0.50);
    expect(scenario?.exfiltratedDataPercent).toBe(10);
    expect(scenario?.status).toBe('active');

    const hosts = scenario!.hosts;
    expect(hosts.gateway.status).toBe('secure');
    expect(hosts.web_portal.status).toBe('warning');
    expect(hosts.jumpbox.status).toBe('breached');
    expect(hosts.dc01.status).toBe('warning');
    expect(hosts.vault_db.status).toBe('breached');
  });

  it('defaults to def_scenario_01 if an invalid scenario id is passed', () => {
    useDefenseStore.getState().loadScenario('non_existent_id');
    const scenario = useDefenseStore.getState().activeScenario;

    expect(scenario).not.toBeNull();
    expect(scenario?.id).toBe('def_scenario_01');
  });

  it('deep-clones scenario data so store mutations do not mutate PRESET_SCENARIOS', () => {
    useDefenseStore.getState().loadScenario('def_scenario_01');
    useDefenseStore.getState().executeCountermeasure('isolate', 'jumpbox');

    expect(useDefenseStore.getState().activeScenario?.hosts.jumpbox.status).toBe('isolated');
    expect(PRESET_SCENARIOS.def_scenario_01.hosts.jumpbox.status).toBe('warning');
  });

  it('resets active scenario to null on resetScenario()', () => {
    useDefenseStore.getState().loadScenario('def_scenario_01');
    expect(useDefenseStore.getState().activeScenario).not.toBeNull();

    useDefenseStore.getState().resetScenario();
    expect(useDefenseStore.getState().activeScenario).toBeNull();
  });

  it('updates selectedHostId via selectHost()', () => {
    useDefenseStore.getState().loadScenario('def_scenario_01');
    expect(useDefenseStore.getState().selectedHostId).toBe('gateway');

    useDefenseStore.getState().selectHost('vault_db');
    expect(useDefenseStore.getState().selectedHostId).toBe('vault_db');
  });
});

describe('Dedicated Defense Mode — Host Matrix Status Transitions', () => {
  beforeEach(() => {
    useDefenseStore.getState().loadScenario('def_scenario_01');
  });

  it('transitions host to "isolated" when isolate countermeasure is executed', () => {
    const res = useDefenseStore.getState().executeCountermeasure('isolate', 'jumpbox');
    expect(res.success).toBe(true);
    expect(res.message).toContain('COUNTERMEASURE SUCCESSFUL');

    const host = useDefenseStore.getState().activeScenario?.hosts.jumpbox;
    expect(host?.status).toBe('isolated');
  });

  it('restores isolated host to "secure" via reconnectHost()', () => {
    useDefenseStore.getState().executeCountermeasure('isolate', 'jumpbox');
    expect(useDefenseStore.getState().activeScenario?.hosts.jumpbox.status).toBe('isolated');

    const reconRes = useDefenseStore.getState().reconnectHost('jumpbox');
    expect(reconRes.success).toBe(true);
    expect(reconRes.message).toContain('reconnected to internal network');

    const host = useDefenseStore.getState().activeScenario?.hosts.jumpbox;
    expect(host?.status).toBe('secure');
  });

  it('rejects reconnectHost() when host is not isolated', () => {
    const res = useDefenseStore.getState().reconnectHost('vault_db');
    expect(res.success).toBe(false);
    expect(res.message).toContain('is not isolated');
  });

  it('rejects reconnectHost() when host does not exist', () => {
    const res = useDefenseStore.getState().reconnectHost('unknown_host_xyz');
    expect(res.success).toBe(false);
    expect(res.message).toContain('not found');
  });

  it('rejects reconnectHost() when no scenario is active', () => {
    useDefenseStore.getState().resetScenario();
    const res = useDefenseStore.getState().reconnectHost('jumpbox');
    expect(res.success).toBe(false);
    expect(res.message).toBe('No active scenario');
  });

  it('transitions host from "breached" to "secure" when patched', () => {
    expect(useDefenseStore.getState().activeScenario?.hosts.web_portal.status).toBe('breached');

    const res = useDefenseStore.getState().executeCountermeasure('patch', 'cve_2024_sql');
    expect(res.success).toBe(true);

    const host = useDefenseStore.getState().activeScenario?.hosts.web_portal;
    expect(host?.status).toBe('secure');
  });

  it('transitions host from "warning" to "secure" when threat vector is neutralized', () => {
    expect(useDefenseStore.getState().activeScenario?.hosts.gateway.status).toBe('warning');

    const res = useDefenseStore.getState().executeCountermeasure('block', '198.51.100.44');
    expect(res.success).toBe(true);

    const host = useDefenseStore.getState().activeScenario?.hosts.gateway;
    expect(host?.status).toBe('secure');
  });

  it('resolves Scenario 2 (def_scenario_02) inc_03 via both "isolate jumpbox" and "isolate nursing_relay"', () => {
    useDefenseStore.getState().loadScenario('def_scenario_02');

    // Host card button sends host.id ("jumpbox")
    const resByHost = useDefenseStore.getState().executeCountermeasure('isolate', 'jumpbox');
    expect(resByHost.success).toBe(true);
    expect(useDefenseStore.getState().activeScenario?.hosts.jumpbox.status).toBe('isolated');
    expect(useDefenseStore.getState().activeScenario?.incidents.find(i => i.id === 'inc_03')?.resolved).toBe(true);

    // Reload Scenario 2 and verify targetIdentifier ("nursing_relay") also resolves inc_03
    useDefenseStore.getState().loadScenario('def_scenario_02');
    const resByTarget = useDefenseStore.getState().executeCountermeasure('isolate', 'nursing_relay');
    expect(resByTarget.success).toBe(true);
    expect(useDefenseStore.getState().activeScenario?.hosts.jumpbox.status).toBe('isolated');
    expect(useDefenseStore.getState().activeScenario?.incidents.find(i => i.id === 'inc_03')?.resolved).toBe(true);
  });

  it('does not resolve non-isolate incidents when running isolate with targetHost', () => {
    useDefenseStore.getState().loadScenario('def_scenario_02');
    // gateway has inc_01 with requiredAction 'block', not 'isolate'
    const res = useDefenseStore.getState().executeCountermeasure('isolate', 'gateway');
    expect(res.success).toBe(false);
    expect(useDefenseStore.getState().activeScenario?.incidents.find(i => i.id === 'inc_01')?.resolved).toBe(false);
  });
});

describe('Dedicated Defense Mode — Countermeasures Execution', () => {
  beforeEach(() => {
    useDefenseStore.getState().loadScenario('def_scenario_01');
  });

  it('handles ineffective countermeasure and logs to actionsTaken', () => {
    const res = useDefenseStore.getState().executeCountermeasure('block', '10.99.99.99');
    expect(res.success).toBe(false);
    expect(res.message).toContain('INEFFECTIVE COUNTERMEASURE');

    const actions = useDefenseStore.getState().activeScenario?.actionsTaken;
    expect(actions).toContain('[INEFFECTIVE] BLOCK -> 10.99.99.99');
  });

  it('rejects countermeasures when no scenario is staged', () => {
    useDefenseStore.getState().resetScenario();
    const res = useDefenseStore.getState().executeCountermeasure('block', '198.51.100.44');
    expect(res.success).toBe(false);
    expect(res.message).toBe('No active incident response engagement staged.');
  });

  it('normalizes target identifiers (case-insensitive and whitespace-trimmed)', () => {
    const res = useDefenseStore.getState().executeCountermeasure('patch', '  CVE_2024_SQL  ');
    expect(res.success).toBe(true);

    const incident = useDefenseStore.getState().activeScenario?.incidents.find(i => i.id === 'inc_02');
    expect(incident?.resolved).toBe(true);
  });

  it('awards 2500 mitigation points on successful countermeasure', () => {
    expect(useDefenseStore.getState().activeScenario?.mitigationScore).toBe(0);

    useDefenseStore.getState().executeCountermeasure('block', '198.51.100.44');
    expect(useDefenseStore.getState().activeScenario?.mitigationScore).toBe(2500);

    useDefenseStore.getState().executeCountermeasure('revoke', 'admin_operator');
    expect(useDefenseStore.getState().activeScenario?.mitigationScore).toBe(5000);
  });
});

describe('Dedicated Defense Mode — Adversary Exfiltration & Defeat Condition', () => {
  beforeEach(() => {
    useDefenseStore.getState().loadScenario('def_scenario_01');
  });

  it('increments elapsedSeconds and exfiltratedDataPercent on tick()', () => {
    // 5 unresolved incidents, so multiplier is 1.5x. Rate: 0.35 * 10s * 1.5 = 5.25% -> 5.3%
    useDefenseStore.getState().tick(10);
    const scenario = useDefenseStore.getState().activeScenario;

    expect(scenario?.elapsedSeconds).toBe(10);
    expect(scenario?.exfiltratedDataPercent).toBeCloseTo(5.3, 1);
  });

  it('escalates threat level to "critical" when exfiltration exceeds 70%', () => {
    // 5 unresolved threats, rate: 0.35 * 1.5 = 0.525% per second. In 140s: 73.5%
    useDefenseStore.getState().tick(140);
    const scenario = useDefenseStore.getState().activeScenario;

    expect(scenario?.exfiltratedDataPercent).toBeGreaterThan(70);
    expect(scenario?.threatLevel).toBe('critical');
  });

  it('triggers defeat (status: "failed", threatLevel: "compromised") when exfiltration reaches 100%', () => {
    // Advance tick by 200s (exfiltration reaches 100%)
    useDefenseStore.getState().tick(200);
    const scenario = useDefenseStore.getState().activeScenario;

    expect(scenario?.exfiltratedDataPercent).toBe(100);
    expect(scenario?.status).toBe('failed');
    expect(scenario?.threatLevel).toBe('compromised');
  });

  it('triggers defeat when time limit is exceeded', () => {
    // Scenario 1 timeLimitSeconds is 300
    useDefenseStore.getState().tick(305);
    const scenario = useDefenseStore.getState().activeScenario;

    expect(scenario?.status).toBe('failed');
    expect(scenario?.threatLevel).toBe('compromised');
  });

  it('does not increment or change state when tick() is called after failure', () => {
    useDefenseStore.getState().tick(310);
    expect(useDefenseStore.getState().activeScenario?.status).toBe('failed');

    const elapsed = useDefenseStore.getState().activeScenario?.elapsedSeconds;
    useDefenseStore.getState().tick(50);
    expect(useDefenseStore.getState().activeScenario?.elapsedSeconds).toBe(elapsed);
  });
});

describe('Dedicated Defense Mode — Victory Condition (Full Threat Containment)', () => {
  beforeEach(() => {
    useDefenseStore.getState().loadScenario('def_scenario_01');
  });

  it('achieves victory (status: "victory", threatLevel: "contained") when all threat vectors are neutralized', () => {
    // Resolve all 5 incidents: block, patch, isolate, revoke, kill
    useDefenseStore.getState().executeCountermeasure('block', '198.51.100.44');
    useDefenseStore.getState().executeCountermeasure('patch', 'cve_2024_sql');
    useDefenseStore.getState().executeCountermeasure('isolate', 'jumpbox');
    useDefenseStore.getState().executeCountermeasure('revoke', 'admin_operator');

    // 4 resolved, 1 remaining
    expect(useDefenseStore.getState().activeScenario?.status).toBe('active');

    // Resolve final threat vector (PID 4821)
    const finalRes = useDefenseStore.getState().executeCountermeasure('kill', '4821');

    expect(finalRes.success).toBe(true);
    expect(finalRes.message).toContain('All adversary ingress routes CONTAINED!');

    const scenario = useDefenseStore.getState().activeScenario;
    expect(scenario?.status).toBe('victory');
    expect(scenario?.threatLevel).toBe('contained');
    // 4 * 2500 + (2500 + 2500 bonus) = 15000 points
    expect(scenario?.mitigationScore).toBe(15000);
  });

  it('ignores tick() calls once scenario is in victory state', () => {
    // Rapidly neutralize all incidents
    useDefenseStore.getState().executeCountermeasure('block', '198.51.100.44');
    useDefenseStore.getState().executeCountermeasure('patch', 'cve_2024_sql');
    useDefenseStore.getState().executeCountermeasure('isolate', 'jumpbox');
    useDefenseStore.getState().executeCountermeasure('revoke', 'admin_operator');
    useDefenseStore.getState().executeCountermeasure('kill', '4821');

    expect(useDefenseStore.getState().activeScenario?.status).toBe('victory');
    const score = useDefenseStore.getState().activeScenario?.mitigationScore;

    useDefenseStore.getState().tick(100);
    expect(useDefenseStore.getState().activeScenario?.status).toBe('victory');
    expect(useDefenseStore.getState().activeScenario?.mitigationScore).toBe(score);
  });
});

describe('Dedicated Defense Mode — CommandRouter Defensive Integration', () => {
  let mockState: OperationState;

  beforeEach(() => {
    useDefenseStore.getState().loadScenario('def_scenario_01');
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

    mockState = {
      id: 'op_defense_test',
      profileId: 'operator_1',
      seed: 'SEED-DEFENSE',
      title: 'DEFENSE SIMULATION',
      clientName: 'Defense SOC',
      targetCompany: 'Enterprise SOC',
      industry: 'Defense',
      difficulty: 2,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: 600,
      activeHostId: 'host_workstation',
      currentDirectory: '/home',
      hosts: {
        host_workstation: workstation
      },
      facts: [],
      credentials: [],
      objectives: [],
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

  it('routes "block <ip>" to defenseStore and executes countermeasure', () => {
    const res = CommandRouter.execute('block 198.51.100.44', mockState, 'operator');
    expect(res.type).toBe('success');
    expect(res.output).toContain('COUNTERMEASURE SUCCESSFUL');

    const incident = useDefenseStore.getState().activeScenario?.incidents.find(i => i.id === 'inc_01');
    expect(incident?.resolved).toBe(true);
  });

  it('returns error when "block" is run without arguments', () => {
    const res = CommandRouter.execute('block', mockState, 'operator');
    expect(res.type).toBe('error');
    expect(res.output).toBe('Usage: block <ip_address>');
  });

  it('routes "isolate <host>" to defenseStore and isolates target host', () => {
    const res = CommandRouter.execute('isolate jumpbox', mockState, 'operator');
    expect(res.type).toBe('success');
    expect(res.output).toContain('COUNTERMEASURE SUCCESSFUL');

    expect(useDefenseStore.getState().activeScenario?.hosts.jumpbox.status).toBe('isolated');
  });

  it('routes "isolate jumpbox" in def_scenario_02 via CommandRouter and resolves inc_03', () => {
    useDefenseStore.getState().loadScenario('def_scenario_02');
    const res = CommandRouter.execute('isolate jumpbox', mockState, 'operator');
    expect(res.type).toBe('success');
    expect(res.output).toContain('COUNTERMEASURE SUCCESSFUL');

    expect(useDefenseStore.getState().activeScenario?.hosts.jumpbox.status).toBe('isolated');
    expect(useDefenseStore.getState().activeScenario?.incidents.find(i => i.id === 'inc_03')?.resolved).toBe(true);
  });

  it('returns error when "isolate" is run without arguments', () => {
    const res = CommandRouter.execute('isolate', mockState, 'operator');
    expect(res.type).toBe('error');
    expect(res.output).toBe('Usage: isolate <host_id_or_name>');
  });

  it('routes "reconnect <host>" to defenseStore and restores isolated host', () => {
    // Isolate first
    useDefenseStore.getState().executeCountermeasure('isolate', 'jumpbox');
    expect(useDefenseStore.getState().activeScenario?.hosts.jumpbox.status).toBe('isolated');

    const res = CommandRouter.execute('reconnect jumpbox', mockState, 'operator');
    expect(res.type).toBe('success');
    expect(res.output).toContain('reconnected to internal network');
    expect(useDefenseStore.getState().activeScenario?.hosts.jumpbox.status).toBe('secure');
  });

  it('returns error when "reconnect" is run without arguments', () => {
    const res = CommandRouter.execute('reconnect', mockState, 'operator');
    expect(res.type).toBe('error');
    expect(res.output).toBe('Usage: reconnect <host_id>');
  });

  it('routes "patch <cve>" to defenseStore and resolves vulnerability', () => {
    const res = CommandRouter.execute('patch cve_2024_sql', mockState, 'operator');
    expect(res.type).toBe('success');
    expect(res.output).toContain('COUNTERMEASURE SUCCESSFUL');

    expect(useDefenseStore.getState().activeScenario?.hosts.web_portal.status).toBe('secure');
  });

  it('returns error when "patch" is run without arguments', () => {
    const res = CommandRouter.execute('patch', mockState, 'operator');
    expect(res.type).toBe('error');
    expect(res.output).toBe('Usage: patch <cve_or_vulnerability_id>');
  });

  it('routes "revoke <user>" to defenseStore and revokes credential session', () => {
    const res = CommandRouter.execute('revoke admin_operator', mockState, 'operator');
    expect(res.type).toBe('success');
    expect(res.output).toContain('COUNTERMEASURE SUCCESSFUL');

    const incident = useDefenseStore.getState().activeScenario?.incidents.find(i => i.id === 'inc_04');
    expect(incident?.resolved).toBe(true);
  });

  it('returns error when "revoke" is run without arguments', () => {
    const res = CommandRouter.execute('revoke', mockState, 'operator');
    expect(res.type).toBe('error');
    expect(res.output).toBe('Usage: revoke <username_or_account>');
  });

  it('routes "kill <pid>" to defenseStore when neither JobsQueue nor Hacknet claims the PID', () => {
    // In def_scenario_01, inc_05 targets rogue process PID 4821
    const res = CommandRouter.execute('kill 4821', mockState, 'operator');
    expect(res.type).toBe('success');
    expect(res.output).toContain('COUNTERMEASURE SUCCESSFUL');

    const incident = useDefenseStore.getState().activeScenario?.incidents.find(i => i.id === 'inc_05');
    expect(incident?.resolved).toBe(true);
  });

  it('prioritizes JobsQueue over defenseStore if a matching job ID exists', () => {
    // Add a job to JobsQueue
    const { job } = JobsQueue.addJob({
      kind: 'scan',
      title: 'Background Wordlist Probe',
      commandLine: 'probe',
      simDuration: 60,
      target: '10.0.1.25'
    });

    const res = CommandRouter.execute(`kill ${job.id}`, mockState, 'operator');
    expect(res.type).toBe('system');
    expect(res.output).toContain(`Terminated compute job [${job.id}]`);
  });

  it('prioritizes Hacknet process termination over defenseStore if a numeric Hacknet PID matches', () => {
    // Start Hacknet process with PID 101
    useHacknetStore.getState().startProcess('SSHcrack.exe', 150, 5000);
    const proc = useHacknetStore.getState().activeProcesses[0];
    expect(proc).toBeDefined();

    const res = CommandRouter.execute(`kill ${proc.pid}`, mockState, 'operator');
    expect(res.type).toBe('system');
    expect(res.output).toContain(`Terminated process SSHcrack.exe [PID ${proc.pid}]. 150MB RAM freed.`);
  });

  it('returns error for "kill" when target PID is unknown everywhere', () => {
    const res = CommandRouter.execute('kill 99999', mockState, 'operator');
    expect(res.type).toBe('error');
    expect(res.output).toBe('[-] kill: Job or process "99999" not found or already finished.');
  });
});

describe('Dedicated Defense Mode — Operations Hub Integration', () => {
  beforeEach(() => {
    useUIStore.getState().setScreen('hub');
    useDefenseStore.getState().resetScenario();
  });

  it('contains preset defense scenarios in PRESET_SCENARIOS ready for Hub mapping', () => {
    const scenarios = Object.values(PRESET_SCENARIOS);
    expect(scenarios.length).toBe(3);

    const s1 = PRESET_SCENARIOS.def_scenario_01;
    expect(s1.id).toBe('def_scenario_01');
    expect(s1.difficulty).toBe(2);
    expect(s1.incidents.length).toBe(5);

    const s2 = PRESET_SCENARIOS.def_scenario_02;
    expect(s2.id).toBe('def_scenario_02');
    expect(s2.difficulty).toBe(3);
    expect(s2.incidents.length).toBe(5);

    const s3 = PRESET_SCENARIOS.def_scenario_03_harborview;
    expect(s3).toBeDefined();
    expect(s3.id).toBe('def_scenario_03_harborview');
    expect(s3.title).toContain('HARBOR');
  });

  it('routes deployment of defense scenario directly to defense console screen', () => {
    expect(useUIStore.getState().currentScreen).toBe('hub');

    // Simulate deploy action triggered from HubScreen for defense category
    const missionId = 'def_scenario_02';
    useDefenseStore.getState().loadScenario(missionId);
    useUIStore.getState().setScreen('defense');

    expect(useUIStore.getState().currentScreen).toBe('defense');
    expect(useDefenseStore.getState().activeScenario?.id).toBe('def_scenario_02');
    expect(useDefenseStore.getState().activeScenario?.status).toBe('active');
  });
});

describe('Dedicated Defense Mode — Blue Lab CLI Investigation, MITRE Explanations & Walkthrough', () => {
  const dummyOpState: OperationState = {
    id: 'op_blue_cli',
    profileId: 'operator_1',
    seed: 'SEED-BLUE',
    title: 'BLUE LAB CLI TEST',
    clientName: 'Defense SOC',
    targetCompany: 'Enterprise SOC',
    industry: 'Defense',
    difficulty: 2,
    status: 'active',
    startedAt: new Date().toISOString(),
    elapsedSeconds: 0,
    parTimeSeconds: 600,
    activeHostId: 'host_workstation',
    currentDirectory: '/home/operator',
    hosts: {
      host_workstation: {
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
      }
    },
    facts: [],
    credentials: [],
    objectives: [],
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
    }
  };

  beforeEach(() => {
    useDefenseStore.setState({ lastCompletedScenario: null });
    useDefenseStore.getState().loadScenario('def_scenario_01');
  });

  it('populates realistic logs and process tables on all hosts in both scenarios', () => {
    for (const scenarioId of ['def_scenario_01', 'def_scenario_02']) {
      useDefenseStore.getState().loadScenario(scenarioId);
      const scenario = useDefenseStore.getState().activeScenario!;
      for (const host of Object.values(scenario.hosts)) {
        expect(host.logs.length).toBeGreaterThanOrEqual(2);
        expect(host.processes.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('inspects host logs via inspectLogs() and CommandRouter "logs <host>"', () => {
    const storeRes = useDefenseStore.getState().inspectLogs('gateway');
    expect(storeRes.success).toBe(true);
    expect(storeRes.message).toContain('198.51.100.44');

    const ipRes = CommandRouter.execute('logs 10.0.1.10', dummyOpState, 'operator');
    expect(ipRes.type).toBe('output');
    expect(ipRes.output).toContain('cve_2024_sql');
  });

  it('inspects host process tables via inspectProcesses() and CommandRouter "ps <host>" without breaking Red Lab "ps aux"', () => {
    const storeRes = useDefenseStore.getState().inspectProcesses('vault_db');
    expect(storeRes.success).toBe(true);
    expect(storeRes.message).toContain('4821');
    expect(storeRes.message).toContain('/tmp/.exfil_stage');

    const routerDefRes = CommandRouter.execute('ps vault_db', dummyOpState, 'operator');
    expect(routerDefRes.type).toBe('output');
    expect(routerDefRes.output).toContain('4821');

    const routerLinuxRes = CommandRouter.execute('ps aux', dummyOpState, 'operator');
    expect(routerLinuxRes.type).toBe('output');
    expect(routerLinuxRes.output).toContain('/sbin/init');
  });

  it('inspects incident dossiers via inspectIncident() and CommandRouter "inspect <id>"', () => {
    const res = CommandRouter.execute('inspect inc_02', dummyOpState, 'operator');
    expect(res.type).toBe('output');
    expect(res.output).toContain('INCIDENT DOSSIER // INC_02');
    expect(res.output).toContain('web_portal');
    expect(res.output).toContain('logs web_portal');
  });

  it('returns MITRE D3FEND / CWE Blue Hat mitigation explanations on successful countermeasures', () => {
    const res = useDefenseStore.getState().executeCountermeasure('block', '198.51.100.44');
    expect(res.success).toBe(true);
    expect(res.message).toContain('[BLUE HAT MITIGATION]:');
    expect(res.message).toContain('MITRE D3FEND');
  });

  it('tracks walkthroughAssisted and preserves lastCompletedScenario after resetScenario()', () => {
    useDefenseStore.getState().markWalkthroughAssisted();
    expect(useDefenseStore.getState().activeScenario?.walkthroughAssisted).toBe(true);

    // Resolve all 5 incidents to reach victory
    useDefenseStore.getState().executeCountermeasure('block', '198.51.100.44');
    useDefenseStore.getState().executeCountermeasure('patch', 'cve_2024_sql');
    useDefenseStore.getState().executeCountermeasure('isolate', 'jumpbox');
    useDefenseStore.getState().executeCountermeasure('revoke', 'admin_operator');
    useDefenseStore.getState().executeCountermeasure('kill', '4821');

    expect(useDefenseStore.getState().activeScenario?.status).toBe('victory');
    expect(useDefenseStore.getState().lastCompletedScenario?.status).toBe('victory');
    expect(useDefenseStore.getState().lastCompletedScenario?.walkthroughAssisted).toBe(true);

    useDefenseStore.getState().resetScenario();
    expect(useDefenseStore.getState().activeScenario).toBeNull();
    expect(useDefenseStore.getState().lastCompletedScenario?.id).toBe('def_scenario_01');
    expect(useDefenseStore.getState().lastCompletedScenario?.walkthroughAssisted).toBe(true);
  });

  it('builds ordered investigation + containment steps via OracleSolver.buildBlueWalkthroughSteps()', () => {
    const scenario = useDefenseStore.getState().activeScenario!;
    const steps = OracleSolver.buildBlueWalkthroughSteps(scenario);
    expect(steps.length).toBe(10); // 5 investigation + 5 containment steps
    expect(steps[0].command).toBe('logs gateway');
    expect(steps[1].command).toBe('block 198.51.100.44');
    expect(steps.some(s => s.command === 'ps vault_db')).toBe(true);
    expect(steps.some(s => s.command === 'kill 4821')).toBe(true);
    expect(steps.every(s => s.whatWasExpected && s.reasoning && s.mitreConcept && s.whyItWorked)).toBe(true);
  });
});
