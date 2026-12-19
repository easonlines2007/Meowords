import type { ReviewRating, VocabWord } from "@/types/vocab";
import { toDateKey } from "./date";
import type { Plan } from "./review";

export type Mode = "learn" | "review" | "practice";
export const modeNames = { learn: "学习新词", review: "到期复习", practice: "自由练习" };
export type Phase = "choice" | "context" | "recall" | "review";
export interface Prompt {
  id: string;
  phase: Phase;
  missed: boolean;
  seconds?: number;
}
export interface Result {
  id: string;
  rating: ReviewRating;
}
export interface Round {
  pending: Prompt[];
  results: Result[];
}
export const groupSize = 10;

export function candidates(mode: Mode, plan: Plan, words: VocabWord[]) {
  if (mode === "practice") return words.filter((w) => !w.mastered);
  return mode === "learn" ? plan.learnable : plan.queue.slice(0, plan.due);
}

function shuffle<T>(values: T[]) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

export function alternatives(word: VocabWord, words: VocabWord[]) {
  const options = new Map([[word.zhMeaning, word]]);
  const target = word.word.toLowerCase();
  // Draw without replacement using a sparse Fisher-Yates shuffle.
  const swaps = new Map<number, number>();
  for (let remaining = words.length; remaining > 0; remaining--) {
    const index = Math.floor(Math.random() * remaining);
    const w = words[swaps.get(index) ?? index];
    swaps.set(index, swaps.get(remaining - 1) ?? remaining - 1);
    if (w.language !== word.language || w.word.toLowerCase() === target) continue;
    if (!options.has(w.zhMeaning)) options.set(w.zhMeaning, w);
    if (options.size === 4) break;
  }
  return shuffle([...options.values()]);
}

export function begin(mode: Mode, available: VocabWord[], pool: VocabWord[]): Round {
  const selected = (mode === "practice" ? shuffle([...available]) : available).slice(0, groupSize);
  const pending = selected.map((word): Prompt => {
    const choose =
      mode === "learn" &&
      pool.some(
        (w) =>
          w.language === word.language &&
          w.zhMeaning !== word.zhMeaning &&
          w.word.toLowerCase() !== word.word.toLowerCase()
      );
    return {
      id: word.id,
      phase: mode !== "learn" ? "review" : choose ? "choice" : word.example ? "context" : "recall",
      missed: false
    };
  });
  return { pending, results: [] };
}

// Each new word is seen with progressively fewer cues. Only its last judgement changes FSRS.
export function advance(round: Round, word: VocabWord, answer: ReviewRating, seconds = 0): Round {
  const [prompt, ...pending] = round.pending;
  const missed = prompt.missed || answer === "again" || answer === "hard";
  if (answer !== "mastered" && (prompt.phase === "choice" || prompt.phase === "context")) {
    const phase = prompt.phase === "choice" && word.example ? "context" : "recall";
    pending.splice(Math.min(3, pending.length), 0, {
      id: word.id,
      phase,
      missed,
      seconds: (prompt.seconds ?? 0) + seconds
    });
    return { pending, results: round.results };
  }
  const rating = answer === "good" && missed ? "hard" : answer;
  return { pending, results: [...round.results, { id: word.id, rating }] };
}

export function matchesSpelling(input: string, expected: string, lang?: string) {
  const normalize = (text: string) =>
    text.normalize("NFC").trim().toLocaleLowerCase(lang).replace(/[’‘]/g, "'").replace(/\s+/g, " ");
  const typed = Array.from(normalize(input));
  const target = Array.from(normalize(expected));
  return typed.length === target.length && target.every((letter, i) =>
    typed[i] === letter || typed[i] === letter.normalize("NFD").replace(/[\u0300\u0301\u0308]/g, "").normalize("NFC")
  );
}

export function roundKey(bookId: string, mode: Mode, now: Date) {
  return ["mot-session", bookId, mode, toDateKey(now)].join(":");
}

export function resume(key: string, mode: Mode, available: VocabWord[], pool: VocabWord[]): Round {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw) {
      const round = JSON.parse(raw) as Round;
      const valid =
        round.pending.length > 0 &&
        round.pending.every((p) => available.some((w) => w.id === p.id)) &&
        round.results.every((r) => pool.some((w) => w.id === r.id));
      if (valid) return round;
    }
  } catch {
    /* The persistent FSRS queue is the fallback when session storage is disabled. */
  }
  return begin(mode, available, pool);
}

export const scenes = [
  ["382", "蓝花刺猬"],
  ["383", "兔子小厨"],
  ["375", "蓝帽文鸟"],
  ["379", "长耳侍者"],
  ["372", "笑脸小猫"],
  ["380", "小羊夜话"],
  ["374", "绿羽画家"],
  ["378", "卷毛小狗"],
  ["381", "月夜小兔"],
  ["370", "调皮小猫"],
  ["377", "小狗特调"]
] as const;

// The original night files have transparent backgrounds. Keep their cached URLs in both themes.
export function storyAsset(id: string) {
  return `/story/${id}-night.webp`;
}

export function dailyScene(now: Date) {
  // Compute an ordinal from local calendar fields, independent of DST.
  const day =
    (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 11, 14)) / 86400000;
  return scenes[((day % scenes.length) + scenes.length) % scenes.length][0];
}
