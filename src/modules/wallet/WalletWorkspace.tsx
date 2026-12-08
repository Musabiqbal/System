import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRightLeft,
  CalendarClock,
  CheckCircle2,
  Coins,
  Lock,
  Palette,
  PiggyBank,
  Plus,
  SlidersHorizontal,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  calculateUnlockableRewardPaise,
  formatINR,
  getDaysUntilDate,
  getDiscretionarySpendingCapacityPaise,
  getLocalTodayYmd,
  getWalletSummary,
  recommendBudgetCaps,
  rupeesToPaise,
  type BudgetPool,
  type CapAdjustmentRecord,
  type Contact,
  type ExpectedIncome,
  type FinancialTransaction,
  type PaymentMethod,
  type PoolPeriod,
  type RewardEconomyConfig,
  type RewardXpEntry,
  type VisualDirectionId,
  type WalletBalances,
} from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';
import { ThemeArmoryView } from '../themes/ThemeArmoryView';

export type WalletSubTab = 'spend' | 'budget' | 'income' | 'themes';

interface WalletWorkspaceProps {
  activeSubTab?: WalletSubTab;
  onSubTabChange?: (tab: WalletSubTab) => void;
  wallet: WalletBalances;
  savingsGoalPaise: number;
  pools: Record<PoolPeriod, BudgetPool>;
  capHistory: CapAdjustmentRecord[];
  rewardXpLedger: RewardXpEntry[];
  spendableRewardXp: number;
  rewardConfig: RewardEconomyConfig;
  transactions: FinancialTransaction[];
  contacts: Contact[];
  expectedIncomes: ExpectedIncome[];
  activeDirection: VisualDirectionId;
  unlockedThemes: VisualDirectionId[];
  tokens: DirectionTokens;
  onRecordExpense: (params: {
    amountPaise: number;
    paymentMethod: PaymentMethod;
    cashPaise: number;
    onlinePaise: number;
    isUnavoidable: boolean;
    reason: string;
  }) => string | null;
  onSavingsTransfer: (
    direction: 'to_savings' | 'from_savings',
    rail: 'cash' | 'online',
    amountPaise: number,
  ) => string | null;
  onAdjustCap: (
    period: PoolPeriod,
    newCapPaise: number,
    reason: string,
    syncRemainingToday?: boolean,
  ) => void;
  onAddContact: (name: string) => void;
  onReceiveIncome: (params: {
    amountPaise: number;
    contactId: string;
    method: 'cash' | 'online';
    description: string;
  }) => void;
  onAddExpectedIncome: (params: {
    expectedAmountPaise: number;
    contactId: string;
    expectedDate: string;
    expectedPaymentMethod: 'cash' | 'online';
  }) => void;
  onDeleteExpectedIncome: (expectedId: string) => void;
  onReconcileExpected: (expectedId: string) => void;
  onPreviewTheme: (id: VisualDirectionId) => void;
  onUnlockTheme: (id: VisualDirectionId) => void;
  budgetSchedule: { weeklyStartDay: number; monthlyResetDay: number };
  onAdvancePeriod: (period: PoolPeriod) => boolean;
  onUpdateBudgetSchedule: (weeklyStartDay: number, monthlyResetDay: number) => void;
  onUpdateSavingsGoal: (goalPaise: number) => void;
}

export function WalletWorkspace({
  activeSubTab,
  onSubTabChange,
  wallet,
  savingsGoalPaise,
  pools,
  capHistory,
  rewardXpLedger,
  spendableRewardXp,
  rewardConfig,
  transactions,
  contacts,
  expectedIncomes,
  activeDirection,
  unlockedThemes,
  tokens,
  onRecordExpense,
  onSavingsTransfer,
  onAdjustCap,
  onAddContact,
  onReceiveIncome,
  onAddExpectedIncome,
  onDeleteExpectedIncome,
  onReconcileExpected,
  onPreviewTheme,
  onUnlockTheme,
  budgetSchedule,
  onAdvancePeriod,
  onUpdateBudgetSchedule,
  onUpdateSavingsGoal,
}: WalletWorkspaceProps) {
  const [internalSubTab, setInternalSubTab] = useState<WalletSubTab>('spend');
  const subTab = activeSubTab ?? internalSubTab;
  const setSubTab = (tab: WalletSubTab) => {
    setInternalSubTab(tab);
    onSubTabChange?.(tab);
  };

  // Expense form
  const [amount, setAmount] = useState('100');
  const [method, setMethod] = useState<PaymentMethod>('online');
  const [cashPart, setCashPart] = useState('40');
  const [onlinePart, setOnlinePart] = useState('60');
  const [isUnavoidable, setIsUnavoidable] = useState(false);
  const [reason, setReason] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Savings transfer form
  const [transferDir, setTransferDir] = useState<'to_savings' | 'from_savings'>('to_savings');
  const [transferRail, setTransferRail] = useState<'cash' | 'online'>('online');
  const [transferAmount, setTransferAmount] = useState('100');

  // Reconsider Budget form
  const todayYmd = getLocalTodayYmd();
  const nextPendingIncome = [...expectedIncomes]
    .filter((i) => i.status === 'pending')
    .sort((a, b) => a.expectedDate.localeCompare(b.expectedDate))[0];
  const inferredDays = nextPendingIncome
    ? getDaysUntilDate(nextPendingIncome.expectedDate, todayYmd)
    : 12;

  const [revisePeriod, setRevisePeriod] = useState<PoolPeriod>('daily');
  const [reviseCapRupees, setReviseCapRupees] = useState(
    String(Math.round(pools.daily.capPaise / 100)),
  );
  const [reviseReason, setReviseReason] = useState(
    'Sync daily cap to actual wallet & next expected income',
  );
  const [syncRemainingToday, setSyncRemainingToday] = useState(true);
  const [showAllLedger, setShowAllLedger] = useState(false);

  // Budget Recommendations Wizard inputs (0 deductions unless user enters reserves)
  const [wizKnownExpenses, setWizKnownExpenses] = useState('0');
  const [wizSavingsReserve, setWizSavingsReserve] = useState('0');
  const [wizDaysUntilIncome, setWizDaysUntilIncome] = useState(String(inferredDays));

  useEffect(() => {
    if (nextPendingIncome) {
      setWizDaysUntilIncome(String(getDaysUntilDate(nextPendingIncome.expectedDate, todayYmd)));
    }
  }, [nextPendingIncome?.expectedDate, todayYmd]);

  useEffect(() => {
    setReviseCapRupees(String(Math.round(pools[revisePeriod].capPaise / 100)));
  }, [revisePeriod, pools.daily.capPaise, pools.weekly.capPaise, pools.monthly.capPaise]);

  // Savings target inline edit
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraftRupees, setGoalDraftRupees] = useState(
    String(Math.round(savingsGoalPaise / 100)),
  );

  // Income & Contacts form
  const defaultFutureDate = (() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 12);
    return getLocalTodayYmd(dt);
  })();
  const [newContactName, setNewContactName] = useState('');
  const [incomeAmount, setIncomeAmount] = useState('500');
  const [incomeContactId, setIncomeContactId] = useState(contacts[0]?.id ?? 'c-dad');
  const [incomeMethod, setIncomeMethod] = useState<'cash' | 'online'>('online');
  const [incomeDesc, setIncomeDesc] = useState('Pocket allowance');

  // Schedule Expected Future Income form
  const [expAmount, setExpAmount] = useState('1000');
  const [expContactId, setExpContactId] = useState(contacts[0]?.id ?? 'c-dad');
  const [expMethod, setExpMethod] = useState<'cash' | 'online'>('online');
  const [expDate, setExpDate] = useState(defaultFutureDate);

  const activeIncomeContactId = contacts.some((c) => c.id === incomeContactId)
    ? incomeContactId
    : (contacts[0]?.id ?? 'c-dad');

  const summary = getWalletSummary(wallet);
  const discretionaryCapacity = getDiscretionarySpendingCapacityPaise(pools);
  const rewardInfo = calculateUnlockableRewardPaise({
    spendableRewardXp,
    config: rewardConfig,
    pools,
  });
  const rec = recommendBudgetCaps({
    availableCashPlusOnlinePaise: summary.availablePaise,
    upcomingKnownExpensesPaise: rupeesToPaise(Number(wizKnownExpenses) || 0),
    protectedSavingsReservePaise: rupeesToPaise(Number(wizSavingsReserve) || 0),
    daysUntilNextIncome: Math.max(1, Number(wizDaysUntilIncome) || 1),
  });

  const handleExpenseSubmit = (e: FormEvent) => {
    e.preventDefault();
    const totalPaise = rupeesToPaise(Number(amount) || 0);
    const err = onRecordExpense({
      amountPaise: totalPaise,
      paymentMethod: method,
      cashPaise: rupeesToPaise(Number(cashPart) || 0),
      onlinePaise: rupeesToPaise(Number(onlinePart) || 0),
      isUnavoidable,
      reason: reason.trim() || (isUnavoidable ? 'Necessary travel/supplies' : 'Discretionary purchase'),
    });
    setStatusMsg(err ? `Error: ${err}` : `Recorded ${formatINR(totalPaise)} cleanly.`);
    if (!err) setReason('');
  };

  const handleTransferSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = onSavingsTransfer(
      transferDir,
      transferRail,
      rupeesToPaise(Number(transferAmount) || 0),
    );
    setStatusMsg(err ? `Error: ${err}` : 'Savings locker transfer completed (zero-sum).');
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('spend')}
          className={
            subTab === 'spend'
              ? `${tokens.primaryButtonClass} px-3.5 py-2`
              : `${tokens.secondaryButtonClass} px-3.5 py-2`
          }
        >
          Wallet &amp; Spend
        </button>
        <button
          type="button"
          onClick={() => setSubTab('budget')}
          className={
            subTab === 'budget'
              ? `${tokens.primaryButtonClass} px-3.5 py-2`
              : `${tokens.secondaryButtonClass} px-3.5 py-2`
          }
        >
          Budget &amp; Reconsider
        </button>
        <button
          type="button"
          onClick={() => setSubTab('income')}
          className={
            subTab === 'income'
              ? `${tokens.primaryButtonClass} px-3.5 py-2`
              : `${tokens.secondaryButtonClass} px-3.5 py-2`
          }
        >
          Income &amp; Contacts
        </button>
        <button
          type="button"
          onClick={() => setSubTab('themes')}
          className={
            subTab === 'themes'
              ? `${tokens.primaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
              : `${tokens.secondaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
          }
        >
          <Palette className="w-3.5 h-3.5" />
          Theme Armory ({spendableRewardXp} R-XP)
        </button>
      </div>

      {statusMsg && (
        <div className={`${tokens.mutedPanelClass} px-4 py-2 text-xs font-mono ${tokens.accentCyan}`}>
          {statusMsg}
        </div>
      )}

      {subTab === 'spend' && (
        <div className="space-y-5">
          {/* 3 Balances */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className={`${tokens.cardClass} p-4`}>
              <div className="font-mono text-[11px] uppercase opacity-70">Physical Cash</div>
              <div className="font-display text-2xl font-bold mt-1">{formatINR(wallet.cashPaise)}</div>
            </div>
            <div className={`${tokens.cardClass} p-4`}>
              <div className="font-mono text-[11px] uppercase opacity-70">Online Balance</div>
              <div className="font-display text-2xl font-bold mt-1">{formatINR(wallet.onlinePaise)}</div>
              <div className={`text-xs font-mono mt-0.5 ${tokens.textMuted}`}>
                Available: {formatINR(summary.availablePaise)}
              </div>
            </div>
            <div className={`${tokens.cardElevatedClass} p-4 space-y-2`}>
              <div className="flex items-center justify-between">
                <div className="font-mono text-[11px] uppercase opacity-70 flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  Savings Locker
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGoalDraftRupees(String(Math.round(savingsGoalPaise / 100)));
                    setEditingGoal((v) => !v);
                  }}
                  className={`font-mono text-[10px] ${tokens.accentBlue} hover:underline`}
                >
                  Goal: {formatINR(savingsGoalPaise)}
                </button>
              </div>
              {editingGoal && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    value={goalDraftRupees}
                    onChange={(e) => setGoalDraftRupees(e.target.value)}
                    aria-label="Savings Locker target rupees"
                    className={`${tokens.inputClass} w-24 px-2 py-1 text-xs font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = Number(goalDraftRupees);
                      if (!Number.isNaN(next)) {
                        onUpdateSavingsGoal(Math.max(0, rupeesToPaise(next)));
                        setStatusMsg(`Savings Locker target updated to ${formatINR(Math.max(0, rupeesToPaise(next)))}.`);
                      }
                      setEditingGoal(false);
                    }}
                    className={`${tokens.primaryButtonClass} px-2.5 py-1 text-[10px]`}
                  >
                    Set
                  </button>
                </div>
              )}
              <div className={`font-display text-2xl font-bold ${tokens.accentCyan}`}>
                {formatINR(wallet.savingsLockerPaise)}
              </div>
              {savingsGoalPaise > 0 && (
                <div className="h-1.5 rounded-full bg-slate-400/20 overflow-hidden">
                  <div
                    className="h-full"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((wallet.savingsLockerPaise / savingsGoalPaise) * 100),
                      )}%`,
                      backgroundColor: tokens.chartStrokeSecondary,
                    }}
                  />
                </div>
              )}
              <div className={`text-xs font-mono ${tokens.textMuted}`}>
                Total Owned: {formatINR(summary.totalOwnedPaise)}
              </div>
            </div>
          </div>

          {/* Purchase & Savings Transfer */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form onSubmit={handleExpenseSubmit} className={`${tokens.cardClass} p-5 space-y-3`}>
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-base flex items-center gap-2">
                  <ArrowRightLeft className={`w-4 h-4 ${tokens.accentBlue}`} />
                  Record Purchase
                </h3>
                <span className={`font-mono text-xs ${tokens.accentOrange}`}>
                  Reward Unlockable: {formatINR(rewardInfo.unlockablePaise)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Amount ₹"
                  className={`${tokens.inputClass} px-3 py-2 text-sm font-mono`}
                />
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                  className={`${tokens.inputClass} px-3 py-2 text-sm font-mono`}
                >
                  <option value="online">Online Only</option>
                  <option value="cash">Cash Only</option>
                  <option value="split">Split (Cash + Online)</option>
                </select>
              </div>

              {method === 'split' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="number"
                    value={cashPart}
                    onChange={(e) => setCashPart(e.target.value)}
                    placeholder="Cash ₹"
                    className={`${tokens.inputClass} px-3 py-2 text-xs font-mono`}
                  />
                  <input
                    type="number"
                    value={onlinePart}
                    onChange={(e) => setOnlinePart(e.target.value)}
                    placeholder="Online ₹"
                    className={`${tokens.inputClass} px-3 py-2 text-xs font-mono`}
                  />
                </div>
              )}

              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Category or reason (e.g., Bus fare, Coffee, Notebook)"
                className={`${tokens.inputClass} w-full px-3 py-2 text-sm`}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs font-mono cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isUnavoidable}
                    onChange={(e) => setIsUnavoidable(e.target.checked)}
                  />
                  Unavoidable expense (keeps Reward XP)
                </label>
                <button type="submit" className={`${tokens.primaryButtonClass} px-4 py-2`}>
                  Save Expense
                </button>
              </div>
            </form>

            <form onSubmit={handleTransferSubmit} className={`${tokens.cardClass} p-5 space-y-3`}>
              <h3 className="font-display font-bold text-base flex items-center gap-2">
                <PiggyBank className={`w-4 h-4 ${tokens.accentCyan}`} />
                Savings Locker Transfer
              </h3>
              <p className={`text-xs ${tokens.textMuted}`}>
                Move money between Spendable Wallet and Savings Locker without creating or destroying funds.
              </p>

              <div className="grid grid-cols-3 gap-2">
                <select
                  value={transferDir}
                  onChange={(e) => setTransferDir(e.target.value as 'to_savings' | 'from_savings')}
                  className={`${tokens.inputClass} px-2.5 py-2 text-xs font-mono`}
                >
                  <option value="to_savings">To Savings</option>
                  <option value="from_savings">From Savings</option>
                </select>
                <select
                  value={transferRail}
                  onChange={(e) => setTransferRail(e.target.value as 'cash' | 'online')}
                  className={`${tokens.inputClass} px-2.5 py-2 text-xs font-mono`}
                >
                  <option value="online">Online</option>
                  <option value="cash">Cash</option>
                </select>
                <input
                  type="number"
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  className={`${tokens.inputClass} px-2.5 py-2 text-xs font-mono`}
                />
              </div>

              <button type="submit" className={`${tokens.secondaryButtonClass} px-4 py-2`}>
                Execute Transfer
              </button>

              {/* Recent Ledger & Reward XP History */}
              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase opacity-60">
                    Transaction History ({transactions.length})
                  </span>
                  {transactions.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllLedger((v) => !v)}
                      className={`font-mono text-[10px] ${tokens.accentBlue} hover:underline`}
                    >
                      {showAllLedger ? 'Show recent' : `Show all (${transactions.length})`}
                    </button>
                  )}
                </div>
                {transactions.length === 0 ? (
                  <p className={`text-xs ${tokens.textMuted}`}>No transactions logged yet.</p>
                ) : (
                  (showAllLedger ? transactions : transactions.slice(0, 4)).map((tx) => (
                    <div
                      key={tx.id}
                      className={`${tokens.mutedPanelClass} px-3 py-1.5 flex items-center justify-between text-xs gap-2`}
                    >
                      <span className="truncate">
                        {tx.categoryOrReason}{' '}
                        <span className={`font-mono text-[10px] ${tokens.textMuted}`}>
                          · {tx.occurredAt.slice(0, 10)} ({tx.paymentMethod})
                        </span>
                      </span>
                      <span className="font-mono shrink-0">
                        {tx.kind === 'income' ? '+' : '-'}
                        {formatINR(tx.totalAmountPaise)}
                      </span>
                    </div>
                  ))
                )}

                <div className="font-mono text-[10px] uppercase opacity-60 pt-1">
                  Spendable Reward XP Ledger ({rewardXpLedger.length})
                </div>
                {(showAllLedger ? rewardXpLedger : rewardXpLedger.slice(0, 3)).map((entry) => (
                  <div
                    key={entry.id}
                    className={`${tokens.mutedPanelClass} px-3 py-1.5 flex items-center justify-between text-xs`}
                  >
                    <span className="truncate">{entry.reason}</span>
                    <span
                      className={`font-mono shrink-0 ${
                        entry.deltaXp >= 0 ? tokens.accentCyan : tokens.accentOrange
                      }`}
                    >
                      {entry.deltaXp >= 0 ? `+${entry.deltaXp}` : entry.deltaXp} R-XP
                    </span>
                  </div>
                ))}
              </div>
            </form>
          </div>
        </div>
      )}

      {subTab === 'budget' && (
        <div className="space-y-5">
          <div className={`${tokens.cardClass} p-5 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base">
                Independent Rollover Pools
              </h3>
              <span className={`${tokens.badgeClass} ${tokens.tagOrangeClass}`}>
                Max Discretionary Capacity: {formatINR(discretionaryCapacity)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {(['daily', 'weekly', 'monthly'] as PoolPeriod[]).map((period) => {
                const p = pools[period];
                const pct =
                  p.capPaise > 0
                    ? Math.min(100, Math.max(0, Math.round((p.remainingPaise / p.capPaise) * 100)))
                    : 0;
                return (
                  <div key={period} className={`${tokens.mutedPanelClass} p-3.5 space-y-2`}>
                    <div className="flex justify-between font-mono text-xs font-semibold uppercase">
                      <span>{period}</span>
                      <span>
                        {formatINR(p.remainingPaise)} / {formatINR(p.capPaise)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-400/20 overflow-hidden">
                      <div
                        className="h-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: tokens.chartStrokePrimary,
                        }}
                      />
                    </div>
                    <div className={`font-mono text-[11px] ${tokens.textMuted}`}>
                      Accrued rollover: {formatINR(p.rolloverPaise)}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-current/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className={tokens.textMuted}>Simulate Next Period (Idempotent):</span>
                {(['daily', 'weekly', 'monthly'] as PoolPeriod[]).map((period) => (
                  <button
                    key={period}
                    type="button"
                    onClick={() => {
                      const granted = onAdvancePeriod(period);
                      setStatusMsg(
                        granted
                          ? `Rolled over ${period} pool cleanly (+cap added to remaining).`
                          : `${period} pool already rolled over for next key (duplicate prevented).`,
                      );
                    }}
                    className={`${tokens.secondaryButtonClass} px-2.5 py-1`}
                  >
                    + Roll {period}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs font-mono">
                <span className={tokens.textMuted}>Month Reset Day:</span>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={budgetSchedule.monthlyResetDay}
                  onChange={(e) =>
                    onUpdateBudgetSchedule(
                      budgetSchedule.weeklyStartDay,
                      Math.max(1, Math.min(28, Number(e.target.value) || 1)),
                    )
                  }
                  className={`${tokens.inputClass} w-14 px-2 py-1 text-center`}
                />
              </div>
            </div>
          </div>

          {/* Reconsider Budget */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const nextCapPaise = rupeesToPaise(Number(reviseCapRupees) || 0);
              onAdjustCap(
                revisePeriod,
                nextCapPaise,
                reviseReason,
                syncRemainingToday,
              );
              setStatusMsg(
                syncRemainingToday
                  ? `Updated ${revisePeriod} cap & live today limit to ${formatINR(nextCapPaise)}.`
                  : `Updated ${revisePeriod} cap prospectively to ${formatINR(nextCapPaise)}; existing balance preserved.`,
              );
            }}
            className={`${tokens.cardElevatedClass} p-5 space-y-3`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base flex items-center gap-2">
                <SlidersHorizontal className={`w-4 h-4 ${tokens.accentBlue}`} />
                Daily Limit &amp; Budget Calculator
              </h3>
              <span className={`font-mono text-xs font-bold ${tokens.accentCyan}`}>
                Wallet Math: {formatINR(summary.availablePaise)} ÷ {Math.max(1, Number(wizDaysUntilIncome) || 1)}d ={' '}
                {formatINR(rec.suggestedDailyCapPaise)}/day
              </span>
            </div>

            <p className={`text-xs ${tokens.textSecondary}`}>
              {nextPendingIncome
                ? `Next expected income (${nextPendingIncome.expectedDate}) is in ${inferredDays} day${inferredDays === 1 ? '' : 's'}. Compute your daily safe limit below or edit any cap directly.`
                : 'Uses your live Cash + Online wallet balance divided cleanly by days until next expected income.'}
            </p>

            {/* Budget Recommendation Calculator */}
            <div className={`${tokens.mutedPanelClass} p-3 space-y-2.5`}>
              <div className="font-mono text-[11px] uppercase opacity-75">
                Live Calculation ({formatINR(summary.availablePaise)} Cash + Online available · Savings Locker separate)
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                <label className="space-y-1">
                  <span className="text-[10px] opacity-70">Fixed Expenses ₹</span>
                  <input
                    type="number"
                    min={0}
                    value={wizKnownExpenses}
                    onChange={(e) => setWizKnownExpenses(e.target.value)}
                    className={`${tokens.inputClass} w-full px-2 py-1`}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] opacity-70">Extra Reserve ₹</span>
                  <input
                    type="number"
                    min={0}
                    value={wizSavingsReserve}
                    onChange={(e) => setWizSavingsReserve(e.target.value)}
                    className={`${tokens.inputClass} w-full px-2 py-1`}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] opacity-70">Days to Income</span>
                  <input
                    type="number"
                    min={1}
                    value={wizDaysUntilIncome}
                    onChange={(e) => setWizDaysUntilIncome(e.target.value)}
                    className={`${tokens.inputClass} w-full px-2 py-1`}
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono pt-1">
                <span>
                  Calculated Caps: <strong>{formatINR(rec.suggestedDailyCapPaise)}/day</strong> ·{' '}
                  <strong>{formatINR(rec.suggestedWeeklyCapPaise)}/wk</strong> ·{' '}
                  <strong>{formatINR(rec.suggestedMonthlyCapPaise)}/mo</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onAdjustCap('daily', rec.suggestedDailyCapPaise, 'Synced daily limit to wallet & days to income', true);
                    onAdjustCap('weekly', rec.suggestedWeeklyCapPaise, 'Synced weekly limit to wallet', true);
                    onAdjustCap('monthly', rec.suggestedMonthlyCapPaise, 'Synced monthly limit to wallet', true);
                    setReviseCapRupees(String(Math.round(rec.suggestedDailyCapPaise / 100)));
                    setStatusMsg(
                      `Synced Daily Limit to ${formatINR(rec.suggestedDailyCapPaise)}/day (${formatINR(summary.availablePaise)} ÷ ${Math.max(1, Number(wizDaysUntilIncome) || 1)} days).`,
                    );
                  }}
                  className={`${tokens.primaryButtonClass} px-3 py-1.5 text-[11px]`}
                >
                  Sync All 3 Caps ({formatINR(rec.suggestedDailyCapPaise)}/day)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={revisePeriod}
                onChange={(e) => setRevisePeriod(e.target.value as PoolPeriod)}
                className={`${tokens.inputClass} px-3 py-2 text-xs font-mono`}
              >
                <option value="daily">Daily Pool</option>
                <option value="weekly">Weekly Pool</option>
                <option value="monthly">Monthly Pool</option>
              </select>
              <input
                type="number"
                min={0}
                value={reviseCapRupees}
                onChange={(e) => setReviseCapRupees(e.target.value)}
                placeholder="New cap ₹"
                className={`${tokens.inputClass} px-3 py-2 text-xs font-mono`}
              />
              <input
                type="text"
                value={reviseReason}
                onChange={(e) => setReviseReason(e.target.value)}
                placeholder="Reason for adjustment"
                className={`${tokens.inputClass} px-3 py-2 text-xs`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs font-mono cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncRemainingToday}
                  onChange={(e) => setSyncRemainingToday(e.target.checked)}
                />
                Apply to today&apos;s live remaining limit too (updates Spendable Today immediately)
              </label>
              <button type="submit" className={`${tokens.primaryButtonClass} px-4 py-2`}>
                Save {revisePeriod.charAt(0).toUpperCase() + revisePeriod.slice(1)} Limit
              </button>
            </div>

            {capHistory.length > 0 && (
              <div className="pt-2 space-y-1">
                {capHistory.slice(0, 3).map((h) => (
                  <div key={h.id} className={`text-[11px] font-mono ${tokens.textMuted}`}>
                    {h.period.toUpperCase()}: {formatINR(h.previousCapPaise)} →{' '}
                    {formatINR(h.newCapPaise)} (preserved {formatINR(h.preservedBalancePaise)})
                  </div>
                ))}
              </div>
            )}
          </form>
        </div>
      )}

      {subTab === 'income' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Receive Income & Contacts */}
          <div className={`${tokens.cardClass} p-5 space-y-4`}>
            <h3 className="font-display font-bold text-base flex items-center gap-2">
              <Coins className={`w-4 h-4 ${tokens.accentOrange}`} />
              Record Received Income
            </h3>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onReceiveIncome({
                  amountPaise: rupeesToPaise(Number(incomeAmount) || 0),
                  contactId: activeIncomeContactId,
                  method: incomeMethod,
                  description: incomeDesc,
                });
                setStatusMsg('Income added to wallet balance.');
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  value={incomeAmount}
                  onChange={(e) => setIncomeAmount(e.target.value)}
                  className={`${tokens.inputClass} px-3 py-2 text-xs font-mono`}
                />
                <select
                  value={activeIncomeContactId}
                  onChange={(e) => setIncomeContactId(e.target.value)}
                  className={`${tokens.inputClass} px-2.5 py-2 text-xs`}
                >
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={incomeMethod}
                  onChange={(e) => setIncomeMethod(e.target.value as 'cash' | 'online')}
                  className={`${tokens.inputClass} px-2.5 py-2 text-xs font-mono`}
                >
                  <option value="online">Online</option>
                  <option value="cash">Cash</option>
                </select>
              </div>
              <input
                type="text"
                value={incomeDesc}
                onChange={(e) => setIncomeDesc(e.target.value)}
                className={`${tokens.inputClass} w-full px-3 py-2 text-xs`}
              />
              <button type="submit" className={`${tokens.primaryButtonClass} px-4 py-2`}>
                Confirm Income Received
              </button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newContactName.trim()) return;
                onAddContact(newContactName.trim());
                setNewContactName('');
              }}
              className="pt-3 border-t border-current/10 flex gap-2"
            >
              <input
                type="text"
                value={newContactName}
                onChange={(e) => setNewContactName(e.target.value)}
                placeholder="Add new contact / source..."
                className={`${tokens.inputClass} flex-1 px-3 py-1.5 text-xs`}
              />
              <button type="submit" className={`${tokens.secondaryButtonClass} px-3 py-1.5 flex items-center gap-1`}>
                <UserPlus className="w-3.5 h-3.5" />
                Add
              </button>
            </form>
          </div>

          {/* Expected Income Schedule & Reconciliation */}
          <div className={`${tokens.cardClass} p-5 space-y-4`}>
            <div>
              <h3 className="font-display font-bold text-base flex items-center gap-2">
                <CalendarClock className={`w-4 h-4 ${tokens.accentCyan}`} />
                Expected Future Income
              </h3>
              <p className={`text-xs mt-0.5 ${tokens.textMuted}`}>
                Schedule upcoming allowance/income so Budget Calculator knows exact days left—balances stay separate until reconciled.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amtPaise = rupeesToPaise(Number(expAmount) || 0);
                if (amtPaise <= 0 || !expDate) return;
                onAddExpectedIncome({
                  expectedAmountPaise: amtPaise,
                  contactId: contacts.some((c) => c.id === expContactId)
                    ? expContactId
                    : (contacts[0]?.id ?? 'c-dad'),
                  expectedPaymentMethod: expMethod,
                  expectedDate: expDate,
                });
                const days = getDaysUntilDate(expDate, todayYmd);
                setStatusMsg(
                  `Scheduled expected income in ${days} day${days === 1 ? '' : 's'} (${expDate}). Daily cap wizard updated.`,
                );
              }}
              className={`${tokens.mutedPanelClass} p-3 space-y-2.5`}
            >
              <div className="font-mono text-[10px] uppercase opacity-75">
                + Schedule Expected Income ({getDaysUntilDate(expDate, todayYmd)} days from today)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input
                  type="number"
                  min={1}
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="Amount ₹"
                  className={`${tokens.inputClass} px-2.5 py-1.5 text-xs font-mono`}
                />
                <select
                  value={contacts.some((c) => c.id === expContactId) ? expContactId : (contacts[0]?.id ?? 'c-dad')}
                  onChange={(e) => setExpContactId(e.target.value)}
                  className={`${tokens.inputClass} px-2 py-1.5 text-xs`}
                >
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={expMethod}
                  onChange={(e) => setExpMethod(e.target.value as 'cash' | 'online')}
                  className={`${tokens.inputClass} px-2 py-1.5 text-xs font-mono`}
                >
                  <option value="online">Online</option>
                  <option value="cash">Cash</option>
                </select>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className={`${tokens.inputClass} px-2 py-1.5 text-xs font-mono`}
                />
              </div>
              <button
                type="submit"
                className={`${tokens.secondaryButtonClass} px-3 py-1.5 flex items-center gap-1.5 text-xs`}
              >
                <Plus className="w-3.5 h-3.5" />
                Schedule Expected Income
              </button>
            </form>

            <div className="space-y-2.5">
              {expectedIncomes.length === 0 ? (
                <p className={`text-xs ${tokens.textMuted}`}>
                  No expected income scheduled yet. Add one above so your daily spending cap divides cleanly across remaining days.
                </p>
              ) : (
                expectedIncomes.map((inc) => {
                  const contact = contacts.find((c) => c.id === inc.contactId);
                  const daysAway = getDaysUntilDate(inc.expectedDate, todayYmd);
                  return (
                    <div
                      key={inc.id}
                      className={`${tokens.mutedPanelClass} p-3 flex items-center justify-between gap-3`}
                    >
                      <div>
                        <div className="font-display font-semibold text-sm">
                          {contact?.name ?? 'Source'} · {formatINR(inc.expectedAmountPaise)}
                        </div>
                        <div className={`font-mono text-[11px] ${tokens.textMuted}`}>
                          Expected {inc.expectedDate} (in {daysAway}d) · {inc.expectedPaymentMethod} ·{' '}
                          {inc.status}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {inc.status === 'pending' ? (
                          <button
                            type="button"
                            onClick={() => {
                              onReconcileExpected(inc.id);
                              setStatusMsg('Reconciled expected income into live wallet!');
                            }}
                            className={`${tokens.primaryButtonClass} px-3 py-1.5 flex items-center gap-1`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Reconcile
                          </button>
                        ) : (
                          <span className={`${tokens.badgeClass} ${tokens.tagCyanClass}`}>
                            Reconciled
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteExpectedIncome(inc.id)}
                          aria-label="Delete expected income"
                          className={`p-1.5 ${tokens.accentRed} hover:opacity-80`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'themes' && (
        <ThemeArmoryView
          activeDirection={activeDirection}
          unlockedThemes={unlockedThemes}
          spendableRewardXp={spendableRewardXp}
          onPreviewTheme={onPreviewTheme}
          onUnlockTheme={onUnlockTheme}
        />
      )}
    </div>
  );
}
