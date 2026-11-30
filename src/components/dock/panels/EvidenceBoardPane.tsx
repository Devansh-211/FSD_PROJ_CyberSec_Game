// src/components/dock/panels/EvidenceBoardPane.tsx
// Investigation Board, Artifact Locker, Manual Fact Pinning & Objective Submission

import React, { useState } from 'react';
import {
  FileText,
  Search,
  Key,
  MessageSquare,
  Network,
  Pin,
  AlertTriangle,
  HelpCircle,
  Send,
  Sparkles,
  BookOpen,
  Hash,
  ListPlus
} from 'lucide-react';
import { useGameStore } from '../../../store/gameStore';
import { useProfileStore } from '../../../store/profileStore';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { EvidenceEngine } from '../../../engine/evidence/evidenceEngine';
import type { EvidenceItem, EvidenceType } from '../../../engine/evidence/types';
import { audioSynth } from '../../../engine/audio';

export const EvidenceBoardPane: React.FC = () => {
  const { activeOperation, completeObjective } = useGameStore();
  const { addXP } = useProfileStore();

  const [activeTab, setActiveTab] = useState<'artifacts' | 'caseboard'>('artifacts');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Fact pinning state
  const [customSnippet, setCustomSnippet] = useState<string>('');
  const [factCategory, setFactCategory] = useState<'network' | 'credential' | 'service' | 'intel' | 'vulnerability'>('intel');
  const [selectedObjectiveId, setSelectedObjectiveId] = useState<string>('');
  const [actionFeedback, setActionFeedback] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  if (!activeOperation) {
    return (
      <div className="w-full h-full p-4 flex items-center justify-center font-mono text-xs text-[#A1A1AA] bg-[#09090B]">
        No active engagement. Deploy an operation to investigate evidence.
      </div>
    );
  }

  const artifacts = activeOperation.evidenceLocker || [];
  const facts = activeOperation.facts || [];
  const objectives = activeOperation.objectives || [];

  // Filter artifacts
  const filteredArtifacts = artifacts.filter((item) => {
    if (filterType !== 'all' && item.type !== filterType) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.rawContent.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const selectedItem = artifacts.find((a) => a.id === selectedItemId) || filteredArtifacts[0];

  const handleSelectArtifact = (item: EvidenceItem) => {
    audioSynth.playKeystroke();
    setSelectedItemId(item.id);
    setActionFeedback(null);

    if (item.status === 'new') {
      EvidenceEngine.reviewItem(item.id, activeOperation, 25);
    }
  };

  const handlePinFact = () => {
    if (!selectedItem || !customSnippet.trim()) return;
    audioSynth.playKeystroke();
    const res = EvidenceEngine.pinAsFact(selectedItem.id, customSnippet, factCategory, activeOperation);
    setActionFeedback({
      message: `Pinned fact "${res.fact.value}" to Case Board!`,
      type: 'success'
    });
    setCustomSnippet('');
  };

  const handleIdentifyHash = () => {
    if (!selectedItem) return;
    audioSynth.playRadarPing();
    const res = EvidenceEngine.identifyHash(selectedItem.id, activeOperation);
    setActionFeedback({
      message: `Identified: ${res.identifiedType} (Mode: -m ${res.hashMode}). ${res.teaches}`,
      type: 'info'
    });
  };

  const handleAddToWordlist = () => {
    if (!selectedItem) return;
    const word = customSnippet.trim() || selectedItem.title.split(' ')[0] || 'TargetCorp';
    const res = EvidenceEngine.addToWordlistBuilder(word, activeOperation.id);
    audioSynth.playKeystroke();
    setActionFeedback({
      message: `Added "${word}" and permutations to ${res.fileName} (${res.words.length} entries).`,
      type: 'success'
    });
  };

  const handleSubmitEvidence = () => {
    if (!selectedItem || !selectedObjectiveId) return;
    const res = EvidenceEngine.submitEvidenceForObjective(selectedObjectiveId, selectedItem.id, activeOperation);
    if (res.accepted) {
      completeObjective(selectedObjectiveId);
      audioSynth.playObjectiveComplete();
      if (res.xpAwarded) addXP(res.xpAwarded);
      setActionFeedback({ message: res.reason, type: 'success' });
      setSelectedObjectiveId('');
    } else {
      audioSynth.playAlert('warning');
      setActionFeedback({ message: res.reason, type: 'error' });
    }
  };

  const handleAnswerInsight = (index: number) => {
    if (!selectedItem?.insightQuestion) return;
    const res = EvidenceEngine.answerInsightQuestion(selectedItem.id, index, activeOperation);
    if (res.correct) {
      audioSynth.playObjectiveComplete();
      addXP(res.bonusXp);
      setActionFeedback({ message: `Correct! +${res.bonusXp} XP: ${res.explanation}`, type: 'success' });
    } else {
      audioSynth.playAlert('warning');
      setActionFeedback({ message: `Incorrect: ${res.explanation}`, type: 'error' });
    }
  };

  const getTypeIcon = (type: EvidenceType) => {
    switch (type) {
      case 'scan_result':
        return <Network size={13} className="text-[#38BDF8]" />;
      case 'credential':
        return <Key size={13} className="text-[#F43F5E]" />;
      case 'chat_transcript':
        return <MessageSquare size={13} className="text-[#F59E0B]" />;
      case 'file_loot':
        return <FileText size={13} className="text-[#10B981]" />;
      default:
        return <BookOpen size={13} className="text-[#A1A1AA]" />;
    }
  };

  return (
    <div className="w-full h-full flex flex-col font-mono text-xs select-none bg-[#09090B] text-[#FAFAFA] overflow-hidden">
      {/* Top Header / Mode Switcher */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#27272A] bg-[#121215] shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { setActiveTab('artifacts'); audioSynth.playKeystroke(); }}
            className={`px-2.5 py-1 rounded text-xs font-bold uppercase transition-colors ${
              activeTab === 'artifacts'
                ? 'bg-[#18181B] text-[#38BDF8] border border-[#38BDF8]/40'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            ARTIFACT LOCKER ({artifacts.length})
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('caseboard'); audioSynth.playKeystroke(); }}
            className={`px-2.5 py-1 rounded text-xs font-bold uppercase transition-colors ${
              activeTab === 'caseboard'
                ? 'bg-[#18181B] text-[#10B981] border border-[#10B981]/40'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            CASE BOARD ({facts.length} PINNED)
          </button>
        </div>

        <span className="text-xs text-[#A1A1AA]">
          Reading cost: 15-45s sim time
        </span>
      </div>

      {activeTab === 'caseboard' ? (
        /* CASE BOARD: PINNED FACTS & KNOWLEDGE GRAPH */
        <div className="flex-1 p-3 overflow-y-auto space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#27272A] pb-2">
            <span className="text-xs font-bold text-[#10B981] uppercase">
              EXTRACTED KNOWLEDGE &amp; VERIFIED FACTS
            </span>
          </div>

          {facts.length === 0 ? (
            <div className="text-center py-10 space-y-2">
              <AlertTriangle size={24} className="text-[#F59E0B] mx-auto opacity-80" />
              <p className="text-xs text-[#D4D4D8]">No facts pinned yet.</p>
              <p className="text-xs text-[#A1A1AA] max-w-sm mx-auto">
                Raw loot does not reach the Case Board automatically. Open artifacts in the Artifact Locker and click &ldquo;Pin Fact&rdquo;.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {facts.map((fact) => (
                <div key={fact.id} className="bg-[#121215] border border-[#27272A] rounded p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[#FAFAFA] font-bold text-xs truncate">{fact.label}</span>
                    <Badge variant={fact.category === 'credential' ? 'crimson' : fact.category === 'network' ? 'cyan' : 'green'} size="sm">
                      {fact.category}
                    </Badge>
                  </div>
                  <code className="text-[#38BDF8] block bg-[#09090B] p-1.5 rounded border border-[#27272A] text-xs font-mono break-all">
                    {fact.value}
                  </code>
                  <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                    <span>Host: {fact.hostId || 'workstation'}</span>
                    <span>Discovered: {new Date(fact.discoveredAt).toLocaleTimeString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* ARTIFACT LOCKER: DUAL PANE (LIST + VIEWER) */
        <div className="flex-1 flex overflow-hidden">
          {/* Left Column: Artifact List */}
          <div className="w-1/3 border-r border-[#27272A] flex flex-col bg-[#09090B]">
            {/* Filter Bar */}
            <div className="p-2 border-b border-[#27272A] space-y-1.5">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Filter evidence..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#121215] border border-[#27272A] rounded px-2 py-1 text-xs text-[#FAFAFA] placeholder-[#A1A1AA] focus:outline-none focus:border-[#38BDF8]"
                />
                <Search size={12} className="absolute right-2 top-2 text-[#A1A1AA]" />
              </div>

              <div className="flex gap-1 overflow-x-auto text-xs">
                {['all', 'scan_result', 'file_loot', 'credential', 'chat_transcript'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFilterType(t)}
                    className={`px-1.5 py-0.5 rounded capitalize whitespace-nowrap text-xs ${
                      filterType === t ? 'bg-[#38BDF8]/15 text-[#38BDF8]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    {t.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#27272A]">
              {filteredArtifacts.length === 0 ? (
                <p className="text-xs text-[#A1A1AA] italic p-4 text-center">
                  No artifacts captured yet. Run reconnaissance or harvesting commands in the terminal.
                </p>
              ) : (
                filteredArtifacts.map((item) => {
                  const isSelected = selectedItem?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleSelectArtifact(item)}
                      className={`p-2.5 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#18181B] border-l-2 border-[#38BDF8]'
                          : 'hover:bg-[#121215]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-1.5 truncate">
                          {getTypeIcon(item.type)}
                          <span className="font-bold text-xs truncate text-[#FAFAFA]">{item.title}</span>
                        </div>
                        <Badge
                          variant={item.status === 'new' ? 'amber' : item.status === 'used' ? 'green' : 'cyan'}
                          size="sm"
                        >
                          {item.status.toUpperCase()}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                        <span className="truncate">{item.sourceCommand}</span>
                        <span>{item.discoveredAtSimSeconds}s</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Artifact Viewer & Actions */}
          <div className="flex-1 flex flex-col bg-[#09090B] overflow-y-auto p-3 space-y-3">
            {selectedItem ? (
              <>
                {/* Item Header */}
                <div className="flex items-center justify-between border-b border-[#27272A] pb-2">
                  <div>
                    <h4 className="font-bold text-[#FAFAFA] text-sm flex items-center gap-2">
                      {getTypeIcon(selectedItem.type)}
                      {selectedItem.title}
                    </h4>
                    <span className="text-xs text-[#A1A1AA]">
                      Source: <code className="text-[#38BDF8]">{selectedItem.sourceCommand}</code>
                    </span>
                  </div>
                  <Badge variant={selectedItem.status === 'new' ? 'amber' : 'cyan'}>
                    {selectedItem.status.toUpperCase()}
                  </Badge>
                </div>

                {/* Guidance Hint */}
                {selectedItem.guidanceHint && (
                  <div className="bg-[#121215] border border-[#38BDF8]/40 rounded p-2.5 text-xs flex items-start gap-2">
                    <Sparkles size={14} className="text-[#38BDF8] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-[#38BDF8] block">WHAT TO LOOK FOR:</strong>
                      <span className="text-[#D4D4D8] text-xs">{selectedItem.guidanceHint}</span>
                    </div>
                  </div>
                )}

                {/* Raw Content Viewer */}
                <div className="space-y-1">
                  <span className="text-xs font-bold text-[#A1A1AA] uppercase">ARTIFACT PAYLOAD CONTENT</span>
                  <pre className="bg-[#121215] border border-[#27272A] rounded p-2.5 text-xs text-[#38BDF8] font-mono whitespace-pre-wrap break-all max-h-48 overflow-y-auto select-text">
                    {selectedItem.rawContent}
                  </pre>
                </div>

                {/* Action Feedback Banner */}
                {actionFeedback && (
                  <div
                    className={`p-2 rounded text-xs flex items-center gap-2 ${
                      actionFeedback.type === 'success'
                        ? 'bg-[#10B981]/15 border border-[#10B981] text-[#10B981]'
                        : actionFeedback.type === 'error'
                        ? 'bg-[#F43F5E]/15 border border-[#F43F5E] text-[#F43F5E]'
                        : 'bg-[#38BDF8]/15 border border-[#38BDF8] text-[#38BDF8]'
                    }`}
                  >
                    <span>{actionFeedback.message}</span>
                  </div>
                )}

                {/* Actions Toolbar */}
                <div className="bg-[#121215] border border-[#27272A] rounded p-2.5 space-y-2.5">
                  <span className="text-xs font-bold text-[#FAFAFA] uppercase block">
                    INVESTIGATION ACTIONS
                  </span>

                  {/* 1. Pin as Fact Input */}
                  <div className="space-y-1">
                    <label className="text-xs text-[#A1A1AA] block">Extract &amp; Pin Fact to Case Board:</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Paste or type text snippet (e.g. IP, username, token)..."
                        value={customSnippet}
                        onChange={(e) => setCustomSnippet(e.target.value)}
                        className="flex-1 bg-[#09090B] border border-[#27272A] rounded px-2 py-1 text-xs text-[#FAFAFA] placeholder-[#A1A1AA] focus:outline-none focus:border-[#10B981]"
                      />
                      <select
                        value={factCategory}
                        onChange={(e) => setFactCategory(e.target.value as any)}
                        className="bg-[#09090B] border border-[#27272A] rounded px-2 py-1 text-xs text-[#FAFAFA] focus:outline-none"
                      >
                        <option value="intel">Intel</option>
                        <option value="credential">Credential</option>
                        <option value="network">Network</option>
                        <option value="service">Service</option>
                      </select>
                      <Button variant="cyan" size="sm" onClick={handlePinFact}>
                        <Pin size={12} className="mr-1" />
                        PIN FACT
                      </Button>
                    </div>
                  </div>

                  {/* 2. Hash Identification & Wordlist Actions */}
                  <div className="flex gap-2 pt-1">
                    <Button variant="secondary" size="sm" onClick={handleIdentifyHash}>
                      <Hash size={12} className="mr-1" />
                      IDENTIFY HASH TYPE
                    </Button>
                    <Button variant="secondary" size="sm" onClick={handleAddToWordlist}>
                      <ListPlus size={12} className="mr-1" />
                      ADD TO WORDLIST BUILDER
                    </Button>
                  </div>

                  {/* 3. Objective Submission */}
                  <div className="pt-2 border-t border-[#27272A] space-y-1">
                    <label className="text-xs text-[#A1A1AA] block">Submit Artifact to Engagement Milestone:</label>
                    <div className="flex gap-2">
                      <select
                        value={selectedObjectiveId}
                        onChange={(e) => setSelectedObjectiveId(e.target.value)}
                        className="flex-1 bg-[#09090B] border border-[#27272A] rounded px-2 py-1 text-xs text-[#FAFAFA] focus:outline-none"
                      >
                        <option value="">Select Target Objective...</option>
                        {objectives.filter((o) => !o.isCompleted).map((o) => (
                          <option key={o.id} value={o.id}>
                            [{o.category.toUpperCase()}] {o.description} (+{o.xpReward} XP)
                          </option>
                        ))}
                      </select>
                      <Button variant="primary" size="sm" onClick={handleSubmitEvidence}>
                        <Send size={12} className="mr-1" />
                        SUBMIT EVIDENCE
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Guided Insight Question */}
                {selectedItem.insightQuestion && !selectedItem.insightQuestion.answered && (
                  <div className="bg-[#121215] border border-[#F59E0B]/40 rounded p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#F59E0B] flex items-center gap-1.5">
                        <HelpCircle size={14} />
                        TACTICAL INSIGHT QUESTION (+{selectedItem.insightQuestion.bonusXp} BONUS XP)
                      </span>
                    </div>
                    <p className="text-xs text-[#FAFAFA]">{selectedItem.insightQuestion.question}</p>
                    <div className="space-y-1.5 pt-1">
                      {selectedItem.insightQuestion.options.map((opt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleAnswerInsight(idx)}
                          className="w-full text-left p-2 rounded bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] text-xs text-[#D4D4D8] hover:text-[#FAFAFA] transition-colors"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-10 text-[#A1A1AA] text-xs">
                Select an artifact from the list to inspect contents.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
