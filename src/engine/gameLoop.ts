// src/engine/gameLoop.ts
// Background event listeners, achievement triggers, and SOC heat decay loop

import { eventBus } from './eventBus';
import { AchievementEngine } from './achievements';
import { useGameStore } from '../store/gameStore';
import { useProfileStore } from '../store/profileStore';
import { useUIStore } from '../store/uiStore';
import { useCampaignStore } from '../store/campaignStore';
import { SOCEngine } from './socEngine';

let decayTimer: NodeJS.Timeout | null = null;

export function initializeGameRuntime(): () => void {
  // 1. Subscribe to Game Events for Achievements and Campaign StoryBeats
  const unsubEvents = eventBus.on('*', async (event) => {
    const profile = useProfileStore.getState().currentProfile;
    if (!profile) return;

    switch (event.type) {
      case 'HOST_COMPROMISED':
        useCampaignStore.getState().triggerStoryBeat('on_foothold');
        await AchievementEngine.unlock(profile.id, 'FIRST_BLOOD');
        if (event.level === 'root') {
          await AchievementEngine.unlock(profile.id, 'ROOT_ACCESS');
        }
        break;

      case 'CREDENTIAL_FOUND':
      case 'CREDENTIAL_CRACKED':
        useCampaignStore.getState().triggerStoryBeat('on_cred');
        if (event.type === 'CREDENTIAL_CRACKED') {
          await AchievementEngine.unlock(profile.id, 'OFFLINE_CRACKER');
        }
        break;

      case 'OBJECTIVE_COMPLETED':
        const op = useGameStore.getState().activeOperation;
        const obj = op?.objectives.find(o => o.id === event.objectiveId);
        if (obj?.isCrownJewel) {
          await AchievementEngine.unlock(profile.id, 'CROWN_JEWEL_THIEF');
        }
        break;

      case 'FACT_DISCOVERED':
        useCampaignStore.getState().triggerStoryBeat('on_pivot');
        if (event.fact.key.includes('spn')) {
          await AchievementEngine.unlock(profile.id, 'KERBEROASTER');
        } else if (event.fact.key.includes('cracked')) {
          await AchievementEngine.unlock(profile.id, 'OFFLINE_CRACKER');
        } else if (event.fact.key.includes('dcsync')) {
          await AchievementEngine.unlock(profile.id, 'DCSYNC_REPLICATOR');
        }
        break;

      case 'DETECTION_CHANGED':
        if (event.delta >= 5) {
          useCampaignStore.getState().triggerStoryBeat('on_alert');
        }
        break;

      case 'OPERATION_FINISHED':
        if (event.won) {
          useCampaignStore.getState().triggerStoryBeat('on_complete');
        }
        const finishedOp = useGameStore.getState().activeOperation;
        if (finishedOp && finishedOp.detection.overall < 20) {
          await AchievementEngine.unlock(profile.id, 'PHANTOM_OPERATOR');
        }
        if (finishedOp && finishedOp.detection.burnedAssets.length === 0) {
          await AchievementEngine.unlock(profile.id, 'ZERO_BURNS');
        }
        if (profile.credits >= 2500) {
          await AchievementEngine.unlock(profile.id, 'CYBER_HOARDER');
        }
        break;

      case 'ACHIEVEMENT_UNLOCKED':
        useUIStore.getState().addToast(
          `ACHIEVEMENT UNLOCKED: ${event.achievement.title}`,
          event.achievement.description,
          'success'
        );
        break;

      case 'ASSET_BURNED':
        useUIStore.getState().addToast(
          'CRITICAL ALERT: ASSET BURNED',
          event.reason,
          'error'
        );
        break;

      case 'NOTIFICATION':
        useUIStore.getState().addToast(
          event.title,
          event.message,
          event.severity || 'info'
        );
        break;
    }
  });

  // 2. Start OpSec Heat Decay Loop (every 25 seconds)
  if (!decayTimer) {
    decayTimer = setInterval(() => {
      const op = useGameStore.getState().activeOperation;
      if (op && op.status === 'active' && op.detection.overall > 0) {
        const decayed = SOCEngine.applyDecay(op.detection);
        useGameStore.setState({
          activeOperation: { ...op, detection: decayed },
        });
      }
    }, 25000);
  }

  // Return teardown function
  return () => {
    unsubEvents();
    if (decayTimer) {
      clearInterval(decayTimer);
      decayTimer = null;
    }
  };
}
