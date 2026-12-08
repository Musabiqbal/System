import { useState, type FormEvent } from 'react';
import { Archive, Calendar, Clock, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  calculateMissionXp,
  type Mission,
  type MissionCategory,
  type MissionRatings,
  type MissionStatus,
  type Rating1To5,
} from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';
import { suggestMissionClassification } from '../../services/aiAssistantService';
import { MissionCard } from './MissionCard';

interface MissionsWorkspaceProps {
  missions: Mission[];
  todayDate: string;
  isPlanConfirmed: boolean;
  tokens: DirectionTokens;
  onToggleComplete: (id: string) => void;
  onToggleSubtask: (missionId: string, subtaskId: string) => void;
  onCreateMission: (mission: Omit<Mission, 'id' | 'createdAt'>) => void;
  onUpdateMission: (id: string, patch: Partial<Mission>) => void;
  onDeleteMission: (id: string) => void;
  onConvertToQuest: (mission: Mission) => void;
  onConfirmPlan: () => void;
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

export function MissionsWorkspace({
  missions,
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
}: MissionsWorkspaceProps) {
  const [tab, setTab] = useState<'planned' | 'inbox' | 'archive'>('planned');
  const [showNewForm, setShowNewForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | MissionCategory>('All');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MissionCategory>('Knowledge');
  const [ratings, setRatings] = useState<MissionRatings>({
    difficulty: 3,
    time: 2,
    importance: 3,
    effort: 3,
  });
  const [isRewardEligible, setIsRewardEligible] = useState(false);
  const [recurrence, setRecurrence] = useState<'none' | 'daily' | 'weekly' | 'monthly'>('none');
  const [aiBusyId, setAiBusyId] = useState<string | null>(null);

  const matchesFilter = (m: Mission) => {
    if (categoryFilter !== 'All' && m.category !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        (m.notes ?? '').toLowerCase().includes(q)
      );
    }
    return true;
  };

  const inboxMissions = missions.filter((m) => m.status === 'Inbox' && matchesFilter(m));
  const plannedMissions = missions.filter(
    (m) => (m.status === 'Planned' || m.status === 'In Progress') && matchesFilter(m),
  );
  const archiveMissions = missions.filter(
    (m) =>
      (m.status === 'Completed' || m.status === 'Postponed' || m.status === 'Archived') &&
      matchesFilter(m),
  );

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreateMission({
      title: title.trim(),
      category,
      ratings,
      priority: 'medium',
      status: 'Planned',
      scheduledDate: todayDate,
      subtasks: [],
      isRewardEligible,
      wasInConfirmedPlan: !isPlanConfirmed,
      recurring: recurrence === 'none' ? undefined : { frequency: recurrence, interval: 1 },
    });
    setTitle('');
    setRecurrence('none');
    setShowNewForm(false);
    setTab('planned');
  };

  const handleAiRateInbox = async (mission: Mission) => {
    setAiBusyId(mission.id);
    const res = await suggestMissionClassification(mission);
    onUpdateMission(mission.id, {
      category: res.category,
      ratings: res.ratings,
      isRewardEligible: res.isRewardEligible,
    });
    setAiBusyId(null);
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

        <div className="flex items-center gap-2">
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

      {/* Slim Search & Category Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search missions, notes, or tags..."
          aria-label="Filter missions"
          className={`${tokens.inputClass} flex-1 min-w-[180px] px-3 py-1.5 text-xs`}
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'All' | MissionCategory)}
          aria-label="Filter by category"
          className={`${tokens.inputClass} px-2.5 py-1.5 text-xs font-mono`}
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => (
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
            <h3 className="font-display font-bold text-base">Create Rated Mission</h3>
            <span className={`font-mono text-xs ${tokens.accentBlue}`}>
              Computed XP: +{calculateMissionXp(ratings)} XP
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mission title..."
              className={`${tokens.inputClass} px-3 py-2 text-sm`}
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MissionCategory)}
              className={`${tokens.inputClass} px-3 py-2 text-sm`}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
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
            inboxMissions.map((m) => (
              <div key={m.id} className={`${tokens.cardClass} p-4 space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display font-semibold text-base">{m.title}</div>
                    <div className={`font-mono text-xs mt-0.5 ${tokens.textMuted}`}>
                      {m.category} · +{calculateMissionXp(m.ratings)} XP (D{m.ratings.difficulty}/T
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
                    {aiBusyId === m.id ? 'Max rating...' : 'Ask Max to Rate'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateMission(m.id, {
                        status: 'Planned',
                        scheduledDate: todayDate,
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
                    onClick={() => onConvertToQuest(m)}
                    className={`${tokens.secondaryButtonClass} px-3 py-1.5`}
                  >
                    Convert to Quest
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
            ))
          )}
        </div>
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
