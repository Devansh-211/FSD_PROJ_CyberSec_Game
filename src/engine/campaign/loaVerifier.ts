// src/engine/campaign/loaVerifier.ts
// Chapter 11 Set-Piece: Letter of Authorization (LOA) Cryptographic Verification Puzzle

export interface LOAContract {
  id: string;
  clientOrganization: string;
  authorizingOfficer: string;
  authorizedSubnets: string[];
  forbiddenSubnets: string[];
  signatoryPublicKey: string;
  validFrom: string;
  validUntil: string;
  signatureHash: string; // Expected SHA-256 HMAC of (id + client + authorizedSubnets.join(',') + validUntil)
}

export interface LOAVerificationResult {
  isValid: boolean;
  isEntrapment: boolean;
  reasons: string[];
  flaws: string[];
}

/**
 * Deterministic hash simulation for in-game LOA verification
 */
export function computeSimulatedLOAHash(loa: Omit<LOAContract, 'signatureHash'>): string {
  const payload = `${loa.id}:${loa.clientOrganization}:${loa.authorizedSubnets.sort().join(',')}:${loa.validUntil}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return `SIG_${Math.abs(hash).toString(16).toUpperCase().padStart(8, '0')}`;
}

export class LOAVerifier {
  /**
   * Verifies whether an engagement LOA is legally sound or a Syndicate entrapment honeypot
   */
  public static verify(
    loa: LOAContract,
    trustedRootKey: string,
    currentDate: string = '2026-10-17'
  ): LOAVerificationResult {
    const reasons: string[] = [];
    const flaws: string[] = [];
    let isEntrapment = false;

    // 1. Signature Integrity Check
    const computedHash = computeSimulatedLOAHash(loa);
    if (loa.signatureHash !== computedHash) {
      flaws.push('SIGNATURE_MISMATCH: Cryptographic HMAC does not match contract authorization payload.');
    } else {
      reasons.push('Digital signature HMAC verified against contract payload.');
    }

    // 2. Signatory Key Trust
    if (loa.signatoryPublicKey !== trustedRootKey) {
      flaws.push(`UNTRUSTED_KEY: Signatory key ${loa.signatoryPublicKey.slice(0, 12)}... not in authorized Syndicate Trust Store.`);
      isEntrapment = true;
    } else {
      reasons.push('Signatory public key authenticated in Syndicate Root CA.');
    }

    // 3. Date Validity Window
    if (currentDate < loa.validFrom) {
      flaws.push(`PREMATURE_ENGAGEMENT: Authorization window opens on ${loa.validFrom}. Current date: ${currentDate}.`);
    } else if (currentDate > loa.validUntil) {
      flaws.push(`EXPIRED_CONTRACT: Authorization expired on ${loa.validUntil}. Continued activity constitutes unauthorized access.`);
    } else {
      reasons.push('Contract timeline within active assessment window.');
    }

    // 4. Scope & Forbidden Subnet Overlap (Entrapment check)
    const unauthorizedOverlap = loa.authorizedSubnets.filter(sub =>
      loa.forbiddenSubnets.includes(sub)
    );
    if (unauthorizedOverlap.length > 0) {
      flaws.push(`ENTRAPMENT_SCOPE: Contract attempts to authorize forbidden target subnets: ${unauthorizedOverlap.join(', ')}.`);
      isEntrapment = true;
    }

    const isValid = flaws.length === 0;

    return {
      isValid,
      isEntrapment,
      reasons,
      flaws,
    };
  }
}
