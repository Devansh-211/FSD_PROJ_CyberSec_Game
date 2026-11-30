// src/store/itAdminStore.ts
// Zustand store for IT Administration, IAM Access Control, and Database Security

import { create } from 'zustand';
import {
  ITEmployee,
  ITDatabase,
  ITTicket,
  DbPrivilege,
  INITIAL_IT_USERS,
  INITIAL_IT_DATABASES,
  IT_TICKETS,
} from '../data/itAdminData';
import { saveProfileDomainState, loadProfileDomainState } from '../db/persistence';
import { useProfileStore } from './profileStore';

export interface AuditLogItem {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  details: string;
  status: 'SUCCESS' | 'WARNING' | 'VIOLATION' | 'INFO';
}

export interface SecurityViolation {
  id: string;
  severity: 'critical' | 'high' | 'medium';
  title: string;
  description: string;
  affectedUser?: string;
  affectedTable?: string;
}

interface ITAdminState {
  company: string;
  activeTicketId: string;
  tickets: ITTicket[];
  resolvedTicketIds: string[];
  users: Record<string, ITEmployee>;
  databases: Record<string, ITDatabase>;
  auditLog: AuditLogItem[];

  // Actions
  initializeForProfile: (profileId: string) => Promise<void>;
  selectTicket: (ticketId: string) => void;
  setUserAccessLevel: (username: string, level: number) => void;
  toggleUserGroup: (username: string, group: string) => void;
  enforceMFA: (username: string, enabled: boolean) => void;
  toggleAccountLock: (username: string) => void;
  toggleInteractiveShell: (username: string) => void;

  // Database Management
  grantDbPrivilege: (dbId: string, table: string, username: string, priv: DbPrivilege) => void;
  revokeDbPrivilege: (dbId: string, table: string, username: string, priv: DbPrivilege) => void;
  executeSqlQuery: (dbId: string, sqlQuery: string, asUser?: string) => { success: boolean; output: string; rows?: any[] };

  // Verification & Compliance
  verifyTicket: (ticketId: string) => { resolved: boolean; feedback: string; remainingChecks: string[] };
  calculateCompliance: () => { score: number; violations: SecurityViolation[] };
  resetScenario: () => void;
}

const getInitialUsers = () => JSON.parse(JSON.stringify(INITIAL_IT_USERS));
const getInitialDatabases = () => JSON.parse(JSON.stringify(INITIAL_IT_DATABASES));

export const useITAdminStore = create<ITAdminState>((set, get) => ({
  company: 'Apex FinTech Global',
  activeTicketId: 'ticket_101',
  tickets: [...IT_TICKETS],
  resolvedTicketIds: [],
  users: getInitialUsers(),
  databases: getInitialDatabases(),
  auditLog: [
    {
      id: 'log_001',
      timestamp: '2026-10-17 08:30:12 UTC',
      actor: 'SYSTEM_AUDITOR',
      action: 'ACCESS_INSPECTION',
      target: 'ALL_ACCOUNTS',
      details: 'Automatic IAM scanner flagged 3 over-privileged accounts.',
      status: 'WARNING',
    },
  ],

  initializeForProfile: async (profileId: string) => {
    try {
      const saved = await loadProfileDomainState<any>(profileId, 'itAdmin');
      if (saved) {
        set({
          users: saved.users || getInitialUsers(),
          databases: saved.databases || getInitialDatabases(),
          resolvedTicketIds: saved.resolvedTicketIds || [],
          activeTicketId: saved.activeTicketId || 'ticket_101',
          auditLog: saved.auditLog || get().auditLog,
        });
      } else {
        set({
          users: getInitialUsers(),
          databases: getInitialDatabases(),
          resolvedTicketIds: [],
          activeTicketId: 'ticket_101',
        });
      }
    } catch (e) {
      console.warn('[IT_ADMIN_INIT] Failed reading state from persistence:', e);
    }
  },

  selectTicket: (ticketId: string) => {
    set({ activeTicketId: ticketId });
  },

  setUserAccessLevel: (username: string, level: number) => {
    const { users, auditLog } = get();
    const user = users[username];
    if (!user) return;

    const oldLevel = user.accessLevel;
    const updatedUser = { ...user, accessLevel: Math.max(1, Math.min(6, level)) };

    const newLog: AuditLogItem = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
      actor: 'IT_ADMIN',
      action: 'UPDATE_ACCESS_LEVEL',
      target: username,
      details: `Changed Access Level from Tier ${oldLevel} to Tier ${level}.`,
      status: 'INFO',
    };

    set({
      users: { ...users, [username]: updatedUser },
      auditLog: [newLog, ...auditLog.slice(0, 49)],
    });
  },

  toggleUserGroup: (username: string, group: string) => {
    const { users, auditLog } = get();
    const user = users[username];
    if (!user) return;

    const hasGroup = user.assignedGroups.includes(group);
    const updatedGroups = hasGroup
      ? user.assignedGroups.filter((g) => g !== group)
      : [...user.assignedGroups, group];

    const newLog: AuditLogItem = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
      actor: 'IT_ADMIN',
      action: hasGroup ? 'REVOKE_GROUP' : 'GRANT_GROUP',
      target: username,
      details: `${hasGroup ? 'Revoked' : 'Added'} membership in group "${group}".`,
      status: hasGroup ? 'SUCCESS' : 'INFO',
    };

    set({
      users: { ...users, [username]: { ...user, assignedGroups: updatedGroups } },
      auditLog: [newLog, ...auditLog.slice(0, 49)],
    });
  },

  enforceMFA: (username: string, enabled: boolean) => {
    const { users, auditLog } = get();
    const user = users[username];
    if (!user) return;

    const newLog: AuditLogItem = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
      actor: 'IT_ADMIN',
      action: enabled ? 'ENFORCE_MFA' : 'DISABLE_MFA',
      target: username,
      details: enabled ? 'Enforced hardware/TOTP multi-factor authentication.' : 'Disabled MFA requirement.',
      status: enabled ? 'SUCCESS' : 'WARNING',
    };

    set({
      users: { ...users, [username]: { ...user, mfaEnabled: enabled } },
      auditLog: [newLog, ...auditLog.slice(0, 49)],
    });
  },

  toggleAccountLock: (username: string) => {
    const { users, auditLog } = get();
    const user = users[username];
    if (!user) return;

    const isLocked = !user.accountLocked;
    const newLog: AuditLogItem = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
      actor: 'IT_ADMIN',
      action: isLocked ? 'LOCK_ACCOUNT' : 'UNLOCK_ACCOUNT',
      target: username,
      details: isLocked ? 'Account locked due to security policy.' : 'Account unlocked for active use.',
      status: isLocked ? 'WARNING' : 'INFO',
    };

    set({
      users: { ...users, [username]: { ...user, accountLocked: isLocked } },
      auditLog: [newLog, ...auditLog.slice(0, 49)],
    });
  },

  toggleInteractiveShell: (username: string) => {
    const { users, auditLog } = get();
    const user = users[username];
    if (!user) return;

    const newShell = !user.interactiveShell;
    const newLog: AuditLogItem = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
      actor: 'IT_ADMIN',
      action: newShell ? 'ENABLE_SHELL' : 'DISABLE_SHELL',
      target: username,
      details: newShell ? 'Shell set to /bin/bash (interactive).' : 'Shell set to /usr/sbin/nologin (non-interactive).',
      status: newShell ? 'WARNING' : 'SUCCESS',
    };

    set({
      users: { ...users, [username]: { ...user, interactiveShell: newShell } },
      auditLog: [newLog, ...auditLog.slice(0, 49)],
    });
  },

  grantDbPrivilege: (dbId: string, tableName: string, username: string, priv: DbPrivilege) => {
    const { databases, auditLog } = get();
    const db = databases[dbId];
    if (!db || !db.tables[tableName]) return;

    const table = db.tables[tableName];
    const currentGrants = table.userGrants[username] || [];
    if (currentGrants.includes(priv)) return;

    const updatedTable = {
      ...table,
      userGrants: {
        ...table.userGrants,
        [username]: [...currentGrants, priv],
      },
    };

    const newLog: AuditLogItem = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
      actor: 'IT_ADMIN',
      action: 'DB_GRANT',
      target: `${dbId}.${tableName}`,
      details: `GRANT ${priv} ON ${tableName} TO ${username};`,
      status: 'INFO',
    };

    set({
      databases: {
        ...databases,
        [dbId]: {
          ...db,
          tables: {
            ...db.tables,
            [tableName]: updatedTable,
          },
        },
      },
      auditLog: [newLog, ...auditLog.slice(0, 49)],
    });
  },

  revokeDbPrivilege: (dbId: string, tableName: string, username: string, priv: DbPrivilege) => {
    const { databases, auditLog } = get();
    const db = databases[dbId];
    if (!db || !db.tables[tableName]) return;

    const table = db.tables[tableName];
    const currentGrants = table.userGrants[username] || [];
    if (!currentGrants.includes(priv)) return;

    const updatedTable = {
      ...table,
      userGrants: {
        ...table.userGrants,
        [username]: currentGrants.filter((p) => p !== priv),
      },
    };

    const newLog: AuditLogItem = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
      actor: 'IT_ADMIN',
      action: 'DB_REVOKE',
      target: `${dbId}.${tableName}`,
      details: `REVOKE ${priv} ON ${tableName} FROM ${username};`,
      status: 'SUCCESS',
    };

    set({
      databases: {
        ...databases,
        [dbId]: {
          ...db,
          tables: {
            ...db.tables,
            [tableName]: updatedTable,
          },
        },
      },
      auditLog: [newLog, ...auditLog.slice(0, 49)],
    });
  },

  executeSqlQuery: (dbId: string, rawQuery: string, asUser: string = 'postgres') => {
    const { databases, auditLog } = get();
    const db = databases[dbId];
    const query = rawQuery.trim();

    if (!db) {
      return { success: false, output: `ERROR: Database "${dbId}" does not exist.` };
    }

    // Match GRANT syntax
    const grantMatch = query.match(/^GRANT\s+(SELECT|INSERT|UPDATE|DELETE|DROP)\s+ON\s+([a-zA-Z0-9_]+)\s+TO\s+([a-zA-Z0-9_]+)/i);
    if (grantMatch) {
      const priv = grantMatch[1].toUpperCase() as DbPrivilege;
      const targetTable = grantMatch[2].toLowerCase();
      const targetUser = grantMatch[3].toLowerCase();

      if (!db.tables[targetTable]) {
        return { success: false, output: `ERROR: Table "${targetTable}" does not exist in ${dbId}.` };
      }
      get().grantDbPrivilege(dbId, targetTable, targetUser, priv);
      return { success: true, output: `GRANT: Assigned ${priv} on ${targetTable} to user "${targetUser}".` };
    }

    // Match REVOKE syntax
    const revokeMatch = query.match(/^REVOKE\s+(SELECT|INSERT|UPDATE|DELETE|DROP)\s+ON\s+([a-zA-Z0-9_]+)\s+FROM\s+([a-zA-Z0-9_]+)/i);
    if (revokeMatch) {
      const priv = revokeMatch[1].toUpperCase() as DbPrivilege;
      const targetTable = revokeMatch[2].toLowerCase();
      const targetUser = revokeMatch[3].toLowerCase();

      if (!db.tables[targetTable]) {
        return { success: false, output: `ERROR: Table "${targetTable}" does not exist in ${dbId}.` };
      }
      get().revokeDbPrivilege(dbId, targetTable, targetUser, priv);
      return { success: true, output: `REVOKE: Revoked ${priv} on ${targetTable} from user "${targetUser}".` };
    }

    // Match INSERT query
    const insertMatch = query.match(/^INSERT\s+INTO\s+([a-zA-Z0-9_]+)\s*(?:\(([^)]+)\))?\s*VALUES\s*\((.+)\)/i);
    if (insertMatch) {
      const targetTable = insertMatch[1].toLowerCase();
      const table = db.tables[targetTable];
      if (!table) return { success: false, output: `ERROR: Table "${targetTable}" does not exist in ${dbId}.` };

      if (asUser !== 'postgres' && asUser !== 'root') {
        const grants = table.userGrants[asUser] || [];
        if (!grants.includes('INSERT')) {
          return { success: false, output: `ERROR: Permission denied for table "${targetTable}". User "${asUser}" lacks INSERT privilege.` };
        }
      }

      const rawCols = insertMatch[2] ? insertMatch[2].split(',').map(c => c.trim()) : table.columns.map(c => c.name);
      const rawVals = insertMatch[3].split(',').map(v => v.trim().replace(/^['"]|['"]$/g, ''));
      const newRow: Record<string, any> = {};
      rawCols.forEach((col, idx) => {
        newRow[col] = rawVals[idx] !== undefined ? rawVals[idx] : null;
      });

      const updatedSampleData = [...table.sampleData, newRow];
      const updatedDatabases = {
        ...databases,
        [dbId]: {
          ...db,
          tables: {
            ...db.tables,
            [targetTable]: { ...table, sampleData: updatedSampleData },
          },
        },
      };
      set({ databases: updatedDatabases });
      return { success: true, output: `INSERT 0 1: 1 row inserted into "${targetTable}".` };
    }

    // Match UPDATE query
    const updateMatch = query.match(/^UPDATE\s+([a-zA-Z0-9_]+)\s+SET\s+([a-zA-Z0-9_]+)\s*=\s*['"]?([^'"\s]+)['"]?(?:\s+WHERE\s+([a-zA-Z0-9_]+)\s*=\s*['"]?([^'"\s]+)['"]?)?/i);
    if (updateMatch) {
      const targetTable = updateMatch[1].toLowerCase();
      const table = db.tables[targetTable];
      if (!table) return { success: false, output: `ERROR: Table "${targetTable}" does not exist in ${dbId}.` };

      if (asUser !== 'postgres' && asUser !== 'root') {
        const grants = table.userGrants[asUser] || [];
        if (!grants.includes('UPDATE')) {
          return { success: false, output: `ERROR: Permission denied for table "${targetTable}". User "${asUser}" lacks UPDATE privilege.` };
        }
      }

      const setCol = updateMatch[2];
      const setVal = updateMatch[3];
      const whereCol = updateMatch[4];
      const whereVal = updateMatch[5];

      let count = 0;
      const updatedSampleData = table.sampleData.map(row => {
        if (!whereCol || String(row[whereCol]) === String(whereVal)) {
          count++;
          return { ...row, [setCol]: setVal };
        }
        return row;
      });

      const updatedDatabases = {
        ...databases,
        [dbId]: {
          ...db,
          tables: {
            ...db.tables,
            [targetTable]: { ...table, sampleData: updatedSampleData },
          },
        },
      };
      set({ databases: updatedDatabases });
      return { success: true, output: `UPDATE ${count}: ${count} row(s) updated in "${targetTable}".` };
    }

    // Match DELETE query
    const deleteMatch = query.match(/^DELETE\s+FROM\s+([a-zA-Z0-9_]+)(?:\s+WHERE\s+([a-zA-Z0-9_]+)\s*=\s*['"]?([^'"\s]+)['"]?)?/i);
    if (deleteMatch) {
      const targetTable = deleteMatch[1].toLowerCase();
      const table = db.tables[targetTable];
      if (!table) return { success: false, output: `ERROR: Table "${targetTable}" does not exist in ${dbId}.` };

      if (asUser !== 'postgres' && asUser !== 'root') {
        const grants = table.userGrants[asUser] || [];
        if (!grants.includes('DELETE')) {
          return { success: false, output: `ERROR: Permission denied for table "${targetTable}". User "${asUser}" lacks DELETE privilege.` };
        }
      }

      const whereCol = deleteMatch[2];
      const whereVal = deleteMatch[3];

      let count = 0;
      const updatedSampleData = table.sampleData.filter(row => {
        if (!whereCol || String(row[whereCol]) === String(whereVal)) {
          count++;
          return false;
        }
        return true;
      });

      const updatedDatabases = {
        ...databases,
        [dbId]: {
          ...db,
          tables: {
            ...db.tables,
            [targetTable]: { ...table, sampleData: updatedSampleData },
          },
        },
      };
      set({ databases: updatedDatabases });
      return { success: true, output: `DELETE ${count}: ${count} row(s) removed from "${targetTable}".` };
    }

    // Match SELECT query
    const selectMatch = query.match(/^SELECT\s+(.+?)\s+FROM\s+([a-zA-Z0-9_]+)(?:\s+WHERE\s+([a-zA-Z0-9_]+)\s*=\s*['"]?([^'"\s]+)['"]?)?/i);
    if (selectMatch) {
      const colsPart = selectMatch[1].trim();
      const targetTable = selectMatch[2].toLowerCase();
      const table = db.tables[targetTable];

      if (!table) {
        return { success: false, output: `ERROR: Relation "${targetTable}" does not exist.` };
      }

      // Check permission if querying as a specific user
      if (asUser !== 'postgres' && asUser !== 'root') {
        const grants = table.userGrants[asUser] || [];
        if (!grants.includes('SELECT')) {
          return {
            success: false,
            output: `ERROR: Permission denied for table "${targetTable}". User "${asUser}" lacks SELECT privilege.`,
          };
        }
      }

      const whereCol = selectMatch[3];
      const whereVal = selectMatch[4];

      let filteredRows = table.sampleData;
      if (whereCol && whereVal !== undefined) {
        filteredRows = filteredRows.filter(r => String(r[whereCol]) === String(whereVal));
      }

      if (colsPart !== '*') {
        const colList = colsPart.split(',').map(c => c.trim().toLowerCase());
        filteredRows = filteredRows.map(r => {
          const projected: Record<string, any> = {};
          colList.forEach(col => {
            if (col in r) projected[col] = r[col];
          });
          return projected;
        });
      }

      return {
        success: true,
        output: `Query executed successfully (${filteredRows.length} rows returned).`,
        rows: filteredRows,
      };
    }

    // Match DROP query
    const dropMatch = query.match(/^DROP\s+TABLE\s+([a-zA-Z0-9_]+)/i);
    if (dropMatch) {
      const targetTable = dropMatch[1].toLowerCase();
      const table = db.tables[targetTable];

      if (!table) {
        return { success: false, output: `ERROR: Table "${targetTable}" does not exist.` };
      }

      if (asUser !== 'postgres' && asUser !== 'root') {
        const grants = table.userGrants[asUser] || [];
        if (!grants.includes('DROP')) {
          return {
            success: false,
            output: `ERROR: Permission denied to DROP table "${targetTable}". User "${asUser}" lacks DDL DROP privileges.`,
          };
        }
      }

      return {
        success: true,
        output: `[SAFEGUARD TEST]: Simulated DROP TABLE "${targetTable}" intercepted by IT Security Sandbox. User "${asUser}" possessed DROP authority!`,
      };
    }

    return {
      success: false,
      output: `SQL Syntax supported in IT Admin Console:\n- GRANT <SELECT|INSERT|UPDATE|DELETE|DROP> ON <table> TO <user>;\n- REVOKE <SELECT|INSERT|UPDATE|DELETE|DROP> ON <table> FROM <user>;\n- SELECT * FROM <table>;`,
    };
  },

  calculateCompliance: () => {
    const { users, databases } = get();
    const violations: SecurityViolation[] = [];

    // Check Sarah
    const sarah = users.sarah_dev;
    if (sarah) {
      if (sarah.assignedGroups.includes('domain_admins')) {
        violations.push({
          id: 'v_sarah_domain_admin',
          severity: 'critical',
          title: 'Junior Developer in Domain Admins',
          description: 'sarah_dev possesses Domain Admin privileges, violating the Principle of Least Privilege.',
          affectedUser: 'sarah_dev',
        });
      }
      if (sarah.accessLevel > 4) {
        violations.push({
          id: 'v_sarah_tier',
          severity: 'high',
          title: 'Excessive Access Tier on Junior Dev',
          description: 'sarah_dev is assigned Level 6 (Domain Admin). Developer accounts should be Level 4 or below.',
          affectedUser: 'sarah_dev',
        });
      }
      if (!sarah.mfaEnabled) {
        violations.push({
          id: 'v_sarah_mfa',
          severity: 'medium',
          title: 'Missing Multi-Factor Authentication',
          description: 'sarah_dev does not have MFA enforced.',
          affectedUser: 'sarah_dev',
        });
      }
    }

    // Check Marcus
    const marcus = users.marcus_intern;
    if (marcus) {
      if (marcus.assignedGroups.includes('database_admins') || marcus.assignedGroups.includes('developers')) {
        violations.push({
          id: 'v_marcus_groups',
          severity: 'high',
          title: 'Intern Assigned Administrative Groups',
          description: 'marcus_intern belongs to database_admins or developers groups.',
          affectedUser: 'marcus_intern',
        });
      }
      if (marcus.accessLevel > 2) {
        violations.push({
          id: 'v_marcus_tier',
          severity: 'high',
          title: 'Marketing Intern Elevated Tier',
          description: 'marcus_intern is assigned Tier 4. Interns must be restricted to Tier 1 or 2.',
          affectedUser: 'marcus_intern',
        });
      }
    }

    // Check Service Account
    const backup = users.svc_backup_agent;
    if (backup) {
      if (backup.interactiveShell) {
        violations.push({
          id: 'v_svc_shell',
          severity: 'critical',
          title: 'Interactive Shell Enabled on Service Account',
          description: 'svc_backup_agent has interactive terminal login enabled (/bin/bash instead of /usr/sbin/nologin).',
          affectedUser: 'svc_backup_agent',
        });
      }
      if (backup.assignedGroups.includes('sudoers')) {
        violations.push({
          id: 'v_svc_sudo',
          severity: 'critical',
          title: 'Sudoers Rights on Automated Service Account',
          description: 'svc_backup_agent has sudo privileges.',
          affectedUser: 'svc_backup_agent',
        });
      }
    }

    // Check Database Grants
    const prodDb = databases.corp_production;
    if (prodDb) {
      // Check payroll_salaries
      const payroll = prodDb.tables.payroll_salaries;
      if (payroll) {
        for (const [u, grants] of Object.entries(payroll.userGrants)) {
          if (u !== 'elena_finance' && u !== 'svc_backup_agent' && grants.includes('SELECT')) {
            violations.push({
              id: `v_payroll_${u}`,
              severity: 'critical',
              title: `Unauthorized Salary Access (${u})`,
              description: `User "${u}" has SELECT permissions on confidential payroll_salaries.`,
              affectedUser: u,
              affectedTable: 'payroll_salaries',
            });
          }
        }
      }

      // Check DROP grants
      for (const [tableName, table] of Object.entries(prodDb.tables)) {
        for (const [u, grants] of Object.entries(table.userGrants)) {
          if (grants.includes('DROP')) {
            violations.push({
              id: `v_drop_${tableName}_${u}`,
              severity: 'critical',
              title: `DDL DROP Authority on Production Table (${u})`,
              description: `User "${u}" has authority to DROP TABLE ${tableName} on production database!`,
              affectedUser: u,
              affectedTable: tableName,
            });
          }
        }
      }
    }

    // Calculate score (100 minus penalty)
    const criticalCount = violations.filter((v) => v.severity === 'critical').length;
    const highCount = violations.filter((v) => v.severity === 'high').length;
    const mediumCount = violations.filter((v) => v.severity === 'medium').length;

    const penalty = criticalCount * 18 + highCount * 10 + mediumCount * 5;
    const score = Math.max(0, Math.min(100, 100 - penalty));

    return { score, violations };
  },

  verifyTicket: (ticketId: string) => {
    const { users, databases, resolvedTicketIds } = get();
    const remainingChecks: string[] = [];

    if (ticketId === 'ticket_101') {
      const sarah = users.sarah_dev;
      if (!sarah) return { resolved: false, feedback: 'User sarah_dev not found.', remainingChecks };

      if (sarah.accessLevel > 4) {
        remainingChecks.push('Adjust Sarah Connor access level to Level 4 (Developer & Operator) or below.');
      }
      if (sarah.assignedGroups.includes('domain_admins') || sarah.assignedGroups.includes('sudoers')) {
        remainingChecks.push('Revoke "domain_admins" and "sudoers" from Sarah Connor.');
      }
      if (!sarah.mfaEnabled) {
        remainingChecks.push('Enforce Multi-Factor Authentication (MFA) on Sarah Connor.');
      }

      const prod = databases.corp_production;
      if (prod) {
        const custGrants = prod.tables.customers?.userGrants.sarah_dev || [];
        const txnGrants = prod.tables.transactions?.userGrants.sarah_dev || [];
        const payGrants = prod.tables.payroll_salaries?.userGrants.sarah_dev || [];

        if (custGrants.includes('DROP') || custGrants.includes('DELETE')) {
          remainingChecks.push('Revoke DROP and DELETE on customers table from sarah_dev.');
        }
        if (txnGrants.includes('DROP') || txnGrants.includes('DELETE')) {
          remainingChecks.push('Revoke DROP and DELETE on transactions table from sarah_dev.');
        }
        if (payGrants.includes('SELECT')) {
          remainingChecks.push('Revoke SELECT on payroll_salaries table from sarah_dev.');
        }
      }

      if (remainingChecks.length === 0) {
        if (!resolvedTicketIds.includes(ticketId)) {
          set({ resolvedTicketIds: [...resolvedTicketIds, ticketId] });
        }
        return {
          resolved: true,
          feedback: 'EXCELLENT WORK: Sarah Connor is properly scoped to developer access. Blanket admin rights revoked, MFA enforced, and production DDL permissions removed!',
          remainingChecks: [],
        };
      }
      return {
        resolved: false,
        feedback: 'Audit incomplete: Sarah still has excessive administrative rights or lacks MFA.',
        remainingChecks,
      };
    }

    if (ticketId === 'ticket_102') {
      const marcus = users.marcus_intern;
      if (!marcus) return { resolved: false, feedback: 'User marcus_intern not found.', remainingChecks };

      if (marcus.accessLevel > 2) {
        remainingChecks.push('Downgrade Marcus Vance to Level 1 (Guest & Contractor) or Level 2.');
      }
      if (marcus.assignedGroups.includes('database_admins') || marcus.assignedGroups.includes('developers')) {
        remainingChecks.push('Revoke "database_admins" and "developers" groups from Marcus.');
      }

      const prod = databases.corp_production;
      if (prod) {
        const txnGrants = prod.tables.transactions?.userGrants.marcus_intern || [];
        const custGrants = prod.tables.customers?.userGrants.marcus_intern || [];
        const payGrants = prod.tables.payroll_salaries?.userGrants.marcus_intern || [];

        if (txnGrants.includes('DROP') || txnGrants.includes('SELECT')) {
          remainingChecks.push('Revoke DROP and SELECT on transactions table from marcus_intern.');
        }
        if (custGrants.includes('DROP')) {
          remainingChecks.push('Revoke DROP on customers table from marcus_intern.');
        }
        if (payGrants.includes('SELECT')) {
          remainingChecks.push('Revoke SELECT on payroll_salaries table from marcus_intern.');
        }
      }

      if (remainingChecks.length === 0) {
        if (!resolvedTicketIds.includes(ticketId)) {
          set({ resolvedTicketIds: [...resolvedTicketIds, ticketId] });
        }
        return {
          resolved: true,
          feedback: 'TICKET RESOLVED: Marcus Vance privileges re-aligned to Marketing Intern scope. Database admin and drop privileges eliminated!',
          remainingChecks: [],
        };
      }
      return {
        resolved: false,
        feedback: 'Audit incomplete: Marcus still has elevated database administration privileges.',
        remainingChecks,
      };
    }

    if (ticketId === 'ticket_103') {
      const prod = databases.corp_production;
      if (!prod) return { resolved: false, feedback: 'Production database not found.', remainingChecks };

      const payroll = prod.tables.payroll_salaries;
      if (payroll) {
        if (payroll.userGrants.sarah_dev?.includes('SELECT')) remainingChecks.push('Revoke SELECT on payroll_salaries from sarah_dev.');
        if (payroll.userGrants.marcus_intern?.includes('SELECT')) remainingChecks.push('Revoke SELECT on payroll_salaries from marcus_intern.');
        if (payroll.userGrants.kevin_support?.includes('SELECT')) remainingChecks.push('Revoke SELECT on payroll_salaries from kevin_support.');
        if (!payroll.userGrants.elena_finance?.includes('SELECT')) remainingChecks.push('Ensure elena_finance retains SELECT on payroll_salaries.');
      }

      const txns = prod.tables.transactions;
      if (txns) {
        if (!txns.userGrants.elena_finance?.includes('SELECT')) {
          remainingChecks.push('Grant SELECT on transactions table to elena_finance for financial reconciliation.');
        }
      }

      if (remainingChecks.length === 0) {
        if (!resolvedTicketIds.includes(ticketId)) {
          set({ resolvedTicketIds: [...resolvedTicketIds, ticketId] });
        }
        return {
          resolved: true,
          feedback: 'TICKET RESOLVED: Confidential payroll table locked down. Only authorized accounting personnel have read access.',
          remainingChecks: [],
        };
      }
      return {
        resolved: false,
        feedback: 'Salary segmentation incomplete: General staff still have access to payroll or Elena lacks transactions access.',
        remainingChecks,
      };
    }

    if (ticketId === 'ticket_104') {
      const backup = users.svc_backup_agent;
      if (!backup) return { resolved: false, feedback: 'Service account not found.', remainingChecks };

      if (backup.interactiveShell) {
        remainingChecks.push('Disable interactive login shell on svc_backup_agent (set shell to /usr/sbin/nologin).');
      }
      if (backup.assignedGroups.includes('sudoers')) {
        remainingChecks.push('Revoke "sudoers" group membership from svc_backup_agent.');
      }

      const prod = databases.corp_production;
      if (prod) {
        const custGrants = prod.tables.customers?.userGrants.svc_backup_agent || [];
        const txnGrants = prod.tables.transactions?.userGrants.svc_backup_agent || [];

        if (custGrants.includes('DROP')) remainingChecks.push('Revoke DROP on customers from svc_backup_agent.');
        if (txnGrants.includes('DROP')) remainingChecks.push('Revoke DROP on transactions from svc_backup_agent.');
      }

      if (remainingChecks.length === 0) {
        if (!resolvedTicketIds.includes(ticketId)) {
          set({ resolvedTicketIds: [...resolvedTicketIds, ticketId] });
        }
        return {
          resolved: true,
          feedback: 'TICKET RESOLVED: Automated backup daemon hardened. Shell access disabled and DDL drop rights removed.',
          remainingChecks: [],
        };
      }
      return {
        resolved: false,
        feedback: 'Service account hardening incomplete: Account still has interactive login or drop rights.',
        remainingChecks,
      };
    }

    if (ticketId === 'ticket_105') {
      const kevin = users.kevin_support;
      if (!kevin) return { resolved: false, feedback: 'User kevin_support not found.', remainingChecks };

      if (!kevin.mfaEnabled) {
        remainingChecks.push('Enforce Multi-Factor Authentication (MFA) on Kevin Zhao.');
      }

      const prod = databases.corp_production;
      if (prod) {
        const payGrants = prod.tables.payroll_salaries?.userGrants.kevin_support || [];
        const txnGrants = prod.tables.transactions?.userGrants.kevin_support || [];
        const custGrants = prod.tables.customers?.userGrants.kevin_support || [];

        if (payGrants.includes('SELECT')) remainingChecks.push('Revoke SELECT on payroll_salaries from kevin_support.');
        if (txnGrants.includes('SELECT')) remainingChecks.push('Revoke SELECT on transactions from kevin_support.');
        if (!custGrants.includes('SELECT')) remainingChecks.push('Ensure kevin_support has SELECT on customers.');
      }

      if (remainingChecks.length === 0) {
        if (!resolvedTicketIds.includes(ticketId)) {
          set({ resolvedTicketIds: [...resolvedTicketIds, ticketId] });
        }
        return {
          resolved: true,
          feedback: 'TICKET RESOLVED: Customer support specialist access correctly scoped and protected with MFA.',
          remainingChecks: [],
        };
      }
      return {
        resolved: false,
        feedback: 'PII protection incomplete: Kevin lacks MFA or retains unauthorized access to financial tables.',
        remainingChecks,
      };
    }

    return { resolved: false, feedback: 'Unknown ticket identifier.', remainingChecks: [] };
  },

  resetScenario: () => {
    set({
      users: getInitialUsers(),
      databases: getInitialDatabases(),
      resolvedTicketIds: [],
      activeTicketId: 'ticket_101',
    });
  },
}));

// Auto-save IT Admin state per-profile
useITAdminStore.subscribe((state) => {
  const profileId = useProfileStore.getState().currentProfile?.id;
  if (!profileId) return;
  saveProfileDomainState(profileId, 'itAdmin', {
    users: state.users,
    databases: state.databases,
    resolvedTicketIds: state.resolvedTicketIds,
    activeTicketId: state.activeTicketId,
    auditLog: state.auditLog.slice(0, 50),
  }).catch(() => {});
});
