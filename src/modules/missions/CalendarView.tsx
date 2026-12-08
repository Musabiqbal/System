import { useMemo, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Compass, Plus } from 'lucide-react';
import {
  cleanAndClassifyTaskInput,
  getTaskTypeMeta,
  MISSION_TASK_TYPES,
  type Mission,
  type MissionTaskType,
  type Quest,
} from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';
import { MissionCard } from './MissionCard';

interface CalendarViewProps {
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
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function toYmd(y: number, mZero: number, d: number): string {
  return `${y}-${String(mZero + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function CalendarView({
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
}: CalendarViewProps) {
  const [initY, initM] = todayDate.split('-').map(Number);
  const [viewYear, setViewYear] = useState(initY || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState((initM || new Date().getMonth() + 1) - 1);
  const [selectedDate, setSelectedDate] = useState(todayDate);

  const [quickTitle, setQuickTitle] = useState('');
  const [quickTime, setQuickTime] = useState('');
  const [quickType, setQuickType] = useState<MissionTaskType>('main_story');

  const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();

  const dayCells = useMemo(() => {
    const cells: (string | null)[] = [];
    for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(toYmd(viewYear, viewMonth, d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth, firstWeekday, daysInMonth]);

  const activeMissions = missions.filter((m) => m.status !== 'Archived');
  const selectedMissions = activeMissions
    .filter((m) => m.scheduledDate === selectedDate)
    .sort((a, b) => (a.scheduledTime ?? '99:99').localeCompare(b.scheduledTime ?? '99:99'));
  const selectedQuests = quests.filter((q) => q.targetDate === selectedDate);
  const unscheduledMissions = activeMissions.filter(
    (m) => !m.scheduledDate && m.status !== 'Completed',
  );

  const goMonth = (delta: number) => {
    const d = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(d.getUTCFullYear());
    setViewMonth(d.getUTCMonth());
  };

  const handleQuickAddOnDay = (e: FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    const refined = cleanAndClassifyTaskInput(quickTitle, selectedDate);
    const meta = getTaskTypeMeta(quickType);
    onCreateMission({
      title: refined.title,
      emoji: refined.emoji || meta.emoji,
      category: refined.category,
      taskType: quickType,
      tags: refined.tags,
      ratings: refined.ratings,
      priority: meta.defaultPriority,
      status: 'Planned',
      scheduledDate: selectedDate,
      scheduledTime: quickTime || refined.scheduledTime,
      reminderEnabled: Boolean(quickTime || refined.scheduledTime),
      subtasks: [],
      isRewardEligible: meta.rewardEligible || refined.isRewardEligible,
      wasInConfirmedPlan: !isPlanConfirmed && selectedDate === todayDate,
    });
    setQuickTitle('');
    setQuickTime('');
  };

  return (
    <div className="space-y-5">
      {/* Month Header */}
      <div className={`${tokens.cardClass} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-lg">
              {MONTHS[viewMonth]} {viewYear}
            </h3>
            <p className={`text-xs font-mono ${tokens.textMuted}`}>
              Click any date to inspect, schedule, edit alarm times, or track quest deadlines.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => goMonth(-1)}
              aria-label="Previous month"
              className={`${tokens.secondaryButtonClass} p-2`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const [y, m] = todayDate.split('-').map(Number);
                setViewYear(y);
                setViewMonth(m - 1);
                setSelectedDate(todayDate);
              }}
              className={`${tokens.secondaryButtonClass} px-3 py-1.5 text-xs`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => goMonth(1)}
              aria-label="Next month"
              className={`${tokens.secondaryButtonClass} p-2`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className={`text-center font-mono text-[10px] uppercase py-1 ${tokens.textMuted}`}
            >
              {wd}
            </div>
          ))}

          {dayCells.map((ymd, idx) => {
            if (!ymd) {
              return <div key={`empty-${idx}`} className="min-h-[76px] opacity-30" />;
            }
            const dayNum = Number(ymd.slice(-2));
            const dayMissions = activeMissions.filter((m) => m.scheduledDate === ymd);
            const dayQuests = quests.filter((q) => q.targetDate === ymd);
            const isToday = ymd === todayDate;
            const isSelected = ymd === selectedDate;

            return (
              <button
                key={ymd}
                type="button"
                onClick={() => setSelectedDate(ymd)}
                className={`min-h-[76px] p-1.5 rounded-lg border text-left transition flex flex-col gap-1 ${
                  isSelected
                    ? `${tokens.cardElevatedClass} ring-2 ring-current`
                    : `${tokens.mutedPanelClass} hover:opacity-95`
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono text-xs font-bold ${
                      isToday ? tokens.accentOrange : tokens.textPrimary
                    }`}
                  >
                    {dayNum}
                  </span>
                  {(dayMissions.length > 0 || dayQuests.length > 0) && (
                    <span className={`font-mono text-[9px] ${tokens.accentBlue}`}>
                      {dayMissions.length + dayQuests.length}
                    </span>
                  )}
                </div>

                <div className="space-y-0.5 overflow-hidden">
                  {dayQuests.slice(0, 1).map((q) => (
                    <div
                      key={q.id}
                      className={`truncate font-mono text-[9px] px-1 rounded ${tokens.tagOrangeClass}`}
                    >
                      🚩 {q.title}
                    </div>
                  ))}
                  {dayMissions.slice(0, 2).map((m) => (
                    <div
                      key={m.id}
                      className={`truncate font-mono text-[9px] px-1 rounded ${
                        m.status === 'Completed'
                          ? 'line-through opacity-50'
                          : m.taskType === 'main_story'
                            ? tokens.tagBlueClass
                            : tokens.tagCyanClass
                      }`}
                    >
                      {m.emoji || getTaskTypeMeta(m.taskType).emoji}{' '}
                      {m.scheduledTime ? `${m.scheduledTime} ` : ''}
                      {m.title}
                    </div>
                  ))}
                  {dayMissions.length > 2 && (
                    <div className={`font-mono text-[9px] ${tokens.textMuted}`}>
                      +{dayMissions.length - 2} more
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Agenda */}
      <div className={`${tokens.cardElevatedClass} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] uppercase opacity-70">DAY AGENDA</span>
            <h4 className="font-display font-bold text-base">
              {selectedDate} {selectedDate === todayDate ? '· Today' : ''}
            </h4>
          </div>
          <span className={`font-mono text-xs ${tokens.textMuted}`}>
            {selectedMissions.length} task{selectedMissions.length === 1 ? '' : 's'} ·{' '}
            {selectedQuests.length} quest milestone{selectedQuests.length === 1 ? '' : 's'}
          </span>
        </div>

        <form onSubmit={handleQuickAddOnDay} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder={`Add task on ${selectedDate}...`}
            className={`${tokens.inputClass} sm:col-span-5 px-3 py-1.5 text-xs`}
          />
          <select
            value={quickType}
            onChange={(e) => setQuickType(e.target.value as MissionTaskType)}
            aria-label="Quick calendar task type"
            className={`${tokens.inputClass} sm:col-span-3 px-2 py-1.5 text-xs font-mono`}
          >
            {MISSION_TASK_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.emoji} {t.shortLabel}
              </option>
            ))}
          </select>
          <input
            type="time"
            value={quickTime}
            onChange={(e) => setQuickTime(e.target.value)}
            aria-label="Alarm time"
            className={`${tokens.inputClass} sm:col-span-2 px-2 py-1.5 text-xs font-mono`}
          />
          <button
            type="submit"
            className={`${tokens.primaryButtonClass} sm:col-span-2 px-3 py-1.5 flex items-center justify-center gap-1 text-xs`}
          >
            <Plus className="w-3.5 h-3.5" />
            Schedule
          </button>
        </form>

        {selectedQuests.length > 0 && (
          <div className="space-y-1.5">
            {selectedQuests.map((q) => (
              <div
                key={q.id}
                className={`${tokens.mutedPanelClass} px-3 py-2 flex items-center justify-between text-xs`}
              >
                <span className="flex items-center gap-2 font-display font-semibold">
                  <Compass className={`w-4 h-4 ${tokens.accentOrange}`} />
                  {q.type.toUpperCase()} QUEST TARGET: {q.title}
                </span>
                <span className="font-mono font-bold">{q.progressPct}%</span>
              </div>
            ))}
          </div>
        )}

        {selectedMissions.length === 0 ? (
          <p className={`text-xs ${tokens.textMuted}`}>
            No missions scheduled on {selectedDate}. Use the bar above or assign an unscheduled item below.
          </p>
        ) : (
          <div className="space-y-2.5">
            {selectedMissions.map((m) => (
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
        )}

        {unscheduledMissions.length > 0 && (
          <div className="pt-3 border-t border-current/10 space-y-2">
            <div className={`font-mono text-[10px] uppercase ${tokens.textMuted}`}>
              Unscheduled Backlog ({unscheduledMissions.length}) — assign to {selectedDate}
            </div>
            <div className="flex flex-wrap gap-2">
              {unscheduledMissions.slice(0, 6).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    onUpdateMission(m.id, {
                      status: 'Planned',
                      scheduledDate: selectedDate,
                    })
                  }
                  className={`${tokens.secondaryButtonClass} px-2.5 py-1 text-xs`}
                >
                  + {m.emoji || '📌'} {m.title.slice(0, 28)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
