import { greeting as salutation } from "@/lib/date";
import { useMemo, useState } from "react";
import { CalendarCheck, ArrowUpRight } from "lucide-react";
import { Dialog, LimitDialog, type Actions } from "./shared";
import type { Plan } from "@/lib/review";
import { storyAsset, type Mode } from "@/lib/session";
import type { Book, VocabWord } from "@/types/vocab";

export interface StudyProps {
  app: Actions;
  book: Book;
  words: VocabWord[];
  plan: Plan;
  now: Date;
  launch: (mode: Mode | null) => void;
}

export function Home({
  app,
  book,
  words,
  plan,
  now,
  launch,
  checkIn,
  browse,
  scene
}: StudyProps & { scene: string; checkIn?: () => void; browse: (id?: string) => void }) {
  const [popup, show] = useState<"limit" | "noNew" | "noReview" | null>(null);
  const close = () => show(null);
  const greeting = salutation(now);
  const { active, firstTime } = useMemo(() => {
    let activeCount = 0;
    let freshCount = 0;
    for (const w of words) {
      if (!w.mastered) {
        activeCount++;
        if (!w.memory && !w.firstLearnedAt) freshCount++;
      }
    }
    return { active: activeCount, firstTime: freshCount };
  }, [words]);
  return (
    <section className="welcome">
      <div className="greeting">
        <div className="dateLine">
          {now.toLocaleDateString("zh-CN", { month: "long", day: "numeric" })}
          <i />
          {now.toLocaleDateString("zh-CN", { weekday: "long" })}
        </div>
        <h1 key={greeting} style={{ "--letters": greeting.length } as React.CSSProperties}>
          {greeting.slice(0, -1)}
          <span>{greeting.slice(-1)}</span>
        </h1>
      </div>
      <div className="storyArt" aria-hidden="true">
        <span key={scene} className="storyPage">
          <span className="storyPrint" style={{ backgroundImage: `url("${storyAsset(scene)}")` }} />
        </span>
        <i />
        <i />
        <i />
        <i />
      </div>
      {checkIn && (
        <button className="dailySign" onClick={checkIn}>
          <CalendarCheck />
          今日签到
        </button>
      )}
      <div className="entryPoints">
        <button
          data-empty={!firstTime || undefined}
          onClick={() => (plan.learnable.length ? launch("learn") : show("noNew"))}
        >
          <span className="entryName">Learn</span>
          <span className="entryCount">
            学习新词<b>{firstTime}</b>
          </span>
          <span className="entryArrow">
            <ArrowUpRight />
          </span>
        </button>
        <button
          data-due={plan.due > 0 || undefined}
          data-empty={!plan.due || undefined}
          onClick={() => (plan.due ? launch("review") : show("noReview"))}
        >
          <span className="entryName">Review</span>
          <span className="entryCount">
            到期复习<b>{plan.due}</b>
          </span>
          <span className="entryArrow">
            <ArrowUpRight />
          </span>
        </button>
      </div>
      {popup === "limit" && <LimitDialog {...{ book, app, close }} />}
      {popup === "noNew" && (
        <Dialog title={words.length ? "今天没有更多新词" : "这本词书还没有单词"} close={close}>
          <div className="stack">
            <p className="muted">
              {firstTime
                ? book.limit === 0
                  ? "这本词书已设为只复习。"
                  : "剩余新词会在各自的计划日开放。"
                : "可以导入更多词表，或换一本书继续学习。"}
            </p>
            {plan.due > 0 && (
              <button className="primary" onClick={() => launch("review")}>
                复习到期词
              </button>
            )}
            {firstTime > 0 && book.limit === 0 && (
              <button className="secondary" onClick={() => show("limit")}>
                调整每日新词目标
              </button>
            )}
            <button className="secondary" onClick={() => browse()}>
              管理或导入词书
            </button>
          </div>
        </Dialog>
      )}
      {popup === "noReview" && (
        <Dialog title={plan.due ? "有新到期的词" : "暂时没有到期词"} close={close}>
          <div className="stack">
            {plan.due > 0 ? (
              <button className="primary" onClick={() => launch("review")}>
                开始复习
              </button>
            ) : (
              <>
                {plan.waiting > 0 && (
                  <p>
                    约 {Math.ceil((plan.next - Number(now)) / 60000)} 分钟后可巩固 {plan.waiting} 个词。
                  </p>
                )}
                {active > 0 && (
                  <>
                    <p className="muted">
                      也可以从本书随机抽取最多 10 个未掌握词，自由练习不会改变复习计划。
                    </p>
                    <button className="primary" onClick={() => launch("practice")}>
                      自由练习
                    </button>
                  </>
                )}
                {plan.learnable.length > 0 && (
                  <button className="secondary" onClick={() => launch("learn")}>
                    学习新词
                  </button>
                )}
                {!active && (
                  <button className="secondary" onClick={() => browse()}>
                    查看其他词书
                  </button>
                )}
              </>
            )}
          </div>
        </Dialog>
      )}
    </section>
  );
}
