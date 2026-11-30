// src/components/dock/presets.ts
// Educational Dual-Hat window manager layout presets (no Hacknet presets)

import type { DockviewApi } from 'dockview-react';

export interface LayoutPreset {
  id: string;
  name: string;
  description: string;
  requiresUnlocked?: string[];
  apply: (api: DockviewApi, isOp0: boolean) => void;
}

export const DOCK_PRESETS: LayoutPreset[] = [
  {
    id: 'default',
    name: 'Red Lab (Terminal + Dock)',
    description: 'Terminal (45%) on left | Network Map, Evidence Board, SOC SIEM, Command Guide & Objectives tabbed on right.',
    apply: (api) => {
      api.clear();
      api.addPanel({
        id: 'terminal',
        component: 'default',
        title: 'Terminal // TTY1',
      });
      api.addPanel({
        id: 'graph',
        component: 'default',
        title: 'Network Map',
        position: { direction: 'right', referencePanel: 'terminal' },
      });
      api.addPanel({
        id: 'loot',
        component: 'default',
        title: 'Evidence Board',
        position: { direction: 'within', referencePanel: 'graph' },
      });
      api.addPanel({
        id: 'soc',
        component: 'default',
        title: 'SOC SIEM',
        position: { direction: 'within', referencePanel: 'graph' },
      });
      api.addPanel({
        id: 'command_guide',
        component: 'default',
        title: 'Command Guide',
        position: { direction: 'within', referencePanel: 'graph' },
      });
      api.addPanel({
        id: 'briefing',
        component: 'default',
        title: 'Objectives',
        position: { direction: 'within', referencePanel: 'graph' },
      });

      // Enforce ~45% left Terminal (min 380px) / ~55% right tabbed workspace
      const termPanel = api.getPanel('terminal');
      if (termPanel && api.width > 0) {
        const leftWidth = Math.max(380, Math.round(api.width * 0.45));
        termPanel.group.api.setSize({ width: leftWidth });
      }

      const graphPanel = api.getPanel('graph');
      if (graphPanel) graphPanel.api.setActive();
      if (termPanel) termPanel.api.setActive();
    },
  },
  {
    id: 'recon',
    name: 'Network Centric',
    description: 'Wide Network Map on top | Terminal and Evidence Board split below.',
    apply: (api) => {
      api.clear();
      api.addPanel({
        id: 'graph',
        component: 'default',
        title: 'Network Map',
      });
      api.addPanel({
        id: 'terminal',
        component: 'default',
        title: 'Terminal // TTY1',
        position: { direction: 'below', referencePanel: 'graph' },
      });
      api.addPanel({
        id: 'loot',
        component: 'default',
        title: 'Evidence Board',
        position: { direction: 'right', referencePanel: 'terminal' },
      });
      api.addPanel({
        id: 'soc',
        component: 'default',
        title: 'SOC SIEM',
        position: { direction: 'within', referencePanel: 'loot' },
      });
      api.addPanel({
        id: 'command_guide',
        component: 'default',
        title: 'Command Guide',
        position: { direction: 'within', referencePanel: 'loot' },
      });
      const lootPanel = api.getPanel('loot');
      if (lootPanel) lootPanel.api.setActive();
    },
  },
  {
    id: 'pivot',
    name: 'Dual Terminal',
    description: 'TTY1 and TTY2 side-by-side on left | Network Map, Evidence Board & SOC SIEM on right.',
    apply: (api) => {
      api.clear();
      api.addPanel({
        id: 'terminal',
        component: 'default',
        title: 'Terminal // TTY1',
      });
      api.addPanel({
        id: 'terminal_2',
        component: 'default',
        title: 'Terminal // TTY2',
        position: { direction: 'right', referencePanel: 'terminal' },
        params: { instanceId: 'tty2' }
      });
      api.addPanel({
        id: 'graph',
        component: 'default',
        title: 'Network Map',
        position: { direction: 'right', referencePanel: 'terminal_2' },
      });
      api.addPanel({
        id: 'loot',
        component: 'default',
        title: 'Evidence Board',
        position: { direction: 'below', referencePanel: 'graph' },
      });
      api.addPanel({
        id: 'soc',
        component: 'default',
        title: 'SOC SIEM',
        position: { direction: 'within', referencePanel: 'loot' },
      });
      const lootPanel = api.getPanel('loot');
      if (lootPanel) lootPanel.api.setActive();
    },
  },
  {
    id: 'social',
    name: 'Social Engineering',
    description: 'Social Studio wide on top | Terminal below.',
    requiresUnlocked: ['social'],
    apply: (api, isOp0) => {
      api.clear();
      if (!isOp0) {
        api.addPanel({
          id: 'social',
          component: 'default',
          title: 'Social Studio',
        });
        api.addPanel({
          id: 'terminal',
          component: 'default',
          title: 'Terminal // TTY1',
          position: { direction: 'below', referencePanel: 'social' },
        });
      } else {
        DOCK_PRESETS[0].apply(api, isOp0);
      }
    },
  },
  {
    id: 'code',
    name: 'Code Auditor',
    description: 'Code Audit wide on left | Terminal on right.',
    requiresUnlocked: ['code_audit'],
    apply: (api, isOp0) => {
      api.clear();
      if (!isOp0) {
        api.addPanel({
          id: 'code_audit',
          component: 'default',
          title: 'Code Audit',
        });
        api.addPanel({
          id: 'terminal',
          component: 'default',
          title: 'Terminal // TTY1',
          position: { direction: 'right', referencePanel: 'code_audit' },
        });
      } else {
        DOCK_PRESETS[0].apply(api, isOp0);
      }
    },
  },
  {
    id: 'defender',
    name: 'Defender SIEM',
    description: 'SOC SIEM wide on left | Network Map on right.',
    apply: (api) => {
      api.clear();
      api.addPanel({
        id: 'soc',
        component: 'default',
        title: 'SOC SIEM',
      });
      api.addPanel({
        id: 'graph',
        component: 'default',
        title: 'Network Map',
        position: { direction: 'right', referencePanel: 'soc' },
      });
      api.addPanel({
        id: 'terminal',
        component: 'default',
        title: 'Terminal // TTY1',
        position: { direction: 'below', referencePanel: 'soc' },
      });
    },
  },
  {
    id: 'focus',
    name: 'Focus (Terminal Only)',
    description: 'Full-bleed distraction-free terminal session.',
    apply: (api) => {
      api.clear();
      api.addPanel({
        id: 'terminal',
        component: 'default',
        title: 'Terminal // TTY1',
      });
    },
  },
];
