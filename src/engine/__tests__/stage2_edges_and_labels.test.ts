// src/engine/__tests__/stage2_edges_and_labels.test.ts
// Stage 2 Gate: Edge Derivation, Fog of War, and Label Collision Avoidance
import { describe, it, expect } from 'vitest';
import { deriveGraphEdges, DerivedEdge } from '../../components/network/edgeDerivation';
import { computeSwimlaneLayout } from '../../components/network/graphLayout';
import { HostNode, ADEdge } from '../types';

describe('Stage 2 Gate: Edge Derivation & Label Placement Engine', () => {
  // Common baseline hosts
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

  it('Fixture 1 (fresh start): derives session from rig to perimeter gateway only', () => {
    const hosts: Record<string, HostNode> = {
      host_workstation: workstation,
      host_gateway: gateway,
    };

    const res = deriveGraphEdges(hosts, []);
    expect(res.edges).toHaveLength(1);
    expect(res.edges[0].id).toBe('edge_session_workstation_gateway');
    expect(res.edges[0].source).toBe('host_workstation');
    expect(res.edges[0].target).toBe('host_gateway');
    expect(res.edges[0].type).toBe('Session');
  });

  it('Fixture 2 (after scan): derives pivot tunnel when app-srv is discovered', () => {
    const hosts: Record<string, HostNode> = {
      host_workstation: workstation,
      host_gateway: { ...gateway, status: 'reconned' },
      host_app: appSrv,
    };

    const res = deriveGraphEdges(hosts, []);
    expect(res.edges).toHaveLength(2);
    const edgeTypes = res.edges.map(e => e.type);
    expect(edgeTypes).toContain('Session');
    expect(edgeTypes).toContain('Pivot');

    const pivotEdge = res.edges.find(e => e.type === 'Pivot')!;
    expect(pivotEdge.source).toBe('host_gateway');
    expect(pivotEdge.target).toBe('host_app');
  });

  it('Fixture 3 (after pivot): includes interactive session on pivoted target', () => {
    const hosts: Record<string, HostNode> = {
      host_workstation: workstation,
      host_gateway: { ...gateway, compromiseLevel: 'user', isPivoted: true },
      host_app: appSrv,
    };

    const res = deriveGraphEdges(hosts, [], { activeHostId: 'host_gateway' });
    const sessionEdges = res.edges.filter(e => e.type === 'Session');
    expect(sessionEdges.length).toBeGreaterThanOrEqual(1);
  });

  it('Fixture 4 (after compromise): derives full topology chain to crown jewel', () => {
    const hosts: Record<string, HostNode> = {
      host_workstation: workstation,
      host_gateway: { ...gateway, compromiseLevel: 'user', isPivoted: true },
      host_app: { ...appSrv, compromiseLevel: 'root', isPivoted: true },
      host_crown: crownVault,
    };

    const res = deriveGraphEdges(hosts, []);
    const pivotEdges = res.edges.filter(e => e.type === 'Pivot');
    expect(pivotEdges).toHaveLength(2);

    expect(pivotEdges.find(e => e.source === 'host_gateway' && e.target === 'host_app')).toBeDefined();
    expect(pivotEdges.find(e => e.source === 'host_app' && e.target === 'host_crown')).toBeDefined();
  });

  it('Fixture 5 (ACL discovered): correctly separates parallel edges and staggers labels', () => {
    const hosts: Record<string, HostNode> = {
      host_workstation: workstation,
      host_gateway: gateway,
      host_app: appSrv,
      host_crown: crownVault,
    };

    const adEdges: ADEdge[] = [
      {
        id: 'ad_adminto_app_crown',
        source: 'host_app',
        target: 'host_crown',
        type: 'AdminTo',
        label: 'AdminTo',
      },
      {
        id: 'ad_has_session_gw_app',
        source: 'host_gateway',
        target: 'host_app',
        type: 'HasSession',
        label: 'HasSession',
      },
    ];

    const res = deriveGraphEdges(hosts, adEdges);

    // Between host_app and host_crown, we now have BOTH Pivot AND AdminTo!
    const appToCrown = res.edges.filter(e => e.source === 'host_app' && e.target === 'host_crown');
    expect(appToCrown).toHaveLength(2);

    // Assert that parallel edges have distinct curve offsets and staggered label fractions
    expect(appToCrown[0].curveOffset).not.toEqual(appToCrown[1].curveOffset);
    expect(appToCrown[0].labelFraction).not.toEqual(appToCrown[1].labelFraction);
    expect(appToCrown[0].labelFraction).toBe(0.35);
    expect(appToCrown[1].labelFraction).toBe(0.65);
  });

  it('guarantees no self-loops, no dangling edges, and no duplicate IDs', () => {
    const hosts: Record<string, HostNode> = {
      host_workstation: workstation,
      host_gateway: gateway,
      host_app: appSrv,
      host_crown: crownVault,
    };

    // Attempt to pass invalid self-loop and dangling edge
    const dirtyEdges: ADEdge[] = [
      { id: 'self_loop_1', source: 'host_app', target: 'host_app', type: 'HasSession' },
      { id: 'dangling_1', source: 'host_app', target: 'non_existent_host', type: 'AdminTo' },
      { id: 'dup_id_1', source: 'host_app', target: 'host_crown', type: 'AdminTo' },
      { id: 'dup_id_1', source: 'host_app', target: 'host_crown', type: 'AdminTo' }, // Duplicate ID!
    ];

    const res = deriveGraphEdges(hosts, dirtyEdges);

    // Assert zero self loops
    res.edges.forEach(e => {
      expect(e.source).not.toBe(e.target);
      expect(hosts[e.source]).toBeDefined();
      expect(hosts[e.target]).toBeDefined();
    });

    // Assert zero duplicate IDs
    const idSet = new Set(res.edges.map(e => e.id));
    expect(idSet.size).toBe(res.edges.length);
  });

  it('proves edge label bounding boxes do not collide with each other or node cards', () => {
    const hosts: Record<string, HostNode> = {
      host_workstation: workstation,
      host_gateway: gateway,
      host_app: appSrv,
      host_crown: crownVault,
    };

    const adEdges: ADEdge[] = [
      { id: 'ad_adminto_app_crown', source: 'host_app', target: 'host_crown', type: 'AdminTo', label: 'AdminTo' },
    ];

    const layout = computeSwimlaneLayout(hosts);
    const { edges } = deriveGraphEdges(hosts, adEdges);

    // Estimate label boxes (width ~60px, height ~18px)
    const LABEL_W = 60;
    const LABEL_H = 18;

    const labelBoxes = edges.map(edge => {
      const src = layout.positions[edge.source];
      const tgt = layout.positions[edge.target];

      const sourceRightX = src.x + src.width;
      const sourceY = src.y + src.height / 2;
      const targetLeftX = tgt.x;
      const targetY = tgt.y + tgt.height / 2;

      const labelX = sourceRightX + (targetLeftX - sourceRightX) * edge.labelFraction;
      const centerY = (sourceY + targetY) / 2;
      const labelY = centerY + (edge.curveOffset !== 0 ? edge.curveOffset * 0.75 : -14);

      return {
        edgeId: edge.id,
        left: labelX - LABEL_W / 2,
        right: labelX + LABEL_W / 2,
        top: labelY - LABEL_H / 2,
        bottom: labelY + LABEL_H / 2,
      };
    });

    // 1. Assert no label overlaps another label
    for (let i = 0; i < labelBoxes.length; i++) {
      for (let j = i + 1; j < labelBoxes.length; j++) {
        const a = labelBoxes[i];
        const b = labelBoxes[j];
        const overlapX = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const overlapY = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        expect(overlapX > 0 && overlapY > 0).toBe(false);
      }
    }

    // 2. Assert no label overlaps any node card
    Object.entries(layout.positions).forEach(([nodeId, pos]) => {
      const nodeBox = {
        left: pos.x,
        right: pos.x + pos.width,
        top: pos.y,
        bottom: pos.y + pos.height,
      };

      labelBoxes.forEach(label => {
        const overlapX = Math.max(0, Math.min(label.right, nodeBox.right) - Math.max(label.left, nodeBox.left));
        const overlapY = Math.max(0, Math.min(label.bottom, nodeBox.bottom) - Math.max(label.top, nodeBox.top));
        expect(overlapX > 0 && overlapY > 0).toBe(false);
      });
    });
  });
});
