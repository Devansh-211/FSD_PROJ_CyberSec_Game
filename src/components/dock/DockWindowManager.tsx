// src/components/dock/DockWindowManager.tsx
// Educational Dockview window manager for Red Lab workspace

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  DockviewReact,
  DockviewReadyEvent,
  DockviewApi,
  IDockviewPanelProps,
  IDockviewPanelHeaderProps
} from 'dockview-react';
import 'dockview-react/dist/styles/dockview.css';

import { Plus, ExternalLink } from 'lucide-react';
import { PANEL_REGISTRY, PanelRegistryItem } from './panelRegistry';
import { DOCK_PRESETS, LayoutPreset } from './presets';
import { WindowMenu } from './WindowMenu';
import { TabContextMenu } from './TabContextMenu';
import { PopoutPortal } from './PopoutPortal';
import { TerminalPane } from './panels/TerminalPane';
import { SOCPane } from './panels/SOCPane';
import {
  GraphPane,
  EvidencePane,
  KnownsNeedsPane,
  ObjectivesPane,
  WebProxyPane,
  NotesPane,
  CodexPane,
  MentorPane,
  InspectorPane
} from './panels/AuxPanels';
import { JobsPane } from './panels/JobsPane';
import { CodeAuditorSuite } from '../suites/CodeAuditorSuite';
import { SocialStudioSuite } from '../suites/SocialStudioSuite';
import { CommandGuidePanel } from '../workspace/CommandGuidePanel';
import { EmptyState } from '../ui/EmptyState';
import { useGameStore } from '../../store/gameStore';
import { useProfileStore } from '../../store/profileStore';
import { useRigStore } from '../../store/rigStore';
import { useUIStore } from '../../store/uiStore';
import { audioSynth } from '../../engine/audio';
import { db } from '../../db/database';
import { getActiveCapabilities } from '../../engine/modifiers/capabilities';

const LEGACY_HACKNET_PANEL_IDS = new Set([
  'display',
  'target_display',
  'ram',
  'memory',
  'trace',
  'trace_tracker',
  'mail',
  'email',
]);

function containsLegacyHacknetPanels(layoutJSON: any): boolean {
  if (!layoutJSON || typeof layoutJSON !== 'object') return false;
  if (layoutJSON.panels && typeof layoutJSON.panels === 'object') {
    for (const panelId of Object.keys(layoutJSON.panels)) {
      if (LEGACY_HACKNET_PANEL_IDS.has(panelId)) return true;
    }
  }
  const serialized = JSON.stringify(layoutJSON);
  for (const legacyId of LEGACY_HACKNET_PANEL_IDS) {
    if (serialized.includes(`"${legacyId}"`)) return true;
  }
  return false;
}

interface DockWindowManagerProps {
  activeSuiteRoute?: string;
}

export const DockWindowManager: React.FC<DockWindowManagerProps> = ({
  activeSuiteRoute
}) => {
  const { activeOperation } = useGameStore();
  const { currentProfile } = useProfileStore();
  const { addToast, activeWorkspaceTab } = useUIStore();

  const [api, setApi] = useState<DockviewApi | null>(null);
  const [windowMenuOpen, setWindowMenuOpen] = useState(false);
  const [popoutPanels, setPopoutPanels] = useState<Record<string, boolean>>({});
  const [activePanels, setActivePanels] = useState<Set<string>>(new Set(['terminal', 'graph', 'loot', 'soc', 'command_guide']));
  const [isMaximized, setIsMaximized] = useState(false);
  const [windowWidth, setWindowWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1440);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; panelId: string } | null>(null);
  const [mobileTab, setMobileTab] = useState<'terminal' | 'graph' | 'loot' | 'soc' | 'command_guide'>('terminal');

  const isOp0 = activeOperation?.title.includes('First Light') || activeOperation?.difficulty === 1;

  const caps = getActiveCapabilities();
  const maxSessions = caps.maxSessions || 1;
  const currentSessions = api ? api.panels.filter(p => p.id.startsWith('terminal')).length : 1;

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Panel Component Factory (strictly non-executing guidance & inspection panels)
  const renderPanelContent = useCallback((panelId: string, params?: any) => {
    if (!activeOperation) return null;

    if (panelId.startsWith('terminal')) {
      return (
        <TerminalPane
          instanceId={params?.instanceId || panelId}
          hostId={params?.hostId}
        />
      );
    }

    switch (panelId) {
      case 'graph':
      case 'topology':
        return <GraphPane />;
      case 'loot':
      case 'evidence':
      case 'case_board':
        return <EvidencePane />;
      case 'knowns_needs':
        return <KnownsNeedsPane />;
      case 'soc':
      case 'siem':
        return <SOCPane />;
      case 'jobs':
        return <JobsPane />;
      case 'web_proxy':
        return <WebProxyPane />;
      case 'social':
        return !isOp0 ? <SocialStudioSuite /> : <EmptyState title="SUITE LOCKED" description="Social Studio unlocks after Operation 0 tutorial." />;
      case 'code_audit':
        return !isOp0 ? <CodeAuditorSuite /> : <EmptyState title="SUITE LOCKED" description="Code Audit unlocks after Operation 0 tutorial." />;
      case 'briefing':
      case 'objectives':
        return <ObjectivesPane />;
      case 'command_guide':
        return <CommandGuidePanel />;
      case 'codex':
        return <CodexPane />;
      case 'inspector':
      case 'node_inspector':
        return <InspectorPane />;
      case 'mentor':
        return <MentorPane />;
      case 'notes':
        return <NotesPane />;
      default:
        return <EmptyState description="Panel content not found." />;
    }
  }, [activeOperation, isOp0]);

  const popoutPanel = useCallback((panelId: string) => {
    if (!api) return;
    const panel = api.getPanel(panelId);
    if (!panel) return;
    setPopoutPanels(prev => ({ ...prev, [panelId]: true }));
    panel.api.close();
  }, [api]);

  // Tab Header with context menu & double-click maximize
  const tabHeaderComponent = useCallback((props: IDockviewPanelHeaderProps) => {
    return (
      <div
        className="flex items-center justify-between w-full h-full px-2 cursor-pointer select-none group"
        onContextMenu={(e) => {
          e.preventDefault();
          setContextMenu({ x: e.clientX, y: e.clientY, panelId: props.api.id });
        }}
        onDoubleClick={() => {
          if (props.containerApi.activeGroup) {
            if (isMaximized) {
              props.containerApi.activeGroup.api.exitMaximized();
              setIsMaximized(false);
            } else {
              props.containerApi.activeGroup.api.maximize();
              setIsMaximized(true);
            }
          }
        }}
      >
        <span className="truncate text-xs font-mono text-[#FAFAFA]">{props.api.title}</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            popoutPanel(props.api.id);
          }}
          className="opacity-0 group-hover:opacity-100 hover:text-[#38BDF8] p-0.5 rounded ml-1 transition-opacity text-[#A1A1AA]"
          title="Pop out window"
          aria-label="Pop out window"
        >
          <ExternalLink size={12} />
        </button>
      </div>
    );
  }, [isMaximized, popoutPanel]);

  // Dockview Components Dictionary
  const components = useMemo(() => ({
    default: (props: IDockviewPanelProps) => (
      <div className="w-full h-full bg-[#09090B] overflow-hidden select-none">
        {renderPanelContent(props.api.id, props.params)}
      </div>
    ),
  }), [renderPanelContent]);

  // Save layout to IndexedDB
  const saveLayout = useCallback((dockApi: DockviewApi) => {
    if (!currentProfile) return;
    try {
      const layoutJSON = dockApi.toJSON();
      db.uiLayouts.put({
        id: currentProfile.id,
        profileId: currentProfile.id,
        layoutJSON,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error('[DOCK_SAVE_LAYOUT_ERROR] Failed saving layout to IndexedDB:', err);
    }
  }, [currentProfile]);

  // Load layout from preset or default
  const applyPreset = useCallback((preset: LayoutPreset, dockApi?: DockviewApi, silent = false) => {
    const currentApi = dockApi || api;
    if (!currentApi) return;

    if (!silent) audioSynth.playKeystroke();
    try {
      preset.apply(currentApi, isOp0);
      saveLayout(currentApi);
      setWindowMenuOpen(false);
      if (!silent) {
        addToast('Layout Applied', `Switched to "${preset.name}" preset`, 'info');
      }
    } catch (err) {
      console.error('Failed to apply preset layout:', err);
    }
  }, [api, isOp0, saveLayout, addToast]);

  // Initialize Dockview API & migrate any legacy Hacknet layouts to default
  const onReady = useCallback(async (event: DockviewReadyEvent) => {
    const dockApi = event.api;
    setApi(dockApi);

    dockApi.onDidAddPanel((panel) => {
      setActivePanels(prev => new Set([...prev, panel.id]));
      saveLayout(dockApi);
    });

    dockApi.onDidRemovePanel((panel) => {
      setActivePanels(prev => {
        const next = new Set(prev);
        next.delete(panel.id);
        return next;
      });
      saveLayout(dockApi);
    });

    let loaded = false;
    if (currentProfile) {
      try {
        const record = await db.uiLayouts.get(currentProfile.id);
        if (record && record.layoutJSON) {
          if (containsLegacyHacknetPanels(record.layoutJSON)) {
            // Discard legacy Hacknet layout cleanly and migrate to educational default
            await db.uiLayouts.delete(currentProfile.id).catch(() => {});
          } else {
            dockApi.fromJSON(record.layoutJSON);
            const hasLegacyPanel = dockApi.panels.some(p => LEGACY_HACKNET_PANEL_IDS.has(p.id));
            const hasRequiredPanels =
              dockApi.panels.some(p => p.id === 'graph') &&
              dockApi.panels.some(p => p.id.startsWith('terminal'));
            if (!hasLegacyPanel && hasRequiredPanels) {
              loaded = true;
            }
          }
        }
      } catch (err) {
        if (import.meta.env.DEV) console.error('[DOCK_LOAD_LAYOUT_ERROR] Failed restoring layout for profile', currentProfile.id, err);
      }
    }

    if (!loaded) {
      applyPreset(DOCK_PRESETS[0], dockApi, true);
    }
  }, [currentProfile, applyPreset, saveLayout]);

  // Sync MissionCompass / HelpLadder tab selection into Dockview
  useEffect(() => {
    if (!activeWorkspaceTab) return;
    const mappedId = activeWorkspaceTab === 'network' ? 'graph' : activeWorkspaceTab;
    if (mappedId === 'loot' || mappedId === 'graph' || mappedId === 'soc' || mappedId === 'terminal') {
      setMobileTab(mappedId);
    }
    if (!api) return;
    const panel = api.getPanel(mappedId);
    if (panel) {
      panel.api.setActive();
    }
  }, [activeWorkspaceTab, api]);

  const togglePanel = (item: PanelRegistryItem) => {
    if (!api) return;
    if (!item.isUnlocked(activeOperation!, isOp0)) {
      addToast('Panel Locked', item.lockHint || 'This panel is currently locked.', 'warning');
      return;
    }

    const existing = api.getPanel(item.id);
    if (existing) {
      existing.api.setActive();
    } else {
      api.addPanel({
        id: item.id,
        component: 'default',
        title: item.title,
        position: { direction: 'right' }
      });
    }
    setWindowMenuOpen(false);
  };

  const addTerminalInstance = useCallback(() => {
    if (!api) return;
    const currentSessionsCount = api.panels.filter(p => p.id.startsWith('terminal')).length;
    const activeCaps = getActiveCapabilities();
    const maxAllowed = activeCaps.maxSessions || 1;

    if (currentSessionsCount >= maxAllowed) {
      audioSynth.playAlert('warning');
      addToast(
        'RAM Session Limit Reached',
        `Your rig (${useRigStore.getState().currentTier > 0 ? `Tier ${useRigStore.getState().currentTier}` : 'Baseline'} RAM) supports up to ${maxAllowed} concurrent terminal session(s). Upgrade RAM in Rig & Skills to expand capacity.`,
        'warning'
      );
      return;
    }

    const termCount = currentSessionsCount + 1;
    const id = `terminal_${Date.now()}`;
    api.addPanel({
      id,
      component: 'default',
      title: `Terminal // TTY${termCount}`,
      position: { direction: 'right' },
      params: { instanceId: `tty${termCount}` }
    });
    audioSynth.playKeystroke();
    addToast('Terminal Spawned', `Session TTY${termCount} initialized (${termCount}/${maxAllowed} active)`, 'success');
  }, [api, addToast]);

  const closePopout = (panelId: string) => {
    setPopoutPanels(prev => {
      const next = { ...prev };
      delete next[panelId];
      return next;
    });

    if (api) {
      api.addPanel({
        id: panelId,
        component: 'default',
        title: PANEL_REGISTRY.find(p => p.id === panelId)?.title || panelId,
        position: { direction: 'right' }
      });
    }
  };

  // Keyboard Shortcuts: Ctrl+Shift+T, Ctrl+\, F/Esc, Alt+1..9, Ctrl+Tab
  useEffect(() => {
    const handleGlobalShortcuts = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        addTerminalInstance();
      } else if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        addTerminalInstance();
      } else if (e.key === 'F' && (e.target as HTMLElement).tagName !== 'INPUT' && (e.target as HTMLElement).tagName !== 'TEXTAREA') {
        e.preventDefault();
        if (api && api.activeGroup) {
          api.activeGroup.api.maximize();
          setIsMaximized(true);
        }
      } else if (e.key === 'Escape') {
        if (api && isMaximized) {
          api.activeGroup?.api.exitMaximized();
          setIsMaximized(false);
        }
      } else if (e.altKey && !isNaN(parseInt(e.key, 10)) && parseInt(e.key, 10) >= 1 && parseInt(e.key, 10) <= 9) {
        e.preventDefault();
        const index = parseInt(e.key, 10) - 1;
        if (api && api.panels[index]) {
          api.panels[index].api.setActive();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Tab') {
        e.preventDefault();
        if (api && api.panels.length > 1) {
          const currentIndex = api.panels.findIndex(p => p.api.isActive);
          const nextIndex = (currentIndex + 1) % api.panels.length;
          api.panels[nextIndex].api.setActive();
        }
      }
    };

    window.addEventListener('keydown', handleGlobalShortcuts);
    return () => window.removeEventListener('keydown', handleGlobalShortcuts);
  }, [api, isMaximized, addTerminalInstance]);

  // Route support `/operation/:opId/:suite`
  useEffect(() => {
    if (activeSuiteRoute && api) {
      const match = PANEL_REGISTRY.find(p => p.id === activeSuiteRoute);
      if (match && match.isUnlocked(activeOperation!, isOp0)) {
        const p = api.getPanel(match.id);
        if (p) p.api.setActive();
        else api.addPanel({ id: match.id, component: 'default', title: match.title });
      }
    }
  }, [activeSuiteRoute, api, activeOperation, isOp0]);

  // Fallback for <1024px: Single-pane with bottom tab bar
  if (windowWidth < 1024) {
    return (
      <div className="w-full h-full flex flex-col bg-[#09090B] overflow-hidden select-none font-mono">
        <div className="flex-1 overflow-hidden min-h-0">
          {renderPanelContent(mobileTab)}
        </div>
        <div className="h-10 bg-[#121215] border-t border-[#27272A] flex items-center justify-around px-2 text-xs shrink-0">
          {[
            { id: 'terminal', label: 'TERMINAL' },
            { id: 'graph', label: 'MAP' },
            { id: 'loot', label: 'EVIDENCE' },
            { id: 'soc', label: 'SIEM' },
            { id: 'command_guide', label: 'GUIDE' },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileTab(tab.id as any)}
              className={`px-2.5 py-1 rounded text-xs font-semibold ${
                mobileTab === tab.id
                  ? 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/40'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col bg-[#09090B] overflow-hidden select-none font-mono relative">
      {/* Top Window Manager Control Strip */}
      <div className="h-8 bg-[#121215] border-b border-[#27272A] px-3 flex items-center justify-between text-xs shrink-0 z-20">
        <div className="flex items-center gap-2">
          <WindowMenu
            isOpen={windowMenuOpen}
            onToggle={() => setWindowMenuOpen(!windowMenuOpen)}
            onClose={() => setWindowMenuOpen(false)}
            activePanels={activePanels}
            activeOperation={activeOperation}
            isOp0={isOp0}
            onTogglePanel={togglePanel}
            onApplyPreset={(preset) => applyPreset(preset)}
            onAddTerminal={addTerminalInstance}
            currentSessions={currentSessions}
            maxSessions={maxSessions}
          />

          <span className="text-[#3F3F46]">|</span>

          {/* Quick Presets Buttons */}
          <div className="hidden lg:flex items-center gap-1">
            {DOCK_PRESETS.slice(0, 3).map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className="px-2 py-0.5 text-xs rounded text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] transition-colors"
                title={p.description}
              >
                {p.name.split(' ')[0]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => applyPreset(DOCK_PRESETS[0])}
              className="px-2 py-0.5 text-xs rounded text-[#10B981] hover:bg-[#10B981]/15 border border-[#10B981]/40 transition-colors ml-1 font-semibold"
              title="Reset workspace panels to default educational layout"
            >
              Reset Layout
            </button>
          </div>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2.5">
          {/* RAM Session HUD Indicator */}
          <div
            className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#18181B] border border-[#27272A] text-xs"
            title={`Concurrent terminal sessions: ${currentSessions} active / ${maxSessions} max supported by RAM`}
          >
            <span className="text-[#A1A1AA] uppercase">RAM SESSIONS:</span>
            <span className={`font-bold ${currentSessions >= maxSessions ? 'text-[#F59E0B]' : 'text-[#10B981]'}`}>
              {currentSessions} / {maxSessions}
            </span>
          </div>

          <button
            type="button"
            onClick={addTerminalInstance}
            disabled={currentSessions >= maxSessions}
            className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded transition-colors ${
              currentSessions >= maxSessions
                ? 'text-[#A1A1AA] opacity-50 cursor-not-allowed'
                : 'text-[#D4D4D8] hover:text-[#FAFAFA] hover:bg-[#18181B]'
            }`}
            title={currentSessions >= maxSessions ? `RAM session limit reached (${maxSessions} max). Upgrade RAM in Rig & Skills to open more.` : 'Open new terminal instance (Ctrl+Shift+T)'}
          >
            <Plus size={12} className={currentSessions >= maxSessions ? 'text-[#A1A1AA]' : 'text-[#10B981]'} />
            <span>NEW TERMINAL</span>
          </button>

          <span className="text-xs text-[#A1A1AA] hidden xl:inline">
            Shortcuts: [F] Maximize &bull; [Esc] Restore &bull; [Ctrl+\] Split
          </span>
        </div>
      </div>

      {/* Dockview Container */}
      <div className="flex-1 overflow-hidden relative min-h-0 min-w-0">
        <DockviewReact
          components={components}
          defaultTabComponent={tabHeaderComponent}
          onReady={onReady}
          className="dockview-theme-dark w-full h-full"
        />
      </div>

      {/* Context Menu for Tabs */}
      {contextMenu && (
        <TabContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          panelId={contextMenu.panelId}
          onClose={() => setContextMenu(null)}
          onSplitRight={(id) => {
            if (api && api.getPanel(id)) {
              addTerminalInstance();
            }
          }}
          onSplitDown={() => {
            if (api) {
              addTerminalInstance();
            }
          }}
          onPopout={(id) => popoutPanel(id)}
          onMaximize={() => {
            if (api && api.activeGroup) {
              api.activeGroup.api.maximize();
              setIsMaximized(true);
            }
          }}
          onClosePanel={(id) => {
            if (api) {
              const panel = api.getPanel(id);
              panel?.api.close();
            }
          }}
        />
      )}

      {/* Popped Out Windows Portals */}
      {Object.keys(popoutPanels).map(panelId => (
        <PopoutPortal
          key={panelId}
          title={PANEL_REGISTRY.find(p => p.id === panelId)?.title || panelId}
          onClose={() => closePopout(panelId)}
        >
          {renderPanelContent(panelId)}
        </PopoutPortal>
      ))}
    </div>
  );
};
