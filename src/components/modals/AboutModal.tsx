// src/components/modals/AboutModal.tsx
import React, { useState } from 'react';
import {
  ShieldCheck,
  Terminal,
  Lock,
  Database,
  Heart,
  BookOpen,
  Cpu,
  Award,
  Sparkles,
  ExternalLink
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useUIStore } from '../../store/uiStore';

type AboutTab = 'overview' | 'ethics' | 'privacy' | 'curriculum' | 'credits';

export const AboutModal: React.FC = () => {
  const { activeModal, closeModal } = useUIStore();
  const [activeTab, setActiveTab] = useState<AboutTab>('overview');

  const isOpen = activeModal === 'about';

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="GRIDSHIELD // OS — SPECIFICATION & DISCLOSURES"
      subtitle="SYSTEM ARCHITECTURE · DUAL-HAT PHILOSOPHY · LOCAL PRIVACY"
      maxWidth="xl"
      headerColor="cyan"
    >
      <div className="flex flex-col space-y-4 font-mono text-xs">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 border-b border-[#27272A] pb-2 overflow-x-auto shrink-0">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-3 py-1.5 rounded-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/50'
                : 'text-[#D4D4D8] hover:text-[#FAFAFA]'
            }`}
          >
            <Terminal size={13} />
            <span>OVERVIEW</span>
          </button>

          <button
            onClick={() => setActiveTab('ethics')}
            className={`px-3 py-1.5 rounded-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'ethics'
                ? 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/50'
                : 'text-[#D4D4D8] hover:text-[#FAFAFA]'
            }`}
          >
            <ShieldCheck size={13} />
            <span>ETHICS & SANDBOX</span>
          </button>

          <button
            onClick={() => setActiveTab('privacy')}
            className={`px-3 py-1.5 rounded-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'privacy'
                ? 'bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/50'
                : 'text-[#D4D4D8] hover:text-[#FAFAFA]'
            }`}
          >
            <Lock size={13} />
            <span>PRIVACY & STORAGE</span>
          </button>

          <button
            onClick={() => setActiveTab('curriculum')}
            className={`px-3 py-1.5 rounded-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'curriculum'
                ? 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/50'
                : 'text-[#D4D4D8] hover:text-[#FAFAFA]'
            }`}
          >
            <BookOpen size={13} />
            <span>CURRICULUM</span>
          </button>

          <button
            onClick={() => setActiveTab('credits')}
            className={`px-3 py-1.5 rounded-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'credits'
                ? 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/50'
                : 'text-[#D4D4D8] hover:text-[#FAFAFA]'
            }`}
          >
            <Award size={13} />
            <span>CREDITS</span>
          </button>
        </div>

        {/* Tab Content Panes */}
        <div className="min-h-[280px] text-[#FAFAFA] space-y-3 leading-relaxed">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-3">
              <div className="bg-[#18181B] border border-[#27272A] rounded-md p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[#10B981] font-bold text-sm">
                    GRIDSHIELD // OS · Dual-Hat Cybersecurity Sandbox
                  </span>
                  <Badge variant="blue" size="sm">BUILD v1.0.4</Badge>
                </div>
                <p className="text-xs text-[#D4D4D8]">
                  GRIDSHIELD // OS is an educational cybersecurity sandbox built to teach authentic CLI workflows across both Red Team penetration testing and Blue Team SOC incident response.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3">
                  <span className="text-[#38BDF8] font-bold block mb-1">Dual-Hat Philosophy</span>
                  <p className="text-[#D4D4D8]">
                    Every offensive technique is paired with realistic Blue Team SIEM logs, CWE citations, and MITRE D3FEND remediation steps.
                  </p>
                </div>

                <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3">
                  <span className="text-[#F59E0B] font-bold block mb-1">Engineering Rig Economy</span>
                  <p className="text-[#D4D4D8]">
                    Progress from Junior Trainee to Ghost Operator. Upgrade 6 hardware rig subsystems and unlock Skill Tree modifiers.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ETHICS & SANDBOX */}
          {activeTab === 'ethics' && (
            <div className="space-y-3">
              <div className="bg-[#10B981]/10 border border-[#10B981]/30 rounded-md p-3 flex items-start gap-3">
                <ShieldCheck size={24} className="text-[#10B981] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#FAFAFA] font-bold block">NON-NEGOTIABLE SAFETY SANDBOX</span>
                  <p className="text-[#D4D4D8] text-xs mt-1">
                    All operations, organizations, personas, IP ranges, and credentials exist purely as in-memory virtual objects.
                  </p>
                </div>
              </div>

              <ul className="space-y-2 text-xs text-[#D4D4D8]">
                <li className="flex items-start gap-2">
                  <span className="text-[#10B981] font-bold">✓</span>
                  <span><strong>Zero External Packet Transmission:</strong> The application never sends raw packets or opens external network sockets.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#10B981] font-bold">✓</span>
                  <span><strong>Symbolic Payloads:</strong> All payloads are sanitized educational simulations with zero live exploit code.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#10B981] font-bold">✓</span>
                  <span><strong>Strict Scope of Work:</strong> Always obtain explicit written authorization before testing real systems.</span>
                </li>
              </ul>
            </div>
          )}

          {/* TAB 3: PRIVACY & STORAGE */}
          {activeTab === 'privacy' && (
            <div className="space-y-3">
              <div className="bg-[#18181B] border border-[#27272A] rounded-md p-3 flex items-start gap-3">
                <Database size={24} className="text-[#38BDF8] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#FAFAFA] font-bold block">LOCAL-FIRST DATA PRIVACY</span>
                  <p className="text-[#D4D4D8] text-xs mt-1">
                    All operator profiles, engagement logs, achievements, and reports are persisted locally in browser IndexedDB via Dexie.js.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3">
                  <span className="text-[#10B981] font-bold block mb-1">Zero Cloud Tracking</span>
                  <p className="text-[#D4D4D8]">
                    No advertising trackers or third-party analytics beacons are bundled into this software.
                  </p>
                </div>

                <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3">
                  <span className="text-[#38BDF8] font-bold block mb-1">Export / Wipe Freedom</span>
                  <p className="text-[#D4D4D8]">
                    Export your operator progress to JSON at any time or purge IndexedDB from Settings.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CURRICULUM */}
          {activeTab === 'curriculum' && (
            <div className="space-y-3">
              <p className="text-xs text-[#D4D4D8]">
                GRIDSHIELD // OS models standards-based methodologies referenced from leading cybersecurity frameworks:
              </p>

              <div className="space-y-2">
                <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-2.5 flex items-start gap-3">
                  <Badge variant="blue" size="sm">MITRE ATT&CK</Badge>
                  <div className="text-xs">
                    <span className="text-[#FAFAFA] font-bold block">Enterprise Kill-Chain Techniques</span>
                    <span className="text-[#D4D4D8]">Initial Access (T1078), Reconnaissance (T1595), Credential Access (T1003, T1110), Privilege Escalation (T1548.003).</span>
                  </div>
                </div>

                <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-2.5 flex items-start gap-3">
                  <Badge variant="amber" size="sm">OWASP TOP 10</Badge>
                  <div className="text-xs">
                    <span className="text-[#FAFAFA] font-bold block">Web Application Security & Audit</span>
                    <span className="text-[#D4D4D8]">A01 Broken Access Control, A03 Injection (SQLi/Command Injection), A07 Identification Failures.</span>
                  </div>
                </div>

                <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-2.5 flex items-start gap-3">
                  <Badge variant="green" size="sm">NIST SP 800-115</Badge>
                  <div className="text-xs">
                    <span className="text-[#FAFAFA] font-bold block">Technical Guide to Information Security Testing</span>
                    <span className="text-[#D4D4D8]">Discovery, vulnerability scanning, validation, and post-testing analysis &amp; documentation.</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: CREDITS */}
          {activeTab === 'credits' && (
            <div className="space-y-3">
              <div className="bg-[#18181B] border border-[#27272A] rounded-md p-3">
                <span className="text-[#FAFAFA] font-bold block mb-1">ENGINEERED FOR CLARITY</span>
                <p className="text-xs text-[#D4D4D8]">
                  Built with React 18, TypeScript (Strict), Tailwind CSS, Lucide Icons, Dexie.js (IndexedDB), Web Audio Synthesizer, and Vite.
                </p>
              </div>

              <div className="space-y-1.5 text-xs text-[#D4D4D8]">
                <div>• <strong>Design System:</strong> High-Contrast Dark Obsidian Palette &amp; Tabular Terminal Typography</div>
                <div>• <strong>Audio:</strong> Procedural Web Audio API sound synthesizer</div>
                <div>• <strong>Guided Learning:</strong> Dual-Hat Oracle Walkthrough &amp; Goal-Based Guidance</div>
              </div>

              <div className="pt-2 flex items-center justify-between text-[#A1A1AA] text-xs border-t border-[#27272A]">
                <span>GRIDSHIELD // OS</span>
                <span className="text-[#10B981]">Authorized Simulation</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-[#27272A] flex items-center justify-between">
          <span className="text-xs text-[#A1A1AA]">
            Press ESC or click outside to close
          </span>
          <Button variant="blue" size="sm" onClick={closeModal}>
            CLOSE
          </Button>
        </div>
      </div>
    </Modal>
  );
};
