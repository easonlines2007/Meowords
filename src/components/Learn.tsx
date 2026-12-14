import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  Ellipsis,
  Lightbulb,
  Pencil,
  SkipForward,
  Turtle,
  Undo2,
  Volume2,
  X
} from "lucide-react";
import { type ReviewRating, type VocabWord } from "@/types/vocab";
import { review } from "@/lib/review";
import { getVoices, selectVoice, stopSpeech } from "@/lib/speech";
import {
  advance,
  alternatives,
  begin,
  candidates,
  modeNames,
  resume,
  roundKey,
  type Mode,
  type Prompt,
  type Round
} from "@/lib/session";
import { Dialog, Favorite, type Actions } from "./shared";
import type { StudyProps } from "./Home";
import { RoundEnd } from "./RoundEnd";
import { WordEditor } from "./WordEditor";

type Props = StudyProps & { mode: Mode };
interface Undo {
  round: Round;
  word: VocabWord;
  logId?: string;
}

export function Learn({ app, book, now, plan, words, mode, launch }: Props) {
  const { state, save, notify } = app;
  const pool = candidates(mode, plan, words);
  const [key] = useState(() => roundKey(book.id, mode, now));
  const [round, setRound] = useState(() => resume(key, mode, pool, words));
  const [previous, setPrevious] = useState<Undo>();
  const [dialog, open] = useState<"more" | "edit" | "master" | null>(null);
  const pending = round.pending[0];
  const word = words.find((w) => w.id === pending?.id);
  const total = round.pending.length + round.results.length;
  const busy = useRef(false);
  const elapsed = useRef<() => number>(() => 0);
  useEffect(() => {
    let start = performance.now(),
      visible = !document.hidden,
      active = 0;
    function tick() {
      const now = performance.now();
      if (visible) active += now - start;
      start = now;
      visible = !document.hidden;
    }
    elapsed.current = () => {
      tick();
      return Math.min(120, Math.round(active / 1000));
    };
    document.addEventListener("visibilitychange", tick);
    return () => document.removeEventListener("visibilitychange", tick);
  }, [pending]);
  const close = () => open(null);
  const leave = () => launch(null);

  useEffect(() => {
    try {
      if (round.pending.length && mode !== "practice") sessionStorage.setItem(key, JSON.stringify(round));
      else sessionStorage.removeItem(key);
    } catch {
      /* Completed work is already in IndexedDB. */
    }
    window.scrollTo(0, 0);
  }, [round, key, mode]);

  useEffect(() => {
    if (pending && !word) {
      setRound((r) => ({ ...r, pending: r.pending.slice(1) }));
      setPrevious(undefined);
    }
  }, [pending, word]);

  async function accept(answer: ReviewRating) {
    if (!word || busy.current) return;
    const seconds = elapsed.current();
    const next = advance(round, word, answer, seconds);
    const final = next.results.length > round.results.length;
    const undo: Undo = { word, round };
    if (final && mode !== "practice") {
      const { updated, entry } = review(word, next.results.at(-1)!.rating, new Date());
      entry.seconds = (pending.seconds ?? 0) + seconds;
      entry.kind = mode;
      busy.current = true;
      const ok = await save({
        ...state,
        words: state.words.map((w) => (w.id === word.id ? updated : w)),
        reviewLog: [...state.reviewLog, entry]
      });
      busy.current = false;
      if (!ok) {
        close();
        leave();
        return;
      }
      undo.logId = entry.id;
    }
    setPrevious(undo);
    stopSpeech();
    close();
    setRound(next);
  }

  async function undo() {
    if (!previous || busy.current) return;
    if (previous.logId) {
      if (state.reviewLog.at(-1)?.id !== previous.logId) {
        notify("学习记录已更新，无法撤销");
        return;
      }
      const original = previous.word;
      busy.current = true;
      const ok = await save({
        ...state,
        reviewLog: state.reviewLog.slice(0, -1),
        words: state.words.map((w) =>
          w.id === original.id
            ? {
                ...w,
                mastered: original.mastered,
                firstLearnedAt: original.firstLearnedAt,
                lastStudiedAt: original.lastStudiedAt,
                memory: original.memory
              }
            : w
        )
      });
      busy.current = false;
      if (!ok) return;
    }
    stopSpeech();
    setRound(previous.round);
    setPrevious(undefined);
    notify("已撤销上一步");
  }

  function skip() {
    if (!pending || round.pending.length < 2) return;
    stopSpeech();
    close();
    setRound({ ...round, pending: [...round.pending.slice(1), pending] });
  }

  if (!pending)
    return (
      <RoundEnd
        {...{ app, mode, words, round, leave }}
        undo={previous ? undo : undefined}
        more={pool.length}
        again={() => {
          setRound(begin(mode, pool, words));
          setPrevious(undefined);
        }}
      />
    );
  if (!word) return null;
  return (
    <section className="lesson">
      <div className="lessonBar">
        <button className="iconBtn" aria-label="返回首页" onClick={leave}>
          <ChevronLeft />
        </button>
        <div className="counter" aria-label={modeNames[mode] + "进度"}>
          {round.results.length}
          <span> / {total}</span>
        </div>
        <div className="grow" />
        <button className="iconBtn" aria-label="撤销" disabled={!previous} onClick={undo}>
          <Undo2 />
        </button>
        <Favorite {...{ word, app }} />
        {mode !== "practice" && (
          <button className="iconBtn familiar" aria-label="标为已掌握" onClick={() => open("master")}>
            熟
          </button>
        )}
        <button className="iconBtn" aria-label="更多操作" onClick={() => open("more")}>
          <Ellipsis />
        </button>
      </div>
      <div className="lessonTrack" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <i className={i < round.results.length ? "complete" : ""} key={i} />
        ))}
      </div>
      <Flash key={word.id + pending.phase} {...{ word, app, words, mode, accept }} prompt={pending} />
      {dialog === "master" && (
        <Dialog title={"已掌握「" + word.word + "」？"} close={close}>
          <div className="stack">
            <p className="muted">此词将退出后续复习，可在词书中恢复。</p>
            <button className="primary" onClick={() => accept("mastered")}>
              确认已掌握
            </button>
          </div>
        </Dialog>
      )}
      {dialog === "more" && (
        <Dialog title={modeNames[mode]} close={close}>
          <div className="stack">
            <label className="check">
              <input
                type="checkbox"
                checked={state.speech.autoSpeak}
                onChange={(e) => save({ ...state, speech: { ...state.speech, autoSpeak: e.target.checked } })}
              />
              出词和揭晓时朗读
            </label>
            <button className="secondary" disabled={round.pending.length < 2} onClick={skip}>
              <SkipForward />
              稍后再学
            </button>
            <button className="secondary" onClick={() => open("edit")}>
              <Pencil />
              编辑单词和笔记
            </button>
            <button className="secondary" onClick={leave}>
              返回首页
            </button>
          </div>
        </Dialog>
      )}
      {dialog === "edit" && <WordEditor {...{ app, word, book, close }} />}
    </section>
  );
}

interface FlashProps {
  word: VocabWord;
  app: Actions;
  words: VocabWord[];
  mode: Mode;
  prompt: Prompt;
  accept: (rating: ReviewRating) => void;
}

function Flash({ word, app, words, mode, prompt, accept }: FlashProps) {
  const { phase } = prompt;
  const [answer, show] = useState<ReviewRating>();
  const [selected, select] = useState<string>();
  const [hint, hintAt] = useState(false);
  const options = useMemo(
    () => (phase === "choice" ? alternatives(word, words) : []),
    [phase, word.word, word.zhMeaning, word.language]
  );
  const choosing = phase === "choice" && options.length > 1;
  const right = selected === word.id;
  const canCorrect = answer === "good" || answer === "hard";
  const length = word.word.split(/\s+/).reduce((max, s) => Math.max(max, s.length), 1);
  const stage =
    phase === "review"
      ? modeNames[mode]
      : phase === "choice"
        ? "选词义"
        : phase === "context"
          ? "例句回忆"
          : "独立回忆";
  const term = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!right || answer) return;
    const timer = setTimeout(() => show("good"), 350);
    return () => clearTimeout(timer);
  }, [right, answer]);

  useEffect(() => {
    if (!app.state.speech.autoSpeak) return;
    // Mobile browsers often populate getVoices asynchronously on the first visit.
    let played = false;
    const playOnce = () => {
      if (played || document.hidden || !selectVoice(getVoices(), word.language, app.state.speech)) return;
      played = true;
      app.play(word.word, word.language);
    };
    window.speechSynthesis?.addEventListener("voiceschanged", playOnce);
    playOnce();
    return () => {
      window.speechSynthesis?.removeEventListener("voiceschanged", playOnce);
      stopSpeech();
    };
  }, [word.id, word.word, word.language, app.state.speech.autoSpeak, answer]);

  useEffect(() => {
    if (answer) term.current?.scrollTo(0, 0);
  }, [answer]);

  return (
    <>
      <div className="termScroll" ref={term} key={word.id}>
        <div className="wordBlock">
          <div className="stageCaption">
            {stage}
            {phase !== "review" && (
              <span className="steps">
                {["choice", "context", "recall"].map((step, i) => (
                  <i key={step} data-on={i <= ["choice", "context", "recall"].indexOf(phase)} />
                ))}
              </span>
            )}
          </div>
          <h1
            dir="auto"
            lang={word.language}
            className={word.word.length > 24 ? "sentence" : ""}
            style={{ "--fit": Math.max(7, 164 / length) + "cqi" } as React.CSSProperties}
          >
            {word.word}
            {answer && <span className={"judgement " + answer}>{answer === "again" ? <X /> : <Check />}</span>}
          </h1>
          <div className="phonetics">
            <button aria-label="发音" onClick={() => app.play(word.word, word.language)}>
              {word.language.split("-")[0].toUpperCase()}
              <Volume2 />
            </button>
            {word.pronunciationHint && word.pronunciationHint !== word.word && (
              <span>{word.pronunciationHint}</span>
            )}
            <button aria-label="慢速朗读" onClick={() => app.play(word.word, word.language, true)}>
              <Turtle />
            </button>
          </div>
          {answer ? (
            <div dir="auto" className="meaning" aria-live="polite">
              {word.zhMeaning}
            </div>
          ) : choosing ? (
            <p className="instruction">回想词义，选出正确的释义</p>
          ) : (
            <div className="concealed" aria-label="释义已隐藏">
              <i />
              <i />
            </div>
          )}
        </div>
        {answer ? (
          <div className="explanation">
            {word.example && <Example app={app} word={word} translation />}
            {(word.notes || word.esMeaning || word.enMeaning || word.tags.length > 0 || word.theme) && (
              <div className="studySheet detailsSheet">
                {word.notes && <p>{word.notes}</p>}
                {word.esMeaning && (
                  <p>
                    <small>ES</small>
                    {word.esMeaning}
                  </p>
                )}
                {word.enMeaning && (
                  <p>
                    <small>EN</small>
                    {word.enMeaning}
                  </p>
                )}
                <div className="topics">
                  {[...new Set([word.theme, word.studyDay, ...word.tags].filter(Boolean))].map((s) => (
                    <span key={s}>{s}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : choosing ? (
          <div className="meanings" role="group" aria-label="选择词义">
            {options.map((option, i) => {
              const correct = option.id === word.id && selected;
              const incorrect = selected === option.id && !right;
              return (
                <button
                  key={option.id}
                  className={correct ? "correct" : incorrect ? "incorrect" : ""}
                  disabled={!!selected}
                  onClick={() => select(option.id)}
                >
                  <span>{String.fromCharCode(i + 65)}</span>
                  <span>
                    {incorrect && <b lang={option.language}>{option.word}</b>}
                    {option.zhMeaning}
                  </span>
                  {correct ? <Check /> : incorrect ? <X /> : null}
                </button>
              );
            })}
          </div>
        ) : phase === "context" && word.example ? (
          <div className="contextCue">
            <Example word={word} app={app} translation={hint} />
            {word.exampleZh && !hint && (
              <button className="hint" onClick={() => hintAt(true)}>
                <Lightbulb />
                提示一下
              </button>
            )}
          </div>
        ) : (
          <p className="recallGuide">
            {phase === "review" ? (
              <>
                立刻想起词义，选「认识」
                <br />
                想了一会儿，选「模糊」
              </>
            ) : (
              "最后一次，试着独立回忆词义"
            )}
          </p>
        )}
      </div>
      <footer className="responses">
        {answer ? (
          <>
            <button className="yes" onClick={() => accept(answer)}>
              下一词
            </button>
            {canCorrect && (
              <button className="no" onClick={() => accept("again")}>
                记错了
              </button>
            )}
          </>
        ) : choosing ? (
          <button className={selected ? "yes" : "no"} disabled={right} onClick={() => show("again")}>
            {selected ? "继续" : "看答案"}
          </button>
        ) : (
          <>
            <button className="yes" onClick={() => show(hint ? "hard" : "good")}>
              认识
            </button>
            {phase === "review" && (
              <button className="maybe" onClick={() => show("hard")}>
                模糊
              </button>
            )}
            <button className="no" onClick={() => show("again")}>
              {phase === "review" ? "忘记了" : "不认识"}
            </button>
          </>
        )}
      </footer>
    </>
  );
}

function Example({ app, word, translation }: { app: Actions; word: VocabWord; translation: boolean }) {
  const at = word.example.toLocaleLowerCase(word.language).indexOf(word.word.toLocaleLowerCase(word.language));
  return (
    <div className="studySheet contextText">
      <button className="iconBtn" aria-label="朗读例句" onClick={() => app.play(word.example, word.language)}>
        <Volume2 />
      </button>
      <p dir="auto" lang={word.language}>
        {at < 0 ? (
          word.example
        ) : (
          <>
            {word.example.slice(0, at)}
            <b>{word.example.slice(at, at + word.word.length)}</b>
            {word.example.slice(at + word.word.length)}
          </>
        )}
      </p>
      {translation && word.exampleZh && <p className="translation">{word.exampleZh}</p>}
    </div>
  );
}
