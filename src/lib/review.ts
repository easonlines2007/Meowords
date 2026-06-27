import type { ReviewRating, VocabWord } from "@/types/vocab";
import { addDaysToDateKey, toDateKey } from "./date";

const MIN_EASE_FACTOR = 1.3;
const MAX_EASE_FACTOR = 3.0;
const DEFAULT_EASE_FACTOR = 2.3;

function clampEaseFactor(value: number): number {
  return Math.min(MAX_EASE_FACTOR, Math.max(MIN_EASE_FACTOR, Number(value.toFixed(2))));
}

export function createDefaultMemoryFields() {
  const now = new Date().toISOString();

  return {
    status: "learning" as const,
    planDate: toDateKey(),
    firstLearnedAt: null,
    easeFactor: DEFAULT_EASE_FACTOR,
    interval: 0,
    intervalDays: 0,
    repetitions: 0,
    nextReview: toDateKey(),
    dueDate: toDateKey(),
    lapses: 0,
    lastReviewedAt: null,
    isFavorite: false,
    createdAt: now,
    updatedAt: now
  };
}

export function applyReview(word: VocabWord, rating: ReviewRating): VocabWord {
  const now = new Date().toISOString();
  const today = toDateKey();
  const firstLearnedAt = word.firstLearnedAt ?? today;
  const baseInterval = Math.max(1, word.interval || word.intervalDays || 1);

  if (word.status === "mastered") {
    return word;
  }

  if (rating === "mastered") {
    return markWordMastered(word);
  }

  if (rating === "unknown") {
    const nextReview = addDaysToDateKey(1);
    return {
      ...word,
      status: "learning",
      firstLearnedAt,
      repetitions: 0,
      interval: 1,
      intervalDays: 1,
      nextReview,
      dueDate: nextReview,
      easeFactor: clampEaseFactor(word.easeFactor - 0.2),
      lapses: word.lapses + 1,
      lastReviewedAt: today,
      lastRating: rating,
      updatedAt: now
    };
  }

  if (rating === "fuzzy") {
    const isFirstLearning = !word.firstLearnedAt;
    const nextInterval = isFirstLearning ? 1 : Math.max(1, Math.round(baseInterval * 0.7));
    const nextReview = addDaysToDateKey(1);

    return {
      ...word,
      status: "learning",
      firstLearnedAt,
      // 模糊时降低记忆强度，明天再巩固；间隔只保守缩短，不重新拉长。
      repetitions: word.repetitions,
      interval: nextInterval,
      intervalDays: nextInterval,
      nextReview,
      dueDate: nextReview,
      easeFactor: clampEaseFactor(word.easeFactor - 0.05),
      lastReviewedAt: today,
      lastRating: rating,
      updatedAt: now
    };
  }

  if (!word.firstLearnedAt) {
    const nextInterval = 3;
    const nextReview = addDaysToDateKey(nextInterval);

    return {
      ...word,
      status: "review",
      firstLearnedAt,
      repetitions: 1,
      interval: nextInterval,
      intervalDays: nextInterval,
      nextReview,
      dueDate: nextReview,
      lastReviewedAt: today,
      lastRating: rating,
      updatedAt: now
    };
  }

  const nextInterval = Math.max(baseInterval + 1, Math.round(baseInterval * word.easeFactor));
  const nextReview = addDaysToDateKey(nextInterval);

  return {
    ...word,
    status: "review",
    repetitions: word.repetitions + 1,
    interval: nextInterval,
    intervalDays: nextInterval,
    nextReview,
    dueDate: nextReview,
    easeFactor: clampEaseFactor(word.easeFactor + 0.05),
    lastReviewedAt: today,
    lastRating: rating,
    updatedAt: now
  };
}

export function markWordMastered(word: VocabWord): VocabWord {
  const now = new Date().toISOString();
  const today = toDateKey();

  return {
    ...word,
    status: "mastered",
    firstLearnedAt: word.firstLearnedAt ?? today,
    nextReview: null,
    dueDate: null,
    lastReviewedAt: today,
    lastRating: "mastered",
    updatedAt: now
  };
}
