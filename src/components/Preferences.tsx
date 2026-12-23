import { downloadOna } from "@/lib/ona";
import { useEffect, useState } from "react";
import {
  Database,
  Download,
  FileUp,
  SlidersHorizontal,
  Volume2,
  ChevronRight,
  BookOpen,
  CalendarCheck,
  Repeat2,
  Images,
  MoonStar,
  type LucideIcon
} from "lucide-react";
import { getVoices, matches, selectVoice, type SpeechSettings } from "@/lib/speech";
import { languageName } from "@/lib/language";
import { initialState, readBackup } from "@/lib/backup";
import { toDateKey } from "@/lib/date";
import { download, Dialog, LimitDialog, type Actions } from "./shared";

import { frequencies } from "@/types/vocab";
import { retention } from "@/lib/review";

const frequencyLabels = { low: "低", medium: "中", high: "高" };
const frequencyHints = {
  low: "适当拉长复习间隔，减轻每日负担。",
  medium: "沿用默认间隔，兼顾记忆效果和复习量。",
  high: "更早安排下一次复习，适合集中巩固。"
};

function Setting({
  icon: Icon,
  title,
  value,
  action
}: {
  icon: LucideIcon;
  title: string;
  value: string;
  action?: () => void;
}) {
  return (
    <button type="button" className="setting" disabled={!action} onClick={action}>
      <Icon />
      <span>{title}</span>
      <small>{value}</small>
      {action && <ChevronRight />}
    </button>
  );
}
export function Preferences({
  app,
  scenes,
  books,
  calendar
}: {
  app: Actions;
  scenes: () => void;
  books: () => void;
  calendar: () => void;
}) {
  const { state, save, notify } = app;
  const { speech, reviewFrequency = "medium" } = state;
  const [progress, setProgress] = useState<number | null>(null);
  const [voices, setVoices] = useState(getVoices);
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState("");
  const [sheet, show] = useState<"limit" | "frequency" | "voice" | "backup" | null>(null);
  const close = () => show(null);
  const book = state.books.find((b) => b.id === state.activeId)!;
  const bookWords = state.words.filter((w) => w.bookId === book.id);
  const codes = Array.from(
    new Set([...bookWords.map((w) => w.language), ...state.words.map((w) => w.language), "ca-ES", "es-ES"])
  );
  const [chosen, pick] = useState("");
  const lang = codes.includes(chosen) ? chosen : codes[0];
  const options = voices.filter((v) => matches(v, lang));
  const current = selectVoice(voices, lang, speech);
  const sample =
    state.words.find((w) => w.language === lang)?.word ?? (lang === "ca-ES" ? "Bon dia" : "Buenos días");
  useEffect(() => {
    const refresh = () => setVoices(getVoices());
    window.speechSynthesis?.addEventListener("voiceschanged", refresh);
    refresh();
    return () => window.speechSynthesis?.removeEventListener("voiceschanged", refresh);
  }, []);
  const configure = (patch: Partial<SpeechSettings>) => save({ ...state, speech: { ...speech, ...patch } });
  function backup() {
    download(JSON.stringify(state), "meowords-" + toDateKey() + ".json");
  }
  async function restore(raw: string) {
    setError("");
    try {
      const next = readBackup(raw);
      if (
        !confirm(
          "备份含 " +
            next.books.length +
            " 本词书、" +
            next.words.length +
            " 个单词和 " +
            next.reviewLog.length +
            " 条记录。恢复会替换当前全部数据，确定继续？"
        )
      )
        return;
      if (await save(next)) {
        setPasted("");
        notify("备份已恢复");
        close();
      }
    } catch {
      setError("无法恢复。请检查是否为完整的应用备份，原有数据保持不变。");
    }
  }
  return (
    <>
      <div className="pageHead">
        <h1>设置</h1>
      </div>
      <div className="settingsList">
        <section>
          <h2>学习</h2>
          <div className="panel">
            <Setting icon={BookOpen} title="词书与导入" value={book.name} action={books} />
            <Setting
              icon={SlidersHorizontal}
              title="每日新词"
              value={book.limit ? book.limit + " 词" : "仅复习"}
              action={() => show("limit")}
            />
            <Setting
              icon={Repeat2}
              title="复习频率"
              value={frequencyLabels[reviewFrequency]}
              action={() => show("frequency")}
            />
            <Setting
              icon={Volume2}
              title="发音与语速"
              value={(speech.autoSpeak ? "自动" : "手动") + " · " + speech.rate + "×"}
              action={() => show("voice")}
            />
            <Setting icon={CalendarCheck} title="签到日历" value="本周" action={calendar} />
          </div>
        </section>
        <section>
          <h2>外观</h2>
          <div className="panel">
            <Setting icon={MoonStar} title="深浅色模式" value="跟随系统" />
            <Setting icon={Images} title="每日背景" value="查看与更换" action={scenes} />
          </div>
        </section>
        <section>
          <h2>本机数据</h2>
          <div className="panel">
            <Setting
              icon={Database}
              title="备份与恢复"
              value={state.words.length + " 词"}
              action={() => show("backup")}
            />
          </div>
        </section>
        <div className="credit">
          <span className="catIcon" />
          Meowords · 图案原作 © OweArt.
        </div>
      </div>
      {sheet === "limit" && <LimitDialog app={app} book={book} close={close} />}
      {sheet === "frequency" && (
        <Dialog title="复习频率" close={close}>
          <div className="stack">
            <div className="segmented" role="group" aria-label="复习频率">
              {frequencies.map((level) => (
                <button
                  type="button"
                  key={level}
                  aria-pressed={reviewFrequency === level}
                  onClick={() => level !== reviewFrequency && save({ ...state, reviewFrequency: level })}
                >
                  {frequencyLabels[level]}
                </button>
              ))}
            </div>
            <p aria-live="polite">
              目标记忆保持率 {retention[reviewFrequency]}%。{frequencyHints[reviewFrequency]}
            </p>
            <p className="muted">
              适用于所有词书。下次评分时，系统会根据每个词的记忆情况调整间隔。已安排的复习日期不变。
            </p>
          </div>
        </Dialog>
      )}
      {sheet === "voice" && (
        <Dialog title="发音与语速" close={close}>
          <div className="stack">
            <label className="toggle">
              出词时自动朗读
              <input
                type="checkbox"
                role="switch"
                checked={speech.autoSpeak}
                onChange={(e) => configure({ autoSpeak: e.target.checked })}
              />
            </label>
            <div className="fieldGroup">
              <span>朗读速度</span>
              <div className="segmented" role="group" aria-label="朗读速度">
                {[0.75, 0.9, 1, 1.15, 1.25].map((speed) => (
                  <button
                    type="button"
                    key={speed}
                    aria-pressed={speech.rate === speed}
                    onClick={() => configure({ rate: speed })}
                  >
                    {speed}×
                  </button>
                ))}
              </div>
            </div>
            <label>
              词书语言
              <select value={lang} onChange={(e) => pick(e.target.value)}>
                {codes.map((code) => (
                  <option key={code} value={code}>
                    {languageName(code)} · {code}
                  </option>
                ))}
              </select>
            </label>
            {lang === "ca-ES" && (
              <>
                <label className="toggle">
                  优先使用 Ona 加泰语发音
                  <input type="checkbox" role="switch" checked={speech.useOna !== false}
                    onChange={(e) => configure({ useOna: e.target.checked })} />
                </label>
                {speech.useOna !== false && (
                  <>
                    <p className="muted">录音按需缓存。未收录的单词和例句使用系统声音。</p>
                    <button className="secondary" disabled={progress !== null && progress < 100}
                      onClick={async () => {
                        setProgress(0);
                        try {
                          await downloadOna(setProgress);
                        } catch {
                          setProgress(null);
                          app.notify("下载未完成，请检查网络和可用空间后重试");
                        }
                      }}>
                      <Download />
                      {progress === null ? "下载离线发音包 · 29 MB" :
                        progress === 100 ? "已下载 · 重新检查" : "下载中 " + progress + "%"}
                    </button>
                    <a className="creditLink" href="/ona-v1/credits.txt" target="_blank" rel="noreferrer">
                      Piper · UPC Ona 语音来源与许可
                    </a>
                  </>
                )}
              </>
            )}
            <label>
              系统声音
              <select
                value={lang === "ca-ES" ? speech.catalanVoiceURI : (speech.voiceByLanguage?.[lang] ?? "")}
                onChange={(e) => {
                  const v = options.find((v) => v.voiceURI === e.target.value);
                  configure(
                    lang === "ca-ES"
                      ? {
                          catalanVoiceURI: v?.voiceURI || "",
                          catalanVoiceName: v?.name || "",
                          catalanVoiceLang: v?.lang || ""
                        }
                      : { voiceByLanguage: { ...speech.voiceByLanguage, [lang]: e.target.value } }
                  );
                }}
              >
                <option value="">自动选择{current ? " · " + current.name : ""}</option>
                {options.map((v, i) => (
                  <option key={i} value={v.voiceURI}>
                    {v.name} · {v.lang}
                    {v.localService ? "" : " · 在线"}
                  </option>
                ))}
              </select>
            </label>
            {!current && (lang !== "ca-ES" || speech.useOna === false) && (
              <p className="muted">未检测到匹配的声音。请在系统语音设置中下载{languageName(lang)}声音后重试。</p>
            )}
            {lang === "ca-ES" && (
              <label className="toggle">
                缺少加泰语声音时用西语代读
                <input
                  type="checkbox"
                  role="switch"
                  checked={speech.allowCatalanFallback}
                  onChange={(e) => configure({ allowCatalanFallback: e.target.checked })}
                />
              </label>
            )}
            <button className="primary" onClick={() => app.play(sample, lang)}>
              <Volume2 />
              试听 · {languageName(lang)}
            </button>
            <details>
              <summary>全部声音（{voices.length}）</summary>
              <div className="voices">
                {voices.map((v, i) => (
                  <p key={i}>
                    {v.name} · {v.lang} · {v.localService ? "本机" : "在线"}
                  </p>
                ))}
              </div>
            </details>
          </div>
        </Dialog>
      )}
      {sheet === "backup" && (
        <Dialog title="备份与恢复" close={close}>
          <div className="stack">
            <p className="muted">词书、进度和设置仅保存在当前浏览器。换设备或清除浏览器数据前，请先下载备份。</p>
            <div className="row">
              <button className="primary" onClick={backup}>
                <Download />
                下载备份
              </button>
              <label className="secondary file">
                <FileUp />
                恢复备份
                <input
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) {
                      try {
                        await restore(await file.text());
                      } catch {
                        setError("无法读取所选文件");
                      }
                    }
                  }}
                />
              </label>
            </div>
            <details>
              <summary>粘贴旧版或新版 JSON 备份</summary>
              <textarea rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} />
              <button className="secondary" disabled={!pasted} onClick={() => restore(pasted)}>
                检查并恢复
              </button>
            </details>
            {error && <p role="alert">{error}</p>}
            <button
              className="danger"
              onClick={async () => {
                if (
                  prompt("这会删除本机的全部词书、记录与设置，并恢复内置词库。请输入「重置」确认。") === "重置" &&
                  (await save(initialState()))
                ) {
                  close();
                  notify("已恢复初始词库");
                }
              }}
            >
              重置全部数据
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
