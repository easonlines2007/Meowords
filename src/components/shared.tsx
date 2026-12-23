import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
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
  const bodyRef = useRef<HTMLDivElement>(null);
  const chromeRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  const closingRef = useRef(false);
  const timerRef = useRef<number>(0);
  const [closing, setClosing] = useState(false);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      closingRef.current = true;
      closeRef.current();
      return;
    }
    closingRef.current = true;
    setClosing(true);
    timerRef.current = window.setTimeout(() => closeRef.current(), 205);
  }, []);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const node = ref.current!;
    node.showModal();
    return () => {
      window.clearTimeout(timerRef.current);
      if (node.open) node.close();
      if (opener?.isConnected && (!document.activeElement || document.activeElement === document.body)) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    const node = ref.current;
    const body = bodyRef.current;
    const chrome = chromeRef.current;
    if (!node || !body || !chrome) return;
    const mobile = matchMedia("(max-width: 740px)");
    let tracking = false;
    let dragging = false;
    let fromChrome = false;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let lastDy = 0;

    function resetDrag() {
      tracking = false;
      dragging = false;
      lastDy = 0;
    }

    function onTouchStart(e: TouchEvent) {
      if (!mobile.matches || closingRef.current || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      fromChrome = !!target && chrome!.contains(target);
      if (!fromChrome && body!.scrollTop > 0) return;
      const touch = e.touches[0];
      tracking = true;
      dragging = false;
      startX = touch.clientX;
      startY = touch.clientY;
      startTime = performance.now();
      lastDy = 0;
    }

    function onTouchMove(e: TouchEvent) {
      if (!tracking || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (!dragging) {
        if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) * 0.9 || (!fromChrome && (dy <= 0 || body!.scrollTop > 0))) {
          resetDrag();
          return;
        }
        dragging = true;
        node!.style.animation = "none";
        node!.style.transition = "none";
      }
      e.preventDefault();
      lastDy = dy > 0 ? dy : dy * 0.14;
      node!.style.transform = `translate3d(0, ${lastDy}px, 0)`;
    }

    function onTouchEnd() {
      if (!tracking) return;
      const wasDragging = dragging;
      const dy = lastDy;
      const elapsed = Math.max(1, performance.now() - startTime);
      resetDrag();
      if (!wasDragging) return;
      const velocity = dy / elapsed;
      if (dy > 92 || (dy > 32 && velocity > 0.45)) {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
          closingRef.current = true;
          closeRef.current();
          return;
        }
        closingRef.current = true;
        node!.style.transition = "transform 190ms cubic-bezier(0.32, 0.72, 0, 1), opacity 180ms ease-out";
        node!.style.transform = "translate3d(0, 100%, 0)";
        node!.style.opacity = "0.4";
        timerRef.current = window.setTimeout(() => closeRef.current(), 195);
      } else {
        node!.style.transition = "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)";
        node!.style.transform = "translate3d(0, 0, 0)";
        const clear = () => {
          node!.style.transition = "";
          node!.style.transform = "";
          node!.style.animation = "";
        };
        node!.addEventListener("transitionend", clear, { once: true });
        window.setTimeout(clear, 280);
      }
    }

    node.addEventListener("touchstart", onTouchStart, { passive: true });
    node.addEventListener("touchmove", onTouchMove, { passive: false });
    node.addEventListener("touchend", onTouchEnd, { passive: true });
    node.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      node.removeEventListener("touchstart", onTouchStart);
      node.removeEventListener("touchmove", onTouchMove);
      node.removeEventListener("touchend", onTouchEnd);
      node.removeEventListener("touchcancel", onTouchEnd);
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      data-closing={closing || undefined}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div className="sheetChrome" ref={chromeRef}>
        <div className="sheetHandle" aria-hidden="true" />
        <div className="spread dialogHead">
          <h2>{title}</h2>
          <button type="button" className="iconBtn" aria-label="关闭" onClick={requestClose}>
            <X />
          </button>
        </div>
      </div>
      <div className="dialogBody" ref={bodyRef}>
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
    <Dialog title="每日新词目标" close={close}>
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
        <p className="muted">每本词书独立设置。达标后可以继续学，目标不变。设为 0 时只复习。</p>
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
