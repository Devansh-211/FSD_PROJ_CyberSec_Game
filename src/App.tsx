// src/App.tsx
import React, { useEffect } from 'react';
import { useUIStore } from './store/uiStore';
import { useProfileStore } from './store/profileStore';
import { useGameStore } from './store/gameStore';
import { Header } from './components/layout/Header';
import { TelemetryBar } from './components/layout/TelemetryBar';
import { ErrorBoundary } from './components/layout/ErrorBoundary';

// Screens
import { LandingScreen } from './components/screens/LandingScreen';
import { TitleScreen } from './components/screens/TitleScreen';
import { ProfileSelectScreen } from './components/screens/ProfileSelectScreen';
import { HubScreen } from './components/screens/HubScreen';
import { WorkspaceScreen } from './components/screens/WorkspaceScreen';
import { DebriefScreen } from './components/screens/DebriefScreen';
import { DojoScreen } from './components/screens/DojoScreen';
import { CampaignScreen } from './components/screens/CampaignScreen';
import { BazaarScreen } from './components/screens/BazaarScreen';
import { DefenseScreen } from './components/screens/DefenseScreen';
import { ITAdminScreen } from './components/screens/ITAdminScreen';
import { LoginScreen } from './components/screens/LoginScreen';
import { AdminPanelScreen } from './components/screens/AdminPanelScreen';

// Modals
import { SafetyNoticeModal } from './components/modals/SafetyNoticeModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { NewProfileModal } from './components/modals/NewProfileModal';
import { CodexModal } from './components/modals/CodexModal';
import { AboutModal } from './components/modals/AboutModal';
import { CommandPaletteModal } from './components/modals/CommandPaletteModal';
import { DevDiagnosticsModal } from './components/modals/DevDiagnosticsModal';
import { DiagnosticsOverlay } from './components/dev/DiagnosticsOverlay';
import { initializeGameRuntime } from './engine/gameLoop';
import { FloatingPortal } from './components/ui/overlay/FloatingPortal';
import { OVERLAY_Z_INDEX } from './components/ui/overlay/overlayTokens';
import { HelpBotWidget } from './components/help/HelpBotWidget';
import { deriveNextIdeas } from './engine/compassLogic';
import { useHelpBotStore } from './store/helpBotStore';

export const App: React.FC = () => {
  const { currentScreen, setScreen, toasts, removeToast } = useUIStore();
  const { loadAllProfiles, currentProfile, isLoading } = useProfileStore();
  const { activeOperation } = useGameStore();

  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false);
  const [devDiagnosticsOpen, setDevDiagnosticsOpen] = React.useState(false);

  useEffect(() => {
    useProfileStore.getState().loadAllProfiles();
    const cleanup = initializeGameRuntime();

    // Parse initial URL on page load
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      if (path === '/hub') setScreen('hub');
      else if (path === '/hub/dojo') setScreen('dojo');
      else if (path === '/campaign') setScreen('campaign');
      else if (path === '/hub/bazaar') setScreen('bazaar');
      else if (path === '/workspace') setScreen('workspace');
      else if (path === '/defense') setScreen('defense');
      else if (path === '/profiles') setScreen('profile_select');
      else if (path === '/login') setScreen('login');
      else if (path === '/admin') setScreen('admin');
      else if (path === '/debrief') setScreen('debrief');
      else if (path === '/title') setScreen('title');
      else if (path === '/landing') setScreen('landing');

      const handlePopState = (e: PopStateEvent) => {
        if (e.state && e.state.screen) {
          useUIStore.setState({ currentScreen: e.state.screen });
        } else {
          const p = window.location.pathname;
          if (p === '/hub') useUIStore.setState({ currentScreen: 'hub' });
          else if (p === '/hub/dojo') useUIStore.setState({ currentScreen: 'dojo' });
          else if (p === '/campaign') useUIStore.setState({ currentScreen: 'campaign' });
          else if (p === '/hub/bazaar') useUIStore.setState({ currentScreen: 'bazaar' });
          else if (p === '/workspace') useUIStore.setState({ currentScreen: 'workspace' });
          else if (p === '/defense') useUIStore.setState({ currentScreen: 'defense' });
          else if (p === '/profiles') useUIStore.setState({ currentScreen: 'profile_select' });
          else if (p === '/login') useUIStore.setState({ currentScreen: 'login' });
          else if (p === '/admin') useUIStore.setState({ currentScreen: 'admin' });
          else if (p === '/debrief') useUIStore.setState({ currentScreen: 'debrief' });
          else if (p === '/landing') useUIStore.setState({ currentScreen: 'landing' });
        }
      };

      window.addEventListener('popstate', handlePopState);
      return () => {
        cleanup();
        window.removeEventListener('popstate', handlePopState);
      };
    }

    return () => cleanup();
  }, []);

  // Global Keyboard Shortcuts (Ctrl/Cmd+K = Command Palette, Ctrl+Shift+D = Dev Diagnostics)
  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(prev => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setDevDiagnosticsOpen(prev => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setScreen('admin');
      }
    };
    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, []);

  // Update document title per route
  useEffect(() => {
    const titles: Record<string, string> = {
      landing: 'GRIDSHIELD // OS — Dual-Hat Cybersecurity Sandbox',
      title: 'Title // GRIDSHIELD // OS',
      profile_select: 'Operator Profiles · GRIDSHIELD // OS',
      hub: 'Missions · GRIDSHIELD // OS',
      workspace: activeOperation ? `${activeOperation.title} // Red Lab · GRIDSHIELD // OS` : 'Red Lab · GRIDSHIELD // OS',
      defense: 'Blue Lab // SOC Defense · GRIDSHIELD // OS',
      debrief: 'Engagement Debrief & Remediation · GRIDSHIELD // OS',
      dojo: 'Fundamentals Dojo // Practice Range · GRIDSHIELD // OS',
      campaign: 'Campaign // Missions · GRIDSHIELD // OS',
      bazaar: 'Rig & Skills · GRIDSHIELD // OS',
    };
    document.title = titles[currentScreen] || 'GRIDSHIELD // OS';
  }, [currentScreen, activeOperation]);

  // Synchronize recommended tactical command to HelpBot
  useEffect(() => {
    if (activeOperation) {
      const ideas = deriveNextIdeas(activeOperation);
      if (ideas && ideas.length > 0 && ideas[0].cmd) {
        useHelpBotStore.getState().setRecommendedCommand(ideas[0].cmd);
      }
    }
  }, [activeOperation]);

  const renderScreen = () => {
    if (isLoading) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#09090B] font-mono text-xs text-[#FAFAFA]">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#10B981] animate-ping" />
            <span className="font-bold tracking-widest uppercase">INITIALIZING GRIDSHIELD // OS</span>
          </div>
        </div>
      );
    }

    if (!currentProfile && currentScreen !== 'landing' && currentScreen !== 'title' && currentScreen !== 'login') {
      return <LoginScreen />;
    }

    switch (currentScreen) {
      case 'landing':
        return <LandingScreen />;
      case 'title':
        return <TitleScreen />;
      case 'login':
        return <LoginScreen />;
      case 'profile_select':
        return <ProfileSelectScreen />;
      case 'hub':
        return <HubScreen />;
      case 'workspace':
        return <WorkspaceScreen />;
      case 'defense':
        return <DefenseScreen />;
      case 'debrief':
        return <DebriefScreen />;
      case 'dojo':
        return <DojoScreen />;
      case 'campaign':
        return <CampaignScreen />;
      case 'bazaar':
        return <BazaarScreen />;
      case 'it_admin':
        return <ITAdminScreen />;
      case 'admin':
        return <AdminPanelScreen />;
      default:
        return <HubScreen />;
    }
  };

  return (
    <ErrorBoundary>
      <div className="relative w-screen h-screen flex flex-col bg-[#09090B] text-[#FAFAFA] overflow-hidden select-none font-sans">
        {/* Global Application Header */}
        <Header />

        {/* Dynamic Screen Viewport */}
        <main className="flex-1 w-full overflow-hidden relative min-h-0">
          {renderScreen()}
        </main>

        {/* Telemetry Bar (shows in Missions, Red Lab, Blue Lab, Rig & Skills, IT Admin) */}
        {(currentScreen === 'workspace' || currentScreen === 'hub' || currentScreen === 'defense' || currentScreen === 'bazaar' || currentScreen === 'it_admin') && (
          <TelemetryBar
            detectionOverall={activeOperation?.detection.overall || 5}
            tier={activeOperation?.detection.tier || 'green'}
            activeHost={activeOperation ? activeOperation.hosts[activeOperation.activeHostId]?.hostname : 'workstation'}
            ipAddress={activeOperation ? activeOperation.hosts[activeOperation.activeHostId]?.ip : '10.0.1.1'}
          />
        )}

        {/* Global Modals */}
        <SafetyNoticeModal />
        <SettingsModal />
        <NewProfileModal />
        <CodexModal />
        <AboutModal />

        {/* Global Command Palette (Ctrl+K) */}
        <CommandPaletteModal
          isOpen={commandPaletteOpen}
          onClose={() => setCommandPaletteOpen(false)}
          onOpenDevDiagnostics={() => setDevDiagnosticsOpen(true)}
        />

        {/* Developer Diagnostics & Analytics (Ctrl+Shift+D) */}
        <DevDiagnosticsModal
          isOpen={devDiagnosticsOpen}
          onClose={() => setDevDiagnosticsOpen(false)}
        />
        <DiagnosticsOverlay />

        {/* Floating Help Bot Widget */}
        <HelpBotWidget />

        {/* Toast Notifications */}
        <FloatingPortal>
          <div
            className="fixed top-12 right-4 flex flex-col gap-2 max-w-sm pointer-events-none"
            style={{ zIndex: OVERLAY_Z_INDEX.toast }}
            data-overlay="toast-container"
          >
            {toasts.map((toast) => (
              <div
                key={toast.id}
                onClick={() => removeToast(toast.id)}
                data-overlay="toast"
                className={`p-3 rounded-md border font-mono text-xs pointer-events-auto shadow-2xl cursor-pointer animate-in slide-in-from-right duration-200 bg-[#121215] ${
                  toast.type === 'success'
                    ? 'border-[#10B981] text-[#10B981]'
                    : toast.type === 'error'
                    ? 'border-[#F43F5E] text-[#F43F5E]'
                    : toast.type === 'warning'
                    ? 'border-[#F59E0B] text-[#F59E0B]'
                    : 'border-[#38BDF8] text-[#38BDF8]'
                }`}
              >
                <div className="font-bold uppercase tracking-wider">{toast.title}</div>
                <div className="text-[#D4D4D8] text-xs mt-0.5">{toast.message}</div>
              </div>
            ))}
          </div>
        </FloatingPortal>
      </div>
    </ErrorBoundary>
  );
};

export default App;
