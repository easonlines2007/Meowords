"use client";

import { prepareChime } from "@/lib/chime";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Settings, Images, CalendarCheck, Check } from "lucide-react";
import { flushSync } from "react-dom";
import { dailyScene, scenes, storyAsset, type Mode } from "@/lib/session";
import { toDateKey, addDaysToDateKey } from "@/lib/date";
import { Home } from "./Home";
import { TabBar } from "./TabBar";
import { Launch } from "./Launch";
import { type ViewKey, type VocabState } from "@/types/vocab";
import { Conflict, LEGACY_KEY, loadLibrary, openLibrary, persist } from "@/lib/storage";
import { getVoices, stopSpeech } from "@/lib/speech";
import { dailyPlan, streak } from "@/lib/review";
import { download, makeActions, Dialog } from "./shared";
import { Learn } from "./Learn";
import { Books } from "./Books";
import { Stats } from "./Stats";
import { Preferences } from "./Preferences";

export function VocabApp() {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadLibrary>>>();
  const dataRef = useRef(data);
  dataRef.current = data;
  const db = useRef<Awaited<ReturnType<typeof openLibrary>> | null>(null);
  const saving = useRef(false);
  const [error, setError] = useState(false);
  const [message, setMessage] = useState("");
  const messageTimer = useRef<number>(0);
  const [view, setView] = useState<ViewKey>("learn");
  const [openBook, setOpenBook] = useState<string>();
  const [booksReset, setBooksReset] = useState(0);
  const [mode, setMode] = useState<Mode | null>(null);
  const [dark, setDark] = useState(false);
  useLayoutEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setDark(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const [dialog, open] = useState<"calendar" | "scenes" | null>(null);
  const [preview, choose] = useState<{ day: string; name: string }>();
  useEffect(() => {
    try {
      const item = JSON.parse(localStorage.getItem("mot-background") || "null");
      if (item && scenes.some(([id]) => id === item.name)) choose(item);
    } catch {
      /* Optional display preference. */
    }
  }, []);
  function setPreview(next?: { day: string; name: string }) {
    choose(next);
    try {
      localStorage.setItem("mot-background", JSON.stringify(next || null));
    } catch {}
  }
  const [now, setNow] = useState(() => new Date());

  const notify = useCallback((text: string) => {
    clearTimeout(messageTimer.current);
    setMessage(text);
    messageTimer.current = window.setTimeout(() => setMessage(""), 3800);
  }, []);

  useEffect(() => {
    getVoices();
    let disposed = false;
    async function init() {
      const library = await openLibrary();
      if (disposed) {
        library.close();
        return;
      }
      db.current = library;
      const snapshot = await loadLibrary(library, window.localStorage);
      if (!disposed) setData(snapshot);
    }
    init().catch(() => {
      if (!disposed) setError(true);
    });
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => notify("离线缓存不可用，联网时仍可学习"));
    const tick = () => setNow(new Date());
    const intervalTick = () => {
      if (!document.hidden) tick();
    };
    const timer = setInterval(intervalTick, 10000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      disposed = true;
      db.current?.close();
      db.current = null;
      clearInterval(timer);
      clearTimeout(messageTimer.current);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
      stopSpeech();
    };
  }, [notify]);

  const save = useCallback(
    async (next: VocabState) => {
      const current = dataRef.current;
      if (!current || !db.current || saving.current) return false;
      saving.current = true;
      try {
        const revision = await persist(db.current, current.state, next, current.revision);
        setData({ state: next, revision });
        setNow(new Date());
        return true;
      } catch (reason) {
        if (reason instanceof Conflict) {
          setData(await loadLibrary(db.current, window.localStorage));
          notify("其他标签页已更新数据，已重新载入，请重试");
        } else notify("保存失败，请检查浏览器剩余空间后重试");
        return false;
      } finally {
        saving.current = false;
      }
    },
    [notify]
  );

  function transition(change: () => void) {
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      change();
      return;
    }
    document.startViewTransition(() => flushSync(change));
  }
  const go = useCallback(
    (next: ViewKey, bookId?: string) => {
      stopSpeech();
      if (next === view && !mode && !bookId) {
        if (next === "books") setBooksReset((n) => n + 1);
        window.scrollTo({
          top: 0,
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
        });
        return;
      }
      // Only the keyed page animates on tab changes. Keep the tab bar live for rapid taps.
      setMessage("");
      setMode(null);
      setView(next);
      setOpenBook(bookId);
      window.scrollTo(0, 0);
    },
    [view, mode]
  );

  const state = data?.state;
  const date = now.toDateString();
  const days = useMemo(() => streak(state?.reviewLog ?? [], now), [state?.reviewLog, date]);
  const today = toDateKey(now);
  const scene = preview?.day === today ? preview.name : dailyScene(now);
  const theme = dark
    ? mode
      ? "#211a16"
      : view === "learn"
        ? "#30221d"
        : "#1e1a18"
    : mode
      ? "#f5ecdf"
      : view === "learn"
        ? "#f7eddc"
        : "#f8f4ee";
  useLayoutEffect(() => {
    document.documentElement.style.setProperty("--surface", theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme);
  }, [theme]);

  const app = useMemo(() => (state ? makeActions(state, save, notify) : null), [state, save, notify]);
  const book = useMemo(() => state?.books.find((b) => b.id === state.activeId), [state?.books, state?.activeId]);
  const words = useMemo(
    () => (state && book ? state.words.filter((w) => w.bookId === book.id) : []),
    [state?.words, book?.id]
  );
  const plan = useMemo(() => (book ? dailyPlan(words, book.limit, now) : null), [words, book?.limit, now]);
  const checkins = useMemo(
    () => (state ? new Set([...(state.checkins || []), ...state.reviewLog.map((log) => log.date)]) : new Set<string>()),
    [state?.checkins, state?.reviewLog]
  );

  if (error)
    return (
      <main className="shell">
        <div className="panel stack">
          <h2>无法打开本地词库</h2>
          <p>请检查浏览器存储权限或旧版数据格式。原始数据未被覆盖。</p>
          <button
            className="secondary"
            onClick={() => {
              try {
                const legacy = localStorage.getItem(LEGACY_KEY);
                if (legacy) download(legacy, "legacy.json");
                else alert("没有找到旧版数据");
              } catch {
                alert("无法读取浏览器存储");
              }
            }}
          >
            下载旧版原始数据
          </button>
          <button className="primary" onClick={() => location.reload()}>
            重新加载
          </button>
        </div>
      </main>
    );
  if (!state || !app || !book || !plan)
    return (
      <div className="landing">
        <Launch ready={false} />
      </div>
    );
  const signed = checkins.has(today);
  const currentState = state;
  async function checkIn() {
    if (signed) return;
    const play = prepareChime("checkin");
    if (await save({ ...currentState, checkins: [...(currentState.checkins || []), today] })) {
      open(null);
      play?.();
    }
  }
  const launch = (next: Mode | null) => {
    stopSpeech();
    transition(() => {
      setMode(next);
      setNow(new Date());
      window.scrollTo(0, 0);
    });
  };
  const study = { app, book, words, plan, now, launch };

  return (
    <div className={mode ? "immersive" : view === "learn" ? "landing" : "innerPage"}>
      <Launch ready />
      <div
        className="ambient"
        aria-hidden
        style={{ "--scene-art": `url("${storyAsset(scene)}")` } as React.CSSProperties}
      />
      <div className="wallpaper" aria-hidden />
      {!mode && (
        <header className="top">
          <div className="shell bar">
            <button className="brand" onClick={() => go("learn")}>
              <span className="logo" />
              Meowords
            </button>
            <TabBar view={view} select={go} />
            <div className="utilities">
              {signed && (
                <button className="dateCheck" onClick={() => open("calendar")}>
                  <CalendarCheck />
                  已签到
                </button>
              )}
              {view === "learn" && (
                <button className="iconBtn" aria-label="每日背景" onClick={() => open("scenes")}>
                  <Images />
                </button>
              )}
              <button
                aria-label="设置"
                aria-current={view === "settings" ? "page" : undefined}
                title="设置"
                className="iconBtn"
                onClick={() => go(view === "settings" ? "learn" : "settings")}
              >
                <Settings />
              </button>
            </div>
          </div>
        </header>
      )}
      <main className="shell" key={mode || view}>
        {view === "learn" &&
          (mode ? (
            <Learn key={state.activeId + mode} {...study} mode={mode} />
          ) : (
            <Home
              {...study}
              scene={scene}
              checkIn={signed ? undefined : checkIn}
              browse={(id) => go("books", id)}
            />
          ))}
        {view === "books" && (
          <Books app={app} now={now} initialId={openBook} resetTick={booksReset} learn={() => go("learn")} />
        )}
        {view === "stats" && <Stats app={app} now={now} browse={(id) => go("books", id)} />}
        {view === "settings" && (
          <Preferences
            app={app}
            scenes={() => open("scenes")}
            books={() => go("books")}
            calendar={() => open("calendar")}
          />
        )}
      </main>
      {dialog === "calendar" && (
        <Dialog title="签到日历" close={() => open(null)}>
          <div className="stack">
            <div className="weekDays">
              {Array.from("一二三四五六日", (day, i) => {
                const key = addDaysToDateKey(i - ((now.getDay() + 6) % 7), now);
                return (
                  <div key={day} className={key === today ? "today" : ""}>
                    {day}
                    <b>{checkins.has(key) ? <Check /> : Number(key.slice(-2))}</b>
                  </div>
                );
              })}
            </div>
            <div className="spread">
              <span>连续学习 {days} 天</span>
              <span>
                今日完成 {plan.done} / {plan.total} 词
              </span>
            </div>
            <button className="primary" disabled={checkins.has(today)} onClick={checkIn}>
              {checkins.has(today) ? "今日已签到" : "今日签到"}
            </button>
          </div>
        </Dialog>
      )}
      {dialog === "scenes" && (
        <Dialog title="每日背景" close={() => open(null)}>
          <div className="stack">
            <p className="muted">每天一幅插画。手动选择只对今天生效。</p>
            <div className="scenes">
              {scenes.map(([name, label]) => (
                <button
                  key={name}
                  aria-pressed={scene === name}
                  onClick={() => {
                    setPreview({ name, day: today });
                    open(null);
                  }}
                >
                  <span style={{ backgroundImage: `url("${storyAsset(name)}")` }} />
                  {label}
                  {name === scene && <Check />}
                </button>
              ))}
            </div>
            <button
              className="secondary"
              onClick={() => {
                setPreview(undefined);
                open(null);
              }}
            >
              恢复每日轮换
            </button>
          </div>
        </Dialog>
      )}
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </div>
  );
}
