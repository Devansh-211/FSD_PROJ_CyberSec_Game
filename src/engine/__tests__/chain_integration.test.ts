// src/engine/__tests__/chain_integration.test.ts
// End-to-End Chain Integration Test: Command -> EventBus -> Store Update -> Pipeline

import { describe, it, expect, beforeEach } from 'vitest';
import { CommandRouter } from '../commandRouter';
import { eventBus } from '../eventBus';
import { useGameStore } from '../../store/gameStore';
import { TutorialEngine } from '../tutorial/tutorialEngine';
import type { OperationState } from '../types';

describe('Chain Integration Test: Action -> CommandRouter -> EventBus -> Store', () => {
  let mockOp: OperationState;

  beforeEach(() => {
    TutorialEngine.setLessonIndex(0);
    mockOp = {
      id: 'op_test_chain',
      profileId: 'prof_test',
      seed: 'CHAIN_TEST_SEED',
      title: 'OPERATION FIRST LIGHT // TEST',
      clientName: 'Test Corp',
      targetCompany: 'Omega Corporation',
      industry: 'Logistics',
      difficulty: 1,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      parTimeSeconds: 600,
      activeHostId: 'host_workstation',
      currentDirectory: '/home/operator',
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
            'readme.txt': 'Target Scope: 10.0.1.25\nAuthorized Objectives: Port scan',
            'notes.txt': 'operator:Summer2024!',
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
            { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9', state: 'open' },
            { port: 80, protocol: 'tcp', name: 'http', version: 'nginx/1.18', state: 'open' }
          ],
          files: {
            '/root/flag.txt': 'PHANTOM{first_light_chain_verified_2026}'
          }
        }
      },
      facts: [],
      credentials: [
        {
          id: 'cred_omega_operator',
          username: 'operator',
          hash: '$6$salt$abc',
          hashType: 'sha256',
          isCracked: false,
          hostId: 'host_omega',
          role: 'user',
        }
      ],
      objectives: [
        {
          id: 'obj_recon_perimeter',
          description: 'Perform port scan on public perimeter target (10.0.1.25)',
          isCompleted: false,
          isCrownJewel: false,
          category: 'recon',
          xpReward: 100,
          creditReward: 150,
        },
        {
          id: 'obj_crown',
          description: 'Exfiltrate crown jewel proof flag',
          isCompleted: false,
          isCrownJewel: true,
          category: 'exfil',
          xpReward: 300,
          creditReward: 500,
        }
      ],
      detection: {
        network: 5,
        host: 0,
        identity: 0,
        web: 0,
        email: 0,
        overall: 5,
        tier: 'green',
        burnedAssets: [],
        socFeed: [],
      }
    };
    useGameStore.setState({ activeOperation: mockOp });
  });

  it('wires nmap command to fact discovery and objective completion', () => {
    let emittedFact: any = null;
    let emittedObj: any = null;

    const unsubFact = eventBus.on('FACT_DISCOVERED', (e) => {
      emittedFact = e.fact;
    });

    const unsubObj = eventBus.on('OBJECTIVE_COMPLETED', (e) => {
      emittedObj = e.objectiveId;
    });

    const result = CommandRouter.execute('nmap 10.0.1.25', mockOp, 'operator');
    expect(result.type).toBe('success');
    expect(result.output).toContain('22/tcp');

    if (result.events?.fact) {
      useGameStore.getState().discoverFact(result.events.fact);
    }
    if (result.events?.completeObjectiveId) {
      useGameStore.getState().completeObjective(result.events.completeObjectiveId);
    }

    expect(emittedFact).not.toBeNull();
    expect(emittedFact.label).toContain('Listening Ports');
    expect(emittedObj).toBe('obj_recon_perimeter');

    const updatedOp = useGameStore.getState().activeOperation;
    expect(updatedOp?.facts.some(f => f.key.includes('ports_'))).toBe(true);
    expect(updatedOp?.objectives.find(o => o.id === 'obj_recon_perimeter')?.isCompleted).toBe(true);

    unsubFact();
    unsubObj();
  });

  it('wires ssh command to host compromise and credential access', () => {
    let hostCompromisedEvent: any = null;

    const unsub = eventBus.on('HOST_COMPROMISED', (e) => {
      hostCompromisedEvent = e;
    });

    const result = CommandRouter.execute('ssh operator@10.0.1.25', mockOp, 'operator');
    expect(result.type).toBe('success');
    expect(result.output).toContain('AUTHENTICATED VIA HARVESTED CREDENTIALS');

    if (result.events?.compromiseHostId && result.events?.compromiseLevel) {
      useGameStore.getState().compromiseHost(result.events.compromiseHostId, result.events.compromiseLevel);
    }

    expect(hostCompromisedEvent).not.toBeNull();
    expect(hostCompromisedEvent.hostId).toBe('host_omega');
    expect(hostCompromisedEvent.level).toBe('user');

    const updatedHost = useGameStore.getState().activeOperation?.hosts['host_omega'];
    expect(updatedHost?.status).toBe('compromised');
    expect(updatedHost?.compromiseLevel).toBe('user');

    unsub();
  });

  it('evaluates commands sequentially through TutorialEngine', () => {
    expect(TutorialEngine.getCurrentLesson().id).toBe('ls_look_around');

    const res1 = TutorialEngine.evaluateCommand('ls');
    expect(res1.isMatch).toBe(true);
    expect(res1.lessonCompleted?.id).toBe('ls_look_around');
    expect(TutorialEngine.getCurrentLesson().id).toBe('cat_read_note');

    const res2 = TutorialEngine.evaluateCommand('cat readme.txt');
    expect(res2.isMatch).toBe(true);
    expect(res2.lessonCompleted?.id).toBe('cat_read_note');
    expect(TutorialEngine.getCurrentLesson().id).toBe('nmap_knock_door');

    const res3 = TutorialEngine.evaluateCommand('nmap 10.0.1.25');
    expect(res3.isMatch).toBe(true);
    expect(res3.lessonCompleted?.id).toBe('nmap_knock_door');
    expect(TutorialEngine.getCurrentLesson().id).toBe('ports_what_doors_mean');

    // Lesson 4 with nc port verification
    const res4 = TutorialEngine.evaluateCommand('nc -zv 10.0.1.25 22');
    expect(res4.isMatch).toBe(true);
    expect(res4.lessonCompleted?.id).toBe('ports_what_doors_mean');
    expect(TutorialEngine.getCurrentLesson().id).toBe('grep_search_keys');
  });

  it('wires nc probe to service banner connectivity detection', () => {
    const ncRes = CommandRouter.execute('nc -zv 10.0.1.25 22', mockOp, 'operator');
    expect(ncRes.type).toBe('success');
    expect(ncRes.output).toContain('Connection to 10.0.1.25 22 port [tcp/*] succeeded!');

    const ncFail = CommandRouter.execute('nc -zv 10.0.1.25 9999', mockOp, 'operator');
    expect(ncFail.type).toBe('error');
    expect(ncFail.output).toContain('Connection refused');
  });
});
