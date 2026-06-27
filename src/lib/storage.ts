import { createSeedWords } from "@/data/seedWords";
import type { LanguageCode, ReviewLogItem, ReviewRating, StoredVocabState, VocabWord, WordStatus } from "@/types/vocab";
import { toDateKey } from "./date";

const STORAGE_KEY = "catalan-vocab-app-state-v1";

const emptyState: StoredVocabState = {
  words: [],
  reviewLog: [],
  settings: {
    dailyNewLimit: 40,
    dailyNewQueueDate: null,
    dailyNewQueueIds: []
  }
};

export function createInitialState(): StoredVocabState {
  return {
    words: createSeedWords(),
    reviewLog: [],
    settings: {
      dailyNewLimit: 40,
      dailyNewQueueDate: null,
      dailyNewQueueIds: []
    }
  };
}

function normalizeLanguage(language: unknown): LanguageCode {
  if (language === "es-ES") {
    return "es-ES";
  }

  if (language === "ca") {
    return "ca";
  }

  return "ca-ES";
}

function normalizeTags(tags: unknown): string[] {
  if (Array.isArray(tags)) {
    return tags.map((tag) => String(tag).trim()).filter(Boolean);
  }

  if (typeof tags === "string") {
    return tags
      .split(/[,，;；|、]/)
      .map((tag) => tag.trim())
      .filter(Boolean);
  }

  return [];
}

function normalizeDate(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed || null;
}

function normalizeStatus(value: unknown, repetitions: number): WordStatus {
  if (value === "learning" || value === "review" || value === "mastered") {
    return value;
  }

  if (value === "new") {
    return "learning";
  }

  if (repetitions >= 3) {
    return "review";
  }

  return "learning";
}

function normalizeDailyNewLimit(value: unknown): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return 40;
  }

  return Math.min(200, Math.max(1, Math.round(value)));
}

function normalizeNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => String(item).trim()).filter(Boolean);
}

export function normalizeWord(rawWord: Partial<VocabWord> & Record<string, unknown>, index = 0): VocabWord {
  const now = new Date().toISOString();
  const rawRecord = rawWord as Record<string, unknown>;
  const word = typeof rawWord.word === "string" ? rawWord.word : "";
  const language = normalizeLanguage(rawWord.language);
  const firstLearnedAt = normalizeDate(rawWord.firstLearnedAt);
  const rawStatusValue = rawRecord.status;
  const rawStatus = typeof rawStatusValue === "string" ? rawStatusValue : "";
  const hasExplicitStatus =
    rawStatus === "new" || rawStatus === "learning" || rawStatus === "review" || rawStatus === "mastered";
  const rawPlanDate = normalizeDate(rawWord.planDate);
  const rawDueDate = normalizeDate(rawWord.dueDate);
  const rawNextReview = normalizeDate(rawWord.nextReview);
  const repetitions = typeof rawWord.repetitions === "number" ? rawWord.repetitions : 0;
  const shouldResetUnlearnedSchedule = Boolean(
    rawPlanDate &&
      (!hasExplicitStatus ||
        ((rawStatus === "new" || rawStatus === "learning") && !firstLearnedAt && repetitions <= 0))
  );
  const status = normalizeStatus(rawWord.status, repetitions);
  const planDate = rawPlanDate;
  const scheduledReviewDate = shouldResetUnlearnedSchedule ? rawPlanDate : rawNextReview || rawDueDate;
  const dueDate = status === "mastered" ? null : scheduledReviewDate;
  const nextReview = status === "mastered" ? null : scheduledReviewDate;
  const migratedRepetitions = shouldResetUnlearnedSchedule ? 0 : repetitions;
  const legacyInterval = normalizeNumber(rawWord.intervalDays, 0);
  const migratedInterval = shouldResetUnlearnedSchedule ? 0 : normalizeNumber(rawWord.interval, legacyInterval);
  const migratedEaseFactor = shouldResetUnlearnedSchedule ? 2.3 : normalizeNumber(rawWord.easeFactor, 2.3);

  return {
    id: typeof rawWord.id === "string" && rawWord.id ? rawWord.id : `normalized-${index}-${now}`,
    language,
    word,
    pronunciationHint:
      typeof rawWord.pronunciationHint === "string" && rawWord.pronunciationHint
        ? rawWord.pronunciationHint
        : word,
    zhMeaning: typeof rawWord.zhMeaning === "string" ? rawWord.zhMeaning : "",
    esMeaning:
      typeof rawWord.esMeaning === "string"
        ? rawWord.esMeaning
        : typeof rawWord.spanishMeaning === "string"
          ? rawWord.spanishMeaning
          : "",
    enMeaning:
      typeof rawWord.enMeaning === "string"
        ? rawWord.enMeaning
        : typeof rawWord.englishMeaning === "string"
          ? rawWord.englishMeaning
          : "",
    example: typeof rawWord.example === "string" ? rawWord.example : "",
    exampleZh: typeof rawWord.exampleZh === "string" ? rawWord.exampleZh : "",
    notes: typeof rawWord.notes === "string" ? rawWord.notes : "",
    theme: typeof rawWord.theme === "string" ? rawWord.theme : "",
    studyDay: typeof rawWord.studyDay === "string" ? rawWord.studyDay : "",
    status,
    planDate,
    firstLearnedAt,
    dueDate,
    nextReview,
    lapses: typeof rawWord.lapses === "number" ? rawWord.lapses : 0,
    lastReviewedAt: normalizeDate(rawWord.lastReviewedAt),
    tags: normalizeTags(rawWord.tags),
    easeFactor: migratedEaseFactor,
    interval: migratedInterval,
    intervalDays: migratedInterval,
    repetitions: migratedRepetitions,
    isFavorite: Boolean(rawWord.isFavorite),
    createdAt: typeof rawWord.createdAt === "string" ? rawWord.createdAt : now,
    updatedAt: typeof rawWord.updatedAt === "string" ? rawWord.updatedAt : now,
    lastRating: rawWord.lastRating === "known" || rawWord.lastRating === "fuzzy" || rawWord.lastRating === "unknown" ? rawWord.lastRating : undefined
  };
}

export function normalizeState(rawState: Partial<StoredVocabState>): StoredVocabState {
  const words = Array.isArray(rawState.words)
    ? rawState.words
        .map((word, index) => normalizeWord(word as Partial<VocabWord> & Record<string, unknown>, index))
        .filter((word) => word.word && word.zhMeaning)
    : [];

  return {
    words,
    reviewLog: Array.isArray(rawState.reviewLog) ? rawState.reviewLog : [],
    settings: {
      dailyNewLimit: normalizeDailyNewLimit(rawState.settings?.dailyNewLimit),
      dailyNewQueueDate: normalizeDate(rawState.settings?.dailyNewQueueDate),
      dailyNewQueueIds: normalizeStringArray(rawState.settings?.dailyNewQueueIds)
    }
  };
}

export function loadStoredState(): StoredVocabState {
  if (typeof window === "undefined") {
    return emptyState;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const initialState = createInitialState();
    saveStoredState(initialState);
    return initialState;
  }

  try {
    const parsed = JSON.parse(raw) as StoredVocabState;
    const normalizedState = normalizeState(parsed);
    const normalizedSerialized = JSON.stringify(normalizedState);
    if (raw !== normalizedSerialized) {
      window.localStorage.setItem(STORAGE_KEY, normalizedSerialized);
    }
    return normalizedState;
  } catch {
    const initialState = createInitialState();
    saveStoredState(initialState);
    return initialState;
  }
}

export function saveStoredState(state: StoredVocabState): void {
  if (typeof window === "undefined") {
    return;
  }

  const serializedState = JSON.stringify(normalizeState(state));
  if (window.localStorage.getItem(STORAGE_KEY) !== serializedState) {
    window.localStorage.setItem(STORAGE_KEY, serializedState);
  }
}

export function createReviewLogItem(wordId: string, rating: ReviewRating): ReviewLogItem {
  const now = new Date().toISOString();

  return {
    id: `${wordId}-${rating}-${now}`,
    wordId,
    rating,
    date: toDateKey(),
    createdAt: now
  };
}

export function exportState(state: StoredVocabState): string {
  return JSON.stringify(state, null, 2);
}

export function importState(raw: string): StoredVocabState {
  const parsed = JSON.parse(raw) as StoredVocabState;

  if (!Array.isArray(parsed.words) || !Array.isArray(parsed.reviewLog)) {
    throw new Error("文件格式不正确");
  }

  const normalizedState = normalizeState(parsed);

  normalizedState.words.forEach((word: VocabWord) => {
    if (!word.id || !word.word || !word.language || !word.zhMeaning) {
      throw new Error("词库里有缺少必要字段的单词");
    }
  });

  return normalizedState;
}
