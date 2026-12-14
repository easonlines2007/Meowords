import { useEffect, useRef, type ReactNode } from "react";
import { Check, Star, Volume2, X } from "lucide-react";
import { speak } from "@/lib/speech";
import { STARTER, type Book, type LanguageCode, type VocabState, type VocabWord } from "@/types/vocab";

export interface Actions {
  state: VocabState;
  save: (state: VocabState) => Promise<boolean>;
  notify: (message: string) => void;
  play: (text: string, language: LanguageCode, slow?: boolean) => void;
  updateWord: (word: VocabWord) => Promise<boolean>;
}

export function makeActions(state: VocabState, save: Actions["save"], notify: Actions["notify"]): Actions {
  return {
    state,
    save,
    notify,
    play: (text, lang, slow) => speak(text, lang, state.speech, notify, slow),
    updateWord: (updated) => save({ ...state, words: state.words.map((w) => (w.id === updated.id ? updated : w)) })
  };
}

export function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="dialogBody">
        <div className="spread dialogHead">
          <h2>{title}</h2>
          <button type="button" className="iconBtn" aria-label="关闭" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Favorite({ word, app }: { word: VocabWord; app: Actions }) {
  const label = word.isFavorite ? "取消收藏" : "收藏";
  return (
    <button
      className={"iconBtn favorite" + (word.isFavorite ? " active" : "")}
      title={label}
      aria-label={label}
      aria-pressed={word.isFavorite}
      onClick={() => app.updateWord({ ...word, isFavorite: !word.isFavorite })}
    >
      <Star fill={word.isFavorite ? "currentColor" : "none"} />
    </button>
  );
}

export function Cover({ book }: { book: Book }) {
  const variant = book.id === STARTER ? "starter" : "cover" + (book.name.codePointAt(0)! % 4);
  return (
    <div aria-hidden className={"cover " + variant}>
      {book.id !== STARTER && <span>{Array.from(book.name).slice(0, 6).join("")}</span>}
    </div>
  );
}

export function LimitDialog({ app, book, close }: { app: Actions; book: Book; close: () => void }) {
  return (
    <Dialog title="每日新词上限" close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const limit = Number(new FormData(e.currentTarget).get("limit"));
          const books = app.state.books.map((b) => (b.id === book.id ? { ...b, limit } : b));
          if (await app.save({ ...app.state, books })) close();
        }}
      >
        <label>
          {book.name}
          <input type="number" defaultValue={book.limit} name="limit" min={0} max={200} required />
        </label>
        <p className="muted">每本词书独立设置，每天可学 0–200 个新词。设为 0 时只复习已学过的词。</p>
        <button className="primary">
          <Check />
          保存
        </button>
      </form>
    </Dialog>
  );
}

export function Definition({ word, app }: { word: VocabWord; app: Actions }) {
  return (
    <div className="definition">
      <h3 dir="auto">{word.zhMeaning}</h3>
      {(word.esMeaning || word.enMeaning) && (
        <p className="other">
          {word.esMeaning && <span>ES · {word.esMeaning}</span>}
          {word.enMeaning && <span>EN · {word.enMeaning}</span>}
        </p>
      )}
      {word.example && (
        <div className="example">
          <div>
            <p dir="auto" lang={word.language}>
              {word.example}
            </p>
            {word.exampleZh && <p className="muted">{word.exampleZh}</p>}
          </div>
          <button className="iconBtn" aria-label="朗读例句" onClick={() => app.play(word.example, word.language)}>
            <Volume2 />
          </button>
        </div>
      )}
      {word.notes && <p className="notes">{word.notes}</p>}
    </div>
  );
}

export function download(data: string, name: string) {
  const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
