"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChartColumn, GraduationCap, Settings, Images, CalendarCheck, Check } from "lucide-react";
import { flushSync } from "react-dom";
import { dailyScene, scenes, type Mode } from "@/lib/session";
import { toDateKey, addDaysToDateKey } from "@/lib/date";
import { Home } from "./Home";
import { type ViewKey, type VocabState } from "@/types/vocab";
import { Conflict, LEGACY_KEY, loadLibrary, openLibrary, persist } from "@/lib/storage";
import { getVoices, stopSpeech } from "@/lib/speech";
import { dailyPlan, streak } from "@/lib/review";
import { download, makeActions, Dialog } from "./shared";
import { Learn } from "./Learn";
import { Books } from "./Books";
import { Stats } from "./Stats";
import { Preferences } from "./Preferences";

// Sampled from the top of each portrait crop for iOS system surfaces.
const skyColors: Record<string, string> = {
  rose: "#a4a1df",
  tide: "#a9d7de",
  ridge: "#9fc0f0",
  glacier: "#9cb6db",
  honey: "#e4d2c6",
  meadow: "#bdd3bb",
  cloud: "#9bafef"
};

const tabs = [
  { id: "learn", label: "学习", icon: GraduationCap },
  { id: "books", label: "词书", icon: BookOpen },
  { id: "stats", label: "统计", icon: ChartColumn }
] as const;

export function VocabApp() {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadLibrary>>>();
  const db = useRef<Awaited<ReturnType<typeof openLibrary>> | null>(null);
  const saving = useRef(false);
  const [error, setError] = useState(false);
  const [message, setMessage] = useState("");
  const messageTimer = useRef<number>(0);
  const [view, setView] = useState<ViewKey>("learn");
  const [openBook, setOpenBook] = useState<string>();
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
    const timer = setInterval(tick, 10000);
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

  async function save(next: VocabState) {
    if (!data || !db.current || saving.current) return false;
    saving.current = true;
    try {
      const revision = await persist(db.current, data.state, next, data.revision);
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
  }

  function transition(change: () => void) {
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      change();
      return;
    }
    document.startViewTransition(() => flushSync(change));
  }
  function go(next: ViewKey, bookId?: string) {
    stopSpeech();
    transition(() => {
      setMessage("");
      setMode(null);
      setView(next);
      setOpenBook(bookId);
      window.scrollTo(0, 0);
    });
  }

  const date = now.toDateString();
  const days = useMemo(() => streak(data?.state.reviewLog ?? [], now), [data?.state.reviewLog, date]);
  const today = toDateKey(now);
  const scene = preview?.day === today ? preview.name : dailyScene(now);
  const sky = skyColors[scene];
  // Match the composited wallpaper so iOS never sees a separate status strip.
  const base = dark ? [16, 15, 26] : [255, 255, 255];
  const opacity = dark ? (mode ? 0.15 : 0.43) : mode ? 0.5 : 1;
  const blended =
    "#" +
    base
      .map((channel, i) =>
        Math.round(parseInt(sky.slice(1 + i * 2, 3 + i * 2), 16) * opacity + channel * (1 - opacity))
          .toString(16)
          .padStart(2, "0")
      )
      .join("");
  const theme = view === "learn" ? blended : dark ? "#16151b" : "#f6f5f7";
  useLayoutEffect(() => {
    document.documentElement.style.setProperty("--surface", theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme);
  }, [theme]);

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
  if (!data)
    return (
      <div className="loading" role="status">
        正在打开词书…
      </div>
    );
  const state = data.state;
  const app = makeActions(state, save, notify);
  const book = state.books.find((b) => b.id === state.activeId)!;
  const words = state.words.filter((w) => w.bookId === book.id);
  const plan = dailyPlan(words, book.limit, now);
  const checkins = new Set([...(state.checkins || []), ...state.reviewLog.map((log) => log.date)]);
  const signed = checkins.has(today);
  async function checkIn() {
    if (!signed && (await save({ ...state, checkins: [...(state.checkins || []), today] }))) open(null);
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
    <div
      className={mode ? "immersive" : view === "learn" ? "landing" : "innerPage"}
      data-scene={scene}
      style={{ "--scene": "url(/scenes/" + scene + ".webp)" } as React.CSSProperties}
    >
      <div className="wallpaper" key={scene} aria-hidden />
      {!mode && (
        <header className="top">
          <div className="shell bar">
            <button className="brand" onClick={() => go("learn")}>
              <span className="logo" />
              Meowords
            </button>
            <nav aria-label="主导航" data-tab={view}>
              {tabs.map(({ id, label, icon: Icon }) => (
                <button key={id} onClick={() => go(id)} aria-current={view === id ? "page" : undefined}>
                  <Icon />
                  {label}
                </button>
              ))}
            </nav>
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
            <Home {...study} checkIn={signed ? undefined : checkIn} browse={(id) => go("books", id)} />
          ))}
        {view === "books" && <Books app={app} now={now} initialId={openBook} learn={() => go("learn")} />}
        {view === "stats" && <Stats app={app} now={now} />}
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
            <p className="muted">每天自动轮换。今天也可以自己选一张，明天恢复轮换。</p>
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
                  <span style={{ backgroundImage: "url(/scenes/" + name + ".webp)" }} />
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
