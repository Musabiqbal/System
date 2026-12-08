import { ArrowRight, CalendarDays, Compass, Lock, Quote, RefreshCw, Sparkles, Timer } from 'lucide-react';
import {
  calculateDailyEfficiency,
  formatINR,
  getDiscretionarySpendingCapacityPaise,
  getWalletSummary,
  type BudgetPool,
  type DailyPlanSnapshot,
  type DailyQuoteState,
  type Mission,
  type PlayerProfile,
  type PoolPeriod,
  type Quest,
  type WalletBalances,
} from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';
import { MissionCard } from '../missions/MissionCard';
import { QuickCaptureBar } from '../quick-capture/QuickCaptureBar';

export type MainRoute =
  | 'dashboard'
  | 'missions'
  | 'focus'
  | 'wallet'
  | 'progress'
  | 'ai_settings';

interface DashboardOverviewProps {
  player: PlayerProfile;
  userName?: string;
  focusMinutesTotal?: number;
  missions: Mission[];
  dailyPlan: DailyPlanSnapshot;
  quests: Quest[];
  wallet: WalletBalances;
  pools: Record<PoolPeriod, BudgetPool>;
  dailyQuote?: DailyQuoteState;
  tokens: DirectionTokens;
  onCaptureTitle: (title: string) => void;
  onToggleComplete: (missionId: string) => void;
  onToggleSubtask: (missionId: string, subtaskId: string) => void;
  onUpdateMission: (missionId: string, patch: Partial<Mission>) => void;
  onDeleteMission?: (missionId: string) => void;
  onRefreshDailyQuote?: () => Promise<void>;
  onConfirmPlan: () => void;
  onOpenThemes?: () => void;
  onFocusMission?: (missionId: string) => void;
  onNavigate: (route: MainRoute) => void;
}

/**
 * Calm, decluttered Today Command Dashboard:
 * 1) Quick Capture (<5s)
 * 2) Three high-signal KPI cards (Efficiency, Spendable Capacity, Progression)
 * 3) Today's Priority Missions + compact Focus & Quest strip
 */
export function DashboardOverview({
  player,
  userName,
  focusMinutesTotal = 0,
  missions,
  dailyPlan,
  quests,
  wallet,
  pools,
  dailyQuote,
  tokens,
  onCaptureTitle,
  onToggleComplete,
  onToggleSubtask,
  onUpdateMission,
  onDeleteMission,
  onRefreshDailyQuote,
  onConfirmPlan,
  onOpenThemes,
  onFocusMission,
  onNavigate,
}: DashboardOverviewProps) {
  const todayMissions = missions
    .filter(
      (m) =>
        m.status === 'Planned' ||
        m.status === 'In Progress' ||
        (m.status === 'Completed' && m.scheduledDate === dailyPlan.date),
    )
    .sort((a, b) => (a.scheduledTime ?? '99:99').localeCompare(b.scheduledTime ?? '99:99'));
  const topOpenMission = todayMissions.find((m) => m.status !== 'Completed');
  const inboxCount = missions.filter((m) => m.status === 'Inbox').length;
  const openCount = todayMissions.filter((m) => m.status !== 'Completed').length;
  const eff = calculateDailyEfficiency(dailyPlan, todayMissions);
  const walletSummary = getWalletSummary(wallet);
  const poolCapacity = getDiscretionarySpendingCapacityPaise(pools);
  const spendCapacity = Math.min(walletSummary.availablePaise, poolCapacity);
  const leadQuest = quests.find((q) => q.type === 'main') ?? quests[0];

  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const cleanName =
    userName &&
    userName !== 'Demo Profile' &&
    userName !== 'Demo Explorer' &&
    userName !== 'DEMO.01'
      ? userName.split(' ')[0]
      : player.callsign;

  return (
    <div className="space-y-6">
      {/* Calm Personal Command Greeting */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-xl sm:text-2xl tracking-tight">
            {timeGreeting}, {cleanName}
          </h1>
          <p className={`text-xs font-mono ${tokens.textMuted}`}>
            {openCount} mission{openCount === 1 ? '' : 's'} left today ·{' '}
            {inboxCount > 0 ? `${inboxCount} awaiting Inbox triage` : 'Inbox tidy'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('missions')}
            className={`${tokens.secondaryButtonClass} px-3 py-1.5 flex items-center gap-1.5 text-xs`}
          >
            <CalendarDays className={`w-3.5 h-3.5 ${tokens.accentBlue}`} />
            Calendar &amp; Plan
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ai_settings')}
            className={`${tokens.secondaryButtonClass} px-3 py-1.5 flex items-center gap-1.5 text-xs`}
          >
            <Sparkles className={`w-3.5 h-3.5 ${tokens.accentOrange}`} />
            Open Max AI Hub
          </button>
        </div>
      </div>

      {/* Max Daily Quote */}
      <div className={`${tokens.mutedPanelClass} px-4 py-2.5 flex items-center justify-between gap-3`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <Quote className={`w-4 h-4 shrink-0 ${tokens.accentOrange}`} />
          <p className={`text-xs sm:text-sm italic truncate ${tokens.textSecondary}`}>
            {dailyQuote?.text ||
              `${cleanName}, start with one Main Story block today—your future self keeps score cleanly.`}
          </p>
        </div>
        {onRefreshDailyQuote && (
          <button
            type="button"
            onClick={() => void onRefreshDailyQuote()}
            title="Generate a fresh quote from Max & your chats"
            className={`shrink-0 inline-flex items-center gap-1 font-mono text-[11px] ${tokens.accentBlue} hover:underline`}
          >
            <RefreshCw className="w-3 h-3" />
            New Quote
          </button>
        )}
      </div>

      {/* Quick Capture */}
      <QuickCaptureBar
        tokens={tokens}
        onCaptureTitle={onCaptureTitle}
        inboxCount={inboxCount}
      />

      {/* 3 Calm Hero Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={`${tokens.cardElevatedClass} p-5 min-w-0`}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider opacity-70">
              Daily Efficiency
            </span>
            {dailyPlan.isConfirmed ? (
              <span className={`${tokens.badgeClass} ${tokens.tagBlueClass} flex items-center gap-1`}>
                <Lock className="w-3 h-3" />
                Locked
              </span>
            ) : (
              <button
                type="button"
                onClick={onConfirmPlan}
                className={`${tokens.primaryButtonClass} px-2.5 py-0.5 text-[10px]`}
              >
                Lock Plan
              </button>
            )}
          </div>
          <div className={`font-display text-3xl sm:text-4xl font-bold mt-2 ${tokens.accentBlue}`}>
            {eff.efficiencyPct}%
          </div>
          <p className={`text-xs mt-1 font-mono ${tokens.textMuted}`}>
            {eff.completedPlannedXp} / {eff.plannedDenominatorXp} planned XP
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('wallet')}
          className={`${tokens.cardClass} p-5 text-left min-w-0 hover:scale-[1.01] transition-transform`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider opacity-70">
              Spendable Today
            </span>
            <ArrowRight className={`w-3.5 h-3.5 ${tokens.textMuted}`} />
          </div>
          <div className="font-display text-2xl sm:text-3xl font-bold mt-2 truncate">
            {formatINR(spendCapacity)}
          </div>
          <p className={`text-xs mt-1 font-mono truncate ${tokens.textMuted}`}>
            Available: {formatINR(walletSummary.availablePaise)} · Locker safe
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('progress')}
          className={`${tokens.cardClass} p-5 text-left min-w-0 hover:scale-[1.01] transition-transform`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider opacity-70">
              Player · Lvl {player.level}
            </span>
            <span className={`${tokens.badgeClass} ${tokens.tagOrangeClass}`}>
              {player.title}
            </span>
          </div>
          <div className={`font-display text-2xl sm:text-3xl font-bold mt-2 ${tokens.accentCyan}`}>
            {player.spendableRewardXp} R-XP
          </div>
          <div className="flex items-center justify-between gap-2 mt-1">
            <span className={`text-xs font-mono ${tokens.textMuted}`}>
              Lifetime: {player.lifetimeXp.toLocaleString()} XP
            </span>
            {onOpenThemes && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenThemes();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onOpenThemes();
                  }
                }}
                className={`text-xs font-mono ${tokens.accentBlue} hover:underline`}
              >
                Buy themes →
              </span>
            )}
          </div>
        </button>
      </div>

      {/* Main Content: Today's Missions + Clean Action Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg">
              Today&apos;s Missions ({todayMissions.length})
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('missions')}
              className={`font-mono text-xs flex items-center gap-1 ${tokens.accentBlue} hover:underline`}
            >
              Inbox &amp; Plan ({inboxCount})
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {todayMissions.map((m) => (
              <MissionCard
                key={m.id}
                mission={m}
                tokens={tokens}
                onToggleComplete={onToggleComplete}
                onToggleSubtask={onToggleSubtask}
                onUpdateMission={onUpdateMission}
                onDeleteMission={onDeleteMission}
              />
            ))}
          </div>

          <p className={`text-xs pt-1 ${tokens.textMuted}`}>{eff.supportiveMessage}</p>
        </div>

        {/* Calm Side Column: Focus Launch + Lead Quest */}
        <div className="space-y-4">
          <div className={`${tokens.cardClass} p-5 space-y-3`}>
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-sm flex items-center gap-2">
                <Timer className={`w-4 h-4 ${tokens.accentOrange}`} />
                Focus Session
              </span>
              <span className={`font-mono text-[11px] ${tokens.textMuted}`}>
                {focusMinutesTotal}m logged · No penalty
              </span>
            </div>
            <p className={`text-xs ${tokens.textSecondary}`}>
              Enter a distraction-free 25m, 50m, or untimed flow block with notes and ambience.
            </p>
            <button
              type="button"
              onClick={() =>
                topOpenMission && onFocusMission
                  ? onFocusMission(topOpenMission.id)
                  : onNavigate('focus')
              }
              className={`${tokens.primaryButtonClass} w-full py-2.5 truncate px-3`}
            >
              {topOpenMission ? `Focus: ${topOpenMission.title.slice(0, 26)}…` : 'Launch Focus Mode'}
            </button>
          </div>

          {leadQuest && (
            <div className={`${tokens.cardClass} p-5 space-y-2.5`}>
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-sm flex items-center gap-2">
                  <Compass className={`w-4 h-4 ${tokens.accentBlue}`} />
                  Active Questline
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('progress')}
                  className={`font-mono text-[11px] ${tokens.accentBlue} hover:underline`}
                >
                  All Quests
                </button>
              </div>
              <div className="font-display font-semibold text-sm">{leadQuest.title}</div>
              <div className="h-2 w-full rounded-full bg-slate-400/20 overflow-hidden">
                <div
                  className="h-full"
                  style={{
                    width: `${leadQuest.progressPct}%`,
                    backgroundColor: tokens.chartStrokePrimary,
                  }}
                />
              </div>
              <div className={`font-mono text-xs ${tokens.textMuted}`}>
                {leadQuest.progressPct}% complete
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
