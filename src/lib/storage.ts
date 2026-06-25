import { createSeedWords } from "@/data/seedWords";
import type { LanguageCode, ReviewLogItem, ReviewRating, StoredVocabState, VocabWord } from "@/types/vocab";
import { toDateKey } from "./date";

const STORAGE_KEY = "catalan-vocab-app-state-v1";

const emptyState: StoredVocabState = {
  words: [],
  reviewLog: []
};

export function createInitialState(): StoredVocabState {
  return {
    words: createSeedWords(),
    reviewLog: []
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
      .split(/[;；|、]/)
      .map((tag) => tag.trim())
      .filter(Boolean);
  }

  return [];
}

export function normalizeWord(rawWord: Partial<VocabWord> & Record<string, unknown>, index = 0): VocabWord {
  const now = new Date().toISOString();
  const word = typeof rawWord.word === "string" ? rawWord.word : "";
  const language = normalizeLanguage(rawWord.language);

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
    planDate: typeof rawWord.planDate === "string" ? rawWord.planDate : "",
    tags: normalizeTags(rawWord.tags),
    easeFactor: typeof rawWord.easeFactor === "number" ? rawWord.easeFactor : 2.5,
    intervalDays: typeof rawWord.intervalDays === "number" ? rawWord.intervalDays : 0,
    repetitions: typeof rawWord.repetitions === "number" ? rawWord.repetitions : 0,
    dueDate: typeof rawWord.dueDate === "string" && rawWord.dueDate ? rawWord.dueDate : toDateKey(),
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
    reviewLog: Array.isArray(rawState.reviewLog) ? rawState.reviewLog : []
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
    saveStoredState(normalizedState);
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

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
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
