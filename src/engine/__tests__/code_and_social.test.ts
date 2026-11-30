// src/engine/__tests__/code_and_social.test.ts
import { describe, it, expect } from 'vitest';
import { CodeAuditor, CODE_AUDIT_CATALOG } from '../codeAuditor';
import { SocialEngineeringEngine, SocialNPC, PhishingCampaignRequest, generateNPCsForCompany } from '../socialEngine';

describe('CodeAuditor Engine', () => {
  it('returns false for non-existent challenge ID', () => {
    const res = CodeAuditor.validatePatch('unknown_challenge', 'print("hello")');
    expect(res.passed).toBe(false);
    expect(res.message).toContain('Challenge not found');
  });

  it('rejects unpatched code containing forbidden anti-patterns', () => {
    const sqli = CODE_AUDIT_CATALOG.find(c => c.id === 'sqli_concat')!;
    // Submit the vulnerable code as the patch
    const res = CodeAuditor.validatePatch(sqli.id, sqli.vulnerableCode);
    expect(res.passed).toBe(false);
    expect(res.message).toContain('Insecure pattern detected');
    expect(res.testCaseResults.every(tc => !tc.passed)).toBe(true);
  });

  it('rejects incomplete patches missing defensive controls', () => {
    const sqli = CODE_AUDIT_CATALOG.find(c => c.id === 'sqli_concat')!;
    // Code without f-string, but without parameterized placeholder either
    const incompleteCode = `def authenticate_user(db_cursor, username, password):
    query = "SELECT id, role FROM users WHERE active = 1"
    db_cursor.execute(query)
    return db_cursor.fetchone()`;
    const res = CodeAuditor.validatePatch(sqli.id, incompleteCode);
    expect(res.passed).toBe(false);
    expect(res.message).toContain('missing required defensive controls');
  });

  it('successfully validates reference patches for all catalog challenges', () => {
    for (const challenge of CODE_AUDIT_CATALOG) {
      const res = CodeAuditor.validatePatch(challenge.id, challenge.patchedReference);
      expect(res.passed, `Challenge ${challenge.id} reference patch failed: ${res.message}`).toBe(true);
      expect(res.testCaseResults.every(tc => tc.passed)).toBe(true);
    }
  });
});

describe('SocialEngineeringEngine', () => {
  const targetCFO: SocialNPC = {
    id: 'npc_cfo',
    name: 'Eleanor Vance',
    role: 'Chief Financial Officer',
    department: 'Finance & Accounting',
    email: 'evance@novacorp-global.internal',
    technicalLiteracy: 3,
    stressLevel: 9,
    authorityBias: 8,
    stressors: ['SEC Audit Q3', 'Board Dividend Review'],
  };

  const targetSysAdmin: SocialNPC = {
    id: 'npc_sysadmin',
    name: 'Marcus Brody',
    role: 'Lead Systems Architect',
    department: 'IT Infrastructure',
    email: 'mbrody@novacorp-global.internal',
    technicalLiteracy: 10,
    stressLevel: 2,
    authorityBias: 2,
    stressors: ['Kubernetes Cluster Migration'],
  };

  it('evaluates a highly tailored campaign to a vulnerable target as SUCCESS', () => {
    const campaign: PhishingCampaignRequest = {
      targetNpcId: targetCFO.id,
      pretextId: 'exec_wire_urgency',
      spoofedSender: 'ceo@novacorp-global.internal',
      weaponization: 'credential_harvester',
      personalizationTags: ['use_real_department', 'reference_stressor', 'mimic_boss'],
    };

    const result = SocialEngineeringEngine.evaluateCampaign(targetCFO, campaign);
    expect(result.success).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(0.5);
    expect(result.harvestedCredentials).toBeDefined();
    expect(result.harvestedCredentials?.username).toBe('evance');
    expect(result.heatDelta).toBe(5);
    expect(result.xpReward).toBeGreaterThan(0);
  });

  it('evaluates a suspicious dropper from an external domain to a technical target as FAILURE with SOC alert', () => {
    const campaign: PhishingCampaignRequest = {
      targetNpcId: targetSysAdmin.id,
      pretextId: 'vendor_invoice_audit', // Mismatches IT department
      spoofedSender: 'billing@fake-external-domain.com', // Mismatches internal domain
      weaponization: 'installer_dropper', // High red flag for technical employee
      personalizationTags: [],
    };

    const result = SocialEngineeringEngine.evaluateCampaign(targetSysAdmin, campaign);
    expect(result.success).toBe(false);
    expect(result.score).toBeLessThan(0.5);
    expect(result.harvestedCredentials).toBeUndefined();
    expect(result.heatDelta).toBe(25);
    expect(result.socAlertMessage).toBeDefined();
    expect(result.socAlertMessage).toContain('Marcus Brody');
  });

  it('deterministically generates realistic NPCs with domain and industry stressors', () => {
    const npcs = generateNPCsForCompany('Apex Financial Group', 'FinTech & Banking', 'SEED_123');
    expect(npcs.length).toBe(5);

    // Domain verification
    expect(npcs[0].email).toContain('@apexfinancialgroup.corp');
    expect(npcs[1].email).toContain('@apexfinancialgroup.corp');

    // Roles and departments verification
    const departments = npcs.map(n => n.department);
    expect(departments).toContain('IT Infrastructure');
    expect(departments).toContain('Finance & Accounting');
    expect(departments).toContain('Human Resources');
    expect(departments).toContain('DevOps & Cloud');

    // Industry-specific stressor verification
    const allStressors = npcs.flatMap(n => n.stressors);
    const hasFintechStressor = allStressors.some(s =>
      s.includes('SEC') || s.includes('SOX') || s.includes('PCI-DSS') || s.includes('SWIFT') || s.includes('AML')
    );
    expect(hasFintechStressor).toBe(true);

    // Consistency across identical seeds
    const npcsAgain = generateNPCsForCompany('Apex Financial Group', 'FinTech & Banking', 'SEED_123');
    expect(npcs[0].stressors).toEqual(npcsAgain[0].stressors);
    expect(npcs[0].name).toEqual(npcsAgain[0].name);
  });
});

