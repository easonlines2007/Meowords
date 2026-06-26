"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import type { DueDateFilter, LanguageCode, ReviewRating, StoredVocabState, ViewKey, VocabWord, WordStatus } from "@/types/vocab";
import { addDaysToDateKey, isDueTodayOrEarlier, toDateKey } from "@/lib/date";
import { applyReview, createDefaultMemoryFields } from "@/lib/review";
import {
  createInitialState,
  createReviewLogItem,
  exportState,
  importState,
  loadStoredState,
  saveStoredState
} from "@/lib/storage";
import { importAnkiCsv, type CsvImportResult } from "@/lib/csvImport";
import {
  applyRecommendedCatalanVoice,
  catalanTestSentence,
  findRecommendedCatalanVoice,
  findSelectedVoice,
  getAvailableVoices,
  isCatalanVoice,
  loadSpeechSettings,
  saveSpeechSettings,
  speakText,
  toVoiceInfo,
  type SpeechRate,
  type SpeechSettings,
  defaultSpeechSettings
} from "@/lib/speech";
import { isSupabaseConfigured, supabase } from "@/lib/supabaseClient";
import {
  createSyncSnapshot,
  fetchCloudState,
  getMigrationKey,
  makeCloudSafeState,
  mergeStates,
  replaceCloudState,
  uploadChangedStateToCloud,
  uploadStateToCloud,
  type SyncSnapshot
} from "@/lib/cloudSync";
import { LoginPage } from "@/components/auth/LoginPage";

const navItems: Array<{ key: ViewKey; label: string; icon: string }> = [
  { key: "review", label: "复习", icon: "◎" },
  { key: "library", label: "词库", icon: "◇" },
  { key: "add", label: "添加", icon: "+" },
  { key: "stats", label: "统计", icon: "▣" },
  { key: "settings", label: "设置", icon: "⚙" }
];

const languageNames: Record<LanguageCode, string> = {
  ca: "加泰语",
  "ca-ES": "加泰语",
  "es-ES": "西班牙语"
};

const emptyForm = {
  language: "ca" as LanguageCode,
  word: "",
  pronunciationHint: "",
  zhMeaning: "",
  example: "",
  exampleZh: "",
  notes: ""
};

function createBrowserId(prefix: string): string {
  const randomId = window.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${randomId}`;
}

function compareWordsDeterministically(a: VocabWord, b: VocabWord): number {
  return (
    (a.dueDate || a.planDate || "9999-12-31").localeCompare(b.dueDate || b.planDate || "9999-12-31") ||
    a.status.localeCompare(b.status) ||
    a.word.localeCompare(b.word) ||
    a.id.localeCompare(b.id)
  );
}

function getWordQueueKey(word: VocabWord): string {
  return `${word.language}::${word.word.trim().toLowerCase()}`;
}

function uniqueWordsByIdentity(words: VocabWord[]): VocabWord[] {
  const seenKeys = new Set<string>();
  const uniqueWords: VocabWord[] = [];

  words.forEach((word) => {
    const key = getWordQueueKey(word);
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      uniqueWords.push(word);
    }
  });

  return uniqueWords;
}

export function VocabApp() {
  const [state, setState] = useState<StoredVocabState>({
    words: [],
    reviewLog: [],
    settings: {
      dailyNewLimit: 40
    }
  });
  const [view, setView] = useState<ViewKey>("review");
  const [isReady, setIsReady] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [search, setSearch] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyDue, setOnlyDue] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | WordStatus>("all");
  const [dueDateFilter, setDueDateFilter] = useState<DueDateFilter>("all");
  const [dayFilter, setDayFilter] = useState("");
  const [themeFilter, setThemeFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [voiceWarning, setVoiceWarning] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState("未同步");
  const [syncError, setSyncError] = useState("");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speechSettings, setSpeechSettings] = useState<SpeechSettings>(defaultSpeechSettings);
  const [csvImportResult, setCsvImportResult] = useState<CsvImportResult | null>(null);
  const [isImportingCsv, setIsImportingCsv] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const importInputRef = useRef<HTMLTextAreaElement>(null);
  const autoSpeakTimerRef = useRef<number | null>(null);
  const syncSnapshotRef = useRef<SyncSnapshot | null>(null);
  const syncTimerRef = useRef<number | null>(null);
  const cloudReadyRef = useRef(false);

  useEffect(() => {
    setState(loadStoredState());
    setSpeechSettings(loadSpeechSettings());
    setIsReady(true);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        setSyncError(error.message);
      }
      setSession(data.session);
      setAuthReady(true);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        cloudReadyRef.current = false;
        syncSnapshotRef.current = null;
        setSyncStatus("未登录");
      }
    });

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    saveStoredState(state);
  }, [isReady, state]);

  useEffect(() => {
    if (!isReady || !session || !supabase) {
      return;
    }

    const activeSession = session;
    const activeSupabase = supabase;
    let isCancelled = false;

    async function hydrateFromCloud() {
      try {
        setSyncError("");
        setSyncStatus("正在同步云端...");
        const userId = activeSession.user.id;
        const localState = makeCloudSafeState(loadStoredState());
        const cloudState = await fetchCloudState(activeSupabase, userId, localState.settings);
        const migrationKey = getMigrationKey(userId);
        const hasMigrated = window.localStorage.getItem(migrationKey) === "true";
        const mergedState = mergeStates(localState, cloudState);

        if (!hasMigrated && localState.words.length > 0) {
          await uploadStateToCloud(activeSupabase, userId, mergedState);
          window.localStorage.setItem(migrationKey, "true");
        } else {
          await uploadStateToCloud(activeSupabase, userId, mergedState);
        }

        if (isCancelled) {
          return;
        }

        const safeMergedState = makeCloudSafeState(mergedState);
        syncSnapshotRef.current = createSyncSnapshot(safeMergedState);
        cloudReadyRef.current = true;
        setState(safeMergedState);
        saveStoredState(safeMergedState);
        setSyncStatus("已同步");
      } catch (error) {
        if (!isCancelled) {
          setSyncError(error instanceof Error ? error.message : "云同步失败");
          setSyncStatus("同步失败，正在使用本地缓存");
          cloudReadyRef.current = false;
        }
      }
    }

    hydrateFromCloud();

    return () => {
      isCancelled = true;
    };
  }, [isReady, session]);

  useEffect(() => {
    if (!isReady || !session || !supabase || !cloudReadyRef.current || !syncSnapshotRef.current) {
      return;
    }

    const activeSession = session;
    const activeSupabase = supabase;

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }

    syncTimerRef.current = window.setTimeout(() => {
      const snapshot = syncSnapshotRef.current;
      if (!snapshot) {
        return;
      }

      setSyncStatus("正在上传变更...");
      uploadChangedStateToCloud(activeSupabase, activeSession.user.id, state, snapshot)
        .then((nextSnapshot) => {
          syncSnapshotRef.current = nextSnapshot;
          setSyncStatus("已同步");
          setSyncError("");
        })
        .catch((error) => {
          setSyncStatus("同步失败，已保留本地缓存");
          setSyncError(error instanceof Error ? error.message : "云同步失败");
        });
    }, 900);

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [isReady, session, state]);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // PWA 注册失败不影响核心背词功能。
      });
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    const speechSynthesis = window.speechSynthesis;
    const refreshVoices = () => {
      const nextVoices = getAvailableVoices();
      setVoices(nextVoices);
      setSpeechSettings((currentSettings) => {
        const nextSettings = applyRecommendedCatalanVoice(nextVoices, currentSettings);
        if (nextSettings !== currentSettings) {
          saveSpeechSettings(nextSettings);
        }
        return nextSettings;
      });
    };

    refreshVoices();
    if (typeof speechSynthesis.addEventListener === "function") {
      speechSynthesis.addEventListener("voiceschanged", refreshVoices);
      return () => speechSynthesis.removeEventListener("voiceschanged", refreshVoices);
    }

    speechSynthesis.onvoiceschanged = refreshVoices;
    return () => {
      speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  useEffect(() => {
    if (!isReady) {
      return;
    }

    saveSpeechSettings(speechSettings);
  }, [isReady, speechSettings]);

  const today = toDateKey();

  const todayLogs = useMemo(() => state.reviewLog.filter((item) => item.date === today), [state.reviewLog, today]);
  const reviewedWordIdsToday = useMemo(() => new Set(todayLogs.map((item) => item.wordId)), [todayLogs]);
  const reviewedWordKeysToday = useMemo(() => {
    const reviewedIds = reviewedWordIdsToday;
    return new Set(state.words.filter((word) => reviewedIds.has(word.id)).map(getWordQueueKey));
  }, [reviewedWordIdsToday, state.words]);

  const reviewDueWords = useMemo(() => {
    return state.words
      .filter(
        (word) =>
          (word.status === "learning" || word.status === "review") &&
          Boolean(word.dueDate) &&
          isDueTodayOrEarlier(word.dueDate || "", today) &&
          !reviewedWordIdsToday.has(word.id) &&
          !reviewedWordKeysToday.has(getWordQueueKey(word))
      )
      .sort(compareWordsDeterministically);
  }, [reviewedWordIdsToday, reviewedWordKeysToday, state.words, today]);

  const todayNewWords = useMemo(() => {
    return state.words
      .filter((word) => {
        if (word.status !== "new") {
          return false;
        }

        const plannedToday = Boolean(word.planDate && isDueTodayOrEarlier(word.planDate, today));
        const dueToday = Boolean(word.dueDate && isDueTodayOrEarlier(word.dueDate, today));
        return (plannedToday || dueToday) && !reviewedWordIdsToday.has(word.id) && !reviewedWordKeysToday.has(getWordQueueKey(word));
      })
      .sort(compareWordsDeterministically)
      .slice(0, state.settings.dailyNewLimit);
  }, [reviewedWordIdsToday, reviewedWordKeysToday, state.settings.dailyNewLimit, state.words, today]);

  const todayQueue = useMemo(() => uniqueWordsByIdentity([...reviewDueWords, ...todayNewWords]), [reviewDueWords, todayNewWords]);
  const currentWord = todayQueue[0];

  useEffect(() => {
    if (!isReady || view !== "review" || !currentWord || !speechSettings.autoSpeak) {
      return;
    }

    if (autoSpeakTimerRef.current) {
      window.clearTimeout(autoSpeakTimerRef.current);
    }

    autoSpeakTimerRef.current = window.setTimeout(() => {
      const currentVoices = getAvailableVoices();
      const result = speakText(currentWord.word, currentWord.language, currentVoices, speechSettings);
      setVoiceWarning(result.warning);
    }, 180);

    return () => {
      if (autoSpeakTimerRef.current) {
        window.clearTimeout(autoSpeakTimerRef.current);
        autoSpeakTimerRef.current = null;
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [currentWord?.id, isReady, speechSettings.autoSpeak, speechSettings.catalanVoiceURI, speechSettings.rate, view]);

  const filteredWords = useMemo(() => {
    const query = search.trim().toLowerCase();

    return state.words
      .filter((word) => {
        const matchesFavorite = onlyFavorites ? word.isFavorite : true;
        const isTodayDue = Boolean(
          (word.dueDate && isDueTodayOrEarlier(word.dueDate, today)) ||
            (word.status === "new" && word.planDate && isDueTodayOrEarlier(word.planDate, today))
        );
        const matchesDue = onlyDue ? isTodayDue : true;
        const matchesStatus = statusFilter === "all" ? true : word.status === statusFilter;
        const scheduledDate = word.dueDate || word.planDate;
        const matchesDueDate =
          dueDateFilter === "all"
            ? true
            : dueDateFilter === "today"
              ? isTodayDue
              : dueDateFilter === "future"
                ? Boolean(scheduledDate && scheduledDate > today)
                : !word.dueDate && !word.planDate;
        const matchesDay = dayFilter ? word.studyDay === dayFilter : true;
        const matchesTheme = themeFilter ? word.theme === themeFilter : true;
        const matchesTag = tagFilter ? word.tags.includes(tagFilter) : true;
        const matchesSearch = query
          ? [
              word.word,
              word.zhMeaning,
              word.esMeaning,
              word.enMeaning,
              word.example,
              word.notes,
              word.theme,
              word.studyDay,
              word.planDate || "",
              word.dueDate || "",
              word.status,
              word.tags.join(" ")
            ]
              .join(" ")
              .toLowerCase()
              .includes(query)
          : true;
        return matchesFavorite && matchesDue && matchesStatus && matchesDueDate && matchesDay && matchesTheme && matchesTag && matchesSearch;
      })
      .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || a.word.localeCompare(b.word));
  }, [dayFilter, dueDateFilter, onlyDue, onlyFavorites, search, state.words, statusFilter, tagFilter, themeFilter, today]);

  const filterOptions = useMemo(() => {
    const days = new Set<string>();
    const themes = new Set<string>();
    const tags = new Set<string>();

    state.words.forEach((word) => {
      if (word.studyDay) {
        days.add(word.studyDay);
      }
      if (word.theme) {
        themes.add(word.theme);
      }
      word.tags.forEach((tag) => tags.add(tag));
    });

    return {
      days: Array.from(days).sort((a, b) => a.localeCompare(b)),
      themes: Array.from(themes).sort((a, b) => a.localeCompare(b)),
      tags: Array.from(tags).sort((a, b) => a.localeCompare(b))
    };
  }, [state.words]);

  const reviewedWordCountToday = reviewedWordIdsToday.size;
  const ratingCounts = todayLogs.reduce(
    (result, item) => {
      result[item.rating] += 1;
      return result;
    },
    { known: 0, fuzzy: 0, unknown: 0 } as Record<ReviewRating, number>
  );

  function updateWord(updatedWord: VocabWord) {
    setState((current) => ({
      ...current,
      words: current.words.map((word) => (word.id === updatedWord.id ? updatedWord : word))
    }));
  }

  function updateDailyNewLimit(dailyNewLimit: number) {
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        dailyNewLimit
      }
    }));
  }

  function handleReview(rating: ReviewRating) {
    if (!currentWord) {
      return;
    }

    const reviewedWord = applyReview(currentWord, rating);
    setState((current) => {
      if (current.reviewLog.some((item) => item.wordId === currentWord.id && item.date === today)) {
        return current;
      }

      return {
        ...current,
        words: current.words.map((word) => (word.id === reviewedWord.id ? reviewedWord : word)),
        reviewLog: [...current.reviewLog, createReviewLogItem(currentWord.id, rating)]
      };
    });
    setShowAnswer(false);
  }

  function toggleFavorite(word: VocabWord) {
    updateWord({
      ...word,
      isFavorite: !word.isFavorite,
      updatedAt: new Date().toISOString()
    });
  }

  function speak(text: string, language: LanguageCode) {
    const currentVoices = voices.length > 0 ? voices : getAvailableVoices();
    if (currentVoices.length !== voices.length) {
      setVoices(currentVoices);
    }
    const result = speakText(text, language, currentVoices, speechSettings);
    setVoiceWarning(result.warning);
  }

  function updateSpeechSettings(nextSettings: SpeechSettings) {
    setSpeechSettings(nextSettings);
  }

  async function handleSignOut() {
    if (!supabase) {
      return;
    }
    await supabase.auth.signOut();
  }

  function handleTestCatalanVoice() {
    speak(catalanTestSentence, "ca");
  }

  async function handleCsvImport(file: File) {
    setIsImportingCsv(true);
    setCsvImportResult(null);

    try {
      const text = await file.text();
      await new Promise((resolve) => window.setTimeout(resolve, 0));
      const result = importAnkiCsv(text, state.words, () => createBrowserId("csv"));
      setState((current) => ({
        ...current,
        words: [...result.words, ...current.words]
      }));
      setCsvImportResult(result);
      setView("library");
    } catch {
      setCsvImportResult({
        words: [],
        imported: 0,
        skipped: 0,
        failed: 1
      });
    } finally {
      setIsImportingCsv(false);
    }
  }

  function handleAddWord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedWord = form.word.trim();
    const trimmedMeaning = form.zhMeaning.trim();

    if (!trimmedWord || !trimmedMeaning) {
      return;
    }

    const now = new Date().toISOString();
    const newWord: VocabWord = {
      id: createBrowserId("user"),
      language: form.language,
      word: trimmedWord,
      pronunciationHint: form.pronunciationHint.trim() || "可点击发音按钮听系统朗读",
      zhMeaning: trimmedMeaning,
      esMeaning: "",
      enMeaning: "",
      example: form.example.trim(),
      exampleZh: form.exampleZh.trim(),
      notes: form.notes.trim(),
      theme: "",
      studyDay: "",
      tags: [],
      ...createDefaultMemoryFields(),
      createdAt: now,
      updatedAt: now
    };

    setState((current) => ({
      ...current,
      words: [newWord, ...current.words]
    }));
    setForm(emptyForm);
    setView("review");
    setShowAnswer(false);
  }

  function resetAllData() {
    const confirmed = window.confirm("确定要重置词库和复习记录吗？这会清空你添加的单词。");
    if (confirmed) {
      const nextState = makeCloudSafeState(createInitialState());
      setState(nextState);
      if (session && supabase) {
        replaceCloudState(supabase, session.user.id, nextState)
          .then((nextSnapshot) => {
            syncSnapshotRef.current = nextSnapshot;
            setSyncStatus("已同步");
          })
          .catch((error) => {
            setSyncError(error instanceof Error ? error.message : "云端重置失败");
            setSyncStatus("同步失败，已保留本地缓存");
          });
      }
      setShowAnswer(false);
      setSearch("");
      setOnlyFavorites(false);
      setOnlyDue(false);
      setStatusFilter("all");
      setDueDateFilter("all");
      setDayFilter("");
      setThemeFilter("");
      setTagFilter("");
      setView("review");
    }
  }

  function handleImport() {
    const raw = importInputRef.current?.value.trim();
    if (!raw) {
      return;
    }

    try {
      setState(importState(raw));
      setView("library");
      if (importInputRef.current) {
        importInputRef.current.value = "";
      }
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "导入失败");
    }
  }

  if (!isReady) {
    return (
      <main className="app-shell centered-shell">
        <p className="loading-text">正在准备词库...</p>
      </main>
    );
  }

  if (!authReady) {
    return (
      <main className="app-shell centered-shell">
        <p className="loading-text">正在检查登录状态...</p>
      </main>
    );
  }

  if (!session) {
    return <LoginPage client={supabase} isConfigured={isSupabaseConfigured} error={syncError} />;
  }

  return (
    <main className="app-shell">
      <header className="top-bar">
        <div>
          <p className="eyebrow">加泰语 / 西班牙语</p>
          <h1>背单词</h1>
        </div>
        <div className="today-pill">
          <span>{todayQueue.length}</span>
          <small>今日任务</small>
        </div>
      </header>

      {voiceWarning ? <div className="voice-warning">{voiceWarning}</div> : null}

      <section className="screen">
        {view === "review" ? (
          <ReviewScreen
            word={currentWord}
            dueCount={todayQueue.length}
            reviewDueCount={reviewDueWords.length}
            newCount={todayNewWords.length}
            showAnswer={showAnswer}
            onShowAnswer={() => setShowAnswer(true)}
            onSpeak={speak}
            onReview={handleReview}
            onGoLibrary={() => setView("library")}
            onToggleFavorite={toggleFavorite}
          />
        ) : null}

        {view === "library" ? (
          <LibraryScreen
            words={filteredWords}
            search={search}
            onlyFavorites={onlyFavorites}
            onlyDue={onlyDue}
            statusFilter={statusFilter}
            dueDateFilter={dueDateFilter}
            dayFilter={dayFilter}
            themeFilter={themeFilter}
            tagFilter={tagFilter}
            filterOptions={filterOptions}
            csvImportResult={csvImportResult}
            isImportingCsv={isImportingCsv}
            onSearch={setSearch}
            onToggleOnlyFavorites={() => setOnlyFavorites((value) => !value)}
            onToggleOnlyDue={() => setOnlyDue((value) => !value)}
            onStatusFilter={setStatusFilter}
            onDueDateFilter={setDueDateFilter}
            onDayFilter={setDayFilter}
            onThemeFilter={setThemeFilter}
            onTagFilter={setTagFilter}
            onCsvImport={handleCsvImport}
            onSpeak={speak}
            onToggleFavorite={toggleFavorite}
          />
        ) : null}

        {view === "add" ? (
          <AddScreen form={form} onChange={setForm} onSubmit={handleAddWord} />
        ) : null}

        {view === "stats" ? (
          <StatsScreen
            totalWords={state.words.length}
            dueCount={reviewDueWords.length}
            newCount={todayNewWords.length}
            reviewedWordCountToday={reviewedWordCountToday}
            ratingCounts={ratingCounts}
            favoriteCount={state.words.filter((word) => word.isFavorite).length}
          />
        ) : null}

        {view === "settings" ? (
          <SettingsScreen
            state={state}
            dailyNewLimit={state.settings.dailyNewLimit}
            userEmail={session.user.email || ""}
            syncStatus={syncStatus}
            syncError={syncError}
            voices={voices}
            speechSettings={speechSettings}
            onSpeechSettingsChange={updateSpeechSettings}
            onTestCatalanVoice={handleTestCatalanVoice}
            onDailyNewLimitChange={updateDailyNewLimit}
            onSignOut={handleSignOut}
            onReset={resetAllData}
            onImport={handleImport}
            importInputRef={importInputRef}
          />
        ) : null}
      </section>

      <nav className="bottom-nav" aria-label="底部导航">
        {navItems.map((item) => (
          <button
            className={view === item.key ? "nav-button active" : "nav-button"}
            key={item.key}
            type="button"
            onClick={() => {
              setView(item.key);
              setShowAnswer(false);
            }}
          >
            <span className="nav-icon">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </main>
  );
}

function ReviewScreen({
  word,
  dueCount,
  reviewDueCount,
  newCount,
  showAnswer,
  onShowAnswer,
  onSpeak,
  onReview,
  onGoLibrary,
  onToggleFavorite
}: {
  word?: VocabWord;
  dueCount: number;
  reviewDueCount: number;
  newCount: number;
  showAnswer: boolean;
  onShowAnswer: () => void;
  onSpeak: (text: string, language: LanguageCode) => void;
  onReview: (rating: ReviewRating) => void;
  onGoLibrary: () => void;
  onToggleFavorite: (word: VocabWord) => void;
}) {
  if (!word) {
    return (
      <div className="empty-state">
        <p className="empty-kicker">今天已完成</p>
        <h2>没有到期单词了</h2>
        <p>可以休息一下，也可以进入词库继续预习或收藏重点词。</p>
        <button className="primary-button" type="button" onClick={onGoLibrary}>
          进入全部单词
        </button>
      </div>
    );
  }

  return (
    <div className="review-layout">
      <div className="review-meta">
        <span>今日还剩 {dueCount} 个</span>
        <span>复习 {reviewDueCount} · 新词 {newCount}</span>
        <span>{languageNames[word.language]}</span>
      </div>

      <article className="word-card review-card">
        <button
          className={word.isFavorite ? "favorite-button active" : "favorite-button"}
          type="button"
          aria-label="收藏重点单词"
          onClick={() => onToggleFavorite(word)}
        >
          ★
        </button>

        <div className="card-priority-zone">
          <p className="language-label">{languageNames[word.language]}</p>
          <h2 className="word-title">{word.word}</h2>
          <p className="pronunciation">{word.pronunciationHint}</p>

          <div className="audio-row primary-audio-row">
            <button className="ghost-button" type="button" onClick={() => onSpeak(word.word, word.language)}>
              播放单词
            </button>
          </div>

          <div className="rating-row priority-rating-row">
            <button className="rating-button known" type="button" onClick={() => onReview("known")}>
              认识
            </button>
            <button className="rating-button fuzzy" type="button" onClick={() => onReview("fuzzy")}>
              模糊
            </button>
            <button className="rating-button unknown" type="button" onClick={() => onReview("unknown")}>
              不认识
            </button>
          </div>
        </div>

        {!showAnswer ? (
          <button className="primary-button reveal-button" type="button" onClick={onShowAnswer}>
            显示答案
          </button>
        ) : (
          <div className="answer-panel">
            <div>
              <span className="field-label">中文释义</span>
              <p className="meaning">{word.zhMeaning}</p>
            </div>
            {word.esMeaning || word.enMeaning ? (
              <div>
                <span className="field-label">对照</span>
                <p className="muted">
                  {word.esMeaning ? `西语：${word.esMeaning}` : ""}
                  {word.esMeaning && word.enMeaning ? " · " : ""}
                  {word.enMeaning ? `英语：${word.enMeaning}` : ""}
                </p>
              </div>
            ) : null}
            <div>
              <span className="field-label">例句</span>
              <p>{word.example || "暂无例句"}</p>
              <p className="muted">{word.exampleZh || "暂无中文翻译"}</p>
              {word.example ? (
                <button className="ghost-button inline-audio-button" type="button" onClick={() => onSpeak(word.example, word.language)}>
                  播放例句
                </button>
              ) : null}
            </div>
            {word.theme || word.studyDay || word.tags.length > 0 ? (
              <div>
                <span className="field-label">计划信息</span>
                <div className="tag-row">
                  {word.studyDay ? <span>{word.studyDay}</span> : null}
                  {word.theme ? <span>{word.theme}</span> : null}
                  {word.tags.map((tag) => (
                    <span key={`${word.id}-answer-${tag}`}>{tag}</span>
                  ))}
                </div>
              </div>
            ) : null}
            <div>
              <span className="field-label">备注</span>
              <p className="muted">{word.notes || "暂无备注"}</p>
            </div>
            <div>
              <span className="field-label">记忆状态</span>
              <p className="muted">
                {word.status} · 计划 {word.planDate || "未安排"} · 下次 {word.dueDate || "未安排"} · 连续 {word.repetitions} · 间隔 {word.intervalDays} 天
              </p>
            </div>
          </div>
        )}
      </article>
    </div>
  );
}

function LibraryScreen({
  words,
  search,
  onlyFavorites,
  onlyDue,
  statusFilter,
  dueDateFilter,
  dayFilter,
  themeFilter,
  tagFilter,
  filterOptions,
  csvImportResult,
  isImportingCsv,
  onSearch,
  onToggleOnlyFavorites,
  onToggleOnlyDue,
  onStatusFilter,
  onDueDateFilter,
  onDayFilter,
  onThemeFilter,
  onTagFilter,
  onCsvImport,
  onSpeak,
  onToggleFavorite
}: {
  words: VocabWord[];
  search: string;
  onlyFavorites: boolean;
  onlyDue: boolean;
  statusFilter: "all" | WordStatus;
  dueDateFilter: DueDateFilter;
  dayFilter: string;
  themeFilter: string;
  tagFilter: string;
  filterOptions: { days: string[]; themes: string[]; tags: string[] };
  csvImportResult: CsvImportResult | null;
  isImportingCsv: boolean;
  onSearch: (value: string) => void;
  onToggleOnlyFavorites: () => void;
  onToggleOnlyDue: () => void;
  onStatusFilter: (value: "all" | WordStatus) => void;
  onDueDateFilter: (value: DueDateFilter) => void;
  onDayFilter: (value: string) => void;
  onThemeFilter: (value: string) => void;
  onTagFilter: (value: string) => void;
  onCsvImport: (file: File) => void;
  onSpeak: (text: string, language: LanguageCode) => void;
  onToggleFavorite: (word: VocabWord) => void;
}) {
  return (
    <div className="stack">
      <div className="search-panel">
        <label className="search-label" htmlFor="search">
          搜索单词 / 中文 / 西语 / 英语 / 标签 / 主题
        </label>
        <input
          id="search"
          className="text-input"
          value={search}
          placeholder="例如：casa、学习、咖啡"
          onChange={(event) => onSearch(event.target.value)}
        />
        <div className="filter-grid">
          <button className={onlyFavorites ? "filter-button active" : "filter-button"} type="button" onClick={onToggleOnlyFavorites}>
            只看重点 ★
          </button>
          <button className={onlyDue ? "filter-button active" : "filter-button"} type="button" onClick={onToggleOnlyDue}>
            今日待复习
          </button>
        </div>
        <div className="filter-grid">
          <select className="text-input" value={statusFilter} onChange={(event) => onStatusFilter(event.target.value as "all" | WordStatus)}>
            <option value="all">全部 status</option>
            <option value="new">new</option>
            <option value="learning">learning</option>
            <option value="review">review</option>
          </select>
          <select className="text-input" value={dueDateFilter} onChange={(event) => onDueDateFilter(event.target.value as DueDateFilter)}>
            <option value="all">全部 dueDate</option>
            <option value="today">今日到期</option>
            <option value="future">未来</option>
            <option value="unscheduled">未安排</option>
          </select>
        </div>
        <div className="filter-grid">
          <select className="text-input" value={dayFilter} onChange={(event) => onDayFilter(event.target.value)}>
            <option value="">全部 day</option>
            {filterOptions.days.map((day) => (
              <option value={day} key={day}>
                {day}
              </option>
            ))}
          </select>
          <select className="text-input" value={themeFilter} onChange={(event) => onThemeFilter(event.target.value)}>
            <option value="">全部 theme</option>
            {filterOptions.themes.map((theme) => (
              <option value={theme} key={theme}>
                {theme}
              </option>
            ))}
          </select>
        </div>
        <select className="text-input" value={tagFilter} onChange={(event) => onTagFilter(event.target.value)}>
          <option value="">全部 tags</option>
          {filterOptions.tags.map((tag) => (
            <option value={tag} key={tag}>
              {tag}
            </option>
          ))}
        </select>
      </div>

      <div className="import-panel">
        <div>
          <h2>导入 Anki / CSV 计划表</h2>
          <p>支持字段：day,date,theme,catalan,zh,es,en,tags</p>
        </div>
        <label className="file-button">
          {isImportingCsv ? "正在导入..." : "选择 CSV 文件"}
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={isImportingCsv}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                onCsvImport(file);
                event.target.value = "";
              }
            }}
          />
        </label>
        {csvImportResult ? (
          <p className="import-result">
            成功导入 {csvImportResult.imported} 条，跳过重复 {csvImportResult.skipped} 条，失败 {csvImportResult.failed} 条
          </p>
        ) : null}
      </div>

      <div className="library-list">
        {words.map((word) => (
          <article className="word-card compact-card" key={word.id}>
            <div className="compact-head">
              <div>
                <p className="language-label">{languageNames[word.language]}</p>
                <h2>{word.word}</h2>
              </div>
              <button
                className={word.isFavorite ? "favorite-button active" : "favorite-button"}
                type="button"
                aria-label="收藏重点单词"
                onClick={() => onToggleFavorite(word)}
              >
                ★
              </button>
            </div>
            <p className="meaning">{word.zhMeaning}</p>
            {word.esMeaning || word.enMeaning ? (
              <p className="muted">
                {word.esMeaning ? `西语：${word.esMeaning}` : ""}
                {word.esMeaning && word.enMeaning ? " · " : ""}
                {word.enMeaning ? `英语：${word.enMeaning}` : ""}
              </p>
            ) : null}
            <p className="muted">{word.example}</p>
            {word.theme || word.studyDay || word.tags.length > 0 ? (
              <div className="tag-row">
                {word.studyDay ? <span>{word.studyDay}</span> : null}
                {word.theme ? <span>{word.theme}</span> : null}
                {word.tags.map((tag) => (
                  <span key={`${word.id}-${tag}`}>{tag}</span>
                ))}
              </div>
            ) : null}
            <div className="compact-actions">
              <button className="ghost-button" type="button" onClick={() => onSpeak(word.word, word.language)}>
                单词发音
              </button>
              <span className="due-chip">{word.status}</span>
              <span className="due-chip">计划 {word.planDate || "未安排"}</span>
              <span className="due-chip">下次 {word.dueDate || "未安排"}</span>
              <span className="due-chip">连续 {word.repetitions}</span>
              <span className="due-chip">间隔 {word.intervalDays} 天</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function AddScreen({
  form,
  onChange,
  onSubmit
}: {
  form: typeof emptyForm;
  onChange: (nextForm: typeof emptyForm) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form className="form-panel" onSubmit={onSubmit}>
      <h2>添加单词</h2>
      <label>
        语言
        <select
          className="text-input"
          value={form.language}
          onChange={(event) => onChange({ ...form, language: event.target.value as LanguageCode })}
        >
          <option value="ca">加泰语 ca</option>
          <option value="es-ES">西班牙语 es-ES</option>
        </select>
      </label>
      <label>
        单词
        <input
          className="text-input"
          value={form.word}
          required
          onChange={(event) => onChange({ ...form, word: event.target.value })}
        />
      </label>
      <label>
        中文释义
        <input
          className="text-input"
          value={form.zhMeaning}
          required
          onChange={(event) => onChange({ ...form, zhMeaning: event.target.value })}
        />
      </label>
      <label>
        发音提示
        <input
          className="text-input"
          value={form.pronunciationHint}
          onChange={(event) => onChange({ ...form, pronunciationHint: event.target.value })}
        />
      </label>
      <label>
        例句
        <textarea
          className="text-input"
          value={form.example}
          rows={3}
          onChange={(event) => onChange({ ...form, example: event.target.value })}
        />
      </label>
      <label>
        例句中文翻译
        <textarea
          className="text-input"
          value={form.exampleZh}
          rows={3}
          onChange={(event) => onChange({ ...form, exampleZh: event.target.value })}
        />
      </label>
      <label>
        备注
        <textarea
          className="text-input"
          value={form.notes}
          rows={3}
          onChange={(event) => onChange({ ...form, notes: event.target.value })}
        />
      </label>
      <button className="primary-button" type="submit">
        保存并开始复习
      </button>
    </form>
  );
}

function StatsScreen({
  totalWords,
  dueCount,
  newCount,
  reviewedWordCountToday,
  ratingCounts,
  favoriteCount
}: {
  totalWords: number;
  dueCount: number;
  newCount: number;
  reviewedWordCountToday: number;
  ratingCounts: Record<ReviewRating, number>;
  favoriteCount: number;
}) {
  return (
    <div className="stats-grid">
      <StatCard label="今日待复习" value={dueCount} />
      <StatCard label="今日新词" value={newCount} />
      <StatCard label="已完成" value={reviewedWordCountToday} />
      <StatCard label="认识" value={ratingCounts.known} />
      <StatCard label="模糊" value={ratingCounts.fuzzy} />
      <StatCard label="不认识" value={ratingCounts.unknown} />
      <StatCard label="重点单词" value={favoriteCount} />
      <StatCard label="词库总量" value={totalWords} wide />
    </div>
  );
}

function StatCard({ label, value, wide = false }: { label: string; value: number; wide?: boolean }) {
  return (
    <article className={wide ? "stat-card wide" : "stat-card"}>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function SettingsScreen({
  state,
  dailyNewLimit,
  userEmail,
  syncStatus,
  syncError,
  voices,
  speechSettings,
  onSpeechSettingsChange,
  onTestCatalanVoice,
  onDailyNewLimitChange,
  onSignOut,
  onReset,
  onImport,
  importInputRef
}: {
  state: StoredVocabState;
  dailyNewLimit: number;
  userEmail: string;
  syncStatus: string;
  syncError: string;
  voices: SpeechSynthesisVoice[];
  speechSettings: SpeechSettings;
  onSpeechSettingsChange: (settings: SpeechSettings) => void;
  onTestCatalanVoice: () => void;
  onDailyNewLimitChange: (dailyNewLimit: number) => void;
  onSignOut: () => void;
  onReset: () => void;
  onImport: () => void;
  importInputRef: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const exportedText = exportState(state);
  const nextReviewDate = state.words
    .map((word) => word.dueDate)
    .filter((date): date is string => Boolean(date))
    .sort((a, b) => a.localeCompare(b))[0];
  const selectedVoice = findSelectedVoice(voices, speechSettings);
  const recommendedVoice = findRecommendedCatalanVoice(voices);
  const montseVoice = voices.find((voice) => voice.name.toLowerCase().includes("montse"));
  const hasCatalanVoice = voices.some(isCatalanVoice);
  const voiceInfos = voices.map(toVoiceInfo);

  return (
    <div className="settings-panel">
      <section>
        <h2>应用状态</h2>
        <p>数据保存在当前浏览器。换手机或清理浏览器数据前，可以先复制备份。</p>
        <div className="settings-list">
          <span>登录账号：{userEmail}</span>
          <span>云同步：{syncStatus}</span>
          <span>加泰语发音：ca-ES</span>
          <span>西班牙语发音：es-ES</span>
          <span>每日新词上限：{dailyNewLimit}</span>
          <span>下一次复习：{nextReviewDate || addDaysToDateKey(0)}</span>
        </div>
        {syncError ? <p className="muted">同步提示：{syncError}</p> : null}
        <button className="secondary-button settings-action-button" type="button" onClick={onSignOut}>
          退出登录
        </button>
      </section>

      <section>
        <h2>复习计划</h2>
        <label>
          每日新词上限
          <input
            className="text-input"
            type="number"
            min={1}
            max={200}
            value={dailyNewLimit}
            onChange={(event) => {
              const nextValue = Number(event.target.value);
              if (!Number.isNaN(nextValue)) {
                onDailyNewLimitChange(Math.min(200, Math.max(1, Math.round(nextValue))));
              }
            }}
          />
        </label>
        <p>到期复习词不受这个限制；这个数字只限制每天从计划表里推进多少个未学习新词。</p>
      </section>

      <section>
        <h2>加泰语发音设置</h2>
        <p>
          当前选择：
          {selectedVoice ? `${selectedVoice.name} (${selectedVoice.lang})` : "尚未选择"}
        </p>
        <label>
          加泰语 voice
          <select
            className="text-input"
            value={speechSettings.catalanVoiceURI}
            onChange={(event) => {
              const voice = voices.find((item) => item.voiceURI === event.target.value);
              onSpeechSettingsChange({
                ...speechSettings,
                catalanVoiceURI: voice?.voiceURI || "",
                catalanVoiceName: voice?.name || "",
                catalanVoiceLang: voice?.lang || ""
              });
            }}
          >
            <option value="">自动选择加泰语 voice</option>
            {voices.map((voice) => (
              <option value={voice.voiceURI} key={`${voice.voiceURI}-${voice.name}`}>
                {voice.name} · {voice.lang}
              </option>
            ))}
          </select>
        </label>
        <label>
          语速
          <select
            className="text-input"
            value={speechSettings.rate}
            onChange={(event) =>
              onSpeechSettingsChange({
                ...speechSettings,
                rate: Number(event.target.value) as SpeechRate
              })
            }
          >
            <option value={0.75}>慢速 0.75</option>
            <option value={1}>正常 1.0</option>
            <option value={1.15}>稍快 1.15</option>
          </select>
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={speechSettings.autoSpeak}
            onChange={(event) =>
              onSpeechSettingsChange({
                ...speechSettings,
                autoSpeak: event.target.checked
              })
            }
          />
          自动播放当前单词发音
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={speechSettings.allowCatalanFallback}
            onChange={(event) =>
              onSpeechSettingsChange({
                ...speechSettings,
                allowCatalanFallback: event.target.checked
              })
            }
          />
          没有加泰语 voice 时，允许使用系统默认语音 fallback
        </label>
        <button className="secondary-button" type="button" onClick={onTestCatalanVoice}>
          测试加泰语发音
        </button>
      </section>

      <section>
        <h2>语音诊断</h2>
        <p>
          {hasCatalanVoice
            ? "已检测到可用于加泰语的语音。"
            : "当前浏览器没有检测到加泰语语音，请检查系统是否已安装 Catalan/Català 语音。"}
        </p>
        <div className="settings-list">
          <span>Montse：{montseVoice ? `${montseVoice.name} (${montseVoice.lang})` : "未检测到"}</span>
          <span>推荐 voice：{recommendedVoice ? `${recommendedVoice.name} (${recommendedVoice.lang})` : "无"}</span>
          <span>可用 voices：{voices.length}</span>
        </div>
        <div className="voice-list">
          {voiceInfos.map((voice) => (
            <article className="voice-card" key={`${voice.voiceURI}-${voice.name}`}>
              <strong>{voice.name}</strong>
              <span>lang: {voice.lang || "未知"}</span>
              <span>default: {String(voice.default)}</span>
              <span>localService: {String(voice.localService)}</span>
            </article>
          ))}
          {voiceInfos.length === 0 ? <p className="muted">当前浏览器暂时没有返回 voice 列表。</p> : null}
        </div>
      </section>

      <section>
        <h2>导出备份</h2>
        <textarea className="text-input backup-box" readOnly value={exportedText} />
      </section>

      <section>
        <h2>导入备份</h2>
        <textarea ref={importInputRef} className="text-input backup-box" placeholder="把备份 JSON 粘贴到这里" />
        <button className="secondary-button" type="button" onClick={onImport}>
          导入备份
        </button>
      </section>

      <section>
        <h2>重置</h2>
        <button className="danger-button" type="button" onClick={onReset}>
          重置为内置词库
        </button>
      </section>
    </div>
  );
}
