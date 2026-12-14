import { greeting as salutation } from "@/lib/date";
import { useState } from "react";
import {
  CalendarCheck,
  ArrowUpRight,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  SlidersHorizontal,
  Star
} from "lucide-react";
import { Cover, Dialog, LimitDialog, type Actions } from "./shared";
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
  const [popup, show] = useState<"books" | "limit" | "due" | "noNew" | "noReview" | null>(null);
  const close = () => show(null);
  const { state, save } = app;
  const greeting = salutation(now);
  const active = words.filter((w) => !w.mastered).length;
  const firstTime = words.filter((w) => !w.firstLearnedAt).length;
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
        <button
          className="bookPicker"
          onClick={() => show("books")}
          aria-label={"切换词书，当前" + book.name}
        >
          <BookOpen />
          <span>{book.name}</span>
          <ChevronDown />
        </button>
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
        <button onClick={() => (plan.fresh === 0 ? show("noNew") : plan.due ? show("due") : launch("learn"))}>
          <span className="entryName">Learn</span>
          <span className="entryCount">
            学习新词<b>{plan.fresh}</b>
          </span>
          <span className="entryArrow">
            <ArrowUpRight />
          </span>
        </button>
        <button onClick={() => (plan.due ? launch("review") : show("noReview"))}>
          <span className="entryName">Review</span>
          <span className="entryCount">
            到期复习<b>{plan.due}</b>
          </span>
          <span className="entryArrow">
            <ArrowUpRight />
          </span>
        </button>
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
                    if (b.id === book.id || (await save({ ...state, activeId: b.id }))) close();
                  }}
                >
                  <Cover book={b} />
                  <span className="summaryText">
                    <b>{b.name}</b>
                    <span>
                      已学 {list.filter((w) => w.firstLearnedAt).length} / {list.length} 词
                    </span>
                  </span>
                  {book.id === b.id && <Check />}
                </button>
              );
            })}
            <button className="spread" onClick={() => show("limit")}>
              <span className="row">
                <SlidersHorizontal />
                每日新词
              </span>
              {book.limit} 词
            </button>
            <button className="spread" onClick={() => browse(book.id)}>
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
      {popup === "limit" && <LimitDialog {...{ book, app, close }} />}
      {popup === "due" && (
        <Dialog title={"还有 " + plan.due + " 个词待复习"} close={close}>
          <div className="stack">
            <p className="muted">建议先巩固到期词，再开始今天的新词。</p>
            <button className="primary" onClick={() => launch("review")}>
              先复习
            </button>
            <button className="secondary" onClick={() => launch("learn")}>
              继续学新词
            </button>
          </div>
        </Dialog>
      )}
      {popup === "noNew" && (
        <Dialog title={words.length ? "今天没有更多新词" : "这本词书还没有单词"} close={close}>
          <div className="stack">
            <p className="muted">
              {firstTime
                ? "当前每天最多学习 " + book.limit + " 个新词，未来计划的词会在对应日期开放。"
                : "可以导入更多词表，或换一本书继续学习。"}
            </p>
            {plan.due > 0 && (
              <button className="primary" onClick={() => launch("review")}>
                复习到期词
              </button>
            )}
            {firstTime > 0 && (
              <button className="secondary" onClick={() => show("limit")}>
                调整每日新词上限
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
                {plan.fresh > 0 && (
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
