import type { VocabState } from "@/types/vocab";
import { addDaysToDateKey, toDateKey } from "./date";
import { streak } from "./review";

export function insights(state: VocabState, now: Date, bookId: string, span: number) {
  const words = state.words.filter((w) => !bookId || w.bookId === bookId);
  const byId = new Map(words.map((w) => [w.id, w]));
  const logs = state.reviewLog.filter((l) => byId.has(l.wordId));
  const dates = Array.from({ length: span }, (_, i) => addDaysToDateKey(i - span + 1, now));
  const points = dates.map((date) => ({
    date,
    fresh: new Set<string>(),
    reviews: new Set<string>(),
    attempts: 0,
    correct: 0,
    seconds: 0,
    timed: false
  }));
  const days = new Map(points.map((day) => [day.date, day]));
  const missed = new Map<string, number>();
  const starts = new Set<string>();
  const ratings = { again: 0, hard: 0, good: 0, easy: 0, mastered: 0 };
  for (const log of logs) {
    ratings[log.rating]++;
    const day = days.get(log.date);
    if (!day) continue;
    const w = byId.get(log.wordId)!;
    const fresh = log.kind ? log.kind === "learn" : w.firstLearnedAt === log.date && !starts.has(w.id);
    if (fresh) starts.add(w.id);
    (fresh ? day.fresh : day.reviews).add(w.id);
    if (log.seconds !== undefined) {
      day.seconds += log.seconds;
      day.timed = true;
    }
    if (log.rating === "mastered") continue;
    day.attempts++;
    if (log.rating === "good" || log.rating === "easy") day.correct++;
    else if (!w.mastered) missed.set(w.id, (missed.get(w.id) ?? 0) + 1);
  }
  const series = points.map((d) => ({
    ...d,
    fresh: d.fresh.size,
    reviews: d.reviews.size,
    count: d.fresh.size + d.reviews.size
  }));
  const total = series.reduce(
    (s, d) => ({
      fresh: s.fresh + d.fresh,
      reviews: s.reviews + d.reviews,
      seconds: s.seconds + d.seconds,
      attempts: s.attempts + d.attempts,
      correct: s.correct + d.correct,
      timed: s.timed || d.timed
    }),
    { fresh: 0, reviews: 0, seconds: 0, attempts: 0, correct: 0, timed: false }
  );
  const tricky = [...missed]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, count]) => ({ word: byId.get(id)!, count }));
  const due = new Map<string, number>();
  let learned = 0,
    mastered = 0;
  for (const word of words) {
    if (word.firstLearnedAt) learned++;
    if (word.mastered) mastered++;
    if (!word.memory || word.mastered) continue;
    const date = toDateKey(new Date(word.memory.due));
    due.set(date, (due.get(date) || 0) + 1);
  }
  const future = Array.from({ length: 7 }, (_, i) => {
    const date = addDaysToDateKey(i + 1, now);
    return { date, count: due.get(date) ?? 0 };
  });
  return {
    series,
    total,
    tricky,
    future,
    ratings,
    logCount: logs.length,
    learned,
    mastered,
    size: words.length,
    streak: streak(logs, now),
    active: new Set(logs.map((l) => l.date)).size
  };
}
export function duration(seconds: number, timed: boolean) {
  if (!timed) return "—";
  if (seconds < 60) return seconds + " 秒";
  return seconds < 3600 ? Math.floor(seconds / 60) + " 分" : (seconds / 3600).toFixed(1) + " 小时";
}
