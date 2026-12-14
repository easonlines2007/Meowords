import assert from "node:assert/strict";
import test from "node:test";
import { initialState } from "../src/lib/backup";
import { applyImport, parseText, preview } from "../src/lib/csvImport";
import { dailyPlan } from "../src/lib/review";
import { readFileSync } from "node:fs";

const state = initialState();

test("example file creates separate books, re-import only adds new words", () => {
  const table = parseText("demo", readFileSync("public/wordlist.csv", "utf8"));
  const plan = preview([table], state);
  assert.equal(plan.count, 3);
  assert.equal(plan.batches.length, 2);
  assert.equal(plan.batches[1].items[0].language, "es-ES");
  const next = applyImport(state, plan);
  assert.equal(next.books.length, 3);
  assert.equal(next.words.at(-1)?.bookId, next.books[2].id);
  assert.equal(preview([table], next).duplicates, 3);
  const another = parseText("旅行会话", "单词,中文释义\nBON DIA,早\nNit,夜晚");
  const extra = preview([another], next);
  assert.equal(extra.duplicates, 1);
  const last = applyImport(next, extra);
  assert.equal(last.books.length, 3);
  assert.equal(last.words.at(-1)?.bookId, next.books[1].id);
  assert.equal(last.words.length, next.words.length + 1);
});

test("legacy CSV, embedded newlines, accent normalization and dates", () => {
  const text =
    'day,date,theme,catalan,zh,es,en,tags\nD01,,早餐,cafè,"咖啡,\n饮品",café,coffee,"a,b"\nD02,2050/2/5,时间,demà,明天,,,\nD03,,饮食,cafè,咖啡,,,\nD03,2026-2-29,时间,ahir,昨天,,,';
  const plan = preview([parseText("ABC", text)], state);
  assert.equal(plan.count, 2);
  assert.equal(plan.errors.length, 1);
  assert.equal(plan.duplicates, 1);
  const result = applyImport(state, plan);
  const list = result.words.filter((word) => word.bookId === result.activeId);
  assert.equal(list[0].zhMeaning, "咖啡,\n饮品");
  assert.deepEqual(list[0].tags, ["a", "b"]);
  assert.equal(list[1].planDate, "2050-02-05");
  assert.deepEqual(dailyPlan(list, 5, new Date(2026, 9, 1)).queue, [list[0]]);
});

test("pasted TSV, Anki, Spanish, JSON and custom mappings", () => {
  const table = parseText("课程", "#separator:tab\n#html:false\nHola\t你好\nAdéu\t再见");
  assert.equal(preview([table], state).count, 2);
  const spanish = parseText("西语", "spanish;meaning\nhola;你好");
  assert.equal(spanish.language, "es-ES");
  const json = parseText("短语", JSON.stringify([{ front: "bon dia", back: "早上好", ipa: "test" }]));
  assert.equal(preview([json], state).batches[0].items[0].pronunciationHint, "test");
  const custom = parseText("课本", "A,B,C\n早上好,1,bon dia");
  custom.header = true;
  custom.columns = { word: 2, zhMeaning: 0 };
  assert.equal(preview([custom], state).batches[0].items[0].word, "bon dia");
  assert.throws(() => parseText("empty", ""));
  assert.throws(() => parseText("bad", "one column"));
});
