// src/engine/__tests__/prng.test.ts
import { describe, it, expect } from 'vitest';
import { SeededRandom, generateRandomSeed, generateShareableSeed, parseShareableSeed } from '../prng';

describe('SeededRandom PRNG', () => {
  it('produces identical sequences for identical seeds', () => {
    const rng1 = new SeededRandom('TEST-SEED-123');
    const rng2 = new SeededRandom('TEST-SEED-123');

    for (let i = 0; i < 20; i++) {
      expect(rng1.next()).toBe(rng2.next());
    }
  });

  it('produces different sequences for different seeds', () => {
    const rng1 = new SeededRandom('SEED-A');
    const rng2 = new SeededRandom('SEED-B');

    const vals1 = Array.from({ length: 10 }, () => rng1.next());
    const vals2 = Array.from({ length: 10 }, () => rng2.next());

    expect(vals1).not.toEqual(vals2);
  });

  it('generates integers within bounds inclusive', () => {
    const rng = new SeededRandom(42);
    for (let i = 0; i < 100; i++) {
      const val = rng.int(5, 12);
      expect(val).toBeGreaterThanOrEqual(5);
      expect(val).toBeLessThanOrEqual(12);
      expect(Number.isInteger(val)).toBe(true);
    }
  });

  it('fork creates an isolated child stream', () => {
    const parentA = new SeededRandom('PARENT-SEED');
    const childA = parentA.fork('module-network');

    const parentB = new SeededRandom('PARENT-SEED');
    const childB = parentB.fork('module-network');

    expect(childA.next()).toBe(childB.next());
    expect(childA.next()).toBe(childB.next());
  });

  it('generates valid synthetic IPs', () => {
    const rng = new SeededRandom('IP-SEED');
    const ip = rng.ip('192.168.10.x');
    expect(ip.startsWith('192.168.10.')).toBe(true);
    const lastOctet = parseInt(ip.split('.')[3], 10);
    expect(lastOctet).toBeGreaterThanOrEqual(2);
    expect(lastOctet).toBeLessThanOrEqual(254);
  });

  it('generates seed token matching pattern', () => {
    const seed = generateRandomSeed();
    expect(seed).toMatch(/^PH-\d{4}-[A-Z]+$/);
  });

  it('generates official shareable seed matching Recommendation G format', () => {
    const seed = generateShareableSeed(4, 'HEALTHCARE', 'AD');
    expect(seed).toMatch(/^PHANTOM-4-HEALTHCARE-AD-\d{7}$/);
  });

  it('correctly parses valid shareable seed strings', () => {
    const parsed = parseShareableSeed('PHANTOM-3-FINANCE-FULL-8675309');
    expect(parsed).not.toBeNull();
    expect(parsed?.difficulty).toBe(3);
    expect(parsed?.industry).toBe('FINANCE');
    expect(parsed?.focus).toBe('FULL');
    expect(parsed?.seedNumber).toBe(8675309);
    expect(parsed?.raw).toBe('PHANTOM-3-FINANCE-FULL-8675309');
  });

  it('returns null for malformed or invalid seed strings', () => {
    expect(parseShareableSeed('')).toBeNull();
    expect(parseShareableSeed('RANDOM_SEED_XYZ')).toBeNull();
    expect(parseShareableSeed('PHANTOM-9-FINANCE-FULL-123')).toBeNull(); // diff out of 1-5 range
  });
});
