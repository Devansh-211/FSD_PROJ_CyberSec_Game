// src/engine/evidence/types.ts
// Domain types for Evidence Board, Artifact Analysis, and Knowledge Extraction (D9)

export type EvidenceType =
  | 'file_loot'
  | 'scan_result'
  | 'credential'
  | 'osint'
  | 'chat_transcript'
  | 'log';

export type EvidenceStatus = 'new' | 'reviewed' | 'used';

export interface ExtractedEntity {
  id: string;
  type: 'username' | 'host' | 'credential_hint' | 'hash' | 'flag' | 'osint_term';
  value: string;
  extractedAt: number;
}

export interface InsightQuestion {
  question: string;
  options: string[];
  correctOptionIndex: number;
  bonusXp: number;
  answered?: boolean;
  userAnswerIndex?: number;
  explanation: string;
}

export interface HashAnalysisResult {
  identifiedType: string;
  hashMode: number;
  hashDigest: string;
  description: string;
  teaches: string;
}

export interface EvidenceItem {
  id: string;
  title: string;
  type: EvidenceType;
  sourceCommand: string;
  sourceHostId?: string;
  discoveredAtSimSeconds: number;
  status: EvidenceStatus;
  tags: string[];
  rawContent: string;
  extractedEntities: ExtractedEntity[];
  isStarred?: boolean;
  annotation?: string;
  linkedEvidenceIds?: string[];
  hashMetadata?: {
    identifiedType?: string;
    hashMode?: number;
    hashDigest?: string;
  };
  guidanceHint?: string;
  insightQuestion?: InsightQuestion;
}

export interface WordlistBuilderState {
  words: string[];
  fileName: string;
  generatedAt: number;
}
