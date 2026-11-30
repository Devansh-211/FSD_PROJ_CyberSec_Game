// src/engine/socEngine.ts
// SOC & Detection Engine — Heat model, decay timers, alert correlation, and burn mechanics

import { DetectionState, SOCAlert } from './types';
import { audioSynth } from './audio';
import { eventBus } from './eventBus';

export type SOCTier = 'passive' | 'investigating' | 'active' | 'burn';

export interface ChannelWeights {
  network: number;
  host: number;
  identity: number;
  web: number;
  email: number;
}

export const CHANNEL_WEIGHTS: ChannelWeights = {
  network: 0.25,
  host: 0.25,
  identity: 0.20,
  web: 0.20,
  email: 0.10,
};

export class SOCEngine {
  private static readonly DECAY_RATE = 3; // points decayed per tick

  /**
   * Calculates the blended overall detection score (0-100)
   */
  public static calculateOverall(detection: DetectionState): number {
    const raw = (
      detection.network * CHANNEL_WEIGHTS.network +
      detection.host * CHANNEL_WEIGHTS.host +
      detection.identity * CHANNEL_WEIGHTS.identity +
      detection.web * CHANNEL_WEIGHTS.web +
      detection.email * CHANNEL_WEIGHTS.email
    );
    return Math.round(Math.min(100, Math.max(0, raw)));
  }

  /**
   * Evaluates the active SOC tier from overall score
   */
  public static getTier(overall: number): SOCTier {
    if (overall >= 100) return 'burn';
    if (overall >= 70) return 'active';
    if (overall >= 40) return 'investigating';
    return 'passive';
  }

  /**
   * Adds noise to a specific channel and evaluates SOC response
   */
  public static addHeat(
    current: DetectionState,
    channel: 'network' | 'host' | 'identity' | 'web' | 'email',
    delta: number,
    reason: string
  ): { next: DetectionState; newAlert?: SOCAlert; assetBurned?: string } {
    const updated = { ...current };
    updated[channel] = Math.min(100, Math.max(0, updated[channel] + delta));
    updated.overall = this.calculateOverall(updated);

    const oldTier = updated.tier;
    const newTier = this.getTier(updated.overall);
    updated.tier = newTier === 'passive' ? 'green' : newTier === 'investigating' ? 'amber' : newTier === 'active' ? 'red' : 'burn';

    let newAlert: SOCAlert | undefined;
    let assetBurned: string | undefined;

    // Generate correlated SOC Alert if significant heat added
    if (delta >= 8) {
      newAlert = {
        id: `alert_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        timestamp: new Date().toLocaleTimeString(),
        severity: delta >= 25 ? 'critical' : delta >= 15 ? 'high' : 'medium',
        source: `SIEM Correlation Engine [${channel.toUpperCase()}]`,
        message: `${reason} (+${delta} heat on ${channel})`,
      };
      updated.socFeed = [newAlert, ...updated.socFeed.slice(0, 19)]; // Keep last 20
    }

    // Check for Burn Trigger
    if (newTier === 'burn' && oldTier !== 'burn') {
      assetBurned = 'Perimeter Gateway IP [Blocked by Firewall IDS]';
      updated.burnedAssets = [...updated.burnedAssets, assetBurned];
      audioSynth.playAlert('critical');
      eventBus.emit({
        type: 'ASSET_BURNED',
        assetId: 'host_gateway',
        reason: 'Detection cap reached 100%. Active defense firewall isolated gateway connection.',
      });
    }

    return { next: updated, newAlert, assetBurned };
  }

  /**
   * Decays heat across all channels (passive cool-off) using player's cloak decayMultiplier
   */
  public static applyDecay(current: DetectionState, decayMultiplier: number = 1.0): DetectionState {
    const points = Math.max(1, Math.round(this.DECAY_RATE * decayMultiplier));
    const updated = { ...current };
    updated.network = Math.max(0, updated.network - points);
    updated.host = Math.max(0, updated.host - points);
    updated.identity = Math.max(0, updated.identity - points);
    updated.web = Math.max(0, updated.web - points);
    updated.email = Math.max(0, updated.email - points);
    updated.overall = this.calculateOverall(updated);

    const newTier = this.getTier(updated.overall);
    updated.tier = newTier === 'passive' ? 'green' : newTier === 'investigating' ? 'amber' : newTier === 'active' ? 'red' : 'burn';

    return updated;
  }

  /**
   * Executes OpSec counterplay action (Section 8.4)
   */
  public static executeCounterplay(
    current: DetectionState,
    action: 'vpn_hop' | 'proxy_chain' | 'burner_domain' | 'purge_logs' | 'lolbin_evasion' | 'wait_timing',
    randomVal?: number,
    arsenal: string[] = []
  ): {
    next: DetectionState;
    cost: number;
    description: string;
    detected?: boolean;
    alertMessage?: string;
    timeAdvanceSeconds?: number;
  } {
    const updated = { ...current };
    let cost = 0;
    let description = '';
    let detected = false;
    let alertMessage: string | undefined;
    let timeAdvanceSeconds = 0;

    switch (action) {
      case 'vpn_hop': {
        const hasShadowVPN = arsenal.includes('shadow_vpn_relay');
        cost = hasShadowVPN ? 25 : 50;
        updated.network = Math.max(0, updated.network - 20);
        description = hasShadowVPN
          ? 'Rotated VPN exit gateway with fresh residential IP (-20% Network Heat // Shadow VPN Relay: ¤25)'
          : 'Rotated VPN exit gateway with fresh residential IP (-20% Network Heat)';
        break;
      }

      case 'proxy_chain': {
        const hasTorMesh = arsenal.includes('tor_exit_mesh');
        cost = hasTorMesh ? 15 : 30;
        const netReduction = hasTorMesh ? 15 : 10;
        updated.network = Math.max(0, updated.network - netReduction);
        description = hasTorMesh
          ? 'Cascaded connection through encrypted Tor Exit Mesh (-15% Network Heat // Tor Mesh: ¤15)'
          : 'Cascaded connection through encrypted SOCKS5 proxy relay (-10% Network Heat)';
        break;
      }

      case 'burner_domain':
        cost = 100;
        updated.email = Math.max(0, updated.email - 20);
        description = 'Acquired newly registered aged burner domain with valid SPF/DKIM (-20% Email Heat)';
        break;

      case 'purge_logs': {
        const hasEDRBlindspot = arsenal.includes('edr_blindspot');
        cost = 0;
        const roll = randomVal !== undefined ? randomVal : Math.random();
        if (!hasEDRBlindspot && roll < 0.30) {
          detected = true;
          updated.host = Math.min(100, updated.host + 15);
          alertMessage = 'EDR Alert: Tamper detection triggered during event log clearance (+15% Host Heat)';
          description = 'Log shredding triggered security audit telemetry! (+15% Host Heat)';
          const alert: SOCAlert = {
            id: `alert_edr_${Date.now()}`,
            timestamp: new Date().toLocaleTimeString(),
            severity: 'high',
            source: 'Endpoint EDR Sensor',
            message: 'Suspicious Security Event Log clearing detected (EventID 1102 / wevtutil cl)',
          };
          updated.socFeed = [alert, ...updated.socFeed.slice(0, 19)];
          audioSynth.playAlert('critical');
        } else {
          updated.host = Math.max(0, updated.host - 25);
          description = hasEDRBlindspot
            ? 'Kernel EDR silencer blinded sensors; shredded local auth logs cleanly (-25% Host Heat // 0% Risk)'
            : 'Shredded local auth logs and cleared shell history (-25% Host Heat)';
        }
        break;
      }

      case 'lolbin_evasion':
        cost = 0;
        updated.host = Math.max(0, updated.host - 10);
        description = 'Invoked living-off-the-land stealth binaries to mask process execution (-10% Host Heat)';
        break;

      case 'wait_timing':
        cost = 0;
        timeAdvanceSeconds = 60;
        updated.identity = Math.max(0, updated.identity - 15);
        description = 'Simulated business hours dormancy pause (-15% Identity Heat, +60s elapsed)';
        break;
    }

    updated.overall = this.calculateOverall(updated);
    const newTier = this.getTier(updated.overall);
    updated.tier = newTier === 'passive' ? 'green' : newTier === 'investigating' ? 'amber' : newTier === 'active' ? 'red' : 'burn';

    return { next: updated, cost, description, detected, alertMessage, timeAdvanceSeconds };
  }
}

