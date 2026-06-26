import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReviewLogItem, StoredVocabState, VocabWord } from "@/types/vocab";
import { normalizeState } from "./storage";

export interface SyncSnapshot {
  wordUpdatedAtById: Record<string, string>;
  reviewLogIds: Record<string, true>;
}

type WordRow = {
  id: string;
  user_id: string;
  word: string;
  language: string;
  pronunciation_hint: string | null;
  zh_meaning: string;
  es_meaning: string | null;
  en_meaning: string | null;
  example: string | null;
  example_zh: string | null;
  notes: string | null;
  theme: string | null;
  study_day: string | null;
  tags: string[] | null;
  status: string;
  plan_date: string | null;
  due_date: string | null;
  repetitions: number;
  interval_days: number;
  ease_factor: number;
  lapses: number;
  first_learned_at: string | null;
  last_reviewed_at: string | null;
  is_favorite: boolean | null;
  last_rating: string | null;
  created_at: string;
  updated_at: string;
};

type ReviewLogRow = {
  id: string;
  user_id: string;
  word_id: string;
  rating: string;
  date: string;
  created_at: string;
};

function cyrb128(input: string): [number, number, number, number] {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;

  for (let index = 0; index < input.length; index += 1) {
    const key = input.charCodeAt(index);
    h1 = h2 ^ Math.imul(h1 ^ key, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ key, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ key, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ key, 2716044179);
  }

  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);

  return [(h1 ^ h2 ^ h3 ^ h4) >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
}

function toHex(value: number): string {
  return value.toString(16).padStart(8, "0");
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function deterministicUuid(input: string): string {
  const [a, b, c, d] = cyrb128(input);
  const hex = `${toHex(a)}${toHex(b)}${toHex(c)}${toHex(d)}`;
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export function makeCloudSafeState(state: StoredVocabState): StoredVocabState {
  const idMap = new Map<string, string>();
  const words = state.words.map((word) => {
    const nextId = isUuid(word.id) ? word.id : deterministicUuid(word.id);
    idMap.set(word.id, nextId);
    return { ...word, id: nextId };
  });

  const reviewLog = state.reviewLog.map((item) => ({
    ...item,
    wordId: idMap.get(item.wordId) || item.wordId
  }));

  return normalizeState({ ...state, words, reviewLog });
}

function wordToRow(word: VocabWord, userId: string): WordRow {
  return {
    id: word.id,
    user_id: userId,
    word: word.word,
    language: word.language,
    pronunciation_hint: word.pronunciationHint,
    zh_meaning: word.zhMeaning,
    es_meaning: word.esMeaning,
    en_meaning: word.enMeaning,
    example: word.example,
    example_zh: word.exampleZh,
    notes: word.notes,
    theme: word.theme,
    study_day: word.studyDay,
    tags: word.tags,
    status: word.status,
    plan_date: word.planDate,
    due_date: word.dueDate,
    repetitions: word.repetitions,
    interval_days: word.intervalDays,
    ease_factor: word.easeFactor,
    lapses: word.lapses,
    first_learned_at: word.firstLearnedAt,
    last_reviewed_at: word.lastReviewedAt,
    is_favorite: word.isFavorite,
    last_rating: word.lastRating || null,
    created_at: word.createdAt,
    updated_at: word.updatedAt
  };
}

function rowToWord(row: WordRow): VocabWord {
  return {
    id: row.id,
    language: row.language === "es-ES" ? "es-ES" : row.language === "ca" ? "ca" : "ca-ES",
    word: row.word,
    pronunciationHint: row.pronunciation_hint || row.word,
    zhMeaning: row.zh_meaning,
    esMeaning: row.es_meaning || "",
    enMeaning: row.en_meaning || "",
    example: row.example || "",
    exampleZh: row.example_zh || "",
    notes: row.notes || "",
    theme: row.theme || "",
    studyDay: row.study_day || "",
    status: row.status === "learning" || row.status === "review" ? row.status : "new",
    planDate: row.plan_date,
    firstLearnedAt: row.first_learned_at,
    dueDate: row.due_date,
    repetitions: row.repetitions,
    intervalDays: row.interval_days,
    easeFactor: row.ease_factor,
    lapses: row.lapses,
    lastReviewedAt: row.last_reviewed_at,
    tags: row.tags || [],
    isFavorite: Boolean(row.is_favorite),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastRating: row.last_rating === "known" || row.last_rating === "fuzzy" || row.last_rating === "unknown" ? row.last_rating : undefined
  };
}

function reviewLogToRow(item: ReviewLogItem, userId: string): ReviewLogRow {
  return {
    id: item.id,
    user_id: userId,
    word_id: item.wordId,
    rating: item.rating,
    date: item.date,
    created_at: item.createdAt
  };
}

function rowToReviewLog(row: ReviewLogRow): ReviewLogItem {
  return {
    id: row.id,
    wordId: row.word_id,
    rating: row.rating === "known" || row.rating === "fuzzy" || row.rating === "unknown" ? row.rating : "unknown",
    date: row.date,
    createdAt: row.created_at
  };
}

export function createSyncSnapshot(state: StoredVocabState): SyncSnapshot {
  return {
    wordUpdatedAtById: Object.fromEntries(state.words.map((word) => [word.id, word.updatedAt])),
    reviewLogIds: Object.fromEntries(state.reviewLog.map((item) => [item.id, true]))
  };
}

export async function fetchCloudState(client: SupabaseClient, userId: string, fallbackSettings: StoredVocabState["settings"]): Promise<StoredVocabState> {
  const [{ data: wordRows, error: wordsError }, { data: logRows, error: logsError }] = await Promise.all([
    client.from("words").select("*").eq("user_id", userId),
    client.from("review_logs").select("*").eq("user_id", userId)
  ]);

  if (wordsError) {
    throw wordsError;
  }
  if (logsError) {
    throw logsError;
  }

  return normalizeState({
    words: ((wordRows || []) as WordRow[]).map(rowToWord),
    reviewLog: ((logRows || []) as ReviewLogRow[]).map(rowToReviewLog),
    settings: fallbackSettings
  });
}

export function mergeStates(localState: StoredVocabState, cloudState: StoredVocabState): StoredVocabState {
  const wordsByKey = new Map<string, VocabWord>();

  [...cloudState.words, ...localState.words].forEach((word) => {
    const key = `${word.language}::${word.word.trim().toLowerCase()}`;
    const existing = wordsByKey.get(key);
    if (!existing || word.updatedAt > existing.updatedAt) {
      wordsByKey.set(key, word);
    }
  });

  const reviewLogsById = new Map<string, ReviewLogItem>();
  [...cloudState.reviewLog, ...localState.reviewLog].forEach((item) => {
    reviewLogsById.set(item.id, item);
  });

  return normalizeState({
    words: Array.from(wordsByKey.values()),
    reviewLog: Array.from(reviewLogsById.values()),
    settings: localState.settings || cloudState.settings
  });
}

export async function uploadStateToCloud(client: SupabaseClient, userId: string, state: StoredVocabState): Promise<void> {
  const safeState = makeCloudSafeState(state);

  if (safeState.words.length > 0) {
    const { error } = await client.from("words").upsert(safeState.words.map((word) => wordToRow(word, userId)), {
      onConflict: "id"
    });
    if (error) {
      throw error;
    }
  }

  if (safeState.reviewLog.length > 0) {
    const { error } = await client.from("review_logs").upsert(safeState.reviewLog.map((item) => reviewLogToRow(item, userId)), {
      onConflict: "id"
    });
    if (error) {
      throw error;
    }
  }
}

export async function uploadChangedStateToCloud(
  client: SupabaseClient,
  userId: string,
  state: StoredVocabState,
  snapshot: SyncSnapshot
): Promise<SyncSnapshot> {
  const safeState = makeCloudSafeState(state);
  const changedWords = safeState.words.filter((word) => snapshot.wordUpdatedAtById[word.id] !== word.updatedAt);
  const newLogs = safeState.reviewLog.filter((item) => !snapshot.reviewLogIds[item.id]);

  if (changedWords.length > 0) {
    const { error } = await client.from("words").upsert(changedWords.map((word) => wordToRow(word, userId)), {
      onConflict: "id"
    });
    if (error) {
      throw error;
    }
  }

  if (newLogs.length > 0) {
    const { error } = await client.from("review_logs").upsert(newLogs.map((item) => reviewLogToRow(item, userId)), {
      onConflict: "id"
    });
    if (error) {
      throw error;
    }
  }

  return createSyncSnapshot(safeState);
}

export async function replaceCloudState(client: SupabaseClient, userId: string, state: StoredVocabState): Promise<SyncSnapshot> {
  const deleteLogs = await client.from("review_logs").delete().eq("user_id", userId);
  if (deleteLogs.error) {
    throw deleteLogs.error;
  }

  const deleteWords = await client.from("words").delete().eq("user_id", userId);
  if (deleteWords.error) {
    throw deleteWords.error;
  }

  const safeState = makeCloudSafeState(state);
  await uploadStateToCloud(client, userId, safeState);
  return createSyncSnapshot(safeState);
}

export function getMigrationKey(userId: string): string {
  return `catalan-vocab-app-supabase-migrated-v1:${userId}`;
}
