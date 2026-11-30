// src/data/gigs.ts
// Always-available freelance micro-gigs with diminishing returns (D5, D8)

export interface FreelanceGig {
  id: string;
  title: string;
  client: string;
  difficulty: 1 | 2;
  description: string;
  baseRewardCredits: number;
  baseRewardXP: number;
  timeLimitSimMinutes: number;
  taskType: 'recon' | 'crack' | 'web' | 'osint';
  targetHost: string;
  targetIP: string;
}

export const FREELANCE_GIGS: FreelanceGig[] = [
  {
    id: 'gig_dns_recon_01',
    title: 'External DNS Zone Sanity Sweep',
    client: 'Apex Retail Group',
    difficulty: 1,
    description: 'Verify public subnets and open port footprint on newly registered staging gateway.',
    baseRewardCredits: 120,
    baseRewardXP: 40,
    timeLimitSimMinutes: 15,
    taskType: 'recon',
    targetHost: 'staging-gw.apexretail.net',
    targetIP: '10.0.8.12',
  },
  {
    id: 'gig_hash_verify_02',
    title: 'Recover Dormant Contractor Hash',
    client: 'Helix Logistics',
    difficulty: 1,
    description: 'Cracking test against a legacy MD5/NTLM hash dumped from old staging database backup.',
    baseRewardCredits: 150,
    baseRewardXP: 50,
    timeLimitSimMinutes: 20,
    taskType: 'crack',
    targetHost: 'auth-archive.helixlogistics.com',
    targetIP: '10.0.9.45',
  },
  {
    id: 'gig_web_robots_03',
    title: 'Public Web Asset Endpoint Audit',
    client: 'Zenith FinTech Labs',
    difficulty: 1,
    description: 'Crawl exposed HTTP endpoints and robots.txt entries to detect accidental leak of API keys.',
    baseRewardCredits: 140,
    baseRewardXP: 45,
    timeLimitSimMinutes: 15,
    taskType: 'web',
    targetHost: 'portal-test.zenithfin.io',
    targetIP: '10.0.12.80',
  },
  {
    id: 'gig_ad_enum_04',
    title: 'Active Directory User SPN Audit',
    client: 'Pinnacle Municipal Hospital',
    difficulty: 2,
    description: 'Request Kerberos service tickets to verify if any service accounts use weak pre-shared passwords.',
    baseRewardCredits: 260,
    baseRewardXP: 90,
    timeLimitSimMinutes: 25,
    taskType: 'recon',
    targetHost: 'dc01.pinnaclehealth.internal',
    targetIP: '10.0.15.5',
  },
  {
    id: 'gig_log_hygiene_05',
    title: 'Audit EDR Syslog Forwarder',
    client: 'Vanguard Security Corp',
    difficulty: 2,
    description: 'Generate controlled test traffic to ensure external syslog collector captures offensive events.',
    baseRewardCredits: 280,
    baseRewardXP: 100,
    timeLimitSimMinutes: 30,
    taskType: 'osint',
    targetHost: 'syslog-collector.vanguardsec.net',
    targetIP: '10.0.22.100',
  },
];

/**
 * Calculates payout with diminishing returns:
 * 1st completion: 100%
 * 2nd completion: 80%
 * 3rd completion: 65%
 * 4th+ completion: minimum floor 50% (never drops below 50% so broke player can always earn)
 */
export function calculateGigReward(gig: FreelanceGig, completions: number = 0): {
  credits: number;
  xp: number;
} {
  const multipliers = [1.0, 0.8, 0.65, 0.55];
  const factor = completions < multipliers.length ? multipliers[completions] : 0.50;

  return {
    credits: Math.max(50, Math.round(gig.baseRewardCredits * factor)),
    xp: Math.max(20, Math.round(gig.baseRewardXP * factor)),
  };
}
