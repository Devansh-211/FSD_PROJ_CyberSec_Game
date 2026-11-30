// src/components/ui/overlay/__tests__/overlayPrimitives.test.tsx
// Verification suite for Unified Overlay Primitives (Design D1)

import React from 'react';
import { describe, it, expect } from 'vitest';
import { OVERLAY_Z_INDEX } from '../overlayTokens';

describe('Unified Overlay Primitives (D1)', () => {
  it('enforces strictly ordered z-index tokens above dock content', () => {
    expect(OVERLAY_Z_INDEX.panel).toBe(10);
    expect(OVERLAY_Z_INDEX.dockFloatingGroup).toBe(20);
    expect(OVERLAY_Z_INDEX.menu).toBe(30);
    expect(OVERLAY_Z_INDEX.popover).toBe(40);
    expect(OVERLAY_Z_INDEX.drawer).toBe(45);
    expect(OVERLAY_Z_INDEX.modal).toBe(50);
    expect(OVERLAY_Z_INDEX.toast).toBe(60);
    expect(OVERLAY_Z_INDEX.tooltip).toBe(70);
    expect(OVERLAY_Z_INDEX.commandPalette).toBe(80);

    // Assert strict monotonic hierarchy
    expect(OVERLAY_Z_INDEX.menu).toBeGreaterThan(OVERLAY_Z_INDEX.dockFloatingGroup);
    expect(OVERLAY_Z_INDEX.popover).toBeGreaterThan(OVERLAY_Z_INDEX.menu);
    expect(OVERLAY_Z_INDEX.drawer).toBeGreaterThan(OVERLAY_Z_INDEX.popover);
    expect(OVERLAY_Z_INDEX.modal).toBeGreaterThan(OVERLAY_Z_INDEX.drawer);
    expect(OVERLAY_Z_INDEX.toast).toBeGreaterThan(OVERLAY_Z_INDEX.modal);
    expect(OVERLAY_Z_INDEX.tooltip).toBeGreaterThan(OVERLAY_Z_INDEX.toast);
    expect(OVERLAY_Z_INDEX.commandPalette).toBeGreaterThan(OVERLAY_Z_INDEX.tooltip);
  });
});
