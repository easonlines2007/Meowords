import test from "node:test";
import assert from "node:assert/strict";
import type { VocabWord } from "../src/types/vocab";
import { fold, matchesWord } from "../src/lib/wordSearch";

const word: VocabWord = {
  id: "1", bookId: "a", language: "ca", word: "cafè", zhMeaning: "咖啡",
  esMeaning: "café", enMeaning: "coffee", example: "Un cafè", exampleZh: "一杯咖啡",
  notes: "", theme: "饮品", tags: ["早餐"], studyDay: "", pronunciationHint: "kəfɛ",
  planDate: null, memory: null, mastered: false, isFavorite: false,
  firstLearnedAt: null, lastStudiedAt: null
};

test("search covers accents, translations, tags and pronunciation", () => {
  for (const q of ["", "CAFE", "Cafè", "coffee", "早餐", "饮品", "一杯", "kəfɛ"])
    assert.ok(matchesWord(word, fold(q)), q);
  assert.equal(matchesWord(word, "tea"), false);
});

test("editing a word refreshes search results even with the same id", () => {
  assert.ok(matchesWord(word, "早餐"));
  const edited = { ...word, tags: ["午餐"] };
  assert.equal(matchesWord(edited, "早餐"), false);
  assert.ok(matchesWord(edited, "午餐"));
});
