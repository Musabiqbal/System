import {
  calculateMissionXp,
  formatINR,
  getDiscretionarySpendingCapacityPaise,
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
  type ExpectedIncome,
  type FinancialTransaction,
  type Mission,
  type MissionCategory,
  type MissionRatings,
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

export async function suggestMissionClassification(mission: Mission): Promise<{
  suggestion: AiSuggestion;
  category: MissionCategory;
  ratings: MissionRatings;
  isRewardEligible: boolean;
  providerLabel: string;
}> {
  const lower = mission.title.toLowerCase();
  let category: MissionCategory = 'Personal';
  let ratings: MissionRatings = { difficulty: 2, time: 2, importance: 2, effort: 2 };
  let isRewardEligible = false;

  if (/(study|read|chapter|course|learn|notes|exam|research|sql|react|math|code|physics)/.test(lower)) {
    category = 'Knowledge';
    ratings = { difficulty: 4, time: 3, importance: 4, effort: 4 };
    isRewardEligible = true;
  } else if (/(build|design|sketch|prototype|write|create|video|portfolio|draw|app)/.test(lower)) {
    category = 'Creation';
    ratings = { difficulty: 4, time: 4, importance: 4, effort: 4 };
    isRewardEligible = true;
  } else if (/(email|reply|submit|pay|bill|clean|book|call|chore|assignment|fix)/.test(lower)) {
    category = 'Responsibility';
    ratings = { difficulty: 2, time: 1, importance: 3, effort: 2 };
  } else if (/(buy|budget|expense|bank|wallet|save|stationery|notebook|pen)/.test(lower)) {
    category = 'Financial';
    ratings = { difficulty: 1, time: 2, importance: 3, effort: 2 };
  } else if (/(run|walk|gym|sleep|workout|water|meditate|mobility|stretch)/.test(lower)) {
    category = 'Health';
    ratings = { difficulty: 2, time: 2, importance: 3, effort: 2 };
  }

  const aiRes = await invokeConfiguredAiProvider({
    systemInstruction: MAX_SYSTEM_INSTRUCTION,
    userPrompt: `Classify mission "${mission.title}" (${category}, D${ratings.difficulty}/T${ratings.time}/I${ratings.importance}/E${ratings.effort}) and explain briefly in Max's calm, dry-humour voice.`,
    contextJson: { missionTitle: mission.title },
  });

  const xp = calculateMissionXp(ratings);
  return {
    providerLabel: aiRes.providerLabel,
    category,
    ratings,
    isRewardEligible,
    suggestion: {
      id: `ai-cls-${mission.id}-${Date.now()}`,
      kind: 'classification',
      title: `Classify "${mission.title}"`,
      summary: `${category} · D${ratings.difficulty} T${ratings.time} I${ratings.importance} E${ratings.effort} (${xp} XP)${isRewardEligible ? ' · Reward Eligible' : ''}`,
      rationale:
        aiRes.text ||
        `Looks like ${category} work (${xp} XP). Clean ratings, no inflation. Approve if that feels right.`,
      requiresUserApproval: true,
      status: 'pending',
      payload: { missionId: mission.id, category, ratings, isRewardEligible },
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
  const rec = recommendBudgetCaps({
    availableCashPlusOnlinePaise: summary.availablePaise,
    upcomingKnownExpensesPaise: rupeesToPaise(250),
    protectedSavingsReservePaise: rupeesToPaise(150),
    daysUntilNextIncome: 12,
  });

  const aiRes = await invokeConfiguredAiProvider({
    systemInstruction: MAX_SYSTEM_INSTRUCTION,
    userPrompt:
      'Give a calm, realistic 2-sentence budget critique and cap suggestion from Max based strictly on these numbers.',
    contextJson: {
      availableInr: formatINR(summary.availablePaise),
      savingsLockerInr: formatINR(summary.savingsLockerPaise),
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
      title: 'Reconsider Daily Cap Proposal',
      summary: `Current ${formatINR(params.pools.daily.capPaise)}/day → Suggested ${formatINR(rec.suggestedDailyCapPaise)}/day`,
      rationale:
        aiRes.text ||
        `With ${formatINR(summary.availablePaise)} actually available (Savings Locker untouched), ${formatINR(rec.suggestedDailyCapPaise)}/day keeps things sustainable without touching reserves.`,
      requiresUserApproval: true,
      status: 'pending',
      payload: { suggestedDailyCapPaise: rec.suggestedDailyCapPaise },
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

  // 2) Natural-language Inbox capture ("Add <task> to inbox")
  const captureMatch = question.match(
    /^(?:add|capture|create)\s+(.+?)(?:\s+to\s+(?:inbox|tasks|missions))?$/i,
  );
  if (captureMatch && captureMatch[1].trim().length > 1) {
    const cleanTitle = captureMatch[1].trim();
    const nudge =
      inbox.length >= 4
        ? ` We already have ${inbox.length} items sitting in Inbox, by the way—let's actually triage them soon.`
        : '';
    return {
      providerLabel: 'Max Intent Router',
      reply: `Staged "${cleanTitle}" for your Inbox. Approve it whenever you're ready.${nudge}`,
      callOutBadDecision: inbox.length >= 4,
      proposedSuggestion: {
        id: `ai-cap-${Date.now()}`,
        kind: 'classification',
        title: `Capture "${cleanTitle}"`,
        summary: 'Add straight to Task Inbox (unrated, <5s)',
        rationale: 'Staged by Max from conversation.',
        requiresUserApproval: true,
        status: 'pending',
        payload: { createTitle: cleanTitle },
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
