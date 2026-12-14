import { useState } from "react";
import { addDaysToDateKey, toDateKey } from "@/lib/date";
import { choices, gradeLabels } from "@/lib/review";
import type { VocabState } from "@/types/vocab";

export function Stats({ state, now, days }: { state: VocabState; now: Date; days: number }) {
  const [bookId, setBookId] = useState("");
  const words = state.words.filter((word) => !bookId || word.bookId === bookId);
  const ids = new Set(words.map((word) => word.id));
  const logs = state.reviewLog.filter((log) => ids.has(log.wordId));
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDaysToDateKey(i - 6, now);
    return { date, count: new Set(logs.filter((log) => log.date === date).map((log) => log.wordId)).size };
  });
  const peak = Math.max(1, ...week.map((d) => d.count));
  const total = words.filter((w) => w.firstLearnedAt).length;
  const mastered = words.filter((w) => w.mastered).length;
  const future = Array.from({ length: 7 }, (_, i) => {
    const date = addDaysToDateKey(i + 1, now);
    const count = words.filter((w) => w.memory && !w.mastered && toDateKey(new Date(w.memory.due)) === date).length;
    return { date, count };
  });
  return (
    <>
      <div className="pageHead spread">
        <h1>学习统计</h1>
        <select aria-label="统计范围" value={bookId} onChange={(e) => setBookId(e.target.value)}>
          <option value="">全部词书</option>
          {state.books.map((b) => (
            <option value={b.id} key={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>
      <div className="stack">
        <section className="panel totals">
          {[
            ["今日学习", week[6].count],
            ["累计已学", total],
            ["已掌握", mastered],
            ["连续学习天数", days]
          ].map(([label, count]) => (
            <div key={label}>
              <p className="muted">{label}</p>
              <strong>{count}</strong>
            </div>
          ))}
        </section>
        <div className="preferences">
          <section className="panel stack">
            <h2>近七天学习词数</h2>
            <div className="chart">
              {week.map(({ date, count }) => (
                <div key={date}>
                  <b>{count}</b>
                  <span style={{ height: Math.max(2, (130 * count) / peak) }} />
                  <small>{date.slice(5).replace("-", "/")}</small>
                </div>
              ))}
            </div>
          </section>
          <section className="panel stack">
            <h2>评分记录 · {logs.length} 次</h2>
            {([...choices, "mastered"] as const).map((key) => {
              const count = logs.filter((log) => log.rating === key).length;
              return (
                <div key={key} className="score">
                  <span>{key === "mastered" ? "已掌握" : gradeLabels[key]}</span>
                  <progress max={logs.length || 1} value={count} aria-label={key} />
                  <b>{count}</b>
                </div>
              );
            })}
          </section>
        </div>
        <section className="panel stack">
          <h2>未来七天待复习</h2>
          <div className="future">
            {future.map(({ date, count }) => (
              <div key={date}>
                <small>{date.slice(5).replace("-", "/")}</small>
                <b>{count}</b>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
