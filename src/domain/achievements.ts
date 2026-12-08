import type { Achievement, Mission, Quest } from './types';

/**
 * Evaluates permanent achievements deterministically from real user activity.
 * Unlocked achievements remain permanent.
 */
export function evaluateAchievements(params: {
  achievements: Achievement[];
  missions: Mission[];
  quests: Quest[];
  focusMinutesTotal: number;
  nowIso: string;
}): { achievements: Achievement[]; newlyUnlocked: Achievement[] } {
  const completedMissions = params.missions.filter((m) => m.status === 'Completed');
  const creatorCount = completedMissions.filter((m) => m.category === 'Creation').length;
  const knowledgeCount = completedMissions.filter((m) => m.category === 'Knowledge').length;
  const completedQuestsCount = params.quests.filter((q) => q.progressPct >= 100).length;
  const focusSessionsApprox = Math.floor(params.focusMinutesTotal / 25);

  const newlyUnlocked: Achievement[] = [];

  const updated = params.achievements.map((ach) => {
    let progressCurrent = ach.progressCurrent;

    switch (ach.code) {
      case 'FIRST_AWAKENING':
        progressCurrent = Math.min(ach.progressTarget, completedMissions.length);
        break;
      case 'DEEP_FOCUS':
        progressCurrent = Math.min(ach.progressTarget, focusSessionsApprox);
        break;
      case 'CREATOR':
        progressCurrent = Math.min(ach.progressTarget, creatorCount);
        break;
      case 'KNOWLEDGE_SEEKER':
        progressCurrent = Math.min(ach.progressTarget, knowledgeCount);
        break;
      case 'QUEST_CONQUEROR':
        progressCurrent = Math.min(ach.progressTarget, completedQuestsCount);
        break;
      default:
        break;
    }

    const shouldUnlock = !ach.unlockedAt && progressCurrent >= ach.progressTarget;
    const next: Achievement = {
      ...ach,
      progressCurrent,
      unlockedAt: ach.unlockedAt ?? (shouldUnlock ? params.nowIso : undefined),
    };

    if (shouldUnlock) {
      newlyUnlocked.push(next);
    }
    return next;
  });

  return { achievements: updated, newlyUnlocked };
}
