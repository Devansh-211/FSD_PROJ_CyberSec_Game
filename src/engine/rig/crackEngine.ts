// src/engine/rig/crackEngine.ts
// Real-time hashcat password cracking physics, work calculation, and wordlist exhaustion logic (D3)

import { ComputedCapabilities } from '../modifiers/types';
import { Credential } from '../types';

export interface CrackJobParams {
  hashMode: number;
  hashName: string;
  targetCred: Credential;
  wordlist: string;
  hasRules: boolean;
  crackRate: number;
  caps: ComputedCapabilities;
  remainingDeadlineSimSeconds?: number;
}

export interface CrackCalculationResult {
  simDuration: number;
  speedDisplay: string;
  canCrack: boolean;
  exhaustionReason?: string;
  teachingNote: string;
}

export class CrackEngine {
  public static calculateCrackJob(params: CrackJobParams): CrackCalculationResult {
    const { hashMode, targetCred, wordlist, hasRules, crackRate } = params;

    // 1. Base Work by Hash Mode
    const baseWorkByMode: Record<number, number> = {
      0: 20,       // MD5
      1000: 30,    // NTLM
      1400: 60,    // SHA256
      1800: 240,   // sha512crypt
      3200: 400,   // bcrypt
      13100: 90,   // Kerberos 5 TGS-REP etype 23
    };
    const baseWork = baseWorkByMode[hashMode] || 45;

    // 2. Wordlist Size Multipliers
    let wordlistMult = 1.0;
    const cleanWl = wordlist.toLowerCase();
    if (cleanWl.includes('rockyou-huge') || cleanWl.includes('rockyou-full')) {
      wordlistMult = 2.2;
    } else if (cleanWl.includes('rockyou')) {
      wordlistMult = 1.0;
    } else if (cleanWl.includes('top1000') || cleanWl.includes('fast') || cleanWl.includes('quick')) {
      wordlistMult = 0.4;
    } else if (cleanWl.includes('osint') || cleanWl.includes('targeted') || cleanWl.includes('corporate')) {
      wordlistMult = 0.6; // Tailored OSINT wordlists are smaller and faster
    } else {
      wordlistMult = 0.8;
    }

    // 3. Rules Permutations Multiplier
    const rulesMult = hasRules ? 1.4 : 1.0;

    // 4. Password Complexity Evaluation
    const plainText = targetCred.password || 'password123';
    const isComplex = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(plainText) && /\d/.test(plainText) && /[A-Z]/.test(plainText);
    const isLong = plainText.length >= 10;
    let complexityMult = 1.0;
    if (isComplex && isLong) {
      complexityMult = 1.8;
    } else if (isComplex || isLong) {
      complexityMult = 1.3;
    }

    // 5. Compute Final Sim Duration scaled by GPU crackRate
    const effectiveCrackRate = Math.max(0.5, crackRate);
    const rawSimSeconds = (baseWork * wordlistMult * rulesMult * complexityMult) / effectiveCrackRate;
    const simDuration = Math.max(3, Math.round(rawSimSeconds));

    // 6. Wordlist Exhaustion Check
    // Can this wordlist + rules combination recover the password?
    let canCrack = true;
    let exhaustionReason: string | undefined;

    if ((cleanWl.includes('top1000') || cleanWl.includes('small') || cleanWl.includes('fast') || cleanWl.includes('quick')) && (isComplex || plainText.length > 8)) {
      canCrack = false;
      exhaustionReason = 'Target hash not found in top-1000 common passwords. Standard fast candidates exhausted.';
    } else if (isComplex && !hasRules && (cleanWl.includes('simple') || cleanWl.includes('short') || cleanWl.includes('numeric'))) {
      canCrack = false;
      exhaustionReason = 'Password contains symbols and case mutations. Requires rule permutations (-r best64.rule) or an OSINT wordlist.';
    }

    // Speed display based on GPU crackRate
    const speedDisplay = effectiveCrackRate >= 16
      ? `${(effectiveCrackRate * 12400).toLocaleString()} MH/s @ [8x NVIDIA RTX 4090 CLUSTER // PRO TIER]`
      : effectiveCrackRate >= 4
      ? `${(effectiveCrackRate * 3100).toLocaleString()} MH/s @ [NVIDIA RTX 4090 TIER ${Math.round(Math.log2(effectiveCrackRate)) + 1}]`
      : '1,240.5 MH/s @ [Integrated GPU / Low-Profile Accelerators]';

    const teachingNote = `GPU throughput (${effectiveCrackRate}x baseline) dictates hash generation speed. Complex passwords with salt require OSINT wordlists or rule permutations (-r).`;

    return {
      simDuration,
      speedDisplay,
      canCrack,
      exhaustionReason,
      teachingNote,
    };
  }

  public static formatHashcatStatus(params: {
    hashMode: number;
    modeName: string;
    targetArg: string;
    wordlist: string;
    progress: number;
    remainingSeconds: number;
    speedDisplay: string;
    isFinished: boolean;
    isCracked: boolean;
    recoveredPassword?: string;
    exhaustionReason?: string;
  }): string {
    const {
      modeName,
      targetArg,
      wordlist,
      progress,
      remainingSeconds,
      speedDisplay,
      isFinished,
      isCracked,
      recoveredPassword,
      exhaustionReason,
    } = params;

    if (!isFinished) {
      return `hashcat (v6.2.6) starting in dictionary attack mode...
[s]tatus [p]ause [b]ypass [c]heckpoint [q]uit =>

Session..........: phantom_crack
Status...........: Running (${progress}%)
Hash.Type........: ${modeName}
Hash.Target......: ${targetArg}
Time.Remaining...: ${remainingSeconds}s
Speed.#1.........: ${speedDisplay}
Progress.........: ${progress}% evaluated
Recovered........: 0/1 (0.00%)
[INFO] Cracking running in background compute slot. Press Ctrl+B to background prompt.`;
    }

    if (isCracked && recoveredPassword) {
      return `hashcat (v6.2.6) starting in dictionary attack mode...
[s]tatus [p]ause [b]ypass [c]heckpoint [q]uit =>

Session..........: phantom_crack
Status...........: Cracked
Hash.Type........: ${modeName}
Hash.Target......: ${targetArg}
Speed.#1.........: ${speedDisplay}
Recovered........: 1/1 (100.00%) Plaintext recovered: ${recoveredPassword}
[SUCCESS] Recovered credentials archived to Loot Tab (Red Team Case Board).`;
    }

    return `hashcat (v6.2.6) starting in dictionary attack mode...
[s]tatus [p]ause [b]ypass [c]heckpoint [q]uit =>

Session..........: phantom_crack
Status...........: Exhausted
Hash.Type........: ${modeName}
Wordlist.........: ${wordlist}
Speed.#1.........: ${speedDisplay}
Recovered........: 0/1 (0.00%)
[EXHAUSTION NOTICE]: ${exhaustionReason || 'All wordlist candidates evaluated without key match.'}
[TIP] Leverage OSINT social profiling to build targeted employee dictionaries or apply rule expansions (-r).`;
  }
}
