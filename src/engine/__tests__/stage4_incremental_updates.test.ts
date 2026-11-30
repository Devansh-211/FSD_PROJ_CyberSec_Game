// src/engine/__tests__/stage4_incremental_updates.test.ts
// Stage 4 Gate: Incremental Updates Stability Test
import { describe, it, expect } from 'vitest';
import { computeSwimlaneLayout } from '../../components/network/graphLayout';
import { HostNode } from '../types';

describe('Stage 4 Gate: Incremental Network Updates & Position Stability', () => {
  const workstation: HostNode = {
    id: 'host_workstation',
    hostname: 'workstation.local',
    ip: '10.0.0.5',
    os: 'Linux',
    subnet: '10.0.0.0/24',
    status: 'compromised',
    compromiseLevel: 'user',
    isPivoted: false,
    services: [],
    files: {},
  };

  const gateway: HostNode = {
    id: 'host_gateway',
    hostname: 'gateway.ironpoint.corp',
    ip: '10.0.1.1',
    os: 'Linux',
    subnet: '10.0.1.0/24',
    status: 'discovered',
    compromiseLevel: 'none',
    isPivoted: false,
    services: [{ port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH', state: 'open' }],
    files: {},
  };

  const appSrv: HostNode = {
    id: 'host_app',
    hostname: 'app-srv.ironpoint.corp',
    ip: '10.0.2.10',
    os: 'Linux',
    subnet: '10.0.2.0/24',
    status: 'discovered',
    compromiseLevel: 'none',
    isPivoted: false,
    pivotSourceId: 'host_gateway',
    services: [{ port: 8080, protocol: 'tcp', name: 'http', version: 'NodeJS', state: 'open' }],
    files: {},
  };

  const crownVault: HostNode = {
    id: 'host_crown',
    hostname: 'db-secure.ironpoint.corp',
    ip: '10.0.3.50',
    os: 'Linux',
    subnet: '10.0.3.0/24',
    status: 'discovered',
    compromiseLevel: 'none',
    isPivoted: false,
    pivotSourceId: 'host_app',
    isCrownJewel: true,
    services: [{ port: 5432, protocol: 'tcp', name: 'postgresql', version: '15.2', state: 'open' }],
    files: {},
  };

  it('keeps existing node positions identical across progressive mission phases', () => {
    // Phase 1: Initial state (Workstation + Gateway)
    const state1 = {
      host_workstation: workstation,
      host_gateway: gateway,
    };
    const layout1 = computeSwimlaneLayout(state1);
    const wsPos1 = layout1.positions['host_workstation'];
    const gwPos1 = layout1.positions['host_gateway'];

    expect(wsPos1).toBeDefined();
    expect(gwPos1).toBeDefined();

    // Phase 2: Gateway scanned & app-srv discovered
    const state2 = {
      ...state1,
      host_gateway: { ...gateway, status: 'reconned' as const },
      host_app: appSrv,
    };
    const layout2 = computeSwimlaneLayout(state2);
    const wsPos2 = layout2.positions['host_workstation'];
    const gwPos2 = layout2.positions['host_gateway'];
    const appPos2 = layout2.positions['host_app'];

    // Assert existing nodes stay where they are
    expect(wsPos2.x).toBe(wsPos1.x);
    expect(wsPos2.y).toBe(wsPos1.y);
    expect(gwPos2.x).toBe(gwPos1.x);
    expect(gwPos2.y).toBe(gwPos1.y);
    expect(appPos2).toBeDefined();

    // Phase 3: Gateway pivoted & app-srv compromised
    const state3 = {
      ...state2,
      host_gateway: { ...gateway, compromiseLevel: 'user' as const, isPivoted: true },
      host_app: { ...appSrv, compromiseLevel: 'root' as const, isPivoted: true },
    };
    const layout3 = computeSwimlaneLayout(state3);

    // Positions must not jump when host statuses or compromise levels change
    expect(layout3.positions['host_workstation'].x).toBe(wsPos1.x);
    expect(layout3.positions['host_workstation'].y).toBe(wsPos1.y);
    expect(layout3.positions['host_gateway'].x).toBe(gwPos1.x);
    expect(layout3.positions['host_gateway'].y).toBe(gwPos1.y);
    expect(layout3.positions['host_app'].x).toBe(appPos2.x);
    expect(layout3.positions['host_app'].y).toBe(appPos2.y);

    // Phase 4: Crown jewel discovered
    const state4 = {
      ...state3,
      host_crown: crownVault,
    };
    const layout4 = computeSwimlaneLayout(state4);

    expect(layout4.positions['host_workstation'].x).toBe(wsPos1.x);
    expect(layout4.positions['host_workstation'].y).toBe(wsPos1.y);
    expect(layout4.positions['host_gateway'].x).toBe(gwPos1.x);
    expect(layout4.positions['host_gateway'].y).toBe(gwPos1.y);
    expect(layout4.positions['host_app'].x).toBe(appPos2.x);
    expect(layout4.positions['host_app'].y).toBe(appPos2.y);
    expect(layout4.positions['host_crown']).toBeDefined();

    // Assert zero overlaps across all progressive steps
    expect(layout1.overlapCount).toBe(0);
    expect(layout2.overlapCount).toBe(0);
    expect(layout3.overlapCount).toBe(0);
    expect(layout4.overlapCount).toBe(0);
  });
});
