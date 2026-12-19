import { createEmptyCard, fsrs, Rating, State, type Card } from "ts-fsrs";
import {
  createId,
  type ReviewFrequency,
  type Grade,
  type Memory,
  type ReviewRating,
  type VocabWord,
  type ReviewLogItem
} from "@/types/vocab";
import { addDaysToDateKey, toDateKey } from "./date";

export const retention = { low: 88, medium: 90, high: 93 } as const;
const schedulerFor = (level: ReviewFrequency) => fsrs({
  request_retention: retention[level] / 100,
  enable_fuzz: false,
  learning_steps: ["2m"],
  relearning_steps: ["5m"]
});
const schedulers = {
  low: schedulerFor("low"),
  medium: schedulerFor("medium"),
  high: schedulerFor("high")
};
const grades = { again: Rating.Again, hard: Rating.Hard, good: Rating.Good, easy: Rating.Easy } as const;
export const gradeLabels = { again: "忘记", hard: "模糊", good: "记得", easy: "轻松" };
export const choices = Object.keys(grades) as Grade[];

export function serializeCard(card: Card): Memory {
  return { ...card, due: card.due.toISOString(), last_review: card.last_review?.toISOString() };
}

function getCard(word: VocabWord, now: Date): Card {
  const m = word.memory;
  if (!m) return createEmptyCard(now);
  return { ...m, due: new Date(m.due), last_review: m.last_review ? new Date(m.last_review) : undefined };
}

export function forecast(word: VocabWord, now: Date, frequency: ReviewFrequency = "medium") {
  const outcomes = schedulers[frequency].repeat(getCard(word, now), now);
  return (grade: Grade) => {
    const card = outcomes[grades[grade]].card;
    const days = card.scheduled_days;
    // Long intervals follow local calendar days. Minute steps stay exact across midnight.
    const due = days ? new Date(addDaysToDateKey(days, now) + "T00:00:00") : card.due;
    const label = days ? days + " 天" : Math.max(1, Math.round((+due - +now) / 60000)) + " 分钟";
    return { memory: serializeCard({ ...card, due }), label };
  };
}

export function review(word: VocabWord, rating: ReviewRating, now: Date, frequency?: ReviewFrequency) {
  const date = toDateKey(now);
  const updated: VocabWord = {
    ...word,
    lastStudiedAt: date,
    firstLearnedAt: word.firstLearnedAt || date,
    mastered: rating === "mastered",
    memory: rating === "mastered" ? word.memory : forecast(word, now, frequency)(rating).memory
  };
  const entry: ReviewLogItem = { id: createId(), wordId: word.id, rating, date, createdAt: now.toISOString() };
  return { updated, entry };
}

export function statusOf(word: VocabWord) {
  if (word.mastered) return "已掌握";
  if (!word.memory) return "新词";
  return word.memory.state === State.Review ? "复习" : "巩固";
}

export function dueTime(word: VocabWord) {
  if (word.mastered) return Infinity;
  if (word.memory) return Date.parse(word.memory.due);
  return word.planDate ? Date.parse(word.planDate + "T00:00:00") : 0;
}

export function dailyPlan(words: VocabWord[], limit: number, now: Date) {
  const today = toDateKey(now);
  const tomorrow = +new Date(addDaysToDateKey(1, now) + "T00:00:00");
  const due: VocabWord[] = [],
    fresh: VocabWord[] = [];
  let started = 0,
    done = 0,
    waiting = 0,
    learned = 0,
    next = Infinity;
  for (const word of words) {
    if (word.firstLearnedAt === today) started++;
    if (word.firstLearnedAt) learned++;
    const time = dueTime(word);
    if (word.mastered || time >= tomorrow) {
      if (word.lastStudiedAt === today) done++;
      if (word.memory || limit > 0) next = Math.min(next, time);
    } else if (time > +now) {
      waiting++;
      next = Math.min(next, time);
    } else if (word.memory) due.push(word);
    else fresh.push(word);
  }
  due.sort((a, b) => dueTime(a) - dueTime(b));
  if (limit > 0 && fresh.length > Math.max(0, limit - started)) next = Math.min(next, tomorrow);
  const newWords = fresh.slice(0, Math.max(0, limit - started));
  const queue = due.concat(newWords);
  const total = queue.length + waiting + done;
  // Extra groups are opt-in. Keep them out of the daily goal and review queue.
  const learnable = limit > 0 && started >= limit ? fresh : newWords;
  return { learnable, queue, done, total, learned, waiting, next, due: due.length, fresh: newWords.length };
}

export type Plan = ReturnType<typeof dailyPlan>;

export function streak(log: ReviewLogItem[], now: Date) {
  const days = new Set(log.map((entry) => entry.date));
  const offset = days.has(toDateKey(now)) ? 0 : 1;
  let count = 0;
  while (days.has(addDaysToDateKey(-offset - count, now))) count++;
  return count;
}
