import { useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Coins,
  Pencil,
  RotateCcw,
  Trash2,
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
  type MissionTaskType,
  type Rating1To5,
} from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';

interface MissionCardProps {
  mission: Mission;
  tokens: DirectionTokens;
  onToggleComplete: (missionId: string) => void;
  onToggleSubtask?: (missionId: string, subtaskId: string) => void;
  onUpdateMission?: (missionId: string, patch: Partial<Mission>) => void;
  onDeleteMission?: (missionId: string) => void;
}

/**
 * Uncluttered, fully editable Mission Card:
 * Supports emoji, task type badges (Main Story / Side Quest / Habit / Exercise),
 * #tags, scheduled date & alarm time editing, Side -> Main promotion, and instant delete.
 */
export function MissionCard({
  mission,
  tokens,
  onToggleComplete,
  onToggleSubtask,
  onUpdateMission,
  onDeleteMission,
}: MissionCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);

  const [editTitle, setEditTitle] = useState(mission.title);
  const [editEmoji, setEditEmoji] = useState(mission.emoji ?? '');
  const [editCategory, setEditCategory] = useState<MissionCategory>(mission.category);
  const [editTaskType, setEditTaskType] = useState<MissionTaskType>(
    mission.taskType ?? 'side_quest',
  );
  const [editTagsText, setEditTagsText] = useState((mission.tags ?? []).join(', '));
  const [editDate, setEditDate] = useState(mission.scheduledDate ?? '');
  const [editTime, setEditTime] = useState(mission.scheduledTime ?? '');
  const [editReminder, setEditReminder] = useState(mission.reminderEnabled ?? true);
  const [editLeadMins, setEditLeadMins] = useState(mission.reminderMinutesBefore ?? 0);
  const [editRecurrence, setEditRecurrence] = useState<
    'none' | 'daily' | 'weekly' | 'monthly' | 'custom'
  >(mission.recurring?.frequency ?? 'none');
  const [editRatings, setEditRatings] = useState<MissionRatings>(mission.ratings);
  const [editReward, setEditReward] = useState(mission.isRewardEligible);
  const [editNotes, setEditNotes] = useState(mission.notes ?? '');

  const isCompleted = mission.status === 'Completed';
  const xpValue = mission.xpAwardedSnapshot ?? calculateMissionXp(mission.ratings);
  const completedSubtasks = mission.subtasks.filter((s) => s.completed).length;
  const typeMeta = getTaskTypeMeta(mission.taskType);

  const startEditing = () => {
    setEditTitle(mission.title);
    setEditEmoji(mission.emoji ?? typeMeta.emoji);
    setEditCategory(mission.category);
    setEditTaskType(mission.taskType ?? 'side_quest');
    setEditTagsText((mission.tags ?? []).join(', '));
    setEditDate(mission.scheduledDate ?? '');
    setEditTime(mission.scheduledTime ?? '');
    setEditReminder(mission.reminderEnabled ?? true);
    setEditLeadMins(mission.reminderMinutesBefore ?? 0);
    setEditRecurrence(mission.recurring?.frequency ?? 'none');
    setEditRatings(mission.ratings);
    setEditReward(mission.isRewardEligible);
    setEditNotes(mission.notes ?? '');
    setExpanded(true);
    setEditing(true);
  };

  const handleSaveEdit = () => {
    if (!onUpdateMission || !editTitle.trim()) return;
    const parsedTags = Array.from(
      new Set(
        editTagsText
          .split(',')
          .map((t) => t.trim().replace(/^#/, '').toLowerCase())
          .filter(Boolean),
      ),
    );
    onUpdateMission(mission.id, {
      title: editTitle.trim(),
      emoji: editEmoji || undefined,
      category: editCategory,
      taskType: editTaskType,
      tags: parsedTags,
      scheduledDate: editDate || undefined,
      scheduledTime: editTime || undefined,
      reminderEnabled: Boolean(editTime) && editReminder,
      reminderMinutesBefore: editLeadMins,
      reminderFiredAt: undefined,
      recurring:
        editRecurrence === 'none'
          ? undefined
          : { frequency: editRecurrence, interval: 1 },
      ratings: editRatings,
      isRewardEligible: editReward,
      notes: editNotes.trim() || undefined,
    });
    setEditing(false);
  };

  return (
    <div
      className={`${tokens.cardClass} px-4 py-3.5 transition-all ${
        isCompleted ? 'opacity-75' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onToggleComplete(mission.id)}
          aria-label={isCompleted ? `Undo ${mission.title}` : `Complete ${mission.title}`}
          className="shrink-0 focus:outline-none"
        >
          {isCompleted ? (
            <CheckCircle2 className={`w-5 h-5 ${tokens.accentCyan}`} />
          ) : (
            <Circle className={`w-5 h-5 ${tokens.textMuted} hover:${tokens.accentBlue}`} />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h4
              className={`font-display font-semibold text-sm sm:text-[15px] truncate ${
                isCompleted ? `line-through ${tokens.textMuted}` : tokens.textPrimary
              }`}
            >
              {mission.emoji ? <span className="mr-1.5">{mission.emoji}</span> : null}
              {mission.title}
            </h4>

            <div className="flex items-center gap-1.5 shrink-0">
              {mission.isRewardEligible && (
                <span title="Eligible for Reward XP">
                  <Coins className={`w-3.5 h-3.5 ${tokens.accentOrange}`} />
                </span>
              )}
              <span className={`font-mono text-xs font-semibold ${tokens.accentBlue}`}>
                +{xpValue} XP
              </span>
              {onUpdateMission && !isCompleted && (
                <button
                  type="button"
                  onClick={startEditing}
                  aria-label={`Edit ${mission.title}`}
                  title="Edit time, type, tags, or ratings"
                  className={`p-1 rounded ${tokens.textMuted} hover:opacity-100`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
              {onDeleteMission && (
                <button
                  type="button"
                  onClick={() => onDeleteMission(mission.id)}
                  aria-label={`Delete ${mission.title}`}
                  title="Delete mission"
                  className={`p-1 rounded ${tokens.accentRed} opacity-75 hover:opacity-100`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-label="Toggle mission details"
                className={`p-1 rounded ${tokens.textMuted} hover:opacity-100`}
              >
                {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span
              className={`${tokens.badgeClass} ${
                mission.taskType === 'main_story'
                  ? tokens.tagBlueClass
                  : mission.taskType === 'extra_study' || mission.taskType === 'deep_work'
                    ? tokens.tagCyanClass
                    : tokens.tagOrangeClass
              }`}
            >
              {typeMeta.emoji} {typeMeta.shortLabel}
            </span>
            <span className={tokens.textMuted}>{mission.category}</span>
            {mission.scheduledDate && (
              <span className={`inline-flex items-center gap-1 ${tokens.textMuted}`}>
                <Calendar className="w-3 h-3" />
                {mission.scheduledDate}
              </span>
            )}
            {mission.scheduledTime && (
              <span className={`inline-flex items-center gap-1 ${tokens.accentCyan}`}>
                <Clock className="w-3 h-3" />
                {mission.scheduledTime}
                {mission.reminderEnabled !== false && <Bell className="w-2.5 h-2.5" />}
              </span>
            )}
            {mission.recurring && (
              <span className={tokens.accentCyan}>· {mission.recurring.frequency}</span>
            )}
            {mission.subtasks.length > 0 && (
              <span className={tokens.textMuted}>
                · {completedSubtasks}/{mission.subtasks.length} steps
              </span>
            )}
            {!mission.wasInConfirmedPlan && (
              <span className={tokens.accentOrange}>· Bonus</span>
            )}
            {(mission.tags ?? []).slice(0, 3).map((tag) => (
              <span key={tag} className={`opacity-75 ${tokens.accentBlue}`}>
                #{tag}
              </span>
            ))}
            {isCompleted && (
              <button
                type="button"
                onClick={() => onToggleComplete(mission.id)}
                className={`ml-auto inline-flex items-center gap-1 ${tokens.accentOrange} hover:underline`}
              >
                <RotateCcw className="w-3 h-3" />
                Undo Complete
              </button>
            )}
          </div>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-current/10 space-y-2.5 pl-8">
          {!editing ? (
            <>
              {mission.description && (
                <p className={`text-xs ${tokens.textSecondary}`}>{mission.description}</p>
              )}
              {mission.notes && (
                <p className={`text-xs italic ${tokens.textMuted}`}>Note: {mission.notes}</p>
              )}

              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <span className={`${tokens.badgeClass} ${tokens.tagBlueClass}`}>
                  D{mission.ratings.difficulty} · T{mission.ratings.time} · I
                  {mission.ratings.importance} · E{mission.ratings.effort}
                </span>
                {onUpdateMission && !isCompleted && (
                  <>
                    <button
                      type="button"
                      onClick={startEditing}
                      className={`inline-flex items-center gap-1 ${tokens.accentBlue} hover:underline`}
                    >
                      <Pencil className="w-3 h-3" />
                      Edit Time / Details
                    </button>
                    {mission.taskType !== 'main_story' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMission(mission.id, {
                            taskType: 'main_story',
                            priority: 'high',
                            isRewardEligible: true,
                          })
                        }
                        className={`inline-flex items-center gap-1 ${tokens.accentOrange} hover:underline`}
                      >
                        <ArrowUpRight className="w-3 h-3" />
                        Promote to Main Story
                      </button>
                    )}
                    {mission.taskType === 'main_story' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMission(mission.id, {
                            taskType: 'side_quest',
                            priority: 'medium',
                          })
                        }
                        className={`inline-flex items-center gap-1 ${tokens.textMuted} hover:underline`}
                      >
                        <RotateCcw className="w-3 h-3" />
                        Move to Side Quest
                      </button>
                    )}
                  </>
                )}
              </div>

              {mission.subtasks.length > 0 && (
                <div className="space-y-1.5">
                  {mission.subtasks.map((st) => (
                    <label key={st.id} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={st.completed}
                        onChange={() => onToggleSubtask?.(mission.id, st.id)}
                      />
                      <span className={st.completed ? `line-through ${tokens.textMuted}` : ''}>
                        {st.title}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select
                  value={editEmoji}
                  onChange={(e) => setEditEmoji(e.target.value)}
                  aria-label="Mission emoji"
                  className={`${tokens.inputClass} sm:col-span-2 px-2 py-1.5 text-sm text-center`}
                >
                  <option value="">Auto</option>
                  {MISSION_EMOJIS.map((em) => (
                    <option key={em} value={em}>
                      {em}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Mission title..."
                  className={`${tokens.inputClass} sm:col-span-6 px-2.5 py-1.5 text-xs`}
                />
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as MissionCategory)}
                  className={`${tokens.inputClass} sm:col-span-4 px-2.5 py-1.5 text-xs`}
                >
                  {MISSION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <select
                  value={editTaskType}
                  onChange={(e) => setEditTaskType(e.target.value as MissionTaskType)}
                  aria-label="Task Type"
                  className={`${tokens.inputClass} px-2.5 py-1.5 text-xs font-mono`}
                >
                  {MISSION_TASK_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.emoji} {t.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={editTagsText}
                  onChange={(e) => setEditTagsText(e.target.value)}
                  placeholder="Tags: math, study, exam"
                  className={`${tokens.inputClass} px-2.5 py-1.5 text-xs font-mono`}
                />
                <select
                  value={editRecurrence}
                  onChange={(e) =>
                    setEditRecurrence(
                      e.target.value as 'none' | 'daily' | 'weekly' | 'monthly' | 'custom',
                    )
                  }
                  className={`${tokens.inputClass} px-2.5 py-1.5 text-xs font-mono`}
                >
                  <option value="none">One-time</option>
                  <option value="daily">Repeats Daily</option>
                  <option value="weekly">Repeats Weekly</option>
                  <option value="monthly">Repeats Monthly</option>
                </select>
              </div>

              {/* Date, Time & Alarm Scheduling */}
              <div className={`${tokens.mutedPanelClass} p-2.5 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs font-mono items-center`}>
                <label className="space-y-0.5 block">
                  <span className="text-[10px] opacity-70">Scheduled Date</span>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className={`${tokens.inputClass} w-full px-2 py-1 text-xs`}
                  />
                </label>
                <label className="space-y-0.5 block">
                  <span className="text-[10px] opacity-70">Alarm Time</span>
                  <input
                    type="time"
                    value={editTime}
                    onChange={(e) => setEditTime(e.target.value)}
                    className={`${tokens.inputClass} w-full px-2 py-1 text-xs`}
                  />
                </label>
                <label className="space-y-0.5 block">
                  <span className="text-[10px] opacity-70">Remind</span>
                  <select
                    value={editLeadMins}
                    onChange={(e) => setEditLeadMins(Number(e.target.value))}
                    disabled={!editTime || !editReminder}
                    className={`${tokens.inputClass} w-full px-2 py-1 text-xs`}
                  >
                    <option value={0}>At exact time</option>
                    <option value={5}>5m before</option>
                    <option value={10}>10m before</option>
                    <option value={30}>30m before</option>
                  </select>
                </label>
                <label className="flex items-center gap-1.5 text-xs cursor-pointer pt-3">
                  <input
                    type="checkbox"
                    checked={editReminder}
                    onChange={(e) => setEditReminder(e.target.checked)}
                  />
                  <span>Alarm On</span>
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                {(['difficulty', 'time', 'importance', 'effort'] as const).map((f) => (
                  <label key={f} className="space-y-0.5 block">
                    <span>
                      {f.slice(0, 4).toUpperCase()} {editRatings[f]}/5
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      value={editRatings[f]}
                      onChange={(e) =>
                        setEditRatings((prev) => ({
                          ...prev,
                          [f]: Number(e.target.value) as Rating1To5,
                        }))
                      }
                      className="w-full"
                    />
                  </label>
                ))}
              </div>
              <textarea
                rows={2}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Optional mission notes..."
                className={`${tokens.inputClass} w-full px-2.5 py-1.5 text-xs`}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-mono cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editReward}
                    onChange={(e) => setEditReward(e.target.checked)}
                  />
                  Reward Eligible (+{calculateMissionXp(editRatings)} XP)
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className={`${tokens.secondaryButtonClass} px-2.5 py-1`}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    className={`${tokens.primaryButtonClass} px-3 py-1`}
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
