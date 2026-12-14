import { useMemo, useState } from "react";
import { Download, FileUp, Plus, X } from "lucide-react";
import { applyImport, fieldNames, fields, parseText, preview, readTableFile, type Table } from "@/lib/csvImport";
import { Dialog, type Actions } from "./shared";

export function Importer({ app, close, done }: { app: Actions; close: () => void; done: (id: string) => void }) {
  const [tables, setTables] = useState<Table[]>([]);
  const [raw, setRaw] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const plan = useMemo(() => preview(tables, app.state), [tables, app.state]);
  async function load(files?: File[]) {
    setError("");
    setBusy(true);
    try {
      const loaded = files ? (await Promise.all(files.map(readTableFile))).flat() : [parseText("粘贴词表", raw)];
      setTables((prev) => [...prev, ...loaded]);
      if (!files) setRaw("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "无法读取文件");
    } finally {
      setBusy(false);
    }
  }
  async function commit() {
    const next = applyImport(app.state, plan);
    if (await app.save(next)) {
      app.notify("已导入 " + plan.count + " 个词，跳过 " + (plan.duplicates + plan.errors.length) + " 行");
      done(next.activeId);
    } else setError("未保存，请检查数据并重试");
  }
  return (
    <Dialog title="导入词表" close={close}>
      <div className="stack">
        <p className="muted">每个文件或工作表自动建书。“词书”列可拆分多本，同名词书会追加新词并保留原进度。</p>
        <label
          className="drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!busy) void load([...e.dataTransfer.files]);
          }}
        >
          <FileUp />
          {busy ? "正在读取…" : "选择文件或拖到这里"}
          <small>CSV · TSV · TXT · XLSX · JSON，可多选</small>
          <input
            type="file"
            accept=".csv,.tsv,.txt,.xlsx,.json"
            multiple
            disabled={busy}
            onChange={(e) => {
              if (e.target.files?.length) void load([...e.target.files]);
              e.target.value = "";
            }}
          />
        </label>
        <div className="spread">
          <a className="link" href="/wordlist.csv" download>
            <Download />
            下载示例词表
          </a>
          <span className="muted">无日期的词可直接学习</span>
        </div>
        <details>
          <summary>粘贴表格或文本</summary>
          <textarea
            rows={4}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={"单词,中文释义\nBon dia,早上好"}
          />
          <button className="secondary" disabled={!raw.trim() || busy} onClick={() => load()}>
            <Plus />
            解析并预览
          </button>
        </details>
        {error && <p role="alert">{error}</p>}
        {tables.map((table, i) => {
          const change = (patch: Partial<Table>) =>
            setTables(tables.map((t, j) => (j === i ? { ...t, ...patch } : t)));
          const count = table.rows.reduce((max, row) => Math.max(max, row.length), 0);
          return (
            <div key={i} className="importTable stack">
              <div className="spread">
                <strong>
                  表 {i + 1} · {table.rows.length - Number(table.header)} 行
                </strong>
                <button
                  className="iconBtn"
                  aria-label="移除此表"
                  onClick={() => setTables(tables.filter((t) => t !== table))}
                >
                  <X />
                </button>
              </div>
              <div className="formGrid">
                <label>
                  默认词书名
                  <input value={table.name} onChange={(e) => change({ name: e.target.value })} />
                </label>
                <label>
                  默认语言
                  <select
                    value={table.language}
                    onChange={(e) => change({ language: e.target.value === "ca-ES" ? "ca-ES" : "es-ES" })}
                  >
                    <option value="ca-ES">加泰语</option>
                    <option value="es-ES">西班牙语</option>
                  </select>
                </label>
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={table.header}
                  onChange={(e) => change({ header: e.target.checked })}
                />
                首行为表头
              </label>
              <details>
                <summary>检查或调整列对应关系</summary>
                <div className="formGrid">
                  {fields.map((field) => (
                    <label key={field}>
                      {fieldNames[field]}
                      <select
                        value={table.columns[field] ?? -1}
                        onChange={(e) => change({ columns: { ...table.columns, [field]: Number(e.target.value) } })}
                      >
                        <option value={-1}>忽略</option>
                        {Array.from({ length: count }, (_, n) => (
                          <option key={n} value={n}>
                            {n + 1} · {table.rows[0][n]?.slice(0, 28)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </details>
            </div>
          );
        })}
        {!!tables.length && (
          <>
            {plan.batches.map((batch) => (
              <div key={batch.name} className="preview">
                <b>
                  {batch.match ? "追加" : "新建"} · {batch.name}（{batch.items.length} 词）
                </b>
                {batch.items.slice(0, 3).map((w, i) => (
                  <div className="spread muted" key={i}>
                    <span>{w.word}</span>
                    <span>{w.zhMeaning}</span>
                  </div>
                ))}
              </div>
            ))}
            <p>
              可导入 {plan.count} 词 · 重复 {plan.duplicates} 行 · 异常 {plan.errors.length} 行
            </p>
            {!!plan.errors.length && (
              <details open>
                <summary>异常行将跳过</summary>
                {plan.errors.slice(0, 10).map((s, i) => (
                  <p role="alert" key={i}>
                    {s}
                  </p>
                ))}
              </details>
            )}
            <button className="primary" disabled={!plan.count || busy} onClick={commit}>
              确认导入 {plan.count} 词
            </button>
          </>
        )}
      </div>
    </Dialog>
  );
}
