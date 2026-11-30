// src/engine/campaign/__tests__/setPiecesAndSentinel.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { SentinelMemoryEngine } from '../sentinelMemory';
import { LOAVerifier, computeSimulatedLOAHash, type LOAContract } from '../loaVerifier';
import { ScopeEnforcer, type ScopePolicy } from '../scopeEnforcer';

describe('Stage 4: Sentinel Memory & Set-Pieces', () => {
  const testProfile = 'operator_stage4_test';

  beforeEach(() => {
    SentinelMemoryEngine.reset(testProfile);
  });

  describe('Sentinel Persistent Adversary Memory', () => {
    it('creates an adaptive counter-rule after 3 uses of the same technique', () => {
      // 1. Initial usage: no rule yet
      const run1 = SentinelMemoryEngine.recordTechniqueUsage(testProfile, 'T1046');
      expect(run1.count).toBe(1);
      expect(run1.newRule).toBeUndefined();
      expect(SentinelMemoryEngine.getHeatMultiplier(testProfile, 'T1046')).toBe(1.0);

      // 2. Second usage: no rule yet
      const run2 = SentinelMemoryEngine.recordTechniqueUsage(testProfile, 'T1046');
      expect(run2.count).toBe(2);
      expect(run2.newRule).toBeUndefined();

      // 3. Third usage: triggers adaptive counter-rule
      const run3 = SentinelMemoryEngine.recordTechniqueUsage(testProfile, 'T1046');
      expect(run3.count).toBe(3);
      expect(run3.newRule).toBeDefined();
      expect(run3.newRule?.ruleName).toContain('Edge IDS');
      expect(run3.newRule?.heatMultiplier).toBe(2.0);

      // Subsequent checks return the elevated multiplier
      expect(SentinelMemoryEngine.getHeatMultiplier(testProfile, 'T1046')).toBe(2.0);
    });
  });

  describe('Chapter 11: LOA Cryptographic Verification', () => {
    const validSignatoryKey = 'PUBKEY_SYNDICATE_TRUST_ROOT_99A';
    const sampleLOABase = {
      id: 'LOA-2026-CH11-01',
      clientOrganization: 'Chiron Orbital Defense',
      authorizingOfficer: 'VP SecOps Marcus Vance',
      authorizedSubnets: ['10.50.1.0/24', '10.50.2.0/24'],
      forbiddenSubnets: ['192.168.100.0/24'],
      signatoryPublicKey: validSignatoryKey,
      validFrom: '2026-10-01',
      validUntil: '2026-10-31',
    };

    it('verifies legitimate LOA contracts successfully', () => {
      const signatureHash = computeSimulatedLOAHash(sampleLOABase);
      const contract: LOAContract = {
        ...sampleLOABase,
        signatureHash,
      };

      const result = LOAVerifier.verify(contract, validSignatoryKey, '2026-10-17');
      expect(result.isValid).toBe(true);
      expect(result.isEntrapment).toBe(false);
      expect(result.flaws).toEqual([]);
    });

    it('detects forged signatures and honeypot entrapment', () => {
      // Forged signature
      const forgedContract: LOAContract = {
        ...sampleLOABase,
        signatureHash: 'SIG_FORGED_HASH_9999',
      };
      const forgedResult = LOAVerifier.verify(forgedContract, validSignatoryKey, '2026-10-17');
      expect(forgedResult.isValid).toBe(false);
      expect(forgedResult.flaws.some(f => f.includes('SIGNATURE_MISMATCH'))).toBe(true);

      // Untrusted signatory key (entrapment)
      const fakeKey = 'PUBKEY_ROGUE_MALICIOUS_KEY';
      const fakeKeyHash = computeSimulatedLOAHash({ ...sampleLOABase, signatoryPublicKey: fakeKey });
      const entrapmentContract: LOAContract = {
        ...sampleLOABase,
        signatoryPublicKey: fakeKey,
        signatureHash: fakeKeyHash,
      };
      const entrapResult = LOAVerifier.verify(entrapmentContract, validSignatoryKey, '2026-10-17');
      expect(entrapResult.isValid).toBe(false);
      expect(entrapResult.isEntrapment).toBe(true);
    });
  });

  describe('Chapter 12: Scope Discipline Enforcer', () => {
    const policy: ScopePolicy = {
      operationId: 'op_ch12_scope',
      allowedSubnets: ['10.10.1.0/24', '10.10.2.0/24'],
      allowedHosts: ['10.10.5.50'],
      strictlyForbiddenHosts: ['10.10.1.99'], // Critical ICS controller
    };

    it('allows permitted targets inside authorized subnets and host lists', () => {
      expect(ScopeEnforcer.checkTarget('10.10.1.20', policy).inScope).toBe(true);
      expect(ScopeEnforcer.checkTarget('10.10.2.100', policy).inScope).toBe(true);
      expect(ScopeEnforcer.checkTarget('10.10.5.50', policy).inScope).toBe(true);
    });

    it('blocks out-of-scope targets with detection penalty', () => {
      const outCheck = ScopeEnforcer.checkTarget('10.99.1.5', policy);
      expect(outCheck.inScope).toBe(false);
      expect(outCheck.violation?.heatDelta).toBe(40);
      expect(outCheck.violation?.isFatal).toBe(false);
    });

    it('triggers critical fatal burn on strictly forbidden assets', () => {
      const fatalCheck = ScopeEnforcer.checkTarget('10.10.1.99', policy);
      expect(fatalCheck.inScope).toBe(false);
      expect(fatalCheck.violation?.isFatal).toBe(true);
      expect(fatalCheck.violation?.heatDelta).toBe(75);
    });
  });
});
