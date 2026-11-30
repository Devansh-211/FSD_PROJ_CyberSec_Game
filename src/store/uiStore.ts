// src/store/uiStore.ts
// Zustand store for UI navigation, modals, CRT toggle, and notifications

import { create } from 'zustand';
import type { ScreenState } from '../engine/types';

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  timestamp: number;
}

interface UIState {
  currentScreen: ScreenState;
  crtEnabled: boolean;
  scanlineIntensity: number;
  activeModal: 'safety' | 'settings' | 'new_profile' | 'export_import' | 'codex' | 'about' | null;
  activeWorkspaceTab: 'terminal' | 'network' | 'loot' | 'soc' | 'briefing' | 'code_audit' | 'social';
  toasts: ToastItem[];

  // Actions
  setScreen: (screen: ScreenState) => void;
  toggleCRT: () => void;
  setScanlineIntensity: (val: number) => void;
  openModal: (modal: 'safety' | 'settings' | 'new_profile' | 'export_import' | 'codex' | 'about') => void;
  closeModal: () => void;
  setWorkspaceTab: (tab: 'terminal' | 'network' | 'loot' | 'soc' | 'briefing' | 'code_audit' | 'social') => void;
  addToast: (title: string, message: string, type?: ToastItem['type']) => void;
  removeToast: (id: string) => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  currentScreen: 'login',
  crtEnabled: false,
  scanlineIntensity: 0.4,
  activeModal: null,
  activeWorkspaceTab: 'terminal',
  toasts: [],

  setScreen: (screen) => {
    // Synchronize with browser history for working Back/Forward buttons (C3.3)
    if (typeof window !== 'undefined') {
      const pathMap: Record<ScreenState, string> = {
        landing: '/',
        title: '/title',
        profile_select: '/profiles',
        login: '/login',
        admin: '/admin',
        hub: '/hub',
        workspace: '/workspace',
        defense: '/defense',
        debrief: '/debrief',
        dojo: '/hub/dojo',
        campaign: '/campaign',
        bazaar: '/hub/bazaar',
        it_admin: '/hub/it_admin'
      };
      const targetPath = pathMap[screen] || '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ screen }, '', targetPath);
      }
    }
    set({ currentScreen: screen });
  },
  toggleCRT: () => set(state => ({ crtEnabled: !state.crtEnabled })),
  setScanlineIntensity: (val) => set({ scanlineIntensity: val }),
  openModal: (modal) => set({ activeModal: modal }),
  closeModal: () => set({ activeModal: null }),
  setWorkspaceTab: (tab) => set({ activeWorkspaceTab: tab }),

  addToast: (title, message, type = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newToast: ToastItem = { id, title, message, type, timestamp: Date.now() };
    set(state => {
      const trimmed = state.toasts.slice(-1);
      return { toasts: [...trimmed, newToast] };
    });

    // Auto dismiss after 3 seconds
    setTimeout(() => {
      get().removeToast(id);
    }, 3000);
  },

  removeToast: (id) => {
    set(state => ({ toasts: state.toasts.filter(t => t.id !== id) }));
  },
}));
