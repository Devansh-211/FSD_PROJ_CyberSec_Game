// src/components/help/HelpBotWidget.tsx
// Commercial-Style Floating Support Bot for Terminal Commands & Interactive Guidance
// Features: Bring-Your-Own-Key (Groq, Gemini, ChatGPT, Claude) + Instant Offline Fallback

import React, { useState, useRef, useEffect } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Settings,
  Bot,
  User,
  Sparkles,
  ExternalLink,
  ChevronDown,
  Terminal,
  HelpCircle,
  Key,
  ShieldCheck,
  RefreshCw,
  Copy,
  Check,
} from 'lucide-react';
import { useHelpBotStore } from '../../store/helpBotStore';
import { useGameStore } from '../../store/gameStore';
import { audioSynth } from '../../engine/audio';
import { PROVIDER_CONFIGS, LLMProvider } from '../../engine/ai/llmClient';

export const HelpBotWidget: React.FC = () => {
  const {
    isOpen,
    isSettingsOpen,
    activeProvider,
    apiKeys,
    messages,
    isThinking,
    lastExecutedCommand,
    recommendedCommand,
    toggleOpen,
    setOpen,
    toggleSettings,
    setProvider,
    setApiKey,
    sendMessage,
    clearHistory,
  } = useHelpBotStore();

  const { activeOperation } = useGameStore();

  const [inputVal, setInputVal] = useState<string>('');
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll messages
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isThinking]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal.trim() || isThinking) return;
    audioSynth.playKeystroke();
    const query = inputVal.trim();
    setInputVal('');
    sendMessage(query, {
      missionTitle: activeOperation?.title,
      targetIp: activeOperation?.hosts[activeOperation.activeHostId]?.ip,
    });
  };

  const handleQuickPrompt = (promptText: string) => {
    audioSynth.playKeystroke();
    sendMessage(promptText, {
      missionTitle: activeOperation?.title,
      targetIp: activeOperation?.hosts[activeOperation.activeHostId]?.ip,
    });
  };

  const handleCopyCommand = (cmd: string) => {
    audioSynth.playKeystroke();
    navigator.clipboard.writeText(cmd);
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd(null), 2000);
  };

  const activeConf = PROVIDER_CONFIGS[activeProvider];
  const hasKey = Boolean(apiKeys[activeProvider]);

  return (
    <div className="fixed bottom-4 right-4 z-50 font-mono text-xs select-none">
      {/* Floating Trigger Button */}
      {!isOpen && (
        <button
          onClick={() => {
            audioSynth.playCommandSubmit();
            toggleOpen();
          }}
          className="group relative flex items-center gap-2.5 px-3.5 py-2.5 rounded-full bg-[#121215] hover:bg-[#18181B] border border-[#10B981]/50 hover:border-[#10B981] text-[#FAFAFA] shadow-2xl transition-all duration-200 hover:scale-105"
          title="Open Tactical Assistant (Commands & Questions)"
        >
          <div className="relative">
            <Bot size={17} className="text-[#10B981]" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#10B981] animate-ping" />
          </div>
          <span className="font-bold tracking-wider uppercase text-[11px] text-[#FAFAFA]">
            TACTICAL AI <span className="text-[#10B981]">//</span> HELP
          </span>
          {recommendedCommand && (
            <span className="hidden sm:inline px-1.5 py-0.5 rounded text-[9px] bg-[#10B981]/20 text-[#10B981] font-semibold border border-[#10B981]/40">
              NEXT: {recommendedCommand.split(' ')[0]}
            </span>
          )}
        </button>
      )}

      {/* Popout Chat Window */}
      {isOpen && (
        <div className="w-[360px] sm:w-[410px] h-[520px] max-h-[85vh] bg-[#121215] border border-[#27272A] rounded-lg shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header */}
          <div className="px-3.5 py-2.5 bg-[#18181B] border-b border-[#27272A] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-[#10B981]">
                <Bot size={13} />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-[11px] text-[#FAFAFA] uppercase tracking-wider flex items-center gap-1.5">
                  TACTICAL ASSISTANT
                  <span
                    className={`px-1 py-0.2 rounded text-[9px] font-semibold uppercase ${
                      hasKey
                        ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40'
                        : 'bg-[#A1A1AA]/15 text-[#A1A1AA] border border-[#A1A1AA]/30'
                    }`}
                  >
                    {hasKey ? activeProvider : 'OFFLINE MODE'}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  audioSynth.playKeystroke();
                  toggleSettings();
                }}
                className={`p-1.5 rounded transition-colors ${
                  isSettingsOpen
                    ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#27272A]'
                }`}
                title="Model & API Key Settings"
              >
                <Settings size={14} />
              </button>
              <button
                onClick={() => {
                  audioSynth.playKeystroke();
                  clearHistory();
                }}
                className="p-1.5 rounded text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#27272A] transition-colors"
                title="Reset Chat History"
              >
                <RefreshCw size={13} />
              </button>
              <button
                onClick={() => {
                  audioSynth.playKeystroke();
                  setOpen(false);
                }}
                className="p-1.5 rounded text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#27272A] transition-colors"
                title="Minimize Panel"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Settings Drawer (When Cog is toggled) */}
          {isSettingsOpen && (
            <div className="p-3 bg-[#09090B] border-b border-[#27272A] space-y-2.5 shrink-0 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase text-[#FAFAFA] flex items-center gap-1.5">
                  <Key size={12} className="text-[#38BDF8]" />
                  SELECT AI PROVIDER (BYOK)
                </span>
                <span className="text-[10px] text-[#A1A1AA]">Keys stored locally in browser</span>
              </div>

              {/* Provider Selection Tabs */}
              <div className="grid grid-cols-4 gap-1">
                {(['groq', 'gemini', 'openai', 'anthropic'] as LLMProvider[]).map((prov) => {
                  const conf = PROVIDER_CONFIGS[prov];
                  const hasProvKey = Boolean(apiKeys[prov]);
                  const isSel = activeProvider === prov;
                  return (
                    <button
                      key={prov}
                      onClick={() => {
                        audioSynth.playKeystroke();
                        setProvider(prov);
                      }}
                      className={`py-1.5 px-1 rounded text-center font-bold truncate transition-colors border ${
                        isSel
                          ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#38BDF8]'
                          : 'bg-[#121215] border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA]'
                      }`}
                      title={conf.name}
                    >
                      {prov.toUpperCase()}
                      {hasProvKey && <span className="ml-1 text-[#10B981]">●</span>}
                    </button>
                  );
                })}
              </div>

              {/* API Key Input */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#A1A1AA] font-semibold">{activeConf.name} API Key</span>
                  <a
                    href={activeConf.keyDocUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#38BDF8] hover:underline flex items-center gap-0.5"
                  >
                    <span>Get Key</span>
                    <ExternalLink size={9} />
                  </a>
                </div>
                <input
                  type="password"
                  value={apiKeys[activeProvider] || ''}
                  onChange={(e) => setApiKey(activeProvider, e.target.value)}
                  placeholder={activeConf.keyPlaceholder}
                  className="w-full bg-[#18181B] border border-[#27272A] focus:border-[#38BDF8] rounded px-2 py-1.5 text-xs text-[#FAFAFA] focus:outline-none"
                />
              </div>

              <div className="text-[10px] text-[#A1A1AA] flex items-center gap-1">
                <ShieldCheck size={11} className="text-[#10B981]" />
                <span>If left empty, requests automatically use the offline built-in knowledge engine.</span>
              </div>
            </div>
          )}

          {/* Quick Context Strip */}
          <div className="px-3 py-1.5 bg-[#141418] border-b border-[#27272A] flex items-center justify-between text-[10px] text-[#A1A1AA] shrink-0">
            <div className="flex items-center gap-1.5 truncate max-w-[210px]">
              <Terminal size={11} className="text-[#10B981] shrink-0" />
              <span className="truncate">
                Last: <strong className="text-[#FAFAFA]">{lastExecutedCommand || 'None'}</strong>
              </span>
            </div>
            {recommendedCommand && (
              <button
                onClick={() => handleCopyCommand(recommendedCommand)}
                className="flex items-center gap-1 text-[#38BDF8] hover:underline shrink-0"
                title="Copy recommended command"
              >
                <span>Rec: {recommendedCommand.split(' ')[0]}</span>
                {copiedCmd === recommendedCommand ? <Check size={10} /> : <Copy size={10} />}
              </button>
            )}
          </div>

          {/* Chat Messages Scroll Viewport */}
          <div className="flex-1 p-3 overflow-y-auto space-y-3 font-mono text-[11px] leading-relaxed select-text">
            {messages.map((msg) => {
              const isBot = msg.sender === 'bot';
              return (
                <div
                  key={msg.id}
                  className={`flex gap-2 ${isBot ? 'items-start' : 'items-start flex-row-reverse'}`}
                >
                  <div
                    className={`w-5 h-5 rounded-sm flex items-center justify-center shrink-0 mt-0.5 ${
                      isBot
                        ? 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30'
                        : 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30'
                    }`}
                  >
                    {isBot ? <Bot size={12} /> : <User size={12} />}
                  </div>

                  <div
                    className={`max-w-[85%] rounded p-2.5 ${
                      isBot
                        ? 'bg-[#18181B] border border-[#27272A] text-[#D4D4D8]'
                        : 'bg-[#10B981]/15 border border-[#10B981]/40 text-[#FAFAFA]'
                    }`}
                  >
                    <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>

                    {/* Action pill if command recommendation is attached */}
                    {isBot && msg.suggestedCommand && (
                      <div className="mt-2 pt-1.5 border-t border-[#27272A] flex items-center justify-between text-[10px]">
                        <span className="text-[#A1A1AA]">Suggested:</span>
                        <button
                          onClick={() => handleCopyCommand(msg.suggestedCommand!)}
                          className="px-2 py-0.5 rounded bg-[#09090B] border border-[#27272A] hover:border-[#38BDF8] text-[#38BDF8] flex items-center gap-1 transition-colors"
                        >
                          <code>{msg.suggestedCommand}</code>
                          {copiedCmd === msg.suggestedCommand ? <Check size={9} /> : <Copy size={9} />}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {isThinking && (
              <div className="flex gap-2 items-center text-[#10B981] text-xs py-1">
                <Bot size={12} className="animate-spin" />
                <span className="animate-pulse">Consulting tactical knowledge base...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Suggested Quick Prompt Chips */}
          <div className="px-2.5 py-1.5 bg-[#09090B] border-t border-[#27272A] flex items-center gap-1.5 overflow-x-auto shrink-0 scrollbar-none">
            {lastExecutedCommand && (
              <button
                onClick={() => handleQuickPrompt(`What does "${lastExecutedCommand.split(' ')[0]}" do?`)}
                className="px-2 py-1 rounded bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] text-[10px] text-[#A1A1AA] hover:text-[#FAFAFA] whitespace-nowrap transition-colors"
              >
                Explain "{lastExecutedCommand.split(' ')[0]}"
              </button>
            )}
            <button
              onClick={() => handleQuickPrompt('What should I run next?')}
              className="px-2 py-1 rounded bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] text-[10px] text-[#10B981] hover:text-[#FAFAFA] whitespace-nowrap transition-colors"
            >
              🎯 Next Command?
            </button>
            <button
              onClick={() => handleQuickPrompt('How does sudo -l work?')}
              className="px-2 py-1 rounded bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] text-[10px] text-[#A1A1AA] hover:text-[#FAFAFA] whitespace-nowrap transition-colors"
            >
              How does sudo -l work?
            </button>
            <button
              onClick={() => handleQuickPrompt('How does hashcat work?')}
              className="px-2 py-1 rounded bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] text-[10px] text-[#A1A1AA] hover:text-[#FAFAFA] whitespace-nowrap transition-colors"
            >
              Hashcat guide
            </button>
          </div>

          {/* Input Footer */}
          <form
            onSubmit={handleSend}
            className="p-2.5 bg-[#18181B] border-t border-[#27272A] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="Ask about a command or mission objective..."
              className="flex-1 bg-[#09090B] border border-[#27272A] focus:border-[#10B981] rounded px-2.5 py-1.5 text-xs text-[#FAFAFA] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!inputVal.trim() || isThinking}
              className="p-2 rounded bg-[#10B981] hover:bg-[#059669] disabled:opacity-40 text-[#09090B] transition-colors"
              title="Send Message"
            >
              <Send size={13} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
