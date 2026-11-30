// src/engine/__tests__/itAdminStore.test.ts
// Unit tests for IT Admin Domain, Access Levels, IAM, and Database Privilege Governance

import { describe, it, expect, beforeEach } from 'vitest';
import { useITAdminStore } from '../../store/itAdminStore';

describe('IT Admin Store & Access Control Logic', () => {
  beforeEach(() => {
    useITAdminStore.getState().resetScenario();
  });

  describe('Initial State & Compliance', () => {
    it('initializes with tickets, users, and databases', () => {
      const state = useITAdminStore.getState();
      expect(state.company).toBe('Apex FinTech Global');
      expect(state.tickets.length).toBeGreaterThanOrEqual(5);
      expect(Object.keys(state.users)).toContain('sarah_dev');
      expect(Object.keys(state.users)).toContain('marcus_intern');
      expect(Object.keys(state.databases)).toContain('corp_production');
    });

    it('detects security violations on initial misconfigured setup', () => {
      const { score, violations } = useITAdminStore.getState().calculateCompliance();
      expect(score).toBeLessThan(70);
      expect(violations.length).toBeGreaterThan(0);

      const hasSarahAdmin = violations.some((v) => v.affectedUser === 'sarah_dev');
      expect(hasSarahAdmin).toBe(true);

      const hasDropViolation = violations.some((v) => v.title.includes('DROP'));
      expect(hasDropViolation).toBe(true);
    });
  });

  describe('IAM User Management Actions', () => {
    it('modifies user access level within bounds 1 to 6', () => {
      const { setUserAccessLevel } = useITAdminStore.getState();
      setUserAccessLevel('sarah_dev', 3);
      expect(useITAdminStore.getState().users.sarah_dev.accessLevel).toBe(3);

      // Clamp upper bound
      setUserAccessLevel('sarah_dev', 99);
      expect(useITAdminStore.getState().users.sarah_dev.accessLevel).toBe(6);

      // Clamp lower bound
      setUserAccessLevel('sarah_dev', -5);
      expect(useITAdminStore.getState().users.sarah_dev.accessLevel).toBe(1);

      // Verify audit log entry
      const latestLog = useITAdminStore.getState().auditLog[0];
      expect(latestLog.actor).toBe('IT_ADMIN');
      expect(latestLog.action).toBe('UPDATE_ACCESS_LEVEL');
    });

    it('toggles user group membership and updates audit trail', () => {
      const { toggleUserGroup } = useITAdminStore.getState();
      expect(useITAdminStore.getState().users.sarah_dev.assignedGroups).toContain('domain_admins');

      // Revoke
      toggleUserGroup('sarah_dev', 'domain_admins');
      expect(useITAdminStore.getState().users.sarah_dev.assignedGroups).not.toContain('domain_admins');

      // Re-grant
      toggleUserGroup('sarah_dev', 'domain_admins');
      expect(useITAdminStore.getState().users.sarah_dev.assignedGroups).toContain('domain_admins');
    });

    it('enforces multi-factor authentication (MFA)', () => {
      const { enforceMFA } = useITAdminStore.getState();
      expect(useITAdminStore.getState().users.sarah_dev.mfaEnabled).toBe(false);

      enforceMFA('sarah_dev', true);
      expect(useITAdminStore.getState().users.sarah_dev.mfaEnabled).toBe(true);

      enforceMFA('sarah_dev', false);
      expect(useITAdminStore.getState().users.sarah_dev.mfaEnabled).toBe(false);
    });

    it('toggles interactive shell access (/bin/bash vs /usr/sbin/nologin)', () => {
      const { toggleInteractiveShell } = useITAdminStore.getState();
      expect(useITAdminStore.getState().users.svc_backup_agent.interactiveShell).toBe(true);

      toggleInteractiveShell('svc_backup_agent');
      expect(useITAdminStore.getState().users.svc_backup_agent.interactiveShell).toBe(false);

      toggleInteractiveShell('svc_backup_agent');
      expect(useITAdminStore.getState().users.svc_backup_agent.interactiveShell).toBe(true);
    });

    it('toggles account lock status', () => {
      const { toggleAccountLock } = useITAdminStore.getState();
      expect(useITAdminStore.getState().users.elena_finance.accountLocked).toBe(false);

      toggleAccountLock('elena_finance');
      expect(useITAdminStore.getState().users.elena_finance.accountLocked).toBe(true);

      toggleAccountLock('elena_finance');
      expect(useITAdminStore.getState().users.elena_finance.accountLocked).toBe(false);
    });
  });

  describe('Database Table Access & Permissions Matrix', () => {
    it('grants and revokes table privileges', () => {
      const { grantDbPrivilege, revokeDbPrivilege } = useITAdminStore.getState();
      const dbId = 'corp_production';
      const table = 'transactions';
      const user = 'kevin_support';

      expect(useITAdminStore.getState().databases[dbId].tables[table].userGrants[user]).toBeUndefined();

      grantDbPrivilege(dbId, table, user, 'SELECT');
      expect(useITAdminStore.getState().databases[dbId].tables[table].userGrants[user]).toContain('SELECT');

      grantDbPrivilege(dbId, table, user, 'INSERT');
      expect(useITAdminStore.getState().databases[dbId].tables[table].userGrants[user]).toEqual(['SELECT', 'INSERT']);

      revokeDbPrivilege(dbId, table, user, 'SELECT');
      expect(useITAdminStore.getState().databases[dbId].tables[table].userGrants[user]).toEqual(['INSERT']);
    });

    it('executes SQL queries and evaluates permissions accurately', () => {
      const { executeSqlQuery } = useITAdminStore.getState();
      const dbId = 'corp_production';

      // 1. SELECT query as postgres superuser succeeds
      const adminSelect = executeSqlQuery(dbId, 'SELECT * FROM customers;', 'postgres');
      expect(adminSelect.success).toBe(true);
      expect(adminSelect.rows?.length).toBeGreaterThan(0);

      // 2. SELECT query as kevin_support on transactions fails initially (no grant)
      const unauthorizedSelect = executeSqlQuery(dbId, 'SELECT * FROM transactions;', 'kevin_support');
      expect(unauthorizedSelect.success).toBe(false);
      expect(unauthorizedSelect.output).toContain('Permission denied');

      // 3. GRANT SELECT via SQL console
      const grantSql = executeSqlQuery(dbId, 'GRANT SELECT ON transactions TO kevin_support;');
      expect(grantSql.success).toBe(true);

      // 4. SELECT now succeeds for user
      const selectAfter = executeSqlQuery(dbId, 'SELECT * FROM transactions;', 'kevin_support');
      expect(selectAfter.success).toBe(true);
      expect(selectAfter.rows?.length).toBeGreaterThan(0);

      // 5. REVOKE SELECT via SQL console
      const revokeSql = executeSqlQuery(dbId, 'REVOKE SELECT ON transactions FROM kevin_support;');
      expect(revokeSql.success).toBe(true);

      const selectRevoked = executeSqlQuery(dbId, 'SELECT * FROM transactions;', 'kevin_support');
      expect(selectRevoked.success).toBe(false);

      // 6. DROP TABLE simulated execution
      const dropAttempt = executeSqlQuery(dbId, 'DROP TABLE customers;', 'kevin_support');
      expect(dropAttempt.success).toBe(false);
      expect(dropAttempt.output).toContain('lacks DDL DROP privileges');
    });
  });

  describe('Ticket Verification & Least Privilege Resolution', () => {
    it('verifies ticket_101 failure before remediation and success after remediation', () => {
      const store = useITAdminStore.getState();

      // Step 1: Initial verification fails
      const checkInitial = store.verifyTicket('ticket_101');
      expect(checkInitial.resolved).toBe(false);
      expect(checkInitial.remainingChecks.length).toBeGreaterThan(0);

      // Step 2: Apply fixes for Sarah Connor
      // Demote to Tier 4
      store.setUserAccessLevel('sarah_dev', 4);
      // Revoke domain_admins & sudoers
      store.toggleUserGroup('sarah_dev', 'domain_admins');
      store.toggleUserGroup('sarah_dev', 'sudoers');
      // Enforce MFA
      store.enforceMFA('sarah_dev', true);
      // Revoke DROP and DELETE on customers & transactions
      store.revokeDbPrivilege('corp_production', 'customers', 'sarah_dev', 'DROP');
      store.revokeDbPrivilege('corp_production', 'customers', 'sarah_dev', 'DELETE');
      store.revokeDbPrivilege('corp_production', 'transactions', 'sarah_dev', 'DROP');
      store.revokeDbPrivilege('corp_production', 'transactions', 'sarah_dev', 'DELETE');
      // Revoke SELECT on payroll_salaries
      store.revokeDbPrivilege('corp_production', 'payroll_salaries', 'sarah_dev', 'SELECT');

      // Step 3: Verify ticket now resolves
      const checkResolved = useITAdminStore.getState().verifyTicket('ticket_101');
      expect(checkResolved.resolved).toBe(true);
      expect(checkResolved.remainingChecks.length).toBe(0);
      expect(useITAdminStore.getState().resolvedTicketIds).toContain('ticket_101');
    });

    it('resetScenario restores original baseline state', () => {
      const store = useITAdminStore.getState();
      store.setUserAccessLevel('sarah_dev', 1);
      store.enforceMFA('sarah_dev', true);
      expect(useITAdminStore.getState().users.sarah_dev.accessLevel).toBe(1);

      store.resetScenario();
      expect(useITAdminStore.getState().users.sarah_dev.accessLevel).toBe(6);
      expect(useITAdminStore.getState().users.sarah_dev.mfaEnabled).toBe(false);
      expect(useITAdminStore.getState().resolvedTicketIds.length).toBe(0);
    });
  });
});
