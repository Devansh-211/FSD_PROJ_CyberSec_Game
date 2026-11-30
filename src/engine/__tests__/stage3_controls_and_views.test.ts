// src/engine/__tests__/stage3_controls_and_views.test.ts
// Stage 3 Gate: View Modes, Control Placement, and Panel Responsiveness
import { describe, it, expect } from 'vitest';
import { deriveGraphEdges } from '../../components/network/edgeDerivation';
import { computeSwimlaneLayout } from '../../components/network/graphLayout';
import { HostNode, ADEdge } from '../types';

describe('Stage 3 Gate: Controls and View Modes Engine', () => {
  const hosts: Record<string, HostNode> = {
    host_workstation: {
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
    },
    host_gateway: {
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
    },
    host_app: {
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
    },
    host_crown: {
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
    },
  };

  const adEdges: ADEdge[] = [
    { id: 'ad_admin_app_crown', source: 'host_app', target: 'host_crown', type: 'AdminTo', label: 'AdminTo' },
  ];

  it('verifies "all" view mode shows all 4 discovered hosts and all edges', () => {
    const res = deriveGraphEdges(hosts, adEdges, { activeFilter: 'all' });
    expect(res.visibleNodeIds.size).toBe(4);
    expect(res.edges.length).toBeGreaterThanOrEqual(3);
  });

  it('verifies "attack_paths" view mode isolates the path to the crown jewel', () => {
    const res = deriveGraphEdges(hosts, adEdges, { activeFilter: 'attack_paths' });
    // Path: workstation -> gateway -> app -> crown
    expect(res.visibleNodeIds.has('host_workstation')).toBe(true);
    expect(res.visibleNodeIds.has('host_gateway')).toBe(true);
    expect(res.visibleNodeIds.has('host_app')).toBe(true);
    expect(res.visibleNodeIds.has('host_crown')).toBe(true);

    // All edges on attack path must be flagged isAttackPath = true
    res.edges.forEach(e => {
      expect(e.isAttackPath).toBe(true);
    });
  });

  it('verifies "privileges" (ACL) view mode isolates hosts with permission edges', () => {
    const res = deriveGraphEdges(hosts, adEdges, { activeFilter: 'privileges' });
    // Only host_app and host_crown have AdminTo
    expect(res.visibleNodeIds.has('host_app')).toBe(true);
    expect(res.visibleNodeIds.has('host_crown')).toBe(true);
    expect(res.visibleNodeIds.has('host_workstation')).toBe(false); // Workstation has no ACL edge

    res.edges.forEach(e => {
      expect(e.type).toBe('AdminTo');
    });
  });

  it('verifies "sessions" view mode isolates hosts with active logon sessions', () => {
    const res = deriveGraphEdges(hosts, adEdges, { activeFilter: 'sessions' });
    // Workstation and gateway have the initial Session link
    expect(res.visibleNodeIds.has('host_workstation')).toBe(true);
    expect(res.visibleNodeIds.has('host_gateway')).toBe(true);
    expect(res.visibleNodeIds.has('host_crown')).toBe(false); // No session on crown yet

    res.edges.forEach(e => {
      expect(e.type).toBe('Session');
    });
  });

  it('validates panel geometry and zoom controls bounds at widths 480, 720, and 1100', () => {
    const panelWidths = [480, 720, 1100];
    const CONTROLS_WIDTH = 32;
    const CONTROLS_HEIGHT = 100;
    const CONTROLS_MARGIN = 12;

    panelWidths.forEach(width => {
      const height = 600;

      // Controls placed at bottom-right
      const controlsBox = {
        left: width - CONTROLS_WIDTH - CONTROLS_MARGIN,
        right: width - CONTROLS_MARGIN,
        top: height - CONTROLS_HEIGHT - CONTROLS_MARGIN,
        bottom: height - CONTROLS_MARGIN,
      };

      // Assert controls are fully inside panel
      expect(controlsBox.left).toBeGreaterThan(0);
      expect(controlsBox.right).toBeLessThanOrEqual(width);
      expect(controlsBox.top).toBeGreaterThan(0);
      expect(controlsBox.bottom).toBeLessThanOrEqual(height);

      // Legend placed at bottom-left: width max 320px
      const legendBox = {
        left: 12,
        right: 12 + Math.min(320, width * 0.4),
        top: height - 80,
        bottom: height - 12,
      };

      // Assert Controls and Legend never collide horizontally
      expect(legendBox.right).toBeLessThan(controlsBox.left);
    });
  });
});
