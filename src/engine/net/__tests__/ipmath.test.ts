// src/engine/net/__tests__/ipmath.test.ts
// Unit + property tests for the IP math library (D1 gate)

import { describe, it, expect } from 'vitest';
import {
  ipToU32, u32ToIp, prefixToMask, maskToPrefix, prefixToWildcard,
  networkAddress, broadcastAddress, totalAddresses, usableHosts,
  firstUsable, lastUsable, blockSize, hostInSubnet, isValidSubnet,
  classifyIp, isPrivate, isDocumentation,
  octetToBinary, ipToBinaryOctets, ipToBinary32,
  subnetInfo, parseCidr, splitSubnet, vlsm, summarize,
  isInScope, ipcalcText,
} from '../ipmath';

// ─── Known test cases from D1 spec ───────────────────────────────────────────

describe('ipmath – known spec cases', () => {
  it('192.168.1.0/24', () => {
    const info = subnetInfo('192.168.1.0', 24);
    expect(info.mask).toBe('255.255.255.0');
    expect(info.totalAddresses).toBe(256);
    expect(info.usableHosts).toBe(254);
    expect(info.broadcast).toBe('192.168.1.255');
    expect(info.network).toBe('192.168.1.0');
    expect(info.firstUsable).toBe('192.168.1.1');
    expect(info.lastUsable).toBe('192.168.1.254');
  });

  it('192.168.1.0/26 – 4 subnets', () => {
    const info = subnetInfo('192.168.1.0', 26);
    expect(info.mask).toBe('255.255.255.192');
    expect(info.totalAddresses).toBe(64);
    expect(info.usableHosts).toBe(62);
    expect(info.blockSize).toBe(64);
    // Verify 4 /26 blocks in a /24
    const sub = splitSubnet('192.168.1.0/24', 4);
    expect(sub[0].network).toBe('192.168.1.0');
    expect(sub[1].network).toBe('192.168.1.64');
    expect(sub[2].network).toBe('192.168.1.128');
    expect(sub[3].network).toBe('192.168.1.192');
    sub.forEach(s => {
      expect(s.totalAddresses).toBe(64);
      expect(s.usableHosts).toBe(62);
    });
  });

  it('/27 → 30 usable', () => {
    expect(usableHosts(27)).toBe(30);
    expect(prefixToMask(27)).toBe('255.255.255.224');
  });

  it('/30 → 2 usable', () => {
    expect(usableHosts(30)).toBe(2);
    expect(prefixToMask(30)).toBe('255.255.255.252');
  });

  it('/31 → 2 usable (point-to-point)', () => {
    expect(usableHosts(31)).toBe(2);
    const info = subnetInfo('10.0.0.0', 31);
    expect(info.firstUsable).toBe('10.0.0.0');
    expect(info.lastUsable).toBe('10.0.0.1');
  });

  it('/32 → 1 usable (host route)', () => {
    expect(usableHosts(32)).toBe(1);
    const info = subnetInfo('192.0.2.1', 32);
    expect(info.network).toBe('192.0.2.1');
    expect(info.broadcast).toBe('192.0.2.1');
    expect(info.firstUsable).toBe('192.0.2.1');
    expect(info.lastUsable).toBe('192.0.2.1');
  });

  it('10.0.2.0/23', () => {
    const info = subnetInfo('10.0.2.0', 23);
    expect(info.mask).toBe('255.255.254.0');
    expect(info.network).toBe('10.0.2.0');
    expect(info.broadcast).toBe('10.0.3.255');
    expect(info.firstUsable).toBe('10.0.2.1');
    expect(info.lastUsable).toBe('10.0.3.254');
    expect(info.usableHosts).toBe(510);
    expect(info.totalAddresses).toBe(512);
  });

  it('172.16.0.0/12 → private', () => {
    expect(isPrivate('172.16.0.0')).toBe(true);
    expect(isPrivate('172.31.255.255')).toBe(true);
    expect(isPrivate('172.15.255.255')).toBe(false);
    expect(isPrivate('172.32.0.0')).toBe(false);
  });

  it('10.0.0.0/8 → private', () => {
    expect(isPrivate('10.0.0.0')).toBe(true);
    expect(isPrivate('10.255.255.255')).toBe(true);
    expect(isPrivate('11.0.0.0')).toBe(false);
  });

  it('192.168.0.0/16 → private', () => {
    expect(isPrivate('192.168.1.100')).toBe(true);
    expect(isPrivate('192.169.0.0')).toBe(false);
  });
});

// ─── Documentation ranges ────────────────────────────────────────────────────

describe('documentation range classification', () => {
  it('192.0.2.x is documentation', () => {
    expect(isDocumentation('192.0.2.0')).toBe(true);
    expect(isDocumentation('192.0.2.255')).toBe(true);
  });
  it('198.51.100.x is documentation', () => {
    expect(isDocumentation('198.51.100.1')).toBe(true);
  });
  it('203.0.113.x is documentation', () => {
    expect(isDocumentation('203.0.113.99')).toBe(true);
  });
  it('8.8.8.8 is public', () => {
    expect(classifyIp('8.8.8.8')).toBe('public');
  });
});

// ─── Mask / prefix round-trips ───────────────────────────────────────────────

describe('mask ↔ prefix round-trip', () => {
  const PREFIXES = [0, 1, 4, 8, 16, 17, 24, 25, 26, 27, 28, 29, 30, 31, 32];
  for (const p of PREFIXES) {
    it(`/${p}`, () => {
      const mask = prefixToMask(p);
      expect(maskToPrefix(mask)).toBe(p);
    });
  }

  it('wildcard = NOT mask', () => {
    const mask = prefixToMask(24);
    const wc = prefixToWildcard(24);
    const maskU32 = ipToU32(mask);
    const wcU32 = ipToU32(wc);
    expect((maskU32 | wcU32) >>> 0).toBe(0xffffffff);
    expect((maskU32 & wcU32) >>> 0).toBe(0);
  });
});

// ─── Binary views ────────────────────────────────────────────────────────────

describe('binary string views', () => {
  it('octetToBinary is 8 chars', () => {
    expect(octetToBinary(0)).toBe('00000000');
    expect(octetToBinary(255)).toBe('11111111');
    expect(octetToBinary(192)).toBe('11000000');
  });
  it('ipToBinaryOctets for 192.168.1.0', () => {
    const bins = ipToBinaryOctets('192.168.1.0');
    expect(bins[0]).toBe('11000000');
    expect(bins[1]).toBe('10101000');
    expect(bins[2]).toBe('00000001');
    expect(bins[3]).toBe('00000000');
  });
  it('ipToBinary32 is 32 chars', () => {
    expect(ipToBinary32('0.0.0.0').length).toBe(32);
    expect(ipToBinary32('255.255.255.255')).toBe('1'.repeat(32));
  });
});

// ─── hostInSubnet ────────────────────────────────────────────────────────────

describe('hostInSubnet', () => {
  it('192.168.1.50 is in 192.168.1.0/24', () => {
    expect(hostInSubnet('192.168.1.50', '192.168.1.0', 24)).toBe(true);
  });
  it('192.168.2.1 is NOT in 192.168.1.0/24', () => {
    expect(hostInSubnet('192.168.2.1', '192.168.1.0', 24)).toBe(false);
  });
  it('boundary: network address is in subnet', () => {
    expect(hostInSubnet('10.0.0.0', '10.0.0.0', 8)).toBe(true);
  });
  it('boundary: broadcast is in subnet', () => {
    expect(hostInSubnet('10.255.255.255', '10.0.0.0', 8)).toBe(true);
  });
  it('10.0.2.100 is in 10.0.2.0/23', () => {
    expect(hostInSubnet('10.0.2.100', '10.0.2.0', 23)).toBe(true);
  });
  it('10.0.3.200 is in 10.0.2.0/23', () => {
    expect(hostInSubnet('10.0.3.200', '10.0.2.0', 23)).toBe(true);
  });
  it('10.0.4.0 is NOT in 10.0.2.0/23', () => {
    expect(hostInSubnet('10.0.4.0', '10.0.2.0', 23)).toBe(false);
  });
});

// ─── isInScope (CIDR enforcement) ───────────────────────────────────────────

describe('isInScope', () => {
  it('host in scope', () => {
    expect(isInScope('192.0.2.5', '192.0.2.0/24')).toBe(true);
  });
  it('host out of scope', () => {
    expect(isInScope('192.0.3.1', '192.0.2.0/24')).toBe(false);
  });
  it('CIDR fully within scope', () => {
    expect(isInScope('192.0.2.0/26', '192.0.2.0/24')).toBe(true);
  });
  it('CIDR partially out of scope', () => {
    expect(isInScope('192.0.2.0/23', '192.0.2.0/24')).toBe(false);
  });
});

// ─── splitSubnet ────────────────────────────────────────────────────────────

describe('splitSubnet', () => {
  it('splits 198.51.100.0/24 into 4 /26s', () => {
    const subs = splitSubnet('198.51.100.0/24', 4);
    expect(subs.length).toBe(4);
    expect(subs[0].network).toBe('198.51.100.0');
    expect(subs[3].network).toBe('198.51.100.192');
    subs.forEach(s => expect(s.prefix).toBe(26));
  });
  it('splits 10.0.0.0/8 into 2 /9s', () => {
    const subs = splitSubnet('10.0.0.0/8', 2);
    expect(subs[0].network).toBe('10.0.0.0');
    expect(subs[1].network).toBe('10.128.0.0');
  });
  it('throws for non-power-of-2', () => {
    expect(() => splitSubnet('192.0.2.0/24', 3)).toThrow();
  });
});

// ─── VLSM ───────────────────────────────────────────────────────────────────

describe('vlsm', () => {
  it('allocates three subnets largest-first', () => {
    const result = vlsm('192.0.2.0/24', [
      { hosts: 50, label: 'LAN-A' },
      { hosts: 25, label: 'LAN-B' },
      { hosts: 10, label: 'LAN-C' },
    ]);
    expect(result.length).toBe(3);
    // Largest first: 50 needs /26 (62 usable), 25 needs /27 (30), 10 needs /28 (14)
    expect(result[0].usableHosts).toBeGreaterThanOrEqual(50);
    expect(result[1].usableHosts).toBeGreaterThanOrEqual(25);
    expect(result[2].usableHosts).toBeGreaterThanOrEqual(10);
    // No overlaps
    for (let i = 0; i < result.length; i++) {
      for (let j = i + 1; j < result.length; j++) {
        expect(hostInSubnet(result[i].network, result[j].network, result[j].prefix)).toBe(false);
      }
    }
  });
});

// ─── summarize ──────────────────────────────────────────────────────────────

describe('summarize', () => {
  it('summarizes two adjacent /25s into /24', () => {
    const summary = summarize(['198.51.100.0/25', '198.51.100.128/25']);
    expect(summary).toBe('198.51.100.0/24');
  });
  it('summarizes four adjacent /26s into /24', () => {
    const summary = summarize(['192.0.2.0/26', '192.0.2.64/26', '192.0.2.128/26', '192.0.2.192/26']);
    expect(summary).toBe('192.0.2.0/24');
  });
});

// ─── ipcalcText output format ────────────────────────────────────────────────

describe('ipcalcText', () => {
  it('contains expected fields for 192.168.1.0/24', () => {
    const text = ipcalcText('192.168.1.0/24');
    expect(text).toContain('255.255.255.0');
    expect(text).toContain('192.168.1.0/24');
    expect(text).toContain('192.168.1.255');
    expect(text).toContain('254');
    expect(text).toContain('11000000');
  });
  it('marks /31 as point-to-point', () => {
    const text = ipcalcText('10.0.0.0/31');
    expect(text).toContain('point-to-point');
  });
  it('marks /32 as host route', () => {
    const text = ipcalcText('192.0.2.1/32');
    expect(text).toContain('host route');
  });
});

// ─── Property-based: round-trips for all prefix lengths ─────────────────────

describe('property-based: prefix invariants', () => {
  const TEST_IPS = ['10.0.0.0', '172.16.0.0', '192.168.0.0', '192.0.2.0', '198.51.100.0'];
  const PREFIXES = Array.from({ length: 33 }, (_, i) => i);

  for (const ip of TEST_IPS) {
    for (const p of PREFIXES) {
      it(`${ip}/${p}: mask→prefix round-trip`, () => {
        const mask = prefixToMask(p);
        expect(maskToPrefix(mask)).toBe(p);
      });

      it(`${ip}/${p}: network is in subnet`, () => {
        const net = networkAddress(ip, p);
        expect(hostInSubnet(net, net, p)).toBe(true);
      });

      it(`${ip}/${p}: broadcast is in subnet`, () => {
        const bc = broadcastAddress(ip, p);
        const net = networkAddress(ip, p);
        expect(hostInSubnet(bc, net, p)).toBe(true);
      });

      it(`${ip}/${p}: totalAddresses = 2^(32-p)`, () => {
        expect(totalAddresses(p)).toBe(Math.pow(2, 32 - p));
      });
    }
  }
});

// ─── parseCidr error handling ────────────────────────────────────────────────

describe('parseCidr errors', () => {
  it('throws on missing slash', () => {
    expect(() => parseCidr('192.168.1.1')).toThrow();
  });
  it('throws on out-of-range prefix', () => {
    expect(() => parseCidr('192.168.1.0/33')).toThrow();
  });
  it('throws on bad IP', () => {
    expect(() => parseCidr('999.0.0.0/24')).toThrow();
  });
});
