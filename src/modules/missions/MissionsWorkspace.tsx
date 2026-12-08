import { useState, type FormEvent } from 'react';
import {
  Archive,
  Calendar,
  CalendarDays,
  Clock,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  calculateMissionXp,
  getTaskTypeMeta,
  MISSION_CATEGORIES,
  MISSION_EMOJIS,
  MISSION_TASK_TYPES,
  type Mission,
  type MissionCategory,
  type MissionRatings,
  type MissionStatus,
  type MissionTaskType,
  type Quest,
  type QuestType,
  type Rating1To5,
} from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';
import { suggestMissionClassification } from '../../services/aiAssistantService';
import { CalendarView } from './CalendarView';
import { MissionCard } from './MissionCard';

interface MissionsWorkspaceProps {
  missions: Mission[];
  quests: Quest[];
  todayDate: string;
  isPlanConfirmed: boolean;
  tokens: DirectionTokens;
  onToggleComplete: (id: string) => void;
  onToggleSubtask: (missionId: string, subtaskId: string) => void;
  onCreateMission: (mission: Omit<Mission, 'id' | 'createdAt'>) => void;
  onUpdateMission: (id: string, patch: Partial<Mission>) => void;
  onDeleteMission: (id: string) => void;
  onConvertToQuest: (mission: Mission, questType: QuestType) => void;
  onConfirmPlan: () => void;
  onAutoOrganizeWorkspace?: () => Promise<number>;
}

export function MissionsWorkspace({
  missions,
  quests,
  todayDate,
  isPlanConfirmed,
  tokens,
  onToggleComplete,
  onToggleSubtask,
  onCreateMission,
  onUpdateMission,
  onDeleteMission,
  onConvertToQuest,
  onConfirmPlan,
  onAutoOrganizeWorkspace,
}: MissionsWorkspaceProps) {
  const [tab, setTab] = useState<'planned' | 'inbox' | 'calendar' | 'archive'>('planned');
  const [showNewForm, setShowNewForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | MissionCategory>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | MissionTaskType>('All');
  const [organizeNotice, setOrganizeNotice] = useState<string | null>(null);
  const [organizingBusy, setOrganizingBusy] = useState(false);

  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('📘');
  const [category, setCategory] = useState<MissionCategory>('Knowledge');
  const [taskType, setTaskType] = useState<MissionTaskType>('main_story');
  const [tagsText, setTagsText] = useState('');
  const [scheduledDate, setScheduledDate] = useState(todayDate);
  const [scheduledTime, setScheduledTime] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [ratings, setRatings] = useState<MissionRatings>({
    difficulty: 3,
    time: 2,
    importance: 4,
    effort: 3,
  });
  const [isRewardEligible, setIsRewardEligible] = useState(true);
  const [recurrence, setRecurrence] = useState<'none' | 'daily' | 'weekly' | 'monthly'>('none');
  const [aiBusyId, setAiBusyId] = useState<string | null>(null);

  const matchesFilter = (m: Mission) => {
    if (categoryFilter !== 'All' && m.category !== categoryFilter) return false;
    if (typeFilter !== 'All' && (m.taskType ?? 'side_quest') !== typeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const typeLabel = getTaskTypeMeta(m.taskType).shortLabel.toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        typeLabel.includes(q) ||
        (m.tags ?? []).some((t) => t.toLowerCase().includes(q)) ||
        (m.notes ?? '').toLowerCase().includes(q)
      );
    }
    return true;
  };

  const inboxMissions = missions.filter((m) => m.status === 'Inbox' && matchesFilter(m));
  const plannedMissions = missions
    .filter((m) => (m.status === 'Planned' || m.status === 'In Progress') && matchesFilter(m))
    .sort((a, b) => (a.scheduledTime ?? '99:99').localeCompare(b.scheduledTime ?? '99:99'));
  const archiveMissions = missions.filter(
    (m) =>
      (m.status === 'Completed' || m.status === 'Postponed' || m.status === 'Archived') &&
      matchesFilter(m),
  );

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const typeMeta = getTaskTypeMeta(taskType);
    const parsedTags = Array.from(
      new Set(
        tagsText
          .split(',')
          .map((t) => t.trim().replace(/^#/, '').toLowerCase())
          .filter(Boolean),
      ),
    );
    onCreateMission({
      title: title.trim(),
      emoji: emoji || typeMeta.emoji,
      category,
      taskType,
      tags: parsedTags,
      ratings,
      priority: typeMeta.defaultPriority,
      status: 'Planned',
      scheduledDate: scheduledDate || todayDate,
      scheduledTime: scheduledTime || undefined,
      reminderEnabled: Boolean(scheduledTime) && reminderEnabled,
      subtasks: [],
      isRewardEligible,
      wasInConfirmedPlan: !isPlanConfirmed && (scheduledDate || todayDate) === todayDate,
      recurring: recurrence === 'none' ? undefined : { frequency: recurrence, interval: 1 },
    });
    setTitle('');
    setTagsText('');
    setScheduledTime('');
    setRecurrence('none');
    setShowNewForm(false);
    setTab('planned');
  };

  const handleAiRateInbox = async (mission: Mission) => {
    setAiBusyId(mission.id);
    const res = await suggestMissionClassification(mission, todayDate);
    onUpdateMission(mission.id, {
      title: res.refinedTitle,
      emoji: res.emoji,
      taskType: res.taskType,
      tags: res.tags,
      category: res.category,
      ratings: res.ratings,
      isRewardEligible: res.isRewardEligible,
    });
    setAiBusyId(null);
  };

  const handleAutoOrganize = async () => {
    if (!onAutoOrganizeWorkspace) return;
    setOrganizingBusy(true);
    const count = await onAutoOrganizeWorkspace();
    setOrganizeNotice(
      count > 0
        ? `Max organized and cleaned ${count} mission${count === 1 ? '' : 's'} (titles, Main Story vs Habits, emojis & #tags).`
        : 'Everything is already neatly classified and organized.',
    );
    setOrganizingBusy(false);
  };

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('planned')}
            className={
              tab === 'planned'
                ? `${tokens.primaryButtonClass} px-3.5 py-2`
                : `${tokens.secondaryButtonClass} px-3.5 py-2`
            }
          >
            Planned ({plannedMissions.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('inbox')}
            className={
              tab === 'inbox'
                ? `${tokens.primaryButtonClass} px-3.5 py-2`
                : `${tokens.secondaryButtonClass} px-3.5 py-2`
            }
          >
            Task Inbox ({inboxMissions.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('calendar')}
            className={
              tab === 'calendar'
                ? `${tokens.primaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
                : `${tokens.secondaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`
            }
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Calendar
          </button>
          <button
            type="button"
            onClick={() => setTab('archive')}
            className={
              tab === 'archive'
                ? `${tokens.primaryButtonClass} px-3.5 py-2`
                : `${tokens.secondaryButtonClass} px-3.5 py-2`
            }
          >
            Done &amp; Archive ({archiveMissions.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onAutoOrganizeWorkspace && (
            <button
              type="button"
              disabled={organizingBusy}
              onClick={() => void handleAutoOrganize()}
              className={`${tokens.secondaryButtonClass} px-3 py-2 flex items-center gap-1.5 disabled:opacity-50`}
            >
              <Wand2 className={`w-3.5 h-3.5 ${tokens.accentOrange}`} />
              {organizingBusy ? 'Organizing...' : 'Organize with Max'}
            </button>
          )}
          {!isPlanConfirmed && plannedMissions.length > 0 && (
            <button
              type="button"
              onClick={onConfirmPlan}
              className={`${tokens.secondaryButtonClass} px-3 py-2`}
            >
              Lock Daily Plan
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNewForm((v) => !v)}
            className={`${tokens.primaryButtonClass} px-3.5 py-2 flex items-center gap-1.5`}
          >
            <Plus className="w-4 h-4" />
            New Mission
          </button>
        </div>
      </div>

      {organizeNotice && (
        <div className={`${tokens.mutedPanelClass} px-3.5 py-2 text-xs font-mono ${tokens.accentCyan}`}>
          {organizeNotice}
        </div>
      )}

      {/* Search, Category & Task Type Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search missions, #tags, task types, or notes..."
          aria-label="Filter missions"
          className={`${tokens.inputClass} flex-1 min-w-[180px] px-3 py-1.5 text-xs`}
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'All' | MissionTaskType)}
          aria-label="Filter by task type"
          className={`${tokens.inputClass} px-2.5 py-1.5 text-xs font-mono`}
        >
          <option value="All">All Types</option>
          {MISSION_TASK_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.emoji} {t.shortLabel}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'All' | MissionCategory)}
          aria-label="Filter by category"
          className={`${tokens.inputClass} px-2.5 py-1.5 text-xs font-mono`}
        >
          <option value="All">All Categories</option>
          {MISSION_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* New Mission Form */}
      {showNewForm && (
        <form onSubmit={handleCreate} className={`${tokens.cardElevatedClass} p-5 space-y-4`}>
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base">Create Organized Mission</h3>
            <span className={`font-mono text-xs ${tokens.accentBlue}`}>
              Computed XP: +{calculateMissionXp(ratings)} XP
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <select
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              aria-label="Emoji"
              className={`${tokens.inputClass} sm:col-span-2 px-2 py-2 text-base text-center`}
            >
              {MISSION_EMOJIS.map((em) => (
                <option key={em} value={em}>
                  {em}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mission title (e.g., Math Unit 1 Deep Dive)..."
              className={`${tokens.inputClass} sm:col-span-6 px-3 py-2 text-sm`}
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MissionCategory)}
              className={`${tokens.inputClass} sm:col-span-4 px-3 py-2 text-sm`}
            >
              {MISSION_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <select
              value={taskType}
              onChange={(e) => {
                const nextType = e.target.value as MissionTaskType;
                setTaskType(nextType);
                const meta = getTaskTypeMeta(nextType);
                setEmoji(meta.emoji);
                setIsRewardEligible(meta.rewardEligible);
              }}
              aria-label="Task Type"
              className={`${tokens.inputClass} px-3 py-2 text-xs font-mono`}
            >
              {MISSION_TASK_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.emoji} {t.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Tags (comma-separated: study, math)"
              className={`${tokens.inputClass} px-3 py-2 text-xs font-mono`}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                aria-label="Scheduled date"
                className={`${tokens.inputClass} px-2 py-2 text-xs font-mono`}
              />
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                aria-label="Alarm time"
                className={`${tokens.inputClass} px-2 py-2 text-xs font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            {(['difficulty', 'time', 'importance', 'effort'] as const).map((field) => (
              <label key={field} className="space-y-1 block">
                <span className="uppercase opacity-75">
                  {field} ({ratings[field]}/5)
                </span>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={ratings[field]}
                  onChange={(e) =>
                    setRatings((prev) => ({
                      ...prev,
                      [field]: Number(e.target.value) as Rating1To5,
                    }))
                  }
                  className="w-full"
                />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-mono cursor-pointer">
                <input
                  type="checkbox"
                  checked={isRewardEligible}
                  onChange={(e) => setIsRewardEligible(e.target.checked)}
                />
                Reward Eligible
              </label>
              {scheduledTime && (
                <label className="flex items-center gap-2 text-xs font-mono cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reminderEnabled}
                    onChange={(e) => setReminderEnabled(e.target.checked)}
                  />
                  Alarm at {scheduledTime}
                </label>
              )}

              <select
                value={recurrence}
                onChange={(e) =>
                  setRecurrence(e.target.value as 'none' | 'daily' | 'weekly' | 'monthly')
                }
                aria-label="Recurring schedule"
                className={`${tokens.inputClass} px-2.5 py-1 text-xs font-mono`}
              >
                <option value="none">One-time</option>
                <option value="daily">Repeats Daily</option>
                <option value="weekly">Repeats Weekly</option>
                <option value="monthly">Repeats Monthly</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className={`${tokens.secondaryButtonClass} px-3 py-1.5`}
              >
                Cancel
              </button>
              <button type="submit" className={`${tokens.primaryButtonClass} px-4 py-1.5`}>
                Add to Planned
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Tab Views */}
      {tab === 'planned' && (
        <div className="space-y-3">
          {plannedMissions.length === 0 ? (
            <div className={`${tokens.cardClass} p-8 text-center text-sm ${tokens.textMuted}`}>
              No open planned missions. Triage from Inbox or add a new mission above.
            </div>
          ) : (
            plannedMissions.map((m) => (
              <MissionCard
                key={m.id}
                mission={m}
                tokens={tokens}
                onToggleComplete={onToggleComplete}
                onToggleSubtask={onToggleSubtask}
                onUpdateMission={onUpdateMission}
                onDeleteMission={onDeleteMission}
              />
            ))
          )}
        </div>
      )}

      {tab === 'inbox' && (
        <div className="space-y-3">
          {inboxMissions.length === 0 ? (
            <div className={`${tokens.cardClass} p-8 text-center text-sm ${tokens.textMuted}`}>
              Inbox is clear. Quick Capture drops new thoughts here without friction.
            </div>
          ) : (
            inboxMissions.map((m) => {
              const typeMeta = getTaskTypeMeta(m.taskType);
              return (
                <div key={m.id} className={`${tokens.cardClass} p-4 space-y-3`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-display font-semibold text-base">
                        {m.emoji ? `${m.emoji} ` : ''}
                        {m.title}
                      </div>
                      <div className={`font-mono text-xs mt-0.5 ${tokens.textMuted}`}>
                        {typeMeta.emoji} {typeMeta.shortLabel} · {m.category} · +
                        {calculateMissionXp(m.ratings)} XP (D{m.ratings.difficulty}/T
                        {m.ratings.time}/I{m.ratings.importance}/E{m.ratings.effort})
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={aiBusyId === m.id}
                      onClick={() => void handleAiRateInbox(m)}
                      className={`${tokens.secondaryButtonClass} px-3 py-1.5 flex items-center gap-1.5`}
                    >
                      <Sparkles className={`w-3.5 h-3.5 ${tokens.accentOrange}`} />
                      {aiBusyId === m.id ? 'Max classifying...' : 'Clean & Classify'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateMission(m.id, {
                          status: 'Planned',
                          scheduledDate: m.scheduledDate || todayDate,
                          wasInConfirmedPlan: !isPlanConfirmed,
                        })
                      }
                      className={`${tokens.primaryButtonClass} px-3 py-1.5 flex items-center gap-1`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      Schedule Today
                    </button>
                    <button
                      type="button"
                      onClick={() => onConvertToQuest(m, 'main')}
                      className={`${tokens.secondaryButtonClass} px-2.5 py-1.5 text-xs`}
                    >
                      🎯 Main Story Quest
                    </button>
                    <button
                      type="button"
                      onClick={() => onConvertToQuest(m, 'side')}
                      className={`${tokens.secondaryButtonClass} px-2.5 py-1.5 text-xs`}
                    >
                      🧭 Side Quest
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateMission(m.id, { status: 'Postponed' as MissionStatus })}
                      className={`${tokens.secondaryButtonClass} px-2.5 py-1.5 flex items-center gap-1`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      Postpone
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateMission(m.id, { status: 'Archived' as MissionStatus })}
                      className={`${tokens.secondaryButtonClass} px-2.5 py-1.5 flex items-center gap-1`}
                    >
                      <Archive className="w-3.5 h-3.5" />
                      Archive
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMission(m.id)}
                      aria-label="Delete mission"
                      className={`ml-auto p-1.5 ${tokens.accentRed} hover:opacity-80`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'calendar' && (
        <CalendarView
          missions={missions}
          quests={quests}
          todayDate={todayDate}
          isPlanConfirmed={isPlanConfirmed}
          tokens={tokens}
          onToggleComplete={onToggleComplete}
          onToggleSubtask={onToggleSubtask}
          onCreateMission={onCreateMission}
          onUpdateMission={onUpdateMission}
          onDeleteMission={onDeleteMission}
        />
      )}

      {tab === 'archive' && (
        <div className="space-y-3">
          {archiveMissions.length === 0 ? (
            <div className={`${tokens.cardClass} p-8 text-center text-sm ${tokens.textMuted}`}>
              No completed, postponed, or archived missions yet.
            </div>
          ) : (
            archiveMissions.map((m) => (
              <div key={m.id} className="space-y-1.5">
                <MissionCard
                  mission={m}
                  tokens={tokens}
                  onToggleComplete={onToggleComplete}
                  onToggleSubtask={onToggleSubtask}
                  onUpdateMission={onUpdateMission}
                  onDeleteMission={onDeleteMission}
                />
                {(m.status === 'Postponed' || m.status === 'Archived') && (
                  <div className="flex items-center justify-end gap-2 px-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateMission(m.id, {
                          status: 'Planned',
                          scheduledDate: todayDate,
                        })
                      }
                      className={`${tokens.secondaryButtonClass} px-2.5 py-1 text-xs`}
                    >
                      Restore to Planned
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMission(m.id)}
                      className={`font-mono text-xs ${tokens.accentRed} hover:underline`}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
