import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import { initialState, readBackup } from "../src/lib/backup";
import { Conflict, loadLibrary, openLibrary, persist, LEGACY_KEY } from "../src/lib/storage";
import { dailyPlan, review } from "../src/lib/review";

const entry = { id: "1", word: "hola", zhMeaning: "你好", language: "ca" };
const legacy = {
  settings: { dailyNewLimit: 40 },
  words: [
    { ...entry, status: "learning", planDate: null, nextReview: null },
    {
      ...entry,
      id: "2",
      word: "adéu",
      firstLearnedAt: "2025-11-01",
      lastReviewedAt: "2025-11-05",
      nextReview: "2025-11-09",
      repetitions: 2,
      interval: 4,
      isFavorite: true
    },
    { ...entry, id: "3", word: "casa", status: "mastered", firstLearnedAt: "2025-09-01" }
  ],
  reviewLog: [
    { id: "log", wordId: "2", date: "2025-11-05", createdAt: "2025-11-05T09:00:00.000Z", rating: "known" }
  ]
};

test("migration retains favorites, schedules, logs and undated new words", () => {
  const state = readBackup(JSON.stringify(legacy), { rate: 0.75 });
  const plan = dailyPlan(state.words, 40, new Date(2025, 10, 9));
  assert.equal(state.speech.rate, 0.75);
  assert.equal(state.books[0].limit, 40);
  assert.equal(state.words[1].isFavorite, true);
  assert.equal(state.reviewLog[0].rating, "good");
  assert.equal(state.words[2].mastered, true);
  assert.deepEqual(
    plan.queue.map((w) => w.id),
    ["2", "1"]
  );
  assert.equal(dailyPlan(state.words, 40, new Date(2025, 10, 8)).due, 0);
  assert.ok(review(state.words[1], "easy", new Date(2025, 10, 9)).updated.memory);
});

test("reject malformed backups and conflicting references", () => {
  assert.throws(() => readBackup("{"));
  assert.throws(() => readBackup(JSON.stringify({ ...legacy, words: [] })));
  assert.throws(() => readBackup(JSON.stringify({ ...legacy, words: [entry, entry] })));
  assert.throws(() => readBackup(JSON.stringify({ ...initialState(), activeId: "missing" })));
});

test("migration writes only once, durable order, stale writes rejected, undo is atomic", async () => {
  const db = await openLibrary();
  const storage = { getItem: (key: string) => (key === LEGACY_KEY ? JSON.stringify(legacy) : null) } as Storage;
  const { state, revision } = await loadLibrary(db, storage);
  assert.equal(revision, 1);
  const { updated, entry } = review(state.words[0], "good", new Date());
  const after = { ...state, reviewFrequency: "high" as const, words: [updated, ...state.words.slice(1)], reviewLog: [...state.reviewLog, entry] };
  await persist(db, state, after, revision);
  await assert.rejects(() => persist(db, state, initialState(), revision), Conflict);
  const reloaded = await loadLibrary(db, storage);
  assert.deepEqual(reloaded.state, after);
  await persist(db, after, state, reloaded.revision);
  assert.deepEqual((await loadLibrary(db, storage)).state, state);
  db.close();
});

test("older spreadsheet dates migrate without changing study days", () => {
  const state = readBackup(
    JSON.stringify({ words: [{ ...entry, planDate: "2025/3/8", nextReview: "" }], reviewLog: [] })
  );
  assert.equal(state.words[0].planDate, "2025-03-08");
});
