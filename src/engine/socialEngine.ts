import type { SocialNPC } from './types';
import { SeededRandom } from './prng';

export type { SocialNPC };

export interface PhishingPretext {
  id: string;
  name: string;
  subject: string;
  category: 'it_security' | 'executive' | 'finance' | 'cloud_collab';
  authorityLevel: number; // 1-10
  urgencyLevel: number;   // 1-10
  technicalPlausibility: number; // 1-10
  bodyTemplate: string;
  recommendedDepartment: string;
}

export interface PhishingCampaignRequest {
  targetNpcId: string;
  pretextId: string;
  spoofedSender: string;
  weaponization: 'credential_harvester' | 'macro_document' | 'installer_dropper';
  personalizationTags: string[]; // e.g. ["use_real_department", "reference_stressor", "mimic_boss"]
}

export interface PhishingCampaignResult {
  success: boolean;
  score: number; // 0.0 - 1.0 (threshold > 0.5)
  narrative: string;
  victimReaction: string;
  harvestedCredentials?: { username: string; password: string; role: string };
  heatDelta: number;
  socAlertMessage?: string;
  xpReward: number;
  creditReward: number;
}

export const PRETEXT_TEMPLATES: PhishingPretext[] = [
  {
    id: 'it_mfa_update',
    name: 'Mandatory Active Directory MFA Enrollment',
    subject: '[ACTION REQUIRED] Mandatory Security Token Re-authentication by 17:00',
    category: 'it_security',
    authorityLevel: 8,
    urgencyLevel: 9,
    technicalPlausibility: 9,
    recommendedDepartment: 'IT Infrastructure',
    bodyTemplate: 'Attention {{name}},\n\nDue to scheduled domain controller security upgrades, your single sign-on authentication token will expire today. Please verify your corporate Active Directory credentials immediately at the link below to avoid account suspension.\n\nIT Security Operations'
  },
  {
    id: 'exec_wire_urgency',
    name: 'Confidential Executive Wire Instruction',
    subject: 'CONFIDENTIAL: Q3 Acquisition Escrow Authorization',
    category: 'executive',
    authorityLevel: 10,
    urgencyLevel: 8,
    technicalPlausibility: 7,
    recommendedDepartment: 'Finance & Accounting',
    bodyTemplate: 'Hi {{name}},\n\nI am currently in closed-door meetings with legal and cannot take calls. We need the attached settlement disbursement reviewed and verified against the treasury vault immediately.\n\nRegards,\nChief Executive Officer'
  },
  {
    id: 'cloud_doc_share',
    name: 'Encrypted Cloud Document Access Request',
    subject: 'HR Document: Updated Compensation & Performance Review Schedule',
    category: 'cloud_collab',
    authorityLevel: 6,
    urgencyLevel: 6,
    technicalPlausibility: 8,
    recommendedDepartment: 'Human Resources',
    bodyTemplate: 'Hello {{name}},\n\nA shared encrypted document has been assigned to you regarding: {{stressor}}.\n\nPlease authenticate via your corporate cloud identity provider to access the document.'
  },
  {
    id: 'vendor_invoice_audit',
    name: 'Disputed Cloud Infrastructure Invoice',
    subject: 'OVERDUE NOTICE: Suspended AWS/Azure Compute Capacity (Invoice #INV-9402)',
    category: 'finance',
    authorityLevel: 7,
    urgencyLevel: 8,
    technicalPlausibility: 8,
    recommendedDepartment: 'DevOps & Cloud',
    bodyTemplate: 'Attention {{name}},\n\nYour department cloud compute cluster will be de-provisioned in 4 hours due to an unpaid billing variance. Please review the attached remittance statement and confirm payment details.'
  }
];

export class SocialEngineeringEngine {
  /**
   * Deterministic Phishing evaluation based on Section 13 math
   */
  public static evaluateCampaign(
    npc: SocialNPC,
    campaign: PhishingCampaignRequest,
    arsenal: string[] = []
  ): PhishingCampaignResult {
    const pretext = PRETEXT_TEMPLATES.find(p => p.id === campaign.pretextId) || PRETEXT_TEMPLATES[0];

    // Factors
    const personalization = Math.min(1.0, campaign.personalizationTags.length * 0.4);
    const pretextMatch = npc.department.toLowerCase() === pretext.recommendedDepartment.toLowerCase() ? 1.0 : 0.4;
    const urgencyAppropriate = (pretext.urgencyLevel / 10) * 0.8;
    const authorityMatch = (pretext.authorityLevel / 10) * (npc.authorityBias / 10);
    const technicalPlausibility = (pretext.technicalPlausibility / 10);

    // Penalties
    let redFlags = 0.0;
    if (campaign.weaponization === 'installer_dropper' && npc.technicalLiteracy >= 6) {
      redFlags += 0.5; // Tech employees suspect .exe download
    }
    if (!campaign.spoofedSender.includes(npc.email.split('@')[1])) {
      redFlags += 0.3; // External lookalike domain spotted
    }

    const hasZeroDayMacro = arsenal.includes('zero_day_macro');
    const macroBonus = hasZeroDayMacro ? 0.15 : 0.0;

    // Formal Math Formula
    const score = (
      (personalization * 0.30) +
      (pretextMatch * 0.25) +
      (urgencyAppropriate * 0.15) +
      (authorityMatch * 0.15) +
      (technicalPlausibility * 0.15) -
      (redFlags * 0.30) -
      ((npc.technicalLiteracy / 10) * 0.15) +
      ((npc.stressLevel / 10) * 0.10) +
      ((npc.authorityBias / 10) * 0.10) +
      macroBonus
    );

    const isSuccess = score >= 0.50;

    if (isSuccess) {
      const macroNote = hasZeroDayMacro ? ' [Arsenal: Zero-Day Macro Loader active]' : '';
      return {
        success: true,
        score: Math.round(score * 100) / 100,
        narrative: `${npc.name} (${npc.role}) fell for the ${pretext.name} pretext. Under pressure from "${npc.stressors[0] || 'workload'}", they followed the link and submitted credentials.${macroNote}`,
        victimReaction: 'Victim submitted credentials into the harvesting portal without reporting.',
        harvestedCredentials: {
          username: npc.email.split('@')[0],
          password: 'Password2024!',
          role: npc.role,
        },
        heatDelta: 5,
        xpReward: 250,
        creditReward: 350,
      };
    } else {
      return {
        success: false,
        score: Math.round(score * 100) / 100,
        narrative: `${npc.name} (${npc.role}) spotted anomalies in the email headers and refused to open the attachment.`,
        victimReaction: 'Victim clicked "Report Phishing" in Outlook client, notifying the internal SOC.',
        heatDelta: 25, // SOC alerted!
        socAlertMessage: `Employee ${npc.name} reported suspicious spearphishing email spoofing "${campaign.spoofedSender}"`,
        xpReward: 50,
        creditReward: 0,
      };
    }
  }
}

/**
 * Deterministically generates realistic employee personas & OSINT targets for a company
 */
export function generateNPCsForCompany(
  targetCompany: string,
  industry: string = 'Enterprise Software',
  seed: string = 'PH-1001'
): SocialNPC[] {
  const rng = new SeededRandom(`${seed}_${targetCompany}_social`);
  const cleanDomain = targetCompany.toLowerCase().replace(/[^a-z0-9]/g, '') + '.corp';

  const industryStressors: Record<string, string[]> = {
    'FinTech & Banking': [
      'Quarterly SEC / SOX Audit Filing',
      'PCI-DSS 4.0 Attestation Deadline',
      'SWIFT Settlement Gateway Latency Spikes',
      'Anti-Money Laundering (AML) Model Recalibration',
    ],
    'Supply Chain & Logistics': [
      'Automated Warehouse ERP System Migration',
      'Cross-Docking EDI Dispatch Outage Window',
      'Global Fleet Telemetry Sync Latency',
      'Quarterly Logistics Vendor Contract Renewal',
    ],
    'Aerospace & Defense': [
      'ITAR Compliance Physical Security Audit',
      'Defense Supply Chain CMMC Level 3 Assessment',
      'Flight Guidance Telemetry Encryption Key Rotation',
      'Subcontractor Clearance Verification',
    ],
    'Cloud SaaS Infrastructure': [
      'Kubernetes Multi-Region Failover Drill',
      'AWS Cloud Spend Variance & Billing Review',
      'SOC 2 Type II Surveillance Audit',
      'Edge CDN SSL Certificate Expiration Window',
    ],
    'Biotech & Health Sciences': [
      'HIPAA Electronic Health Record Cloud Cutover',
      'FDA 21 CFR Part 11 Audit Trail Review',
      'Genomic Sequencer Cold Storage Backup',
      'Clinical Trial Patient Data Anonymization',
    ],
  };

  const genericStressors = [
    'Annual Active Directory Security Audit',
    'SSO Identity Provider Migration Window',
    'Executive Leadership Strategy Offsite',
    'Company-Wide Performance Appraisal Review',
  ];

  const pool = industryStressors[industry] || genericStressors;

  const rosterTemplates = [
    {
      id: 'npc_1',
      name: 'David Vance',
      role: 'IT Systems Administrator',
      department: 'IT Infrastructure',
      emailPrefix: 'd.vance',
      technicalLiteracy: 9,
      stressLevel: 8,
      authorityBias: 5,
      roleStressors: ['Server Migration Outage Window', 'Domain Controller Patching'],
    },
    {
      id: 'npc_2',
      name: 'Elena Rostova',
      role: 'Treasury & Accounts Specialist',
      department: 'Finance & Accounting',
      emailPrefix: 'e.rostova',
      technicalLiteracy: 4,
      stressLevel: 9,
      authorityBias: 8,
      roleStressors: ['Quarterly Financial Audit Deadline', 'Overdue Vendor Invoices'],
    },
    {
      id: 'npc_3',
      name: 'Marcus Chen',
      role: 'HR People Operations Coordinator',
      department: 'Human Resources',
      emailPrefix: 'm.chen',
      technicalLiteracy: 3,
      stressLevel: 6,
      authorityBias: 7,
      roleStressors: ['Annual Employee Review Cycle', 'New Hire Onboarding'],
    },
    {
      id: 'npc_4',
      name: 'Sarah Miller',
      role: 'Cloud DevOps Engineer',
      department: 'DevOps & Cloud',
      emailPrefix: 's.miller',
      technicalLiteracy: 8,
      stressLevel: 7,
      authorityBias: 4,
      roleStressors: ['Kubernetes Cluster Memory Leak', 'Cloud Infrastructure Cost Variance'],
    },
    {
      id: 'npc_5',
      name: 'Julian Sterling',
      role: 'Executive VP of Global Operations',
      department: 'Executive Office',
      emailPrefix: 'j.sterling',
      technicalLiteracy: 5,
      stressLevel: 9,
      authorityBias: 9,
      roleStressors: ['Board of Directors Q4 Strategy Briefing', 'Acquisition Due Diligence'],
    },
  ];

  return rosterTemplates.map((tmpl) => {
    const stressorA = rng.choice(tmpl.roleStressors);
    const stressorB = rng.choice(pool);
    return {
      id: tmpl.id,
      name: tmpl.name,
      role: tmpl.role,
      department: tmpl.department,
      email: `${tmpl.emailPrefix}@${cleanDomain}`,
      technicalLiteracy: tmpl.technicalLiteracy,
      stressLevel: tmpl.stressLevel,
      authorityBias: tmpl.authorityBias,
      stressors: [stressorA, stressorB],
    };
  });
}
