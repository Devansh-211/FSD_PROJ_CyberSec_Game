// src/components/screens/ITAdminScreen.tsx
// High-Contrast Dark Obsidian IT Administration, IAM Access Control & Database Security Workstation

import React, { useState } from 'react';
import {
  Users,
  Database,
  Ticket,
  ShieldCheck,
  AlertTriangle,
  Lock,
  Unlock,
  KeyRound,
  CheckCircle2,
  Terminal,
  RotateCcw,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Info,
  Server,
  FileSpreadsheet,
} from 'lucide-react';
import { useITAdminStore } from '../../store/itAdminStore';
import { useProfileStore } from '../../store/profileStore';
import { useUIStore } from '../../store/uiStore';
import { ACCESS_LEVEL_TIERS, DbPrivilege } from '../../data/itAdminData';

export const ITAdminScreen: React.FC = () => {
  const {
    company,
    users,
    databases,
    tickets,
    activeTicketId,
    resolvedTicketIds,
    auditLog,
    selectTicket,
    setUserAccessLevel,
    toggleUserGroup,
    enforceMFA,
    toggleAccountLock,
    toggleInteractiveShell,
    grantDbPrivilege,
    revokeDbPrivilege,
    executeSqlQuery,
    verifyTicket,
    calculateCompliance,
    resetScenario,
  } = useITAdminStore();

  const { addXP, addCredits } = useProfileStore();
  const { addToast } = useUIStore();

  const [activeTab, setActiveTab] = useState<'iam' | 'database' | 'tickets'>('iam');
  const [selectedUserModal, setSelectedUserModal] = useState<string | null>(null);
  const [selectedDbId, setSelectedDbId] = useState<string>('corp_production');
  const [selectedTable, setSelectedTable] = useState<string>('customers');
  const [sqlInput, setSqlInput] = useState<string>('SELECT * FROM customers;');
  const [sqlOutput, setSqlOutput] = useState<{ success: boolean; text: string; rows?: any[] } | null>(null);
  const [ticketResult, setTicketResult] = useState<{ resolved: boolean; feedback: string; remainingChecks: string[] } | null>(null);

  const compliance = calculateCompliance();
  const activeTicket = tickets.find((t) => t.id === activeTicketId) || tickets[0];
  const isTicketResolved = resolvedTicketIds.includes(activeTicket.id);

  const handleRunSql = () => {
    const res = executeSqlQuery(selectedDbId, sqlInput, 'postgres');
    setSqlOutput({ success: res.success, text: res.output, rows: res.rows });
  };

  const handleVerifyActiveTicket = () => {
    const result = verifyTicket(activeTicket.id);
    setTicketResult(result);
    if (result.resolved) {
      addXP(activeTicket.xpReward);
      addCredits(activeTicket.creditsReward);
      addToast('Ticket Resolved!', `+${activeTicket.xpReward} XP & +${activeTicket.creditsReward} Credits awarded.`, 'success');
    } else {
      addToast('Audit Incomplete', 'Review remaining requirements and adjust permissions.', 'warning');
    }
  };

  const currentDb = databases[selectedDbId] || Object.values(databases)[0];
  const currentTableObj = currentDb?.tables[selectedTable] || (currentDb ? Object.values(currentDb.tables)[0] : null);

  const availableGroups = [
    'domain_admins',
    'sudoers',
    'developers',
    'database_admins',
    'finance',
    'marketing',
    'support',
    'service_accounts',
  ];

  const dbPrivilegeList: DbPrivilege[] = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'DROP'];

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] text-[#FAFAFA] font-mono select-none overflow-hidden">
      {/* 1. Global IT Admin Status Header (44px) */}
      <div className="h-11 px-4 bg-[#121215] border-b border-[#27272A] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Server size={16} className="text-[#38BDF8]" />
            <span className="text-xs font-bold tracking-wider text-[#FAFAFA] uppercase">{company} // IT & IAM OPS</span>
          </div>
          <span className="text-xs text-[#A1A1AA] hidden md:inline">|</span>
          <span className="text-xs text-[#38BDF8] bg-[#38BDF8]/10 border border-[#38BDF8]/30 px-2 py-0.5 rounded-sm hidden md:inline">
            SYSTEM ADMINISTRATOR CONSOLE
          </span>
        </div>

        {/* Center: Compliance Score Meter */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#A1A1AA] uppercase">Security Posture:</span>
            <div className="w-32 h-2.5 bg-[#18181B] border border-[#27272A] rounded-sm overflow-hidden relative">
              <div
                className={`h-full transition-all duration-500 ${
                  compliance.score >= 85
                    ? 'bg-[#10B981]'
                    : compliance.score >= 60
                    ? 'bg-[#F59E0B]'
                    : 'bg-[#F43F5E]'
                }`}
                style={{ width: `${compliance.score}%` }}
              />
            </div>
            <span
              className={`text-xs font-bold ${
                compliance.score >= 85
                  ? 'text-[#10B981]'
                  : compliance.score >= 60
                  ? 'text-[#F59E0B]'
                  : 'text-[#F43F5E]'
              }`}
            >
              {compliance.score}%
            </span>
          </div>

          {compliance.violations.length > 0 && (
            <span className="text-xs text-[#F43F5E] bg-[#F43F5E]/10 border border-[#F43F5E]/30 px-2 py-0.5 rounded-sm flex items-center gap-1 font-bold">
              <AlertTriangle size={12} />
              {compliance.violations.length} VIOLATION{compliance.violations.length > 1 ? 'S' : ''}
            </span>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              resetScenario();
              setTicketResult(null);
              setSqlOutput(null);
              addToast('Scenario Reset', 'All user permissions reset to default practice state.', 'info');
            }}
            className="text-xs px-2.5 py-1 bg-[#18181B] hover:bg-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#27272A] rounded-sm flex items-center gap-1.5 transition-colors"
            title="Reset scenario state"
          >
            <RotateCcw size={12} />
            <span>Reset State</span>
          </button>
          <button
            onClick={() => useUIStore.getState().setScreen('hub')}
            className="text-xs px-2.5 py-1 bg-[#18181B] hover:bg-[#27272A] text-[#FAFAFA] hover:text-[#38BDF8] border border-[#27272A] rounded-sm flex items-center gap-1.5 transition-colors"
            title="Return to Missions Hub"
          >
            <span>Exit to Missions</span>
          </button>
        </div>
      </div>

      {/* 2. Sub-Navigation Tabs Bar (36px) */}
      <div className="h-9 px-4 bg-[#09090B] border-b border-[#27272A] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab('iam')}
            className={`px-3 py-1 text-xs font-semibold rounded-sm flex items-center gap-1.5 transition-colors border ${
              activeTab === 'iam'
                ? 'bg-[#18181B] text-[#FAFAFA] border-[#38BDF8]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] border-transparent hover:bg-[#121215]'
            }`}
          >
            <Users size={13} className={activeTab === 'iam' ? 'text-[#38BDF8]' : ''} />
            <span>IAM &amp; ACCESS DIRECTORY</span>
          </button>

          <button
            onClick={() => setActiveTab('database')}
            className={`px-3 py-1 text-xs font-semibold rounded-sm flex items-center gap-1.5 transition-colors border ${
              activeTab === 'database'
                ? 'bg-[#18181B] text-[#FAFAFA] border-[#38BDF8]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] border-transparent hover:bg-[#121215]'
            }`}
          >
            <Database size={13} className={activeTab === 'database' ? 'text-[#38BDF8]' : ''} />
            <span>DATABASE &amp; SQL MANAGEMENT</span>
          </button>

          <button
            onClick={() => setActiveTab('tickets')}
            className={`px-3 py-1 text-xs font-semibold rounded-sm flex items-center gap-1.5 transition-colors border ${
              activeTab === 'tickets'
                ? 'bg-[#18181B] text-[#FAFAFA] border-[#10B981]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] border-transparent hover:bg-[#121215]'
            }`}
          >
            <Ticket size={13} className={activeTab === 'tickets' ? 'text-[#10B981]' : ''} />
            <span>IT HELPDESK TICKETS ({resolvedTicketIds.length}/{tickets.length})</span>
          </button>
        </div>

        {/* Active Ticket Quick Bar */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#A1A1AA]">Active Ticket:</span>
          <select
            value={activeTicketId}
            onChange={(e) => {
              selectTicket(e.target.value);
              setTicketResult(null);
            }}
            className="bg-[#121215] text-[#FAFAFA] border border-[#27272A] rounded-sm px-2 py-0.5 text-xs focus:outline-none focus:border-[#38BDF8]"
          >
            {tickets.map((t) => (
              <option key={t.id} value={t.id}>
                {resolvedTicketIds.includes(t.id) ? '✓ ' : ''}{t.ticketNumber}: {t.title.slice(0, 32)}...
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. Main Workspace Area */}
      <div className="flex-1 min-h-0 overflow-auto p-4 bg-[#09090B]">
        {/* ==================== TAB 1: IAM & ACCESS DIRECTORY ==================== */}
        {activeTab === 'iam' && (
          <div className="space-y-4 max-w-7xl mx-auto">
            {/* Concept Banner */}
            <div className="p-3 bg-[#121215] border border-[#27272A] rounded-sm flex items-start gap-3">
              <Info size={16} className="text-[#38BDF8] shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed text-[#D4D4D8]">
                <strong className="text-[#FAFAFA]">Principle of Least Privilege (PoLP):</strong> Every employee and service
                account should possess strictly the minimum access tier and group memberships required to perform their daily duties.
                Click on any user below to modify their Access Tier (1–6), toggle privileged groups, enforce MFA, or restrict interactive shell access.
              </div>
            </div>

            {/* Access Levels Guide Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
              {ACCESS_LEVEL_TIERS.map((tier) => (
                <div key={tier.level} className="p-2.5 bg-[#121215] border border-[#27272A] rounded-sm flex flex-col justify-between">
                  <div>
                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded-sm border inline-block mb-1.5 ${tier.badgeColor}`}>
                      T{tier.level}
                    </span>
                    <h4 className="text-xs font-bold text-[#FAFAFA] leading-tight mb-1">{tier.name.split(':')[1]}</h4>
                    <p className="text-xs text-[#A1A1AA] leading-tight">{tier.description}</p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-[#27272A]/50 text-xs text-[#D4D4D8] truncate" title={tier.allowedScope}>
                    Scope: {tier.allowedScope}
                  </div>
                </div>
              ))}
            </div>

            {/* Employee Directory Table */}
            <div className="bg-[#121215] border border-[#27272A] rounded-sm overflow-hidden">
              <div className="px-3 py-2 bg-[#18181B] border-b border-[#27272A] flex items-center justify-between">
                <span className="text-xs font-bold text-[#FAFAFA] uppercase">Corporate Employee Directory &amp; Role Assignments</span>
                <span className="text-xs text-[#A1A1AA]">{Object.keys(users).length} Accounts Enrolled</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#27272A] text-[#A1A1AA] bg-[#121215]">
                      <th className="p-2.5">User</th>
                      <th className="p-2.5">Department &amp; Title</th>
                      <th className="p-2.5">Access Tier</th>
                      <th className="p-2.5">Security Posture</th>
                      <th className="p-2.5">Assigned Groups</th>
                      <th className="p-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.values(users).map((u) => {
                      const tierDef = ACCESS_LEVEL_TIERS.find((t) => t.level === u.accessLevel);
                      const isOverPrivileged =
                        (u.username === 'sarah_dev' && (u.accessLevel > 4 || u.assignedGroups.includes('domain_admins'))) ||
                        (u.username === 'marcus_intern' && (u.accessLevel > 2 || u.assignedGroups.includes('database_admins'))) ||
                        (u.username === 'svc_backup_agent' && (u.interactiveShell || u.assignedGroups.includes('sudoers')));

                      return (
                        <tr
                          key={u.id}
                          className={`border-b border-[#27272A]/60 hover:bg-[#18181B]/50 transition-colors ${
                            isOverPrivileged ? 'bg-[#F43F5E]/5' : ''
                          }`}
                        >
                          <td className="p-2.5">
                            <div className="font-bold text-[#FAFAFA]">{u.name}</div>
                            <div className="text-[#A1A1AA] font-mono text-xs">{u.username} ({u.email})</div>
                          </td>
                          <td className="p-2.5">
                            <div className="text-[#D4D4D8]">{u.department}</div>
                            <div className="text-[#A1A1AA] text-xs">{u.roleTitle}</div>
                          </td>
                          <td className="p-2.5">
                            <span className={`px-2 py-0.5 rounded-sm border font-bold text-xs inline-block ${tierDef?.badgeColor}`}>
                              Tier {u.accessLevel}: {tierDef?.name.split(':')[1]?.trim()}
                            </span>
                          </td>
                          <td className="p-2.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {u.mfaEnabled ? (
                                <span className="text-xs text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/30 px-1.5 py-0.2 rounded-sm flex items-center gap-1 font-semibold">
                                  <ShieldCheck size={11} /> MFA ACTIVE
                                </span>
                              ) : (
                                <span className="text-xs text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-1.5 py-0.2 rounded-sm flex items-center gap-1 font-semibold">
                                  <AlertTriangle size={11} /> NO MFA
                                </span>
                              )}

                              {u.interactiveShell ? (
                                <span className="text-xs text-[#38BDF8] bg-[#38BDF8]/10 border border-[#38BDF8]/30 px-1.5 py-0.2 rounded-sm flex items-center gap-1 font-semibold">
                                  <Terminal size={11} /> SHELL
                                </span>
                              ) : (
                                <span className="text-xs text-[#A1A1AA] bg-[#18181B] border border-[#27272A] px-1.5 py-0.2 rounded-sm font-semibold">
                                  NOLOGIN
                                </span>
                              )}

                              {u.accountLocked && (
                                <span className="text-xs text-[#F43F5E] bg-[#F43F5E]/10 border border-[#F43F5E]/30 px-1.5 py-0.2 rounded-sm flex items-center gap-1 font-semibold">
                                  <Lock size={11} /> LOCKED
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-2.5">
                            <div className="flex items-center gap-1 flex-wrap">
                              {u.assignedGroups.map((g) => (
                                <span
                                  key={g}
                                  className={`text-xs px-1.5 py-0.5 rounded-sm border font-semibold ${
                                    g === 'domain_admins' || g === 'sudoers' || g === 'database_admins'
                                      ? 'text-[#F43F5E] bg-[#F43F5E]/10 border-[#F43F5E]/40'
                                      : 'text-[#D4D4D8] bg-[#18181B] border-[#27272A]'
                                  }`}
                                >
                                  {g}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="p-2.5 text-right">
                            <button
                              onClick={() => setSelectedUserModal(u.username)}
                              className="px-2.5 py-1 bg-[#18181B] hover:bg-[#27272A] text-[#38BDF8] hover:text-[#FAFAFA] border border-[#27272A] hover:border-[#38BDF8] rounded-sm font-semibold transition-colors"
                            >
                              Configure
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: DATABASE & SQL MANAGEMENT ==================== */}
        {activeTab === 'database' && (
          <div className="space-y-4 max-w-7xl mx-auto">
            {/* Database Selector Bar */}
            <div className="flex items-center justify-between p-3 bg-[#121215] border border-[#27272A] rounded-sm">
              <div className="flex items-center gap-3">
                <Database size={16} className="text-[#38BDF8]" />
                <span className="text-xs font-bold text-[#FAFAFA]">Target Cluster:</span>
                <div className="flex items-center gap-1">
                  {Object.values(databases).map((db) => (
                    <button
                      key={db.id}
                      onClick={() => {
                        setSelectedDbId(db.id);
                        setSelectedTable(Object.keys(db.tables)[0]);
                      }}
                      className={`px-3 py-1 text-xs rounded-sm border font-semibold transition-colors ${
                        selectedDbId === db.id
                          ? 'bg-[#18181B] text-[#FAFAFA] border-[#38BDF8]'
                          : 'text-[#A1A1AA] hover:text-[#FAFAFA] border-[#27272A] hover:bg-[#18181B]'
                      }`}
                    >
                      {db.name} ({db.environment})
                    </button>
                  ))}
                </div>
              </div>

              {/* Table Selector */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#A1A1AA]">Table:</span>
                <select
                  value={selectedTable}
                  onChange={(e) => setSelectedTable(e.target.value)}
                  className="bg-[#18181B] text-[#FAFAFA] border border-[#27272A] rounded-sm px-2 py-1 text-xs focus:outline-none focus:border-[#38BDF8]"
                >
                  {Object.keys(currentDb.tables).map((tName) => (
                    <option key={tName} value={tName}>
                      {tName} ({currentDb.tables[tName].classification})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Table Details & Permission Matrix */}
            {currentTableObj && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Left 2 Cols: User Permissions Matrix */}
                <div className="lg:col-span-2 bg-[#121215] border border-[#27272A] rounded-sm overflow-hidden flex flex-col">
                  <div className="px-3 py-2 bg-[#18181B] border-b border-[#27272A] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet size={14} className="text-[#38BDF8]" />
                      <span className="text-xs font-bold text-[#FAFAFA] uppercase">
                        Access Control Matrix: {selectedDbId}.{selectedTable}
                      </span>
                    </div>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-sm border font-bold ${
                        currentTableObj.classification === 'Restricted/PCI' || currentTableObj.classification === 'Confidential'
                          ? 'text-[#F43F5E] bg-[#F43F5E]/10 border-[#F43F5E]/40'
                          : currentTableObj.classification === 'PII'
                          ? 'text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/40'
                          : 'text-[#10B981] bg-[#10B981]/10 border-[#10B981]/40'
                      }`}
                    >
                      {currentTableObj.classification}
                    </span>
                  </div>

                  <div className="p-3 overflow-x-auto flex-1">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#27272A] text-[#A1A1AA]">
                          <th className="p-2">User Account</th>
                          {dbPrivilegeList.map((priv) => (
                            <th key={priv} className="p-2 text-center">
                              {priv}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {Object.values(users).map((u) => {
                          const grants = currentTableObj.userGrants[u.username] || [];
                          return (
                            <tr key={u.id} className="border-b border-[#27272A]/50 hover:bg-[#18181B]/40">
                              <td className="p-2">
                                <div className="font-bold text-[#FAFAFA]">{u.name}</div>
                                <div className="text-xs text-[#A1A1AA]">{u.username} · Tier {u.accessLevel}</div>
                              </td>
                              {dbPrivilegeList.map((priv) => {
                                const hasPriv = grants.includes(priv);
                                const isDangerous = priv === 'DROP' && hasPriv;
                                return (
                                  <td key={priv} className="p-2 text-center">
                                    <button
                                      onClick={() => {
                                        if (hasPriv) {
                                          revokeDbPrivilege(selectedDbId, selectedTable, u.username, priv);
                                        } else {
                                          grantDbPrivilege(selectedDbId, selectedTable, u.username, priv);
                                        }
                                      }}
                                      className={`px-2 py-0.5 rounded-sm text-xs font-bold border transition-colors ${
                                        isDangerous
                                          ? 'bg-[#F43F5E]/20 text-[#F43F5E] border-[#F43F5E] hover:bg-[#F43F5E]/30'
                                          : hasPriv
                                          ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40 hover:bg-[#10B981]/25'
                                          : 'bg-[#18181B] text-[#A1A1AA] border-[#27272A] hover:border-[#3F3F46]'
                                      }`}
                                      title={`Click to ${hasPriv ? 'REVOKE' : 'GRANT'} ${priv} on ${selectedTable}`}
                                    >
                                      {hasPriv ? 'YES' : '—'}
                                    </button>
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="p-2.5 bg-[#18181B]/50 border-t border-[#27272A] text-xs text-[#A1A1AA] flex items-center justify-between">
                    <span>Click any cell to immediately toggle SQL grant/revoke permissions for that user.</span>
                    <span className="text-[#F43F5E] font-semibold">DROP privileges on production tables are dangerous.</span>
                  </div>
                </div>

                {/* Right Col: Table Schema & Sample Data */}
                <div className="bg-[#121215] border border-[#27272A] rounded-sm p-3 flex flex-col justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-[#FAFAFA] uppercase mb-1.5">Schema Definition: {selectedTable}</h4>
                    <p className="text-xs text-[#A1A1AA] mb-3">{currentTableObj.description}</p>

                    <div className="space-y-1.5 mb-4">
                      {currentTableObj.columns.map((col) => (
                        <div
                          key={col.name}
                          className="px-2 py-1 bg-[#18181B] border border-[#27272A] rounded-sm flex items-center justify-between text-xs"
                        >
                          <span className="font-bold text-[#FAFAFA]">{col.name}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[#A1A1AA] text-xs">{col.type}</span>
                            {col.isSensitive && (
                              <span className="text-xs text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-1 rounded-sm">
                                SENSITIVE
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#27272A] text-xs text-[#D4D4D8]">
                    <strong className="text-[#FAFAFA]">Total Records:</strong> {currentTableObj.sampleData.length} active rows
                  </div>
                </div>
              </div>
            )}

            {/* Interactive SQL Management Shell */}
            <div className="bg-[#121215] border border-[#27272A] rounded-sm overflow-hidden">
              <div className="px-3 py-2 bg-[#18181B] border-b border-[#27272A] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Terminal size={14} className="text-[#38BDF8]" />
                  <span className="text-xs font-bold text-[#FAFAFA] uppercase">Interactive SQL Permission &amp; Query Console</span>
                </div>
                <span className="text-xs text-[#A1A1AA]">Commands: GRANT | REVOKE | SELECT | DROP</span>
              </div>

              <div className="p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={sqlInput}
                    onChange={(e) => setSqlInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleRunSql()}
                    placeholder="Enter SQL statement (e.g. GRANT SELECT ON customers TO kevin_support;)"
                    className="flex-1 bg-[#18181B] text-[#FAFAFA] border border-[#27272A] focus:border-[#38BDF8] rounded-sm px-3 py-1.5 text-xs font-mono focus:outline-none"
                  />
                  <button
                    onClick={handleRunSql}
                    className="px-3 py-1.5 bg-[#38BDF8] hover:bg-[#38BDF8]/90 text-[#09090B] rounded-sm font-bold text-xs transition-colors"
                  >
                    Execute
                  </button>
                </div>

                {sqlOutput && (
                  <div
                    className={`p-2.5 rounded-sm border font-mono text-xs ${
                      sqlOutput.success
                        ? 'bg-[#10B981]/10 text-[#10B981] border-[#10B981]/30'
                        : 'bg-[#F43F5E]/10 text-[#F43F5E] border-[#F43F5E]/30'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{sqlOutput.text}</div>
                    {sqlOutput.rows && (
                      <div className="mt-2 pt-2 border-t border-[#10B981]/20 overflow-x-auto">
                        <table className="w-full text-left text-xs text-[#FAFAFA]">
                          <thead>
                            <tr className="border-b border-[#10B981]/30 text-[#A1A1AA]">
                              {Object.keys(sqlOutput.rows[0] || {}).map((col) => (
                                <th key={col} className="p-1">{col}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {sqlOutput.rows.map((row, idx) => (
                              <tr key={idx} className="border-b border-[#10B981]/10">
                                {Object.values(row).map((val: any, vIdx) => (
                                  <td key={vIdx} className="p-1">{String(val)}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: IT HELPDESK TICKETS ==================== */}
        {activeTab === 'tickets' && (
          <div className="space-y-4 max-w-7xl mx-auto">
            {/* Tickets Selector Grid */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
              {tickets.map((t) => {
                const isSelected = t.id === activeTicket.id;
                const isResolved = resolvedTicketIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    onClick={() => {
                      selectTicket(t.id);
                      setTicketResult(null);
                    }}
                    className={`p-3 rounded-sm border text-left flex flex-col justify-between transition-colors ${
                      isSelected
                        ? 'bg-[#18181B] border-[#38BDF8] text-[#FAFAFA]'
                        : isResolved
                        ? 'bg-[#121215] border-[#10B981]/40 text-[#D4D4D8] hover:border-[#10B981]'
                        : 'bg-[#121215] border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-xs">{t.ticketNumber}</span>
                        {isResolved ? (
                          <span className="text-xs text-[#10B981] bg-[#10B981]/15 px-1 rounded-sm font-bold">SOLVED</span>
                        ) : (
                          <span
                            className={`text-xs px-1 rounded-sm font-bold ${
                              t.priority === 'Critical'
                                ? 'text-[#F43F5E] bg-[#F43F5E]/15'
                                : t.priority === 'High'
                                ? 'text-[#F59E0B] bg-[#F59E0B]/15'
                                : 'text-[#38BDF8] bg-[#38BDF8]/15'
                            }`}
                          >
                            {t.priority}
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs font-semibold text-[#FAFAFA] line-clamp-2 leading-tight">{t.title}</h4>
                    </div>

                    <div className="mt-2 pt-2 border-t border-[#27272A]/50 text-xs text-[#A1A1AA]">
                      Reward: +{t.xpReward} XP · ¤{t.creditsReward}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Ticket Detailed Investigation & Resolution Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Left 2 Cols: Ticket Briefing & Checklist */}
              <div className="lg:col-span-2 bg-[#121215] border border-[#27272A] rounded-sm p-4 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between border-b border-[#27272A] pb-3 mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold px-2 py-0.5 rounded-sm bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30">
                          {activeTicket.ticketNumber}
                        </span>
                        <span className="text-xs text-[#A1A1AA]">
                          Submitted by <strong className="text-[#FAFAFA]">{activeTicket.submitter}</strong> ({activeTicket.submitterRole})
                        </span>
                      </div>
                      <h2 className="text-base font-bold text-[#FAFAFA]">{activeTicket.title}</h2>
                    </div>

                    {isTicketResolved && (
                      <span className="px-2.5 py-1 bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/40 rounded-sm font-bold text-xs flex items-center gap-1.5">
                        <CheckCircle2 size={13} />
                        COMPLETED
                      </span>
                    )}
                  </div>

                  {/* Problem Description */}
                  <div className="mb-4">
                    <h4 className="text-xs font-bold text-[#FAFAFA] uppercase mb-1">Incident Report:</h4>
                    <p className="text-xs text-[#D4D4D8] leading-relaxed bg-[#18181B] p-2.5 rounded-sm border border-[#27272A]">
                      {activeTicket.description}
                    </p>
                  </div>

                  {/* Learning Concept Callout */}
                  <div className="mb-4 p-3 bg-[#38BDF8]/10 border border-[#38BDF8]/30 rounded-sm">
                    <div className="flex items-center gap-1.5 mb-1 text-xs font-bold text-[#38BDF8]">
                      <KeyRound size={13} />
                      <span>{activeTicket.conceptTitle}</span>
                    </div>
                    <p className="text-xs text-[#D4D4D8] leading-relaxed">{activeTicket.conceptExplanation}</p>
                  </div>

                  {/* Action Steps Checklist */}
                  <div>
                    <h4 className="text-xs font-bold text-[#FAFAFA] uppercase mb-1.5">Remediation Checklist:</h4>
                    <div className="space-y-1.5">
                      {activeTicket.instructions.map((step, idx) => (
                        <div key={idx} className="flex items-start gap-2 text-xs text-[#D4D4D8]">
                          <ChevronRight size={13} className="text-[#38BDF8] shrink-0 mt-0.5" />
                          <span>{step}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Verification Box & Action Button */}
                <div className="pt-3 border-t border-[#27272A] space-y-3">
                  {ticketResult && (
                    <div
                      className={`p-3 rounded-sm border text-xs leading-relaxed ${
                        ticketResult.resolved
                          ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40'
                          : 'bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/40'
                      }`}
                    >
                      <div className="font-bold mb-1 flex items-center gap-1.5">
                        {ticketResult.resolved ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                        <span>{ticketResult.feedback}</span>
                      </div>
                      {ticketResult.remainingChecks.length > 0 && (
                        <div className="mt-2 space-y-1 text-[#D4D4D8]">
                          <strong className="text-[#FAFAFA]">Remaining items to fix:</strong>
                          {ticketResult.remainingChecks.map((rem, rIdx) => (
                            <div key={rIdx} className="text-xs text-[#F43F5E] flex items-center gap-1">
                              • {rem}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#A1A1AA]">
                      Configure IAM or Database settings, then click to evaluate compliance.
                    </span>
                    <button
                      onClick={handleVerifyActiveTicket}
                      className="px-4 py-2 bg-[#10B981] hover:bg-[#10B981]/90 text-[#09090B] rounded-sm font-bold text-xs flex items-center gap-2 transition-colors"
                    >
                      <ShieldCheck size={14} />
                      <span>VERIFY &amp; RESOLVE TICKET</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Col: Automated Compliance Audit Feed */}
              <div className="bg-[#121215] border border-[#27272A] rounded-sm p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between border-b border-[#27272A] pb-2 mb-3">
                    <span className="text-xs font-bold text-[#FAFAFA] uppercase">Active IAM &amp; DB Violations</span>
                    <span className="text-xs text-[#F43F5E] font-bold">{compliance.violations.length} Detected</span>
                  </div>

                  <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                    {compliance.violations.length === 0 ? (
                      <div className="p-3 text-center text-xs text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/30 rounded-sm font-bold">
                        ✓ All Accounts &amp; Databases Comply with Access Policies!
                      </div>
                    ) : (
                      compliance.violations.map((v) => (
                        <div
                          key={v.id}
                          className="p-2.5 bg-[#18181B] border border-[#27272A] rounded-sm space-y-1 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <strong className="text-[#FAFAFA]">{v.title}</strong>
                            <span
                              className={`text-xs font-bold px-1 rounded-sm ${
                                v.severity === 'critical'
                                  ? 'text-[#F43F5E] bg-[#F43F5E]/15'
                                  : v.severity === 'high'
                                  ? 'text-[#F59E0B] bg-[#F59E0B]/15'
                                  : 'text-[#38BDF8] bg-[#38BDF8]/15'
                              }`}
                            >
                              {v.severity.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-xs text-[#A1A1AA] leading-tight">{v.description}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Audit Log Stream Snippet */}
                <div className="pt-3 border-t border-[#27272A] mt-3">
                  <span className="text-xs text-[#A1A1AA] uppercase font-bold block mb-1.5">Latest System Audit Event:</span>
                  {auditLog[0] && (
                    <div className="p-2 bg-[#18181B] border border-[#27272A] rounded-sm text-xs text-[#D4D4D8]">
                      <div className="text-xs text-[#A1A1AA]">{auditLog[0].timestamp}</div>
                      <div>{auditLog[0].details}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ==================== USER CONFIGURATION MODAL ==================== */}
      {selectedUserModal && users[selectedUserModal] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-[#121215] border border-[#27272A] rounded-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#27272A] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#FAFAFA]">Configure IAM Access: {users[selectedUserModal].name}</h3>
                <span className="text-xs text-[#A1A1AA]">{users[selectedUserModal].username} ({users[selectedUserModal].department})</span>
              </div>
              <button
                onClick={() => setSelectedUserModal(null)}
                className="text-xs text-[#A1A1AA] hover:text-[#FAFAFA] p-1 rounded-sm border border-[#27272A] hover:bg-[#18181B]"
              >
                ✕ Close
              </button>
            </div>

            {/* 1. Access Tier Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#FAFAFA] block">Select Access Tier (1–6):</label>
              <div className="grid grid-cols-3 gap-1.5">
                {ACCESS_LEVEL_TIERS.map((tier) => {
                  const isCurrent = users[selectedUserModal].accessLevel === tier.level;
                  return (
                    <button
                      key={tier.level}
                      onClick={() => setUserAccessLevel(selectedUserModal, tier.level)}
                      className={`p-2 rounded-sm border text-left text-xs transition-colors ${
                        isCurrent
                          ? 'bg-[#18181B] border-[#38BDF8] text-[#FAFAFA]'
                          : 'bg-[#121215] border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46]'
                      }`}
                    >
                      <div className="font-bold">Tier {tier.level}</div>
                      <div className="text-xs truncate text-[#A1A1AA]">{tier.name.split(':')[1]?.trim()}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Privileged Groups Toggles */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#FAFAFA] block">Directory Group Memberships:</label>
              <div className="grid grid-cols-2 gap-1.5">
                {availableGroups.map((g) => {
                  const hasGroup = users[selectedUserModal].assignedGroups.includes(g);
                  const isDangerous = g === 'domain_admins' || g === 'sudoers' || g === 'database_admins';
                  return (
                    <button
                      key={g}
                      onClick={() => toggleUserGroup(selectedUserModal, g)}
                      className={`px-2 py-1.5 rounded-sm border text-xs font-semibold flex items-center justify-between transition-colors ${
                        hasGroup
                          ? isDangerous
                            ? 'bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]'
                            : 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]'
                          : 'bg-[#18181B] text-[#A1A1AA] border-[#27272A] hover:border-[#3F3F46]'
                      }`}
                    >
                      <span>{g}</span>
                      <span>{hasGroup ? '✓ ACTIVE' : '+ ADD'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Security Toggles */}
            <div className="pt-2 border-t border-[#27272A] space-y-2">
              <label className="text-xs font-bold text-[#FAFAFA] block">Security &amp; Policy Controls:</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => enforceMFA(selectedUserModal, !users[selectedUserModal].mfaEnabled)}
                  className={`p-2 rounded-sm border text-xs font-bold flex items-center justify-between transition-colors ${
                    users[selectedUserModal].mfaEnabled
                      ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]'
                      : 'bg-[#18181B] text-[#F59E0B] border-[#F59E0B]/50'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck size={13} />
                    <span>MFA Enforced</span>
                  </span>
                  <span>{users[selectedUserModal].mfaEnabled ? 'ENABLED' : 'DISABLED'}</span>
                </button>

                <button
                  onClick={() => toggleInteractiveShell(selectedUserModal)}
                  className={`p-2 rounded-sm border text-xs font-bold flex items-center justify-between transition-colors ${
                    users[selectedUserModal].interactiveShell
                      ? 'bg-[#18181B] text-[#38BDF8] border-[#38BDF8]'
                      : 'bg-[#18181B] text-[#A1A1AA] border-[#27272A]'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Terminal size={13} />
                    <span>Interactive Shell</span>
                  </span>
                  <span>{users[selectedUserModal].interactiveShell ? '/bin/bash' : 'nologin'}</span>
                </button>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-[#27272A] flex justify-end">
              <button
                onClick={() => setSelectedUserModal(null)}
                className="px-4 py-1.5 bg-[#38BDF8] hover:bg-[#38BDF8]/90 text-[#09090B] font-bold text-xs rounded-sm transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
