// src/engine/prng.ts
// Mulberry32-based Seeded PRNG with isolated child forking

export class SeededRandom {
  private state: number;

  constructor(seed: number | string) {
    if (typeof seed === 'string') {
      this.state = SeededRandom.hashString(seed);
    } else {
      this.state = seed >>> 0;
    }
  }

  /**
   * Hashes a string into a 32-bit unsigned integer using FNV-1a
   */
  public static hashString(str: string): number {
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  /**
   * Generates a 32-bit pseudo-random float between [0, 1) using Mulberry32
   */
  public next(): number {
    let z = (this.state += 0x6d2b79f5);
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Returns a random integer in range [min, max] inclusive
   */
  public int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /**
   * Returns a random float in range [min, max)
   */
  public float(min: number, max: number): number {
    return this.next() * (max - min) + min;
  }

  /**
   * Selects a random element from an array
   */
  public choice<T>(arr: readonly T[] | T[]): T {
    if (arr.length === 0) {
      throw new Error('Cannot choose from empty array');
    }
    const idx = Math.floor(this.next() * arr.length);
    return arr[idx];
  }

  /**
   * Selects an element using weights
   */
  public weightedChoice<T>(arr: T[], weights: number[]): T {
    const total = weights.reduce((acc, w) => acc + w, 0);
    let r = this.next() * total;
    for (let i = 0; i < arr.length; i++) {
      r -= weights[i];
      if (r <= 0) return arr[i];
    }
    return arr[arr.length - 1];
  }

  /**
   * Deterministically shuffles an array in place using Fisher-Yates
   */
  public shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /**
   * Generates a child PRNG branched off this PRNG and a sub-domain label.
   * Prevents changing one module from altering downstream procedural generations.
   */
  public fork(label: string): SeededRandom {
    const labelHash = SeededRandom.hashString(label);
    const childSeed = (this.state ^ labelHash) >>> 0;
    return new SeededRandom(childSeed);
  }

  /**
   * Generates a deterministic IP inside a subnet (e.g. "10.0.1.x" or "192.168.1.x")
   */
  public ip(subnetPattern: string = '10.0.1.x'): string {
    const hostOctet = this.int(2, 254);
    if (subnetPattern.includes('x')) {
      return subnetPattern.replace('x', hostOctet.toString());
    }
    return `${subnetPattern}.${hostOctet}`;
  }

  /**
   * Returns a common weighted cyber security port
   */
  public port(): number {
    const commonPorts = [21, 22, 25, 53, 80, 88, 135, 139, 389, 443, 445, 1433, 3306, 3389, 5432, 8080, 8443, 8888];
    const weights =     [ 4, 18,  3,  5, 20,  8,   6,   5,   7,  22,  15,    8,    9,   12,    7,   14,    8,    5];
    return this.weightedChoice(commonPorts, weights);
  }

  /**
   * Generates a deterministic hostname
   */
  public hostname(domain: string = 'corp.local'): string {
    const prefixes = ['srv', 'dc', 'ws', 'app', 'db', 'fs', 'gw', 'bkp', 'dev', 'vpn', 'sec'];
    const prefix = this.choice(prefixes);
    const num = this.int(1, 99).toString().padStart(2, '0');
    return `${prefix}-${num}.${domain}`;
  }

  /**
   * Generates a realistic username
   */
  public username(): string {
    const firsts = ['alex', 'jordan', 'taylor', 'morgan', 'sam', 'chris', 'casey', 'riley', 'marcus', 'elena', 'devon', 'avery'];
    const lasts = ['chen', 'vance', 'miller', 'kowalski', 'ross', 'patel', 'tanaka', 'blackwood', 'hayes', 'zhang', 'novak', 'foster'];
    const styles = [
      () => `${this.choice(firsts)[0]}.${this.choice(lasts)}`,
      () => `${this.choice(firsts)}_${this.choice(lasts)}`,
      () => `${this.choice(lasts)}${this.int(1, 99)}`,
      () => `admin_${this.choice(lasts)}`
    ];
    return this.choice(styles)();
  }

  /**
   * Generates a realistic password based on strength profile
   */
  public password(strength: 'weak' | 'medium' | 'strong' = 'medium'): string {
    if (strength === 'weak') {
      const weaks = ['Password123!', 'Welcome2024!', 'Summer2023#', 'Company1!', 'Admin@123', 'Spring2024!', 'Passw0rd!', 'Winter2024#'];
      return this.choice(weaks);
    }
    if (strength === 'medium') {
      const words = ['Crimson', 'Shadow', 'Vector', 'Phantom', 'Matrix', 'Cipher', 'Vortex', 'Nexus'];
      const specials = ['!', '@', '#', '$', '%'];
      return `${this.choice(words)}${this.choice(words)}_${this.int(10, 99)}${this.choice(specials)}`;
    }
    // Strong password
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    let res = '';
    for (let i = 0; i < 16; i++) {
      res += chars[this.int(0, chars.length - 1)];
    }
    return res;
  }

  /**
   * Generates a hex hash representation
   */
  public hash(type: 'ntlm' | 'sha256' = 'ntlm'): string {
    const hex = '0123456789abcdef';
    const length = type === 'ntlm' ? 32 : 64;
    let res = '';
    for (let i = 0; i < length; i++) {
      res += hex[this.int(0, 15)];
    }
    return res;
  }

  /**
   * Generates a formatted pseudo-GUID
   */
  public guid(): string {
    const s4 = () => {
      let h = '';
      for (let i = 0; i < 4; i++) {
        h += '0123456789abcdef'[this.int(0, 15)];
      }
      return h;
    };
    return `${s4()}${s4()}-${s4()}-4${s4().slice(1)}-a${s4().slice(1)}-${s4()}${s4()}${s4()}`;
  }
}

export interface ParsedShareableSeed {
  difficulty: 1 | 2 | 3 | 4 | 5;
  industry: string;
  focus: 'WEB' | 'AD' | 'CLOUD' | 'FULL';
  seedNumber: number;
  raw: string;
}

/**
 * Creates a readable seed token like "PH-7839-ALPHA"
 */
export function generateRandomSeed(): string {
  const code = Math.floor(1000 + Math.random() * 9000);
  const designations = ['ALPHA', 'BRAVO', 'OMEGA', 'GHOST', 'SHADOW', 'SPECTER', 'VALKYRIE', 'CYPHER'];
  const tag = designations[Math.floor(Math.random() * designations.length)];
  return `PH-${code}-${tag}`;
}

/**
 * Generates an official shareable seed format: PHANTOM-{difficulty}-{industry}-{focus}-{seed_number}
 * e.g., PHANTOM-3-FINANCE-FULL-8675309
 */
export function generateShareableSeed(
  difficulty: 1 | 2 | 3 | 4 | 5 = 3,
  industry?: string,
  focus: 'WEB' | 'AD' | 'CLOUD' | 'FULL' = 'FULL'
): string {
  const industries = ['FINANCE', 'LOGISTICS', 'AEROSPACE', 'DEFENSE', 'HEALTHCARE', 'SAAS', 'ENERGY'];
  const chosenInd = industry?.toUpperCase() || industries[Math.floor(Math.random() * industries.length)];
  const seedNum = Math.floor(1000000 + Math.random() * 9000000);
  return `PHANTOM-${difficulty}-${chosenInd}-${focus}-${seedNum}`;
}

/**
 * Parses a shareable seed string (or falls back cleanly if non-standard)
 */
export function parseShareableSeed(seed: string): ParsedShareableSeed | null {
  if (!seed || typeof seed !== 'string') return null;
  const match = seed.trim().match(/^PHANTOM-([1-5])-([A-Z0-9]+)-(WEB|AD|CLOUD|FULL)-([0-9]+)$/i);
  if (!match) return null;

  const diff = parseInt(match[1], 10) as 1 | 2 | 3 | 4 | 5;
  const ind = match[2].toUpperCase();
  const focus = match[3].toUpperCase() as 'WEB' | 'AD' | 'CLOUD' | 'FULL';
  const num = parseInt(match[4], 10);

  return {
    difficulty: diff,
    industry: ind,
    focus,
    seedNumber: num,
    raw: seed.trim()
  };
}
