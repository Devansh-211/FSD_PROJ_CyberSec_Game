// src/data/itAdminData.ts
// Domain models and initial scenario data for IT Administration, Database Management & IAM Dojo

export interface AccessTierDefinition {
  level: number;
  name: string;
  badgeColor: string;
  description: string;
  allowedScope: string;
}

export const ACCESS_LEVEL_TIERS: AccessTierDefinition[] = [
  {
    level: 1,
    name: 'Level 1: Guest & Contractor',
    badgeColor: 'text-[#A1A1AA] border-[#3F3F46] bg-[#18181B]',
    description: 'Temporary external partner or vendor. Read-only access to designated public assets with time expiration.',
    allowedScope: 'Public knowledge base, non-confidential ticketing.',
  },
  {
    level: 2,
    name: 'Level 2: Internal Staff & Support',
    badgeColor: 'text-[#38BDF8] border-[#38BDF8]/40 bg-[#38BDF8]/10',
    description: 'General employees and front-line customer support. Internal documentation, masked customer lookups.',
    allowedScope: 'Employee directory, product catalog, masked support view.',
  },
  {
    level: 3,
    name: 'Level 3: Analyst & Auditor',
    badgeColor: 'text-[#10B981] border-[#10B981]/40 bg-[#10B981]/10',
    description: 'Data analysts and compliance officers. Read-only queries on staging and sanitized analytics data.',
    allowedScope: 'Staging databases, anonymized analytics logs, compliance reporting.',
  },
  {
    level: 4,
    name: 'Level 4: Developer & Operator',
    badgeColor: 'text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/10',
    description: 'Software engineers and DevOps personnel. Full development database access; strictly read-only on production.',
    allowedScope: 'Staging DB (full DML), Git repos, staging infrastructure SSH.',
  },
  {
    level: 5,
    name: 'Level 5: Database Administrator',
    badgeColor: 'text-[#EC4899] border-[#EC4899]/40 bg-[#EC4899]/10',
    description: 'Dedicated database administrators and DB architects. Table schema migrations, index tuning, user grants.',
    allowedScope: 'Production DB schema management, connection pools, backup maintenance.',
  },
  {
    level: 6,
    name: 'Level 6: Domain & Security Admin',
    badgeColor: 'text-[#F43F5E] border-[#F43F5E]/40 bg-[#F43F5E]/10',
    description: 'Enterprise identity architects and security incident handlers. Global directory federation, superuser privileges.',
    allowedScope: 'Active Directory / IAM identity provider, root SSH, break-glass vaults.',
  },
];

export interface ITEmployee {
  id: string;
  name: string;
  username: string;
  email: string;
  department: 'Engineering' | 'Marketing' | 'Finance' | 'Customer Support' | 'Operations' | 'Security';
  roleTitle: string;
  accessLevel: number;
  mfaEnabled: boolean;
  accountLocked: boolean;
  interactiveShell: boolean;
  assignedGroups: string[];
  notes: string;
}

export type DbPrivilege = 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE' | 'DROP';

export interface ITDatabaseTable {
  name: string;
  classification: 'Public' | 'Internal' | 'Confidential' | 'Restricted/PCI' | 'PII';
  description: string;
  columns: { name: string; type: string; isSensitive: boolean }[];
  sampleData: Record<string, any>[];
  userGrants: Record<string, DbPrivilege[]>; // username -> privileges
}

export interface ITDatabase {
  id: string;
  name: string;
  environment: 'Production' | 'Staging';
  tables: Record<string, ITDatabaseTable>;
}

export interface ITTicket {
  id: string;
  ticketNumber: string;
  title: string;
  submitter: string;
  submitterRole: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  category: 'Least Privilege' | 'Privilege Creep' | 'Database Security' | 'Service Account' | 'Data Protection';
  description: string;
  conceptTitle: string;
  conceptExplanation: string;
  instructions: string[];
  xpReward: number;
  creditsReward: number;
}

export const INITIAL_IT_USERS: Record<string, ITEmployee> = {
  sarah_dev: {
    id: 'user_sarah',
    name: 'Sarah Connor',
    username: 'sarah_dev',
    email: 'sarah.connor@apexfintech.corp',
    department: 'Engineering',
    roleTitle: 'Junior Web Developer',
    accessLevel: 6, // MISCONFIGURATION: Over-privileged!
    mfaEnabled: false, // MISCONFIGURATION: Missing MFA!
    accountLocked: false,
    interactiveShell: true,
    assignedGroups: ['domain_admins', 'developers', 'sudoers'], // Dangerous!
    notes: 'Onboarded 2 days ago. Was granted Domain Admins temporarily by a colleague.',
  },
  marcus_intern: {
    id: 'user_marcus',
    name: 'Marcus Vance',
    username: 'marcus_intern',
    email: 'marcus.vance@apexfintech.corp',
    department: 'Marketing',
    roleTitle: 'Growth & Content Intern',
    accessLevel: 4, // MISCONFIGURATION: Intern given developer level!
    mfaEnabled: false,
    accountLocked: false,
    interactiveShell: true,
    assignedGroups: ['marketing', 'developers', 'database_admins'], // Dangerous!
    notes: 'Requested access to test marketing banners. Accidental assignment to DB admin.',
  },
  elena_finance: {
    id: 'user_elena',
    name: 'Elena Rostova',
    username: 'elena_finance',
    email: 'elena.rostova@apexfintech.corp',
    department: 'Finance',
    roleTitle: 'Financial Controller',
    accessLevel: 3,
    mfaEnabled: true,
    accountLocked: false,
    interactiveShell: false,
    assignedGroups: ['finance'],
    notes: 'Needs access to monthly transactions and payroll reconciliation.',
  },
  kevin_support: {
    id: 'user_kevin',
    name: 'Kevin Zhao',
    username: 'kevin_support',
    email: 'kevin.zhao@apexfintech.corp',
    department: 'Customer Support',
    roleTitle: 'Support Specialist',
    accessLevel: 2,
    mfaEnabled: false,
    accountLocked: false,
    interactiveShell: false,
    assignedGroups: ['support'],
    notes: 'Handles customer inquiries. Should not see raw payment or salary tables.',
  },
  svc_backup_agent: {
    id: 'user_backup',
    name: 'Automated Backup Daemon',
    username: 'svc_backup_agent',
    email: 'svc-backup@apexfintech.corp',
    department: 'Operations',
    roleTitle: 'Backup Service Account',
    accessLevel: 5,
    mfaEnabled: false,
    accountLocked: false,
    interactiveShell: true, // MISCONFIGURATION: Service account with interactive login!
    assignedGroups: ['service_accounts', 'sudoers'],
    notes: 'Runs nightly dump scripts. Should have no interactive shell or DDL DROP rights.',
  },
};

export const INITIAL_IT_DATABASES: Record<string, ITDatabase> = {
  corp_production: {
    id: 'corp_production',
    name: 'corp_production',
    environment: 'Production',
    tables: {
      customers: {
        name: 'customers',
        classification: 'PII',
        description: 'Customer contact information and account registration details.',
        columns: [
          { name: 'id', type: 'INT PRIMARY KEY', isSensitive: false },
          { name: 'full_name', type: 'VARCHAR(100)', isSensitive: true },
          { name: 'email', type: 'VARCHAR(150)', isSensitive: true },
          { name: 'phone', type: 'VARCHAR(20)', isSensitive: true },
          { name: 'masked_card', type: 'VARCHAR(25)', isSensitive: true },
          { name: 'account_status', type: 'VARCHAR(20)', isSensitive: false },
        ],
        sampleData: [
          { id: 101, full_name: 'Alice Henderson', email: 'alice.h@gmail.com', phone: '+1-555-0192', masked_card: '•••• •••• •••• 4812', account_status: 'ACTIVE' },
          { id: 102, full_name: 'David Miller', email: 'dmiller@enterprise.org', phone: '+1-555-0834', masked_card: '•••• •••• •••• 9015', account_status: 'ACTIVE' },
          { id: 103, full_name: 'Sophia Chen', email: 'schen@innovate.co', phone: '+1-555-4721', masked_card: '•••• •••• •••• 3349', account_status: 'ACTIVE' },
        ],
        userGrants: {
          sarah_dev: ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'DROP'], // Excessive!
          marcus_intern: ['SELECT', 'DROP'], // Excessive!
          kevin_support: ['SELECT'],
          elena_finance: ['SELECT'],
          svc_backup_agent: ['SELECT', 'DROP'], // Should not have DROP!
        },
      },
      transactions: {
        name: 'transactions',
        classification: 'Restricted/PCI',
        description: 'Settlement transactions, currency amounts, and merchant ledger entries.',
        columns: [
          { name: 'txn_id', type: 'UUID PRIMARY KEY', isSensitive: false },
          { name: 'customer_id', type: 'INT REFERENCES customers', isSensitive: false },
          { name: 'amount_usd', type: 'DECIMAL(12,2)', isSensitive: true },
          { name: 'merchant', type: 'VARCHAR(100)', isSensitive: false },
          { name: 'status', type: 'VARCHAR(20)', isSensitive: false },
          { name: 'timestamp', type: 'TIMESTAMPTZ', isSensitive: false },
        ],
        sampleData: [
          { txn_id: 'a9f2-4e1b-8012', customer_id: 101, amount_usd: 1250.00, merchant: 'Cloud Hosting AWS', status: 'SETTLED', timestamp: '2026-10-16 14:22:10 UTC' },
          { txn_id: 'c4e8-71b3-9094', customer_id: 102, amount_usd: 84000.50, merchant: 'Apex Liquidity Pool', status: 'SETTLED', timestamp: '2026-10-16 15:40:02 UTC' },
          { txn_id: 'f102-192a-3381', customer_id: 103, amount_usd: 350.00, merchant: 'Hardware Suppliers Inc', status: 'PENDING', timestamp: '2026-10-16 16:01:45 UTC' },
        ],
        userGrants: {
          sarah_dev: ['SELECT', 'DELETE', 'DROP'], // Excessive!
          marcus_intern: ['SELECT', 'DROP'], // Excessive!
          elena_finance: [], // Lacks access! Needs SELECT
          svc_backup_agent: ['SELECT', 'DROP'],
        },
      },
      payroll_salaries: {
        name: 'payroll_salaries',
        classification: 'Confidential',
        description: 'Employee compensation, executive salary bands, and bank accounts.',
        columns: [
          { name: 'employee_id', type: 'INT PRIMARY KEY', isSensitive: false },
          { name: 'legal_name', type: 'VARCHAR(100)', isSensitive: true },
          { name: 'base_salary_annual', type: 'DECIMAL(12,2)', isSensitive: true },
          { name: 'bonus_target', type: 'DECIMAL(12,2)', isSensitive: true },
          { name: 'routing_num', type: 'VARCHAR(30)', isSensitive: true },
        ],
        sampleData: [
          { employee_id: 1, legal_name: 'CEO Bradley Vance', base_salary_annual: 450000.00, bonus_target: 200000.00, routing_num: '•••• ••902' },
          { employee_id: 2, legal_name: 'Elena Rostova', base_salary_annual: 165000.00, bonus_target: 35000.00, routing_num: '•••• ••441' },
          { employee_id: 3, legal_name: 'Sarah Connor', base_salary_annual: 92000.00, bonus_target: 10000.00, routing_num: '•••• ••812' },
        ],
        userGrants: {
          sarah_dev: ['SELECT'], // Excessive!
          marcus_intern: ['SELECT'], // Excessive!
          kevin_support: ['SELECT'], // Excessive!
          elena_finance: ['SELECT', 'UPDATE'],
          svc_backup_agent: ['SELECT'],
        },
      },
      product_catalog: {
        name: 'product_catalog',
        classification: 'Public',
        description: 'Public merchandise, service subscription tiers, and API plan limits.',
        columns: [
          { name: 'sku', type: 'VARCHAR(50) PRIMARY KEY', isSensitive: false },
          { name: 'title', type: 'VARCHAR(100)', isSensitive: false },
          { name: 'price_usd', type: 'DECIMAL(8,2)', isSensitive: false },
          { name: 'tier', type: 'VARCHAR(20)', isSensitive: false },
        ],
        sampleData: [
          { sku: 'APX-CORE-01', title: 'Apex Core Platform API', price_usd: 499.00, tier: 'Starter' },
          { sku: 'APX-ENT-99', title: 'Enterprise Dedicated Liquidity Node', price_usd: 4999.00, tier: 'Enterprise' },
        ],
        userGrants: {
          sarah_dev: ['SELECT', 'INSERT', 'UPDATE'],
          marcus_intern: ['SELECT'],
          kevin_support: ['SELECT'],
          elena_finance: ['SELECT'],
          svc_backup_agent: ['SELECT'],
        },
      },
    },
  },
  corp_staging: {
    id: 'corp_staging',
    name: 'corp_staging',
    environment: 'Staging',
    tables: {
      customers_sandbox: {
        name: 'customers_sandbox',
        classification: 'Internal',
        description: 'Sanitized dummy customer records for development and testing.',
        columns: [
          { name: 'id', type: 'INT PRIMARY KEY', isSensitive: false },
          { name: 'dummy_name', type: 'VARCHAR(100)', isSensitive: false },
          { name: 'test_email', type: 'VARCHAR(150)', isSensitive: false },
        ],
        sampleData: [
          { id: 901, dummy_name: 'Test Customer Alpha', test_email: 'test01@example.com' },
          { id: 902, dummy_name: 'Test Customer Beta', test_email: 'test02@example.com' },
        ],
        userGrants: {
          sarah_dev: ['SELECT', 'INSERT', 'UPDATE'],
        },
      },
    },
  },
};

export const IT_TICKETS: ITTicket[] = [
  {
    id: 'ticket_101',
    ticketNumber: 'TICK-101',
    title: 'New Junior Developer Onboarding & Least Privilege Audit',
    submitter: 'Alex Rivera',
    submitterRole: 'Lead Security Architect',
    priority: 'Critical',
    category: 'Least Privilege',
    description: 'Sarah Connor (sarah_dev) was onboarded as Junior Web Developer. A misconfiguration gave her Domain Admins group and full DROP/DELETE privileges on the production database! In addition, her account is missing multi-factor authentication (MFA).',
    conceptTitle: 'The Principle of Least Privilege (PoLP)',
    conceptExplanation: 'Users, programs, and processes must only be granted the minimum necessary permissions required to fulfill their job duties. Blanket administrative rights (e.g. Domain Admins or DROP TABLE on production) create massive blast radiuses for credential theft and accidental data loss.',
    instructions: [
      'Navigate to IAM & ACCESS LEVELS.',
      'Select Sarah Connor (sarah_dev) and adjust Access Level to Level 4: Developer & Operator.',
      'Revoke the "domain_admins" and "sudoers" groups, keeping only "developers".',
      'Enforce Multi-Factor Authentication (MFA) on her account.',
      'Navigate to DATABASE MANAGEMENT and revoke DROP and DELETE privileges on corp_production tables (customers, transactions, payroll_salaries).',
      'Ensure Sarah has SELECT, INSERT, UPDATE on staging database.',
      'Click VERIFY & RESOLVE to submit this ticket.',
    ],
    xpReward: 150,
    creditsReward: 300,
  },
  {
    id: 'ticket_102',
    ticketNumber: 'TICK-102',
    title: 'Marketing Intern Privilege Creep Remediation',
    submitter: 'Marcus Vance',
    submitterRole: 'HR & Compliance Audit',
    priority: 'High',
    category: 'Privilege Creep',
    description: 'Quarterly access auditing flagged that Marcus Vance (marcus_intern) in Marketing was granted database administrator rights and DROP TABLE permissions on production transactions during an emergency marketing push. This violates Separation of Duties (SoD).',
    conceptTitle: 'Separation of Duties & Privilege Creep',
    conceptExplanation: 'Privilege creep happens when users accumulate rights over time as they change roles or participate in one-off projects, without prior rights being removed. Interns and non-technical staff must never possess administrative or DDL (DROP TABLE) database permissions.',
    instructions: [
      'In IAM & ACCESS LEVELS, downgrade Marcus Vance to Level 1: Guest & Contractor (or Level 2).',
      'Revoke "database_admins" and "developers" groups; keep only "marketing".',
      'In DATABASE MANAGEMENT, revoke DROP and SELECT permissions on "transactions" and "payroll_salaries" in corp_production.',
      'Ensure Marcus only has SELECT access to product_catalog or non-confidential tables.',
      'Verify and resolve the ticket.',
    ],
    xpReward: 125,
    creditsReward: 250,
  },
  {
    id: 'ticket_103',
    ticketNumber: 'TICK-103',
    title: 'Confidential Payroll & Salaries Table Lockdown',
    submitter: 'Victoria Vance',
    submitterRole: 'Chief Financial Officer',
    priority: 'Critical',
    category: 'Database Security',
    description: 'The executive team discovered that the payroll_salaries table in corp_production has open SELECT access to general support, developer, and intern accounts. Simultaneously, Financial Controller Elena Rostova (elena_finance) is unable to query transactions.',
    conceptTitle: 'Discretionary Access Control (DAC) & Table Segmentation',
    conceptExplanation: 'Confidential HR and financial data must be segmented. Regular users, support agents, and developers should have ZERO access to salary tables. Database tables containing financial amounts require role-based grants strictly scoped to accounting personnel.',
    instructions: [
      'In DATABASE MANAGEMENT (corp_production), inspect the "payroll_salaries" table.',
      'Revoke SELECT privileges on payroll_salaries from sarah_dev, marcus_intern, and kevin_support.',
      'Ensure only elena_finance (and administrative backup) retain SELECT on payroll_salaries.',
      'Grant SELECT on "transactions" table to elena_finance so she can reconcile accounts.',
      'Verify and resolve the ticket.',
    ],
    xpReward: 175,
    creditsReward: 350,
  },
  {
    id: 'ticket_104',
    ticketNumber: 'TICK-104',
    title: 'Service Account Hardening & Shell Disabling',
    submitter: 'DevOps & Site Reliability',
    submitterRole: 'SRE Team Lead',
    priority: 'High',
    category: 'Service Account',
    description: 'Automated backup agent svc_backup_agent currently has an interactive login shell, sudoers group membership, and DROP privileges on production databases. If this service account credential leaks, attackers gain immediate interactive root takeover.',
    conceptTitle: 'Service Account Hardening & Interactive Login Disabling',
    conceptExplanation: 'Non-human service accounts (daemons, automated backups, cronjobs) should never have interactive terminal logins (/bin/false or /usr/sbin/nologin) or sudo privileges. Backups only require read-only SELECT permissions to create dumps.',
    instructions: [
      'In IAM & ACCESS LEVELS, select svc_backup_agent.',
      'Disable Interactive Shell (set interactive shell to false).',
      'Revoke "sudoers" group membership.',
      'In DATABASE MANAGEMENT, revoke DROP privileges on customers and transactions from svc_backup_agent, leaving SELECT intact.',
      'Verify and resolve the ticket.',
    ],
    xpReward: 150,
    creditsReward: 300,
  },
  {
    id: 'ticket_105',
    ticketNumber: 'TICK-105',
    title: 'Customer PII Protection & Support Agent MFA Enforcement',
    submitter: 'Data Protection Officer (DPO)',
    submitterRole: 'Privacy & GDPR Auditor',
    priority: 'Medium',
    category: 'Data Protection',
    description: 'Support specialist Kevin Zhao (kevin_support) handles sensitive customer inquiries and has access to the customers table. However, his account does not have MFA enabled, and he still has lingering read rights to payroll_salaries.',
    conceptTitle: 'Multi-Factor Authentication (MFA) & PII Protection',
    conceptExplanation: 'Any account with access to Personally Identifiable Information (PII) or customer records must be protected by Multi-Factor Authentication (MFA) to prevent adversary-in-the-middle or credential-stuffing breaches.',
    instructions: [
      'In IAM & ACCESS LEVELS, select Kevin Zhao (kevin_support).',
      'Enforce Multi-Factor Authentication (MFA).',
      'Confirm Kevin has Level 2: Internal Staff & Support.',
      'Verify Kevin only has SELECT on "customers" and "product_catalog", with NO permissions on "payroll_salaries" or "transactions".',
      'Verify and resolve the ticket.',
    ],
    xpReward: 120,
    creditsReward: 200,
  },
];
