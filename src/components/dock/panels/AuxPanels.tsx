// src/components/dock/panels/AuxPanels.tsx
// Panel components for dockview registry (Read-Only Inspection & Educational Views)

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { useGameStore } from '../../../store/gameStore';
import { useProfileStore } from '../../../store/profileStore';
import { NetworkGraph } from '../../network/NetworkGraph';
import { NodeDetailInspectorContent } from '../../network/NodeDetailInspector';
import { eventBus } from '../../../engine/eventBus';

export const GraphPane: React.FC = () => {
  const { activeOperation, setActiveHost } = useGameStore();
  if (!activeOperation) {
    return (
      <div className="w-full h-full flex items-center justify-center font-mono text-xs text-[#A1A1AA] p-4 bg-[#09090B]">
        No active operation graph loaded.
      </div>
    );
  }

  return (
    <NetworkGraph
      hosts={activeOperation.hosts}
      activeHostId={activeOperation.activeHostId}
      adEdges={activeOperation.adEdges}
      onSelectHost={setActiveHost}
    />
  );
};

export { EvidenceBoardPane as EvidencePane } from './EvidenceBoardPane';

export const KnownsNeedsPane: React.FC = () => {
  const { activeOperation } = useGameStore();
  const facts = activeOperation?.facts || [];
  const objectives = activeOperation?.objectives || [];

  const unmetObjs = objectives.filter(o => !o.isCompleted);

  return (
    <div className="w-full h-full p-3 space-y-3 overflow-y-auto font-mono text-xs select-none bg-[#09090B] pb-16">
      <div>
        <span className="text-xs font-bold text-[#10B981] uppercase block mb-2">
          WHAT YOU KNOW ({facts.length} INTEL FACTS)
        </span>
        <div className="space-y-1.5">
          {facts.slice(0, 5).map(f => (
            <div key={f.id} className="bg-[#121215] border border-[#27272A] rounded p-2 text-xs">
              <strong className="text-[#FAFAFA] block">{f.label}</strong>
              <span className="text-[#D4D4D8] truncate block font-mono">{f.value}</span>
            </div>
          ))}
          {facts.length === 0 && <p className="text-xs text-[#A1A1AA] italic">No verified facts recorded yet.</p>}
        </div>
      </div>

      <div className="pt-2 border-t border-[#27272A]">
        <span className="text-xs font-bold text-[#F59E0B] uppercase block mb-2">
          WHAT YOU NEED NEXT ({unmetObjs.length} REMAINING)
        </span>
        <div className="space-y-1.5">
          {unmetObjs.map(o => (
            <div key={o.id} className="bg-[#121215] border border-[#F59E0B]/40 rounded p-2 text-xs space-y-1">
              <div className="flex items-center gap-1.5 text-[#FAFAFA] font-semibold">
                <Circle size={12} className="text-[#F59E0B] shrink-0" />
                <span>{o.description}</span>
              </div>
              <span className="text-[#38BDF8] block">+{o.xpReward} XP | +¤ {o.creditReward}</span>
            </div>
          ))}
          {unmetObjs.length === 0 && (
            <p className="text-xs text-[#10B981] font-semibold">All contract objectives completed!</p>
          )}
        </div>
      </div>
    </div>
  );
};

export const ObjectivesPane: React.FC = () => {
  const { activeOperation } = useGameStore();
  const objectives = activeOperation?.objectives || [];

  return (
    <div className="w-full h-full p-3 space-y-3 overflow-y-auto font-mono text-xs select-none bg-[#09090B] pb-16">
      <span className="text-xs font-bold text-[#D4D4D8] uppercase block">
        ENGAGEMENT OBJECTIVES
      </span>
      <div className="space-y-2">
        {objectives.map(obj => (
          <div
            key={obj.id}
            className={`p-2.5 rounded border flex items-start gap-2.5 ${
              obj.isCompleted
                ? 'bg-[#10B981]/10 border-[#10B981]/40 text-[#FAFAFA]'
                : 'bg-[#121215] border-[#27272A] text-[#D4D4D8]'
            }`}
          >
            {obj.isCompleted ? (
              <CheckCircle2 size={16} className="text-[#10B981] shrink-0 mt-0.5" />
            ) : (
              <Circle size={16} className="text-[#A1A1AA] shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <span className={`block font-semibold text-xs ${obj.isCompleted ? 'line-through text-[#A1A1AA]' : 'text-[#FAFAFA]'}`}>
                {obj.description}
              </span>
              <span className="text-xs text-[#38BDF8]">
                +{obj.xpReward} XP | +¤ {obj.creditReward} Credits
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const WebProxyPane: React.FC = () => {
  const [requests, setRequests] = useState([
    { method: 'GET', url: 'http://10.0.1.25/robots.txt', status: 200, length: '142B', mime: 'text/plain', timestamp: '12:00:00' },
    { method: 'GET', url: 'http://10.0.1.25/admin/login.php', status: 200, length: '2.4KB', mime: 'text/html', timestamp: '12:00:05' },
    { method: 'POST', url: 'http://10.0.1.25/api/v1/auth', status: 401, length: '64B', mime: 'application/json', timestamp: '12:00:10' },
  ]);

  useEffect(() => {
    const unsub = eventBus.on('HTTP_REQUEST_SENT', (e: any) => {
      if (e.request) {
        setRequests(prev => [e.request, ...prev].slice(0, 50));
      }
    });
    return () => unsub();
  }, []);

  return (
    <div className="w-full h-full p-3 space-y-2 overflow-y-auto font-mono text-xs select-none bg-[#09090B] pb-16">
      <div className="flex items-center justify-between border-b border-[#27272A] pb-2">
        <span className="text-xs font-bold text-[#D4D4D8] uppercase">
          HTTP PROXY INTERCEPT STREAM ({requests.length})
        </span>
        <Badge variant="green" size="sm">INTERCEPT ON</Badge>
      </div>

      <div className="space-y-1">
        {requests.map((req, idx) => (
          <div key={idx} className="bg-[#121215] border border-[#27272A] rounded p-2 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 min-w-0 flex-1 truncate">
              <span className={`font-bold shrink-0 ${req.method === 'POST' ? 'text-[#38BDF8]' : 'text-[#10B981]'}`}>
                {req.method}
              </span>
              <span className="text-[#FAFAFA] truncate font-mono">{req.url}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={`font-bold ${req.status === 200 ? 'text-[#10B981]' : 'text-[#F59E0B]'}`}>
                {req.status}
              </span>
              <span className="text-[#A1A1AA] text-xs">{req.length}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const NotesPane: React.FC = () => {
  const currentProfileId = useProfileStore((s) => s.currentProfile?.id) || 'guest';
  const storageKey = `phantom_operator_scratchpad_${currentProfileId}`;

  const [note, setNote] = useState<string>(() => {
    return localStorage.getItem(storageKey) || '# Operator Scratchpad\n- Target: 10.0.1.25\n- Gateway listening on port 22/tcp, 80/tcp\n';
  });

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    setNote(saved || '# Operator Scratchpad\n- Target: 10.0.1.25\n- Gateway listening on port 22/tcp, 80/tcp\n');
  }, [storageKey]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNote(e.target.value);
    localStorage.setItem(storageKey, e.target.value);
  };

  return (
    <div className="w-full h-full flex flex-col font-mono text-xs select-none bg-[#09090B] p-3 pb-16">
      <div className="flex items-center justify-between border-b border-[#27272A] pb-2 mb-2">
        <span className="text-xs font-bold text-[#D4D4D8] uppercase">OPERATOR ENGAGEMENT SCRATCHPAD</span>
        <span className="text-xs text-[#10B981]">AUTOSAVED</span>
      </div>
      <textarea
        value={note}
        onChange={handleChange}
        className="flex-1 bg-[#121215] border border-[#27272A] rounded p-3 text-[#FAFAFA] placeholder:text-[#A1A1AA] font-mono text-xs leading-relaxed focus:outline-none focus:border-[#38BDF8] resize-none"
        placeholder="Type tactical notes, command snippets, hashes..."
        spellCheck={false}
      />
    </div>
  );
};

export const CodexPane: React.FC = () => {
  return (
    <div className="w-full h-full p-3 space-y-2.5 overflow-y-auto font-mono text-xs select-none bg-[#09090B] pb-16">
      <span className="text-xs font-bold text-[#D4D4D8] uppercase block">
        MITRE ATT&amp;CK &amp; AD TACTICS
      </span>
      <div className="space-y-1.5">
        {[
          { id: 'T1059', name: 'Command & Scripting Interpreter', cat: 'Execution' },
          { id: 'T1003', name: 'OS Credential Dumping', cat: 'Credential Access' },
          { id: 'T1558', name: 'Steal or Forge Kerberos Tickets', cat: 'Credential Access' },
          { id: 'T1021', name: 'Remote Services (SSH/RDP/WinRM)', cat: 'Lateral Movement' },
          { id: 'T1068', name: 'Exploitation for Privilege Escalation', cat: 'Privilege Escalation' },
        ].map(tech => (
          <div key={tech.id} className="bg-[#121215] border border-[#27272A] rounded p-2 flex items-center justify-between">
            <div>
              <span className="text-[#38BDF8] font-bold text-xs block">{tech.id} — {tech.name}</span>
              <span className="text-xs text-[#A1A1AA] uppercase">{tech.cat}</span>
            </div>
            <Badge variant="cyan" size="sm">VERIFIED</Badge>
          </div>
        ))}
      </div>
    </div>
  );
};

export const MentorPane: React.FC = () => {
  return (
    <div className="w-full h-full p-3 space-y-3 overflow-y-auto font-mono text-xs select-none bg-[#09090B] pb-16">
      <div className="flex items-center gap-2 border-b border-[#27272A] pb-2">
        <Sparkles size={14} className="text-[#10B981]" />
        <span className="text-xs font-bold text-[#FAFAFA] uppercase">WREN // FIELD MENTOR</span>
      </div>
      <div className="bg-[#121215] border border-[#10B981]/30 rounded-lg p-3 space-y-2">
        <p className="text-[#FAFAFA] leading-relaxed">
          &ldquo;Welcome to the breach deck, operator. Remember the golden rule of OpSec: scan quietly, harvest credentials before touching domain controllers, and track what Blue Team SIEM rules your commands trigger.&rdquo;
        </p>
        <span className="text-xs text-[#10B981] block">— Wren, Senior Operator</span>
      </div>
    </div>
  );
};

export const InspectorPane: React.FC = () => {
  const { activeOperation } = useGameStore();
  if (!activeOperation) {
    return (
      <div className="w-full h-full flex items-center justify-center font-mono text-xs text-[#A1A1AA] p-4 bg-[#09090B]">
        No active operation.
      </div>
    );
  }

  const selectedHost = (activeOperation.activeHostId && activeOperation.hosts[activeOperation.activeHostId])
    ? activeOperation.hosts[activeOperation.activeHostId]
    : Object.values(activeOperation.hosts)[0] || null;

  if (!selectedHost) {
    return (
      <div className="w-full h-full flex items-center justify-center font-mono text-xs text-[#A1A1AA] p-4 bg-[#09090B]">
        Select a node in Network Map to inspect details.
      </div>
    );
  }

  const inboundRelations = (activeOperation.adEdges || [])
    .filter(e => e.target === selectedHost.id)
    .map(e => ({
      id: e.id,
      type: e.type,
      label: e.label || e.type,
      otherHost: activeOperation.hosts[e.source] || { id: e.source, hostname: e.source, ip: '', os: 'Linux' as const, subnet: '', status: 'discovered' as const, compromiseLevel: 'none' as const, isPivoted: false, services: [], files: {} },
    }));

  const outboundRelations = (activeOperation.adEdges || [])
    .filter(e => e.source === selectedHost.id)
    .map(e => ({
      id: e.id,
      type: e.type,
      label: e.label || e.type,
      otherHost: activeOperation.hosts[e.target] || { id: e.target, hostname: e.target, ip: '', os: 'Linux' as const, subnet: '', status: 'discovered' as const, compromiseLevel: 'none' as const, isPivoted: false, services: [], files: {} },
    }));

  return (
    <div className="w-full h-full bg-[#09090B] p-3 overflow-y-auto">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#27272A] font-mono">
        <span className="text-xs font-bold text-[#FAFAFA] uppercase tracking-wider">{selectedHost.hostname}</span>
        <span className="text-xs text-[#38BDF8]">{selectedHost.ip}</span>
      </div>
      <NodeDetailInspectorContent
        selectedHost={selectedHost}
        inboundRelations={inboundRelations}
        outboundRelations={outboundRelations}
      />
    </div>
  );
};
