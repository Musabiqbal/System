import { describe, expect, it } from 'vitest';
import {
  advanceBudgetPoolPeriod,
  applyProspectiveCapChange,
  applyPurchaseToWalletAndPools,
  archiveCurrentSeason,
  calculateDailyEfficiency,
  calculateMissionXp,
  calculateRewardXpCostForPurchase,
  calculateSeasonRank,
  calculateUnlockableRewardPaise,
  completeMissionIdempotent,
  computeLiveSeasonMetrics,
  confirmDailyPlan,
  evaluateAchievements,
  getDaysUntilDate,
  getDiscretionarySpendingCapacityPaise,
  getPlayerTitle,
  getWalletSummary,
  isWithinQuietHours,
  purchaseThemeUnlock,
  recommendBudgetCaps,
  rolloverPoolOnNewPeriod,
  rupeesToPaise,
  shouldPlayAlarmAudio,
  transferBetweenWalletAndSavings,
  undoMissionCompletion,
} from '../index';
import type { BudgetPool, Mission, PlayerProfile, PoolPeriod, QuietHoursConfig } from '../types';

const baseProfile: PlayerProfile = {
  id: 'player-1',
  callsign: 'MK-01',
  lifetimeXp: 0,
  level: 1,
  title: 'Awakening',
  attributes: {
    knowledge: 10,
    discipline: 10,
    execution: 10,
    creativity: 10,
    consistency: 10,
  },
  spendableRewardXp: 0,
  currentStreakDays: 1,
};

function makeMission(overrides: Partial<Mission> = {}): Mission {
  return {
    id: 'm-1',
    title: 'Test mission',
    category: 'Knowledge',
    ratings: { difficulty: 2, time: 1, importance: 3, effort: 2 },
    priority: 'medium',
    status: 'Planned',
    subtasks: [],
    isRewardEligible: false,
    wasInConfirmedPlan: true,
    createdAt: '2026-12-07T08:00:00Z',
    ...overrides,
  };
}

describe('XP and Player Progression', () => {
  it('computes exact Task XP within 24..80 bounds', () => {
    expect(calculateMissionXp({ difficulty: 1, time: 1, importance: 1, effort: 1 })).toBe(24);
    expect(calculateMissionXp({ difficulty: 1, time: 1, importance: 1, effort: 2 })).toBe(27);
    expect(calculateMissionXp({ difficulty: 2, time: 1, importance: 3, effort: 2 })).toBe(39);
    expect(calculateMissionXp({ difficulty: 4, time: 4, importance: 3, effort: 5 })).toBe(65);
    expect(calculateMissionXp({ difficulty: 5, time: 5, importance: 5, effort: 5 })).toBe(80);
  });

  it('prevents duplicate XP on repeated completion and reverses cleanly on undo', () => {
    const mission = makeMission({ isRewardEligible: true });
    const first = completeMissionIdempotent(mission, baseProfile, '2026-12-07T10:00:00Z');
    expect(first.applied).toBe(true);
    expect(first.awardedPermanentXp).toBe(39);
    expect(first.awardedRewardXp).toBe(39);

    const second = completeMissionIdempotent(first.mission, first.profile, '2026-12-07T10:01:00Z');
    expect(second.applied).toBe(false);
    expect(second.profile.lifetimeXp).toBe(39);

    const undone = undoMissionCompletion(first.mission, first.profile, 'Planned');
    expect(undone.revertedPermanentXp).toBe(39);
    expect(undone.profile.lifetimeXp).toBe(0);
    expect(undone.profile.spendableRewardXp).toBe(0);
    expect(undone.profile.attributes).toEqual(baseProfile.attributes);
  });

  it('maps player levels to expected titles', () => {
    expect(getPlayerTitle(1)).toBe('Awakening');
    expect(getPlayerTitle(8)).toBe('Initiate');
    expect(getPlayerTitle(15)).toBe('Apprentice');
    expect(getPlayerTitle(25)).toBe('Adept');
    expect(getPlayerTitle(35)).toBe('Elite');
    expect(getPlayerTitle(45)).toBe('Veteran');
    expect(getPlayerTitle(60)).toBe('Master');
    expect(getPlayerTitle(85)).toBe('Transcendent');
  });
});

describe('Daily Efficiency & Seasons', () => {
  it('freezes planned XP denominator on confirm and caps efficiency at 100%', () => {
    const m1 = makeMission({ id: 'm-1', ratings: { difficulty: 2, time: 1, importance: 3, effort: 2 } }); // 39 XP
    const m2 = makeMission({ id: 'm-2', ratings: { difficulty: 1, time: 1, importance: 1, effort: 1 } }); // 24 XP
    const snapshot = confirmDailyPlan('2026-12-07', [m1, m2]);
    expect(snapshot.frozenPlannedXp).toBe(63);

    const bonusMission = makeMission({
      id: 'm-bonus',
      wasInConfirmedPlan: false,
      status: 'Completed',
      xpAwardedSnapshot: 50,
    });

    const completedM1 = { ...m1, status: 'Completed' as const, xpAwardedSnapshot: 39 };
    const report = calculateDailyEfficiency(snapshot, [completedM1, m2, bonusMission]);

    expect(report.plannedDenominatorXp).toBe(63);
    expect(report.completedPlannedXp).toBe(39);
    expect(report.bonusUnplannedXp).toBe(50);
    expect(report.efficiencyPct).toBeCloseTo(61.9, 1);

    const completedM2 = { ...m2, status: 'Completed' as const, xpAwardedSnapshot: 24 };
    const fullReport = calculateDailyEfficiency(snapshot, [completedM1, completedM2, bonusMission]);
    expect(fullReport.efficiencyPct).toBe(100);
  });

  it('calculates seasonal rank from multi-factor score', () => {
    expect(
      calculateSeasonRank({
        seasonalEfficiencyPct: 92,
        consistencyRatio: 0.95,
        importanceCompletionRatio: 0.9,
        goalProgressRatio: 0.88,
      }).rank,
    ).toBe('S');
    expect(
      calculateSeasonRank({
        seasonalEfficiencyPct: 40,
        consistencyRatio: 0.3,
        importanceCompletionRatio: 0.4,
        goalProgressRatio: 0.2,
      }).rank,
    ).toBe('D');
  });
});

describe('Wallet, Split Payments, Rollover Pools & Reward Economy', () => {
  const makePools = (): Record<PoolPeriod, BudgetPool> => ({
    daily: {
      period: 'daily',
      capPaise: rupeesToPaise(40),
      remainingPaise: rupeesToPaise(40),
      rolloverPaise: 0,
      lastResetKey: '2026-12-07',
    },
    weekly: {
      period: 'weekly',
      capPaise: rupeesToPaise(250),
      remainingPaise: rupeesToPaise(250),
      rolloverPaise: 0,
      lastResetKey: '2026-W49',
    },
    monthly: {
      period: 'monthly',
      capPaise: rupeesToPaise(1000),
      remainingPaise: rupeesToPaise(1000),
      rolloverPaise: 0,
      lastResetKey: '2026-12',
    },
  });

  it('validates split payments and deducts full purchase once across all 3 pools', () => {
    const balances = {
      cashPaise: rupeesToPaise(600),
      onlinePaise: rupeesToPaise(900),
      savingsLockerPaise: rupeesToPaise(2000),
    };
    const pools = makePools();

    const badSplit = applyPurchaseToWalletAndPools({
      balances,
      pools,
      totalAmountPaise: rupeesToPaise(500),
      paymentMethod: 'split',
      split: { cashPaise: rupeesToPaise(200), onlinePaise: rupeesToPaise(250) },
    });
    expect(badSplit.ok).toBe(false);

    const goodSplit = applyPurchaseToWalletAndPools({
      balances,
      pools,
      totalAmountPaise: rupeesToPaise(500),
      paymentMethod: 'split',
      split: { cashPaise: rupeesToPaise(200), onlinePaise: rupeesToPaise(300) },
    });
    expect(goodSplit.ok).toBe(true);
    if (!goodSplit.ok) return;

    expect(goodSplit.balances.cashPaise).toBe(rupeesToPaise(400));
    expect(goodSplit.balances.onlinePaise).toBe(rupeesToPaise(600));
    expect(goodSplit.pools.daily.remainingPaise).toBe(rupeesToPaise(-460));
    expect(goodSplit.pools.weekly.remainingPaise).toBe(rupeesToPaise(-250));
    expect(goodSplit.pools.monthly.remainingPaise).toBe(rupeesToPaise(500));
  });

  it('keeps savings transfers zero-sum and separates available vs owned money', () => {
    const initial = {
      cashPaise: rupeesToPaise(300),
      onlinePaise: rupeesToPaise(700),
      savingsLockerPaise: rupeesToPaise(1500),
    };
    expect(getWalletSummary(initial).availablePaise).toBe(rupeesToPaise(1000));
    expect(getWalletSummary(initial).totalOwnedPaise).toBe(rupeesToPaise(2500));

    const moved = transferBetweenWalletAndSavings(initial, 'to_savings', 'online', rupeesToPaise(200));
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(getWalletSummary(moved.balances).availablePaise).toBe(rupeesToPaise(800));
    expect(getWalletSummary(moved.balances).totalOwnedPaise).toBe(rupeesToPaise(2500));
  });

  it('handles independent rollover math and idempotent reset keys', () => {
    const pools = makePools();
    // Spend ₹15 on daily (remaining ₹25)
    pools.daily.remainingPaise = rupeesToPaise(25);
    const nextDay = rolloverPoolOnNewPeriod(pools.daily, '2026-12-08');
    expect(nextDay.granted).toBe(true);
    expect(nextDay.pool.remainingPaise).toBe(rupeesToPaise(65));

    // Duplicate reset on same key must not double-grant
    const dup = rolloverPoolOnNewPeriod(nextDay.pool, '2026-12-08');
    expect(dup.granted).toBe(false);
    expect(dup.pool.remainingPaise).toBe(rupeesToPaise(65));

    // Spend ₹0 -> rollover 40 + cap 40 = 80
    const unused: BudgetPool = {
      period: 'daily',
      capPaise: rupeesToPaise(40),
      remainingPaise: rupeesToPaise(40),
      rolloverPaise: 0,
      lastResetKey: '2026-12-07',
    };
    expect(rolloverPoolOnNewPeriod(unused, '2026-12-08').pool.remainingPaise).toBe(rupeesToPaise(80));
  });

  it('preserves existing balance on prospective cap change & computes lowest-pool capacity', () => {
    const pools = makePools();
    pools.daily.remainingPaise = rupeesToPaise(65);
    pools.weekly.remainingPaise = rupeesToPaise(50);
    pools.monthly.remainingPaise = rupeesToPaise(400);
    expect(getDiscretionarySpendingCapacityPaise(pools)).toBe(rupeesToPaise(50));

    const revised = applyProspectiveCapChange(
      pools.daily,
      rupeesToPaise(30),
      'Stretch savings before next pocket money',
      '2026-12-07T12:00:00Z',
      'adj-1',
    );
    expect(revised.pool.capPaise).toBe(rupeesToPaise(30));
    expect(revised.pool.remainingPaise).toBe(rupeesToPaise(65)); // preserved!
    expect(revised.record.previousCapPaise).toBe(rupeesToPaise(40));
  });

  it('bounds unlockable rewards and exempts unavoidable expenses from reward XP deduction', () => {
    const pools = makePools();
    const reward = calculateUnlockableRewardPaise({
      spendableRewardXp: 500, // worth ₹50 at 10 XP/₹1
      config: {
        xpPerRupee: 10,
        dailyRewardCapPaise: rupeesToPaise(40),
        dailyRewardEarnedPaise: rupeesToPaise(10), // ₹30 daily reward cap left
      },
      pools, // daily pool ₹40 left
    });
    expect(reward.unlockablePaise).toBe(rupeesToPaise(30));

    const unavoidable = calculateRewardXpCostForPurchase({
      amountPaise: rupeesToPaise(50),
      isUnavoidable: true,
      xpPerRupee: 10,
      currentSpendableRewardXp: 200,
    });
    expect(unavoidable.xpToDeduct).toBe(0);
    expect(unavoidable.nextSpendableRewardXp).toBe(200);

    const discretionary = calculateRewardXpCostForPurchase({
      amountPaise: rupeesToPaise(15),
      isUnavoidable: false,
      xpPerRupee: 10,
      currentSpendableRewardXp: 200,
    });
    expect(discretionary.xpToDeduct).toBe(150);
    expect(discretionary.nextSpendableRewardXp).toBe(50);
  });
});

describe('Notifications & Quiet Hours', () => {
  it('suppresses alarm audio during overnight Quiet Hours', () => {
    const config: QuietHoursConfig = {
      enabled: true,
      startTime: '22:30',
      endTime: '07:00',
      allowUrgentOverride: false,
    };

    const lateNight = new Date('2026-12-07T23:15:00');
    const earlyMorning = new Date('2026-12-08T06:45:00');
    const afternoon = new Date('2026-12-07T14:00:00');

    expect(isWithinQuietHours(lateNight, config)).toBe(true);
    expect(isWithinQuietHours(earlyMorning, config)).toBe(true);
    expect(isWithinQuietHours(afternoon, config)).toBe(false);

    expect(shouldPlayAlarmAudio({ priority: 'alarm' }, config, lateNight)).toEqual({
      playAudio: false,
      suppressedByQuietHours: true,
    });
    expect(shouldPlayAlarmAudio({ priority: 'alarm' }, config, afternoon)).toEqual({
      playAudio: true,
      suppressedByQuietHours: false,
    });
  });
});

describe('XP Theme Armory', () => {
  it('unlocks themes using Spendable Reward XP without touching Permanent Lifetime XP', () => {
    const profile: PlayerProfile = {
      ...baseProfile,
      lifetimeXp: 1500,
      spendableRewardXp: 150,
    };

    const tooExpensive = purchaseThemeUnlock({
      themeId: 'midnight_circuit', // 300 R-XP
      unlockedThemes: ['zine_collage_tech'],
      profile,
      nowIso: '2026-12-07T18:00:00Z',
    });
    expect(tooExpensive.ok).toBe(false);

    const unlocked = purchaseThemeUnlock({
      themeId: 'cyan_lab_noir', // 120 R-XP
      unlockedThemes: ['zine_collage_tech'],
      profile,
      nowIso: '2026-12-07T18:01:00Z',
    });
    expect(unlocked.ok).toBe(true);
    if (!unlocked.ok) return;

    expect(unlocked.unlockedThemes).toContain('cyan_lab_noir');
    expect(unlocked.profile.spendableRewardXp).toBe(30);
    expect(unlocked.profile.lifetimeXp).toBe(1500);
    expect(unlocked.ledgerEntry?.sourceType).toBe('theme_unlock');
  });
});

describe('Season Archive & Rollover Advancement', () => {
  it('archives season summary and advances budget pool period idempotently', () => {
    const m1 = makeMission({ id: 'm-s1', status: 'Completed', xpAwardedSnapshot: 39 });
    const m2 = makeMission({ id: 'm-s2', status: 'Planned' });
    const plan = confirmDailyPlan('2026-12-07', [m1, m2]);

    const summary = archiveCurrentSeason({
      season: {
        id: 's-1',
        name: 'S01',
        durationType: '14d',
        durationDays: 14,
        startDate: '2026-12-01',
        endDate: '2026-12-14',
      },
      missions: [m1, m2],
      quests: [],
      dailyPlan: plan,
    });
    expect(summary.missionsCompleted).toBe(1);
    expect(summary.missionsPlanned).toBe(2);
    expect(summary.xpEarned).toBe(39);

    const pools: Record<PoolPeriod, BudgetPool> = {
      daily: {
        period: 'daily',
        capPaise: rupeesToPaise(40),
        remainingPaise: rupeesToPaise(25),
        rolloverPaise: 0,
        lastResetKey: '2026-12-07',
      },
      weekly: {
        period: 'weekly',
        capPaise: rupeesToPaise(250),
        remainingPaise: rupeesToPaise(250),
        rolloverPaise: 0,
        lastResetKey: '2026-W49',
      },
      monthly: {
        period: 'monthly',
        capPaise: rupeesToPaise(1000),
        remainingPaise: rupeesToPaise(1000),
        rolloverPaise: 0,
        lastResetKey: '2026-12',
      },
    };
    const rolled = advanceBudgetPoolPeriod(pools, 'daily', '2026-12-08');
    expect(rolled.granted).toBe(true);
    expect(rolled.pools.daily.remainingPaise).toBe(rupeesToPaise(65));
    const dup = advanceBudgetPoolPeriod(rolled.pools, 'daily', '2026-12-08');
    expect(dup.granted).toBe(false);
  });
});

describe('Achievements Auto-Unlock Engine', () => {
  it('unlocks First Awakening and Deep Focus permanently once targets are met', () => {
    const res = evaluateAchievements({
      achievements: [
        {
          id: 'a-1',
          code: 'FIRST_AWAKENING',
          name: 'First Awakening',
          description: 'Complete 1 mission',
          progressCurrent: 0,
          progressTarget: 1,
        },
        {
          id: 'a-2',
          code: 'DEEP_FOCUS',
          name: 'Deep Focus',
          description: 'Complete 5 focus blocks',
          progressCurrent: 0,
          progressTarget: 5,
        },
      ],
      missions: [makeMission({ status: 'Completed' })],
      quests: [],
      focusMinutesTotal: 125,
      nowIso: '2026-12-07T23:20:00Z',
    });

    expect(res.newlyUnlocked).toHaveLength(2);
    expect(res.achievements[0].unlockedAt).toBe('2026-12-07T23:20:00Z');
    expect(res.achievements[1].unlockedAt).toBe('2026-12-07T23:20:00Z');
  });

  it('computes honest live Season Rank without hardcoded dummy floors', () => {
    const emptyEval = computeLiveSeasonMetrics({
      missions: [],
      quests: [],
      dailyEfficiencyPct: 0,
      streakDays: 0,
    });
    expect(emptyEval.rank).toBe('E');
    expect(emptyEval.compositeScore).toBe(0);

    const strongEval = computeLiveSeasonMetrics({
      missions: [
        makeMission({ id: 'm1', status: 'Completed' }),
        makeMission({ id: 'm2', status: 'Completed' }),
      ],
      quests: [
        {
          id: 'q1',
          title: 'Main',
          description: '',
          type: 'main',
          progressPct: 100,
        },
      ],
      dailyEfficiencyPct: 100,
      streakDays: 7,
    });
    expect(strongEval.rank).toBe('S');
    expect(strongEval.compositeScore).toBe(100);
  });
});

describe('12-Day Wallet Budget Cap Math', () => {
  it('computes ₹30/day cleanly for ₹362.21 across 12 days until next expected income', () => {
    expect(getDaysUntilDate('2026-12-20', '2026-12-08')).toBe(12);
    const rec = recommendBudgetCaps({
      availableCashPlusOnlinePaise: 36221,
      upcomingKnownExpensesPaise: 0,
      protectedSavingsReservePaise: 0,
      daysUntilNextIncome: 12,
    });
    expect(rec.suggestedDailyCapPaise).toBe(rupeesToPaise(30));
  });
});
