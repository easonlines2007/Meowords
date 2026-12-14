import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { VocabState, VocabWord, ReviewLogItem } from "@/types/vocab";
import { initialState, readBackup } from "./backup";

export const LEGACY_KEY = "catalan-vocab-app-state-v1";
type Meta = Omit<VocabState, "words" | "reviewLog"> & { revision: number };
interface LibraryDB extends DBSchema {
  meta: { key: string; value: Meta };
  words: { key: string; value: { index: number; word: VocabWord } };
  logs: { key: string; value: ReviewLogItem };
}

export function openLibrary() {
  return openDB<LibraryDB>("mot-a-mot", 1, {
    upgrade(db) {
      db.createObjectStore("meta");
      db.createObjectStore("words");
      db.createObjectStore("logs");
    }
  });
}

export class Conflict extends Error {}
type DB = IDBPDatabase<LibraryDB>;
const tables = ["meta", "words", "logs"] as const;

export async function persist(db: DB, before: VocabState | null, after: VocabState, revision: number) {
  const tx = db.transaction(tables, "readwrite");
  const meta = await tx.objectStore("meta").get("state");
  if ((meta?.revision ?? 0) !== revision) throw new Conflict();
  const { words, reviewLog, ...settings } = after;
  const wordStore = tx.objectStore("words");
  const logStore = tx.objectStore("logs");
  const writes: Promise<unknown>[] = [tx.objectStore("meta").put({ ...settings, revision: revision + 1 }, "state")];
  if (before?.words !== words) {
    const remaining = new Set(words.map((word) => word.id));
    before?.words.forEach((word) => {
      if (!remaining.has(word.id)) writes.push(wordStore.delete(word.id));
    });
    words.forEach((word, index) => {
      if (before?.words[index] !== word) writes.push(wordStore.put({ index, word }, word.id));
    });
  }
  if (before?.reviewLog !== reviewLog) {
    const remaining = new Set(reviewLog.map((item) => item.id));
    before?.reviewLog.forEach((item) => {
      if (!remaining.has(item.id)) writes.push(logStore.delete(item.id));
    });
    reviewLog.forEach((item, index) => {
      if (before?.reviewLog[index] !== item) writes.push(logStore.put(item, item.id));
    });
  }
  await Promise.all([...writes, tx.done]);
  return revision + 1;
}

export async function loadLibrary(db: DB, storage: Storage) {
  const tx = db.transaction(tables);
  const [meta, rows, logs] = await Promise.all([
    tx.objectStore("meta").get("state"),
    tx.objectStore("words").getAll(),
    tx.objectStore("logs").getAll()
  ]);
  if (meta) {
    const { revision, ...settings } = meta;
    const words = rows.sort((a, b) => a.index - b.index).map((row) => row.word);
    const reviewLog = logs.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return { state: { ...settings, words, reviewLog }, revision };
  }
  const raw = storage.getItem(LEGACY_KEY);
  let voice: unknown;
  try {
    voice = JSON.parse(storage.getItem("catalan-vocab-app-speech-settings-v1") ?? "{}");
  } catch {
    /* Optional preferences */
  }
  const state = raw === null ? initialState() : readBackup(raw, voice);
  try {
    return { state, revision: await persist(db, null, state, 0) };
  } catch (error) {
    if (error instanceof Conflict) return loadLibrary(db, storage);
    throw error;
  }
}
