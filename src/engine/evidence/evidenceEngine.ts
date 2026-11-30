// src/engine/evidence/evidenceEngine.ts
// Evidence Locker, Manual Fact Pinning, Hash Analysis & Objective Verification (D9)

import type { OperationState, DiscoveredFact, OperationObjective } from '../types';
import type {
  EvidenceItem,
  EvidenceType,
  ExtractedEntity,
  HashAnalysisResult,
  WordlistBuilderState
} from './types';
import { eventBus } from '../eventBus';

export class EvidenceEngine {
  private static wordlists: Map<string, string[]> = new Map();

  /**
   * Automatically ingest raw artifacts from commands into Evidence Locker.
   * NOTE: Ingesting an artifact does NOT automatically extract facts to Case Board (D9).
   */
  public static ingestEvidence(
    item: Partial<EvidenceItem>,
    state: OperationState
  ): EvidenceItem {
    if (!state.evidenceLocker) {
      state.evidenceLocker = [];
    }

    const id = item.id || `ev_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const discoveredAt = item.discoveredAtSimSeconds ?? (state.elapsedSeconds || 0);

    const newItem: EvidenceItem = {
      id,
      title: item.title || 'Raw Artifact',
      type: item.type || 'file_loot',
      sourceCommand: item.sourceCommand || 'unknown',
      sourceHostId: item.sourceHostId || state.activeHostId,
      discoveredAtSimSeconds: discoveredAt,
      status: 'new',
      tags: item.tags || [item.type || 'loot'],
      rawContent: item.rawContent || '',
      extractedEntities: item.extractedEntities || [],
      isStarred: false,
      annotation: '',
      linkedEvidenceIds: [],
      guidanceHint: item.guidanceHint || this.generateDefaultGuidance(item.type, item.rawContent || ''),
      insightQuestion: item.insightQuestion || this.generateDefaultInsight(item.type, item.rawContent || '')
    };

    state.evidenceLocker.unshift(newItem);
    eventBus.emit({ type: 'NOTIFICATION', title: 'EVIDENCE CAPTURED', message: `New artifact added to Evidence Locker: ${newItem.title}`, severity: 'info' });
    return newItem;
  }

  /**
   * Player reviews an item in the viewer.
   * Costs 15-45 sim seconds (D9: reading is part of the clock).
   */
  public static reviewItem(
    evidenceId: string,
    state: OperationState,
    simTimeCost: number = 30
  ): { item?: EvidenceItem; simSecondsSpent: number; error?: string } {
    if (!state.evidenceLocker) return { simSecondsSpent: 0, error: 'Evidence locker empty.' };

    const item = state.evidenceLocker.find((e) => e.id === evidenceId);
    if (!item) {
      return { simSecondsSpent: 0, error: `Evidence item '${evidenceId}' not found.` };
    }

    if (item.status === 'new') {
      item.status = 'reviewed';
    }

    // Advance operation elapsed sim seconds
    state.elapsedSeconds = (state.elapsedSeconds || 0) + simTimeCost;

    return {
      item,
      simSecondsSpent: simTimeCost
    };
  }

  /**
   * Pin selected text as a verified DiscoveredFact on the Case Board.
   * Knowledge ONLY reaches Case Board when player explicitly pins it (D9).
   */
  public static pinAsFact(
    evidenceId: string,
    textSnippet: string,
    category: 'network' | 'credential' | 'service' | 'intel' | 'vulnerability',
    state: OperationState,
    labelOverride?: string
  ): { fact: DiscoveredFact; entity: ExtractedEntity } {
    if (!state.evidenceLocker) state.evidenceLocker = [];
    const item = state.evidenceLocker.find((e) => e.id === evidenceId);

    const cleanSnippet = textSnippet.trim();
    const entityId = `ent_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const entity: ExtractedEntity = {
      id: entityId,
      type: category === 'credential' ? 'credential_hint' : category === 'network' ? 'host' : 'osint_term',
      value: cleanSnippet,
      extractedAt: Date.now()
    };

    if (item) {
      item.extractedEntities.push(entity);
      if (item.status === 'new') {
        item.status = 'reviewed';
      }
    }

    const factId = `fact_${Date.now()}_${cleanSnippet.slice(0, 10).replace(/[^a-zA-Z0-9]/g, '_')}`;
    const newFact: DiscoveredFact = {
      id: factId,
      key: `pinned_${cleanSnippet.slice(0, 16).replace(/[^a-zA-Z0-9]/g, '_')}`,
      label: labelOverride || `Fact: ${cleanSnippet.slice(0, 24)}`,
      value: cleanSnippet,
      discoveredAt: Date.now(),
      hostId: item?.sourceHostId || state.activeHostId,
      category
    };

    // Push to Case Board
    if (!state.facts) state.facts = [];
    if (!state.facts.some((f) => f.value === cleanSnippet)) {
      state.facts.push(newFact);
    }

    eventBus.emit({ type: 'FACT_DISCOVERED', fact: newFact });
    return { fact: newFact, entity };
  }

  /**
   * Identify cryptographic hash format from evidence artifact.
   * Produces exact hashcat mode and educational guidance (D8, D9).
   */
  public static identifyHash(
    evidenceId: string,
    state: OperationState
  ): HashAnalysisResult {
    const item = state.evidenceLocker?.find((e) => e.id === evidenceId);
    const content = item ? item.rawContent : evidenceId;

    let res: HashAnalysisResult;

    if (content.includes('$krb5tgs$23$') || content.includes('$krb5tgs$')) {
      res = {
        identifiedType: 'Kerberos 5 TGS-REP etype 23',
        hashMode: 13100,
        hashDigest: content.match(/\$krb5tgs\$23\$[^\s]+/)?.[0] || content,
        description: 'Kerberos Service Ticket encrypted with RC4-HMAC service password.',
        teaches: 'Offline attack against Active Directory SPN service accounts. Crack with hashcat -m 13100.'
      };
    } else if (content.match(/^[a-fA-F0-9]{32}$/) || content.includes(':31d6cfe0d') || content.includes('aad3b435b51404ee')) {
      res = {
        identifiedType: 'NTLM (Windows NT Lan Manager)',
        hashMode: 1000,
        hashDigest: content.match(/[a-fA-F0-9]{32}/)?.[0] || content,
        description: 'Windows MD4-based user password digest extracted from SAM or LSASS memory.',
        teaches: 'Standard Windows authentication hash. Crack with hashcat -m 1000.'
      };
    } else if (content.match(/^[a-fA-F0-9]{64}$/)) {
      res = {
        identifiedType: 'SHA-256',
        hashMode: 1400,
        hashDigest: content.trim(),
        description: 'Secure Hash Algorithm 2 (256-bit).',
        teaches: 'Standard cryptographic digest. Crack with hashcat -m 1400.'
      };
    } else if (content.startsWith('$6$') || content.includes('$6$')) {
      res = {
        identifiedType: 'sha512crypt (Unix shadow)',
        hashMode: 1800,
        hashDigest: content.trim(),
        description: 'Linux salted SHA-512 password hash with multiple rounds.',
        teaches: 'Salted multi-round Linux password hash. Crack with hashcat -m 1800.'
      };
    } else {
      res = {
        identifiedType: 'MD5 (Message Digest 5)',
        hashMode: 0,
        hashDigest: content.match(/[a-fA-F0-9]{32}/)?.[0] || content,
        description: 'Legacy 128-bit MD5 digest.',
        teaches: 'Unsalted legacy cryptographic hash. Crack with hashcat -m 0.'
      };
    }

    if (item) {
      item.hashMetadata = {
        identifiedType: res.identifiedType,
        hashMode: res.hashMode,
        hashDigest: res.hashDigest
      };
      if (item.status === 'new') item.status = 'reviewed';
    }

    return res;
  }

  /**
   * Add keyword/name to contextual OSINT wordlist builder.
   */
  public static addToWordlistBuilder(
    word: string,
    operationId: string
  ): WordlistBuilderState {
    const clean = word.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    const current = this.wordlists.get(operationId) || [];

    // Generate smart mutations
    const currentYear = new Date().getFullYear();
    const mutations = [
      clean,
      clean.toLowerCase(),
      clean.toUpperCase(),
      `${clean}${currentYear}`,
      `${clean}${currentYear}!`,
      `${clean}123`,
      `${clean}123!`,
      `!${clean}`,
      `${clean}@${currentYear}`
    ];

    for (const m of mutations) {
      if (!current.includes(m)) {
        current.push(m);
      }
    }

    this.wordlists.set(operationId, current);

    return {
      words: current,
      fileName: 'wordlist_osint_custom.txt',
      generatedAt: Date.now()
    };
  }

  public static getWordlist(operationId: string): string[] {
    return this.wordlists.get(operationId) || [];
  }

  /**
   * Submit an evidence artifact to complete an objective milestone (D9).
   * Validates review status, relevance, and criteria. Rejects invalid submissions with clear feedback.
   */
  public static submitEvidenceForObjective(
    objectiveId: string,
    evidenceId: string,
    state: OperationState
  ): { accepted: boolean; reason: string; xpAwarded?: number } {
    const objective = state.objectives.find((o) => o.id === objectiveId);
    if (!objective) {
      return { accepted: false, reason: `Objective '${objectiveId}' does not exist.` };
    }

    if (objective.isCompleted) {
      return { accepted: false, reason: `Objective '${objective.description}' is already completed.` };
    }

    const item = state.evidenceLocker?.find((e) => e.id === evidenceId);
    if (!item) {
      return { accepted: false, reason: `Evidence artifact '${evidenceId}' not found in Evidence Locker.` };
    }

    // Must be reviewed first!
    if (item.status === 'new') {
      return {
        accepted: false,
        reason: 'Evidence artifact is unreviewed. Open and inspect the item in the Evidence Viewer before submitting.'
      };
    }

    // Match criteria based on objective category
    const cat = objective.category || 'recon';
    let isMatch = false;
    let failureReason = 'The attached evidence does not substantiate this objective.';

    switch (cat) {
      case 'recon':
        if (item.type === 'scan_result' || item.type === 'osint') {
          isMatch = true;
        } else {
          failureReason = 'This milestone requires reconnaissance or port scan results showing active network perimeter nodes.';
        }
        break;

      case 'initial_access':
        if (item.type === 'credential' || item.sourceCommand.includes('ssh') || item.extractedEntities.some((e) => e.type === 'credential_hint')) {
          isMatch = true;
        } else {
          failureReason = 'Initial access requires proof of authenticated credentials or remote session access.';
        }
        break;

      case 'privesc':
        if (item.type === 'file_loot' || item.rawContent.includes('$krb5tgs$') || item.extractedEntities.some((e) => e.type === 'flag' || e.type === 'hash')) {
          isMatch = true;
        } else {
          failureReason = 'Privilege escalation requires administrative proof (e.g., Kerberos TGS ticket or elevated shadow file).';
        }
        break;

      case 'loot':
      case 'exfil':
        if (item.type === 'file_loot' || item.sourceCommand.includes('scp') || item.rawContent.includes('SHA-256') || item.title.toLowerCase().includes('database') || item.title.toLowerCase().includes('flag')) {
          isMatch = true;
        } else {
          failureReason = 'Exfiltration milestones require proof of staged or exfiltrated target assets with integrity checksums.';
        }
        break;

      default:
        isMatch = item.status === 'reviewed';
    }

    if (!isMatch) {
      return { accepted: false, reason: failureReason };
    }

    // Complete objective and mark evidence as used
    objective.isCompleted = true;
    item.status = 'used';

    eventBus.emit({ type: 'OBJECTIVE_COMPLETED', objectiveId: objective.id });

    return {
      accepted: true,
      reason: `Objective substantiated! Verified evidence attached: ${item.title}.`,
      xpAwarded: objective.xpReward
    };
  }

  /**
   * Answer guided insight question for bonus XP.
   */
  public static answerInsightQuestion(
    evidenceId: string,
    optionIndex: number,
    state: OperationState
  ): { correct: boolean; bonusXp: number; explanation: string } {
    const item = state.evidenceLocker?.find((e) => e.id === evidenceId);
    if (!item || !item.insightQuestion) {
      return { correct: false, bonusXp: 0, explanation: 'No insight question available.' };
    }

    const q = item.insightQuestion;
    q.answered = true;
    q.userAnswerIndex = optionIndex;

    const isCorrect = optionIndex === q.correctOptionIndex;
    const bonusXp = isCorrect ? q.bonusXp : 0;

    return {
      correct: isCorrect,
      bonusXp,
      explanation: q.explanation
    };
  }

  // --- Helper generators ---
  private static generateDefaultGuidance(type?: EvidenceType, content?: string): string {
    switch (type) {
      case 'file_loot':
        return 'Look for cleartext credentials, password hashes, or sensitive configuration strings. Pin relevant findings as facts.';
      case 'scan_result':
        return 'Review open ports and daemon version strings. Identify vulnerable services or default management interfaces.';
      case 'credential':
        return 'Analyze hash type and length. Use "Identify hash type" to determine the proper hashcat -m mode code.';
      case 'chat_transcript':
        return 'Identify employee names, internal tool names, and security procedures. Pin facts or add terms to the wordlist builder.';
      default:
        return 'Review artifact details and extract significant entities to the Case Board.';
    }
  }

  private static generateDefaultInsight(type?: EvidenceType, content?: string) {
    if (content?.includes('$krb5tgs$') || type === 'credential') {
      return {
        question: 'What is the required hashcat mode for cracking this Kerberos 5 TGS ticket?',
        options: ['-m 0 (MD5)', '-m 1000 (NTLM)', '-m 13100 (Kerberos 5 TGS)', '-m 1800 (sha512crypt)'],
        correctOptionIndex: 2,
        bonusXp: 50,
        explanation: 'Kerberos 5 TGS-REP etype 23 tickets require hashcat mode 13100 for offline decryption.'
      };
    }
    return {
      question: 'What immediate operational risk does an exposed listening service present?',
      options: ['Increased CPU thermal throttling', 'Direct remote network attack surface', 'Automatic domain controller demotion'],
      correctOptionIndex: 1,
      bonusXp: 25,
      explanation: 'Open listening ports allow external network traffic to reach local daemons, exposing potential vulnerabilities.'
    };
  }
}
