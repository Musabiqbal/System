import { useState } from 'react';
import { Award, BarChart3, CalendarRange, Compass, Trophy } from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  calculateMissionXp,
  computeLiveSeasonMetrics,
  formatINR,
  type Achievement,
  type FinancialTransaction,
  type Mission,
  type PlayerProfile,
  type Quest,
  type SeasonConfig,
  type SeasonSummary,
} from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';
import { PlayerProfilePanel } from '../progression/PlayerProfilePanel';

interface ProgressAndAnalyticsViewProps {
  player: PlayerProfile;
  missions: Mission[];
  quests: Quest[];
  dailyQuests: { id: string; title: string; xpReward: number; completed: boolean }[];
  achievements: Achievement[];
  season: SeasonConfig;
  seasonArchives: SeasonSummary[];
  transactions: FinancialTransaction[];
  dailyEfficiencyPct: number;
  focusMinutesTotal: number;
  tokens: DirectionTokens;
  onToggleQuestStage: (questId: string, stageId: string) => void;
  onToggleDailyQuest: (dailyQuestId: string) => void;
  onUpdateSeasonDuration: (durationType: SeasonConfig['durationType'], days: number) => void;
  onArchiveAndStartNextSeason: () => void;
}

export function ProgressAndAnalyticsView({
  player,
  missions,
  quests,
  dailyQuests,
  achievements,
  season,
  seasonArchives,
  transactions,
  dailyEfficiencyPct,
  focusMinutesTotal,
  tokens,
  onToggleQuestStage,
  onToggleDailyQuest,
  onUpdateSeasonDuration,
  onArchiveAndStartNextSeason,
}: ProgressAndAnalyticsViewProps) {
  const [subTab, setSubTab] = useState<'quests' | 'profile' | 'analytics' | 'seasons'>('quests');

  // Category XP chart data
  const categoryMap = new Map<string, number>();
  for (const m of missions) {
    const prev = categoryMap.get(m.category) ?? 0;
    categoryMap.set(m.category, prev + calculateMissionXp(m.ratings));
  }
  const categoryData = Array.from(categoryMap.entries()).map(([category, xp]) => ({
    category,
    xp,
  }));

  const unavoidableTotalPaise = transactions
    .filter((t) => t.kind === 'unavoidable_expense')
    .reduce((s, t) => s + t.totalAmountPaise, 0);
  const discretionaryTotalPaise = transactions
    .filter((t) => t.kind === 'expense')
    .reduce((s, t) => s + t.totalAmountPaise, 0);

  const seasonEval = computeLiveSeasonMetrics({
    missions,
    quests,
    dailyEfficiencyPct,
    streakDays: player.currentStreakDays,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('quests')}
          className={
            subTab === 'quests'
              ? `${tokens.primaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
              : `${tokens.secondaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
          }
        >
          <Compass className="w-3.5 h-3.5" />
          Questlines
        </button>
        <button
          type="button"
          onClick={() => setSubTab('profile')}
          className={
            subTab === 'profile'
              ? `${tokens.primaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
              : `${tokens.secondaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
          }
        >
          <Trophy className="w-3.5 h-3.5" />
          Profile &amp; Achievements
        </button>
        <button
          type="button"
          onClick={() => setSubTab('analytics')}
          className={
            subTab === 'analytics'
              ? `${tokens.primaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
              : `${tokens.secondaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
          }
        >
          <BarChart3 className="w-3.5 h-3.5" />
          Analytics
        </button>
        <button
          type="button"
          onClick={() => setSubTab('seasons')}
          className={
            subTab === 'seasons'
              ? `${tokens.primaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
              : `${tokens.secondaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
          }
        >
          <CalendarRange className="w-3.5 h-3.5" />
          Seasons &amp; Archives
        </button>
      </div>

      {subTab === 'quests' && (
        <div className="space-y-5">
          {/* Optional, Modest, Capped Daily Quests */}
          <div className={`${tokens.cardClass} p-4 space-y-2.5`}>
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-sm">
                Optional Daily Quests (Capped at 2 · Modest +10 XP)
              </span>
              <span className={`font-mono text-[11px] ${tokens.textMuted}`}>
                No penalty if skipped
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {dailyQuests.slice(0, 2).map((dq) => (
                <label
                  key={dq.id}
                  className={`${tokens.mutedPanelClass} p-3 flex items-center justify-between gap-2 text-xs cursor-pointer`}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={dq.completed}
                      onChange={() => onToggleDailyQuest(dq.id)}
                    />
                    <span className={dq.completed ? `line-through ${tokens.textMuted}` : ''}>
                      {dq.title}
                    </span>
                  </span>
                  <span className={`font-mono ${tokens.accentCyan}`}>+{dq.xpReward} XP</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {quests.map((q) => (
            <div key={q.id} className={`${tokens.cardClass} p-5 space-y-3`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className={`${tokens.badgeClass} ${tokens.tagOrangeClass}`}>
                    {q.type} quest
                  </span>
                  <h3 className="font-display font-bold text-lg mt-1.5">{q.title}</h3>
                  <p className={`text-xs mt-1 ${tokens.textSecondary}`}>{q.description}</p>
                </div>
                <span className="font-mono text-sm font-bold">{q.progressPct}%</span>
              </div>

              <div className="h-2 rounded-full bg-slate-400/20 overflow-hidden">
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${q.progressPct}%`,
                    backgroundColor: tokens.chartStrokePrimary,
                  }}
                />
              </div>

              {q.stages && (
                <div className="space-y-1.5 pt-1">
                  {q.stages.map((st) => (
                    <label key={st.id} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={st.completed}
                        onChange={() => onToggleQuestStage(q.id, st.id)}
                      />
                      <span className={st.completed ? `line-through ${tokens.textMuted}` : ''}>
                        {st.title}
                      </span>
                    </label>
                  ))}
                </div>
              )}

              {q.rewardPreview && (
                <div className={`text-xs font-mono ${tokens.accentCyan}`}>
                  Reward: {q.rewardPreview}
                </div>
              )}
            </div>
          ))}
          </div>
        </div>
      )}

      {subTab === 'profile' && (
        <div className="space-y-5">
          <PlayerProfilePanel
            player={player}
            season={season}
            missions={missions}
            quests={quests}
            dailyEfficiencyPct={dailyEfficiencyPct}
            tokens={tokens}
          />

          <div className={`${tokens.cardClass} p-5 space-y-3`}>
            <h3 className="font-display font-bold text-base flex items-center gap-2">
              <Award className={`w-4 h-4 ${tokens.accentOrange}`} />
              Permanent Achievements
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {achievements.map((a) => (
                <div key={a.id} className={`${tokens.mutedPanelClass} p-3 flex items-start justify-between gap-2`}>
                  <div>
                    <div className="font-display font-semibold text-sm">{a.name}</div>
                    <p className={`text-xs mt-0.5 ${tokens.textMuted}`}>{a.description}</p>
                  </div>
                  <span
                    className={`${tokens.badgeClass} ${
                      a.unlockedAt ? tokens.tagCyanClass : tokens.tagBlueClass
                    } shrink-0`}
                  >
                    {a.unlockedAt ? 'Unlocked' : `${a.progressCurrent}/${a.progressTarget}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'analytics' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className={`${tokens.cardClass} p-4`}>
              <div className="font-mono text-[11px] opacity-70">DAILY EFFICIENCY</div>
              <div className={`font-display text-2xl font-bold mt-1 ${tokens.accentBlue}`}>
                {dailyEfficiencyPct}%
              </div>
            </div>
            <div className={`${tokens.cardClass} p-4`}>
              <div className="font-mono text-[11px] opacity-70">FOCUS LOGGED</div>
              <div className="font-display text-2xl font-bold mt-1">{focusMinutesTotal}m</div>
            </div>
            <div className={`${tokens.cardClass} p-4`}>
              <div className="font-mono text-[11px] opacity-70">DISCRETIONARY SPEND</div>
              <div className="font-display text-2xl font-bold mt-1">
                {formatINR(discretionaryTotalPaise)}
              </div>
            </div>
            <div className={`${tokens.cardClass} p-4`}>
              <div className="font-mono text-[11px] opacity-70">UNAVOIDABLE SPEND</div>
              <div className={`font-display text-2xl font-bold mt-1 ${tokens.accentCyan}`}>
                {formatINR(unavoidableTotalPaise)}
              </div>
            </div>
          </div>

          <div className={`${tokens.cardClass} p-5`}>
            <h3 className="font-display font-bold text-base mb-3">
              Category XP Distribution
            </h3>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData}>
                  <XAxis
                    dataKey="category"
                    tick={{ fontSize: 11, fill: tokens.isDark ? '#94a3b8' : '#475569' }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: tokens.isDark ? '#94a3b8' : '#475569' }}
                  />
                  <Tooltip />
                  <Bar dataKey="xp" fill={tokens.chartStrokePrimary} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {subTab === 'seasons' && (
        <div className={`${tokens.cardClass} p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-lg">{season.name}</h3>
              <p className={`text-xs ${tokens.textMuted}`}>
                {season.startDate} → {season.endDate} ({season.durationDays} days)
              </p>
            </div>
            <span className={`${tokens.badgeClass} ${tokens.tagOrangeClass}`}>
              Current Rank: {seasonEval.rank} ({seasonEval.compositeScore}/100)
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['7d', 7],
                  ['14d', 14],
                  ['30d', 30],
                ] as const
              ).map(([type, days]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => onUpdateSeasonDuration(type, days)}
                  className={
                    season.durationType === type
                      ? `${tokens.primaryButtonClass} px-3 py-1.5`
                      : `${tokens.secondaryButtonClass} px-3 py-1.5`
                  }
                >
                  {days} Days
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onArchiveAndStartNextSeason}
              className={`${tokens.primaryButtonClass} px-3.5 py-1.5`}
            >
              Archive &amp; Start Next Season
            </button>
          </div>

          <div className={`${tokens.mutedPanelClass} p-3.5 text-xs ${tokens.textSecondary}`}>
            Seasonal statistics and rank reset cleanly when starting a new season, while your Lifetime XP, Player Level, Achievements, and Season Archive remain permanent.
          </div>

          {seasonArchives.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="font-mono text-xs font-semibold uppercase opacity-75">
                Season Archives ({seasonArchives.length})
              </div>
              {seasonArchives.map((arch) => (
                <div
                  key={arch.seasonId}
                  className={`${tokens.mutedPanelClass} p-3 flex flex-wrap items-center justify-between gap-2 text-xs`}
                >
                  <div>
                    <span className="font-display font-bold">{arch.name}</span>
                    <span className={`ml-2 font-mono ${tokens.textMuted}`}>
                      {arch.missionsCompleted}/{arch.missionsPlanned} missions · {arch.xpEarned} XP
                    </span>
                  </div>
                  <span className={`${tokens.badgeClass} ${tokens.tagCyanClass}`}>
                    Rank {arch.rank} · {arch.seasonalEfficiency}% Eff
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
