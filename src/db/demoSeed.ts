import {
  calculateMissionXp,
  getLocalTodayYmd,
  rupeesToPaise,
  type Achievement,
  type AiChatMessage,
  type AiMemoryNote,
  type BudgetPool,
  type CapAdjustmentRecord,
  type Contact,
  type DailyPlanSnapshot,
  type DailyQuoteState,
  type ExpectedIncome,
  type FinancialTransaction,
  type FocusSession,
  type Mission,
  type PlayerProfile,
  type PoolPeriod,
  type Quest,
  type QuietHoursConfig,
  type RewardEconomyConfig,
  type RewardXpEntry,
  type SavedAudioStation,
  type SeasonConfig,
  type SeasonSummary,
  type SystemNotification,
  type UserIdentityDossier,
  type VisualDirectionId,
  type WalletBalances,
} from '../domain';

export interface SystemDemoState {
  isDemoData: boolean;
  player: PlayerProfile;
  userIdentity: UserIdentityDossier;
  unlockedThemes: VisualDirectionId[];
  missions: Mission[];
  dailyPlan: DailyPlanSnapshot;
  season: SeasonConfig;
  seasonArchives: SeasonSummary[];
  quests: Quest[];
  dailyQuests: { id: string; title: string; xpReward: number; completed: boolean }[];
  achievements: Achievement[];
  wallet: WalletBalances;
  savingsGoalPaise: number;
  contacts: Contact[];
  transactions: FinancialTransaction[];
  expectedIncomes: ExpectedIncome[];
  pools: Record<PoolPeriod, BudgetPool>;
  budgetSchedule: { weeklyStartDay: number; monthlyResetDay: number };
  capHistory: CapAdjustmentRecord[];
  rewardXpLedger: RewardXpEntry[];
  focusMinutesTotal: number;
  focusHistory: FocusSession[];
  savedAudioStations: SavedAudioStation[];
  dailyQuote?: DailyQuoteState;
  rewardConfig: RewardEconomyConfig;
  quietHours: QuietHoursConfig;
  notifications: SystemNotification[];
  aiConversation: AiChatMessage[];
  aiMemoryNotes: AiMemoryNote[];
}

export function createInitialDemoState(): SystemDemoState {
  const m1: Mission = {
    id: 'm-1',
    title: 'Study React state & database indexing chapter',
    description: 'Deep reading + hand-drawn architecture notes in personal notebook.',
    category: 'Knowledge',
    ratings: { difficulty: 4, time: 3, importance: 4, effort: 4 }, // 65 XP
    estimatedMinutes: 50,
    scheduledDate: '2026-12-07',
    priority: 'high',
    status: 'Planned',
    subtasks: [
      { id: 'st-1', title: 'Read B-tree vs partial index section', completed: true },
      { id: 'st-2', title: 'Sketch RLS ownership flow', completed: false },
    ],
    parentQuestId: 'q-web',
    isRewardEligible: true,
    wasInConfirmedPlan: true,
    createdAt: '2026-12-07T07:30:00Z',
  };

  const m2: Mission = {
    id: 'm-2',
    title: 'Reply to internship mentor email with prototype link',
    category: 'Responsibility',
    ratings: { difficulty: 2, time: 1, importance: 3, effort: 2 }, // 39 XP
    estimatedMinutes: 15,
    scheduledDate: '2026-12-07',
    priority: 'high',
    status: 'Completed',
    subtasks: [],
    isRewardEligible: false,
    wasInConfirmedPlan: true,
    xpAwardedSnapshot: 39,
    rewardXpAwardedSnapshot: 0,
    completedAt: '2026-12-07T09:15:00Z',
    createdAt: '2026-12-07T07:35:00Z',
  };

  const m3: Mission = {
    id: 'm-3',
    title: 'Build responsive Mission Card prototype & SVG grid marks',
    category: 'Creation',
    ratings: { difficulty: 5, time: 5, importance: 5, effort: 5 }, // 80 XP
    estimatedMinutes: 90,
    scheduledDate: '2026-12-07',
    priority: 'critical',
    status: 'In Progress',
    subtasks: [
      { id: 'st-3', title: 'Draft 3 visual theme tokens', completed: true },
      { id: 'st-4', title: 'Wire live direction switcher', completed: false },
    ],
    parentQuestId: 'q-web',
    isRewardEligible: true,
    wasInConfirmedPlan: true,
    createdAt: '2026-12-07T08:00:00Z',
  };

  const m4: Mission = {
    id: 'm-4',
    title: 'Make bed & reset desk workspace',
    category: 'Personal',
    ratings: { difficulty: 1, time: 1, importance: 1, effort: 2 }, // 27 XP
    estimatedMinutes: 10,
    scheduledDate: '2026-12-07',
    priority: 'low',
    status: 'Completed',
    subtasks: [],
    isRewardEligible: false,
    wasInConfirmedPlan: true,
    xpAwardedSnapshot: 27,
    rewardXpAwardedSnapshot: 0,
    completedAt: '2026-12-07T07:50:00Z',
    createdAt: '2026-12-07T07:20:00Z',
  };

  const m5: Mission = {
    id: 'm-5',
    title: 'Buy graph notebook & fine-liner pens',
    category: 'Financial',
    ratings: { difficulty: 1, time: 2, importance: 2, effort: 1 }, // 28 XP
    scheduledDate: '2026-12-07',
    priority: 'medium',
    status: 'Inbox',
    subtasks: [],
    isRewardEligible: false,
    wasInConfirmedPlan: false,
    createdAt: '2026-12-07T11:10:00Z',
  };

  const m6: Mission = {
    id: 'm-6',
    title: '30m mobility & posture reset walk',
    category: 'Health',
    ratings: { difficulty: 2, time: 2, importance: 3, effort: 2 }, // 42 XP
    scheduledDate: '2026-12-07',
    priority: 'medium',
    status: 'Inbox',
    subtasks: [],
    isRewardEligible: false,
    wasInConfirmedPlan: false,
    createdAt: '2026-12-07T12:00:00Z',
  };

  const m7: Mission = {
    id: 'm-7',
    title: 'Check in with project teammate on API contract',
    category: 'Social',
    ratings: { difficulty: 2, time: 1, importance: 3, effort: 2 }, // 39 XP
    scheduledDate: '2026-12-07',
    priority: 'medium',
    status: 'Inbox',
    subtasks: [],
    isRewardEligible: false,
    wasInConfirmedPlan: false,
    createdAt: '2026-12-07T12:45:00Z',
  };

  const m8: Mission = {
    id: 'm-8',
    title: 'Morning hydration + 15m mobility warm-up',
    category: 'Health',
    ratings: { difficulty: 1, time: 1, importance: 3, effort: 2 }, // 31 XP
    scheduledDate: '2026-12-07',
    priority: 'medium',
    status: 'Completed',
    subtasks: [],
    isRewardEligible: false,
    wasInConfirmedPlan: true,
    xpAwardedSnapshot: 31,
    rewardXpAwardedSnapshot: 0,
    completedAt: '2026-12-07T07:40:00Z',
    createdAt: '2026-12-07T07:10:00Z',
  };

  const plannedForToday = [m1, m2, m3, m4, m8];
  const frozenPlannedXp = plannedForToday.reduce(
    (sum, m) => sum + calculateMissionXp(m.ratings),
    0,
  );

  return {
    isDemoData: true,
    player: {
      id: 'demo-player',
      callsign: 'DEMO.01',
      lifetimeXp: 1840,
      level: 12,
      title: 'Apprentice',
      attributes: {
        knowledge: 38,
        discipline: 31,
        execution: 44,
        creativity: 47,
        consistency: 35,
      },
      spendableRewardXp: 240,
      currentStreakDays: 6,
    },
    userIdentity: {
      fullName: 'Demo Explorer',
      age: '21',
      height: "5'9\"",
      weight: '68 kg',
      occupation: 'Engineering Student & Indie Builder',
      characterTraits: ['Curious', 'Night owl', 'Detail-oriented'],
      appearanceNotes: 'Wears round glasses, casual dark hoodie',
      closeConnections: [
        { id: 'uc-1', name: 'Dad', relation: 'Father', note: 'Monthly pocket allowance & advice' },
        { id: 'uc-2', name: 'Rohan', relation: 'Best Friend', note: 'Gym & study partner' },
        { id: 'uc-3', name: 'Dr. Mehta', relation: 'Mentor', note: 'Project advisor' },
      ],
      interestsAndGoals: ['Full-stack architecture', 'Sketching UI concepts', 'Consistent sleep'],
      extraFacts: ['Does best deep work in 50-minute blocks'],
      lastUpdatedAt: '2026-12-07T08:00:00Z',
    },
    unlockedThemes: ['zine_collage_tech'],
    seasonArchives: [],
    budgetSchedule: { weeklyStartDay: 1, monthlyResetDay: 1 },
    capHistory: [],
    rewardXpLedger: [
      {
        id: 'rxp-1',
        deltaXp: 440,
        reason: 'Completed work missions (Design & Study)',
        sourceType: 'mission_earn',
        createdAt: '2026-12-06T18:00:00Z',
      },
      {
        id: 'rxp-2',
        deltaXp: -200,
        reason: 'Iced filter coffee',
        sourceType: 'discretionary_spend',
        createdAt: '2026-12-07T10:40:00Z',
      },
    ],
    dailyQuests: [
      { id: 'dq-1', title: 'Clear 1 Inbox mission before evening', xpReward: 10, completed: false },
      { id: 'dq-2', title: 'Log all spending accurately today', xpReward: 10, completed: true },
    ],
    focusMinutesTotal: 150,
    focusHistory: [],
    savedAudioStations: [],
    missions: [m1, m2, m3, m4, m5, m6, m7, m8],
    dailyPlan: {
      date: '2026-12-07',
      isConfirmed: true,
      confirmedAt: '2026-12-07T08:05:00Z',
      frozenPlannedXp,
      plannedMissionIds: plannedForToday.map((m) => m.id),
      revisionCount: 0,
      revisionNotes: [],
    },
    season: {
      id: 'season-01',
      name: 'S01 // WINTER BUILD',
      durationType: '14d',
      durationDays: 14,
      startDate: '2026-12-01',
      endDate: '2026-12-14',
    },
    quests: [
      {
        id: 'q-web',
        title: 'Learn Web Development & Ship Portfolio',
        description: 'Structured build path from core web primitives to deployed portfolio.',
        type: 'main',
        progressPct: 62,
        stages: [
          { id: 's1', title: 'HTML & Semantic Structure', completed: true },
          { id: 's2', title: 'CSS Layout & Blueprint Grids', completed: true },
          { id: 's3', title: 'TypeScript & Interactive State', completed: true },
          { id: 's4', title: 'Practical Full-Stack Projects', completed: false },
          { id: 's5', title: 'Public Portfolio Launch', completed: false },
        ],
        rewardPreview: '+250 Bonus XP · Creator Badge',
        targetDate: '2026-12-28',
      },
      {
        id: 'q-boss',
        title: 'Boss: Zero-Drift Financial Ledger',
        description: 'Run 7 consecutive days tracking split payments and rollover caps.',
        type: 'boss',
        progressPct: 71,
        stages: [
          { id: 'b1', title: 'Separate Savings Locker from Wallet', completed: true },
          { id: 'b2', title: 'Verify 100% Split Payment Integrity', completed: true },
          { id: 'b3', title: 'Complete Weekly Budget Review', completed: false },
        ],
        rewardPreview: 'Master Planner Progress',
      },
      {
        id: 'q-side',
        title: 'Side: 14-Day Mobility & Posture Streak',
        description: 'Keep daily movement light, consistent, and guilt-free.',
        type: 'side',
        progressPct: 45,
        stages: [
          { id: 'ss1', title: '5 morning warm-ups logged', completed: true },
          { id: 'ss2', title: '10 outdoor walks completed', completed: false },
        ],
        rewardPreview: '+80 Bonus XP · Consistency Boost',
      },
    ],
    achievements: [
      {
        id: 'a-1',
        code: 'FIRST_AWAKENING',
        name: 'First Awakening',
        description: 'Complete your first mission and initialize SYSTEM.',
        unlockedAt: '2026-12-01T09:00:00Z',
        progressCurrent: 1,
        progressTarget: 1,
      },
      {
        id: 'a-2',
        code: 'DEEP_FOCUS',
        name: 'Deep Focus',
        description: 'Complete 5 uninterrupted focus sessions.',
        unlockedAt: '2026-12-05T18:20:00Z',
        progressCurrent: 5,
        progressTarget: 5,
      },
      {
        id: 'a-3',
        code: 'CREATOR',
        name: 'Creator',
        description: 'Complete 15 Creation missions.',
        progressCurrent: 11,
        progressTarget: 15,
      },
      {
        id: 'a-4',
        code: 'MASTER_PLANNER',
        name: 'Master Planner',
        description: 'Hit 85%+ Daily Efficiency across 7 confirmed days.',
        progressCurrent: 5,
        progressTarget: 7,
      },
      {
        id: 'a-5',
        code: 'KNOWLEDGE_SEEKER',
        name: 'Knowledge Seeker',
        description: 'Complete 10 Knowledge missions.',
        progressCurrent: 6,
        progressTarget: 10,
      },
    ],
    wallet: {
      cashPaise: rupeesToPaise(420),
      onlinePaise: rupeesToPaise(880),
      savingsLockerPaise: rupeesToPaise(2450),
    },
    savingsGoalPaise: rupeesToPaise(5000),
    contacts: [
      { id: 'c-dad', name: 'Dad', isDefault: true, note: 'Monthly pocket allowance' },
      { id: 'c-freelance', name: 'Design Client', note: 'UI micro-gigs' },
    ],
    transactions: [
      {
        id: 'tx-1',
        kind: 'expense',
        totalAmountPaise: rupeesToPaise(20),
        paymentMethod: 'online',
        cashDeltaPaise: 0,
        onlineDeltaPaise: -rupeesToPaise(20),
        savingsDeltaPaise: 0,
        categoryOrReason: 'Iced filter coffee',
        notes: 'Afternoon study fuel',
        rewardXpDelta: -200,
        occurredAt: '2026-12-07T10:40:00Z',
      },
      {
        id: 'tx-2',
        kind: 'unavoidable_expense',
        totalAmountPaise: rupeesToPaise(60),
        paymentMethod: 'cash',
        cashDeltaPaise: -rupeesToPaise(60),
        onlineDeltaPaise: 0,
        savingsDeltaPaise: 0,
        categoryOrReason: 'Metro travel',
        notes: 'Campus commute (no Reward XP deducted)',
        rewardXpDelta: 0,
        occurredAt: '2026-12-07T08:30:00Z',
      },
      {
        id: 'tx-3',
        kind: 'unavoidable_expense',
        totalAmountPaise: rupeesToPaise(150),
        paymentMethod: 'split',
        cashDeltaPaise: -rupeesToPaise(50),
        onlineDeltaPaise: -rupeesToPaise(100),
        savingsDeltaPaise: 0,
        categoryOrReason: 'Lab printout & graph sheets',
        notes: 'Split ₹50 cash + ₹100 online (required coursework)',
        rewardXpDelta: 0,
        occurredAt: '2026-12-06T16:15:00Z',
      },
      {
        id: 'tx-4',
        kind: 'income',
        totalAmountPaise: rupeesToPaise(500),
        paymentMethod: 'online',
        cashDeltaPaise: 0,
        onlineDeltaPaise: rupeesToPaise(500),
        savingsDeltaPaise: 0,
        categoryOrReason: 'UI feedback micro-gig',
        contactId: 'c-freelance',
        rewardXpDelta: 0,
        occurredAt: '2026-12-05T19:00:00Z',
      },
    ],
    expectedIncomes: [
      {
        id: 'inc-exp-1',
        expectedDate: '2026-12-10',
        expectedAmountPaise: rupeesToPaise(1000),
        contactId: 'c-dad',
        expectedPaymentMethod: 'online',
        status: 'pending',
      },
    ],
    pools: {
      daily: {
        period: 'daily',
        capPaise: rupeesToPaise(40),
        remainingPaise: rupeesToPaise(65), // Rolled over ₹45 + ₹40 - ₹20 coffee = ₹65 illustrative
        rolloverPaise: rupeesToPaise(45),
        lastResetKey: '2026-12-07',
      },
      weekly: {
        period: 'weekly',
        capPaise: rupeesToPaise(250),
        remainingPaise: rupeesToPaise(190),
        rolloverPaise: rupeesToPaise(20),
        lastResetKey: '2026-W49',
      },
      monthly: {
        period: 'monthly',
        capPaise: rupeesToPaise(1000),
        remainingPaise: rupeesToPaise(740),
        rolloverPaise: rupeesToPaise(0),
        lastResetKey: '2026-12',
      },
    },
    rewardConfig: {
      xpPerRupee: 10,
      dailyRewardCapPaise: rupeesToPaise(40),
      dailyRewardEarnedPaise: rupeesToPaise(15),
    },
    quietHours: {
      enabled: true,
      startTime: '22:30',
      endTime: '07:00',
      allowUrgentOverride: false,
    },
    notifications: [
      {
        id: 'n-1',
        title: 'Daily Plan Locked · 211 XP Target',
        body: '4 core missions confirmed. Complete at your pace — bonus tasks add XP without inflating target.',
        priority: 'standard',
        category: 'mission',
        createdAt: '2026-12-07T08:05:00Z',
        read: false,
      },
      {
        id: 'n-2',
        title: 'Focus Block Reminder · Boss Mission',
        body: '50-minute deep build window scheduled for Mission Card prototype.',
        priority: 'alarm',
        category: 'focus',
        createdAt: '2026-12-07T14:00:00Z',
        read: false,
      },
      {
        id: 'n-3',
        title: 'Expected Income Pending Reconciliation',
        body: 'Dad · ₹1,000 expected on Dec 10 (not counted in spendable balance yet).',
        priority: 'silent',
        category: 'budget',
        createdAt: '2026-12-07T09:00:00Z',
        read: true,
      },
    ],
    aiConversation: [
      {
        id: 'msg-init',
        role: 'max',
        text: "Hey. I'm Max. Someone has to keep an eye on the chaos around here, so let's make sure today's plan actually makes sense before you add five more things to it.",
        providerLabel: 'Max',
        createdAt: '2026-12-07T08:00:00Z',
      },
    ],
    aiMemoryNotes: [
      {
        id: 'mem-1',
        content: 'Prefers calm, uncluttered daily plans (3–4 high-value missions max).',
        source: 'user',
        createdAt: '2026-12-07T08:00:00Z',
      },
      {
        id: 'mem-2',
        content: 'Monthly pocket allowance usually arrives from Dad around the 10th.',
        source: 'max_observed',
        createdAt: '2026-12-07T08:05:00Z',
      },
    ],
  };
}

/**
 * Clean, empty personal workspace for real user data (clearly distinct from DEMO_DATA).
 */
export function createFreshLiveWorkspace(callsign = 'Explorer'): SystemDemoState {
  const today = getLocalTodayYmd();
  const monthKey = today.slice(0, 7);

  return {
    isDemoData: false,
    player: {
      id: 'live-player',
      callsign,
      lifetimeXp: 0,
      level: 1,
      title: 'Awakening',
      attributes: {
        knowledge: 10,
        discipline: 10,
        execution: 10,
        creativity: 10,
        consistency: 10,
      },
      spendableRewardXp: 0,
      currentStreakDays: 0,
    },
    userIdentity: {
      fullName: callsign === 'Explorer' || callsign === 'OPERATOR' ? '' : callsign,
      age: '',
      height: '',
      weight: '',
      occupation: '',
      characterTraits: [],
      appearanceNotes: '',
      closeConnections: [{ id: 'uc-dad', name: 'Dad', relation: 'Father' }],
      interestsAndGoals: [],
      extraFacts: [],
    },
    unlockedThemes: ['zine_collage_tech'],
    missions: [],
    dailyPlan: {
      date: today,
      isConfirmed: false,
      frozenPlannedXp: 0,
      plannedMissionIds: [],
      revisionCount: 0,
      revisionNotes: [],
    },
    season: {
      id: 'season-live-1',
      name: 'S01 // FRESH START',
      durationType: '14d',
      durationDays: 14,
      startDate: today,
      endDate: today,
    },
    seasonArchives: [],
    quests: [],
    dailyQuests: [
      { id: 'dq-live-1', title: 'Capture & triage 1 task today', xpReward: 10, completed: false },
      { id: 'dq-live-2', title: 'Complete a 25m focus session', xpReward: 10, completed: false },
    ],
    achievements: [
      {
        id: 'a-1',
        code: 'FIRST_AWAKENING',
        name: 'First Awakening',
        description: 'Complete your first mission and initialize SYSTEM.',
        progressCurrent: 0,
        progressTarget: 1,
      },
      {
        id: 'a-2',
        code: 'DEEP_FOCUS',
        name: 'Deep Focus',
        description: 'Complete 5 uninterrupted focus sessions.',
        progressCurrent: 0,
        progressTarget: 5,
      },
    ],
    wallet: {
      cashPaise: 0,
      onlinePaise: 0,
      savingsLockerPaise: 0,
    },
    savingsGoalPaise: rupeesToPaise(2000),
    contacts: [{ id: 'c-dad', name: 'Dad', isDefault: true, note: 'Default contact' }],
    transactions: [],
    expectedIncomes: [],
    pools: {
      daily: {
        period: 'daily',
        capPaise: rupeesToPaise(40),
        remainingPaise: rupeesToPaise(40),
        rolloverPaise: 0,
        lastResetKey: today,
      },
      weekly: {
        period: 'weekly',
        capPaise: rupeesToPaise(250),
        remainingPaise: rupeesToPaise(250),
        rolloverPaise: 0,
        lastResetKey: `${today.slice(0, 4)}-W01`,
      },
      monthly: {
        period: 'monthly',
        capPaise: rupeesToPaise(1000),
        remainingPaise: rupeesToPaise(1000),
        rolloverPaise: 0,
        lastResetKey: monthKey,
      },
    },
    budgetSchedule: { weeklyStartDay: 1, monthlyResetDay: 1 },
    capHistory: [],
    rewardXpLedger: [],
    focusMinutesTotal: 0,
    focusHistory: [],
    savedAudioStations: [],
    rewardConfig: {
      xpPerRupee: 10,
      dailyRewardCapPaise: rupeesToPaise(40),
      dailyRewardEarnedPaise: 0,
    },
    quietHours: {
      enabled: true,
      startTime: '22:30',
      endTime: '07:00',
      allowUrgentOverride: false,
    },
    notifications: [],
    aiConversation: [
      {
        id: 'msg-live-init',
        role: 'max',
        text: "Fresh slate. No clutter, no fake numbers—just tell me what you're aiming for today and we'll build it cleanly.",
        providerLabel: 'Max',
        createdAt: new Date().toISOString(),
      },
    ],
    aiMemoryNotes: [],
  };
}
