import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { greeting } from "../src/lib/date";
import { initialState } from "../src/lib/backup";
import { dailyPlan, dueTime, review } from "../src/lib/review";
import {
  advance,
  alternatives,
  begin,
  candidates,
  dailyScene,
  matchesSpelling,
  roundKey,
  scenes,
  storyAsset
} from "../src/lib/session";

const { words } = initialState();

test("extra groups leave the daily goal, future dates and review-only mode intact", () => {
  const now = new Date(2026, 5, 15);
  const started = review(words[0], "mastered", now).updated;
  const future = { ...words[1], planDate: "2026-06-16" };
  const pool = [started, future, ...words.slice(2, 15)];
  const plan = dailyPlan(pool, 1, now);
  assert.equal(plan.fresh, 0);
  assert.equal(plan.total, 1);
  assert.deepEqual(candidates("learn", plan, pool), pool.slice(2));
  assert.equal(begin("learn", plan.learnable, pool).pending.length, 10);
  assert.deepEqual(dailyPlan(pool, 0, now).learnable, []);
  assert.deepEqual(dailyPlan(pool, 2, now).learnable, [pool[2]]);
});

test("a group interleaves three stages and scores each word only once", () => {
  const withExamples = words.map((w) => ({ ...w, example: w.word + "!" }));
  let round = begin("learn", withExamples, withExamples);
  assert.equal(round.pending.length, 10);
  const first = withExamples[0].id;
  const seen: string[] = [];
  for (let step = 0; round.pending.length; step++) {
    assert.ok(step < 30);
    const prompt = round.pending[0];
    const word = withExamples.find((w) => w.id === prompt.id)!;
    if (prompt.id === first) seen.push(prompt.phase);
    const next = advance(round, word, step === 0 ? "again" : "good");
    if (step === 0) assert.equal(next.pending[3].id, first);
    if (prompt.phase !== "recall") assert.equal(next.results.length, round.results.length);
    round = next;
  }
  assert.deepEqual(seen, ["choice", "context", "recall"]);
  assert.equal(round.results.length, 10);
  assert.equal(new Set(round.results.map((r) => r.id)).size, 10);
  for (const result of round.results) assert.equal(result.rating, result.id === first ? "hard" : "good");
});

test("tiny imports skip missing clues and never offer duplicate meanings", () => {
  const one = { ...words[0], example: "" };
  const same = { ...words[1], zhMeaning: one.zhMeaning };
  const pool = [one, same];
  assert.equal(begin("learn", [one], pool).pending[0].phase, "recall");
  assert.equal(begin("learn", [{ ...one, example: "Hola!" }], pool).pending[0].phase, "context");
  const options = alternatives(one, [...pool, ...words.slice(2)]);
  assert.equal(options.length, 4);
  assert.ok(options.includes(one));
  assert.equal(new Set(options.map((o) => o.zhMeaning)).size, 4);
  const choice = begin("learn", [one], words);
  assert.equal(advance(choice, one, "good").pending[0].phase, "recall");
  assert.deepEqual(advance(choice, one, "mastered").results, [{ id: one.id, rating: "mastered" }]);
});

test("due, new and unscheduled practice are independent", () => {
  const now = new Date("2026-12-14T11:00:00");
  const overdue = review(words[0], "again", now).updated;
  const future = review(words[1], "good", now).updated;
  const mastered = review(words[2], "mastered", now).updated;
  const pool = [overdue, future, mastered, words[3]];
  const plan = dailyPlan(pool, 10, new Date(dueTime(overdue)));
  assert.deepEqual(candidates("learn", plan, pool), [words[3]]);
  assert.deepEqual(candidates("review", plan, pool), [overdue]);
  assert.deepEqual(candidates("practice", plan, pool), [overdue, future, words[3]]);
  const round = begin("review", [overdue], pool);
  assert.equal(round.pending[0].phase, "review");
  assert.equal(advance(round, overdue, "hard").pending.length, 0);
});

test("spelling accepts equivalent accents and apostrophes and permits omitted vowel accents", () => {
  assert.equal(matchesSpelling(" ADÉU  ".normalize("NFD"), "adéu"), true);
  assert.equal(matchesSpelling("l’aigua", "l'aigua"), true);
  assert.equal(matchesSpelling("adeu", "adéu"), true);
  assert.equal(matchesSpelling("catalA", "català", "ca"), true);
  assert.equal(matchesSpelling("qüestio", "qüestió"), true);
  assert.equal(matchesSpelling("questio", "qüestió"), true);
  assert.equal(matchesSpelling("adèu", "adéu"), false);
  assert.equal(matchesSpelling("placa", "plaça"), false);
  assert.equal(matchesSpelling("collaborar", "col·laborar"), false);
});

test("wallpapers rotate through all illustrations and suspended rounds use the local day, book and mode", () => {
  const day = (offset: number) => new Date(2026, 11, 14 + offset, 0, 1);
  assert.deepEqual(
    Array.from({ length: 11 }, (_, i) => dailyScene(day(i))),
    scenes.map(([id]) => id)
  );
  assert.equal(new Set(scenes.map(([id]) => id)).size, 11);
  assert.equal(dailyScene(day(0)), dailyScene(day(11)));
  const key = roundKey("first", "learn", day(0));
  assert.notEqual(key, roundKey("first", "learn", day(1)));
  assert.notEqual(key, roundKey("second", "learn", day(0)));
  assert.notEqual(key, roundKey("first", "review", day(0)));
});

test("every daily illustration carries its own transparency without browser blending", () => {
  for (const [id, label] of scenes) {
    const file = readFileSync("public" + storyAsset(id));
    // The alpha feature flag in the extended WebP header excludes the opaque paper originals.
    assert.equal(file.toString("ascii", 8, 16), "WEBPVP8X", label);
    assert.ok(file[20] & 0x10, label + " needs an alpha channel");
  }
});

test("the home greeting follows local time and changes across days", () => {
  const local = (hour: number, day = 14) => new Date(2026, 11, day, hour);
  const hours = [0, 5, 9, 12, 14, 18, 22];
  for (const [i, hour] of hours.entries()) {
    const message = greeting(local(hour));
    assert.match(message, /[一-龥]/u);
    assert.equal(message, greeting(local((hours[i + 1] ?? 24) - 1)));
    assert.notEqual(message, greeting(local(hour, 15)));
    if (i) assert.notEqual(message, greeting(local(hour - 1)));
    const span = new Set(Array.from({ length: 10 }, (_, offset) => greeting(local(hour, 14 + offset))));
    assert.equal(span.size, 10, `hour ${hour} should rotate across 10 unique greetings`);
  }
  assert.equal(dailyScene(local(0)), dailyScene(local(23)));
  assert.notEqual(dailyScene(local(23)), dailyScene(local(0, 15)));
});

test("choice sampling exhausts sparse pools without mutating their order", () => {
  const target = { ...words[0], word: "casa", zhMeaning: "房子" };
  const other = { ...words[1], word: "gat", zhMeaning: "猫" };
  const pool = [
    target, other, { ...other, word: "gatet" },
    { ...target, word: "CASA", zhMeaning: "家" },
    { ...other, language: "ja", zhMeaning: "日语" }
  ];
  const original = [...pool];
  for (let i = 0; i < 20; i++) {
    const choices = alternatives(target, pool);
    assert.equal(choices.length, 2);
    assert.ok(choices.includes(target));
    assert.ok(choices.some((w) => w.zhMeaning === "猫"));
  }
  assert.deepEqual(pool, original);
});
