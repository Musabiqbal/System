import type { DailyPlanSnapshot, Mission, SeasonRank } from './types';
import { calculateMissionXp } from './xp';

export interface DailyEfficiencyReport {
  date: string;
  isPlanConfirmed: boolean;
  plannedDenominatorXp: number;
  completedPlannedXp: number;
  bonusUnplannedXp: number;
  efficiencyPct: number; // 0..100 capped
  revisionCount: number;
  supportiveMessage: string;
}

/**
 * Freezes the original plan denominator when the user confirms the day's plan.
 * Missions added afterward can still earn XP without inflating the original plan denominator.
 */
export function confirmDailyPlan(
  date: string,
  plannedMissions: Mission[],
  existingSnapshot?: DailyPlanSnapshot,
  confirmedAtIso: string = new Date().toISOString(),
): DailyPlanSnapshot {
  const plannedMissionIds = plannedMissions.map((m) => m.id);
  const frozenPlannedXp = plannedMissions.reduce(
    (sum, mission) => sum + calculateMissionXp(mission.ratings),
    0,
  );

  if (existingSnapshot?.isConfirmed) {
    // Transparent revision: log revision without erasing original intent silently
    return {
      ...existingSnapshot,
      revisionCount: existingSnapshot.revisionCount + 1,
      revisionNotes: [
        ...existingSnapshot.revisionNotes,
        `Plan reviewed at ${confirmedAtIso} (${plannedMissionIds.length} missions).`,
      ],
    };
  }

  return {
    date,
    isConfirmed: true,
    confirmedAt: confirmedAtIso,
    frozenPlannedXp,
    plannedMissionIds,
    revisionCount: 0,
    revisionNotes: [],
  };
}

export function calculateDailyEfficiency(
  plan: DailyPlanSnapshot,
  allMissionsForDate: Mission[],
): DailyEfficiencyReport {
  const plannedSet = new Set(plan.plannedMissionIds);

  const denominator = plan.isConfirmed
    ? plan.frozenPlannedXp
    : allMissionsForDate
        .filter((m) => m.status === 'Planned' || m.status === 'In Progress' || m.status === 'Completed')
        .reduce((sum, m) => sum + calculateMissionXp(m.ratings), 0);

  let completedPlannedXp = 0;
  let bonusUnplannedXp = 0;

  for (const mission of allMissionsForDate) {
    if (mission.status !== 'Completed') continue;
    const xp = mission.xpAwardedSnapshot ?? calculateMissionXp(mission.ratings);
    if (plan.isConfirmed ? plannedSet.has(mission.id) || mission.wasInConfirmedPlan : true) {
      completedPlannedXp += xp;
    } else {
      bonusUnplannedXp += xp;
    }
  }

  const rawEfficiency = denominator <= 0 ? 0 : (completedPlannedXp / denominator) * 100;
  const efficiencyPct = Math.min(100, Math.round(rawEfficiency * 10) / 10);

  return {
    date: plan.date,
    isPlanConfirmed: plan.isConfirmed,
    plannedDenominatorXp: denominator,
    completedPlannedXp,
    bonusUnplannedXp,
    efficiencyPct,
    revisionCount: plan.revisionCount,
    supportiveMessage: getSupportiveEfficiencyMessage(efficiencyPct, denominator),
  };
}

export function getSupportiveEfficiencyMessage(efficiencyPct: number, denominator: number): string {
  if (denominator === 0) {
    return 'No plan locked yet. Take a calm moment to pick what genuinely matters today.';
  }
  if (efficiencyPct >= 95) {
    return 'Full alignment achieved. Protect your energy and wrap up cleanly.';
  }
  if (efficiencyPct >= 75) {
    return 'Strong momentum on your core plan. Everything extra is pure bonus.';
  }
  if (efficiencyPct >= 45) {
    return 'Steady progress. Prioritize one meaningful step next or reschedule with care.';
  }
  if (efficiencyPct > 0) {
    return 'You showed up and moved the needle. Rest and reprioritizing are part of sustainable work.';
  }
  return 'A fresh slate. Start with one small 5-minute mission whenever you are ready.';
}

export interface SeasonRankInputs {
  seasonalEfficiencyPct: number; // 0..100
  consistencyRatio: number; // 0..1 (active days / season days)
  importanceCompletionRatio: number; // 0..1 (completed importance points / planned importance points)
  goalProgressRatio: number; // 0..1
}

/**
 * Seasonal Rank (E..S) balances efficiency, consistency, importance, and goal progress
 * instead of simply counting raw mission volume.
 */
export function calculateSeasonRank(inputs: SeasonRankInputs): {
  rank: SeasonRank;
  compositeScore: number;
} {
  const eff = Math.min(1, Math.max(0, inputs.seasonalEfficiencyPct / 100));
  const cons = Math.min(1, Math.max(0, inputs.consistencyRatio));
  const imp = Math.min(1, Math.max(0, inputs.importanceCompletionRatio));
  const goal = Math.min(1, Math.max(0, inputs.goalProgressRatio));

  const compositeScore = Math.round((eff * 0.35 + cons * 0.25 + imp * 0.2 + goal * 0.2) * 100);

  let rank: SeasonRank = 'E';
  if (compositeScore >= 90) rank = 'S';
  else if (compositeScore >= 78) rank = 'A';
  else if (compositeScore >= 64) rank = 'B';
  else if (compositeScore >= 48) rank = 'C';
  else if (compositeScore >= 30) rank = 'D';

  return { rank, compositeScore };
}
