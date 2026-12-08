import { describe, expect, it } from 'vitest';
import { createFreshLiveWorkspace, createInitialDemoState } from '../../db/demoSeed';
import {
  askMaxGrounded,
  buildWorkspaceCleanupSuggestion,
  generateDailyBriefing,
  generateDailyQuote,
  generateRealityCheck,
  getDefaultAiConfig,
  getMaxProactiveBrief,
  suggestMissionClassification,
  testActiveAiConnection,
  type MaxSystemSnapshot,
} from '../../services/aiAssistantService';
import { cleanAndClassifyTaskInput } from '../../domain';
import { resolveEffectiveActivity } from '../../modules/ai-hamster/HamsterMascotSvg';
import { extractIdentityDeterministic } from '../../services/userIdentityExtractor';

function makeSnapshot(): MaxSystemSnapshot {
  const demo = createInitialDemoState();
  return {
    player: demo.player,
    unlockedThemes: demo.unlockedThemes,
    missions: demo.missions,
    dailyPlan: demo.dailyPlan,
    quests: demo.quests,
    achievements: demo.achievements,
    wallet: demo.wallet,
    savingsGoalPaise: demo.savingsGoalPaise,
    contacts: demo.contacts,
    transactions: demo.transactions,
    expectedIncomes: demo.expectedIncomes,
    pools: demo.pools,
    capHistory: demo.capHistory,
    rewardXpLedger: demo.rewardXpLedger,
    season: demo.season,
    seasonArchives: demo.seasonArchives,
    efficiencyPct: 31.6,
    focusMinutesTotal: demo.focusMinutesTotal,
    aiMemoryNotes: demo.aiMemoryNotes,
    recentConversation: demo.aiConversation,
    userIdentity: demo.userIdentity,
  };
}

describe('Max AI Persona, Big Context & Long-Term Memory', () => {
  it('passes built-in AI provider self-check', async () => {
    const cfg = { ...getDefaultAiConfig(), provider: 'local_builtin' as const };
    const check = await testActiveAiConnection(cfg);
    expect(check.ok).toBe(true);
    expect(check.providerLabel).toContain('Max');
  });

  it('proactively flags Inbox tasks and answers grounded budget/memory queries', async () => {
    const snapshot = makeSnapshot();

    expect(getMaxProactiveBrief(snapshot)).toContain('Inbox');

    const budgetReply = await askMaxGrounded('How much money can I spend today?', snapshot);
    expect(budgetReply.reply).toContain('₹1,300');
    expect(budgetReply.reply).toContain('₹65');

    const memoryReply = await askMaxGrounded('What do you remember about me?', snapshot);
    expect(memoryReply.reply).toContain('Dad');
  });

  it('stages natural-language Inbox capture and long-term memory notes for approval', async () => {
    const snapshot = makeSnapshot();
    const capture = await askMaxGrounded('Add review system diagrams to inbox', snapshot);

    expect(capture.proposedSuggestion).toBeDefined();
    expect(capture.proposedSuggestion?.requiresUserApproval).toBe(true);
    expect(capture.proposedSuggestion?.title).toContain('review system diagrams');

    const mem = await askMaxGrounded('Remember my math exam is next Tuesday', snapshot);
    expect(mem.proposedSuggestion?.kind).toBe('memory_note');
    expect(mem.proposedSuggestion?.summary).toContain('math exam is next Tuesday');

    const demo = createInitialDemoState();
    const cls = await suggestMissionClassification(demo.missions[4]);
    expect(cls.suggestion.requiresUserApproval).toBe(true);
  });

  it('extracts Who You Are user details from natural conversation and grounds Max responses', async () => {
    const fresh = createFreshLiveWorkspace('OPERATOR');
    const msg =
      "My name is Sam. I am 22 years old, height is 178 cm, weight is 71 kg. I study Software Engineering. I wear glasses. I'm calm and disciplined. My best friend Leo helps me train.";
    const extracted = extractIdentityDeterministic(msg, fresh.userIdentity);

    expect(extracted.nextIdentity.fullName).toBe('Sam');
    expect(extracted.nextIdentity.age).toBe('22');
    expect(extracted.nextIdentity.height).toBe('178 cm');
    expect(extracted.nextIdentity.weight).toBe('71 kg');
    expect(extracted.nextIdentity.occupation).toBe('Software Engineering');
    expect(extracted.nextIdentity.appearanceNotes).toContain('glasses');
    expect(extracted.nextIdentity.characterTraits).toEqual(
      expect.arrayContaining(['calm', 'disciplined']),
    );
    expect(extracted.nextIdentity.closeConnections).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'Leo', relation: 'best friend' }),
      ]),
    );
    expect(extracted.capturedFields.length).toBeGreaterThanOrEqual(6);

    const snapshot: MaxSystemSnapshot = {
      ...makeSnapshot(),
      userIdentity: extracted.nextIdentity,
    };
    const whoReply = await askMaxGrounded('Who am I?', snapshot);
    expect(whoReply.reply).toContain('Sam');
    expect(whoReply.reply).toContain('178 cm');
    expect(whoReply.reply).toContain('Leo');
  });

  it('extracts conversational role, location, habits, lowercase connections, and generates Daily Briefing', async () => {
    const fresh = createFreshLiveWorkspace('OPERATOR');
    const extracted = extractIdentityDeterministic(
      "I'm a product designer living in Bengaluru and I prefer quiet morning blocks. my best friend kai checks my drafts.",
      fresh.userIdentity,
    );

    expect(extracted.nextIdentity.occupation).toBe('product designer');
    expect(extracted.nextIdentity.extraFacts.some((f) => f.includes('Bengaluru'))).toBe(true);
    expect(extracted.nextIdentity.extraFacts.some((f) => f.includes('quiet morning blocks'))).toBe(
      true,
    );
    expect(extracted.nextIdentity.closeConnections).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'Kai', relation: 'best friend' })]),
    );

    const snapshot: MaxSystemSnapshot = {
      ...makeSnapshot(),
      userIdentity: { ...extracted.nextIdentity, fullName: 'Sam' },
    };
    const briefing = await generateDailyBriefing(snapshot);
    expect(briefing.text).toContain('Sam');
    expect(briefing.text).toContain('Daily Efficiency');

    const roast = await generateRealityCheck(snapshot);
    expect(roast.text).toContain('Efficiency');
    expect(roast.text).toContain('Inbox');

    expect(resolveEffectiveActivity('celebrating', 'command', 'auto')).toBe('celebrate_cheer');
    expect(resolveEffectiveActivity('focus', 'command', 'auto')).toBe('focus_zen');
    expect(resolveEffectiveActivity('idle', 'command', 'wheel_sprint')).toBe('wheel_sprint');
  });

  it('creatively names & classifies messy study prompts, sets times, cleans workspace, and builds daily quote', async () => {
    const refined = cleanAndClassifyTaskInput(
      'a new mission. i have to study math unit 1 today at 6pm',
      '2026-12-08',
    );
    expect(refined.category).toBe('Knowledge');
    expect(refined.taskType).toBe('main_story');
    expect(refined.emoji).toBe('📐');
    expect(refined.scheduledTime).toBe('18:00');
    expect(refined.title).not.toContain('a new mission');
    expect(refined.tags).toEqual(expect.arrayContaining(['study', 'math']));

    const habit = cleanAndClassifyTaskInput('Drink water 1', '2026-12-08');
    expect(habit.category).toBe('Health');
    expect(habit.taskType).toBe('daily_habit');
    expect(habit.recurringDaily).toBe(true);

    const messySnapshot = makeSnapshot();
    messySnapshot.missions = [
      {
        ...messySnapshot.missions[0],
        id: 'm-messy',
        title: 'a new task to study introduction to programing today today',
        category: 'Personal',
        emoji: undefined,
        taskType: undefined,
        tags: undefined,
      },
    ];
    const cleanup = await buildWorkspaceCleanupSuggestion(messySnapshot);
    expect(cleanup.changes).toHaveLength(1);
    expect(cleanup.changes[0].category).toBe('Knowledge');
    expect(cleanup.changes[0].taskType).toBe('main_story');
    expect(cleanup.changes[0].nextTitle).toContain('Programming');

    const quote = await generateDailyQuote(messySnapshot);
    expect(quote.text.length).toBeGreaterThan(10);
  });
});
