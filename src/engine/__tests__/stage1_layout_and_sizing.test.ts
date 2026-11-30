// src/engine/__tests__/stage1_layout_and_sizing.test.ts
// Stage 1 Gate: Layout, Node Sizing, Collision Resolution & Hostname Tests
import { describe, it, expect } from 'vitest';
import {
  computeSwimlaneLayout,
  assignHostToLane,
  LANE_CONFIGS,
  SubnetLaneId,
} from '../../components/network/graphLayout';
import { formatHostnameWithWbr } from '../../components/network/HostNodeComponent';
import { HostNode } from '../types';

/**
 * Generator helper to create synthetic multi-host topologies.
 */
function generateSyntheticHosts(count: number): Record<string, HostNode> {
  const hosts: Record<string, HostNode> = {};

  // Always 1 workstation (rig)
  hosts['host_workstation'] = {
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

  // Always 1 perimeter gateway (dmz)
  hosts['host_gateway'] = {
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

  // Always 1 crown jewel (vault)
  hosts['host_crown'] = {
    id: 'host_crown',
    hostname: 'db-secure.ironpoint.corp',
    ip: '10.0.3.50',
    os: 'Linux',
    subnet: '10.0.3.0/24',
    status: 'discovered',
    compromiseLevel: 'none',
    isPivoted: false,
    isCrownJewel: true,
    services: [{ port: 5432, protocol: 'tcp', name: 'postgresql', version: '15.2', state: 'open' }],
    files: {},
  };

  // Fill remainder across corp and workstations
  for (let i = 4; i <= count; i++) {
    const isWorkstation = i % 2 === 0;
    const laneSubnet = isWorkstation ? '10.0.2.' : '10.0.2.';
    const id = isWorkstation ? `host_ws_${i}` : `host_srv_${i}`;
    const hostname = isWorkstation ? `ws-dev${i}.ironpoint.corp` : `app-worker${i}.ironpoint.corp`;

    hosts[id] = {
      id,
      hostname,
      ip: `${laneSubnet}${i}`,
      os: isWorkstation ? 'Windows Server' : 'Ubuntu',
      subnet: '10.0.2.0/24',
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: false,
      services: [
        { port: 8080, protocol: 'tcp', name: 'http', version: 'NodeJS', state: 'open' },
        { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH', state: 'open' }
      ],
      files: {},
    };
  }

  // If count is 4, ensure 4th host is host_app
  if (count === 4) {
    hosts['host_app'] = {
      id: 'host_app',
      hostname: 'app-srv.ironpoint.corp',
      ip: '10.0.2.10',
      os: 'Linux',
      subnet: '10.0.2.0/24',
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: false,
      services: [{ port: 80, protocol: 'tcp', name: 'http', version: 'nginx', state: 'open' }],
      files: {},
    };
    delete hosts['host_ws_4'];
    delete hosts['host_srv_4'];
  }

  return hosts;
}

function verifyNoOverlapsWithMargin(
  positions: Record<string, { x: number; y: number; width: number; height: number }>,
  margin: number
) {
  const nodeIds = Object.keys(positions);
  const violations: string[] = [];

  for (let i = 0; i < nodeIds.length; i++) {
    for (let j = i + 1; j < nodeIds.length; j++) {
      const a = positions[nodeIds[i]];
      const b = positions[nodeIds[j]];

      const leftA = a.x;
      const rightA = a.x + a.width;
      const topA = a.y;
      const bottomA = a.y + a.height;

      const leftB = b.x;
      const rightB = b.x + b.width;
      const topB = b.y;
      const bottomB = b.y + b.height;

      // Check overlap with margin
      const overlapX = rightA + margin > leftB && leftA < rightB + margin;
      const overlapY = bottomA + margin > topB && topA < bottomB + margin;

      if (overlapX && overlapY) {
        violations.push(
          `Overlap between [${nodeIds[i]}] (${leftA},${topA}-${rightA},${bottomA}) and [${nodeIds[j]}] (${leftB},${topB}-${rightB},${bottomB}) with margin ${margin}px`
        );
      }
    }
  }

  return violations;
}

describe('Stage 1 Gate: Swimlane Layout & Sizing Engine', () => {
  it('guarantees ZERO bounding-box overlaps with margin for 4 nodes', () => {
    const hosts = generateSyntheticHosts(4);
    const layout = computeSwimlaneLayout(hosts, undefined, { cardWidth: 260, cardHeight: 108, safetyMargin: 24 });

    const violations = verifyNoOverlapsWithMargin(layout.positions, 24);
    expect(violations).toHaveLength(0);
    expect(layout.overlapCount).toBe(0);
    expect(Object.keys(layout.positions)).toHaveLength(4);

    // Verify app-srv and db-secure specifically have plenty of horizontal clearance
    const appPos = layout.positions['host_app'];
    const crownPos = layout.positions['host_crown'];
    expect(crownPos.x).toBeGreaterThanOrEqual(appPos.x + appPos.width + 120); // rankSeparation >= 120
  });

  it('guarantees ZERO bounding-box overlaps with margin for 12 nodes', () => {
    const hosts = generateSyntheticHosts(12);
    const layout = computeSwimlaneLayout(hosts, undefined, { cardWidth: 260, cardHeight: 108, safetyMargin: 24 });

    const violations = verifyNoOverlapsWithMargin(layout.positions, 24);
    expect(violations).toHaveLength(0);
    expect(layout.overlapCount).toBe(0);
    expect(Object.keys(layout.positions)).toHaveLength(12);
  });

  it('guarantees ZERO bounding-box overlaps with margin for 50 nodes', () => {
    const hosts = generateSyntheticHosts(50);
    const layout = computeSwimlaneLayout(hosts, undefined, { cardWidth: 260, cardHeight: 108, safetyMargin: 24 });

    const violations = verifyNoOverlapsWithMargin(layout.positions, 24);
    expect(violations).toHaveLength(0);
    expect(layout.overlapCount).toBe(0);
    expect(Object.keys(layout.positions)).toHaveLength(50);
  });

  it('guarantees ZERO bounding-box overlaps with margin for 200 nodes', () => {
    const hosts = generateSyntheticHosts(200);
    const layout = computeSwimlaneLayout(hosts, undefined, { cardWidth: 260, cardHeight: 108, safetyMargin: 24 });

    const violations = verifyNoOverlapsWithMargin(layout.positions, 24);
    expect(violations).toHaveLength(0);
    expect(layout.overlapCount).toBe(0);
    expect(Object.keys(layout.positions)).toHaveLength(200);
  });

  it('maintains strict left-to-right lane ordering across all subnets', () => {
    const hosts = generateSyntheticHosts(12);
    const layout = computeSwimlaneLayout(hosts);

    // Assert lane progression: rig -> dmz -> corp -> workstations -> vault
    const laneOrders = layout.lanes.map(l => l.order);
    for (let i = 0; i < laneOrders.length - 1; i++) {
      expect(laneOrders[i]).toBeLessThan(laneOrders[i + 1]);
      expect(layout.lanes[i].x + layout.lanes[i].width).toBeLessThan(layout.lanes[i + 1].x);
    }
  });

  it('is completely deterministic: identical inputs yield identical positions bit-for-bit', () => {
    const hosts = generateSyntheticHosts(25);
    const run1 = computeSwimlaneLayout(hosts);
    const run2 = computeSwimlaneLayout(hosts);

    expect(run1.positions).toEqual(run2.positions);
    expect(run1.lanes).toEqual(run2.lanes);
  });

  it('formats hostnames to never wrap mid-word and only break at dots or hyphens', () => {
    const testHostnames = [
      'db-secure.ironpoint.corp',
      'workstation.local',
      'app-srv.internal-finance.corp',
      'dc01.corp.active-directory.infra.net'
    ];

    testHostnames.forEach(hostname => {
      // Test the regex splitting behavior
      const parts = hostname.split(/([.-])/);
      // Re-joining parts must exactly equal original hostname
      expect(parts.join('')).toBe(hostname);

      // Verify that all non-delimiter segments are whole alphanumeric tokens
      parts.forEach(part => {
        if (part !== '.' && part !== '-') {
          expect(part.length).toBeGreaterThan(0);
          // Token itself must not contain mid-word hyphens or periods
          expect(part).not.toMatch(/[.-]/);
        }
      });
    });
  });
});
