import { Award, Flame, ShieldCheck } from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts';
import {
  computeLiveSeasonMetrics,
  getLevelProgress,
  type Mission,
  type PlayerProfile,
  type Quest,
  type SeasonConfig,
} from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';

interface PlayerProfilePanelProps {
  player: PlayerProfile;
  season: SeasonConfig;
  missions?: Mission[];
  quests?: Quest[];
  dailyEfficiencyPct: number;
  tokens: DirectionTokens;
  compact?: boolean;
}

export function PlayerProfilePanel({
  player,
  season,
  missions = [],
  quests = [],
  dailyEfficiencyPct,
  tokens,
  compact = false,
}: PlayerProfilePanelProps) {
  const progress = getLevelProgress(player.lifetimeXp);
  const seasonScore = computeLiveSeasonMetrics({
    missions,
    quests,
    dailyEfficiencyPct,
    streakDays: player.currentStreakDays,
  });

  const radarData = [
    { attr: 'Knowledge', value: player.attributes.knowledge },
    { attr: 'Discipline', value: player.attributes.discipline },
    { attr: 'Execution', value: player.attributes.execution },
    { attr: 'Creativity', value: player.attributes.creativity },
    { attr: 'Consistency', value: player.attributes.consistency },
  ];

  return (
    <div className={`${tokens.cardElevatedClass} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-widest opacity-70">
            PLAYER PROFILE // PERMANENT LEDGER
          </span>
          <div className="flex items-center gap-2.5 mt-1">
            <h3 className="font-display text-xl font-bold tracking-tight">{player.callsign}</h3>
            <span className={`${tokens.badgeClass} ${tokens.tagBlueClass}`}>
              LVL {progress.level} · {progress.title}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className={`${tokens.mutedPanelClass} px-2.5 py-1.5 text-center`}>
            <div className="font-mono text-[10px] uppercase opacity-70">Season Rank</div>
            <div className={`font-display text-lg font-bold leading-none mt-0.5 ${tokens.accentOrange}`}>
              {seasonScore.rank}
            </div>
          </div>
          <div className={`${tokens.mutedPanelClass} px-2.5 py-1.5 text-center`}>
            <div className="font-mono text-[10px] uppercase opacity-70">Streak</div>
            <div className={`font-display text-sm font-bold flex items-center gap-1 mt-0.5 ${tokens.accentCyan}`}>
              <Flame className="w-3.5 h-3.5" />
              {player.currentStreakDays}d
            </div>
          </div>
        </div>
      </div>

      {/* Lifetime XP bar */}
      <div className="mt-4">
        <div className="flex justify-between text-xs font-mono mb-1.5">
          <span>Lifetime XP: {player.lifetimeXp.toLocaleString()}</span>
          <span className={tokens.textMuted}>
            Next Lvl: {progress.nextLevelXp.toLocaleString()} XP ({progress.progressPct}%)
          </span>
        </div>
        <div className={`h-2.5 w-full rounded-full overflow-hidden ${tokens.mutedPanelClass}`}>
          <div
            className="h-full transition-all duration-500"
            style={{
              width: `${progress.progressPct}%`,
              backgroundColor: tokens.chartStrokePrimary,
            }}
          />
        </div>
      </div>

      {!compact && (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke={tokens.isDark ? '#334155' : '#cbd5e1'} />
                <PolarAngleAxis
                  dataKey="attr"
                  tick={{
                    fill: tokens.isDark ? '#cbd5e1' : '#334155',
                    fontSize: 11,
                    fontFamily: 'JetBrains Mono',
                  }}
                />
                <Radar
                  dataKey="value"
                  stroke={tokens.chartStrokePrimary}
                  fill={tokens.chartStrokePrimary}
                  fillOpacity={0.28}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="flex items-center gap-1.5">
                <Award className={`w-4 h-4 ${tokens.accentBlue}`} />
                {season.name}
              </span>
              <span className={tokens.textMuted}>{season.durationDays}d cycle</span>
            </div>
            {radarData.map((item) => (
              <div key={item.attr} className="flex items-center justify-between text-xs font-mono">
                <span className={tokens.textSecondary}>{item.attr}</span>
                <span className="font-semibold">{item.value}</span>
              </div>
            ))}
            <p className={`pt-1 text-[11px] flex items-center gap-1 ${tokens.textMuted}`}>
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              Attributes never decay on rest or off-days.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
