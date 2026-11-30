// src/engine/achievements.ts
// Persistent achievement engine & event listener for PHANTOM // OS

import { AchievementRecord } from './types';
import { db } from '../db/database';
import { eventBus } from './eventBus';
import { audioSynth } from './audio';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  icon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export const ACHIEVEMENT_DEFINITIONS: Record<string, AchievementDefinition> = {
  FIRST_BLOOD: {
    id: 'FIRST_BLOOD',
    title: 'First Blood',
    description: 'Establish your first successful foothold on a target host.',
    icon: '🩸',
    rarity: 'common',
  },
  PHANTOM_OPERATOR: {
    id: 'PHANTOM_OPERATOR',
    title: 'Ghost Protocol',
    description: 'Complete an engagement with peak detection heat below 20%.',
    icon: '👻',
    rarity: 'epic',
  },
  CROWN_JEWEL_THIEF: {
    id: 'CROWN_JEWEL_THIEF',
    title: 'Crown Jewel Extractor',
    description: 'Successfully locate and exfiltrate the target crown jewel vault.',
    icon: '👑',
    rarity: 'rare',
  },
  KERBEROASTER: {
    id: 'KERBEROASTER',
    title: 'Ticket Master',
    description: 'Harvest Kerberos TGS ticket hashes via Active Directory Kerberoasting.',
    icon: '🎟️',
    rarity: 'rare',
  },
  ROOT_ACCESS: {
    id: 'ROOT_ACCESS',
    title: 'Uid 0 (God Mode)',
    description: 'Escalate privileges to root or Domain Administrator.',
    icon: '⚡',
    rarity: 'rare',
  },
  OFFLINE_CRACKER: {
    id: 'OFFLINE_CRACKER',
    title: 'Dictionary Smasher',
    description: 'Crack an extracted password hash using Hashcat.',
    icon: '🔨',
    rarity: 'common',
  },
  DCSYNC_REPLICATOR: {
    id: 'DCSYNC_REPLICATOR',
    title: 'Replication Overlord',
    description: 'Simulate a DCSync attack against the primary Domain Controller.',
    icon: '🏰',
    rarity: 'epic',
  },
  DUAL_HAT_MASTER: {
    id: 'DUAL_HAT_MASTER',
    title: 'Ethical Mastermind',
    description: 'Generate and export a penetration test debrief report with defensive patches.',
    icon: '🎓',
    rarity: 'common',
  },
  CYBER_HOARDER: {
    id: 'CYBER_HOARDER',
    title: 'Capital Syndicate',
    description: 'Accumulate over ¤ 2,500 operations capital credits.',
    icon: '💰',
    rarity: 'rare',
  },
  ZERO_BURNS: {
    id: 'ZERO_BURNS',
    title: 'Untouchable',
    description: 'Conclude a complete multi-subnet operation with zero burned assets.',
    icon: '🛡️',
    rarity: 'legendary',
  },
};

export class AchievementEngine {
  /**
   * Evaluates and unlocks an achievement for the active profile
   */
  public static async unlock(profileId: string, achievementId: string): Promise<boolean> {
    const def = ACHIEVEMENT_DEFINITIONS[achievementId];
    if (!def) return false;

    // Check if already unlocked in DB
    const existing = await db.achievements.where('id').equals(achievementId).and(a => a.profileId === profileId).first();
    if (existing) return false;

    const record: AchievementRecord = {
      id: def.id,
      profileId,
      title: def.title,
      description: def.description,
      icon: def.icon,
      unlockedAt: new Date().toISOString(),
      rarity: def.rarity,
    };

    await db.achievements.put(record);

    // Audio & Event Bus dispatch
    audioSynth.playObjectiveComplete();
    eventBus.emit({
      type: 'ACHIEVEMENT_UNLOCKED',
      achievement: record,
    });

    return true;
  }
}
