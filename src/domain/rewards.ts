import { getDiscretionarySpendingCapacityPaise } from './finance';
import type { BudgetPool, PoolPeriod, RewardEconomyConfig } from './types';

/**
 * Calculates how much reward money (in paise) can be unlocked from earned Spendable Reward XP,
 * strictly bounded by:
 * 1) Spendable Reward XP balance
 * 2) Daily reward allowance remaining
 * 3) Lowest remaining budget pool capacity
 */
export function calculateUnlockableRewardPaise(params: {
  spendableRewardXp: number;
  config: RewardEconomyConfig;
  pools: Record<PoolPeriod, BudgetPool>;
}): {
  xpBackedPaise: number;
  dailyAllowanceRemainingPaise: number;
  budgetCapacityPaise: number;
  unlockablePaise: number;
} {
  const xpPerRupee = Math.max(1, params.config.xpPerRupee);
  const xpBackedPaise = Math.floor((Math.max(0, params.spendableRewardXp) / xpPerRupee) * 100);
  const dailyAllowanceRemainingPaise = Math.max(
    0,
    params.config.dailyRewardCapPaise - params.config.dailyRewardEarnedPaise,
  );
  const budgetCapacityPaise = getDiscretionarySpendingCapacityPaise(params.pools);

  const unlockablePaise = Math.max(
    0,
    Math.min(xpBackedPaise, dailyAllowanceRemainingPaise, budgetCapacityPaise),
  );

  return {
    xpBackedPaise,
    dailyAllowanceRemainingPaise,
    budgetCapacityPaise,
    unlockablePaise,
  };
}

/**
 * Computes spendable reward XP deduction for a discretionary purchase.
 * Unavoidable expenses must NEVER deduct reward XP.
 */
export function calculateRewardXpCostForPurchase(params: {
  amountPaise: number;
  isUnavoidable: boolean;
  xpPerRupee: number;
  currentSpendableRewardXp: number;
}): {
  xpToDeduct: number;
  nextSpendableRewardXp: number;
  exceededEarnedRewardXp: boolean;
} {
  if (params.isUnavoidable) {
    return {
      xpToDeduct: 0,
      nextSpendableRewardXp: params.currentSpendableRewardXp,
      exceededEarnedRewardXp: false,
    };
  }

  const requiredXp = Math.ceil((params.amountPaise / 100) * Math.max(1, params.xpPerRupee));
  const exceededEarnedRewardXp = requiredXp > params.currentSpendableRewardXp;
  const xpToDeduct = Math.min(params.currentSpendableRewardXp, requiredXp);

  return {
    xpToDeduct,
    nextSpendableRewardXp: Math.max(0, params.currentSpendableRewardXp - xpToDeduct),
    exceededEarnedRewardXp,
  };
}
