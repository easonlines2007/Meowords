import assert from "node:assert/strict";
import test from "node:test";
import { initialState, readBackup } from "../src/lib/backup";
import { parseText, preview, applyImport } from "../src/lib/csvImport";
import { normalizeLanguage, extraKeys } from "../src/lib/language";
import { selectVoice, defaultSpeechSettings } from "../src/lib/speech";
import { matchesSpelling, begin, advance } from "../src/lib/session";
import { insights } from "../src/lib/insights";
import { review } from "../src/lib/review";

test("language headers and explicit per-row codes work with non-Chinese definitions", () => {
  const state = initialState();
  const plan = preview(
    [
      parseText("phrases", "French,English\nmerci,thanks"),
      parseText(
        "mixed",
        "语言,单词,释义\nja,ねこ,猫\nar-EG,قطة,cat\nsw_KE,paka,cat\n德语,Katze,猫\nnot a language,invalid,无效"
      )
    ],
    state
  );
  assert.equal(plan.errors.length, 1);
  assert.deepEqual(
    plan.batches.flatMap((b) => b.items.map((w) => w.language)),
    ["fr-FR", "ja-JP", "ar-EG", "sw-KE", "de-DE"]
  );
  assert.equal(plan.batches[0].items[0].zhMeaning, "thanks");
  const next = applyImport(state, plan);
  assert.deepEqual(readBackup(JSON.stringify(next)), next);
  assert.equal(normalizeLanguage("pt_BR"), "pt-BR");
  assert.equal(normalizeLanguage("en-GB"), "en-GB");
  assert.equal(normalizeLanguage("es"), "es-ES");
  assert.equal(normalizeLanguage("ca"), "ca-ES");
});

test("infer from filename, scripts or language headings while preserving headerless entries", () => {
  for (const [name, raw, lang] of [
    ["wordlist", "English,中文\nread,读", "en-US"],
    ["法语单词", "word,definition\nchat,猫", "fr-FR"],
    ["词表", "单词,释义\nありがとう,谢谢", "ja-JP"],
    ["vocabulary", "שלום,你好", "he-IL"],
    ["short", "cat,dog\nred,blue", "ca-ES"],
    ["韩国", "감사합니다,谢谢", "ko-KR"],
    ["ABC", "es,zh\nhola,你好", "es-ES"]
  ]) {
    const table = parseText(name, raw);
    assert.equal(table.language, lang, name);
    if (name === "short") assert.equal(table.header, false);
  }
  assert.ok(matchesSpelling("İSTANBUL", "istanbul", "tr-TR"));
  assert.ok(extraKeys("de-AT").includes("ß"));
  assert.equal(extraKeys("ja-JP"), "");
});

test("speech respects language, regional voices and saved voice choice", () => {
  const a = { lang: "en-US", voiceURI: "A", localService: true } as SpeechSynthesisVoice;
  const b = { lang: "en-GB", voiceURI: "B" } as SpeechSynthesisVoice;
  assert.equal(selectVoice([a, b], "en-GB", defaultSpeechSettings), b);
  assert.equal(selectVoice([a, b], "ja-JP", defaultSpeechSettings), undefined);
  assert.equal(selectVoice([a, b], "en-GB", { ...defaultSpeechSettings, voiceByLanguage: { "en-GB": "A" } }), a);
});

test("learning stages accumulate time without changing the remembered rating", () => {
  const { words } = initialState();
  const word = { ...words[0], example: "Hola!" };
  let round = begin("learn", [word], words);
  round = advance(round, word, "good", 4);
  round = advance(round, word, "hard", 3);
  assert.equal(round.pending[0].seconds, 7);
  assert.deepEqual(advance(round, word, "good", 2).results, [{ id: word.id, rating: "hard" }]);
});

test("daily unique counts, graded attempts, active time and difficult words are book-specific", () => {
  const state = initialState();
  const now = new Date("2026-12-14T12:15:00");
  const { entry, updated } = review(state.words[0], "again", now);
  state.words[0] = updated;
  state.reviewLog = [
    entry,
    { ...entry, id: "rep1", kind: "review", rating: "hard", seconds: 8 },
    { ...entry, id: "rep2", kind: "review", rating: "good", seconds: 4 }
  ];
  const current = insights(state, now, state.activeId, 7);
  assert.deepEqual(current.total, { fresh: 1, reviews: 1, attempts: 3, correct: 1, seconds: 12, timed: true });
  assert.equal(current.tricky[0].count, 2);
  assert.equal(current.streak, 1);
  assert.equal(insights(state, now, "different", 30).active, 0);
  assert.equal(insights(state, now, "different", 30).total.timed, false);
  assert.deepEqual(readBackup(JSON.stringify(state)), state);
});
