import { useEffect, useState } from "react";
import { Database, Download, FileUp, SlidersHorizontal, Volume2 } from "lucide-react";
import { getVoices, matches, selectVoice, type SpeechSettings } from "@/lib/speech";
import { initialState, readBackup } from "@/lib/backup";
import { toDateKey } from "@/lib/date";
import { download, LimitDialog, type Actions } from "./shared";

export function Preferences({ app }: { app: Actions }) {
  const { state, save, notify } = app;
  const { speech } = state;
  const [voices, setVoices] = useState(getVoices);
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState("");
  const [adjust, setAdjust] = useState(false);
  const book = state.books.find((b) => b.id === state.activeId)!;
  const ca = voices.filter((v) => matches(v, "ca-ES"));
  const current = selectVoice(voices, "ca-ES", speech);
  useEffect(() => {
    const refresh = () => setVoices(getVoices());
    window.speechSynthesis?.addEventListener("voiceschanged", refresh);
    refresh();
    return () => window.speechSynthesis?.removeEventListener("voiceschanged", refresh);
  }, []);
  const configure = (patch: Partial<SpeechSettings>) => save({ ...state, speech: { ...speech, ...patch } });
  function backup() {
    download(JSON.stringify(state), "mot-a-mot-" + toDateKey() + ".json");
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
      <div className="preferences">
        <section className="panel stack">
          <h2>
            <Volume2 />
            发音
          </h2>
          <label>
            加泰语声音
            <select
              value={speech.catalanVoiceURI}
              onChange={(e) => {
                const v = ca.find((v) => v.voiceURI === e.target.value);
                void configure({
                  catalanVoiceURI: v?.voiceURI || "",
                  catalanVoiceName: v?.name || "",
                  catalanVoiceLang: v?.lang || ""
                });
              }}
            >
              <option value="">自动选择 · 优先 Montse</option>
              {ca.map((v, i) => (
                <option value={v.voiceURI} key={i}>
                  {v.name} · {v.lang}
                </option>
              ))}
            </select>
          </label>
          <p className="muted">
            {current
              ? "当前声音 · " + current.name + " (" + current.lang + ")"
              : "没有检测到加泰语声音。请在系统的朗读或语音设置中下载加泰语语音，然后重新打开应用。"}
          </p>
          <label>
            朗读速度
            <select value={speech.rate} onChange={(e) => configure({ rate: Number(e.target.value) })}>
              {[0.75, 0.9, 1, 1.15, 1.25].map((speed) => (
                <option key={speed} value={speed}>
                  {speed} ×
                </option>
              ))}
            </select>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={speech.autoSpeak}
              onChange={(e) => configure({ autoSpeak: e.target.checked })}
            />
            出词和揭晓时朗读
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={speech.allowCatalanFallback}
              onChange={(e) => configure({ allowCatalanFallback: e.target.checked })}
            />
            缺少加泰语声音时允许西语替代
          </label>
          <div className="row">
            <button className="secondary" onClick={() => app.play("Bon dia! Estic aprenent català.", "ca-ES")}>
              <Volume2 />
              测试加泰语
            </button>
            <button
              className="secondary"
              onClick={() => app.play("Buenos días. Estoy aprendiendo español.", "es-ES")}
            >
              测试西语
            </button>
          </div>
          <details>
            <summary>系统语音列表（{voices.length}）</summary>
            <div className="voices">
              {voices.map((voice, i) => (
                <p key={i}>
                  {voice.name} · {voice.lang} · {voice.localService ? "本机" : "在线"}
                </p>
              ))}
            </div>
          </details>
        </section>
        <div className="stack">
          <section className="panel stack">
            <h2>
              <SlidersHorizontal />
              学习计划
            </h2>
            <div className="spread">
              <span>{book.name}</span>
              <button className="link" onClick={() => setAdjust(true)}>
                每天 {book.limit} 个新词 · 调整
              </button>
            </div>
            <p className="muted">
              FSRS 根据每次回忆的难度安排复习。新词每组最多 10 个。到期复习与新词学习分开进行。已掌握的词会暂停复习。
            </p>
          </section>
          <section className="panel stack">
            <h2>
              <Database />
              数据与备份
            </h2>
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
                )
                  notify("已恢复初始词库");
              }}
            >
              重置全部数据
            </button>
          </section>
        </div>
      </div>
      {adjust && <LimitDialog app={app} book={book} close={() => setAdjust(false)} />}
    </>
  );
}
