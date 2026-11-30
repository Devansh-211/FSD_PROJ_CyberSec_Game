// src/engine/__tests__/profile_auth.test.ts
// Verification of Operator Profile Cryptographic Authentication & Session Protection

import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../../db/database';
import { hashPasscode, verifyPasscode, generateSalt } from '../auth';
import { useProfileStore } from '../../store/profileStore';
import { createNewProfile } from '../../db/persistence';

describe('Operator Cryptographic Authentication System', () => {
  beforeEach(async () => {
    await db.profiles.clear();
    useProfileStore.setState({
      currentProfile: null,
      profilesList: [],
      isLoading: false,
      isSessionLocked: false,
      authenticatedProfileId: null,
    });
  });

  it('hashes passcodes with unique salt and verifies valid vs invalid attempts', async () => {
    const salt1 = generateSalt();
    const salt2 = generateSalt();
    expect(salt1).not.toBe(salt2);

    const hash1 = await hashPasscode('phantom_secure_2026', salt1);
    const hash2 = await hashPasscode('phantom_secure_2026', salt2);

    // Salting produces unique hashes for identical passcodes
    expect(hash1).not.toBe(hash2);
    expect(hash1.length).toBeGreaterThanOrEqual(16);

    // Verification
    const isMatch = await verifyPasscode('phantom_secure_2026', salt1, hash1);
    expect(isMatch).toBe(true);

    const isWrong = await verifyPasscode('wrong_guess_123', salt1, hash1);
    expect(isWrong).toBe(false);
  });

  it('provisions new protected operator profiles and never stores cleartext passcodes', async () => {
    const prof = await createNewProfile('GhostOperator', 'shadow', 'AgentPin99!');

    expect(prof.handle).toBe('GhostOperator');
    expect(prof.isProtected).toBe(true);
    expect(prof.salt).toBeDefined();
    expect(prof.pinHash).toBeDefined();
    expect((prof as any).passcode).toBeUndefined();

    // Verify hash integrity
    const valid = await verifyPasscode('AgentPin99!', prof.salt!, prof.pinHash!);
    expect(valid).toBe(true);
  });

  it('authenticates protected profile via profileStore, rejects bad PIN, and manages session locks', async () => {
    // 1. Create protected profile via store
    const prof = await useProfileStore.getState().createProfile('CipherChief', 'cypher', 'SecretCode42');
    expect(prof.isProtected).toBe(true);
    expect(useProfileStore.getState().authenticatedProfileId).toBe(prof.id);
    expect(useProfileStore.getState().isSessionLocked).toBe(false);

    // 2. Lock workstation session
    useProfileStore.getState().lockSession();
    expect(useProfileStore.getState().isSessionLocked).toBe(true);

    // 3. Attempt unlock with wrong code
    const badUnlock = await useProfileStore.getState().unlockSession('WrongCode');
    expect(badUnlock.success).toBe(false);
    expect(useProfileStore.getState().isSessionLocked).toBe(true);

    // 4. Attempt unlock with correct code
    const goodUnlock = await useProfileStore.getState().unlockSession('SecretCode42');
    expect(goodUnlock.success).toBe(true);
    expect(useProfileStore.getState().isSessionLocked).toBe(false);

    // 5. Select and authenticate another profile session
    const authFail = await useProfileStore.getState().authenticateProfile(prof.id, 'InvalidGuess');
    expect(authFail.success).toBe(false);

    const authPass = await useProfileStore.getState().authenticateProfile(prof.id, 'SecretCode42');
    expect(authPass.success).toBe(true);
    expect(useProfileStore.getState().authenticatedProfileId).toBe(prof.id);
  });

  it('supports upgrading an existing unprotected profile to a passcode-protected dossier', async () => {
    const unprot = await useProfileStore.getState().createProfile('FreshRecruit', 'specter');
    expect(unprot.isProtected).toBeFalsy();

    // Set passcode
    await useProfileStore.getState().setPasscode(unprot.id, 'NewPasscode888');

    const updated = await db.profiles.get(unprot.id);
    expect(updated?.isProtected).toBe(true);
    expect(updated?.pinHash).toBeDefined();

    const verifyResult = await useProfileStore.getState().authenticateProfile(unprot.id, 'NewPasscode888');
    expect(verifyResult.success).toBe(true);
  });
});
