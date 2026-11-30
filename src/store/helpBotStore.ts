// src/store/helpBotStore.ts
// Store for the persistent floating Help Bot widget & recent command tracking

import { create } from 'zustand';
import {
  LLMProvider,
  LLMMessage,
  getActiveProvider,
  setActiveProvider,
  getStoredKey,
  setStoredKey,
  sendChatMessage,
} from '../engine/ai/llmClient';
import { generateOfflineAnswer, COMMAND_DOCS } from '../engine/ai/fallbackKnowledge';
import { eventBus } from '../engine/eventBus';

export interface HelpBotMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: number;
  providerUsed?: LLMProvider | 'offline';
  suggestedCommand?: string;
}

interface HelpBotState {
  isOpen: boolean;
  isSettingsOpen: boolean;
  activeProvider: LLMProvider;
  apiKeys: Record<LLMProvider, string>;
  messages: HelpBotMessage[];
  isThinking: boolean;

  // Context awareness
  lastExecutedCommand: string | null;
  recommendedCommand: string | null;

  // Actions
  toggleOpen: () => void;
  setOpen: (open: boolean) => void;
  toggleSettings: () => void;
  setProvider: (provider: LLMProvider) => void;
  setApiKey: (provider: LLMProvider, key: string) => void;
  setLastExecutedCommand: (cmd: string) => void;
  setRecommendedCommand: (cmd: string) => void;
  sendMessage: (query: string, context?: { missionTitle?: string; targetIp?: string }) => Promise<void>;
  clearHistory: () => void;
}

const DEFAULT_WELCOME_MESSAGE: HelpBotMessage = {
  id: 'welcome',
  sender: 'bot',
  text:
    'Greetings Operator! I am your tactical field assistant. Ask me questions about terminal commands, OpSec heat, or your next objective. You can bring your own key (Groq, Gemini, ChatGPT, or Claude) or use built-in offline guidance.',
  timestamp: Date.now(),
  providerUsed: 'offline',
  suggestedCommand: 'nmap -sV 10.0.1.25',
};

export const useHelpBotStore = create<HelpBotState>((set, get) => ({
  isOpen: false,
  isSettingsOpen: false,
  activeProvider: getActiveProvider(),
  apiKeys: {
    groq: getStoredKey('groq'),
    gemini: getStoredKey('gemini'),
    openai: getStoredKey('openai'),
    anthropic: getStoredKey('anthropic'),
  },
  messages: [DEFAULT_WELCOME_MESSAGE],
  isThinking: false,
  lastExecutedCommand: null,
  recommendedCommand: 'nmap -sV 10.0.1.25',

  toggleOpen: () => set((state) => ({ isOpen: !state.isOpen })),
  setOpen: (open) => set({ isOpen: open }),
  toggleSettings: () => set((state) => ({ isSettingsOpen: !state.isSettingsOpen })),

  setProvider: (provider) => {
    setActiveProvider(provider);
    set({ activeProvider: provider });
  },

  setApiKey: (provider, key) => {
    setStoredKey(provider, key);
    set((state) => ({
      apiKeys: { ...state.apiKeys, [provider]: key.trim() },
    }));
  },

  setLastExecutedCommand: (cmd) => set({ lastExecutedCommand: cmd }),
  setRecommendedCommand: (cmd) => set({ recommendedCommand: cmd }),

  sendMessage: async (query, context) => {
    const text = query.trim();
    if (!text) return;

    const userMsg: HelpBotMessage = {
      id: `msg_u_${Date.now()}`,
      sender: 'user',
      text,
      timestamp: Date.now(),
    };

    set((state) => ({
      messages: [...state.messages, userMsg],
      isThinking: true,
    }));

    const { activeProvider, apiKeys, lastExecutedCommand, recommendedCommand } = get();
    const currentKey = apiKeys[activeProvider];

    // If no key configured, immediately use offline fallback engine
    if (!currentKey) {
      const offlineReply = generateOfflineAnswer(text, {
        lastExecutedCommand: lastExecutedCommand || undefined,
        recommendedCommand: recommendedCommand || undefined,
        activeMissionTitle: context?.missionTitle,
        activeHostIp: context?.targetIp,
      });

      const botMsg: HelpBotMessage = {
        id: `msg_b_${Date.now()}`,
        sender: 'bot',
        text: offlineReply,
        timestamp: Date.now(),
        providerUsed: 'offline',
        suggestedCommand: recommendedCommand || undefined,
      };

      set((state) => ({
        messages: [...state.messages, botMsg],
        isThinking: false,
      }));
      return;
    }

    // Prepare system prompt for live LLM
    const systemPrompt = `You are the GRIDSHIELD // OS Tactical Operations Assistant.
You are embedded in a high-contrast educational cybersecurity simulation environment.
Your purpose:
1. Answer player questions about Linux / Red Team / Blue Team terminal commands (nmap, curl, sudo, ssh, hashcat, crack, find, whoami, grep, soc, etc.).
2. Help users understand cybersecurity concepts, syntax flags, OpSec noise ratings, and safe practice.
3. Keep answers concise, actionable, and formatted in markdown.
4. Current Simulation Context:
   - Target Host: ${context?.targetIp || '10.0.1.25'}
   - Active Mission: ${context?.missionTitle || 'Operation First Light'}
   - Last command executed by player: "${lastExecutedCommand || 'None yet'}"
   - Recommended next command: "${recommendedCommand || 'nmap -sV 10.0.1.25'}"
If the user asks "what should I run?" or "what did I just run?", directly reference the context commands above and explain their purpose.`;

    const chatHistory: LLMMessage[] = get().messages.slice(-8).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text,
    }));

    const response = await sendChatMessage(chatHistory, systemPrompt, activeProvider, currentKey);

    if (response.error) {
      // If LLM fails (bad key, network timeout), gracefully fall back to offline engine with an advisory note
      const fallbackReply = generateOfflineAnswer(text, {
        lastExecutedCommand: lastExecutedCommand || undefined,
        recommendedCommand: recommendedCommand || undefined,
        activeMissionTitle: context?.missionTitle,
        activeHostIp: context?.targetIp,
      });

      const botMsg: HelpBotMessage = {
        id: `msg_b_${Date.now()}`,
        sender: 'bot',
        text: `⚠️ *[Notice: ${response.error}]*\n\nFalling back to local knowledge base:\n\n${fallbackReply}`,
        timestamp: Date.now(),
        providerUsed: 'offline',
        suggestedCommand: recommendedCommand || undefined,
      };

      set((state) => ({
        messages: [...state.messages, botMsg],
        isThinking: false,
      }));
    } else {
      const botMsg: HelpBotMessage = {
        id: `msg_b_${Date.now()}`,
        sender: 'bot',
        text: response.text,
        timestamp: Date.now(),
        providerUsed: activeProvider,
        suggestedCommand: recommendedCommand || undefined,
      };

      set((state) => ({
        messages: [...state.messages, botMsg],
        isThinking: false,
      }));
    }
  },

  clearHistory: () => {
    set({ messages: [DEFAULT_WELCOME_MESSAGE] });
  },
}));

// Listen to terminal commands executed anywhere across the application
if (typeof window !== 'undefined') {
  eventBus.on('COMMAND_EXECUTED', (ev) => {
    if (ev.command) {
      useHelpBotStore.getState().setLastExecutedCommand(ev.command);
    }
  });
}
