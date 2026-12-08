import type { MissionCategory, MissionRatings, MissionTaskType } from './types';

export interface TaskTypeMeta {
  id: MissionTaskType;
  label: string;
  shortLabel: string;
  emoji: string;
  defaultPriority: 'low' | 'medium' | 'high' | 'critical';
  rewardEligible: boolean;
}

export const MISSION_TASK_TYPES: TaskTypeMeta[] = [
  {
    id: 'main_story',
    label: 'Main Story (Studying / Core Goal)',
    shortLabel: 'Main Story',
    emoji: '🎯',
    defaultPriority: 'high',
    rewardEligible: true,
  },
  {
    id: 'extra_study',
    label: 'Extra Study (Practice / Bonus Reading)',
    shortLabel: 'Extra Study',
    emoji: '📚',
    defaultPriority: 'medium',
    rewardEligible: true,
  },
  {
    id: 'side_quest',
    label: 'Side Quest (Optional / Supporting)',
    shortLabel: 'Side Quest',
    emoji: '🧭',
    defaultPriority: 'medium',
    rewardEligible: false,
  },
  {
    id: 'daily_habit',
    label: 'Daily Habit (Routine / Hydration)',
    shortLabel: 'Daily Habit',
    emoji: '🔄',
    defaultPriority: 'medium',
    rewardEligible: false,
  },
  {
    id: 'exercise',
    label: 'Exercise & Fitness',
    shortLabel: 'Exercise',
    emoji: '🏋️',
    defaultPriority: 'medium',
    rewardEligible: false,
  },
  {
    id: 'deep_work',
    label: 'Deep Work / Build Block',
    shortLabel: 'Deep Work',
    emoji: '⚡',
    defaultPriority: 'high',
    rewardEligible: true,
  },
  {
    id: 'creative',
    label: 'Creative / Design Craft',
    shortLabel: 'Creative',
    emoji: '🎨',
    defaultPriority: 'medium',
    rewardEligible: true,
  },
  {
    id: 'errand',
    label: 'Quick Errand / Admin',
    shortLabel: 'Errand',
    emoji: '📌',
    defaultPriority: 'low',
    rewardEligible: false,
  },
];

export const MISSION_CATEGORIES: MissionCategory[] = [
  'Knowledge',
  'Creation',
  'Responsibility',
  'Personal',
  'Health',
  'Social',
  'Financial',
];

export const MISSION_EMOJIS = [
  '🎯',
  '📘',
  '💻',
  '📐',
  '📚',
  '⚡',
  '🏋️',
  '💧',
  '🎨',
  '🧠',
  '💰',
  '📌',
  '🌱',
  '🎧',
];

export function getTaskTypeMeta(taskType?: MissionTaskType): TaskTypeMeta {
  return (
    MISSION_TASK_TYPES.find((t) => t.id === taskType) ??
    MISSION_TASK_TYPES[0]
  );
}

export interface RefinedTaskDraft {
  title: string;
  emoji: string;
  category: MissionCategory;
  taskType: MissionTaskType;
  tags: string[];
  ratings: MissionRatings;
  isRewardEligible: boolean;
  priority: 'low' | 'medium' | 'high' | 'critical';
  scheduledDate?: string;
  scheduledTime?: string;
  recurringDaily?: boolean;
}

function toTitleCaseClean(input: string): string {
  const minor = new Set(['to', 'of', 'in', 'on', 'for', 'and', 'the', 'a', 'an', 'at', 'with']);
  return input
    .split(/\s+/)
    .filter(Boolean)
    .map((word, idx) => {
      const clean = word.toLowerCase();
      if (clean === 'ai' || clean === 'cs' || clean === 'ui' || clean === 'sql') {
        return clean.toUpperCase();
      }
      if (idx > 0 && minor.has(clean)) return clean;
      return clean.charAt(0).toUpperCase() + clean.slice(1);
    })
    .join(' ');
}

function addDaysYmd(baseYmd: string, offsetDays: number): string {
  const [y, m, d] = baseYmd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + offsetDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate(),
  ).padStart(2, '0')}`;
}

/**
 * Cleans messy human prompts ("a new mission. i have to study math unit 1 today"),
 * extracts date/time, and suggests creative titles, emojis, categories, taskTypes, and tags.
 */
export function cleanAndClassifyTaskInput(rawInput: string, todayYmd: string): RefinedTaskDraft {
  let text = rawInput.trim();
  let scheduledDate: string | undefined = /\btomorrow\b/i.test(text)
    ? addDaysYmd(todayYmd, 1)
    : /\btoday\b/i.test(text)
      ? todayYmd
      : undefined;

  let scheduledTime: string | undefined;
  const hhmmMatch = text.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (hhmmMatch) {
    let h = Number(hhmmMatch[1]);
    const min = Number(hhmmMatch[2] ?? '0');
    const ap = hhmmMatch[3].toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    if (h >= 0 && h <= 23 && min >= 0 && min <= 59) {
      scheduledTime = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
    text = text.replace(hhmmMatch[0], ' ');
  } else {
    const milMatch = text.match(/\bat\s+(\d{1,2}):(\d{2})\b/i);
    if (milMatch) {
      const h = Number(milMatch[1]);
      const min = Number(milMatch[2]);
      if (h >= 0 && h <= 23 && min >= 0 && min <= 59) {
        scheduledTime = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
      }
      text = text.replace(milMatch[0], ' ');
    } else if (/\bmorning\b/i.test(text)) {
      scheduledTime = '09:00';
    } else if (/\bafternoon\b/i.test(text)) {
      scheduledTime = '14:00';
    } else if (/\bevening\b/i.test(text)) {
      scheduledTime = '18:00';
    } else if (/\btonight\b|\bnight\b/i.test(text)) {
      scheduledTime = '21:00';
    }
  }

  // Strip natural-language wrappers & noise words
  let core = text
    .replace(/\bprograming\b/gi, 'programming')
    .replace(/\bmathamatics\b/gi, 'mathematics')
    .replace(/\bexcercize\b|\bexersize\b/gi, 'exercise')
    .replace(/^(?:hey max[,!.\s]*|can you\s+|please\s+|could you\s+)+/gi, '')
    .replace(
      /^(?:make|create|add|capture|schedule|plan|set up|start)\s+(?:a\s+)?(?:new\s+)?(?:mission|task|quest|reminder)?(?:\s+for|\s+to)?[.,:\s]*/gi,
      '',
    )
    .replace(/^(?:a\s+)?new\s+(?:mission|task)[.,:\s]*/gi, '')
    .replace(/^(?:i\s+(?:have|need|want|got)\s+to|gotta|need\s+to)\s+/gi, '')
    .replace(/\s+to\s+(?:my\s+)?(?:inbox|missions|tasks|calendar|today's plan)\s*$/gi, '')
    .replace(/\b(today|tomorrow)\b/gi, ' ')
    .replace(/^[.,:\-!\s]+|[.,:\-!\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!core) core = rawInput.trim();
  const lower = core.toLowerCase();

  let category: MissionCategory = 'Personal';
  let taskType: MissionTaskType = 'side_quest';
  let emoji = '🎯';
  let ratings: MissionRatings = { difficulty: 2, time: 2, importance: 3, effort: 2 };
  let isRewardEligible = false;
  let priority: 'low' | 'medium' | 'high' | 'critical' = 'medium';
  let recurringDaily = false;
  const tags: string[] = [];
  let creativeTitle = toTitleCaseClean(core);

  if (
    /(study|revise|unit|chapter|exam|course|learn|notes|research|math|calculus|algebra|program|coding|python|react|sql|typescript|physics|chem|biology|cs\b|lecture)/.test(
      lower,
    )
  ) {
    category = 'Knowledge';
    const isExtra = /(extra|bonus|optional|practice|further|reading)/.test(lower);
    taskType = isExtra ? 'extra_study' : 'main_story';
    ratings = isExtra
      ? { difficulty: 3, time: 3, importance: 3, effort: 3 }
      : { difficulty: 4, time: 4, importance: 5, effort: 4 };
    isRewardEligible = true;
    priority = isExtra ? 'medium' : 'high';
    tags.push('study');
    if (/math|calculus|algebra/.test(lower)) {
      emoji = '📐';
      tags.push('math');
    } else if (/program|code|coding|python|react|typescript|sql|cs\b/.test(lower)) {
      emoji = '💻';
      tags.push('coding');
    } else {
      emoji = isExtra ? '📚' : '📘';
    }

    const strippedStudy = core
      .replace(/^studying\s+|^study\s+/i, '')
      .replace(/'s\s+unit\b/gi, ' Unit')
      .trim();
    if (/^study\b/i.test(core) && strippedStudy) {
      creativeTitle = `${toTitleCaseClean(strippedStudy)} — ${
        isExtra ? 'Extra Practice' : 'Core Study Sprint'
      }`;
    } else if (/^(a |the )/i.test(core)) {
      creativeTitle = `${toTitleCaseClean(core.replace(/^(a|the)\s+/i, ''))} Session`;
    }
  } else if (/(gym|workout|exercise|run|jog|walk|pushup|stretch|mobility|yoga|cardio|lift|fitness)/.test(lower)) {
    category = 'Health';
    taskType = 'exercise';
    emoji = '🏋️';
    ratings = { difficulty: 3, time: 2, importance: 4, effort: 3 };
    priority = 'medium';
    tags.push('exercise', 'health');
    if (/(daily|every day|habit)/.test(rawInput.toLowerCase())) recurringDaily = true;
    creativeTitle = `${toTitleCaseClean(core)} Routine`;
  } else if (/(drink\s+water|water|hydrate|hydration|meditate|sleep|journal|vitamins|skincare|habit)/.test(lower)) {
    category = 'Health';
    taskType = 'daily_habit';
    emoji = /water|hydrate/.test(lower) ? '💧' : '🔄';
    ratings = { difficulty: 1, time: 1, importance: 3, effort: 2 };
    priority = 'medium';
    recurringDaily = true;
    tags.push('habit', /water|hydrate/.test(lower) ? 'hydration' : 'wellness');
    if (/^drink water(?:\s+\d+)?$/i.test(core)) {
      creativeTitle = core.match(/\d+/)
        ? `Hydration Checkpoint #${core.match(/\d+/)![0]}`
        : 'Daily Hydration Ritual';
    }
  } else if (/(build|design|sketch|prototype|write|create|video|portfolio|draw|app|music|project)/.test(lower)) {
    category = 'Creation';
    taskType = /(app|build|system|architect|project)/.test(lower) ? 'deep_work' : 'creative';
    emoji = taskType === 'deep_work' ? '⚡' : '🎨';
    ratings = { difficulty: 4, time: 4, importance: 4, effort: 4 };
    isRewardEligible = true;
    priority = 'high';
    tags.push('build', 'creation');
  } else if (/(email|reply|submit|pay|bill|clean|book|call|chore|assignment|fix|exam form)/.test(lower)) {
    category = 'Responsibility';
    const important = /(submit|assignment|deadline|pay|bill|exam)/.test(lower);
    taskType = important ? 'main_story' : 'errand';
    emoji = important ? '🎯' : '📌';
    ratings = important
      ? { difficulty: 3, time: 2, importance: 4, effort: 3 }
      : { difficulty: 2, time: 1, importance: 3, effort: 2 };
    isRewardEligible = important;
    priority = important ? 'high' : 'low';
    tags.push(important ? 'priority' : 'errand');
  } else if (/(buy|budget|expense|bank|wallet|save|stationery|notebook|pen|shop)/.test(lower)) {
    category = 'Financial';
    taskType = 'errand';
    emoji = '💰';
    ratings = { difficulty: 1, time: 2, importance: 2, effort: 1 };
    priority = 'low';
    tags.push('finance');
  }

  return {
    title: creativeTitle,
    emoji,
    category,
    taskType,
    tags: Array.from(new Set(tags)),
    ratings,
    isRewardEligible,
    priority,
    scheduledDate: scheduledDate ?? todayYmd,
    scheduledTime,
    recurringDaily,
  };
}
