import { LanguageField } from "./LanguageField";
import { normalizeLanguage } from "@/lib/language";
import { useState } from "react";
import { Check, Trash2 } from "lucide-react";
import {
  identity,
  newWord,
  splitTags,
  emptyFields,
  type VocabWord,
  type Book,
  type WordFields
} from "@/types/vocab";
import { Dialog, type Actions } from "./shared";
import { fieldNames } from "@/lib/csvImport";

const editFields = [
  "word",
  "zhMeaning",
  "pronunciationHint",
  "example",
  "exampleZh",
  "esMeaning",
  "enMeaning",
  "theme",
  "studyDay",
  "notes"
] as const;

export function WordEditor({
  app,
  book,
  word,
  close
}: {
  app: Actions;
  book: Book;
  word?: VocabWord;
  close: () => void;
}) {
  const [message, setMessage] = useState("");
  const { state, save } = app;
  const item = word ?? emptyFields;
  const [code, setCode] = useState(
    word?.language ?? state.words.find((w) => w.bookId === book.id)?.language ?? item.language
  );

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (key: string) => String(form.get(key) || "").trim();
    const language = normalizeLanguage(code);
    if (!language) return setMessage("请输入有效的语言代码");
    const fields: WordFields = {
      ...emptyFields,
      language,
      tags: splitTags(get("tags")),
      planDate: get("planDate") || null
    };
    editFields.forEach((key) => {
      fields[key] = get(key);
    });
    if (!fields.word || !fields.zhMeaning) return setMessage("请填写单词和释义");
    if (state.words.some((w) => w.id !== word?.id && w.bookId === book.id && identity(w) === identity(fields)))
      return setMessage("此词书中已有相同语言的这个词");
    const words = word
      ? state.words.map((w) => (w.id === word.id ? { ...w, ...fields } : w))
      : [...state.words, newWord(fields, book.id)];
    if (await save({ ...state, words })) close();
  }

  async function remove() {
    if (!word || !confirm("删除「" + word.word + "」及其学习记录？此操作无法撤销。")) return;
    if (
      await save({
        ...state,
        words: state.words.filter((w) => w.id !== word.id),
        reviewLog: state.reviewLog.filter((entry) => entry.wordId !== word.id)
      })
    )
      close();
  }

  return (
    <Dialog title={word ? "编辑单词" : "添加单词"} close={close}>
      <form className="stack" onSubmit={submit}>
        <div className="formGrid">
          <label>
            语言
            <LanguageField value={code} change={setCode} />
          </label>
          <label>
            首次学习日期
            <input
              type="date"
              name="planDate"
              min="0001-01-01"
              max="9999-12-31"
              defaultValue={item.planDate || ""}
              readOnly={!!word?.firstLearnedAt}
            />
          </label>
          {editFields.map((key) => (
            <label
              key={key}
              className={["example", "exampleZh", "notes", "pronunciationHint"].includes(key) ? "wide" : ""}
            >
              {fieldNames[key]}
              {["word", "zhMeaning"].includes(key) && " *"}
              <input
                dir="auto"
                name={key}
                defaultValue={item[key]}
                required={["word", "zhMeaning"].includes(key)}
              />
            </label>
          ))}
          <label className="wide">
            标签
            <input name="tags" defaultValue={item.tags.join(", ")} placeholder="用逗号分隔" />
          </label>
        </div>
        {message && <p role="alert">{message}</p>}
        <div className="spread">
          {word && (
            <button type="button" className="danger" onClick={remove}>
              <Trash2 />
              删除
            </button>
          )}
          <button className="primary">
            <Check />
            保存单词
          </button>
        </div>
      </form>
    </Dialog>
  );
}
