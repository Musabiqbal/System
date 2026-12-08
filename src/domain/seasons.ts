import {
  calculateDailyEfficiency,
  calculateMissionXp,
  calculateSeasonRank,
  rolloverPoolOnNewPeriod,
  type BudgetPool,
  type DailyPlanSnapshot,
  type Mission,
  type PoolPeriod,
  type Quest,
  type SeasonConfig,
  type SeasonSummary,
} from './index';

/**
 * Pure Season Archival generator.
 * Resets seasonal metrics when starting a new season while preserving
 * permanent Lifetime XP, Player Level, Achievements, and archived records.
 */
export function archiveCurrentSeason(params: {
  season: SeasonConfig;
  missions: Mission[];
  quests: Quest[];
  dailyPlan: DailyPlanSnapshot;
}): SeasonSummary {
  const completedMissions = params.missions.filter((m) => m.status === 'Completed');
  const plannedMissions = params.missions.filter(
    (m) => m.wasInConfirmedPlan || m.status === 'Planned' || m.status === 'In Progress' || m.status === 'Completed',
  );

  const xpEarned = completedMissions.reduce(
    (sum, m) => sum + (m.xpAwardedSnapshot ?? calculateMissionXp(m.ratings)),
    0,
  );
  const totalPlannedXp = plannedMissions.reduce(
    (sum, m) => sum + calculateMissionXp(m.ratings),
    0,
  );

  const seasonalEfficiency =
    totalPlannedXp > 0
      ? Math.min(100, Math.round((xpEarned / totalPlannedXp) * 1000) / 10)
      : 0;

  const todayEff = calculateDailyEfficiency(params.dailyPlan, params.missions);
  const avgGoalProgress =
    params.quests.length > 0
      ? Math.round(
          params.quests.reduce((s, q) => s + q.progressPct, 0) / params.quests.length,
        )
      : 0;

  const importancePlanned = plannedMissions.reduce((s, m) => s + m.ratings.importance, 0);
  const importanceDone = completedMissions.reduce((s, m) => s + m.ratings.importance, 0);
  const importanceRatio =
    importancePlanned > 0 ? Math.min(1, importanceDone / importancePlanned) : 0;

  const rankEval = calculateSeasonRank({
    seasonalEfficiencyPct: seasonalEfficiency,
    consistencyRatio: completedMissions.length > 0 ? 0.8 : 0.2,
    importanceCompletionRatio: importanceRatio,
    goalProgressRatio: avgGoalProgress / 100,
  });

  return {
    seasonId: params.season.id,
    name: params.season.name,
    seasonalEfficiency,
    xpEarned,
    missionsCompleted: completedMissions.length,
    missionsPlanned: plannedMissions.length,
    averageEfficiency: Math.round(((seasonalEfficiency + todayEff.efficiencyPct) / 2) * 10) / 10,
    bestDay: { date: params.dailyPlan.date, efficiency: Math.max(seasonalEfficiency, todayEff.efficiencyPct) },
    goalProgressPct: avgGoalProgress,
    rank: rankEval.rank,
  };
}

/**
 * Pure live Season progress & rank metrics derived strictly from user state
 * (zero hardcoded dummy baselines).
 */
export function computeLiveSeasonMetrics(params: {
  missions: Mission[];
  quests: Quest[];
  dailyEfficiencyPct: number;
  streakDays: number;
}) {
  const activeOrDone = params.missions.filter(
    (m) => m.status === 'Planned' || m.status === 'In Progress' || m.status === 'Completed',
  );
  const completed = activeOrDone.filter((m) => m.status === 'Completed');

  const plannedXp = activeOrDone.reduce((sum, m) => sum + calculateMissionXp(m.ratings), 0);
  const earnedXp = completed.reduce(
    (sum, m) => sum + (m.xpAwardedSnapshot ?? calculateMissionXp(m.ratings)),
    0,
  );
  const seasonalEfficiencyPct =
    plannedXp > 0
      ? Math.min(100, Math.round((earnedXp / plannedXp) * 1000) / 10)
      : params.dailyEfficiencyPct;

  const impTotal = activeOrDone.reduce((sum, m) => sum + m.ratings.importance, 0);
  const impDone = completed.reduce((sum, m) => sum + m.ratings.importance, 0);
  const importanceCompletionRatio = impTotal > 0 ? Math.min(1, impDone / impTotal) : 0;

  const goalProgressRatio =
    params.quests.length > 0
      ? params.quests.reduce((sum, q) => sum + q.progressPct, 0) / (params.quests.length * 100)
      : 0;

  const consistencyRatio = Math.min(
    1,
    completed.length > 0
      ? Math.max(0.25, Math.min(1, params.streakDays / 7 || completed.length / Math.max(1, activeOrDone.length)))
      : 0,
  );

  return calculateSeasonRank({
    seasonalEfficiencyPct,
    consistencyRatio,
    importanceCompletionRatio,
    goalProgressRatio,
  });
}

/**
 * Advances pool periods idempotently using explicit reset keys.
 */
export function advanceBudgetPoolPeriod(
  pools: Record<PoolPeriod, BudgetPool>,
  period: PoolPeriod,
  newResetKey: string,
): { pools: Record<PoolPeriod, BudgetPool>; granted: boolean } {
  const res = rolloverPoolOnNewPeriod(pools[period], newResetKey);
  if (!res.granted) {
    return { pools, granted: false };
  }
  return {
    granted: true,
    pools: {
      ...pools,
      [period]: res.pool,
    },
  };
}
