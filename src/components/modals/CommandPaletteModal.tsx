// src/components/modals/CommandPaletteModal.tsx
// Global Command Palette & Navigation Switcher

import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Terminal,
  Shield,
  BookOpen,
  Cpu,
  Layers,
  Wrench,
  User,
  Crosshair,
  Award,
} from 'lucide-react';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';
import { TutorialEngine } from '../../engine/tutorial/tutorialEngine';

interface PaletteItem {
  id: string;
  title: string;
  category: 'Navigation' | 'Actions' | 'Lessons' | 'Help';
  shortcut?: string;
  icon: React.ReactNode;
  onExecute: () => void;
}

export const CommandPaletteModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onOpenDevDiagnostics?: () => void;
}> = ({ isOpen, onClose, onOpenDevDiagnostics }) => {
  const { setScreen, openModal } = useUIStore();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const items: PaletteItem[] = [
    // Navigation (4-Tab + Dojo/Profiles)
    {
      id: 'nav_hub',
      title: 'Go to MISSIONS (Contracts, Campaign, Municipal, Dojo)',
      category: 'Navigation',
      icon: <Crosshair size={14} className="text-[#10B981]" />,
      onExecute: () => {
        setScreen('hub');
        onClose();
      },
    },
    {
      id: 'nav_workspace',
      title: 'Go to RED LAB (Offensive CLI Workspace)',
      category: 'Navigation',
      icon: <Terminal size={14} className="text-[#F43F5E]" />,
      onExecute: () => {
        setScreen('workspace');
        onClose();
      },
    },
    {
      id: 'nav_defense',
      title: 'Go to BLUE LAB (Defensive SIEM & IR CLI)',
      category: 'Navigation',
      icon: <Shield size={14} className="text-[#38BDF8]" />,
      onExecute: () => {
        setScreen('defense');
        onClose();
      },
    },
    {
      id: 'nav_bazaar',
      title: 'Go to RIG & SKILLS (Hardware Tiers & Skill Tree)',
      category: 'Navigation',
      icon: <Cpu size={14} className="text-[#10B981]" />,
      onExecute: () => {
        setScreen('bazaar');
        onClose();
      },
    },
    {
      id: 'nav_dojo',
      title: 'Go to Fundamentals Dojo (Practice Range)',
      category: 'Navigation',
      icon: <Award size={14} className="text-[#10B981]" />,
      onExecute: () => {
        setScreen('dojo');
        onClose();
      },
    },
    {
      id: 'nav_profiles',
      title: 'Switch Operator Profile',
      category: 'Navigation',
      icon: <User size={14} className="text-[#D4D4D8]" />,
      onExecute: () => {
        setScreen('profile_select');
        onClose();
      },
    },

    // Actions
    {
      id: 'act_codex',
      title: 'Open Field Manual & MITRE ATT&CK Codex',
      category: 'Actions',
      shortcut: '?',
      icon: <BookOpen size={14} className="text-[#38BDF8]" />,
      onExecute: () => {
        openModal('codex');
        onClose();
      },
    },
    {
      id: 'act_safety',
      title: 'Open Rules of Engagement & Safety Notice',
      category: 'Actions',
      icon: <Shield size={14} className="text-[#10B981]" />,
      onExecute: () => {
        openModal('safety');
        onClose();
      },
    },
    {
      id: 'act_about',
      title: 'About GRIDSHIELD // OS (Architecture & Privacy)',
      category: 'Actions',
      icon: <BookOpen size={14} className="text-[#38BDF8]" />,
      onExecute: () => {
        openModal('about');
        onClose();
      },
    },
    {
      id: 'act_dev',
      title: 'Open Developer Diagnostics & Analytics',
      category: 'Actions',
      shortcut: 'Ctrl+Shift+D',
      icon: <Wrench size={14} className="text-[#F43F5E]" />,
      onExecute: () => {
        onOpenDevDiagnostics?.();
        onClose();
      },
    },

    // Lessons
    ...TutorialEngine.getAllLessons().map((lesson, idx) => ({
      id: `lesson_${lesson.id}`,
      title: `Lesson #${idx + 1}: ${lesson.title} — "${lesson.goalPlain}"`,
      category: 'Lessons' as const,
      icon: <Layers size={14} className="text-[#D4D4D8]" />,
      onExecute: () => {
        TutorialEngine.setLessonIndex(idx);
        setScreen('workspace');
        onClose();
      },
    })),
  ];

  const filteredItems = items.filter((item) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return item.title.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
  });

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < filteredItems.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : filteredItems.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        audioSynth.playCommandSubmit();
        filteredItems[selectedIndex].onExecute();
      }
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 p-4 bg-[#09090B]/85 backdrop-blur-sm font-mono select-none">
      <div className="w-full max-w-xl bg-[#121215] border border-[#27272A] rounded-md overflow-hidden flex flex-col text-xs">
        <div className="h-11 bg-[#18181B] border-b border-[#27272A] px-4 flex items-center gap-3 shrink-0">
          <Search size={15} className="text-[#10B981]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a screen, command, or lesson to jump..."
            className="flex-1 bg-transparent text-sm text-[#FAFAFA] placeholder:text-[#A1A1AA] focus:outline-none"
          />
          <kbd className="px-2 py-0.5 rounded-sm bg-[#121215] border border-[#27272A] text-xs text-[#A1A1AA]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filteredItems.length === 0 ? (
            <div className="p-6 text-center text-[#A1A1AA]">
              No matches found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = selectedIndex === idx;
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    audioSynth.playCommandSubmit();
                    item.onExecute();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`px-3 py-2 rounded-sm flex items-center justify-between cursor-pointer transition-colors border ${
                    isSelected
                      ? 'bg-[#18181B] text-[#FAFAFA] border-[#10B981]/60'
                      : 'text-[#D4D4D8] border-transparent hover:bg-[#18181B]/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.icon}
                    <span className="font-semibold truncate">{item.title}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-[#A1A1AA] uppercase">{item.category}</span>
                    {item.shortcut && (
                      <kbd className="px-1.5 py-0.5 rounded-sm bg-[#09090B] border border-[#27272A] text-xs text-[#38BDF8]">
                        {item.shortcut}
                      </kbd>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="h-8 bg-[#09090B] border-t border-[#27272A] px-3 flex items-center justify-between text-xs text-[#A1A1AA] shrink-0">
          <span>Navigate with ↑ ↓ and press Enter</span>
          <span>GRIDSHIELD // OS QUICK-NAV</span>
        </div>
      </div>
    </div>
  );
};
