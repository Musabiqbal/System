import type {
  BudgetPool,
  CapAdjustmentRecord,
  PaymentMethod,
  PoolPeriod,
  SplitPaymentContribution,
  WalletBalances,
} from './types';

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100;
}

export function formatINR(paise: number): string {
  const rupees = paiseToRupees(paise);
  const hasDecimals = Math.abs(paise % 100) !== 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function getWalletSummary(balances: WalletBalances): {
  availablePaise: number;
  savingsLockerPaise: number;
  totalOwnedPaise: number;
} {
  const availablePaise = balances.cashPaise + balances.onlinePaise;
  return {
    availablePaise,
    savingsLockerPaise: balances.savingsLockerPaise,
    totalOwnedPaise: availablePaise + balances.savingsLockerPaise,
  };
}

export function validateSplitPayment(
  totalAmountPaise: number,
  paymentMethod: PaymentMethod,
  split?: SplitPaymentContribution,
): { ok: true; cashPaise: number; onlinePaise: number } | { ok: false; error: string } {
  if (!Number.isInteger(totalAmountPaise) || totalAmountPaise <= 0) {
    return { ok: false, error: 'Transaction amount must be greater than zero.' };
  }

  if (paymentMethod === 'cash') {
    return { ok: true, cashPaise: totalAmountPaise, onlinePaise: 0 };
  }

  if (paymentMethod === 'online') {
    return { ok: true, cashPaise: 0, onlinePaise: totalAmountPaise };
  }

  if (!split) {
    return { ok: false, error: 'Split payment requires both cash and online contributions.' };
  }

  if (split.cashPaise < 0 || split.onlinePaise < 0) {
    return { ok: false, error: 'Split payment contributions cannot be negative.' };
  }

  if (split.cashPaise + split.onlinePaise !== totalAmountPaise) {
    return {
      ok: false,
      error: `Split contributions (${formatINR(split.cashPaise + split.onlinePaise)}) must equal total (${formatINR(totalAmountPaise)}).`,
    };
  }

  return { ok: true, cashPaise: split.cashPaise, onlinePaise: split.onlinePaise };
}

/**
 * Applies a purchase (discretionary or unavoidable) atomically across wallet + all 3 pools.
 * Deducts totalAmountPaise from each pool ONCE, even for split payments.
 */
export function applyPurchaseToWalletAndPools(params: {
  balances: WalletBalances;
  pools: Record<PoolPeriod, BudgetPool>;
  totalAmountPaise: number;
  paymentMethod: PaymentMethod;
  split?: SplitPaymentContribution;
}):
  | {
      ok: true;
      balances: WalletBalances;
      pools: Record<PoolPeriod, BudgetPool>;
      cashDeductedPaise: number;
      onlineDeductedPaise: number;
    }
  | { ok: false; error: string } {
  const validation = validateSplitPayment(
    params.totalAmountPaise,
    params.paymentMethod,
    params.split,
  );
  if (!validation.ok) return validation;

  const { cashPaise, onlinePaise } = validation;

  if (params.balances.cashPaise < cashPaise) {
    return { ok: false, error: 'Insufficient physical cash balance for this purchase.' };
  }
  if (params.balances.onlinePaise < onlinePaise) {
    return { ok: false, error: 'Insufficient online balance for this purchase.' };
  }

  const nextBalances: WalletBalances = {
    ...params.balances,
    cashPaise: params.balances.cashPaise - cashPaise,
    onlinePaise: params.balances.onlinePaise - onlinePaise,
  };

  // Deduct the full purchase once from each of daily, weekly, and monthly pools.
  const nextPools: Record<PoolPeriod, BudgetPool> = {
    daily: {
      ...params.pools.daily,
      remainingPaise: params.pools.daily.remainingPaise - params.totalAmountPaise,
    },
    weekly: {
      ...params.pools.weekly,
      remainingPaise: params.pools.weekly.remainingPaise - params.totalAmountPaise,
    },
    monthly: {
      ...params.pools.monthly,
      remainingPaise: params.pools.monthly.remainingPaise - params.totalAmountPaise,
    },
  };

  return {
    ok: true,
    balances: nextBalances,
    pools: nextPools,
    cashDeductedPaise: cashPaise,
    onlineDeductedPaise: onlinePaise,
  };
}

/**
 * Savings transfer must neither create nor destroy money.
 */
export function transferBetweenWalletAndSavings(
  balances: WalletBalances,
  direction: 'to_savings' | 'from_savings',
  sourceOrDest: 'cash' | 'online',
  amountPaise: number,
): { ok: true; balances: WalletBalances } | { ok: false; error: string } {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    return { ok: false, error: 'Transfer amount must be positive.' };
  }

  if (direction === 'to_savings') {
    const available = sourceOrDest === 'cash' ? balances.cashPaise : balances.onlinePaise;
    if (available < amountPaise) {
      return { ok: false, error: `Insufficient ${sourceOrDest} balance to move into savings.` };
    }
    return {
      ok: true,
      balances: {
        cashPaise: sourceOrDest === 'cash' ? balances.cashPaise - amountPaise : balances.cashPaise,
        onlinePaise:
          sourceOrDest === 'online' ? balances.onlinePaise - amountPaise : balances.onlinePaise,
        savingsLockerPaise: balances.savingsLockerPaise + amountPaise,
      },
    };
  }

  if (balances.savingsLockerPaise < amountPaise) {
    return { ok: false, error: 'Insufficient funds in savings locker.' };
  }

  return {
    ok: true,
    balances: {
      cashPaise: sourceOrDest === 'cash' ? balances.cashPaise + amountPaise : balances.cashPaise,
      onlinePaise:
        sourceOrDest === 'online' ? balances.onlinePaise + amountPaise : balances.onlinePaise,
      savingsLockerPaise: balances.savingsLockerPaise - amountPaise,
    },
  };
}

/**
 * Discretionary spending capacity is the lowest remaining balance among the three pools.
 * Pools are never summed together.
 */
export function getDiscretionarySpendingCapacityPaise(
  pools: Record<PoolPeriod, BudgetPool>,
): number {
  return Math.max(
    0,
    Math.min(pools.daily.remainingPaise, pools.weekly.remainingPaise, pools.monthly.remainingPaise),
  );
}

/**
 * Independent rollover reset for a pool.
 * Idempotent on resetKey so duplicate resets cannot double-grant allowance.
 * Example: cap=40, remaining=40 -> next = 80 (40 rollover + 40 new cap).
 *          cap=40, remaining=25 -> next = 65 (25 rollover + 40 new cap).
 */
export function rolloverPoolOnNewPeriod(
  pool: BudgetPool,
  newResetKey: string,
): { pool: BudgetPool; granted: boolean } {
  if (pool.lastResetKey === newResetKey) {
    return { pool, granted: false };
  }

  const carriedRollover = Math.max(0, pool.remainingPaise);
  return {
    granted: true,
    pool: {
      ...pool,
      rolloverPaise: carriedRollover,
      remainingPaise: carriedRollover + pool.capPaise,
      lastResetKey: newResetKey,
    },
  };
}

/**
 * Prospective cap change for Reconsider Budget.
 * Preserves existing pool remaining balance and records adjustment history.
 */
export function applyProspectiveCapChange(
  pool: BudgetPool,
  newCapPaise: number,
  reason: string,
  adjustedAtIso: string,
  id: string,
): { pool: BudgetPool; record: CapAdjustmentRecord } {
  const safeNewCap = Math.max(0, Math.round(newCapPaise));
  const record: CapAdjustmentRecord = {
    id,
    period: pool.period,
    previousCapPaise: pool.capPaise,
    newCapPaise: safeNewCap,
    preservedBalancePaise: pool.remainingPaise,
    reason,
    adjustedAt: adjustedAtIso,
  };

  return {
    pool: {
      ...pool,
      capPaise: safeNewCap,
    },
    record,
  };
}

export function getLocalTodayYmd(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysUntilDate(
  targetYmd: string,
  todayYmd: string = getLocalTodayYmd(),
): number {
  const [ty, tm, td] = todayYmd.split('-').map(Number);
  const [ey, em, ed] = targetYmd.split('-').map(Number);
  if (!ty || !tm || !td || !ey || !em || !ed) return 1;
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const targetUtc = Date.UTC(ey, em - 1, ed);
  return Math.max(1, Math.round((targetUtc - todayUtc) / 86_400_000));
}

export interface BudgetRecommendationInput {
  availableCashPlusOnlinePaise: number;
  upcomingKnownExpensesPaise: number;
  protectedSavingsReservePaise: number;
  daysUntilNextIncome: number;
}

export function recommendBudgetCaps(input: BudgetRecommendationInput): {
  safeSpendablePaise: number;
  suggestedDailyCapPaise: number;
  suggestedWeeklyCapPaise: number;
  suggestedMonthlyCapPaise: number;
} {
  const days = Math.max(1, Math.round(input.daysUntilNextIncome));
  const safeSpendablePaise = Math.max(
    0,
    input.availableCashPlusOnlinePaise -
      input.upcomingKnownExpensesPaise -
      input.protectedSavingsReservePaise,
  );

  // Round to whole ₹1 (100 paise) so wallet / remaining-days math stays exact and intuitive (e.g. ₹362.21 / 12 = ₹30)
  const roundToRupee = (paise: number) => Math.max(0, Math.round(paise / 100) * 100);

  const rawDaily = safeSpendablePaise / days;
  const suggestedDailyCapPaise = roundToRupee(rawDaily);
  const suggestedWeeklyCapPaise = roundToRupee(Math.min(safeSpendablePaise, rawDaily * 7));
  const suggestedMonthlyCapPaise = roundToRupee(Math.min(safeSpendablePaise, rawDaily * 30));

  return {
    safeSpendablePaise,
    suggestedDailyCapPaise,
    suggestedWeeklyCapPaise,
    suggestedMonthlyCapPaise,
  };
}
