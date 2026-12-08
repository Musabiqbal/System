import type {
  Mission,
  MissionCategory,
  MissionRatings,
  PlayerAttributes,
  PlayerProfile,
  PlayerTitle,
  Rating1To5,
} from './types';

function clampRating(value: number): Rating1To5 {
  const rounded = Math.round(value);
  if (rounded <= 1) return 1;
  if (rounded >= 5) return 5;
  return rounded as Rating1To5;
}

/**
 * Computes Mission XP using the authoritative SYSTEM formula:
 * Task XP = 10 + (4 * Difficulty) + (3 * Time) + (4 * Importance) + (3 * Effort)
 * Valid ratings (1-5) yield 24-80 XP.
 */
export function calculateMissionXp(ratings: MissionRatings): number {
  const d = clampRating(ratings.difficulty);
  const t = clampRating(ratings.time);
  const i = clampRating(ratings.importance);
  const e = clampRating(ratings.effort);
  return 10 + 4 * d + 3 * t + 4 * i + 3 * e;
}

/**
 * Computes player level (1-100+) from permanent lifetime XP.
 * Smooth progressive curve: level N requires cumulative 100 * (N - 1)^1.45 XP.
 */
export function calculateLevelFromXp(lifetimeXp: number): number {
  const safeXp = Math.max(0, Math.floor(lifetimeXp));
  let level = 1;
  while (level < 100 && safeXp >= xpRequiredForLevel(level + 1)) {
    level += 1;
  }
  return level;
}

export function xpRequiredForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(100 * Math.pow(level - 1, 1.45));
}

export function getLevelProgress(lifetimeXp: number): {
  level: number;
  title: PlayerTitle;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const level = calculateLevelFromXp(lifetimeXp);
  const title = getPlayerTitle(level);
  const currentLevelFloorXp = xpRequiredForLevel(level);
  const nextLevelXp = level >= 100 ? currentLevelFloorXp : xpRequiredForLevel(level + 1);
  const span = Math.max(1, nextLevelXp - currentLevelFloorXp);
  const progressPct =
    level >= 100
      ? 100
      : Math.min(100, Math.max(0, Math.round(((lifetimeXp - currentLevelFloorXp) / span) * 100)));

  return {
    level,
    title,
    currentLevelFloorXp,
    nextLevelXp,
    progressPct,
  };
}

export function getPlayerTitle(level: number): PlayerTitle {
  if (level <= 5) return 'Awakening';
  if (level <= 10) return 'Initiate';
  if (level <= 20) return 'Apprentice';
  if (level <= 30) return 'Adept';
  if (level <= 40) return 'Elite';
  if (level <= 50) return 'Veteran';
  if (level <= 75) return 'Master';
  return 'Transcendent';
}

const CATEGORY_ATTRIBUTE_MAP: Record<MissionCategory, (keyof PlayerAttributes)[]> = {
  Knowledge: ['knowledge', 'consistency'],
  Creation: ['creativity', 'execution'],
  Responsibility: ['discipline', 'execution'],
  Personal: ['consistency', 'discipline'],
  Health: ['discipline', 'consistency'],
  Social: ['consistency', 'creativity'],
  Financial: ['discipline', 'knowledge'],
};

/**
 * Applies attribute growth on completion. Attributes never drop from rest or inactivity.
 */
export function applyAttributeDelta(
  attributes: PlayerAttributes,
  category: MissionCategory,
  xpDelta: number,
): PlayerAttributes {
  const targets = CATEGORY_ATTRIBUTE_MAP[category];
  const step = Math.max(1, Math.round(xpDelta / 25));
  const next = { ...attributes };

  for (const attr of targets) {
    next[attr] = Math.max(0, next[attr] + step);
  }
  return next;
}

/**
 * Idempotent mission completion transition.
 * If mission is already Completed, returns unchanged mission & profile with applied=false.
 */
export function completeMissionIdempotent(
  mission: Mission,
  profile: PlayerProfile,
  completedAtIso: string,
): {
  mission: Mission;
  profile: PlayerProfile;
  applied: boolean;
  awardedPermanentXp: number;
  awardedRewardXp: number;
} {
  if (mission.status === 'Completed') {
    return {
      mission,
      profile,
      applied: false,
      awardedPermanentXp: 0,
      awardedRewardXp: 0,
    };
  }

  const awardedPermanentXp = calculateMissionXp(mission.ratings);
  const awardedRewardXp = mission.isRewardEligible ? awardedPermanentXp : 0;
  const nextLifetimeXp = profile.lifetimeXp + awardedPermanentXp;
  const nextLevel = calculateLevelFromXp(nextLifetimeXp);

  const updatedMission: Mission = {
    ...mission,
    status: 'Completed',
    xpAwardedSnapshot: awardedPermanentXp,
    rewardXpAwardedSnapshot: awardedRewardXp,
    completedAt: completedAtIso,
  };

  const updatedProfile: PlayerProfile = {
    ...profile,
    lifetimeXp: nextLifetimeXp,
    level: nextLevel,
    title: getPlayerTitle(nextLevel),
    attributes: applyAttributeDelta(profile.attributes, mission.category, awardedPermanentXp),
    spendableRewardXp: profile.spendableRewardXp + awardedRewardXp,
  };

  return {
    mission: updatedMission,
    profile: updatedProfile,
    applied: true,
    awardedPermanentXp,
    awardedRewardXp,
  };
}

/**
 * Reverses completion XP accurately when undoing a completed mission.
 */
export function undoMissionCompletion(
  mission: Mission,
  profile: PlayerProfile,
  targetStatus: 'Planned' | 'In Progress' | 'Inbox' = 'Planned',
): {
  mission: Mission;
  profile: PlayerProfile;
  revertedPermanentXp: number;
  revertedRewardXp: number;
} {
  if (mission.status !== 'Completed') {
    return {
      mission,
      profile,
      revertedPermanentXp: 0,
      revertedRewardXp: 0,
    };
  }

  const revertedPermanentXp = mission.xpAwardedSnapshot ?? calculateMissionXp(mission.ratings);
  const revertedRewardXp = mission.rewardXpAwardedSnapshot ?? 0;
  const nextLifetimeXp = Math.max(0, profile.lifetimeXp - revertedPermanentXp);
  const nextLevel = calculateLevelFromXp(nextLifetimeXp);

  const targets = CATEGORY_ATTRIBUTE_MAP[mission.category];
  const step = Math.max(1, Math.round(revertedPermanentXp / 25));
  const nextAttributes = { ...profile.attributes };
  for (const attr of targets) {
    nextAttributes[attr] = Math.max(0, nextAttributes[attr] - step);
  }

  const updatedMission: Mission = {
    ...mission,
    status: targetStatus,
    xpAwardedSnapshot: undefined,
    rewardXpAwardedSnapshot: undefined,
    completedAt: undefined,
  };

  const updatedProfile: PlayerProfile = {
    ...profile,
    lifetimeXp: nextLifetimeXp,
    level: nextLevel,
    title: getPlayerTitle(nextLevel),
    attributes: nextAttributes,
    spendableRewardXp: Math.max(0, profile.spendableRewardXp - revertedRewardXp),
  };

  return {
    mission: updatedMission,
    profile: updatedProfile,
    revertedPermanentXp,
    revertedRewardXp,
  };
}
