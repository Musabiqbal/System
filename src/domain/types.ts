export type VisualDirectionId =
  | 'workshop_blueprint'
  | 'cyan_lab_noir'
  | 'zine_collage_tech'
  | 'solaris_sketchpad'
  | 'midnight_circuit';

export interface ThemeCatalogItem {
  id: VisualDirectionId;
  name: string;
  codename: string;
  costRewardXp: number;
  description: string;
}

export type MissionCategory =
  | 'Knowledge'
  | 'Creation'
  | 'Responsibility'
  | 'Personal'
  | 'Health'
  | 'Social'
  | 'Financial';

export type MissionStatus =
  | 'Inbox'
  | 'Planned'
  | 'In Progress'
  | 'Completed'
  | 'Postponed'
  | 'Archived';

export type Rating1To5 = 1 | 2 | 3 | 4 | 5;

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface RecurringSchedule {
  frequency: 'daily' | 'weekly' | 'monthly' | 'custom';
  interval: number;
  daysOfWeek?: number[];
}

export interface MissionRatings {
  difficulty: Rating1To5;
  time: Rating1To5;
  importance: Rating1To5;
  effort: Rating1To5;
}

export type MissionTaskType =
  | 'main_story'
  | 'extra_study'
  | 'side_quest'
  | 'daily_habit'
  | 'exercise'
  | 'creative'
  | 'deep_work'
  | 'errand';

export interface Mission {
  id: string;
  title: string;
  emoji?: string;
  taskType?: MissionTaskType;
  tags?: string[];
  description?: string;
  category: MissionCategory;
  ratings: MissionRatings;
  estimatedMinutes?: number;
  deadline?: string; // ISO date or datetime
  scheduledDate?: string; // YYYY-MM-DD
  scheduledTime?: string; // HH:mm 24h local time
  reminderEnabled?: boolean;
  reminderMinutesBefore?: number;
  reminderFiredAt?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: MissionStatus;
  notes?: string;
  subtasks: Subtask[];
  recurring?: RecurringSchedule;
  parentQuestId?: string;
  isRewardEligible: boolean;
  wasInConfirmedPlan: boolean;
  xpAwardedSnapshot?: number;
  rewardXpAwardedSnapshot?: number;
  completedAt?: string;
  createdAt: string;
}

export type PlayerTitle =
  | 'Awakening'
  | 'Initiate'
  | 'Apprentice'
  | 'Adept'
  | 'Elite'
  | 'Veteran'
  | 'Master'
  | 'Transcendent';

export interface PlayerAttributes {
  knowledge: number;
  discipline: number;
  execution: number;
  creativity: number;
  consistency: number;
}

export interface PlayerProfile {
  id: string;
  callsign: string;
  lifetimeXp: number;
  level: number;
  title: PlayerTitle;
  attributes: PlayerAttributes;
  spendableRewardXp: number;
  currentStreakDays: number;
}

export interface DailyPlanSnapshot {
  date: string; // YYYY-MM-DD
  isConfirmed: boolean;
  confirmedAt?: string;
  frozenPlannedXp: number;
  plannedMissionIds: string[];
  revisionCount: number;
  revisionNotes: string[];
}

export type SeasonRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export interface SeasonConfig {
  id: string;
  name: string;
  durationType: '7d' | '14d' | '30d' | 'custom';
  durationDays: number;
  startDate: string;
  endDate: string;
}

export interface SeasonSummary {
  seasonId: string;
  name: string;
  seasonalEfficiency: number;
  xpEarned: number;
  missionsCompleted: number;
  missionsPlanned: number;
  averageEfficiency: number;
  bestDay?: { date: string; efficiency: number };
  goalProgressPct: number;
  rank: SeasonRank;
}

export type QuestType = 'main' | 'side' | 'milestone' | 'boss';

export interface Quest {
  id: string;
  title: string;
  description: string;
  type: QuestType;
  progressPct: number;
  stages?: { id: string; title: string; completed: boolean }[];
  rewardPreview?: string;
  targetDate?: string;
}

export interface FocusSession {
  id: string;
  missionId?: string;
  mode: '25m' | '50m' | 'custom' | 'no-timer';
  plannedMinutes?: number;
  elapsedSeconds: number;
  status: 'running' | 'paused' | 'completed' | 'stopped_early';
  notes: string;
  ambience:
    | 'none'
    | 'rain'
    | 'fireplace'
    | 'forest'
    | 'deep_space'
    | 'lab_hum'
    | 'lofi_grid'
    | 'url_stream';
  streamTitle?: string;
  streamUrl?: string;
  startedAt: string;
  endedAt?: string;
}

export interface SavedAudioStation {
  id: string;
  title: string;
  url: string;
  kind: 'stream' | 'podcast' | 'embed';
}

export interface DailyQuoteState {
  date: string;
  text: string;
  providerLabel: string;
  generatedAt: string;
}

export interface Achievement {
  id: string;
  code: string;
  name: string;
  description: string;
  unlockedAt?: string;
  progressCurrent: number;
  progressTarget: number;
}

export type PaymentMethod = 'cash' | 'online' | 'split';

export interface WalletBalances {
  cashPaise: number;
  onlinePaise: number;
  savingsLockerPaise: number;
}

export interface SplitPaymentContribution {
  cashPaise: number;
  onlinePaise: number;
}

export interface Contact {
  id: string;
  name: string;
  isDefault?: boolean;
  note?: string;
}

export interface FinancialTransaction {
  id: string;
  kind: 'expense' | 'unavoidable_expense' | 'income' | 'savings_transfer';
  totalAmountPaise: number;
  paymentMethod: PaymentMethod | 'savings_locker';
  cashDeltaPaise: number;
  onlineDeltaPaise: number;
  savingsDeltaPaise: number;
  categoryOrReason: string;
  contactId?: string;
  notes?: string;
  rewardXpDelta: number;
  occurredAt: string;
}

export interface ExpectedIncome {
  id: string;
  expectedDate: string;
  expectedAmountPaise: number;
  contactId: string;
  expectedPaymentMethod: 'cash' | 'online';
  status: 'pending' | 'reconciled' | 'missed';
  actualTransactionId?: string;
}

export type PoolPeriod = 'daily' | 'weekly' | 'monthly';

export interface BudgetPool {
  period: PoolPeriod;
  capPaise: number;
  remainingPaise: number;
  rolloverPaise: number;
  lastResetKey: string; // e.g. '2026-12-07', '2026-W49', '2026-12'
}

export interface CapAdjustmentRecord {
  id: string;
  period: PoolPeriod;
  previousCapPaise: number;
  newCapPaise: number;
  preservedBalancePaise: number;
  reason: string;
  adjustedAt: string;
}

export interface RewardEconomyConfig {
  xpPerRupee: number; // e.g., 10 XP = ₹1
  dailyRewardCapPaise: number;
  dailyRewardEarnedPaise: number;
}

export interface RewardXpEntry {
  id: string;
  deltaXp: number;
  reason: string;
  sourceType: 'mission_earn' | 'mission_undo' | 'discretionary_spend' | 'theme_unlock';
  referenceId?: string;
  createdAt: string;
}

export interface QuietHoursConfig {
  enabled: boolean;
  startTime: string; // 'HH:MM' 24h
  endTime: string; // 'HH:MM' 24h
  allowUrgentOverride: boolean;
}

export interface SystemNotification {
  id: string;
  title: string;
  body: string;
  priority: 'silent' | 'standard' | 'alarm';
  category: 'mission' | 'budget' | 'focus' | 'season' | 'system';
  createdAt: string;
  read: boolean;
  audioSuppressedByQuietHours?: boolean;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'max';
  text: string;
  providerLabel?: string;
  createdAt: string;
}

export interface AiMemoryNote {
  id: string;
  content: string;
  source: 'user' | 'max_observed';
  createdAt: string;
}

export interface UserConnection {
  id: string;
  name: string;
  relation: string;
  note?: string;
}

export interface UserIdentityDossier {
  fullName: string;
  age: string;
  height: string;
  weight: string;
  occupation: string;
  characterTraits: string[];
  appearanceNotes: string;
  closeConnections: UserConnection[];
  interestsAndGoals: string[];
  extraFacts: string[];
  lastUpdatedAt?: string;
}

export interface AiSuggestion {
  id: string;
  kind:
    | 'classification'
    | 'ratings'
    | 'subtasks'
    | 'daily_plan'
    | 'budget_reconsider'
    | 'review'
    | 'memory_note'
    | 'organize_workspace';
  title: string;
  summary: string;
  rationale: string;
  requiresUserApproval: true;
  status: 'pending' | 'accepted' | 'dismissed';
  payload?: unknown;
}
