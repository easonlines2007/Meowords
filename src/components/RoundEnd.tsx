import { extraKeys } from "@/lib/language";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronLeft,
  Eye,
  EyeOff,
  Lightbulb,
  Undo2,
  Volume2,
  X
} from "lucide-react";
import { matchesSpelling, type Mode, type Round } from "@/lib/session";
import type { VocabWord } from "@/types/vocab";
import { Dialog, type Actions } from "./shared";

interface Props {
  app: Actions;
  round: Round;
  mode: Mode;
  words: VocabWord[];
  more: number;
  again: () => void;
  leave: () => void;
  undo?: () => void;
}

export function RoundEnd({ app, round, mode, words, again, leave, more, undo }: Props) {
  const [summary, setSummary] = useState(false);
  const [spelling, setSpelling] = useState<VocabWord[]>();
  const [visible, reveal] = useState(false);
  const [mistakes, setMistakes] = useState<string[]>([]);
  const list = round.results.flatMap((r) => {
    const word = words.find((w) => w.id === r.id);
    return word ? [{ ...r, word }] : [];
  });
  const errors = list.filter((r) => r.rating === "again" || r.rating === "hard");
  if (spelling)
    return (
      <Spelling
        app={app}
        words={spelling}
        done={(ids) => {
          setMistakes(ids);
          setSpelling(undefined);
          setSummary(true);
        }}
      />
    );
  return (
    <section className="lesson">
      <div className="lessonBar">
        <button className="iconBtn" aria-label="退出本组" onClick={leave}>
          <ChevronLeft />
        </button>
        {summary && <h2>本组小结</h2>}
        <div className="grow" />
        {undo && (
          <button className="iconBtn" aria-label="撤销" onClick={undo}>
            <Undo2 />
          </button>
        )}
        {summary ? (
          <button className="iconBtn" aria-label="切换释义" onClick={() => reveal(!visible)}>
            {visible ? <EyeOff /> : <Eye />}
          </button>
        ) : (
          <button className="skipSpell" onClick={() => setSummary(true)}>
            跳过拼写
            <ArrowRight />
          </button>
        )}
      </div>
      {!summary ? (
        <div className="endPrompt">
          <BadgeCheck />
          <h1>本组单词辨识完成</h1>
          <p>
            共 {list.length} 词，{errors.length} 词需要巩固
          </p>
          <div className="spellOptions">
            <button disabled={!list.length} onClick={() => setSpelling(list.map((r) => r.word))}>
              拼全部<small>{list.length} 词</small>
            </button>
            <button disabled={!errors.length} onClick={() => setSpelling(errors.map((r) => r.word))}>
              拼错词<small>{errors.length} 词</small>
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="termScroll recap">
            {list.map(({ word, rating }) => (
              <button key={word.id} className="spread" onClick={() => app.play(word.word, word.language)}>
                <span>
                  <b dir="auto" lang={word.language}>
                    {word.word}
                  </b>
                  {visible && <small>{word.zhMeaning}</small>}
                </span>
                <span>
                  {mistakes.includes(word.id)
                    ? "拼写待练"
                    : rating === "mastered"
                      ? "已掌握"
                      : rating === "again" || rating === "hard"
                        ? "需巩固"
                        : "已完成"}
                </span>
              </button>
            ))}
          </div>
          <p className="recapNote">
            {mode === "practice" ? "自由练习不改变排期" : "本组 " + list.length + " 词 · 还剩 " + more + " 词"}
          </p>
          <footer className="responses">
            {more > 0 && (
              <button className="yes" onClick={again}>
                再来一组
              </button>
            )}
            <button onClick={leave}>返回首页</button>
          </footer>
        </>
      )}
    </section>
  );
}

function Spelling({ app, words, done }: { app: Actions; words: VocabWord[]; done: (misses: string[]) => void }) {
  const [index, advance] = useState(0);
  const [text, type] = useState("");
  const [checked, check] = useState(false);
  const [hint, show] = useState(false);
  const [quit, confirmQuit] = useState(false);
  const [misses, setMisses] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const word = words[index];
  const correct = matchesSpelling(text, word.word, word.language);
  useEffect(() => {
    // iOS reports a separate visual viewport when the software keyboard opens.
    const viewport = window.visualViewport;
    const container = input.current?.closest("form");
    const adjust = () => {
      if (!viewport || !container) return;
      container.style.height = viewport.height + "px";
      container.style.top = viewport.offsetTop + "px";
    };
    adjust();
    viewport?.addEventListener("resize", adjust);
    viewport?.addEventListener("scroll", adjust);
    return () => {
      viewport?.removeEventListener("resize", adjust);
      viewport?.removeEventListener("scroll", adjust);
    };
  }, []);
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!checked) {
      check(true);
      if (!correct || hint) setMisses([...misses, word.id]);
      return;
    }
    if (index === words.length - 1) {
      done(misses);
      return;
    }
    advance(index + 1);
    type("");
    show(false);
    check(false);
    input.current?.focus();
  }
  const accents = extraKeys(word.language);
  return (
    <form className="lesson spelling" onSubmit={submit}>
      <div className="lessonBar">
        <button type="button" className="iconBtn" aria-label="结束拼写" onClick={() => confirmQuit(true)}>
          <X />
        </button>
        <div className="counter">
          {index} / {words.length}
        </div>
        <div className="grow" />
        <button
          type="button"
          className="iconBtn"
          aria-label="听发音"
          onClick={() => app.play(word.word, word.language)}
        >
          <Volume2 />
        </button>
      </div>
      <div className="spellInput">
        <p>{word.zhMeaning}</p>
        <input
          ref={input}
          aria-label="拼写单词"
          dir="auto"
          lang={word.language}
          autoFocus
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          placeholder="输入单词"
          value={text}
          readOnly={checked}
          onChange={(e) => type(e.target.value)}
        />
        <div className="spellFeedback" aria-live="polite">
          {checked ? (
            <b className={correct ? "green" : "red"}>
              {correct ? "拼写正确" : "正确拼法"} · {word.word}
            </b>
          ) : (
            hint && Array.from(word.word)[0] + " · ".repeat(Math.min(16, Array.from(word.word).length - 1))
          )}
        </div>
      </div>
      {!checked && accents && (
        <div className="accentKeys">
          {Array.from(accents).map((letter) => (
            <button
              key={letter}
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                const node = input.current!;
                const position = node.selectionStart ?? text.length;
                type(text.slice(0, position) + letter + text.slice(node.selectionEnd ?? position));
                node.focus();
                requestAnimationFrame(() => node.setSelectionRange(position + 1, position + 1));
              }}
            >
              {letter}
            </button>
          ))}
        </div>
      )}
      <footer className="responses">
        {!checked && (
          <button type="button" onClick={() => show(true)}>
            <Lightbulb />
            提示
          </button>
        )}
        <button type="submit" className="yes">
          {checked ? (
            index === words.length - 1 ? (
              "查看小结"
            ) : (
              "下一词"
            )
          ) : text ? (
            <>
              <Check />
              检查
            </>
          ) : (
            "看答案"
          )}
        </button>
      </footer>
      {quit && (
        <Dialog title="结束本次拼写？" close={() => confirmQuit(false)}>
          <div className="stack">
            <p>已完成的辨识和复习记录会保留。</p>
            <button className="primary" type="button" onClick={() => done(misses)}>
              结束并看小结
            </button>
            <button className="secondary" type="button" onClick={() => confirmQuit(false)}>
              继续拼写
            </button>
          </div>
        </Dialog>
      )}
    </form>
  );
}
