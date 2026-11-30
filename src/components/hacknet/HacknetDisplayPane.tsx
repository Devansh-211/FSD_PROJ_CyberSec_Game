// src/components/hacknet/HacknetDisplayPane.tsx
// Legacy Target Display (Detached from active workspace; strictly read-only, zero R1 click-to-run buttons)

import React, { useState } from 'react';
import {
  Server,
  Shield,
  ShieldAlert,
  Lock,
  Unlock,
  Terminal,
  Folder,
  FileText,
  Globe,
  Mail,
  XCircle
} from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useHacknetStore } from '../../store/hacknetStore';
import { audioSynth } from '../../engine/audio';

export const HacknetDisplayPane: React.FC = () => {
  const { activeOperation } = useGameStore();
  const { targetOpenPorts } = useHacknetStore();

  const [activeTab, setActiveTab] = useState<'security' | 'files' | 'web' | 'mail'>('security');
  const [selectedDir, setSelectedDir] = useState<string>('/home');
  const [viewingFile, setViewingFile] = useState<{ name: string; content: string } | null>(null);

  const currentHost = activeOperation
    ? activeOperation.hosts[activeOperation.activeHostId] || Object.values(activeOperation.hosts)[0]
    : null;

  const isWorkstation = currentHost?.id === 'host_workstation';
  const isRoot = currentHost?.compromiseLevel === 'root';
  const hostOpenPorts = currentHost ? targetOpenPorts[currentHost.id] || [] : [];

  if (!currentHost) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center font-mono text-xs bg-[#09090B] text-[#A1A1AA]">
        <Server size={32} className="mb-2 text-[#A1A1AA]" />
        <p className="text-[#FAFAFA] font-bold">NO ACTIVE HOST CONNECTION ESTABLISHED</p>
        <p className="text-xs text-[#A1A1AA] mt-1">Use authentic CLI commands (nmap, ssh) in Terminal</p>
      </div>
    );
  }

  const requiredPorts = isWorkstation ? 0 : Math.min(3, Math.max(1, currentHost.services.length > 1 ? 2 : 1));
  const openCount = hostOpenPorts.length;

  const VIRTUAL_FILES: Record<string, { name: string; size: string; content: string }[]> = {
    '/home': [
      { name: 'notes.txt', size: '1.2 KB', content: `PROJECT ARCHITECTURE\nTarget: ${currentHost.hostname}\nSubnet: ${currentHost.subnet}` },
    ],
    '/sys': [
      { name: 'kernel.sys', size: '4.8 MB', content: `Linux ${currentHost.hostname} 5.15.0-89-generic` },
      { name: 'network.conf', size: '320 B', content: `IP=${currentHost.ip}\nSUBNET=${currentHost.subnet}` },
    ],
    '/log': [
      { name: 'access.log', size: '14.2 KB', content: `[${new Date().toISOString()}] AUTH_REQ MONITORED` },
    ]
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] text-[#D4D4D8] font-mono text-xs select-text overflow-hidden">
      {/* Top Node Banner */}
      <div className="bg-[#121215] border-b border-[#27272A] p-2.5 flex items-center justify-between shrink-0 select-none">
        <div className="flex items-center gap-2.5">
          <div className={`w-8 h-8 rounded-sm flex items-center justify-center border ${
            isRoot ? 'bg-[#10B981]/15 border-[#10B981] text-[#10B981]' : 'bg-[#F43F5E]/15 border-[#F43F5E] text-[#F43F5E]'
          }`}>
            <Server size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm tracking-wide text-[#FAFAFA]">
                {currentHost.hostname}
              </span>
              <span className="text-xs text-[#38BDF8] bg-[#38BDF8]/10 px-1.5 py-0.5 rounded border border-[#38BDF8]/30">
                {currentHost.ip}
              </span>
            </div>
            <div className="text-xs text-[#A1A1AA] flex items-center gap-2 mt-0.5">
              <span>OS: {currentHost.os}</span>
              <span>•</span>
              <span>SUBNET: {currentHost.subnet}</span>
            </div>
          </div>
        </div>

        {/* Root Access Status Badge (Read-only) */}
        <div className={`px-2.5 py-1 rounded-sm text-xs font-bold tracking-wider flex items-center gap-1.5 border ${
          isRoot
            ? 'bg-[#10B981]/15 border-[#10B981] text-[#10B981]'
            : 'bg-[#F43F5E]/15 border-[#F43F5E] text-[#F43F5E]'
        }`}>
          {isRoot ? <Unlock size={12} /> : <Lock size={12} />}
          <span>{isRoot ? 'ROOT ACCESS GRANTED' : 'PRIVILEGE: USER / UNCONNECTED'}</span>
        </div>
      </div>

      {/* Navigation Tab Bar */}
      <div className="bg-[#121215] border-b border-[#27272A] px-2 flex items-center gap-1 shrink-0 select-none">
        {[
          { id: 'security', label: 'SECURITY & PORTS', icon: <Shield size={12} /> },
          { id: 'files', label: 'FILESYSTEM', icon: <Folder size={12} /> },
          { id: 'web', label: 'WEB SERVER', icon: <Globe size={12} /> },
          { id: 'mail', label: 'MAIL RECORDS', icon: <Mail size={12} /> },
        ].map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              audioSynth.playKeystroke();
              setActiveTab(tab.id as any);
            }}
            className={`px-2.5 py-1.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-[#38BDF8] text-[#38BDF8] bg-[#18181B]'
                : 'border-transparent text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Main Tab Views (Read-Only Telemetry) */}
      <div className="flex-1 overflow-y-auto p-3">
        {activeTab === 'security' && (
          <div className="space-y-4">
            <div className="bg-[#121215] p-3 rounded-sm border border-[#27272A]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-[#FAFAFA] flex items-center gap-1.5">
                  <ShieldAlert size={14} className="text-[#38BDF8]" />
                  DISCOVERED HOST SERVICES:
                </span>
                <span className="font-bold text-xs tabular-nums text-[#A1A1AA]">
                  {openCount} / {requiredPorts} VERIFIED
                </span>
              </div>

              <div className="space-y-1.5">
                {currentHost.services.map(svc => {
                  const isOpen = hostOpenPorts.includes(svc.port.toString()) || svc.state === 'open';
                  return (
                    <div
                      key={svc.port}
                      className="bg-[#18181B] p-2 rounded-sm border border-[#27272A] flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${isOpen ? 'bg-[#10B981]' : 'bg-[#F43F5E]'}`} />
                        <span className="font-bold text-xs text-[#FAFAFA]">
                          PORT {svc.port} : {svc.name.toUpperCase()}
                        </span>
                        <span className="text-xs text-[#A1A1AA]">({svc.version})</span>
                      </div>
                      <span className="text-xs text-[#A1A1AA]">
                        Inspect via CLI (`nmap`, `curl`, `ssh`)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-3 bg-[#121215] border border-[#27272A] rounded-sm flex items-center gap-2 text-xs text-[#D4D4D8]">
              <Terminal size={14} className="text-[#10B981] shrink-0" />
              <span>All exploitation and privilege escalation actions must be typed manually in the Terminal CLI.</span>
            </div>
          </div>
        )}

        {activeTab === 'files' && (
          <div className="flex gap-3 h-full">
            <div className="w-1/3 bg-[#121215] border border-[#27272A] rounded-sm p-2 space-y-1">
              <div className="text-xs text-[#A1A1AA] uppercase font-bold mb-1">DIRECTORIES:</div>
              {['/home', '/sys', '/log'].map(dir => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => {
                    audioSynth.playKeystroke();
                    setSelectedDir(dir);
                  }}
                  className={`w-full text-left px-2 py-1.5 rounded-sm text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    selectedDir === dir
                      ? 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/40'
                      : 'text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#FAFAFA]'
                  }`}
                >
                  <Folder size={12} />
                  <span>{dir}</span>
                </button>
              ))}
            </div>

            <div className="flex-1 bg-[#121215] border border-[#27272A] rounded-sm p-2 flex flex-col">
              <div className="text-xs text-[#A1A1AA] uppercase font-bold mb-2 pb-1 border-b border-[#27272A]">
                FILES IN {selectedDir}
              </div>

              <div className="space-y-1.5 flex-1 overflow-y-auto">
                {(VIRTUAL_FILES[selectedDir] || []).map(file => (
                  <div
                    key={file.name}
                    className="bg-[#18181B] p-2 rounded-sm border border-[#27272A] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <FileText size={14} className="text-[#38BDF8]" />
                      <span className="font-bold text-xs text-[#FAFAFA]">{file.name}</span>
                      <span className="text-xs text-[#A1A1AA]">({file.size})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewingFile(file)}
                      className="px-2 py-0.5 bg-[#121215] hover:bg-[#27272A] border border-[#27272A] text-[#D4D4D8] hover:text-[#FAFAFA] rounded-sm text-xs font-bold"
                    >
                      VIEW
                    </button>
                  </div>
                ))}
              </div>

              {viewingFile && (
                <div className="mt-2 p-2 bg-[#09090B] border border-[#38BDF8]/40 rounded-sm text-xs">
                  <div className="flex items-center justify-between pb-1 mb-1 border-b border-[#27272A]">
                    <span className="font-bold text-[#38BDF8]">{viewingFile.name}</span>
                    <button
                      type="button"
                      onClick={() => setViewingFile(null)}
                      className="text-[#A1A1AA] hover:text-[#FAFAFA]"
                    >
                      <XCircle size={14} />
                    </button>
                  </div>
                  <pre className="text-xs text-[#D4D4D8] whitespace-pre-wrap font-mono max-h-36 overflow-y-auto">
                    {viewingFile.content}
                  </pre>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'web' && (
          <div className="bg-[#121215] border border-[#27272A] rounded-sm p-4 text-center">
            <Globe size={32} className="mx-auto mb-2 text-[#38BDF8]" />
            <h3 className="font-bold text-sm text-[#FAFAFA]">{currentHost.hostname} Web Portal</h3>
            <p className="text-xs text-[#A1A1AA] mt-1">Enterprise Internal Services Gateway</p>
          </div>
        )}

        {activeTab === 'mail' && (
          <div className="bg-[#121215] border border-[#27272A] rounded-sm p-3 space-y-2">
            <div className="text-xs font-bold text-[#FAFAFA] pb-1 border-b border-[#27272A]">
              MAIL SPOOL // {currentHost.hostname}
            </div>
            <div className="p-2 bg-[#18181B] rounded border border-[#27272A] text-xs">
              <span className="text-[#38BDF8] font-bold block">admin@{currentHost.hostname}</span>
              <span className="text-[#A1A1AA] text-xs block">Subject: Security Advisory</span>
              <p className="mt-1 text-[#D4D4D8] text-xs">
                Inspect host files via Terminal CLI to locate active authorization artifacts.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
