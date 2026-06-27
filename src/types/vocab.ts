export type LanguageCode = "ca" | "ca-ES" | "es-ES";

export type ReviewRating = "known" | "fuzzy" | "unknown" | "mastered";
export type WordStatus = "learning" | "review" | "mastered";
export type DueDateFilter = "all" | "today" | "future" | "unscheduled";

export type ViewKey = "review" | "library" | "add" | "stats" | "settings";

export interface VocabWord {
  id: string;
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
  status: WordStatus;
  planDate: string | null;
  firstLearnedAt: string | null;
  dueDate: string | null;
  nextReview: string | null;
  lapses: number;
  lastReviewedAt: string | null;
  tags: string[];
  easeFactor: number;
  interval: number;
  intervalDays: number;
  repetitions: number;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
  lastRating?: ReviewRating;
}

export interface ReviewLogItem {
  id: string;
  wordId: string;
  rating: ReviewRating;
  date: string;
  createdAt: string;
}

export interface StoredVocabState {
  words: VocabWord[];
  reviewLog: ReviewLogItem[];
  settings: {
    dailyNewLimit: number;
    dailyNewQueueDate: string | null;
    dailyNewQueueIds: string[];
  };
}
