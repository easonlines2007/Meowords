import type { ReviewRating, VocabWord } from "@/types/vocab";
import { addDaysToDateKey, toDateKey } from "./date";

const MIN_EASE_FACTOR = 1.3;
const MAX_EASE_FACTOR = 3.2;
const DEFAULT_EASE_FACTOR = 2.5;

function clampEaseFactor(value: number): number {
  return Math.min(MAX_EASE_FACTOR, Math.max(MIN_EASE_FACTOR, Number(value.toFixed(2))));
}

export function createDefaultMemoryFields() {
  const now = new Date().toISOString();

  return {
    easeFactor: DEFAULT_EASE_FACTOR,
    intervalDays: 0,
    repetitions: 0,
    dueDate: toDateKey(),
    isFavorite: false,
    createdAt: now,
    updatedAt: now
  };
}

export function applyReview(word: VocabWord, rating: ReviewRating): VocabWord {
  const now = new Date().toISOString();

  if (rating === "unknown") {
    return {
      ...word,
      repetitions: 0,
      intervalDays: 0,
      dueDate: toDateKey(),
      easeFactor: clampEaseFactor(word.easeFactor - 0.2),
      lastRating: rating,
      updatedAt: now
    };
  }

  if (rating === "fuzzy") {
    return {
      ...word,
      // 模糊时不明显增加连续记住次数，只安排明天再见一次。
      repetitions: word.repetitions,
      intervalDays: 1,
      dueDate: addDaysToDateKey(1),
      easeFactor: clampEaseFactor(word.easeFactor - 0.15),
      lastRating: rating,
      updatedAt: now
    };
  }

  const nextRepetitions = word.repetitions + 1;
  const nextEaseFactor = clampEaseFactor(word.easeFactor + 0.05);
  let nextIntervalDays: number;

  // 简化版 SM-2：前两次给固定短间隔，之后用当前间隔和难度系数逐步拉长。
  if (nextRepetitions === 1) {
    nextIntervalDays = 1;
  } else if (nextRepetitions === 2) {
    nextIntervalDays = 3;
  } else {
    nextIntervalDays = Math.max(4, Math.round(word.intervalDays * nextEaseFactor));
  }

  return {
    ...word,
    repetitions: nextRepetitions,
    intervalDays: nextIntervalDays,
    dueDate: addDaysToDateKey(nextIntervalDays),
    easeFactor: nextEaseFactor,
    lastRating: rating,
    updatedAt: now
  };
}
