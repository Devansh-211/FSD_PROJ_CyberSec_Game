// src/engine/net/ipmath.ts
// Correct-by-construction IPv4 math library (D1)
// All examples use documentation/private ranges only.

// ─────────────────────────────────────────────
// Core number conversions
// ─────────────────────────────────────────────

/** Parse a dotted-decimal IPv4 string to a 32-bit unsigned integer. */
export function ipToU32(ip: string): number {
  const octets = ip.split('.').map(Number);
  if (octets.length !== 4 || octets.some(o => isNaN(o) || o < 0 || o > 255)) {
    throw new RangeError(`Invalid IPv4 address: ${ip}`);
  }
  return ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
}

/** Format a 32-bit unsigned integer as dotted-decimal. */
export function u32ToIp(n: number): string {
  const u = n >>> 0;
  return [
    (u >>> 24) & 0xff,
    (u >>> 16) & 0xff,
    (u >>> 8) & 0xff,
    u & 0xff,
  ].join('.');
}

/** Prefix length (0–32) → dotted-decimal subnet mask. */
export function prefixToMask(prefix: number): string {
  if (prefix < 0 || prefix > 32) throw new RangeError(`Invalid prefix: ${prefix}`);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return u32ToIp(mask);
}

/** Dotted-decimal subnet mask → prefix length. Returns -1 on invalid mask. */
export function maskToPrefix(mask: string): number {
  const m = ipToU32(mask);
  // Valid mask: all 1s then all 0s in binary
  const inv = (~m) >>> 0;
  if ((inv & (inv + 1)) !== 0) return -1; // not a contiguous mask
  // Count leading ones
  let prefix = 0;
  for (let bit = 31; bit >= 0; bit--) {
    if ((m >>> bit) & 1) prefix++;
    else break;
  }
  return prefix;
}

/** Wildcard mask = bitwise NOT of subnet mask. */
export function prefixToWildcard(prefix: number): string {
  const mask = ipToU32(prefixToMask(prefix));
  return u32ToIp((~mask) >>> 0);
}

// ─────────────────────────────────────────────
// Network calculations
// ─────────────────────────────────────────────

/** Network address = IP AND mask. */
export function networkAddress(ip: string, prefix: number): string {
  const ipU32 = ipToU32(ip);
  const maskU32 = ipToU32(prefixToMask(prefix));
  return u32ToIp((ipU32 & maskU32) >>> 0);
}

/** Broadcast address = network OR (NOT mask). */
export function broadcastAddress(ip: string, prefix: number): string {
  const netU32 = ipToU32(networkAddress(ip, prefix));
  const wildU32 = ipToU32(prefixToWildcard(prefix));
  return u32ToIp((netU32 | wildU32) >>> 0);
}

/** Total number of addresses in the block = 2^(32-prefix). */
export function totalAddresses(prefix: number): number {
  return Math.pow(2, 32 - prefix);
}

/**
 * Number of usable host addresses.
 * /31 → 2 (point-to-point, RFC 3021)
 * /32 → 1 (single host)
 * otherwise → 2^(32-prefix) - 2
 */
export function usableHosts(prefix: number): number {
  if (prefix === 32) return 1;
  if (prefix === 31) return 2;
  return totalAddresses(prefix) - 2;
}

/** First usable host address (network + 1 for /0–/30, network for /31–/32). */
export function firstUsable(ip: string, prefix: number): string {
  const netU32 = ipToU32(networkAddress(ip, prefix));
  if (prefix >= 31) return u32ToIp(netU32);
  return u32ToIp((netU32 + 1) >>> 0);
}

/** Last usable host address (broadcast - 1 for /0–/30, broadcast for /31–/32). */
export function lastUsable(ip: string, prefix: number): string {
  const bcU32 = ipToU32(broadcastAddress(ip, prefix));
  if (prefix >= 31) return u32ToIp(bcU32);
  return u32ToIp((bcU32 - 1) >>> 0);
}

/** Block size = total addresses (useful for understanding subnetting increments). */
export function blockSize(prefix: number): number {
  return totalAddresses(prefix);
}

/** True if hostIp falls within the subnet defined by networkIp/prefix. */
export function hostInSubnet(hostIp: string, networkIp: string, prefix: number): boolean {
  const netU32 = ipToU32(networkAddress(networkIp, prefix));
  const bcU32 = ipToU32(broadcastAddress(networkIp, prefix));
  const hU32 = ipToU32(hostIp);
  return hU32 >= netU32 && hU32 <= bcU32;
}

/** True if hostIp/prefix membership is correct (network address matches). */
export function isValidSubnet(ip: string, prefix: number): boolean {
  return networkAddress(ip, prefix) === ip;
}

// ─────────────────────────────────────────────
// Range classification
// ─────────────────────────────────────────────

export type IpClass = 'private' | 'documentation' | 'loopback' | 'link-local' | 'public' | 'multicast' | 'reserved';

/**
 * Classify an IP address.
 * Documentation ranges per RFC 5737: 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24
 * Private ranges per RFC 1918: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16
 */
export function classifyIp(ip: string): IpClass {
  const u = ipToU32(ip);
  // Loopback
  if ((u >>> 24) === 127) return 'loopback';
  // Link-local 169.254.0.0/16
  if ((u >>> 16) === ((169 << 8) | 254)) return 'link-local';
  // Multicast 224.0.0.0/4
  if ((u >>> 28) === 14) return 'multicast';
  // Documentation
  const net192 = ipToU32('192.0.2.0');
  const net198 = ipToU32('198.51.100.0');
  const net203 = ipToU32('203.0.113.0');
  if ((u & 0xffffff00) >>> 0 === net192) return 'documentation';
  if ((u & 0xffffff00) >>> 0 === net198) return 'documentation';
  if ((u & 0xffffff00) >>> 0 === net203) return 'documentation';
  // Private RFC 1918
  if ((u >>> 24) === 10) return 'private';
  if ((u >>> 20) === ((172 << 4) | 1)) return 'private'; // 172.16–31.x.x
  if ((u >>> 16) === ((192 << 8) | 168)) return 'private';
  // Reserved 240.0.0.0/4
  if ((u >>> 28) === 15) return 'reserved';
  return 'public';
}

export function isPrivate(ip: string): boolean {
  return classifyIp(ip) === 'private';
}

export function isDocumentation(ip: string): boolean {
  return classifyIp(ip) === 'documentation';
}

// ─────────────────────────────────────────────
// Binary string views
// ─────────────────────────────────────────────

/** Return binary string for a single octet, zero-padded to 8 bits. */
export function octetToBinary(octet: number): string {
  return (octet >>> 0).toString(2).padStart(8, '0');
}

/** Return array of 4 binary strings, one per octet, for a dotted-decimal IP. */
export function ipToBinaryOctets(ip: string): [string, string, string, string] {
  const parts = ip.split('.').map(Number);
  return parts.map(octetToBinary) as [string, string, string, string];
}

/** Full 32-bit binary string for an IP (no dots). */
export function ipToBinary32(ip: string): string {
  return ipToBinaryOctets(ip).join('');
}

// ─────────────────────────────────────────────
// Subnetting helpers
// ─────────────────────────────────────────────

export interface SubnetInfo {
  network: string;
  broadcast: string;
  firstUsable: string;
  lastUsable: string;
  mask: string;
  wildcard: string;
  prefix: number;
  totalAddresses: number;
  usableHosts: number;
  blockSize: number;
  classification: IpClass;
}

/** Compute full subnet info for a given IP (host or network) and prefix. */
export function subnetInfo(ip: string, prefix: number): SubnetInfo {
  const net = networkAddress(ip, prefix);
  return {
    network: net,
    broadcast: broadcastAddress(ip, prefix),
    firstUsable: firstUsable(ip, prefix),
    lastUsable: lastUsable(ip, prefix),
    mask: prefixToMask(prefix),
    wildcard: prefixToWildcard(prefix),
    prefix,
    totalAddresses: totalAddresses(prefix),
    usableHosts: usableHosts(prefix),
    blockSize: blockSize(prefix),
    classification: classifyIp(net),
  };
}

/**
 * Parse a CIDR string ("192.168.1.0/24") into {ip, prefix}.
 * Throws on invalid input.
 */
export function parseCidr(cidr: string): { ip: string; prefix: number } {
  const parts = cidr.trim().split('/');
  if (parts.length !== 2) throw new Error(`Invalid CIDR: ${cidr}`);
  const ip = parts[0];
  const prefix = parseInt(parts[1], 10);
  if (isNaN(prefix) || prefix < 0 || prefix > 32) throw new Error(`Invalid prefix in CIDR: ${cidr}`);
  ipToU32(ip); // validate IP (throws on bad input)
  return { ip, prefix };
}

/**
 * Split a network into N equal subnets.
 * Returns array of SubnetInfo for each child subnet.
 * N must be a power of 2.
 */
export function splitSubnet(networkCidr: string, n: number): SubnetInfo[] {
  if (n < 2 || (n & (n - 1)) !== 0) {
    throw new RangeError(`N must be a power of 2, got ${n}`);
  }
  const { ip, prefix } = parseCidr(networkCidr);
  const bitsNeeded = Math.log2(n);
  const newPrefix = prefix + bitsNeeded;
  if (newPrefix > 32) throw new RangeError(`Cannot split /${prefix} into ${n} subnets`);

  const netU32 = ipToU32(networkAddress(ip, prefix));
  const childBlockSize = totalAddresses(newPrefix);
  const result: SubnetInfo[] = [];
  for (let i = 0; i < n; i++) {
    const childNet = u32ToIp((netU32 + i * childBlockSize) >>> 0);
    result.push(subnetInfo(childNet, newPrefix));
  }
  return result;
}

export interface VLSMRequest {
  hosts: number; // required usable hosts
  label?: string;
}

/** VLSM: allocate subnets from a parent block sorted largest-first. */
export function vlsm(parentCidr: string, requests: VLSMRequest[]): Array<SubnetInfo & { label?: string }> {
  const { ip, prefix } = parseCidr(parentCidr);
  const parentNetU32 = ipToU32(networkAddress(ip, prefix));
  const parentBcU32 = ipToU32(broadcastAddress(ip, prefix));

  // Sort largest host requirement first
  const sorted = [...requests].sort((a, b) => b.hosts - a.hosts);

  const result: Array<SubnetInfo & { label?: string }> = [];
  let nextU32 = parentNetU32;

  for (const req of sorted) {
    // Find tightest prefix (largest prefix length) that accommodates req.hosts
    let chosenPrefix = 32;
    for (let p = 32; p >= 0; p--) {
      if (usableHosts(p) >= req.hosts) {
        chosenPrefix = p;
        break;
      }
    }
    const childBlockSize = totalAddresses(chosenPrefix);
    // Align to block boundary using integer-safe modulo
    const rem = nextU32 % childBlockSize;
    if (rem !== 0) {
      nextU32 = nextU32 - rem + childBlockSize;
    }
    const childNetU32 = nextU32;
    if ((childNetU32 >>> 0) + childBlockSize - 1 > (parentBcU32 >>> 0)) {
      throw new RangeError(`Insufficient space in ${parentCidr} for ${req.hosts} hosts`);
    }
    const childNet = u32ToIp((childNetU32 >>> 0));
    result.push({ ...subnetInfo(childNet, chosenPrefix), label: req.label });
    nextU32 = childNetU32 + childBlockSize;
  }
  return result;
}


/**
 * Summarize adjacent subnets into the smallest containing supernet.
 * All subnets must be contiguous and of equal size.
 */
export function summarize(cidrs: string[]): string {
  if (cidrs.length === 0) throw new Error('No CIDRs provided');
  const parsed = cidrs.map(parseCidr);
  const u32s = parsed.map(({ ip, prefix }) => ipToU32(networkAddress(ip, prefix)));
  const prefix = parsed[0].prefix;
  if (!parsed.every(p => p.prefix === prefix)) throw new Error('All subnets must have the same prefix length');

  const min = Math.min(...u32s);
  const max = Math.max(...u32s);
  const bs = blockSize(prefix);
  const count = (max - min) / bs + 1;
  if ((count & (count - 1)) !== 0) throw new Error('Subnet count must be a power of 2 for summarization');

  const newPrefix = prefix - Math.log2(count);
  const superNet = networkAddress(u32ToIp(min >>> 0), newPrefix);
  return `${superNet}/${newPrefix}`;
}

// ─────────────────────────────────────────────
// CIDR range check (used for scope enforcement)
// ─────────────────────────────────────────────

/**
 * Returns true if targetIp falls within the CIDR block.
 * Also accepts another CIDR target and checks if it overlaps.
 */
export function isInScope(targetIpOrCidr: string, scopeCidr: string): boolean {
  const { ip: sIp, prefix: sPrefix } = parseCidr(scopeCidr);
  const netU32 = ipToU32(networkAddress(sIp, sPrefix));
  const bcU32 = ipToU32(broadcastAddress(sIp, sPrefix));

  if (targetIpOrCidr.includes('/')) {
    // CIDR vs CIDR overlap check: target's network must be within scope
    const { ip: tIp, prefix: tPrefix } = parseCidr(targetIpOrCidr);
    const tNetU32 = ipToU32(networkAddress(tIp, tPrefix));
    const tBcU32 = ipToU32(broadcastAddress(tIp, tPrefix));
    return tNetU32 >= netU32 && tBcU32 <= bcU32;
  }

  const hU32 = ipToU32(targetIpOrCidr);
  return hU32 >= netU32 && hU32 <= bcU32;
}

// ─────────────────────────────────────────────
// Convenience: full ipcalc-style output string
// ─────────────────────────────────────────────

export function ipcalcText(cidr: string): string {
  const { ip, prefix } = parseCidr(cidr);
  const info = subnetInfo(ip, prefix);
  const ipBin = ipToBinaryOctets(ip);
  const maskBin = ipToBinaryOctets(info.mask);
  const netBin = ipToBinaryOctets(info.network);
  const bcBin = ipToBinaryOctets(info.broadcast);

  const padKey = (k: string) => k.padEnd(16, ' ');
  const fmtBin = (bins: [string, string, string, string]) =>
    bins.map((b, i) => i < 3 ? b + '.' : b).join('');

  return [
    `Address:   ${ip.padEnd(18)} ${fmtBin(ipBin)}`,
    `Netmask:   ${info.mask.padEnd(18)} ${fmtBin(maskBin)} = /${prefix}`,
    `Wildcard:  ${info.wildcard.padEnd(18)}`,
    `=>`,
    `Network:   ${info.network}/${prefix}`.padEnd(28) + `  ${fmtBin(netBin)}`,
    `Broadcast: ${info.broadcast.padEnd(18)} ${fmtBin(bcBin)}`,
    `HostMin:   ${info.firstUsable}`,
    `HostMax:   ${info.lastUsable}`,
    `Hosts/Net: ${info.usableHosts}${prefix === 31 ? '  (point-to-point)' : prefix === 32 ? '  (host route)' : ''}`,
    `Total:     ${info.totalAddresses}`,
    `Class:     ${info.classification}`,
  ].join('\n');
}
