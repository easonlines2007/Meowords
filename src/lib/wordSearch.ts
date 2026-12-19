import type { VocabWord } from "@/types/vocab";

export const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export const categories = (w: VocabWord) => [w.theme, w.studyDay, ...w.tags].filter(Boolean);

// Edits replace the word object. Old entries can be garbage collected with it.
const searchText = new WeakMap<VocabWord, string>();

export function matchesWord(w: VocabWord, foldedQuery: string) {
  if (!foldedQuery) return true;
  let text = searchText.get(w);
  if (text === undefined) {
    text = fold([
      w.word, w.zhMeaning, w.esMeaning, w.enMeaning, w.notes, w.example,
      ...categories(w), w.exampleZh, w.pronunciationHint
    ].join(" "));
    searchText.set(w, text);
  }
  return text.includes(foldedQuery);
}
