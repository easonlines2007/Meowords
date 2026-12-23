import { categories, fold, matchesWord } from "@/lib/wordSearch";
import { languageName } from "@/lib/language";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookPlus,
  ChevronDown,
  Pencil,
  Plus,
  Search,
  Settings2,
  Star,
  Trash2,
  Upload,
  Volume2,
  X
} from "lucide-react";
import { createId, DEFAULT_LIMIT, type Book, type VocabWord } from "@/types/vocab";
import { dailyPlan, dueTime, statusOf } from "@/lib/review";
import { toDateKey } from "@/lib/date";
import { Cover, Definition, Dialog, Favorite, type Actions } from "./shared";
import { WordEditor } from "./WordEditor";
import { Importer } from "./Importer";

interface Props {
  app: Actions;
  now: Date;
  initialId?: string;
  resetTick?: number;
  learn: () => void;
}

export function Books({ app, now, initialId, resetTick = 0, learn }: Props) {
  const { state, save } = app;
  const [id, open] = useState(initialId);
  const [modal, setModal] = useState<"import" | "book" | "word" | null>(null);
  const [editing, edit] = useState<VocabWord>();
  const lastReset = useRef(resetTick);
  useEffect(() => {
    if (lastReset.current !== resetTick) {
      lastReset.current = resetTick;
      open(undefined);
      setModal(null);
      edit(undefined);
    }
  }, [resetTick]);
  const book = state.books.find((b) => b.id === id);
  const byBook = useMemo(() => {
    const groups = new Map<string, VocabWord[]>();
    for (const word of state.words) {
      const current = groups.get(word.bookId) ?? [];
      current.push(word);
      groups.set(word.bookId, current);
    }
    return groups;
  }, [state.words]);
  const words = (id && byBook.get(id)) || [];
  const close = () => {
    setModal(null);
    edit(undefined);
  };
  function show(next?: string) {
    open(next);
    close();
    window.scrollTo(0, 0);
  }
  async function start(b: Book) {
    if (state.activeId === b.id || (await save({ ...state, activeId: b.id }))) learn();
  }

  return (
    <>
      <div className="pageHead spread">
        <h1>
          {book ? (
            <button className="back" onClick={() => show()}>
              <ArrowLeft />
              我的词书
            </button>
          ) : (
            "我的词书"
          )}
        </h1>
        <div className="row">
          <button className="secondary" onClick={() => setModal(book ? "word" : "book")}>
            {book ? (
              <>
                <Plus />
                添加单词
              </>
            ) : (
              <>
                <BookPlus />
                新建词书
              </>
            )}
          </button>
          <button className="primary" onClick={() => setModal("import")}>
            <Upload />
            导入词表
          </button>
        </div>
      </div>
      {!book ? (
        <div className="shelf">
          {state.books.map((b) => {
            const list = byBook.get(b.id) ?? [];
            const plan = dailyPlan(list, b.limit, now);
            return (
              <section className="panel stack" key={b.id}>
                <button className="bookSummary" onClick={() => show(b.id)}>
                  <Cover book={b} />
                  <span className="summaryText">
                    {b.id === state.activeId && <span className="pill">当前词书</span>}
                    <b>{b.name}</b>
                    <span>
                      已学 {plan.learned} / {list.length} 词
                    </span>
                    <progress max={list.length || 1} value={plan.learned} aria-label="已学词数" />
                  </span>
                </button>
                <div className="spread">
                  <button className="link" onClick={() => show(b.id)}>
                    查看词表
                    <ArrowRight />
                  </button>
                  <button className="secondary" onClick={() => start(b)}>
                    学习 · {plan.queue.length}
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="stack">
          <section className="panel bookHead">
            <Cover book={book} />
            <div className="grow">
              <h2>{book.name}</h2>
              <p className="muted">
                {words.length} 词 · 每日 {book.limit} 个新词
              </p>
            </div>
            <button className="iconBtn" aria-label="管理词书" onClick={() => setModal("book")}>
              <Settings2 />
            </button>
            <button className="primary" onClick={() => start(book)}>
              开始学习
              <ArrowRight />
            </button>
          </section>
          <WordList
            key={book.id}
            app={app}
            words={words}
            now={now}
            edit={(w) => {
              edit(w);
              setModal("word");
            }}
          />
        </div>
      )}
      {modal === "import" && <Importer app={app} close={close} done={show} />}
      {modal === "word" && book && <WordEditor {...{ app, book, close }} word={editing} />}
      {modal === "book" && <BookEditor {...{ app, book, close, show }} />}
    </>
  );
}

function BookEditor({
  app,
  book,
  close,
  show
}: {
  app: Actions;
  book?: Book;
  close: () => void;
  show: (id?: string) => void;
}) {
  const { state, save } = app;
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    if (!name || state.books.some((b) => b.id !== book?.id && b.name.toLowerCase() === name.toLowerCase()))
      return setError("请输入未被使用的词书名");
    const next = { id: book?.id || createId(), name, limit: Number(form.get("limit")) };
    const books = book ? state.books.map((b) => (b.id === book.id ? next : b)) : [...state.books, next];
    if (await save({ ...state, books })) show(next.id);
  }
  async function remove() {
    if (
      !book ||
      state.books.length < 2 ||
      !confirm("删除「" + book.name + "」和这本书的全部学习记录？此操作无法撤销。")
    )
      return;
    const books = state.books.filter((b) => b.id !== book.id);
    const words = state.words.filter((w) => w.bookId !== book.id);
    const ids = new Set(words.map((w) => w.id));
    if (
      await save({
        ...state,
        books,
        words,
        activeId: state.activeId === book.id ? books[0].id : state.activeId,
        reviewLog: state.reviewLog.filter((log) => ids.has(log.wordId))
      })
    )
      show();
  }
  return (
    <Dialog title={book ? "管理词书" : "新建词书"} close={close}>
      <form className="stack" onSubmit={submit}>
        <label>
          词书名称
          <input name="name" required defaultValue={book?.name} />
        </label>
        <label>
          每日新词目标
          <input
            type="number"
            min={0}
            max={200}
            required
            name="limit"
            defaultValue={book?.limit ?? DEFAULT_LIMIT}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary">保存词书</button>
        {book && state.books.length > 1 && (
          <button className="danger" type="button" onClick={remove}>
            <Trash2 />
            删除词书
          </button>
        )}
      </form>
    </Dialog>
  );
}

function WordList({
  app,
  words,
  now,
  edit
}: {
  app: Actions;
  words: VocabWord[];
  now: Date;
  edit: (w: VocabWord) => void;
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [fav, setFav] = useState(false);
  const [limit, setLimit] = useState(40);
  const [expanded, expand] = useState("");
  const expandedRef = useRef<HTMLDivElement>(null);
  const options = useMemo(() => [...new Set(words.flatMap(categories))], [words]);
  const q = fold(deferredSearch.trim());
  const nowMs = +now;
  const list = useMemo(
    () =>
      words.filter((w) => {
        if ((fav && !w.isFavorite) || (category && !categories(w).includes(category))) return false;
        if (
          status === "今日到期"
            ? !w.memory || dueTime(w) > nowMs
            : status === "未来计划"
              ? w.mastered || dueTime(w) <= nowMs
              : status && statusOf(w) !== status
        )
          return false;
        return matchesWord(w, q);
      }),
    [words, fav, category, status, nowMs, q]
  );
  const hasFilters = Boolean(search || status || category || fav);

  useEffect(() => {
    setLimit(40);
  }, [q, status, category, fav]);

  useEffect(() => {
    if (!expanded) return;
    const frame = window.requestAnimationFrame(() => {
      const node = expandedRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      if (rect.bottom > window.innerHeight - 92) {
        node.scrollIntoView({
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "nearest"
        });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [expanded]);

  function clearFilters() {
    setSearch("");
    setStatus("");
    setCategory("");
    setFav(false);
  }

  return (
    <section className="panel wordList">
      <div className="filters">
        <label className="search">
          <Search />
          <input
            type="search"
            aria-label="搜索词表"
            value={search}
            placeholder="搜索单词、释义或标签"
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="searchClear"
              aria-label="清除搜索"
              onClick={() => setSearch("")}
            >
              <X />
            </button>
          )}
        </label>
        <select aria-label="词条状态" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">全部状态</option>
          {["新词", "巩固", "复习", "已掌握", "今日到期", "未来计划"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select aria-label="主题和标签" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">主题 / 标签</option>
          {options.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button className={"secondary" + (fav ? " selected" : "")} aria-pressed={fav} onClick={() => setFav(!fav)}>
          <Star />
          收藏
        </button>
      </div>
      <div className="spread listMeta">
        <p className="muted">共 {list.length} 词</p>
        {hasFilters && (
          <button type="button" className="link" onClick={clearFilters}>
            清空筛选
          </button>
        )}
      </div>
      {list.slice(0, limit).map((w) => {
        const isOpen = expanded === w.id;
        return (
          <div key={w.id} ref={isOpen ? expandedRef : undefined} className="entry" data-open={isOpen || undefined}>
            <div className="wordRow">
              <button aria-label={"朗读 " + w.word} className="iconBtn" onClick={() => app.play(w.word, w.language)}>
                <Volume2 />
              </button>
              <button
                className="wordLine"
                aria-expanded={isOpen}
                onClick={() => expand(isOpen ? "" : w.id)}
              >
                <b dir="auto" lang={w.language}>
                  {w.word}
                </b>
                <span dir="auto">{w.zhMeaning}</span>
                <small>{statusOf(w)}</small>
                <ChevronDown />
              </button>
              <Favorite word={w} app={app} />
              <button className="iconBtn" aria-label={"编辑 " + w.word} onClick={() => edit(w)}>
                <Pencil />
              </button>
            </div>
            {isOpen && (
              <div className="expanded">
                <p>{[languageName(w.language), w.pronunciationHint, ...categories(w)].filter(Boolean).join(" · ")}</p>
                <Definition word={w} app={app} />
                {w.mastered ? (
                  <button
                    className="secondary"
                    onClick={() =>
                      app.updateWord({
                        ...w,
                        mastered: false,
                        firstLearnedAt: w.memory ? w.firstLearnedAt : null,
                        planDate: null,
                        memory: w.memory ? { ...w.memory, due: now.toISOString() } : null
                      })
                    }
                  >
                    恢复学习
                  </button>
                ) : (
                  <p className="muted">
                    {w.memory
                      ? "下次复习 " + new Date(w.memory.due).toLocaleString("zh-CN")
                      : "计划学习 " + (w.planDate || toDateKey(now))}
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}
      {limit < list.length && (
        <button className="secondary" onClick={() => setLimit(limit + 60)}>
          显示更多
        </button>
      )}
      {!list.length && (
        <div className="empty">
          <p>{words.length ? "没有匹配的单词" : "这本词书还没有单词，试试添加或导入。"}</p>
          {hasFilters && (
            <button type="button" className="secondary" onClick={clearFilters}>
              清空筛选
            </button>
          )}
        </div>
      )}
    </section>
  );
}
