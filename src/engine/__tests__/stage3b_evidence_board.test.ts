// src/engine/__tests__/stage3b_evidence_board.test.ts
// Stage 3B Verification: Evidence Board, Manual Fact Pinning & Objective Submission (D9)

import { describe, it, expect, beforeEach } from 'vitest';
import { EvidenceEngine } from '../evidence/evidenceEngine';
import type { OperationState, HostNode, OperationObjective } from '../types';

describe('Stage 3B: Evidence Board & Knowledge Extraction (D9)', () => {
  let mockState: OperationState;

  beforeEach(() => {
    const edgeHost: HostNode = {
      id: 'host_edge_01',
      hostname: 'edge-gateway.corp.local',
      ip: '10.0.1.5',
      os: 'Ubuntu',
      subnet: '10.0.1.0/24',
      status: 'discovered',
      compromiseLevel: 'none',
      isPivoted: false,
      services: [
        { port: 22, protocol: 'tcp', name: 'ssh', version: 'OpenSSH 8.9p1', state: 'open' }
      ]
    };

    const objectives: OperationObjective[] = [
      {
        id: 'obj_recon_perimeter',
        description: 'Map external perimeter services',
        isCompleted: false,
        isCrownJewel: false,
        category: 'recon',
        xpReward: 150,
        creditReward: 100
      },
      {
        id: 'obj_foothold_auth',
        description: 'Obtain authenticated user session on edge gateway',
        isCompleted: false,
        isCrownJewel: false,
        category: 'initial_access',
        xpReward: 250,
        creditReward: 200
      },
      {
        id: 'obj_kerberoast_priv',
        description: 'Acquire and substantiate Kerberos service ticket',
        isCompleted: false,
        isCrownJewel: false,
        category: 'privesc',
        xpReward: 350,
        creditReward: 300
      }
    ];

    mockState = {
      id: 'op_stage3b_test',
      profileId: 'prof_test',
      seed: 'seed123',
      title: 'Investigation Board Test',
      clientName: 'TargetClient',
      targetCompany: 'NexusCorp',
      industry: 'Technology',
      difficulty: 2,
      status: 'active',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 120,
      parTimeSeconds: 600,
      hosts: { [edgeHost.id]: edgeHost },
      facts: [],
      credentials: [],
      objectives,
      detection: {
        network: 0,
        host: 0,
        identity: 0,
        web: 0,
        email: 0,
        overall: 0,
        tier: 'green',
        burnedAssets: [],
        socFeed: []
      },
      activeHostId: edgeHost.id,
      currentDirectory: '/home/operator',
      evidenceLocker: []
    };
  });

  // -------------------------------------------------------------------------
  // 1. Raw Ingestion Separation & No Auto-Sync to Case Board
  // -------------------------------------------------------------------------
  it('ingests raw artifacts automatically, but DOES NOT auto-sync facts to Case Board', () => {
    const rawScanOutput = `Nmap scan report for edge-gateway (10.0.1.5)\nPORT 22/tcp open ssh OpenSSH 8.9p1\nPORT 80/tcp open http nginx 1.18.0`;

    const ingested = EvidenceEngine.ingestEvidence(
      {
        title: 'Nmap Perimeter Scan Results (10.0.1.5)',
        type: 'scan_result',
        sourceCommand: 'nmap -sS -sV 10.0.1.5',
        rawContent: rawScanOutput,
        tags: ['scan', 'network', 'recon']
      },
      mockState
    );

    expect(ingested.id).toBeDefined();
    expect(ingested.status).toBe('new');
    expect(mockState.evidenceLocker?.length).toBe(1);

    // CRITICAL D9 INVARIANT: Case Board facts array MUST remain empty until extracted!
    expect(mockState.facts.length).toBe(0);
  });

  // -------------------------------------------------------------------------
  // 2. Reading Costs Sim Time
  // -------------------------------------------------------------------------
  it('charges sim-time when reviewing an evidence artifact (reading is on the clock)', () => {
    const item = EvidenceEngine.ingestEvidence(
      {
        title: 'Leaked Staff Directory',
        type: 'osint',
        sourceCommand: 'whois nexuscorp.com',
        rawContent: 'Admin: Sarah Connor (sconnor@nexuscorp.com)',
        tags: ['osint']
      },
      mockState
    );

    const initialSimTime = mockState.elapsedSeconds;
    const reviewRes = EvidenceEngine.reviewItem(item.id, mockState, 35);

    expect(reviewRes.simSecondsSpent).toBe(35);
    expect(mockState.elapsedSeconds).toBe(initialSimTime + 35);
    expect(item.status).toBe('reviewed');
  });

  // -------------------------------------------------------------------------
  // 3. Manual Knowledge Extraction: "Pin as Fact"
  // -------------------------------------------------------------------------
  it('pins selected text as a fact to Case Board and tracks extracted entity', () => {
    const item = EvidenceEngine.ingestEvidence(
      {
        title: 'Database Config Dump',
        type: 'file_loot',
        sourceCommand: 'cat /etc/app.conf',
        rawContent: 'DB_HOST=10.0.1.50\nDB_USER=svc_mssql\nDB_PASS=SolarWinds123!',
        tags: ['config', 'loot']
      },
      mockState
    );

    // Player selects DB_USER=svc_mssql and clicks "Pin as Fact"
    const pinRes = EvidenceEngine.pinAsFact(
      item.id,
      'svc_mssql',
      'credential',
      mockState,
      'Database Service Username'
    );

    expect(pinRes.fact).toBeDefined();
    expect(pinRes.fact.value).toBe('svc_mssql');
    expect(pinRes.fact.category).toBe('credential');

    // Case Board now has the fact!
    expect(mockState.facts.length).toBe(1);
    expect(mockState.facts[0].value).toBe('svc_mssql');

    // Extracted entity tracked on evidence item
    expect(item.extractedEntities.length).toBe(1);
    expect(item.extractedEntities[0].value).toBe('svc_mssql');
  });

  // -------------------------------------------------------------------------
  // 4. Hash Identification Pipeline
  // -------------------------------------------------------------------------
  it('identifies hash types with exact hashcat mode and educational explanation', () => {
    // 1. Kerberos 5 TGS ticket
    const kerbItem = EvidenceEngine.ingestEvidence(
      {
        title: 'Extracted SPN TGS Ticket',
        type: 'file_loot',
        sourceCommand: 'GetUserSPNs.py',
        rawContent: '$krb5tgs$23$*svc_mssql$CORP*$MSSQLSvc*abc123456789def'
      },
      mockState
    );

    const kerbId = EvidenceEngine.identifyHash(kerbItem.id, mockState);
    expect(kerbId.hashMode).toBe(13100);
    expect(kerbId.identifiedType).toContain('Kerberos 5 TGS');
    expect(kerbId.teaches).toContain('hashcat -m 13100');
    expect(kerbItem.hashMetadata?.hashMode).toBe(13100);

    // 2. NTLM Hash
    const ntlmItem = EvidenceEngine.ingestEvidence(
      {
        title: 'SAM Database User Hash',
        type: 'credential',
        sourceCommand: 'secretsdump.py',
        rawContent: 'Administrator:500:aad3b435b51404eeaad3b435b51404ee:31d6cfe0d16ae931b73c59d7e0c089c0:::'
      },
      mockState
    );

    const ntlmId = EvidenceEngine.identifyHash(ntlmItem.id, mockState);
    expect(ntlmId.hashMode).toBe(1000);
    expect(ntlmId.identifiedType).toContain('NTLM');
  });

  // -------------------------------------------------------------------------
  // 5. Contextual Wordlist Builder
  // -------------------------------------------------------------------------
  it('builds contextual OSINT wordlists with mutations for cracking acceleration', () => {
    const builder = EvidenceEngine.addToWordlistBuilder('NexusCorp', mockState.id);
    expect(builder.words.length).toBeGreaterThan(3);
    expect(builder.words).toContain('NexusCorp');
    expect(builder.words.some((w) => w.includes('NexusCorp202'))).toBe(true);
    expect(builder.fileName).toBe('wordlist_osint_custom.txt');
  });

  // -------------------------------------------------------------------------
  // 6. Objective Submission Verification & Rejection
  // -------------------------------------------------------------------------
  it('requires reviewed evidence to complete objectives, rejecting invalid or unreviewed artifacts', () => {
    const scanItem = EvidenceEngine.ingestEvidence(
      {
        title: 'Perimeter Nmap Scan Report',
        type: 'scan_result',
        sourceCommand: 'nmap 10.0.1.5',
        rawContent: '22/tcp open ssh, 80/tcp open http'
      },
      mockState
    );

    // 1. Attempt submitting UNREVIEWED evidence -> REJECTED
    const unreviewedRes = EvidenceEngine.submitEvidenceForObjective(
      'obj_recon_perimeter',
      scanItem.id,
      mockState
    );
    expect(unreviewedRes.accepted).toBe(false);
    expect(unreviewedRes.reason).toContain('unreviewed');
    expect(mockState.objectives[0].isCompleted).toBe(false);

    // 2. Review the item
    EvidenceEngine.reviewItem(scanItem.id, mockState, 20);
    expect(scanItem.status).toBe('reviewed');

    // 3. Attempt submitting scan result to a PRIVESC objective -> REJECTED with specific reason
    const mismatchRes = EvidenceEngine.submitEvidenceForObjective(
      'obj_kerberoast_priv',
      scanItem.id,
      mockState
    );
    expect(mismatchRes.accepted).toBe(false);
    expect(mismatchRes.reason).toContain('Privilege escalation requires administrative proof');

    // 4. Submit matching evidence to RECON objective -> ACCEPTED
    const validRes = EvidenceEngine.submitEvidenceForObjective(
      'obj_recon_perimeter',
      scanItem.id,
      mockState
    );
    expect(validRes.accepted).toBe(true);
    expect(mockState.objectives[0].isCompleted).toBe(true);
    expect(scanItem.status).toBe('used');
  });

  // -------------------------------------------------------------------------
  // 7. Guided Insight Question & Bonus XP
  // -------------------------------------------------------------------------
  it('evaluates insight questions and awards bonus XP', () => {
    const credItem = EvidenceEngine.ingestEvidence(
      {
        title: 'Kerberoast Loot',
        type: 'credential',
        rawContent: '$krb5tgs$23$*svc_admin*CORP*1234'
      },
      mockState
    );

    const question = credItem.insightQuestion!;
    expect(question).toBeDefined();

    // Wrong answer
    const wrongRes = EvidenceEngine.answerInsightQuestion(credItem.id, 0, mockState);
    expect(wrongRes.correct).toBe(false);
    expect(wrongRes.bonusXp).toBe(0);

    // Correct answer (index 2 for mode 13100)
    const correctRes = EvidenceEngine.answerInsightQuestion(credItem.id, 2, mockState);
    expect(correctRes.correct).toBe(true);
    expect(correctRes.bonusXp).toBe(50);
  });
});
