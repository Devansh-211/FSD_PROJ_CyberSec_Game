// src/components/effects/CRTOverlay.tsx
import React from 'react';
import { useUIStore } from '../../store/uiStore';

export const CRTOverlay: React.FC = () => {
  const { crtEnabled, scanlineIntensity } = useUIStore();

  if (!crtEnabled) return null;

  return (
    <>
      <div
        className="crt-overlay"
        style={{ opacity: scanlineIntensity }}
      />
      <div className="crt-vignette" />
    </>
  );
};
