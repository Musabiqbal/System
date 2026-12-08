import { useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Award,
  BarChart3,
  CalendarRange,
  Compass,
  History,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
} from 'lucide-react';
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
  type AiChatMessage,
  type CapAdjustmentRecord,
  type FinancialTransaction,
  type FocusSession,
  type Mission,
  type PlayerProfile,
  type Quest,
  type QuestType,
  type SeasonConfig,
  type SeasonSummary,
  type SystemNotification,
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
  focusHistory: FocusSession[];
  capHistory: CapAdjustmentRecord[];
  notifications: SystemNotification[];
  aiConversation: AiChatMessage[];
  dailyEfficiencyPct: number;
  focusMinutesTotal: number;
  tokens: DirectionTokens;
  onCreateQuest: (quest: Omit<Quest, 'id'>) => void;
  onUpdateQuest: (questId: string, patch: Partial<Quest>) => void;
  onDeleteQuest: (questId: string) => void;
  onRevertQuestToMission: (quest: Quest) => void;
  onToggleQuestStage: (questId: string, stageId: string) => void;
  onToggleDailyQuest: (dailyQuestId: string) => void;
  onDeleteFocusSession?: (sessionId: string) => void;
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
  focusHistory,
  capHistory,
  notifications,
  aiConversation,
  dailyEfficiencyPct,
  focusMinutesTotal,
  tokens,
  onCreateQuest,
  onUpdateQuest,
  onDeleteQuest,
  onRevertQuestToMission,
  onToggleQuestStage,
  onToggleDailyQuest,
  onDeleteFocusSession,
  onUpdateSeasonDuration,
  onArchiveAndStartNextSeason,
}: ProgressAndAnalyticsViewProps) {
  const [subTab, setSubTab] = useState<'quests' | 'profile' | 'analytics' | 'seasons' | 'history'>(
    'quests',
  );
  const [showNewQuest, setShowNewQuest] = useState(false);
  const [newQTitle, setNewQTitle] = useState('');
  const [newQDesc, setNewQDesc] = useState('');
  const [newQType, setNewQType] = useState<QuestType>('main');
  const [newQTargetDate, setNewQTargetDate] = useState('');
  const [newQStagesText, setNewQStagesText] = useState('Foundation setup, Core practice, Final review');

  const [editingQuestId, setEditingQuestId] = useState<string | null>(null);
  const [editQTitle, setEditQTitle] = useState('');
  const [editQDesc, setEditQDesc] = useState('');
  const [editQType, setEditQType] = useState<QuestType>('main');
  const [editQDate, setEditQDate] = useState('');

  const [historyFilter, setHistoryFilter] = useState<
    'all' | 'missions' | 'focus' | 'wallet' | 'ai' | 'alarms'
  >('all');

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

  const handleCreateQuestSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newQTitle.trim()) return;
    const stages = newQStagesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((title, idx) => ({ id: `qs-${Date.now()}-${idx}`, title, completed: false }));
    onCreateQuest({
      title: newQTitle.trim(),
      description: newQDesc.trim() || `${newQType.toUpperCase()} questline.`,
      type: newQType,
      progressPct: 0,
      stages: stages.length > 0 ? stages : undefined,
      targetDate: newQTargetDate || undefined,
    });
    setNewQTitle('');
    setNewQDesc('');
    setNewQTargetDate('');
    setShowNewQuest(false);
  };

  const completedMissions = missions.filter((m) => m.status === 'Completed');

  const timelineItems: {
    id: string;
    kind: 'missions' | 'focus' | 'wallet' | 'ai' | 'alarms';
    timestamp: string;
    badge: string;
    title: string;
    detail: string;
    focusSessionId?: string;
  }[] = [
    ...completedMissions.map((m) => ({
      id: `hm-${m.id}`,
      kind: 'missions' as const,
      timestamp: m.completedAt ?? m.createdAt,
      badge: `Mission +${m.xpAwardedSnapshot ?? calculateMissionXp(m.ratings)} XP`,
      title: `${m.emoji ? `${m.emoji} ` : ''}${m.title}`,
      detail: `${m.category}${m.scheduledDate ? ` · ${m.scheduledDate}` : ''}`,
    })),
    ...focusHistory.map((f) => ({
      id: `hf-${f.id}`,
      kind: 'focus' as const,
      timestamp: f.endedAt ?? f.startedAt,
      badge: `Focus ${Math.max(1, Math.round(f.elapsedSeconds / 60))}m`,
      title:
        (f.missionId ? missions.find((m) => m.id === f.missionId)?.title : undefined) ||
        'Deep Focus Block',
      detail: `${f.status} · ${f.streamTitle || f.ambience}${f.notes ? ` · ${f.notes}` : ''}`,
      focusSessionId: f.id,
    })),
    ...transactions.map((t) => ({
      id: `ht-${t.id}`,
      kind: 'wallet' as const,
      timestamp: t.occurredAt,
      badge: `${t.kind === 'income' ? '+' : '-'}${formatINR(t.totalAmountPaise)}`,
      title: t.categoryOrReason,
      detail: `${t.kind} · ${t.paymentMethod}`,
    })),
    ...capHistory.map((c) => ({
      id: `hc-${c.id}`,
      kind: 'wallet' as const,
      timestamp: c.adjustedAt,
      badge: `${c.period} cap`,
      title: `${formatINR(c.previousCapPaise)} → ${formatINR(c.newCapPaise)}`,
      detail: c.reason,
    })),
    ...notifications.map((n) => ({
      id: `hn-${n.id}`,
      kind: 'alarms' as const,
      timestamp: n.createdAt,
      badge: n.priority,
      title: n.title,
      detail: n.body,
    })),
    ...aiConversation
      .filter((m) => m.role === 'user')
      .map((m) => ({
        id: `ha-${m.id}`,
        kind: 'ai' as const,
        timestamp: m.createdAt,
        badge: 'Max Chat',
        title: m.text,
        detail: `Asked Max`,
      })),
  ]
    .filter((item) => historyFilter === 'all' || item.kind === historyFilter)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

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
          Questlines ({quests.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('history')}
          className={
            subTab === 'history'
              ? `${tokens.primaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
              : `${tokens.secondaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
          }
        >
          <History className="w-3.5 h-3.5" />
          History ({timelineItems.length})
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
          {/* Header with New Quest trigger */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className={`text-xs ${tokens.textMuted}`}>
              Promote any Side Quest to Main Story, switch quest types anytime, or revert a quest back into a Mission.
            </p>
            <button
              type="button"
              onClick={() => setShowNewQuest((v) => !v)}
              className={`${tokens.primaryButtonClass} px-3.5 py-1.5 flex items-center gap-1.5 text-xs`}
            >
              <Plus className="w-3.5 h-3.5" />
              New Questline
            </button>
          </div>

          {showNewQuest && (
            <form onSubmit={handleCreateQuestSubmit} className={`${tokens.cardElevatedClass} p-5 space-y-3`}>
              <div className="font-display font-bold text-sm">Create Questline</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  required
                  value={newQTitle}
                  onChange={(e) => setNewQTitle(e.target.value)}
                  placeholder="Quest title (e.g., Master Math & CS Fundamentals)"
                  className={`${tokens.inputClass} sm:col-span-2 px-3 py-2 text-xs`}
                />
                <select
                  value={newQType}
                  onChange={(e) => setNewQType(e.target.value as QuestType)}
                  className={`${tokens.inputClass} px-2.5 py-2 text-xs font-mono`}
                >
                  <option value="main">🎯 Main Story Quest</option>
                  <option value="side">🧭 Side Quest</option>
                  <option value="milestone">🚩 Milestone Quest</option>
                  <option value="boss">⚡ Boss Quest</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={newQDesc}
                  onChange={(e) => setNewQDesc(e.target.value)}
                  placeholder="Short description..."
                  className={`${tokens.inputClass} sm:col-span-2 px-3 py-2 text-xs`}
                />
                <input
                  type="date"
                  value={newQTargetDate}
                  onChange={(e) => setNewQTargetDate(e.target.value)}
                  aria-label="Target date"
                  className={`${tokens.inputClass} px-2.5 py-2 text-xs font-mono`}
                />
              </div>
              <input
                type="text"
                value={newQStagesText}
                onChange={(e) => setNewQStagesText(e.target.value)}
                placeholder="Stages (comma-separated)"
                className={`${tokens.inputClass} w-full px-3 py-2 text-xs font-mono`}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewQuest(false)}
                  className={`${tokens.secondaryButtonClass} px-3 py-1.5 text-xs`}
                >
                  Cancel
                </button>
                <button type="submit" className={`${tokens.primaryButtonClass} px-4 py-1.5 text-xs`}>
                  Create Quest
                </button>
              </div>
            </form>
          )}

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

          {quests.length === 0 ? (
            <div className={`${tokens.cardClass} p-8 text-center text-sm ${tokens.textMuted}`}>
              No questlines yet. Create a Main Story Quest above or promote any task from Inbox.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {quests.map((q) => {
                const isEditing = editingQuestId === q.id;
                return (
                  <div key={q.id} className={`${tokens.cardClass} p-5 space-y-3`}>
                    {!isEditing ? (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <select
                                value={q.type}
                                onChange={(e) =>
                                  onUpdateQuest(q.id, { type: e.target.value as QuestType })
                                }
                                aria-label={`Quest type for ${q.title}`}
                                className={`${tokens.badgeClass} ${
                                  q.type === 'main' ? tokens.tagBlueClass : tokens.tagOrangeClass
                                } cursor-pointer`}
                              >
                                <option value="main">MAIN QUEST</option>
                                <option value="side">SIDE QUEST</option>
                                <option value="milestone">MILESTONE</option>
                                <option value="boss">BOSS QUEST</option>
                              </select>
                              {q.targetDate && (
                                <span className={`font-mono text-[10px] ${tokens.textMuted}`}>
                                  Target: {q.targetDate}
                                </span>
                              )}
                            </div>
                            <h3 className="font-display font-bold text-lg mt-1.5">{q.title}</h3>
                            <p className={`text-xs mt-1 ${tokens.textSecondary}`}>{q.description}</p>
                          </div>
                          <span className="font-mono text-sm font-bold shrink-0">{q.progressPct}%</span>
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

                        <div className="pt-2 border-t border-current/10 flex flex-wrap items-center gap-2 text-xs font-mono">
                          {q.type !== 'main' && (
                            <button
                              type="button"
                              onClick={() => onUpdateQuest(q.id, { type: 'main' })}
                              className={`inline-flex items-center gap-1 ${tokens.accentBlue} hover:underline`}
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              Promote to Main Story
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuestId(q.id);
                              setEditQTitle(q.title);
                              setEditQDesc(q.description);
                              setEditQType(q.type);
                              setEditQDate(q.targetDate ?? '');
                            }}
                            className={`inline-flex items-center gap-1 ${tokens.textMuted} hover:underline`}
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onRevertQuestToMission(q)}
                            className={`inline-flex items-center gap-1 ${tokens.accentOrange} hover:underline`}
                          >
                            <RotateCcw className="w-3 h-3" />
                            Back to Mission
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteQuest(q.id)}
                            className={`ml-auto inline-flex items-center gap-1 ${tokens.accentRed} hover:underline`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          value={editQTitle}
                          onChange={(e) => setEditQTitle(e.target.value)}
                          className={`${tokens.inputClass} w-full px-2.5 py-1.5 text-xs`}
                        />
                        <textarea
                          rows={2}
                          value={editQDesc}
                          onChange={(e) => setEditQDesc(e.target.value)}
                          className={`${tokens.inputClass} w-full px-2.5 py-1.5 text-xs`}
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={editQType}
                            onChange={(e) => setEditQType(e.target.value as QuestType)}
                            className={`${tokens.inputClass} px-2 py-1.5 text-xs font-mono`}
                          >
                            <option value="main">Main Story</option>
                            <option value="side">Side Quest</option>
                            <option value="milestone">Milestone</option>
                            <option value="boss">Boss Quest</option>
                          </select>
                          <input
                            type="date"
                            value={editQDate}
                            onChange={(e) => setEditQDate(e.target.value)}
                            className={`${tokens.inputClass} px-2 py-1.5 text-xs font-mono`}
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingQuestId(null)}
                            className={`${tokens.secondaryButtonClass} px-2.5 py-1 text-xs`}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (editQTitle.trim()) {
                                onUpdateQuest(q.id, {
                                  title: editQTitle.trim(),
                                  description: editQDesc.trim(),
                                  type: editQType,
                                  targetDate: editQDate || undefined,
                                });
                              }
                              setEditingQuestId(null);
                            }}
                            className={`${tokens.primaryButtonClass} px-3 py-1 text-xs`}
                          >
                            Save Quest
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'history' && (
        <div className={`${tokens.cardClass} p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-base">Unified Saved History Log</h3>
              <p className={`text-xs ${tokens.textMuted}`}>
                Completed missions, focus blocks, wallet ledger, cap changes, Max chats, and alarms — all saved in your workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'All'],
                  ['missions', 'Missions'],
                  ['focus', 'Focus'],
                  ['wallet', 'Wallet'],
                  ['ai', 'Max Chats'],
                  ['alarms', 'Alarms'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setHistoryFilter(key)}
                  className={
                    historyFilter === key
                      ? `${tokens.primaryButtonClass} px-2.5 py-1 text-[11px]`
                      : `${tokens.secondaryButtonClass} px-2.5 py-1 text-[11px]`
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {timelineItems.length === 0 ? (
            <p className={`text-xs ${tokens.textMuted}`}>
              No entries yet under this filter. Complete a mission, finish a Focus block, log a transaction, or ask Max something and it will be saved here automatically.
            </p>
          ) : (
            <div className="space-y-2">
              {timelineItems.map((item) => (
                <div
                  key={item.id}
                  className={`${tokens.mutedPanelClass} px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`${tokens.badgeClass} ${tokens.tagBlueClass}`}>
                        {item.badge}
                      </span>
                      <span className="font-display font-semibold truncate">{item.title}</span>
                    </div>
                    <div className={`font-mono text-[11px] ${tokens.textMuted}`}>
                      {item.timestamp.slice(0, 16).replace('T', ' ')} · {item.detail}
                    </div>
                  </div>
                  {item.focusSessionId && onDeleteFocusSession && (
                    <button
                      type="button"
                      onClick={() => onDeleteFocusSession(item.focusSessionId!)}
                      aria-label="Delete focus log entry"
                      className={`p-1 ${tokens.accentRed} opacity-75 hover:opacity-100 shrink-0`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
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
              <div className="font-display text-2xl font-bold mt-1">
                {focusMinutesTotal}m ({focusHistory.length} runs)
              </div>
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
