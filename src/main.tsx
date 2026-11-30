// src/main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import App from './App';
import './index.css';
import './utils/textAudit';
import { useUIStore } from './store/uiStore';
import { useGameStore } from './store/gameStore';
import { useProfileStore } from './store/profileStore';
import { useDefenseStore } from './store/defenseStore';
import { useITAdminStore } from './store/itAdminStore';
import { db } from './db/database';

if ((import.meta as any).env?.DEV && typeof window !== 'undefined') {
  (window as any).useUIStore = useUIStore;
  (window as any).useGameStore = useGameStore;
  (window as any).useProfileStore = useProfileStore;
  (window as any).useDefenseStore = useDefenseStore;
  (window as any).useITAdminStore = useITAdminStore;
  (window as any).db = db;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
