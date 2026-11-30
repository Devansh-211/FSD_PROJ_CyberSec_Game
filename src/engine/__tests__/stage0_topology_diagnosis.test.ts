// src/engine/__tests__/stage0_topology_diagnosis.test.ts
// Stage 0 Reproduction and Root-Cause Diagnosis
import { describe, it, expect } from 'vitest';
import { SkeletonBuilder } from '../skeleton';
import { HostNode, ADEdge } from '../types';

describe('Stage 0: Topology Graph Reproduction and Diagnosis', () => {
  it('diagnoses the 4-host scenario and quantifies defects', () => {
    // 1. Build the standard 4-host mission (Difficulty 1/2)
    const skeleton = SkeletonBuilder.build('ironpoint-test-seed', 1);
    const companyDomain = 'ironpoint.corp';

    const hosts: Record<string, HostNode> = {
      'host_workstation': {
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
      ...skeleton.hosts,
    };

    const hostList = Object.values(hosts);
    expect(hostList.length).toBe(4);

    // 2. Extract Assigned Positions from existing NetworkGraph logic
    const assignedPositions: Record<string, { x: number; y: number }> = {};
    hostList.forEach((host, idx) => {
      let x = 60;
      let y = 140;
      // Multi-host enterprise network (length > 3)
      if (host.id === 'host_workstation') {
        x = 60;
        y = 180;
      } else if (host.id === 'host_gateway') {
        x = 380;
        y = 80;
      } else if (host.id === 'host_app') {
        x = 700;
        y = 80;
      } else if (host.id === 'host_ws01') {
        x = 700;
        y = 300;
      } else if (host.id === 'host_mail') {
        x = 980;
        y = 80;
      } else if (host.id === 'host_backup') {
        x = 980;
        y = 300;
      } else if (host.isCrownJewel) {
        x = 980;
        y = 190;
      } else {
        x = 380 + (idx % 3) * 320;
        y = 100 + Math.floor(idx / 3) * 200;
      }
      assignedPositions[host.id] = { x, y };
    });

    // 3. Realistic rendered card dimensions for HostNodeComponent
    // CSS w-72 = 288px width, measured rendered height is ~125px (3 lines text, padding, badge, ports)
    const CARD_WIDTH = 288;
    const CARD_HEIGHT = 125;

    const boundingBoxes = Object.entries(assignedPositions).map(([id, pos]) => ({
      id,
      hostname: hosts[id].hostname,
      left: pos.x,
      top: pos.y,
      right: pos.x + CARD_WIDTH,
      bottom: pos.y + CARD_HEIGHT,
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
    }));

    console.log('=== STAGE 0 DIAGNOSTIC: NODE BOUNDING BOXES ===');
    boundingBoxes.forEach(b => {
      console.log(`Node [${b.id}] (${b.hostname}): pos=(${b.left}, ${b.top}) bounds=[${b.left}, ${b.top}, ${b.right}, ${b.bottom}] size=${b.width}x${b.height}`);
    });

    // Detect Overlaps
    const overlaps: Array<{ a: string; b: string; overlapX: number; overlapY: number }> = [];
    for (let i = 0; i < boundingBoxes.length; i++) {
      for (let j = i + 1; j < boundingBoxes.length; j++) {
        const a = boundingBoxes[i];
        const b = boundingBoxes[j];
        const overlapX = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const overlapY = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        if (overlapX > 0 && overlapY > 0) {
          overlaps.push({ a: a.id, b: b.id, overlapX, overlapY });
        }
      }
    }

    console.log('=== STAGE 0 DIAGNOSTIC: OVERLAPS DETECTED ===');
    overlaps.forEach(o => {
      console.log(`OVERLAP between ${o.a} and ${o.b}: overlapX=${o.overlapX}px, overlapY=${o.overlapY}px`);
    });

    // Assert that the overlap between host_app and host_crown is reproduced!
    // host_app: left=700, right=988, top=80, bottom=205
    // host_crown: left=980, right=1268, top=190, bottom=315
    // overlapX = 988 - 980 = 8px; overlapY = 205 - 190 = 15px!
    const appCrownOverlap = overlaps.find(
      o => (o.a === 'host_app' && o.b === 'host_crown') || (o.a === 'host_crown' && o.b === 'host_app')
    );
    expect(appCrownOverlap).toBeDefined();
    expect(appCrownOverlap!.overlapX).toBe(8);
    expect(appCrownOverlap!.overlapY).toBe(15);

    // 4. Edges Inspection
    const edges: ADEdge[] = skeleton.adEdges || [];
    console.log('=== STAGE 0 DIAGNOSTIC: EDGES LIST ===');
    edges.forEach(e => {
      console.log(`Edge id=${e.id}: source=${e.source} -> target=${e.target}, type=${e.type}, label="${e.label}"`);
    });

    // Check workstation-gateway edge
    const wsEdge = edges.find(e => e.source === 'host_workstation' || e.target === 'host_workstation');
    console.log(`Workstation-Gateway link present? ${Boolean(wsEdge)}`);
    expect(wsEdge).toBeUndefined(); // CONFIRMED MISSING!

    // Check duplicate/overlapping edges between same hosts
    const appToCrownEdges = edges.filter(e => e.source === 'host_app' && e.target === 'host_crown');
    console.log(`app-srv -> db-secure edges count: ${appToCrownEdges.length} (${appToCrownEdges.map(e => e.type).join(', ')})`);
    expect(appToCrownEdges.length).toBe(2); // Pivot AND AdminTo both on top of each other!

    const gwToAppEdges = edges.filter(e => e.source === 'host_gateway' && e.target === 'host_app');
    console.log(`gateway -> app-srv edges count: ${gwToAppEdges.length} (${gwToAppEdges.map(e => e.type).join(', ')})`);
    expect(gwToAppEdges.length).toBe(2); // Pivot AND HasSession both on top of each other!
  });
});
