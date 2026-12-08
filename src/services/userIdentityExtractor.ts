import type { UserConnection, UserIdentityDossier } from '../domain';
import { invokeConfiguredAiProvider, loadAiProviderConfig } from './aiProviderEngine';

function appendUnique(list: string[], additions: string[]): string[] {
  const seen = new Set(list.map((s) => s.trim().toLowerCase()));
  const next = [...list];
  for (const item of additions) {
    const trimmed = item.trim();
    if (trimmed && !seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      next.push(trimmed);
    }
  }
  return next;
}

function appendUniqueConnection(
  existing: UserConnection[],
  name: string,
  relation: string,
  note?: string,
): UserConnection[] {
  const cleanName = name.trim();
  const cleanRel = relation.trim();
  if (!cleanName) return existing;

  const matchIdx = existing.findIndex(
    (c) =>
      c.name.toLowerCase() === cleanName.toLowerCase() ||
      (c.relation.toLowerCase() === cleanRel.toLowerCase() &&
        cleanName.toLowerCase() === cleanRel.toLowerCase()),
  );

  if (matchIdx >= 0) {
    return existing.map((c, idx) =>
      idx === matchIdx
        ? { ...c, relation: cleanRel || c.relation, note: note || c.note }
        : c,
    );
  }

  return [
    ...existing,
    {
      id: `uc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      relation: cleanRel || 'Connection',
      note,
    },
  ];
}

/**
 * Deterministic real-time extractor for personal identity details shared in chat.
 * Extracts name, age, height, weight, occupation, character traits, appearance,
 * close connections, and goals/interests without needing any cloud call.
 */
export function extractIdentityDeterministic(
  message: string,
  current: UserIdentityDossier,
): { nextIdentity: UserIdentityDossier; capturedFields: string[] } {
  const text = message.trim();
  if (!text) return { nextIdentity: current, capturedFields: [] };

  let next: UserIdentityDossier = {
    ...current,
    characterTraits: [...current.characterTraits],
    closeConnections: [...current.closeConnections],
    interestsAndGoals: [...current.interestsAndGoals],
    extraFacts: [...current.extraFacts],
  };
  const captured: string[] = [];

  // Name: "my name is Alex" / "call me Alex" / "I'm Alex" (avoid matching "I'm 20" or "I'm tired")
  const nameMatch = text.match(
    /(?:my name is|call me)\s+([A-Z]?[a-zA-Z]{2,24}(?:\s+[A-Z]?[a-zA-Z]{2,20})?)/i,
  );
  if (nameMatch?.[1]) {
    const val = nameMatch[1].trim();
    if (val.toLowerCase() !== next.fullName.toLowerCase()) {
      next.fullName = val;
      captured.push(`Name: ${val}`);
    }
  }

  // Age: "I am 20" / "I'm 21 years old" / "age 19"
  const ageMatch = text.match(/(?:i\s*am|i'm|age\s*(?:is|:)?)\s*(\d{2})\s*(?:years?\s*old|yrs|yo)?\b/i);
  if (ageMatch?.[1]) {
    const num = Number(ageMatch[1]);
    if (num >= 10 && num <= 100 && next.age !== String(num)) {
      next.age = String(num);
      captured.push(`Age: ${num}`);
    }
  }

  // Height: "5'10", "5 ft 10", "178 cm", "height 175cm"
  const heightMatch = text.match(
    /(?:height(?:\s+is)?\s*|i\s*am\s*|i'm\s*)?(\d'\s*\d{1,2}"?|\d\s*(?:ft|feet)\s*\d{0,2}\s*(?:in|inches)?|\d{3}\s*cm)\b/i,
  );
  if (heightMatch?.[1]) {
    const val = heightMatch[1].replace(/\s+/g, ' ').trim();
    if (next.height !== val) {
      next.height = val;
      captured.push(`Height: ${val}`);
    }
  }

  // Weight: "68 kg", "150 lbs", "weight is 72 kg"
  const weightMatch = text.match(
    /(?:weight(?:\s+is)?\s*|i\s*weigh\s*)?(\d{2,3}(?:\.\d)?\s*(?:kg|kgs|kilograms|lbs|pounds))\b/i,
  );
  if (weightMatch?.[1]) {
    const val = weightMatch[1].trim();
    if (next.weight !== val) {
      next.weight = val;
      captured.push(`Weight: ${val}`);
    }
  }

  // Occupation / Study: "I work as a ...", "I work at ...", "I am a student/developer", "I study ..."
  const occMatch = text.match(
    /(?:i work as (?:an?\s+)?|i work (?:at|for) |my job is |i(?:'m| am) studying |i study |occupation(?:\s+is)?\s*:\s*)([a-zA-Z0-9\s,&-]{3,50}?)(?:[.!?\n]|$)/i,
  );
  const roleFallbackMatch = !occMatch
    ? text.match(
        /(?:i(?:'m| am)\s+an?\s+)([a-zA-Z][a-zA-Z\s-]{2,36}?)(?=\s+(?:who|and|at|in|from|living|based|working|studying)\b|[.!?\n]|$)/i,
      )
    : null;
  const rawOcc = (occMatch?.[1] ?? roleFallbackMatch?.[1] ?? '').trim();
  const NON_OCCUPATION_WORDS = new Set([
    'introvert',
    'extrovert',
    'ambivert',
    'perfectionist',
    'night owl',
    'early bird',
    'overthinker',
    'minimalist',
    'person',
    'human',
    'guy',
    'girl',
    'fan',
  ]);
  if (
    rawOcc.length >= 3 &&
    !NON_OCCUPATION_WORDS.has(rawOcc.toLowerCase()) &&
    next.occupation.toLowerCase() !== rawOcc.toLowerCase()
  ) {
    next.occupation = rawOcc;
    captured.push(`Occupation: ${rawOcc}`);
  }

  // Appearance / Looks: "I look ...", "I wear glasses", "I have curly hair", "my appearance ..."
  const lookMatch = text.match(
    /(?:i wear\s+[^.!?\n]+|i have\s+(?:short|long|curly|straight|black|brown|dark|blonde)\s+hair[^.!?\n]*|i look\s+[^.!?\n]+|my looks?\s+(?:is|are)\s+[^.!?\n]+)/i,
  );
  if (lookMatch?.[0]) {
    const val = lookMatch[0].trim();
    if (!next.appearanceNotes.toLowerCase().includes(val.toLowerCase())) {
      next.appearanceNotes = next.appearanceNotes
        ? `${next.appearanceNotes}; ${val}`
        : val;
      captured.push('Appearance');
    }
  }

  // Character traits: e.g. "I'm calm and disciplined", "I am an introvert", "I'm a bit of a perfectionist"
  const KNOWN_TRAITS = [
    'introvert',
    'extrovert',
    'ambivert',
    'perfectionist',
    'night owl',
    'early bird',
    'calm',
    'curious',
    'creative',
    'analytical',
    'disciplined',
    'overthinker',
    'minimalist',
    'builder',
    'student',
    'ambitious',
    'organized',
    'patient',
  ];
  const selfClauses = text.match(
    /(?:i(?:'m| am)|personality(?:\s+is)?|character(?:\s+is)?|myself(?:\s+as)?)[^.!?\n]*/gi,
  );
  const foundTraits: string[] = [];
  if (selfClauses) {
    const joined = selfClauses.join(' ').toLowerCase();
    for (const trait of KNOWN_TRAITS) {
      if (new RegExp(`\\b${trait}\\b`, 'i').test(joined)) {
        foundTraits.push(trait);
      }
    }
  }
  if (foundTraits.length > 0) {
    const prevLen = next.characterTraits.length;
    next.characterTraits = appendUnique(next.characterTraits, foundTraits);
    if (next.characterTraits.length > prevLen) {
      captured.push(`Character: ${foundTraits.join(', ')}`);
    }
  }

  // Close connections: supports uppercase or lowercase names while skipping common verbs
  const NON_NAMES = new Set(['is', 'was', 'has', 'had', 'who', 'helps', 'works', 'lives', 'likes']);
  const connRegex =
    /(?:\b[Mm]y\s+(best friend|close friend|friend|mom|mother|dad|father|brother|sister|sibling|partner|girlfriend|boyfriend|wife|husband|mentor|cousin)\s+(?:(?:is|named)\s+)?([a-zA-Z]{2,20}))/g;
  for (const m of text.matchAll(connRegex)) {
    const relation = m[1].trim();
    const rawName = m[2].trim();
    if (NON_NAMES.has(rawName.toLowerCase())) continue;
    const name = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    const before = next.closeConnections.length;
    next.closeConnections = appendUniqueConnection(next.closeConnections, name, relation);
    if (next.closeConnections.length > before) {
      captured.push(`Connection: ${name} (${relation})`);
    }
  }

  // Location & lifestyle/schedule habits -> extraFacts
  const factPatterns = [
    /(?:(?:i\s+)?(?:live|living)\s+in|i(?:'m| am)\s+from|based\s+in)\s+([a-zA-Z\s,]{2,36}?)(?=\s+(?:and|who|with|where)\b|[.!?\n]|$)/i,
    /(?:i usually|i prefer|i always|i hate|i wake up|i sleep)\s+([^.!?\n]{4,60})/i,
  ];
  for (const pat of factPatterns) {
    const fm = text.match(pat);
    if (fm?.[0]) {
      const fact = fm[0].trim();
      const before = next.extraFacts.length;
      next.extraFacts = appendUnique(next.extraFacts, [fact]);
      if (next.extraFacts.length > before) {
        captured.push('Personal note');
      }
    }
  }

  // Interests / Hobbies / Goals: "I love ...", "my goal is ...", "I'm passionate about ..."
  const goalMatch = text.match(
    /(?:my (?:main )?goal is (?:to\s+)?|i(?:'m| am) passionate about |my hobbies? (?:is|are) )([^.!?\n]{3,60})/i,
  );
  if (goalMatch?.[1]) {
    const val = goalMatch[1].trim();
    const before = next.interestsAndGoals.length;
    next.interestsAndGoals = appendUnique(next.interestsAndGoals, [val]);
    if (next.interestsAndGoals.length > before) {
      captured.push(`Goal/Interest: ${val}`);
    }
  }

  if (captured.length > 0) {
    next.lastUpdatedAt = new Date().toISOString();
  }

  return { nextIdentity: next, capturedFields: captured };
}

/**
 * Optionally runs a fast structured LLM extraction when Local AI (qwen2.5:3b) / Gemini / API is active
 * for subtle details regex wouldn't catch (e.g., character nuances, indirect connections).
 */
export async function extractIdentityWithActiveAi(
  message: string,
  current: UserIdentityDossier,
): Promise<{ nextIdentity: UserIdentityDossier; capturedFields: string[] }> {
  const det = extractIdentityDeterministic(message, current);
  const cfg = loadAiProviderConfig();

  // Only invoke LLM extractor if message likely shares personal info and an external/local LLM is active
  const seemsPersonal =
    /(i am|i'm|my |me |age|height|weight|tall|kg|lbs|work|study|friend|mom|dad|sister|brother|look|hair|glasses|personality|character|hobby|love|goal)/i.test(
      message,
    );
  if (!seemsPersonal || cfg.provider === 'local_builtin') {
    return det;
  }

  try {
    const res = await invokeConfiguredAiProvider({
      systemInstruction:
        'Extract ONLY explicitly stated personal facts from the user message as compact JSON. Omit unknown fields. Never guess or invent facts. Schema: {"fullName"?:string,"age"?:string,"height"?:string,"weight"?:string,"occupation"?:string,"appearanceNotes"?:string,"characterTraits"?:string[],"connections"?:[{"name":string,"relation":string}],"interestsAndGoals"?:string[],"extraFacts"?:string[]}. Output ONLY JSON or {}.',
      userPrompt: message,
      contextJson: { currentProfile: det.nextIdentity },
      config: cfg,
    });

    if (!res.text) return det;
    const jsonMatch = res.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return det;

    const parsed = JSON.parse(jsonMatch[0]) as {
      fullName?: string;
      age?: string;
      height?: string;
      weight?: string;
      occupation?: string;
      appearanceNotes?: string;
      characterTraits?: string[];
      connections?: { name: string; relation: string }[];
      interestsAndGoals?: string[];
      extraFacts?: string[];
    };

    const merged = { ...det.nextIdentity };
    const extraCaptured = [...det.capturedFields];

    if (parsed.fullName && !merged.fullName) {
      merged.fullName = parsed.fullName;
      extraCaptured.push(`Name: ${parsed.fullName}`);
    }
    if (parsed.age && !merged.age) {
      merged.age = String(parsed.age);
      extraCaptured.push(`Age: ${parsed.age}`);
    }
    if (parsed.height && !merged.height) {
      merged.height = parsed.height;
      extraCaptured.push(`Height: ${parsed.height}`);
    }
    if (parsed.weight && !merged.weight) {
      merged.weight = parsed.weight;
      extraCaptured.push(`Weight: ${parsed.weight}`);
    }
    if (parsed.occupation && !merged.occupation) {
      merged.occupation = parsed.occupation;
      extraCaptured.push(`Occupation: ${parsed.occupation}`);
    }
    if (parsed.appearanceNotes && !merged.appearanceNotes.includes(parsed.appearanceNotes)) {
      merged.appearanceNotes = merged.appearanceNotes
        ? `${merged.appearanceNotes}; ${parsed.appearanceNotes}`
        : parsed.appearanceNotes;
      extraCaptured.push('Appearance');
    }
    if (Array.isArray(parsed.characterTraits) && parsed.characterTraits.length > 0) {
      const before = merged.characterTraits.length;
      merged.characterTraits = appendUnique(merged.characterTraits, parsed.characterTraits);
      if (merged.characterTraits.length > before) extraCaptured.push('Character traits');
    }
    if (Array.isArray(parsed.connections)) {
      for (const c of parsed.connections) {
        if (c?.name) {
          const before = merged.closeConnections.length;
          merged.closeConnections = appendUniqueConnection(
            merged.closeConnections,
            c.name,
            c.relation || 'Connection',
          );
          if (merged.closeConnections.length > before) {
            extraCaptured.push(`Connection: ${c.name}`);
          }
        }
      }
    }
    if (Array.isArray(parsed.interestsAndGoals) && parsed.interestsAndGoals.length > 0) {
      merged.interestsAndGoals = appendUnique(merged.interestsAndGoals, parsed.interestsAndGoals);
    }
    if (Array.isArray(parsed.extraFacts) && parsed.extraFacts.length > 0) {
      merged.extraFacts = appendUnique(merged.extraFacts, parsed.extraFacts);
    }

    if (extraCaptured.length > 0) {
      merged.lastUpdatedAt = new Date().toISOString();
    }
    return { nextIdentity: merged, capturedFields: extraCaptured };
  } catch {
    return det;
  }
}
