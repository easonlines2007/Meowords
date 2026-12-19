import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { clipKey } from "../src/lib/ona";
import { initialState, readBackup } from "../src/lib/backup";
import { defaultSpeechSettings, usesOna } from "../src/lib/speech";

test("Ona uses Catalan only and respects saved opt-out", () => {
  assert.ok(usesOna("ca-ES", defaultSpeechSettings));
  assert.ok(!usesOna("es-ES", defaultSpeechSettings));
  const state = initialState();
  state.speech.useOna = false;
  assert.ok(!usesOna("ca-ES", readBackup(JSON.stringify(state)).speech));
});

test("all built-in words and examples have valid Ona pack entries", () => {
  const { sizes, index } = JSON.parse(readFileSync("public/ona-v1/index.json", "utf8"));
  assert.equal(clipKey("  l’ajuda  "), clipKey("l'ajuda"));
  assert.equal(clipKey("café".normalize("NFD")), clipKey("café"));
  for (const word of initialState().words) {
    for (const text of [word.word, word.example]) if (text) assert.ok(index[clipKey(text)], text);
  }
  sizes.forEach((size: number, i: number) => assert.equal(statSync("public/ona-v1/" + i + ".bin").size, size));
  for (const [pack, start, length] of Object.values<number[]>(index))
    assert.ok(length > 0 && start >= 0 && start + length <= sizes[pack]);
});
