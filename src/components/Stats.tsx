import { choices, gradeLabels } from "@/lib/review";
import { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Flame,
  SlidersHorizontal,
  Star
} from "lucide-react";
import { insights, duration } from "@/lib/insights";
import { toDateKey } from "@/lib/date";
import { Cover, Dialog, LimitDialog, type Actions } from "./shared";

export function Stats({ app, now, browse }: { app: Actions; now: Date; browse: (id?: string) => void }) {
  const { state, save } = app;
  const activeBook = state.books.find((b) => b.id === state.activeId) ?? state.books[0];
  const [bookId, book] = useState("");
  const [span, setSpan] = useState(7);
  const [selected, select] = useState("");
  const [popup, show] = useState<"books" | "limit" | null>(null);
  const close = () => show(null);
  const activeWordCount = useMemo(
    () => state.words.filter((w) => w.bookId === activeBook.id).length,
    [state.words, activeBook.id]
  );
  const [scrubbing, setScrubbing] = useState(false);
  const gesture = useRef<{ id: number; x: number; y: number; active: boolean; locked: boolean }>({
    id: -1,
    x: 0,
    y: 0,
    active: false,
    locked: false
  });
  const date = toDateKey(now);
  const data = useMemo(() => insights(state, now, bookId, span), [state, date, bookId, span]);
  const { series, total, learned, size, mastered, tricky, future } = data;
  const today = series[series.length - 1];
  const point = series.find((p) => p.date === selected) ?? today;
  function pickAt(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.max(0, Math.min(span - 1, Math.floor(((e.clientX - rect.left) * span) / rect.width)));
    select(series[i].date);
  }
  function onScrubStart(e: React.PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary) return;
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, active: true, locked: false };
    pickAt(e);
  }
  function onScrubMove(e: React.PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g.active || g.id !== e.pointerId) return;
    if (!g.locked) {
      const dx = Math.abs(e.clientX - g.x);
      const dy = Math.abs(e.clientY - g.y);
      if (dx < 6 && dy < 6) return;
      if (dy > dx) {
        g.active = false;
        return;
      }
      g.locked = true;
      setScrubbing(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
    }
    pickAt(e);
  }
  function onScrubEnd(e: React.PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (g.id !== e.pointerId) return;
    const wasLocked = g.locked;
    g.active = false;
    g.locked = false;
    if (wasLocked) {
      setScrubbing(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    }
  }
  const peak = Math.max(1, ...series.map((p) => p.count));
  const ratio = size ? Math.round((100 * learned) / size) : 0;
  const rate = total.attempts ? Math.round((total.correct * 100) / total.attempts) + "%" : "—";
  return (
    <>
      <div className="pageHead spread">
        <h1>学习统计</h1>
        <select
          aria-label="统计范围"
          value={bookId}
          onChange={(e) => {
            book(e.target.value);
            select("");
          }}
        >
          <option value="">全部词书</option>
          {state.books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>
      <div className="insights stack">
        <button
          type="button"
          className="panel currentBookSwitch"
          onClick={() => show("books")}
          aria-label={"切换词书，当前" + activeBook.name}
        >
          <Cover book={activeBook} />
          <span className="currentBookInfo">
            <small>当前词书</small>
            <b>{activeBook.name}</b>
            <span>
              {activeWordCount} 词 · {activeBook.limit ? "每日 " + activeBook.limit + " 新词" : "仅复习"}
            </span>
          </span>
          <span className="currentBookAction">
            切换
            <ChevronDown />
          </span>
        </button>
        <section className="panel statsHero">
          <div className="spread">
            <h2>今日学习</h2>
            <span className="streak">
              <Flame />
              连续 {data.streak} 天
            </span>
          </div>
          <div className="metrics">
            <div>
              <strong>{today.fresh}</strong>
              <span>新学词数</span>
            </div>
            <div>
              <strong>{today.reviews}</strong>
              <span>复习词数</span>
            </div>
            <div>
              <strong>{duration(today.seconds, today.timed)}</strong>
              <span>专注时长</span>
            </div>
          </div>
          <div className="statsFoot">
            <CalendarDays />
            累计学习 {data.active} 天<span />
            已掌握 {mastered} 词
          </div>
        </section>
        <section className="panel trend">
          <div className="spread">
            <h2>学习趋势</h2>
            <div className="segmented">
              {[7, 30].map((n) => (
                <button
                  key={n}
                  aria-pressed={span === n}
                  onClick={() => {
                    setSpan(n);
                    select("");
                  }}
                >
                  {n} 天
                </button>
              ))}
            </div>
          </div>
          <div className="legend">
            <span>新学 {total.fresh}</span>
            <span>复习 {total.reviews}</span>
          </div>
          <div
            key={span}
            className={"bars" + (span === 30 ? " monthly" : "") + (scrubbing ? " scrubbing" : "")}
            role="group"
            aria-label="每日词数"
            onPointerDown={onScrubStart}
            onPointerMove={onScrubMove}
            onPointerUp={onScrubEnd}
            onPointerCancel={onScrubEnd}
          >
            {series.map((d, i) => (
              <button
                key={d.date}
                aria-label={d.date + " 新学 " + d.fresh + " 复习 " + d.reviews}
                aria-pressed={d.date === point.date}
                onClick={() => select(d.date)}
              >
                <span className="barSpace">
                  {span === 7 && <small>{d.count}</small>}
                  <i
                    style={{ height: Math.max(3, (92 * d.count) / peak) + "px", animationDelay: i * 9 + "ms" }}
                    data-empty={!d.count}
                  >
                    <b style={{ height: (d.count ? (100 * d.fresh) / d.count : 0) + "%" }} />
                  </i>
                </span>
                {(span === 7 || i % 7 === 0) && <span className="axis">{d.date.slice(5).replace("-", "/")}</span>}
              </button>
            ))}
          </div>
          <div className="dayReadout" aria-live="polite">
            <b>{point === today ? "今天" : point.date.slice(5).replace("-", "/")}</b>
            <span>新学 {point.fresh}</span>
            <span>复习 {point.reviews}</span>
            <span>
              <Clock3 />
              {duration(point.seconds, point.timed)}
            </span>
          </div>
          <div className="spread period">
            <span>近 {span} 天独立想起</span>
            <strong>{rate}</strong>
          </div>
          <div className="memoryScale">
            <i style={{ width: total.attempts ? rate : "0%" }} />
          </div>
          <details>
            <summary>统计说明</summary>
            <p className="muted">
              新学和复习分别按天、按单词去重。独立想起 {total.correct} 次，共评分 {total.attempts}{" "}
              次。直接标熟、自由练习和拼写不计入评分。时长从新版起按完成的词记录，排除后台时间，每道题最多计入两分钟。横线表示没有记录。
            </p>
          </details>
        </section>
        <section className="panel">
          <div className="spread">
            <h2>词书进度</h2>
            <b>{ratio}%</b>
          </div>
          <div className="memoryScale">
            <i style={{ width: ratio + "%" }} />
          </div>
          <div className="spread muted">
            <span>
              已学 {learned} / {size}
            </span>
            <span>剩余 {size - learned} 词</span>
          </div>
        </section>
        <details className="panel ratingHistory">
          <summary>累计评分 · {data.logCount} 次</summary>
          {([...choices, "mastered"] as const).map((key) => (
            <div key={key} className="score">
              <span>{key === "mastered" ? "已掌握" : gradeLabels[key]}</span>
              <progress aria-label={key} max={data.logCount || 1} value={data.ratings[key]} />
              <b>{data.ratings[key]}</b>
            </div>
          ))}
        </details>
        <section className="panel">
          <h2>未来七天待复习</h2>
          <div className="dueWeek">
            {future.map((d, i) => (
              <div key={d.date}>
                <small>{i === 0 ? "明天" : d.date.slice(5).replace("-", "/")}</small>
                <b data-busy={!!d.count}>{d.count}</b>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="spread">
            <h2>需要巩固</h2>
            <small className="muted">近 {span} 天 · 模糊或忘记</small>
          </div>
          {!tricky.length ? (
            <p className="noMiss">
              <CheckCircle2 />
              暂无需要巩固的记录
            </p>
          ) : (
            tricky.map(({ word, count }) => (
              <button key={word.id} className="weakWord" onClick={() => app.play(word.word, word.language)}>
                <AudioLines />
                <span>
                  <b dir="auto" lang={word.language}>
                    {word.word}
                  </b>
                  <small dir="auto">{word.zhMeaning}</small>
                </span>
                <strong>{count} 次</strong>
              </button>
            ))
          )}
        </section>
      </div>
      {popup === "books" && (
        <Dialog title="我的学习" close={close}>
          <div className="stack">
            {state.books.map((b) => {
              const list = state.words.filter((w) => w.bookId === b.id);
              return (
                <button
                  key={b.id}
                  className="switchBook"
                  onClick={async () => {
                    if (b.id === activeBook.id || (await save({ ...state, activeId: b.id }))) {
                      if (bookId && bookId === activeBook.id) book(b.id);
                      close();
                    }
                  }}
                >
                  <Cover book={b} />
                  <span className="summaryText">
                    <b>{b.name}</b>
                    <span>
                      已学 {list.filter((w) => w.firstLearnedAt).length} / {list.length} 词
                    </span>
                  </span>
                  {activeBook.id === b.id && <Check />}
                </button>
              );
            })}
            <button className="sheetAction" onClick={() => show("limit")}>
              <span className="row">
                <SlidersHorizontal />
                每日新词目标
              </span>
              <small>{activeBook.limit} 词</small>
            </button>
            <button className="sheetAction" onClick={() => browse(activeBook.id)}>
              <span className="row">
                <Star />
                查看词表和收藏
              </span>
              <ArrowRight />
            </button>
            <button className="primary" onClick={() => browse()}>
              管理或导入词书
            </button>
          </div>
        </Dialog>
      )}
      {popup === "limit" && <LimitDialog book={activeBook} app={app} close={close} />}
    </>
  );
}
