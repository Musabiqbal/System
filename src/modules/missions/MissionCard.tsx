import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Coins,
  Pencil,
  RotateCcw,
} from 'lucide-react';
import {
  calculateMissionXp,
  type Mission,
  type MissionCategory,
  type MissionRatings,
  type Rating1To5,
} from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';

interface MissionCardProps {
  mission: Mission;
  tokens: DirectionTokens;
  onToggleComplete: (missionId: string) => void;
  onToggleSubtask?: (missionId: string, subtaskId: string) => void;
  onUpdateMission?: (missionId: string, patch: Partial<Mission>) => void;
}

const CATEGORIES: MissionCategory[] = [
  'Knowledge',
  'Creation',
  'Responsibility',
  'Personal',
  'Health',
  'Social',
  'Financial',
];

/**
 * Clean, uncluttered Mission Card:
 * Shows title, XP, category, and completion toggle upfront;
 * tucks D/T/I/E ratings, subtasks, and inline edit controls into an expandable drawer.
 */
export function MissionCard({
  mission,
  tokens,
  onToggleComplete,
  onToggleSubtask,
  onUpdateMission,
}: MissionCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(mission.title);
  const [editCategory, setEditCategory] = useState<MissionCategory>(mission.category);
  const [editRatings, setEditRatings] = useState<MissionRatings>(mission.ratings);
  const [editReward, setEditReward] = useState(mission.isRewardEligible);
  const [editNotes, setEditNotes] = useState(mission.notes ?? '');

  const isCompleted = mission.status === 'Completed';
  const xpValue = mission.xpAwardedSnapshot ?? calculateMissionXp(mission.ratings);
  const completedSubtasks = mission.subtasks.filter((s) => s.completed).length;

  const handleSaveEdit = () => {
    if (!onUpdateMission || !editTitle.trim()) return;
    onUpdateMission(mission.id, {
      title: editTitle.trim(),
      category: editCategory,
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
              {mission.title}
            </h4>

            <div className="flex items-center gap-2 shrink-0">
              {mission.isRewardEligible && (
                <span title="Eligible for Reward XP">
                  <Coins className={`w-3.5 h-3.5 ${tokens.accentOrange}`} />
                </span>
              )}
              <span className={`font-mono text-xs font-semibold ${tokens.accentBlue}`}>
                +{xpValue} XP
              </span>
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

          <div className="mt-1 flex items-center gap-2.5 text-[11px] font-mono">
            <span className={tokens.textMuted}>{mission.category}</span>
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
            {isCompleted && (
              <button
                type="button"
                onClick={() => onToggleComplete(mission.id)}
                className={`ml-auto inline-flex items-center gap-1 ${tokens.accentOrange} hover:underline`}
              >
                <RotateCcw className="w-3 h-3" />
                Undo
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
                  <button
                    type="button"
                    onClick={() => {
                      setEditTitle(mission.title);
                      setEditCategory(mission.category);
                      setEditRatings(mission.ratings);
                      setEditReward(mission.isRewardEligible);
                      setEditNotes(mission.notes ?? '');
                      setEditing(true);
                    }}
                    className={`inline-flex items-center gap-1 ${tokens.accentBlue} hover:underline`}
                  >
                    <Pencil className="w-3 h-3" />
                    Edit
                  </button>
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
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className={`${tokens.inputClass} px-2.5 py-1.5 text-xs`}
                />
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as MissionCategory)}
                  className={`${tokens.inputClass} px-2.5 py-1.5 text-xs`}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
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
