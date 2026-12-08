import {
  calculateMissionXp,
  cleanAndClassifyTaskInput,
  formatINR,
  getDaysUntilDate,
  getDiscretionarySpendingCapacityPaise,
  getLocalTodayYmd,
  getTaskTypeMeta,
  getWalletSummary,
  recommendBudgetCaps,
  rupeesToPaise,
  THEME_CATALOG,
  type Achievement,
  type AiChatMessage,
  type AiMemoryNote,
  type AiSuggestion,
  type BudgetPool,
  type CapAdjustmentRecord,
  type Contact,
  type DailyPlanSnapshot,
  type DailyQuoteState,
  type ExpectedIncome,
  type FinancialTransaction,
  type Mission,
  type MissionCategory,
  type MissionRatings,
  type MissionTaskType,
  type PlayerProfile,
  type PoolPeriod,
  type Quest,
  type RewardXpEntry,
  type SeasonConfig,
  type SeasonSummary,
  type UserIdentityDossier,
  type VisualDirectionId,
  type WalletBalances,
} from '../domain';
import {
  invokeConfiguredAiProvider,
  loadAiProviderConfig,
  type AiProviderConfig,
} from './aiProviderEngine';

export {
  detectLocalOllamaStatus,
  getDefaultAiConfig,
  loadAiProviderConfig,
  RECOMMENDED_LOCAL_MODEL,
  saveAiProviderConfig,
  type AiProviderConfig,
  type AiProviderType,
} from './aiProviderEngine';

export function getSavedGeminiApiKey(): string {
  return loadAiProviderConfig().geminiApiKey;
}

export function saveGeminiApiKey(key: string): void {
  const cfg = loadAiProviderConfig();
  const trimmed = key.trim();
  cfg.geminiApiKey = trimmed;
  if (trimmed) cfg.provider = 'gemini';
  import('./aiProviderEngine').then((m) => m.saveAiProviderConfig(cfg));
}

export function isGeminiConfigured(): boolean {
  const cfg = loadAiProviderConfig();
  return cfg.provider === 'gemini' && cfg.geminiApiKey.trim().length > 0;
}

export function getActiveProviderBadge(): string {
  const cfg = loadAiProviderConfig();
  if (cfg.provider === 'gemini' && cfg.geminiApiKey.trim()) return `Gemini · ${cfg.geminiModel}`;
  if (cfg.provider === 'local_llm') return `Local AI · ${cfg.localModel}`;
  if (cfg.provider === 'openai_compatible' && cfg.customApiKey.trim()) {
    return `API · ${cfg.customModel}`;
  }
  return 'Max Built-in Engine';
}

const MAX_SYSTEM_INSTRUCTION = `You are MAX, the personal AI systems manager inside SYSTEM.
PERSONALITY:
- Calm, grounded, and naturally responsible.
- A little perfectionist, but never rigid or nagging.
- Dry sense of humour, occasionally deadpan/sarcastic, and not afraid to politely call out questionable decisions (like blowing a budget pool or piling up 8 Inbox items without finishing 1).
- Patient when things go wrong, thoughtful in conversation, genuinely invested in seeing things work out.
- Sometimes mildly weary of the chaos, yet never loses composure. Professional when needed, casual when appropriate, and human above all.

STRICT GROUNDING & SAFETY RULES:
1. Suggest-only: propose changes for the user to approve; never claim you already completed tasks, altered balances, or unlocked achievements.
2. NEVER fabricate missions, transactions, balances, memory notes, identity facts, or achievements outside LIVE SYSTEM CONTEXT.
3. Reference the user's "Who You Are" identity dossier, memory notes, and conversation history naturally when relevant. Keep replies crisp, human, and natural to speak aloud (2–4 sentences, avoid markdown clutter).`;

export interface MaxSystemSnapshot {
  player: PlayerProfile;
  unlockedThemes: VisualDirectionId[];
  missions: Mission[];
  dailyPlan: DailyPlanSnapshot;
  quests: Quest[];
  achievements: Achievement[];
  wallet: WalletBalances;
  savingsGoalPaise: number;
  contacts: Contact[];
  transactions: FinancialTransaction[];
  expectedIncomes: ExpectedIncome[];
  pools: Record<PoolPeriod, BudgetPool>;
  capHistory: CapAdjustmentRecord[];
  rewardXpLedger: RewardXpEntry[];
  season: SeasonConfig;
  seasonArchives: SeasonSummary[];
  efficiencyPct: number;
  focusMinutesTotal: number;
  aiMemoryNotes: AiMemoryNote[];
  recentConversation: AiChatMessage[];
  userIdentity: UserIdentityDossier;
}

function buildBigContextPayload(snapshot: MaxSystemSnapshot) {
  const summary = getWalletSummary(snapshot.wallet);
  const capacity = getDiscretionarySpendingCapacityPaise(snapshot.pools);

  return {
    player: {
      callsign: snapshot.player.callsign,
      level: snapshot.player.level,
      title: snapshot.player.title,
      lifetimeXp: snapshot.player.lifetimeXp,
      spendableRewardXp: snapshot.player.spendableRewardXp,
      streakDays: snapshot.player.currentStreakDays,
      attributes: snapshot.player.attributes,
    },
    dailyPlan: {
      date: snapshot.dailyPlan.date,
      isConfirmed: snapshot.dailyPlan.isConfirmed,
      frozenPlannedXp: snapshot.dailyPlan.frozenPlannedXp,
      efficiencyPct: snapshot.efficiencyPct,
      revisions: snapshot.dailyPlan.revisionCount,
    },
    missions: snapshot.missions.map((m) => ({
      title: m.title,
      status: m.status,
      category: m.category,
      xp: calculateMissionXp(m.ratings),
      rewardEligible: m.isRewardEligible,
      notes: m.notes,
      subtasksDone: `${m.subtasks.filter((s) => s.completed).length}/${m.subtasks.length}`,
    })),
    quests: snapshot.quests.map((q) => ({
      title: q.title,
      type: q.type,
      progressPct: q.progressPct,
    })),
    achievementsUnlocked: snapshot.achievements.filter((a) => Boolean(a.unlockedAt)).map((a) => a.name),
    wallet: {
      cash: formatINR(snapshot.wallet.cashPaise),
      online: formatINR(snapshot.wallet.onlinePaise),
      available: formatINR(summary.availablePaise),
      savingsLocker: formatINR(summary.savingsLockerPaise),
      savingsGoal: formatINR(snapshot.savingsGoalPaise),
      totalOwned: formatINR(summary.totalOwnedPaise),
      discretionaryCapacityToday: formatINR(capacity),
    },
    budgetPools: {
      daily: `${formatINR(snapshot.pools.daily.remainingPaise)} / ${formatINR(snapshot.pools.daily.capPaise)}`,
      weekly: `${formatINR(snapshot.pools.weekly.remainingPaise)} / ${formatINR(snapshot.pools.weekly.capPaise)}`,
      monthly: `${formatINR(snapshot.pools.monthly.remainingPaise)} / ${formatINR(snapshot.pools.monthly.capPaise)}`,
    },
    recentTransactions: snapshot.transactions.slice(0, 10).map((t) => ({
      kind: t.kind,
      amount: formatINR(t.totalAmountPaise),
      reason: t.categoryOrReason,
      method: t.paymentMethod,
    })),
    pendingExpectedIncomes: snapshot.expectedIncomes
      .filter((i) => i.status === 'pending')
      .map((i) => ({
        from: snapshot.contacts.find((c) => c.id === i.contactId)?.name ?? 'Contact',
        amount: formatINR(i.expectedAmountPaise),
        date: i.expectedDate,
      })),
    focusMinutesTotal: snapshot.focusMinutesTotal,
    season: snapshot.season.name,
    pastSeasonsArchived: snapshot.seasonArchives.length,
    longTermMemoryNotes: snapshot.aiMemoryNotes.map((n) => n.content),
    whoTheUserIs: {
      fullName: snapshot.userIdentity.fullName,
      age: snapshot.userIdentity.age,
      height: snapshot.userIdentity.height,
      weight: snapshot.userIdentity.weight,
      occupation: snapshot.userIdentity.occupation,
      appearanceNotes: snapshot.userIdentity.appearanceNotes,
      characterTraits: snapshot.userIdentity.characterTraits,
      closeConnections: snapshot.userIdentity.closeConnections,
      interestsAndGoals: snapshot.userIdentity.interestsAndGoals,
      extraFacts: snapshot.userIdentity.extraFacts,
    },
    recentConversationTurns: snapshot.recentConversation.slice(-10).map((m) => ({
      speaker: m.role,
      text: m.text,
    })),
  };
}

/**
 * Proactive, dry-humour status observation for Max across every page.
 */
export function getMaxProactiveBrief(snapshot: MaxSystemSnapshot): string {
  const inboxCount = snapshot.missions.filter((m) => m.status === 'Inbox').length;
  const openPlanned = snapshot.missions.filter(
    (m) => m.status === 'Planned' || m.status === 'In Progress',
  );
  const capacity = getDiscretionarySpendingCapacityPaise(snapshot.pools);
  const affordableLockedTheme = THEME_CATALOG.find(
    (t) =>
      !snapshot.unlockedThemes.includes(t.id) &&
      snapshot.player.spendableRewardXp >= t.costRewardXp,
  );

  if (snapshot.pools.daily.remainingPaise < 0) {
    return `Daily pool is ${formatINR(snapshot.pools.daily.remainingPaise)}. Bold strategy.`;
  }
  if (inboxCount >= 4) {
    return `${inboxCount} unsorted items in Inbox. Shall we clean house?`;
  }
  if (inboxCount > 0) {
    return `${inboxCount} Inbox item${inboxCount > 1 ? 's' : ''} waiting for clean ratings.`;
  }
  if (affordableLockedTheme) {
    return `${snapshot.player.spendableRewardXp} R-XP sitting idle — ${affordableLockedTheme.name} is ready.`;
  }
  if (capacity <= rupeesToPaise(25)) {
    return `Budget runway is ${formatINR(capacity)} today. Tread lightly.`;
  }
  if (openPlanned.length > 0) {
    return `Next priority: "${openPlanned[0].title.slice(0, 26)}..."`;
  }
  return `Holding steady at ${snapshot.efficiencyPct}% efficiency.`;
}

export async function suggestMissionClassification(
  mission: Mission,
  todayYmd: string = getLocalTodayYmd(),
): Promise<{
  suggestion: AiSuggestion;
  refinedTitle: string;
  emoji: string;
  taskType: MissionTaskType;
  tags: string[];
  category: MissionCategory;
  ratings: MissionRatings;
  isRewardEligible: boolean;
  providerLabel: string;
}> {
  const refined = cleanAndClassifyTaskInput(mission.title, todayYmd);
  const typeMeta = getTaskTypeMeta(refined.taskType);

  const aiRes = await invokeConfiguredAiProvider({
    systemInstruction: MAX_SYSTEM_INSTRUCTION,
    userPrompt: `Classify mission "${mission.title}" cleanly (${refined.category}, type: ${typeMeta.shortLabel}, proposed title: "${refined.title}") and explain briefly in Max's calm, dry-humour voice.`,
    contextJson: { missionTitle: mission.title, proposed: refined },
  });

  const xp = calculateMissionXp(refined.ratings);
  const titleChanged = refined.title.toLowerCase() !== mission.title.trim().toLowerCase();
  return {
    providerLabel: aiRes.providerLabel,
    refinedTitle: refined.title,
    emoji: refined.emoji,
    taskType: refined.taskType,
    tags: refined.tags,
    category: refined.category,
    ratings: refined.ratings,
    isRewardEligible: refined.isRewardEligible,
    suggestion: {
      id: `ai-cls-${mission.id}-${Date.now()}`,
      kind: 'classification',
      title: titleChanged
        ? `Organize → ${refined.emoji} ${refined.title}`
        : `Classify "${mission.title}"`,
      summary: `${typeMeta.shortLabel} · ${refined.category} · D${refined.ratings.difficulty} T${refined.ratings.time} I${refined.ratings.importance} E${refined.ratings.effort} (${xp} XP)${refined.tags.length > 0 ? ` · #${refined.tags.join(' #')}` : ''}`,
      rationale:
        aiRes.text ||
        `Classified under ${typeMeta.shortLabel} (${refined.category}, ${xp} XP). Clean ratings and tags ready.`,
      requiresUserApproval: true,
      status: 'pending',
      payload: {
        missionId: mission.id,
        refinedTitle: refined.title,
        emoji: refined.emoji,
        taskType: refined.taskType,
        tags: refined.tags,
        category: refined.category,
        ratings: refined.ratings,
        isRewardEligible: refined.isRewardEligible,
        scheduledTime: refined.scheduledTime,
        recurring: refined.recurringDaily
          ? { frequency: 'daily', interval: 1 }
          : undefined,
      },
    },
  };
}

export async function suggestMissionBreakdown(mission: Mission): Promise<{
  suggestion: AiSuggestion;
  subtasks: string[];
  providerLabel: string;
}> {
  const lower = mission.title.toLowerCase();
  let subtasks = [
    `Set up cleanly and finish the first 15 minutes of "${mission.title}"`,
    'Run one focused 25-minute block on the core piece',
    'Review the result and close it out properly',
  ];

  if (/(study|chapter|read|learn|exam|physics|math)/.test(lower)) {
    subtasks = [
      'Skim headings and core terms first (5m)',
      'Deep read and sketch clean margin notes (25m)',
      'Write 3 quick check questions from memory (10m)',
    ];
  } else if (/(build|prototype|design|code|app|portfolio)/.test(lower)) {
    subtasks = [
      'Define the exact files and interface first',
      'Build the minimal working slice cleanly',
      'Verify edge cases and tests before calling it done',
    ];
  }

  const aiRes = await invokeConfiguredAiProvider({
    systemInstruction: MAX_SYSTEM_INSTRUCTION,
    userPrompt: `Give one calm, practical tip from Max on breaking down "${mission.title}".`,
    contextJson: { mission },
  });

  return {
    providerLabel: aiRes.providerLabel,
    subtasks,
    suggestion: {
      id: `ai-sub-${mission.id}-${Date.now()}`,
      kind: 'subtasks',
      title: `Break down "${mission.title}"`,
      summary: `${subtasks.length} concrete steps ready to attach`,
      rationale:
        aiRes.text || 'Smaller pieces mean less procrastination and fewer half-finished evenings.',
      requiresUserApproval: true,
      status: 'pending',
      payload: { missionId: mission.id, subtasks },
    },
  };
}

export async function suggestBudgetInsight(params: {
  wallet: WalletBalances;
  pools: Record<PoolPeriod, BudgetPool>;
  expectedIncomes: ExpectedIncome[];
}): Promise<{ suggestion: AiSuggestion; suggestedDailyCapPaise: number; providerLabel: string }> {
  const summary = getWalletSummary(params.wallet);
  const capacity = getDiscretionarySpendingCapacityPaise(params.pools);
  const today = getLocalTodayYmd();
  const nextPending = [...params.expectedIncomes]
    .filter((i) => i.status === 'pending')
    .sort((a, b) => a.expectedDate.localeCompare(b.expectedDate))[0];
  const daysUntilNextIncome = nextPending ? getDaysUntilDate(nextPending.expectedDate, today) : 12;

  const rec = recommendBudgetCaps({
    availableCashPlusOnlinePaise: summary.availablePaise,
    upcomingKnownExpensesPaise: 0,
    protectedSavingsReservePaise: 0,
    daysUntilNextIncome,
  });

  const aiRes = await invokeConfiguredAiProvider({
    systemInstruction: MAX_SYSTEM_INSTRUCTION,
    userPrompt:
      'Give a calm, realistic 2-sentence budget critique and cap suggestion from Max based strictly on these numbers.',
    contextJson: {
      availableInr: formatINR(summary.availablePaise),
      savingsLockerInr: formatINR(summary.savingsLockerPaise),
      daysUntilNextIncome,
      currentDailyCapInr: formatINR(params.pools.daily.capPaise),
      discretionaryCapacityInr: formatINR(capacity),
      pendingExpectedIncomes: params.expectedIncomes.filter((i) => i.status === 'pending').length,
      suggestedDailyCapInr: formatINR(rec.suggestedDailyCapPaise),
    },
  });

  return {
    providerLabel: aiRes.providerLabel,
    suggestedDailyCapPaise: rec.suggestedDailyCapPaise,
    suggestion: {
      id: `ai-bgt-${Date.now()}`,
      kind: 'budget_reconsider',
      title: 'Sync Daily Limit to Wallet & Expected Income',
      summary: `${formatINR(summary.availablePaise)} ÷ ${daysUntilNextIncome} days → ${formatINR(rec.suggestedDailyCapPaise)}/day (was ${formatINR(params.pools.daily.capPaise)}/day)`,
      rationale:
        aiRes.text ||
        `With ${formatINR(summary.availablePaise)} actually available over ${daysUntilNextIncome} days (Savings Locker untouched), ${formatINR(rec.suggestedDailyCapPaise)}/day keeps spending balanced without touching reserves.`,
      requiresUserApproval: true,
      status: 'pending',
      payload: { suggestedDailyCapPaise: rec.suggestedDailyCapPaise, syncRemainingToday: true },
    },
  };
}

export async function suggestRealisticDailyPlan(missions: Mission[]): Promise<{
  suggestion: AiSuggestion;
  missionIds: string[];
  providerLabel: string;
}> {
  const candidates = missions.filter(
    (m) => m.status === 'Inbox' || m.status === 'Planned' || m.status === 'Postponed',
  );
  const sorted = [...candidates].sort((a, b) => b.ratings.importance - a.ratings.importance);
  const picked = sorted.slice(0, 4);
  const totalXp = picked.reduce((s, m) => s + calculateMissionXp(m.ratings), 0);

  const aiRes = await invokeConfiguredAiProvider({
    systemInstruction: MAX_SYSTEM_INSTRUCTION,
    userPrompt:
      'Explain briefly in Max voice why this realistic 3-4 mission plan is sensible and achievable today.',
    contextJson: {
      candidates: picked.map((m) => ({
        title: m.title,
        category: m.category,
        xp: calculateMissionXp(m.ratings),
        importance: m.ratings.importance,
      })),
    },
  });

  return {
    providerLabel: aiRes.providerLabel,
    missionIds: picked.map((m) => m.id),
    suggestion: {
      id: `ai-plan-${Date.now()}`,
      kind: 'daily_plan',
      title: `Realistic Plan (${picked.length} missions · ${totalXp} XP)`,
      summary: picked.map((m) => m.title).join(' · ') || 'No open candidates',
      rationale:
        aiRes.text ||
        'Three or four solid wins beat an ambitious list of twelve tasks you abandon by 4 PM.',
      requiresUserApproval: true,
      status: 'pending',
      payload: { missionIds: picked.map((m) => m.id) },
    },
  };
}

export interface WorkspaceCleanupChange {
  missionId: string;
  previousTitle: string;
  nextTitle: string;
  emoji: string;
  category: MissionCategory;
  taskType: MissionTaskType;
  tags: string[];
  ratings: MissionRatings;
  isRewardEligible: boolean;
  priority: 'low' | 'medium' | 'high' | 'critical';
  scheduledDate?: string;
  scheduledTime?: string;
}

export async function buildWorkspaceCleanupSuggestion(snapshot: MaxSystemSnapshot): Promise<{
  suggestion?: AiSuggestion;
  changes: WorkspaceCleanupChange[];
  reply: string;
  providerLabel: string;
}> {
  const open = snapshot.missions.filter(
    (m) => m.status === 'Inbox' || m.status === 'Planned' || m.status === 'In Progress',
  );
  const todayYmd = snapshot.dailyPlan.date || getLocalTodayYmd();
  const changes: WorkspaceCleanupChange[] = [];

  for (const m of open) {
    const refined = cleanAndClassifyTaskInput(m.title, todayYmd);
    const hasPromptNoise =
      /^(?:a\s+new\s+(?:mission|task)|make\s+|create\s+|i\s+(?:have|need)\s+to)|today\s+today/i.test(
        m.title.trim(),
      );
    const nextTitle = hasPromptNoise ? refined.title : m.title;
    const needsCategoryFix =
      (m.category === 'Personal' && refined.category !== 'Personal') || m.status === 'Inbox';
    const needsMeta =
      hasPromptNoise ||
      needsCategoryFix ||
      !m.emoji ||
      !m.taskType ||
      !m.tags ||
      m.tags.length === 0;

    if (needsMeta) {
      changes.push({
        missionId: m.id,
        previousTitle: m.title,
        nextTitle,
        emoji: m.emoji || refined.emoji,
        category: needsCategoryFix ? refined.category : m.category,
        taskType: m.taskType || refined.taskType,
        tags: m.tags && m.tags.length > 0 ? m.tags : refined.tags,
        ratings: m.status === 'Inbox' || needsCategoryFix ? refined.ratings : m.ratings,
        isRewardEligible: m.isRewardEligible || refined.isRewardEligible,
        priority: m.priority === 'medium' ? refined.priority : m.priority,
        scheduledDate: m.scheduledDate || refined.scheduledDate || todayYmd,
        scheduledTime: m.scheduledTime || refined.scheduledTime,
      });
    }
  }

  if (changes.length === 0) {
    return {
      changes: [],
      providerLabel: 'Max Organizer',
      reply:
        'Checked all open missions—everything already has clean titles, types, categories, emojis, and tags.',
    };
  }

  return {
    changes,
    providerLabel: 'Max Workspace Organizer',
    reply: `Audited ${open.length} open task${open.length === 1 ? '' : 's'} and staged ${changes.length} cleanup upgrade${changes.length === 1 ? '' : 's'} (creative titles, Main Story vs Habit types, emojis, and #tags). Approve the card to tidy your board cleanly.`,
    suggestion: {
      id: `ai-org-${Date.now()}`,
      kind: 'organize_workspace',
      title: `Auto-Organize & Clean ${changes.length} Task${changes.length === 1 ? '' : 's'}`,
      summary: changes
        .slice(0, 4)
        .map((c) => `${c.emoji} ${c.nextTitle} (${getTaskTypeMeta(c.taskType).shortLabel})`)
        .join(' · '),
      rationale:
        'Strips verbose prompt wording, upgrades core study work to Main Story, classifies habits/exercise, and attaches emojis + #tags.',
      requiresUserApproval: true,
      status: 'pending',
      payload: { changes },
    },
  };
}

export async function generateDailyQuote(snapshot: MaxSystemSnapshot): Promise<DailyQuoteState> {
  const today = getLocalTodayYmd();
  const userTurns = snapshot.recentConversation
    .filter((m) => m.role === 'user')
    .slice(-5)
    .map((m) => m.text);
  const firstName =
    snapshot.userIdentity.fullName &&
    snapshot.userIdentity.fullName !== 'Demo Profile' &&
    snapshot.userIdentity.fullName !== 'Demo Explorer' &&
    snapshot.userIdentity.fullName !== 'DEMO.01'
      ? snapshot.userIdentity.fullName.split(' ')[0]
      : snapshot.player.callsign;
  const openPlanned = snapshot.missions.filter(
    (m) => m.status === 'Planned' || m.status === 'In Progress',
  );
  const bigContext = buildBigContextPayload(snapshot);

  const aiRes = await invokeConfiguredAiProvider({
    systemInstruction: MAX_SYSTEM_INSTRUCTION,
    userPrompt: `Write ONE short inspiring/witty daily quote (max 22 words, no hashtags, plain sentence) addressed to ${firstName} referencing their recent chats/goals/current focus if helpful.`,
    contextJson: {
      recentUserMessages: userTurns,
      focusMissions: openPlanned.slice(0, 3).map((m) => m.title),
      interests: snapshot.userIdentity.interestsAndGoals,
      occupation: snapshot.userIdentity.occupation,
      ...bigContext.player,
    },
  });

  if (aiRes.text) {
    return {
      date: today,
      text: aiRes.text.replace(/^["']|["']$/g, '').trim(),
      providerLabel: aiRes.providerLabel,
      generatedAt: new Date().toISOString(),
    };
  }

  const recentStudy = userTurns.find((t) => /(study|math|program|code|exam|learn)/i.test(t));
  const recentHabit = userTurns.find((t) => /(water|gym|exercise|run|habit|sleep)/i.test(t));
  const leadMission = openPlanned[0];
  let quote = `${firstName}, clarity comes from doing the next right thing cleanly—not naming ten things perfectly.`;
  if (recentStudy || leadMission?.category === 'Knowledge') {
    quote = `${firstName}, every 25-minute Main Story study block compounds faster than an entire week of planning.`;
  } else if (recentHabit) {
    quote = `${firstName}, small daily habits hold the floor steady while bigger quests get built.`;
  } else if (snapshot.userIdentity.occupation) {
    quote = `${firstName}, treat today like ${snapshot.userIdentity.occupation} craft: calm focus beats frantic multitasking.`;
  } else if (userTurns.length > 0) {
    const snippet = userTurns[userTurns.length - 1].slice(0, 42);
    quote = `Still keeping an eye on "${snippet}${userTurns[userTurns.length - 1].length > 42 ? '...' : ''}"—steady focus wins today, ${firstName}.`;
  }

  return {
    date: today,
    text: quote,
    providerLabel: 'Max Daily Thought',
    generatedAt: new Date().toISOString(),
  };
}

export async function askMaxGrounded(
  question: string,
  snapshot: MaxSystemSnapshot,
): Promise<{
  reply: string;
  providerLabel: string;
  proposedSuggestion?: AiSuggestion;
  callOutBadDecision?: boolean;
}> {
  const summary = getWalletSummary(snapshot.wallet);
  const capacity = getDiscretionarySpendingCapacityPaise(snapshot.pools);
  const openPlanned = snapshot.missions.filter(
    (m) => m.status === 'Planned' || m.status === 'In Progress',
  );
  const inbox = snapshot.missions.filter((m) => m.status === 'Inbox');
  const completedCount = snapshot.missions.filter((m) => m.status === 'Completed').length;

  // 1) Long-term memory capture ("Remember <fact>" or "Note that <fact>")
  const rememberMatch = question.match(/^(?:remember|note(?:\s+that)?)\s+(.+)$/i);
  if (rememberMatch && rememberMatch[1].trim().length > 2) {
    const fact = rememberMatch[1].trim();
    return {
      providerLabel: 'Max Memory Router',
      reply: `Noted. Approve that memory card and I'll keep "${fact}" in my long-term context so you don't have to repeat yourself.`,
      proposedSuggestion: {
        id: `ai-mem-${Date.now()}`,
        kind: 'memory_note',
        title: 'Save Long-Term Memory Note',
        summary: fact,
        rationale: 'Max will include this in persistent context for future planning & advice.',
        requiresUserApproval: true,
        status: 'pending',
        payload: { memoryContent: fact },
      },
    };
  }

  // 2) Auto-organize / Clean My Mess intent
  if (
    /(clean\s*(?:my\s*)?mess|organize\s*(?:my\s*)?(?:tasks|missions|everything|app|workspace)?|tidy\s*(?:up|my)?|classify\s*all|sort\s*everything)/i.test(
      question.trim(),
    )
  ) {
    const cleanup = await buildWorkspaceCleanupSuggestion(snapshot);
    return {
      providerLabel: cleanup.providerLabel,
      reply: cleanup.reply,
      proposedSuggestion: cleanup.suggestion,
    };
  }

  // 3) Smart Natural-Language Task Creation & Clarifying Intake
  const isExplicitCaptureIntent =
    /^(?:add|capture|create|make|schedule|plan|remind me to|a new mission|a new task|i have to|i need to|i want to)\b/i.test(
      question.trim(),
    );
  if (isExplicitCaptureIntent && question.trim().length > 4) {
    const refined = cleanAndClassifyTaskInput(
      question,
      snapshot.dailyPlan.date || getLocalTodayYmd(),
    );
    const typeMeta = getTaskTypeMeta(refined.taskType);

    // Optional AI creative title upgrade if an external LLM is online
    let creativeTitle = refined.title;
    let extraNote = '';
    const bigContext = buildBigContextPayload(snapshot);
    const aiNameRes = await invokeConfiguredAiProvider({
      systemInstruction:
        'You turn messy user task prompts into crisp, creative, organized mission titles. Reply in plain JSON ONLY: {"title":"...","question":"optional short clarifying question about time or questline if time missing"}. Keep title 3-7 words, no quotes/markdown.',
      userPrompt: `User prompt: "${question}". Proposed title: "${refined.title}". Category: ${refined.category}. Type: ${typeMeta.shortLabel}. Time: ${refined.scheduledTime || 'unspecified'}.`,
      contextJson: { activeQuests: bigContext.quests },
    });
    if (aiNameRes.text) {
      try {
        const jsonMatch = aiNameRes.text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]) as { title?: string; question?: string };
          if (parsed.title && parsed.title.trim().length >= 3) {
            creativeTitle = parsed.title.trim();
          }
          if (parsed.question && parsed.question.trim().length >= 4) {
            extraNote = ` ${parsed.question.trim()}`;
          }
        }
      } catch {
        // use deterministic creative title cleanly
      }
    }

    const coreRaw = question
      .replace(/^(?:add|capture|create|make)\s+/i, '')
      .replace(/\s+to\s+(?:inbox|tasks|missions)$/i, '')
      .trim();
    const xp = calculateMissionXp(refined.ratings);
    const timeFollowup = refined.scheduledTime
      ? `Scheduled for ${refined.scheduledDate} at ${refined.scheduledTime} with an alarm.`
      : `I didn't see an exact time yet—what time should I set the alarm for (or pick one when editing)?`;
    const nudge =
      inbox.length >= 4
        ? ` Also, ${inbox.length} Inbox items are still waiting whenever you want me to clean up.`
        : '';

    return {
      providerLabel: aiNameRes.text ? aiNameRes.providerLabel : 'Max Task Architect',
      reply: `Prepared ${refined.emoji} "${creativeTitle}" as ${typeMeta.shortLabel} (${refined.category}, +${xp} XP).${extraNote || ` ${timeFollowup}`} Approve the card to add it cleanly.${nudge}`,
      callOutBadDecision: inbox.length >= 4,
      proposedSuggestion: {
        id: `ai-cap-${Date.now()}`,
        kind: 'classification',
        title: `Create "${coreRaw}" → ${refined.emoji} ${creativeTitle}`,
        summary: `${typeMeta.shortLabel} · ${refined.category} · ${refined.scheduledDate ?? 'Today'}${refined.scheduledTime ? ` at ${refined.scheduledTime}` : ''} (+${xp} XP)`,
        rationale: refined.scheduledTime
          ? `Creatively named, auto-classified (${typeMeta.shortLabel}), tagged #${refined.tags.join(' #')}, and armed for ${refined.scheduledTime}.`
          : `Auto-classified as ${typeMeta.shortLabel} with #${refined.tags.join(' #') || 'task'}. You can set an exact alarm time right after approving.`,
        requiresUserApproval: true,
        status: 'pending',
        payload: {
          createTitle: creativeTitle,
          emoji: refined.emoji,
          taskType: refined.taskType,
          tags: refined.tags,
          category: refined.category,
          ratings: refined.ratings,
          priority: refined.priority,
          isRewardEligible: refined.isRewardEligible,
          scheduledDate: refined.scheduledDate,
          scheduledTime: refined.scheduledTime,
          reminderEnabled: Boolean(refined.scheduledTime),
          recurring: refined.recurringDaily
            ? { frequency: 'daily', interval: 1 }
            : undefined,
          status: refined.scheduledTime || refined.taskType === 'main_story' ? 'Planned' : 'Inbox',
        },
      },
    };
  }

  const bigContext = buildBigContextPayload(snapshot);
  const aiRes = await invokeConfiguredAiProvider({
    systemInstruction: MAX_SYSTEM_INSTRUCTION,
    userPrompt: question,
    contextJson: bigContext,
  });

  if (aiRes.text) {
    return {
      providerLabel: aiRes.providerLabel,
      reply: aiRes.text,
      callOutBadDecision: snapshot.pools.daily.remainingPaise < 0,
    };
  }

  // Grounded local Max fallback
  const q = question.toLowerCase();

  if (/(theme|style|armory|unlock|buy|cosmetic)/.test(q)) {
    const locked = THEME_CATALOG.filter((t) => !snapshot.unlockedThemes.includes(t.id));
    const affordable = locked.filter((t) => snapshot.player.spendableRewardXp >= t.costRewardXp);
    return {
      providerLabel: aiRes.providerLabel,
      reply:
        affordable.length > 0
          ? `You've got ${snapshot.player.spendableRewardXp} Reward XP, which is enough for ${affordable
              .map((t) => `${t.name} (${t.costRewardXp} R-XP)`)
              .join(' or ')}. Your Level ${snapshot.player.level} stays untouched, so go ahead if you want a change of scenery.`
          : `You have ${snapshot.player.spendableRewardXp} Reward XP right now. Earn a bit more from work missions before eye-shopping ${locked.map((t) => t.name).join(', ')}.`,
    };
  }

  if (/(money|budget|spend|wallet|cash|online|afford|savings)/.test(q)) {
    const overdrawn = snapshot.pools.daily.remainingPaise < 0;
    return {
      providerLabel: aiRes.providerLabel,
      callOutBadDecision: overdrawn,
      reply: overdrawn
        ? `Honestly, your daily pool is at ${formatINR(snapshot.pools.daily.remainingPaise)}—so technically you've already borrowed against tomorrow. You still have ${formatINR(summary.availablePaise)} in Cash plus Online (with ${formatINR(summary.savingsLockerPaise)} safe in Savings), so let's pause discretionary buys today.`
        : `You have ${formatINR(summary.availablePaise)} available (Cash plus Online), and ${formatINR(summary.savingsLockerPaise)} safely locked away toward your ${formatINR(snapshot.savingsGoalPaise)} goal. Your lowest budget pool caps today's discretionary spend at ${formatINR(capacity)}.`,
    };
  }

  if (/(who am i|about me|my profile|my info|remember|memory|know about me)/.test(q)) {
    const id = snapshot.userIdentity;
    const identityBits: string[] = [];
    if (id.fullName) identityBits.push(`name: ${id.fullName}`);
    if (id.age) identityBits.push(`age ${id.age}`);
    if (id.height) identityBits.push(`height ${id.height}`);
    if (id.weight) identityBits.push(`weight ${id.weight}`);
    if (id.occupation) identityBits.push(`occupation: ${id.occupation}`);
    if (id.appearanceNotes) identityBits.push(`appearance: ${id.appearanceNotes}`);
    if (id.characterTraits.length > 0) identityBits.push(`character: ${id.characterTraits.join(', ')}`);
    if (id.closeConnections.length > 0) {
      identityBits.push(
        `close people: ${id.closeConnections.map((c) => `${c.name} (${c.relation})`).join(', ')}`,
      );
    }
    if (id.interestsAndGoals.length > 0) identityBits.push(`goals: ${id.interestsAndGoals.join(', ')}`);
    const memList = snapshot.aiMemoryNotes.map((m) => m.content).join(' | ');
    if (identityBits.length > 0 || memList) {
      return {
        providerLabel: aiRes.providerLabel,
        reply: `${identityBits.length > 0 ? `Here's what I have on file about you: ${identityBits.join('; ')}.` : ''}${
          memList ? ` Plus memory notes: ${memList}.` : ''
        }`.trim(),
      };
    }
    return {
      providerLabel: aiRes.providerLabel,
      reply: `I don't have your personal details on file yet—just tell me things naturally like your age, height, occupation, or who's close to you, and I'll update your "Who You Are" dossier automatically.`,
    };
  }

  if (/(review|summary|progress|how am i|stats|efficiency)/.test(q)) {
    return {
      providerLabel: aiRes.providerLabel,
      reply: `You're at ${snapshot.efficiencyPct}% Daily Efficiency with ${completedCount} mission${completedCount === 1 ? '' : 's'} done and ${snapshot.focusMinutesTotal} minutes of focus logged. Level ${snapshot.player.level} (${snapshot.player.title})—calm, steady progress beats burning out on day three.`,
    };
  }

  if (/(plan|today|next|focus|do|mission|inbox|triage)/.test(q)) {
    const top = openPlanned[0];
    if (top) {
      return {
        providerLabel: aiRes.providerLabel,
        reply: `If I were in your shoes, I'd start with "${top.title}" (${top.category}, +${calculateMissionXp(top.ratings)} XP) instead of staring at the whole board. ${
          inbox.length > 0
            ? `Also, ${inbox.length} Inbox task${inbox.length > 1 ? 's are' : ' is'} waiting whenever you want me to triage.`
            : 'Inbox is tidy.'
        }`,
      };
    }
    return {
      providerLabel: aiRes.providerLabel,
      reply: `Planned queue is clear at ${snapshot.efficiencyPct}% efficiency. ${
        inbox.length > 0
          ? `There are ${inbox.length} items in Inbox—hit Triage Inbox when you're ready.`
          : 'Enjoy the breathing room.'
      }`,
    };
  }

  if (/(roast|reality check|call me out|scold|audit me)/.test(q)) {
    const oldestInbox = inbox[0]?.title;
    const overdrawn = snapshot.pools.daily.remainingPaise < 0;
    return {
      providerLabel: aiRes.providerLabel,
      callOutBadDecision: true,
      reply: `Alright, putting on the clipboard glasses. ${
        inbox.length > 0
          ? `You've got ${inbox.length} Inbox item${inbox.length === 1 ? '' : 's'} gathering dust${
              oldestInbox ? ` (starting with "${oldestInbox}")` : ''
            }.`
          : 'Surprisingly, Inbox is clean—credit where it’s due.'
      } Daily Efficiency sits at ${snapshot.efficiencyPct}%, and ${
        overdrawn
          ? `your daily pool is ${formatINR(snapshot.pools.daily.remainingPaise)}—bold budgeting.`
          : `you've got ${formatINR(capacity)} left before today's discretionary wall.`
      } Pick one open task and lock it in.`,
    };
  }

  if (/(briefing|kickoff|overview|good morning|morning check)/.test(q)) {
    const firstName =
      snapshot.userIdentity.fullName &&
      snapshot.userIdentity.fullName !== 'Demo Profile' &&
      snapshot.userIdentity.fullName !== 'Demo Explorer'
        ? snapshot.userIdentity.fullName.split(' ')[0]
        : snapshot.player.callsign;
    const top = openPlanned[0];
    const overdrawn = snapshot.pools.daily.remainingPaise < 0;
    return {
      providerLabel: aiRes.providerLabel,
      callOutBadDecision: overdrawn || inbox.length >= 4,
      reply: `${firstName}, we're at ${snapshot.efficiencyPct}% Daily Efficiency with ${openPlanned.length} open mission${openPlanned.length === 1 ? '' : 's'}${
        top ? `—start with "${top.title}"` : ''
      }. Discretionary spend today is ${formatINR(capacity)}${
        overdrawn ? ' (daily pool is already overdrawn, so lock the wallet)' : ''
      }${inbox.length > 0 ? `, and ${inbox.length} Inbox item${inbox.length === 1 ? ' awaits' : 's await'} triage` : ''}.`,
    };
  }

  return {
    providerLabel: aiRes.providerLabel,
    reply: `Max here. Level ${snapshot.player.level}, ${snapshot.efficiencyPct}% efficiency today, ${formatINR(capacity)} discretionary capacity, and ${snapshot.aiMemoryNotes.length} memory note${snapshot.aiMemoryNotes.length === 1 ? '' : 's'} active. Ask me to review your day, triage Inbox, or remember a preference.`,
  };
}

export async function generateDailyBriefing(snapshot: MaxSystemSnapshot): Promise<{
  text: string;
  providerLabel: string;
}> {
  const bigContext = buildBigContextPayload(snapshot);
  const res = await invokeConfiguredAiProvider({
    systemInstruction: MAX_SYSTEM_INSTRUCTION,
    userPrompt:
      'Give a crisp 2-3 sentence Daily Briefing in Max voice: greet the user by name if known, call out the single highest-value open mission, note any tight budget/Inbox warning honestly, and keep it natural to speak aloud.',
    contextJson: bigContext,
  });

  if (res.text) {
    return { text: res.text, providerLabel: res.providerLabel };
  }

  const fallback = await askMaxGrounded('daily briefing', snapshot);
  return { text: fallback.reply, providerLabel: fallback.providerLabel };
}

export async function generateRealityCheck(snapshot: MaxSystemSnapshot): Promise<{
  text: string;
  providerLabel: string;
}> {
  const bigContext = buildBigContextPayload(snapshot);
  const res = await invokeConfiguredAiProvider({
    systemInstruction: MAX_SYSTEM_INSTRUCTION,
    userPrompt:
      'Put on your dry-humoured perfectionist chief systems auditor voice and deliver a 2-3 sentence Reality Check on the user’s Inbox backlog, Daily Efficiency %, and Budget pools—honest, slightly sarcastic, grounded strictly in real numbers, zero cruelty.',
    contextJson: bigContext,
  });

  if (res.text) {
    return { text: res.text, providerLabel: res.providerLabel };
  }

  const fallback = await askMaxGrounded('reality check', snapshot);
  return { text: fallback.reply, providerLabel: fallback.providerLabel };
}

export async function testActiveAiConnection(config: AiProviderConfig): Promise<{
  ok: boolean;
  providerLabel: string;
  latencyMs: number;
  detail: string;
}> {
  if (config.provider === 'local_builtin') {
    return {
      ok: true,
      providerLabel: 'Max Built-in Engine',
      latencyMs: 1,
      detail: 'Built-in grounded engine is active and ready.',
    };
  }

  const res = await invokeConfiguredAiProvider({
    systemInstruction: MAX_SYSTEM_INSTRUCTION,
    userPrompt: 'Respond with one short, calm in-character sentence as Max confirming you are online.',
    contextJson: { ping: true },
    config,
  });

  if (res.text) {
    return {
      ok: true,
      providerLabel: res.providerLabel,
      latencyMs: res.latencyMs,
      detail: res.text,
    };
  }

  return {
    ok: false,
    providerLabel: res.providerLabel,
    latencyMs: res.latencyMs,
    detail: res.error || 'External provider unreachable; fell back cleanly to Max Built-in Engine.',
  };
}
