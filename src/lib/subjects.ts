/**
 * Canonical subject catalog shared by every subject selector and display.
 *
 * Rules:
 * - `key` is the value stored in the database and shown by default.
 * - Legacy values (Maths, Math, "General science", Amharic spellings …) stay readable through
 *   the explicit alias map; nothing is rewritten destructively.
 * - Amharic labels live in `src/lib/i18n-am.ts`, keyed by the English `key`, so `<T>`/`t()`
 *   translate them like any other UI string.
 */
export type Subject = {
  key: string;
  /** Accepted spellings that normalize to `key`. */
  aliases: string[];
};

export const SUBJECTS: Subject[] = [
  { key: "Mathematics", aliases: ["Maths", "Math", "Mathematics ", "ሒሳብ", "ሂሳብ"] },
  { key: "Physics", aliases: ["ፊዚክስ"] },
  { key: "Chemistry", aliases: ["ኬሚስትሪ"] },
  { key: "Biology", aliases: ["ባዮሎጂ"] },
  { key: "English", aliases: ["English Language", "English language", "እንግሊዝኛ"] },
  { key: "Amharic", aliases: ["Amharic Language", "Amharic language", "አማርኛ"] },
  { key: "General Science", aliases: ["General science", "Science", "አጠቃላይ ሳይንስ"] },
  { key: "Environmental Science", aliases: ["Environmental science", "አካባቢ ሳይንስ"] },
  { key: "Social Studies", aliases: ["Social studies", "ማህበራዊ ጥናቶች"] },
  { key: "Geography", aliases: ["ጂዮግራፊ"] },
  { key: "History", aliases: ["ታሪክ"] },
  { key: "Economics", aliases: ["ኢኮኖሚክስ"] },
  { key: "Civics", aliases: ["Civic Education", "Civic education", "ግብረ ገብ"] },
  { key: "Citizenship", aliases: ["Citizenship Education", "Citizenship education", "ዜግነት"] },
];

export const SUBJECT_KEYS: string[] = SUBJECTS.map((subject) => subject.key);

function normalize(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

const ALIAS_TO_KEY = new Map<string, string>();
for (const subject of SUBJECTS) {
  ALIAS_TO_KEY.set(normalize(subject.key), subject.key);
  for (const alias of subject.aliases) ALIAS_TO_KEY.set(normalize(alias), subject.key);
}

/**
 * Maps a stored or typed subject to its canonical key. Unknown values are returned trimmed and
 * unchanged so historic records never lose information.
 */
export function canonicalSubject(value: string): string {
  const trimmed = value.trim().replace(/\s+/g, " ");
  return ALIAS_TO_KEY.get(normalize(trimmed)) ?? trimmed;
}

/** Canonicalizes and de-duplicates a subject list, keeping the first-seen order. */
export function canonicalSubjects(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const canonical = canonicalSubject(value);
    if (!canonical || seen.has(canonical)) continue;
    seen.add(canonical);
    result.push(canonical);
  }
  return result;
}

/** True when `value` (a stored subject) is the same subject as `selected`. */
export function isSameSubject(value: string, selected: string): boolean {
  return canonicalSubject(value) === canonicalSubject(selected);
}

/** True when any stored subject matches the selected filter, honouring legacy aliases. */
export function hasSubject(values: readonly string[], selected: string): boolean {
  return values.some((value) => isSameSubject(value, selected));
}
