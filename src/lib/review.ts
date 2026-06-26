import type { ReviewRating, VocabWord } from "@/types/vocab";
import { addDaysToDateKey, toDateKey } from "./date";

const MIN_EASE_FACTOR = 1.3;
const MAX_EASE_FACTOR = 3.0;
const DEFAULT_EASE_FACTOR = 2.5;

function clampEaseFactor(value: number): number {
  return Math.min(MAX_EASE_FACTOR, Math.max(MIN_EASE_FACTOR, Number(value.toFixed(2))));
}

export function createDefaultMemoryFields() {
  const now = new Date().toISOString();

  return {
    status: "new" as const,
    planDate: toDateKey(),
    firstLearnedAt: null,
    easeFactor: DEFAULT_EASE_FACTOR,
    intervalDays: 0,
    repetitions: 0,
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

  if (rating === "unknown") {
    return {
      ...word,
      status: "learning",
      firstLearnedAt,
      repetitions: 0,
      intervalDays: 0,
      dueDate: today,
      easeFactor: clampEaseFactor(word.easeFactor - 0.2),
      lapses: word.lapses + 1,
      lastReviewedAt: today,
      lastRating: rating,
      updatedAt: now
    };
  }

  if (rating === "fuzzy") {
    return {
      ...word,
      status: word.status === "new" ? "learning" : word.status,
      firstLearnedAt,
      // 模糊时不明显增加连续记住次数，只安排明天再见一次。
      repetitions: word.repetitions,
      intervalDays: 1,
      dueDate: addDaysToDateKey(1),
      easeFactor: clampEaseFactor(word.easeFactor - 0.15),
      lastReviewedAt: today,
      lastRating: rating,
      updatedAt: now
    };
  }

  if (word.status === "new" || word.repetitions <= 0) {
    return {
      ...word,
      status: "learning",
      firstLearnedAt,
      repetitions: 1,
      intervalDays: 1,
      dueDate: addDaysToDateKey(1),
      lastReviewedAt: today,
      lastRating: rating,
      updatedAt: now
    };
  }

  if (word.repetitions === 1) {
    return {
      ...word,
      status: "learning",
      repetitions: 2,
      intervalDays: 3,
      dueDate: addDaysToDateKey(3),
      lastReviewedAt: today,
      lastRating: rating,
      updatedAt: now
    };
  }

  if (word.repetitions === 2) {
    return {
      ...word,
      status: "review",
      repetitions: 3,
      intervalDays: 7,
      dueDate: addDaysToDateKey(7),
      lastReviewedAt: today,
      lastRating: rating,
      updatedAt: now
    };
  }

  const baseIntervalDays = Math.max(word.intervalDays, 7);
  const nextIntervalDays = Math.max(baseIntervalDays + 1, Math.round(baseIntervalDays * word.easeFactor));

  return {
    ...word,
    status: "review",
    repetitions: word.repetitions + 1,
    intervalDays: nextIntervalDays,
    dueDate: addDaysToDateKey(nextIntervalDays),
    easeFactor: clampEaseFactor(word.easeFactor + 0.05),
    lastReviewedAt: today,
    lastRating: rating,
    updatedAt: now
  };
}
