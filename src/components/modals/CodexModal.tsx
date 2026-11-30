// src/components/modals/CodexModal.tsx
import React, { useState } from 'react';
import { BookOpen, ShieldCheck, Crosshair, Search, Tag } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Badge } from '../ui/Badge';
import { TECHNIQUE_CATALOG, Technique } from '../../engine/techniques';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';

export const CodexModal: React.FC = () => {
  const { activeModal, closeModal } = useUIStore();
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedTechId, setSelectedTechId] = useState<string>('nmap_syn_scan');

  if (activeModal !== 'export_import' && (activeModal as string) !== 'codex') return null;

  const techniques = Object.values(TECHNIQUE_CATALOG);
  const filtered = techniques.filter(t =>
    t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.mitre.techniqueId.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.domain.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const currentTech: Technique = TECHNIQUE_CATALOG[selectedTechId] || techniques[0];

  return (
    <Modal
      isOpen={true}
      onClose={closeModal}
      title="GRIDSHIELD // FIELD MANUAL & CODEX"
      subtitle="MITRE ATT&CK® TACTICS & DEFENSIVE REMEDIATION"
      maxWidth="2xl"
      headerColor="blue"
    >
      <div className="flex flex-col md:flex-row gap-4 h-[520px] font-mono text-xs">
        {/* Left: Technique Search & List */}
        <div className="w-full md:w-64 flex flex-col border-r border-[#27272A] pr-3 shrink-0">
          <div className="relative mb-3">
            <Search size={14} className="absolute left-2.5 top-2.5 text-[#A1A1AA]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter techniques..."
              className="w-full bg-[#18181B] border border-[#27272A] rounded-sm pl-8 pr-3 py-1.5 text-[#FAFAFA] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {filtered.map(tech => (
              <button
                key={tech.id}
                onClick={() => {
                  audioSynth.playKeystroke();
                  setSelectedTechId(tech.id);
                }}
                className={`w-full text-left p-2 rounded-sm border transition-colors ${
                  selectedTechId === tech.id
                    ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-[#FAFAFA]'
                    : 'bg-[#18181B] border-[#27272A] text-[#D4D4D8] hover:border-[#3F3F46]'
                }`}
              >
                <div className="flex items-center justify-between mb-0.5">
                  <span className="text-xs text-[#38BDF8] font-bold">{tech.mitre.techniqueId}</span>
                  <Badge variant="blue" size="sm">{tech.domain}</Badge>
                </div>
                <div className="font-semibold text-[#FAFAFA] truncate text-xs">{tech.name}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Technique Deep Dive */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-base font-bold text-[#FAFAFA]">{currentTech.name}</span>
              <Badge variant="green" size="sm">{currentTech.mitre.tactic}</Badge>
            </div>
            <div className="flex items-center gap-3 text-[#A1A1AA] text-xs">
              <span>MITRE ID: <strong className="text-[#38BDF8]">{currentTech.mitre.techniqueId}</strong></span>
              {currentTech.cwe && <span>CWE: <strong className="text-[#FAFAFA]">{currentTech.cwe}</strong></span>}
              {currentTech.cvss && <span>CVSS: <strong className="text-[#F43F5E]">{currentTech.cvss}</strong></span>}
            </div>
          </div>

          <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3">
            <span className="text-xs text-[#A1A1AA] font-bold uppercase tracking-wider block mb-1">
              TECHNICAL OVERVIEW
            </span>
            <p className="text-[#D4D4D8] leading-relaxed text-xs">
              {currentTech.description}
            </p>
          </div>

          <div className="bg-[#09090B] border border-[#27272A] rounded-sm p-3">
            <span className="text-xs text-[#F43F5E] font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Crosshair size={12} />
              OFFENSIVE SIMULATION SYNTAX
            </span>
            <div className="space-y-1 mt-1.5">
              {currentTech.commands.map((cmd, i) => (
                <code key={i} className="block text-[#FAFAFA] bg-[#18181B] p-1.5 rounded-sm border border-[#27272A]">
                  &gt; {cmd}
                </code>
              ))}
            </div>
          </div>

          <div className="bg-[#38BDF8]/10 border border-[#38BDF8]/30 rounded-sm p-3 text-[#FAFAFA]">
            <span className="text-xs text-[#38BDF8] font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <ShieldCheck size={13} />
              DEFENSIVE REMEDIATION & DETECTION GUIDANCE
            </span>
            <p className="text-xs leading-relaxed text-[#D4D4D8]">
              {currentTech.defensiveRemediation}
            </p>
          </div>

          <div className="bg-[#18181B] border border-[#27272A] rounded-sm p-3">
            <span className="text-xs text-[#A1A1AA] font-bold uppercase tracking-wider block mb-2">
              OPSEC DETECTION HEAT PROFILE
            </span>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>Network Heat: <strong className="text-[#38BDF8]">+{currentTech.noise.network}%</strong></div>
              <div>Host Heat: <strong className="text-[#F59E0B]">+{currentTech.noise.host}%</strong></div>
              <div>Identity Heat: <strong className="text-[#F43F5E]">+{currentTech.noise.identity}%</strong></div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
