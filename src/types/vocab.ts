import type { Card } from "ts-fsrs";
import type { SpeechSettings } from "@/lib/speech";

export type LanguageCode = string;
export const frequencies = ["low", "medium", "high"] as const;
export type ReviewFrequency = (typeof frequencies)[number];
export type Grade = "again" | "hard" | "good" | "easy";
export type ReviewRating = Grade | "mastered";
export type ViewKey = "learn" | "books" | "stats" | "settings";
export type Memory = Omit<Card, "due" | "last_review"> & { due: string; last_review?: string };

export interface WordFields {
  language: LanguageCode;
  word: string;
  pronunciationHint: string;
  zhMeaning: string;
  esMeaning: string;
  enMeaning: string;
  example: string;
  exampleZh: string;
  notes: string;
  theme: string;
  studyDay: string;
  tags: string[];
  planDate: string | null;
}

export interface VocabWord extends WordFields {
  id: string;
  bookId: string;
  isFavorite: boolean;
  mastered: boolean;
  lastStudiedAt: string | null;
  firstLearnedAt: string | null;
  memory: Memory | null;
}

export interface Book {
  id: string;
  name: string;
  limit: number;
}

export interface ReviewLogItem {
  id: string;
  wordId: string;
  rating: ReviewRating;
  date: string;
  createdAt: string;
  seconds?: number;
  kind?: "learn" | "review";
}

export interface VocabState {
  version: 2;
  books: Book[];
  activeId: string;
  words: VocabWord[];
  reviewLog: ReviewLogItem[];
  reviewFrequency?: ReviewFrequency;
  speech: SpeechSettings;
  checkins?: string[];
}

export const STARTER = "starter";
export const DEFAULT_LIMIT = 20;
export const emptyFields: WordFields = {
  language: "ca-ES",
  word: "",
  pronunciationHint: "",
  zhMeaning: "",
  esMeaning: "",
  enMeaning: "",
  example: "",
  exampleZh: "",
  notes: "",
  theme: "",
  studyDay: "",
  tags: [],
  planDate: null
};

export function newWord(fields: WordFields, bookId: string, id = createId()): VocabWord {
  return {
    ...fields,
    id,
    bookId,
    isFavorite: false,
    mastered: false,
    lastStudiedAt: null,
    firstLearnedAt: null,
    memory: null
  };
}

export function createId() {
  const values = crypto.getRandomValues(new Uint32Array(4));
  return Array.from(values, (n) => n.toString(16).padStart(8, "0")).join("");
}

export function identity({ word, language }: WordFields) {
  return language + ":" + word.trim().normalize("NFC").toLocaleLowerCase(language).replace(/\s+/g, " ");
}
export function splitTags(tags: string) {
  return [
    ...new Set(
      tags
        .split(/[,，;；|、]/)
        .map((tag) => tag.trim())
        .filter(Boolean)
    )
  ];
}
