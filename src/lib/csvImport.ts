import { inferLanguage, normalizeLanguage } from "./language";
import readXlsx from "read-excel-file/browser";
import Papa from "papaparse";
import {
  createId,
  DEFAULT_LIMIT,
  emptyFields,
  identity,
  newWord,
  splitTags,
  type Book,
  type LanguageCode,
  type VocabState,
  type WordFields
} from "@/types/vocab";
import { parseDate } from "./date";

const aliases = {
  word: [
    "source",
    "targetword",
    "vocabulary",
    "单词原文",
    "word",
    "front",
    "term",
    "phrase",
    "catalan",
    "català",
    "catala",
    "ca",
    "palabra",
    "paraula",
    "单词",
    "词条",
    "短语",
    "原文",
    "正面",
    "加泰语",
    "加泰罗尼亚语"
  ],
  zhMeaning: [
    "gloss",
    "answer",
    "target",
    "译文",
    "zh",
    "zhmeaning",
    "cn",
    "chinese",
    "meaning",
    "translation",
    "definition",
    "中文",
    "中文释义",
    "中文意思",
    "中文翻译",
    "翻译",
    "释义",
    "意思",
    "back",
    "背面"
  ],
  language: ["lang", "language", "语言", "语种"],
  book: ["book", "bookname", "deck", "词书", "词书名", "书名", "词库", "牌组"],
  pronunciationHint: ["pronunciation", "pronunciationhint", "ipa", "phonetic", "音标", "发音", "读音", "发音提示"],
  example: ["example", "sentence", "examplesentence", "例句", "原文例句"],
  exampleZh: ["examplezh", "exampletranslation", "sentencezh", "例句翻译", "例句中文", "例句释义"],
  esMeaning: ["spanish", "es", "español", "esmeaning", "spanishmeaning", "西语", "西班牙语"],
  enMeaning: ["english", "en", "enmeaning", "englishmeaning", "英语", "英文"],
  planDate: ["date", "plandate", "日期", "计划日期", "学习日期"],
  theme: ["theme", "topic", "unit", "主题", "单元", "分类"],
  studyDay: ["day", "studyday", "天数", "学习天数"],
  tags: ["tags", "tag", "标签"],
  notes: ["notes", "note", "备注", "笔记", "注释"]
};
export type Field = keyof typeof aliases;
export const fields = Object.keys(aliases) as Field[];
export const fieldNames: Record<Field, string> = {
  word: "单词",
  zhMeaning: "释义",
  language: "语言",
  book: "词书",
  pronunciationHint: "发音 / IPA",
  example: "例句",
  exampleZh: "例句翻译",
  esMeaning: "西语",
  enMeaning: "英语",
  planDate: "计划日期",
  theme: "主题",
  studyDay: "天数",
  tags: "标签",
  notes: "备注"
};
export interface Table {
  name: string;
  rows: string[][];
  header: boolean;
  columns: Partial<Record<Field, number>>;
  language: LanguageCode;
}

const clean = (s: string) => s.toLowerCase().replace(/[\s_\-\uFEFF]/g, "");
export function detect(name: string, rows: string[][]): Table {
  const cleaned = rows.map((row) => row.map((item) => item.trim())).filter((row) => row.some(Boolean));
  if (!cleaned.length) throw new Error(name + " 没有内容");
  const first = cleaned[0].map(clean);
  const columns: Table["columns"] = {};
  for (const field of fields) {
    const index = first.findIndex((h) => aliases[field].includes(h));
    if (index >= 0) columns[field] = index;
  }
  // Named language columns can be the source or the translation (e.g. French,English).
  const named = cleaned[0].map((h, i) => {
    // Do not mistake short words or metadata such as day and ipa for a language header.
    if (["cn", "ipa", "day", "tag", "id"].includes(first[i]) || /^[a-z]{3}$/i.test(h)) return null;
    return normalizeLanguage(h);
  });
  if (columns.zhMeaning === 0 && columns.word == null && named[0] && named[1]) {
    columns.word = 0;
    columns.zhMeaning = 1;
  }
  if (columns.word == null) {
    const src = named.findIndex((code, i) => code && i !== columns.zhMeaning);
    if (src >= 0) columns.word = src;
  }
  if (columns.word != null && columns.zhMeaning == null) {
    const dest = named.findIndex((code, i) => code && i !== columns.word);
    if (dest >= 0) columns.zhMeaning = dest;
  }
  for (const field of ["esMeaning", "enMeaning"] as const) {
    if (columns[field] === columns.word || columns[field] === columns.zhMeaning) delete columns[field];
  }
  const header = (columns.zhMeaning != null || columns.word != null) && Object.keys(columns).length > 1;
  const source = header ? (columns.word ?? 0) : 0;
  const language =
    (header && named[source]) ||
    inferLanguage(
      name,
      cleaned.slice(Number(header), 41).map((r) => r[source] ?? "")
    );
  return { name, rows: cleaned, header, language, columns: header ? columns : { word: 0, zhMeaning: 1 } };
}

export function parseText(name: string, text: string) {
  const value = text
    .replace(/^\uFEFF/, "")
    .replace(/^[ \r\n]+|[ \r\n]+$/g, "")
    .replace(/^#(?:separator|html|columns|deck column|tags column):.*[\r\n]+/gim, "");
  if (!value) throw new Error("请提供词表内容");
  if (value.startsWith("[") || value.startsWith("{")) {
    const data: unknown = JSON.parse(value);
    if (!Array.isArray(data) || !data.length || data.some((item) => !item || typeof item !== "object"))
      throw new Error("JSON 词表应为对象数组。请到设置页恢复学习备份。");
    if (data.every(Array.isArray))
      return detect(
        name,
        data.map((row) => row.map((v) => String(v ?? "")))
      );
    const keys = [...new Set(data.flatMap((item) => Object.keys(item)))];
    return detect(name, [keys, ...data.map((item) => keys.map((k) => String(item[k] ?? "")))]);
  }
  const result = Papa.parse<string[]>(value, {
    skipEmptyLines: "greedy",
    delimitersToGuess: ["\t", ",", ";", "|"]
  });
  const issue = result.errors.find((error) => error.type === "Quotes");
  if (issue) throw new Error(name + " 第 " + ((issue.row ?? 0) + 1) + " 行引号不匹配");
  if (result.data.every((row) => row.length < 2)) throw new Error("需要两列，请用逗号、分号或制表符分隔单词与释义");
  return detect(name, result.data);
}

export async function readTableFile(file: File): Promise<Table[]> {
  const name = file.name.replace(/\.[^.]+$/, "");
  if (/\.xlsx$/i.test(file.name)) {
    const sheets = (await readXlsx(file)).filter((sheet) => sheet.data.length);
    if (!sheets.length) throw new Error("Excel 工作簿为空");
    return sheets.map(({ sheet, data }) =>
      detect(
        sheets.length === 1 ? name : sheet,
        data.map((row) =>
          row.map((cell) => (cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell ?? "")))
        )
      )
    );
  }
  if (/\.xls$/i.test(file.name)) throw new Error("请先将 .xls 另存为 .xlsx");
  return [parseText(name, await file.text())];
}

interface Batch {
  name: string;
  match?: Book;
  items: WordFields[];
  seen: Set<string>;
}
export function preview(tables: Table[], state: VocabState) {
  const groups = new Map<string, Batch>();
  const existing = new Map(state.books.map((book) => [book.name.toLowerCase(), book]));
  const known = new Map<string, Set<string>>();
  const errors: string[] = [];
  let duplicates = 0,
    count = 0;
  tables.forEach((table) => {
    const offset = Number(table.header);
    table.rows.slice(offset).forEach((row, i) => {
      const col = (field: Field) => row[table.columns[field] ?? -1] || "";
      const issue = (s: string) => errors.push((table.name || "词表") + " · 第 " + (i + 1 + offset) + " 行，" + s);
      const name = col("book") || table.name.trim();
      const language = normalizeLanguage(col("language") || table.language);
      const planDate = parseDate(col("planDate"));
      if (!name) return issue("请填写词书名");
      if (!language) return issue("请检查语言代码，例如 en、fr、ja 或 ar-SA");
      if (planDate === undefined) return issue("无效日期，请用 YYYY-MM-DD");
      if (!col("word") || !col("zhMeaning")) return issue("缺少单词或释义");
      if (table.columns.word === table.columns.zhMeaning) return issue("单词和释义不能是同一列");
      const entry: WordFields = {
        ...emptyFields,
        language,
        word: col("word"),
        zhMeaning: col("zhMeaning"),
        pronunciationHint: col("pronunciationHint"),
        example: col("example"),
        exampleZh: col("exampleZh"),
        theme: col("theme"),
        studyDay: col("studyDay"),
        notes: col("notes"),
        tags: splitTags(col("tags")),
        esMeaning: col("esMeaning"),
        enMeaning: col("enMeaning"),
        planDate
      };
      const key = name.toLowerCase();
      let batch = groups.get(key);
      if (!batch) {
        const match = existing.get(key);
        if (match && !known.size) {
          for (const word of state.words) {
            const keys = known.get(word.bookId) ?? new Set<string>();
            keys.add(identity(word));
            known.set(word.bookId, keys);
          }
        }
        const seen = (match && known.get(match.id)) || new Set<string>();
        batch = { name, match, items: [], seen };
        groups.set(key, batch);
      }
      if (batch.seen.has(identity(entry))) {
        duplicates++;
        return;
      }
      batch.items.push(entry);
      batch.seen.add(identity(entry));
      count++;
    });
  });
  return { batches: [...groups.values()], errors, duplicates, count };
}

export function applyImport(state: VocabState, plan: ReturnType<typeof preview>): VocabState {
  const books = [...state.books],
    words = [...state.words];
  let activeId = "";
  for (const batch of plan.batches) {
    if (!batch.items.length) continue;
    const book = batch.match ?? { id: createId(), name: batch.name, limit: DEFAULT_LIMIT };
    if (!batch.match) books.push(book);
    activeId ||= book.id;
    batch.items.forEach((fields) => words.push(newWord(fields, book.id)));
  }
  return { ...state, books, words, activeId: activeId || state.activeId };
}
