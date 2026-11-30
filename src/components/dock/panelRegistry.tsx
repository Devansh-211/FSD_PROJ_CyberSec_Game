// src/components/dock/panelRegistry.tsx
// Data-driven registry for all dockable panels in GRIDSHIELD // OS

import type { OperationState } from '../../engine/types';

export interface PanelRegistryItem {
  id: string;
  title: string;
  iconName: string;
  isUnlocked: (operation: OperationState, isOp0: boolean) => boolean;
  lockHint?: string;
  minWidth: number;
  minHeight: number;
  singleton: boolean;
  keepAlive: boolean;
}

export const PANEL_REGISTRY: PanelRegistryItem[] = [
  {
    id: 'terminal',
    title: 'Terminal',
    iconName: 'Terminal',
    isUnlocked: () => true,
    minWidth: 380,
    minHeight: 200,
    singleton: false,
    keepAlive: true,
  },
  {
    id: 'graph',
    title: 'Network Map',
    iconName: 'Network',
    isUnlocked: () => true,
    minWidth: 320,
    minHeight: 240,
    singleton: true,
    keepAlive: true,
  },
  {
    id: 'inspector',
    title: 'Node Inspector',
    iconName: 'Info',
    isUnlocked: () => true,
    minWidth: 260,
    minHeight: 180,
    singleton: true,
    keepAlive: true,
  },
  {
    id: 'loot',
    title: 'Evidence Board',
    iconName: 'Database',
    isUnlocked: () => true,
    minWidth: 280,
    minHeight: 200,
    singleton: true,
    keepAlive: true,
  },
  {
    id: 'knowns_needs',
    title: 'Knowns / Needs',
    iconName: 'ListChecks',
    isUnlocked: () => true,
    minWidth: 280,
    minHeight: 200,
    singleton: true,
    keepAlive: true,
  },
  {
    id: 'soc',
    title: 'SOC SIEM',
    iconName: 'ShieldAlert',
    isUnlocked: () => true,
    minWidth: 280,
    minHeight: 200,
    singleton: true,
    keepAlive: true,
  },
  {
    id: 'jobs',
    title: 'Compute Jobs',
    iconName: 'Cpu',
    isUnlocked: () => true,
    minWidth: 280,
    minHeight: 200,
    singleton: true,
    keepAlive: true,
  },
  {
    id: 'web_proxy',
    title: 'Web Proxy',
    iconName: 'Globe',
    isUnlocked: () => true,
    minWidth: 280,
    minHeight: 200,
    singleton: true,
    keepAlive: true,
  },
  {
    id: 'social',
    title: 'Social Studio',
    iconName: 'Mail',
    isUnlocked: (_op, isOp0) => !isOp0,
    lockHint: 'Unlocks after completing Operation 0 tutorial',
    minWidth: 320,
    minHeight: 240,
    singleton: true,
    keepAlive: true,
  },
  {
    id: 'code_audit',
    title: 'Code Audit',
    iconName: 'Code',
    isUnlocked: (_op, isOp0) => !isOp0,
    lockHint: 'Unlocks after completing Operation 0 tutorial',
    minWidth: 320,
    minHeight: 240,
    singleton: true,
    keepAlive: true,
  },
  {
    id: 'briefing',
    title: 'Objectives',
    iconName: 'FileText',
    isUnlocked: () => true,
    minWidth: 280,
    minHeight: 200,
    singleton: true,
    keepAlive: true,
  },
  {
    id: 'command_guide',
    title: 'Command Guide',
    iconName: 'Layers',
    isUnlocked: () => true,
    minWidth: 280,
    minHeight: 200,
    singleton: true,
    keepAlive: true,
  },
  {
    id: 'codex',
    title: 'Security Codex',
    iconName: 'BookOpen',
    isUnlocked: () => true,
    minWidth: 280,
    minHeight: 200,
    singleton: true,
    keepAlive: true,
  },
  {
    id: 'notes',
    title: 'Operator Notes',
    iconName: 'StickyNote',
    isUnlocked: () => true,
    minWidth: 280,
    minHeight: 200,
    singleton: true,
    keepAlive: true,
  },
];
