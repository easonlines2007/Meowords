import test from "node:test";
import assert from "node:assert/strict";
import { initialState, readBackup } from "../src/lib/backup";
import { addDaysToDateKey, toDateKey } from "../src/lib/date";
import { choices, dailyPlan, dueTime, forecast, review, streak } from "../src/lib/review";
import { defaultSpeechSettings, selectVoice } from "../src/lib/speech";

const now = new Date("2026-03-28T15:40:00");
const { words } = initialState();

test("each interval in the UI is the one actually scheduled and survives JSON", () => {
  for (const grade of choices) {
    const { updated, entry } = review(words[0], grade, now);
    assert.deepEqual(updated.memory, forecast(words[0], now)(grade).memory);
    assert.ok(dueTime(updated) > +now);
    const state = { ...initialState(), words: [updated], reviewLog: [entry] };
    assert.deepEqual(readBackup(JSON.stringify(state)), state);
  }
});

test("short steps wait, resurface before new cards and don't consume a second slot", () => {
  const { updated } = review(words[0], "again", now);
  const batch = [updated, ...words.slice(1)];
  const plan = dailyPlan(batch, 2, now);
  assert.deepEqual(plan.queue, [words[1]]);
  assert.equal(plan.total, 2);
  assert.equal(plan.done, 0);
  assert.equal(plan.waiting, 1);
  const later = new Date(dueTime(updated));
  assert.deepEqual(dailyPlan(batch, 2, later).queue, [updated, words[1]]);
  assert.deepEqual(dailyPlan(batch, 0, later).queue, [updated]);
  const done = review(updated, "good", later).updated;
  const after = dailyPlan([done, ...words.slice(1)], 2, later);
  assert.equal(after.done, 1);
  assert.equal(after.total, 2);
  assert.deepEqual(after.queue, [words[1]]);
});

test("calendar dates, daily caps, future plans and completed cards are separate", () => {
  const tomorrow = { ...words[0], planDate: addDaysToDateKey(1, now) };
  const mastered = review(words[1], "mastered", now).updated;
  const known = review(words[2], "easy", now).updated;
  const list = [tomorrow, mastered, known, ...words.slice(3)];
  assert.equal(dailyPlan(list, 2, now).queue.length, 0);
  assert.equal(dailyPlan(list, 2, now).done, 2);
  const midnight = new Date(tomorrow.planDate + "T00:00:00");
  assert.deepEqual(dailyPlan(list, 2, midnight).queue, [tomorrow, words[3]]);
  assert.equal(toDateKey(new Date(dueTime(known))), addDaysToDateKey(known.memory!.scheduled_days, now));
  assert.equal(new Date(dueTime(known)).getHours(), 0);
  assert.deepEqual(dailyPlan(list, 0, new Date(dueTime(known))).queue, [known]);
  assert.ok(dueTime(review(known, "again", new Date(dueTime(known))).updated) > dueTime(known));
});

test("a short step that crosses midnight is not shown early", () => {
  const late = new Date("2026-02-02T23:59:50");
  const { updated } = review(words[1], "again", late);
  assert.equal(dailyPlan([updated], 1, late).done, 1);
  assert.equal(dailyPlan([updated], 1, new Date("2026-02-03T00:00:00")).waiting, 1);
  assert.equal(dailyPlan([updated], 0, new Date(dueTime(updated))).due, 1);
});

test("streak counts distinct days including an unfinished today", () => {
  const logs = [1, 1, 2, 4].map(
    (days) => review(words[0], "easy", new Date(addDaysToDateKey(-days, now) + "T12:00:00")).entry
  );
  assert.equal(streak(logs, now), 2);
  assert.equal(streak([...logs, review(words[1], "good", now).entry], now), 3);
});

test("a Spanish voice is never silently selected for Catalan", () => {
  const spanish = { lang: "es-ES", name: "Mónica" } as SpeechSynthesisVoice;
  const montse = { lang: "ca_ES", name: "Montse" } as SpeechSynthesisVoice;
  assert.equal(selectVoice([spanish], "ca-ES", defaultSpeechSettings), undefined);
  assert.equal(selectVoice([spanish], "ca-ES", { ...defaultSpeechSettings, allowCatalanFallback: true }), spanish);
  assert.equal(selectVoice([spanish, montse], "ca-ES", defaultSpeechSettings), montse);
});

test("frequency changes long intervals while keeping short learning steps and the old default", () => {
  const levels = ["low", "medium", "high"] as const;
  const word = words[0];
  for (const grade of choices) {
    assert.deepEqual(forecast(word, now)(grade), forecast(word, now, "medium")(grade));
  }
  const learned = review(word, "good", now).updated;
  const later = new Date(dueTime(learned));
  for (const level of levels) {
    assert.equal(dueTime(review(word, "again", now, level).updated), +now + 120000);
    assert.equal(dueTime(review(learned, "again", later, level).updated), +later + 300000);
    assert.deepEqual(review(learned, "good", later, level).updated.memory, forecast(learned, later, level)("good").memory);
  }
  const [low, medium, high] = levels.map((level) => dueTime(review(learned, "good", later, level).updated));
  assert.ok(low > medium && medium > high && high > +later);
});

test("successful recalls progressively space out at every frequency", () => {
  for (const level of ["low", "medium", "high"] as const) {
    let word = words[0];
    let time = now;
    let previous = 0;
    for (let i = 0; i < 4; i++) {
      word = review(word, "good", time, level).updated;
      const days = word.memory!.scheduled_days;
      assert.ok(days > previous);
      previous = days;
      time = new Date(dueTime(word));
    }
  }
});

test("backups preserve review frequency and accept older settings", () => {
  const state = initialState();
  assert.deepEqual(readBackup(JSON.stringify(state)), state);
  for (const reviewFrequency of ["low", "medium", "high"]) {
    assert.equal(readBackup(JSON.stringify({ ...state, reviewFrequency })).reviewFrequency, reviewFrequency);
  }
  assert.throws(() => readBackup(JSON.stringify({ ...state, reviewFrequency: "invalid" })));
});
