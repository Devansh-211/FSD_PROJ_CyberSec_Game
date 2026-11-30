// src/engine/modifiers/modifierAdapters.ts
// Converts hardware slots, skills, and items into structured Modifier arrays (D1, D3, D7)

import { Modifier } from './types';
import { RIG_TIER_LADDER, RigSlotType, RigTier, PartCondition } from '../../data/rigLadder';

export interface InstalledPart {
  id: string;
  slot: RigSlotType;
  tier: RigTier;
  condition: PartCondition;
  name: string;
}

export interface RigStateData {
  cpu: InstalledPart;
  gpu: InstalledPart;
  ram: InstalledPart;
  uplink: InstalledPart;
  storage: InstalledPart;
  cloak: InstalledPart;
}

export const DEFAULT_T1_RIG: RigStateData = {
  cpu: { id: 'cpu_t1', slot: 'cpu', tier: 1, condition: 'new', name: 'Legacy Dual-Core (1.8GHz)' },
  gpu: { id: 'gpu_t1', slot: 'gpu', tier: 1, condition: 'new', name: 'Integrated Graphics Unit' },
  ram: { id: 'ram_t1', slot: 'ram', tier: 1, condition: 'new', name: '4GB DDR3 Low-Profile' },
  uplink: { id: 'uplink_t1', slot: 'uplink', tier: 1, condition: 'new', name: '100Mbps Ethernet Dongle' },
  storage: { id: 'storage_t1', slot: 'storage', tier: 1, condition: 'new', name: '128GB Spinning Rust HDD' },
  cloak: { id: 'cloak_t1', slot: 'cloak', tier: 1, condition: 'new', name: 'Basic SOCKS4 Proxy List' },
};

/**
 * Computes the weakest-link Rig Tier across all 6 slots
 */
export function computeRigTier(rig: RigStateData): RigTier {
  const tiers = [
    rig.cpu.tier,
    rig.gpu.tier,
    rig.ram.tier,
    rig.uplink.tier,
    rig.storage.tier,
    rig.cloak.tier,
  ];
  return Math.min(...tiers) as RigTier;
}

/**
 * Converts a RigStateData into Modifier[]
 */
export function rigToModifiers(rig: RigStateData): Modifier[] {
  const mods: Modifier[] = [];

  // CPU
  const cpuCaps = RIG_TIER_LADDER[rig.cpu.tier];
  mods.push({
    id: `rig_cpu_${rig.cpu.tier}`,
    source: { kind: 'hardware', id: rig.cpu.id, name: rig.cpu.name },
    target: 'jobSlots',
    op: 'set',
    value: cpuCaps.jobSlots,
    stacking: 'highest',
  });
  mods.push({
    id: `rig_cpu_pathfinder_${rig.cpu.tier}`,
    source: { kind: 'hardware', id: rig.cpu.id, name: rig.cpu.name },
    target: 'pathfinder',
    op: 'set',
    value: cpuCaps.pathfinder,
    stacking: 'highest',
  });

  // GPU
  const gpuCaps = RIG_TIER_LADDER[rig.gpu.tier];
  mods.push({
    id: `rig_gpu_${rig.gpu.tier}`,
    source: { kind: 'hardware', id: rig.gpu.id, name: rig.gpu.name },
    target: 'crackRate',
    op: 'set',
    value: gpuCaps.crackRate * (rig.gpu.condition === 'prototype' ? 1.15 : 1.0),
    stacking: 'highest',
  });

  // RAM
  const ramCaps = RIG_TIER_LADDER[rig.ram.tier];
  mods.push({
    id: `rig_ram_sessions_${rig.ram.tier}`,
    source: { kind: 'hardware', id: rig.ram.id, name: rig.ram.name },
    target: 'maxSessions',
    op: 'set',
    value: ramCaps.maxSessions,
    stacking: 'highest',
  });
  mods.push({
    id: `rig_ram_graph_${rig.ram.tier}`,
    source: { kind: 'hardware', id: rig.ram.id, name: rig.ram.name },
    target: 'graphNodeCap',
    op: 'set',
    value: ramCaps.graphNodeCap,
    stacking: 'highest',
  });

  // Uplink
  const uplinkCaps = RIG_TIER_LADDER[rig.uplink.tier];
  mods.push({
    id: `rig_uplink_speed_${rig.uplink.tier}`,
    source: { kind: 'hardware', id: rig.uplink.id, name: rig.uplink.name },
    target: 'scanSpeed',
    op: 'set',
    value: uplinkCaps.scanSpeed * (rig.uplink.condition === 'prototype' ? 1.15 : 1.0),
    stacking: 'highest',
  });
  mods.push({
    id: `rig_uplink_ports_${rig.uplink.tier}`,
    source: { kind: 'hardware', id: rig.uplink.id, name: rig.uplink.name },
    target: 'scanPortCap',
    op: 'set',
    value: uplinkCaps.scanPortCap,
    stacking: 'highest',
  });
  mods.push({
    id: `rig_uplink_hosts_${rig.uplink.tier}`,
    source: { kind: 'hardware', id: rig.uplink.id, name: rig.uplink.name },
    target: 'scanHostCap',
    op: 'set',
    value: uplinkCaps.scanHostCap,
    stacking: 'highest',
  });

  // Storage
  const storageCaps = RIG_TIER_LADDER[rig.storage.tier];
  mods.push({
    id: `rig_storage_cap_${rig.storage.tier}`,
    source: { kind: 'hardware', id: rig.storage.id, name: rig.storage.name },
    target: 'storageCap',
    op: 'set',
    value: storageCaps.storageCap,
    stacking: 'highest',
  });
  mods.push({
    id: `rig_storage_wordlist_${rig.storage.tier}`,
    source: { kind: 'hardware', id: rig.storage.id, name: rig.storage.name },
    target: 'wordlistSize',
    op: 'set',
    value: storageCaps.wordlistSize,
    stacking: 'highest',
  });

  // Cloak
  const cloakCaps = RIG_TIER_LADDER[rig.cloak.tier];
  mods.push({
    id: `rig_cloak_hops_${rig.cloak.tier}`,
    source: { kind: 'hardware', id: rig.cloak.id, name: rig.cloak.name },
    target: 'proxyHops',
    op: 'set',
    value: cloakCaps.proxyHops,
    stacking: 'highest',
  });
  mods.push({
    id: `rig_cloak_decay_${rig.cloak.tier}`,
    source: { kind: 'hardware', id: rig.cloak.id, name: rig.cloak.name },
    target: 'heatDecay',
    op: 'set',
    value: cloakCaps.heatDecay,
    stacking: 'highest',
  });

  return mods;
}

/**
 * Converts owned Arsenal item IDs into active Modifiers.
 * CRITICAL RULE: Arsenal Black Market munitions remain completely dormant/ignored
 * if the player's Rig Tier is less than 5.
 */
export function arsenalToModifiers(itemIds: string[], rigTier: number): Modifier[] {
  if (rigTier < 5 || !itemIds || itemIds.length === 0) {
    return [];
  }

  const mods: Modifier[] = [];

  for (const id of itemIds) {
    switch (id) {
      case 'gpu_rig_pro':
        mods.push({
          id: 'arsenal_gpu_rig_pro',
          source: { kind: 'item', id, name: '8x RTX 4090 Distributed Cracking Cluster' },
          target: 'crackRate',
          op: 'mult',
          value: 1.5,
          stacking: 'stack',
        });
        break;

      case 'rubber_ducky_usb':
        mods.push({
          id: 'arsenal_rubber_ducky_usb',
          source: { kind: 'item', id, name: 'Keystroke Injection Hardware Implant' },
          target: { command: 'exploit', stat: 'noise' },
          op: 'mult',
          value: 0.6,
          stacking: 'stack',
        });
        break;

      case 'pwnagotchi_ai':
        mods.push({
          id: 'arsenal_pwnagotchi_speed',
          source: { kind: 'item', id, name: 'Pwnagotchi AI Perimeter Sensor' },
          target: 'scanSpeed',
          op: 'mult',
          value: 1.25,
          stacking: 'stack',
        });
        mods.push({
          id: 'arsenal_pwnagotchi_noise',
          source: { kind: 'item', id, name: 'Pwnagotchi AI Perimeter Sensor' },
          target: { command: 'port_scan', stat: 'noise' },
          op: 'mult',
          value: 0.75,
          stacking: 'stack',
        });
        break;

      case 'shadow_vpn_relay':
        mods.push({
          id: 'arsenal_shadow_vpn',
          source: { kind: 'item', id, name: 'Offshore Non-Logging WireGuard Relays' },
          target: 'proxyHops',
          op: 'add',
          value: 1,
          stacking: 'stack',
        });
        break;

      case 'bulletproof_c2':
        mods.push({
          id: 'arsenal_bulletproof_c2',
          source: { kind: 'item', id, name: 'Fast-Flux Bulletproof C2 Mesh' },
          target: 'heatDecay',
          op: 'mult',
          value: 1.3,
          stacking: 'stack',
        });
        break;

      case 'tor_exit_mesh':
        mods.push({
          id: 'arsenal_tor_exit_mesh_hops',
          source: { kind: 'item', id, name: 'Encrypted Multi-Hop Tor Exit Mesh' },
          target: 'proxyHops',
          op: 'add',
          value: 2,
          stacking: 'stack',
        });
        mods.push({
          id: 'arsenal_tor_exit_mesh_noise',
          source: { kind: 'item', id, name: 'Encrypted Multi-Hop Tor Exit Mesh' },
          target: 'noiseMult',
          op: 'mult',
          value: 0.85,
          stacking: 'stack',
        });
        break;

      case 'cobalt_beacon_bof':
        mods.push({
          id: 'arsenal_cobalt_beacon_bof',
          source: { kind: 'item', id, name: 'Beacon Object File (BOF) Memory Loader' },
          target: 'noiseMult',
          op: 'mult',
          value: 0.8,
          stacking: 'stack',
        });
        break;

      case 'zero_day_macro':
        mods.push({
          id: 'arsenal_zero_day_macro',
          source: { kind: 'item', id, name: 'Polymorphic VBA/XLAM Macro Weaponizer' },
          target: 'successBonus',
          op: 'add',
          value: 0.15,
          stacking: 'stack',
        });
        break;

      case 'edr_blindspot':
        mods.push({
          id: 'arsenal_edr_blindspot',
          source: { kind: 'item', id, name: 'Kernel-Level EDR Telemetry Silencer' },
          target: 'stealthBudget',
          op: 'add',
          value: 20,
          stacking: 'stack',
        });
        break;

      case 'darkweb_breach_intel':
        mods.push({
          id: 'arsenal_darkweb_breach_intel',
          source: { kind: 'item', id, name: 'Dark Web Corporate Credential Dump Feeds' },
          target: 'hintDiscount',
          op: 'add',
          value: 0.5,
          stacking: 'stack',
        });
        break;

      case 'shodan_enterprise':
        mods.push({
          id: 'arsenal_shodan_enterprise',
          source: { kind: 'item', id, name: 'Shodan Enterprise Attack Surface Monitor' },
          target: 'scanPortCap',
          op: 'add',
          value: 1000,
          stacking: 'stack',
        });
        break;

      case 'osint_graph_enricher':
        mods.push({
          id: 'arsenal_osint_graph_enricher',
          source: { kind: 'item', id, name: 'Maltego OSINT Entity & AD Graph Enricher' },
          target: 'graphNodeCap',
          op: 'add',
          value: 20,
          stacking: 'stack',
        });
        break;
    }
  }

  return mods;
}

