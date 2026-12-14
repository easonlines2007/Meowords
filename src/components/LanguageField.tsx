import { commonCodes, languageName } from "@/lib/language";
export function LanguageField({ value, change }: { value: string; change: (v: string) => void }) {
  const custom = !commonCodes.includes(value);
  return (
    <>
      <select
        aria-label="选择语言"
        value={custom ? "other" : value}
        onChange={(e) => change(e.target.value === "other" ? "" : e.target.value)}
      >
        {commonCodes.map((c) => (
          <option key={c} value={c}>
            {languageName(c)} · {c}
          </option>
        ))}
        <option value="other">其他语言代码…</option>
      </select>
      {custom && (
        <input
          aria-label="语言代码"
          required
          autoCapitalize="none"
          spellCheck={false}
          placeholder="例如 sw-KE"
          value={value}
          onChange={(e) => change(e.target.value)}
        />
      )}
    </>
  );
}
