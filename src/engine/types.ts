// src/engine/types.ts
// PHANTOM // OS — Core Domain Models & Types

export type ScreenState = 'landing' | 'title' | 'profile_select' | 'login' | 'admin' | 'hub' | 'workspace' | 'defense' | 'debrief' | 'dojo' | 'campaign' | 'bazaar' | 'it_admin';

export type PlayerRank = 
  | 'Script Kiddie' 
  | 'Trainee' 
  | 'Junior Operator' 
  | 'Red Team Associate' 
  | 'Senior Operator' 
  | 'Lead Operator' 
  | 'Ghost';

export interface ProfileRecord {
  id: string;
  handle: string;
  avatar: string;
  rank: PlayerRank;
  xp: number;
  credits: number;
  rep: number;
  createdAt: string;
  lastPlayed: string;
  hasSeenSafetyNotice: boolean;
  unlockedSkills: string[];
  arsenal?: string[];
  pinHash?: string;
  salt?: string;
  isProtected?: boolean;
}

export interface ProgressRecord {
  profileId: string;
  completedOperations: string[];
  totalPlayTimeSeconds: number;
  unlockedAchievements: string[];
  highestRank: PlayerRank;
}

export interface StatsRecord {
  profileId: string;
  operationsCompleted: number;
  operationsFailed: number;
  hostsCompromised: number;
  credentialsCracked: number;
  objectivesCompleted: number;
  timesBurned: number;
  stealthCompletions: number;
}

export interface AchievementRecord {
  id: string;
  profileId: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export interface ReportRecord {
  id: string;
  profileId: string;
  operationId: string;
  title: string;
  targetCompany: string;
  score: number;
  grade: 'PHANTOM' | 'GOLD' | 'SILVER' | 'BRONZE' | 'FAILED';
  findingsCount: number;
  markdownContent: string;
  createdAt: string;
  walkthroughAssisted?: boolean;
}

// === OPERATION & TARGET DOMAIN ===

export type OperationDifficulty = 1 | 2 | 3 | 4 | 5;

export type OperationStatus = 'briefing' | 'active' | 'completed' | 'failed' | 'aborted';

export interface DiscoveredFact {
  id: string;
  key: string;
  label: string;
  value: string;
  discoveredAt: number;
  hostId?: string;
  category: 'network' | 'credential' | 'service' | 'intel' | 'vulnerability';
}

export interface Credential {
  id: string;
  username: string;
  password?: string;
  hash?: string;
  hashType?: 'ntlm' | 'sha256' | 'bcrypt';
  isCracked: boolean;
  domain?: string;
  hostId?: string;
  role: 'user' | 'service' | 'admin' | 'domain_admin';
}

export interface ServiceInfo {
  port: number;
  protocol: 'tcp' | 'udp';
  name: string;
  version: string;
  banner?: string;
  vulnerabilityId?: string;
  state: 'open' | 'filtered' | 'closed';
}

export type ADEdgeType =
  | 'MemberOf'
  | 'AdminTo'
  | 'HasSession'
  | 'CanRDP'
  | 'GenericAll'
  | 'ForceChangePassword'
  | 'WriteDACL'
  | 'DCSync'
  | 'Contains'
  | 'GPLink'
  | 'Pivot';

export interface ADEdge {
  id: string;
  source: string;
  target: string;
  type: ADEdgeType;
  label?: string;
  detail?: string;
}

export interface NetworkInterface {
  name: string;       // e.g. eth0, eth1
  ip: string;         // dotted-decimal
  prefix: number;     // CIDR prefix length
  mac?: string;
}

export interface HostNode {
  id: string;
  hostname: string;
  ip: string;
  os: 'Linux' | 'Windows Server' | 'Debian' | 'Ubuntu' | 'FreeBSD';
  subnet: string;
  status: 'discovered' | 'reconned' | 'compromised' | 'admin_access' | 'isolated' | 'burned';
  services: ServiceInfo[];
  compromiseLevel: 'none' | 'user' | 'root';
  isPivoted: boolean;
  pivotSourceId?: string;
  isCrownJewel?: boolean;
  files?: Record<string, string>; // Virtual files in filesystem: path -> content
  interfaces?: NetworkInterface[];  // Dual-NIC for pivot hosts (D1)
}

export interface OperationObjective {
  id: string;
  description: string;
  isCompleted: boolean;
  isCrownJewel: boolean;
  category: 'recon' | 'initial_access' | 'pivot' | 'privesc' | 'loot' | 'exfil';
  xpReward: number;
  creditReward: number;
}

export interface DetectionState {
  network: number;   // 0 - 100
  host: number;      // 0 - 100
  identity: number;  // 0 - 100
  web: number;       // 0 - 100
  email: number;     // 0 - 100
  overall: number;   // 0 - 100
  tier: 'green' | 'amber' | 'red' | 'burn';
  burnedAssets: string[];
  socFeed: SOCAlert[];
}

export interface SOCAlert {
  id: string;
  timestamp: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  source: string;
  message: string;
  sourceIp?: string;
  targetHost?: string;
  mitreTechnique?: string;
  triaged?: boolean;
  ruleName?: string;
  channel?: 'network' | 'host' | 'identity' | 'web' | 'email';
}

export interface SocialNPC {
  id: string;
  name: string;
  role: string;
  department: string;
  email: string;
  technicalLiteracy: number; // 1-10 (high = skeptical)
  stressLevel: number;       // 1-10 (high = rushed/distracted)
  authorityBias: number;     // 1-10 (high = trusts leadership requests)
  stressors: string[];       // e.g. ["Upcoming SEC Audit", "New Cloud Migration"]
}

export interface OperationState {
  id: string;
  profileId: string;
  seed: string;
  title: string;
  clientName: string;
  targetCompany: string;
  industry: string;
  difficulty: OperationDifficulty;
  status: OperationStatus;
  startedAt: string;
  elapsedSeconds: number;
  parTimeSeconds: number;
  hosts: Record<string, HostNode>;
  facts: DiscoveredFact[];
  credentials: Credential[];
  objectives: OperationObjective[];
  detection: DetectionState;
  activeHostId: string;
  currentDirectory: string;
  adEdges?: ADEdge[];
  npcs?: SocialNPC[];
  evidenceLocker?: import('./evidence/types').EvidenceItem[];
  customWordlist?: string[];
  walkthroughAssisted?: boolean;
}

// === EVENT BUS TYPES ===

export type GameEvent =
  | { type: 'COMMAND_EXECUTED'; command: string; hostId: string; output: string }
  | { type: 'HOST_DISCOVERED'; hostId: string }
  | { type: 'HOST_COMPROMISED'; hostId: string; level: 'user' | 'root'; techniqueId?: string }
  | { type: 'FACT_DISCOVERED'; fact: DiscoveredFact }
  | { type: 'CREDENTIAL_FOUND'; credential: Credential }
  | { type: 'CREDENTIAL_CRACKED'; credentialId: string; password: string }
  | { type: 'DETECTION_CHANGED'; delta: number; channel: 'network' | 'host' | 'identity' | 'web' | 'email'; reason: string }
  | { type: 'ASSET_BURNED'; assetId: string; reason: string }
  | { type: 'OBJECTIVE_COMPLETED'; objectiveId: string }
  | { type: 'OPERATION_FINISHED'; operationId: string; won: boolean }
  | { type: 'ACHIEVEMENT_UNLOCKED'; achievement: AchievementRecord }
  | { type: 'LESSON_COMPLETED'; lesson: any }
  | { type: 'HTTP_REQUEST_SENT'; request: any }
  | { type: 'EVIDENCE_INGESTED'; item: any }
  | { type: 'EVIDENCE_REVIEWED'; evidenceId: string; simSecondsCost: number }
  | { type: 'NOTIFICATION'; title: string; message: string; severity?: 'info' | 'warning' | 'error' | 'success' };
