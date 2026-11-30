// src/components/ui/overlay/overlayTokens.ts
// Z-Index scale tokens (Design D1)
// Overlay layers sit strictly above all dock content and floating groups.

export const OVERLAY_Z_INDEX = {
  panel: 10,
  dockFloatingGroup: 20,
  menu: 30,
  popover: 40,
  drawer: 45,
  modal: 50,
  toast: 60,
  tooltip: 70,
  commandPalette: 80,
} as const;

export type OverlayType = keyof typeof OVERLAY_Z_INDEX;
