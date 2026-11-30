// src/engine/auth.ts
// Cryptographic Operator Authentication & Session Protection System

/**
 * Computes a SHA-256 hash of a passcode with salt using Web Crypto API
 * Falls back to deterministic bitwise shift hashing in test/mock environments without window.crypto
 */
export async function hashPasscode(passcode: string, salt: string): Promise<string> {
  const salted = `${salt}__PHANTOM_AUTH__${passcode}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const msgBuffer = new TextEncoder().encode(salted);
      const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // Fallback below
    }
  }

  // Fast fallback for headless test runners
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, '0');
}

/**
 * Generates a random cryptographic salt
 */
export function generateSalt(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint8Array(16);
    crypto.getRandomValues(buf);
    return Array.from(buf).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return `salt_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
}

/**
 * Validates a candidate passcode against stored salt and expected hash
 */
export async function verifyPasscode(passcode: string, salt: string, expectedHash: string): Promise<boolean> {
  const candidateHash = await hashPasscode(passcode, salt);
  return candidateHash === expectedHash;
}
