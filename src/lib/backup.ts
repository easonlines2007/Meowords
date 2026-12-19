import { normalizeLanguage } from "./language";
import { z } from "zod";
import { createEmptyCard, State } from "ts-fsrs";
import { createSeedWords } from "@/data/seedWords";
import {
  frequencies,
  emptyFields,
  newWord,
  splitTags,
  STARTER,
  DEFAULT_LIMIT,
  type VocabState,
  type ReviewRating
} from "@/types/vocab";
import { defaultSpeechSettings } from "./speech";
import { serializeCard } from "./review";
import { parseDate, toDateKey } from "./date";

const id = z.string().trim().min(1);
const day = z.iso.date();
const count = z.int().nonnegative();
const limit = z.int().min(0).max(200);
const speech = z.object({
  catalanVoiceURI: z.string(),
  catalanVoiceName: z.string(),
  catalanVoiceLang: z.string(),
  useOna: z.boolean().optional(),
  rate: z.number().min(0.5).max(1.5),
  allowCatalanFallback: z.boolean(),
  voiceByLanguage: z.record(z.string(), z.string()).optional(),
  autoSpeak: z.boolean()
});
const fields = z.object({
  word: id,
  zhMeaning: id,
  pronunciationHint: z.string(),
  esMeaning: z.string(),
  enMeaning: z.string(),
  example: z.string(),
  exampleZh: z.string(),
  notes: z.string(),
  theme: z.string(),
  studyDay: z.string()
});
const logFields = z.object({ id, wordId: id, date: day, createdAt: z.iso.datetime({ offset: true }) });
const current = z.object({
  version: z.literal(2),
  books: z.array(z.object({ id, name: id, limit })).min(1),
  activeId: id,
  reviewFrequency: z.enum(frequencies).optional(),
  checkins: z.array(day).optional(),
  speech,
  words: z.array(
    fields.extend({
      id,
      bookId: id,
      language: z
        .string()
        .refine((v) => !!normalizeLanguage(v))
        .transform((v) => normalizeLanguage(v)!),
      tags: z.array(z.string()),
      planDate: day.nullable(),
      isFavorite: z.boolean(),
      mastered: z.boolean(),
      firstLearnedAt: day.nullable(),
      lastStudiedAt: day.nullable(),
      memory: z
        .object({
          due: z.iso.datetime(),
          last_review: z.iso.datetime(),
          reps: count,
          lapses: count,
          scheduled_days: count,
          state: z.union([z.literal(1), z.literal(2), z.literal(3)]),
          learning_steps: count,
          stability: z.number().positive(),
          difficulty: z.number().min(1).max(10)
        })
        .nullable()
    })
  ),
  reviewLog: z.array(
    logFields.extend({
      seconds: count.optional(),
      kind: z.enum(["learn", "review"]).optional(),
      rating: z.enum(["again", "hard", "good", "easy", "mastered"])
    })
  )
});

const legacyDay = z.preprocess((value) => {
  if (typeof value !== "string") return value;
  const text = value.trim();
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}T/.test(text) && Number.isFinite(Date.parse(text))) return toDateKey(new Date(text));
  return parseDate(text) ?? text;
}, day.nullish());

const legacy = z.object({
  version: z.literal(1).optional(),
  words: z.array(
    fields.partial().extend({
      id,
      word: id,
      zhMeaning: id,
      language: z.enum(["ca", "ca-ES", "es-ES"]).optional(),
      spanishMeaning: z.string().optional(),
      englishMeaning: z.string().optional(),
      status: z.enum(["new", "learning", "review", "mastered"]).optional(),
      tags: z.union([z.string(), z.array(z.string())]).optional(),
      isFavorite: z.boolean().optional(),
      firstLearnedAt: legacyDay,
      lastReviewedAt: legacyDay,
      planDate: legacyDay,
      dueDate: legacyDay,
      nextReview: legacyDay,
      interval: count.optional(),
      intervalDays: count.optional(),
      repetitions: count.optional(),
      lapses: count.optional()
    })
  ),
  settings: z.object({ dailyNewLimit: limit.optional() }).optional(),
  reviewLog: z.array(logFields.extend({ rating: z.enum(["known", "fuzzy", "unknown", "mastered"]) }))
});
const legacyRating: Record<string, ReviewRating> = {
  known: "good",
  fuzzy: "hard",
  unknown: "again",
  mastered: "mastered"
};

export function initialState(): VocabState {
  return {
    version: 2,
    activeId: STARTER,
    speech: defaultSpeechSettings,
    books: [{ id: STARTER, name: "加泰语常用词", limit: DEFAULT_LIMIT }],
    words: createSeedWords(),
    reviewLog: []
  };
}

function migrate(raw: unknown, oldSpeech: unknown): VocabState {
  const data = legacy.parse(raw);
  const settings = speech.partial().safeParse(oldSpeech);
  const bookId = "legacy";
  const words = data.words.map((item) => {
    const word = newWord(
      {
        ...emptyFields,
        ...item,
        language: item.language === "es-ES" ? "es-ES" : "ca-ES",
        esMeaning: item.esMeaning ?? item.spanishMeaning ?? "",
        enMeaning: item.enMeaning ?? item.englishMeaning ?? "",
        tags: typeof item.tags === "string" ? splitTags(item.tags) : (item.tags ?? []),
        planDate: item.planDate || item.nextReview || item.dueDate || null
      },
      bookId,
      item.id
    );
    word.isFavorite = !!item.isFavorite;
    word.mastered = item.status === "mastered";
    word.firstLearnedAt = item.firstLearnedAt ?? item.lastReviewedAt ?? null;
    word.lastStudiedAt = item.lastReviewedAt ?? word.firstLearnedAt;
    // Preserve the actual due date. Old intervals only initialize the memory estimate.
    if (word.firstLearnedAt || item.status === "review" || item.repetitions) {
      const due = item.nextReview || item.dueDate || toDateKey();
      const last = word.lastStudiedAt || due;
      const interval = item.interval ?? item.intervalDays ?? 1;
      word.firstLearnedAt ||= last;
      word.memory = serializeCard({
        ...createEmptyCard(new Date(due + "T00:00:00")),
        last_review: new Date(last + "T00:00:00"),
        stability: Math.max(1, interval),
        difficulty: 5,
        scheduled_days: interval,
        state: State.Review,
        reps: Math.max(1, item.repetitions || 0),
        lapses: item.lapses || 0
      });
    }
    return word;
  });
  return {
    version: 2,
    activeId: bookId,
    books: [{ id: bookId, name: "我的原词库", limit: data.settings?.dailyNewLimit ?? 40 }],
    speech: { ...defaultSpeechSettings, ...(settings.success ? settings.data : {}) },
    reviewLog: data.reviewLog.map((entry) => ({ ...entry, rating: legacyRating[entry.rating] })),
    words
  };
}

export function readBackup(raw: string, oldSpeech?: unknown): VocabState {
  const value = JSON.parse(raw);
  const state: VocabState = current.parse(value?.version === 2 ? value : migrate(value, oldSpeech));
  const bookIds = new Set(state.books.map((book) => book.id));
  const wordIds = new Set(state.words.map((word) => word.id));
  if (
    !bookIds.has(state.activeId) ||
    bookIds.size !== state.books.length ||
    wordIds.size !== state.words.length ||
    new Set(state.reviewLog.map((item) => item.id)).size !== state.reviewLog.length ||
    state.words.some((word) => !bookIds.has(word.bookId)) ||
    state.reviewLog.some((entry) => !wordIds.has(entry.wordId))
  )
    throw new Error("备份中存在重复编号或缺失的关联记录");
  return state;
}
