// Short identifiers preserve legacy Spanish/Catalan identity and common locales.
const presets: Record<string, string[]> = {
  "ca-ES": ["加泰语", "加泰罗尼亚语", "catala", "catalan", "català", "caes"],
  "es-ES": ["西班牙语", "西语", "español", "spanish", "eses"],
  "en-US": ["英语", "英文", "english"],
  "en-GB": ["英式英语"],
  "fr-FR": ["法语", "法文", "français", "french"],
  "de-DE": ["德语", "德文", "deutsch", "german"],
  "it-IT": ["意大利语", "italian", "italiano"],
  "ja-JP": ["日语", "日文", "日本語", "japanese"],
  "ko-KR": ["韩语", "韩文", "한국어", "korean"],
  "zh-CN": ["中文", "汉语", "chinese", "简体中文"],
  "zh-TW": ["繁体中文"],
  "yue-HK": ["粤语", "cantonese"],
  "pt-BR": ["葡萄牙语", "葡语", "portuguese", "português"],
  "pt-PT": ["欧洲葡语"],
  "ar-SA": ["阿拉伯语", "阿语", "arabic", "العربية"],
  "ru-RU": ["俄语", "русский", "russian"],
  "nl-NL": ["荷兰语", "dutch"],
  "tr-TR": ["土耳其语", "turkish"],
  "hi-IN": ["印地语", "hindi"],
  "th-TH": ["泰语", "thai"],
  "vi-VN": ["越南语", "vietnamese"],
  "id-ID": ["印尼语", "indonesian"],
  "pl-PL": ["波兰语", "polish"],
  "el-GR": ["希腊语", "greek"],
  "he-IL": ["希伯来语", "hebrew"],
  "uk-UA": ["乌克兰语", "ukrainian"],
  "sv-SE": ["瑞典语", "swedish"],
  "fi-FI": ["芬兰语", "finnish"],
  "eu-ES": ["巴斯克语", "basque"],
  "gl-ES": ["加利西亚语", "galician"]
};
export const commonCodes = Object.keys(presets);
const codes = new Map<string, string>();
for (const [code, names] of Object.entries(presets)) {
  const base = code.split("-")[0];
  if (!codes.has(base)) codes.set(base, code);
  for (const n of names) codes.set(n.toLowerCase(), code);
}
export function normalizeLanguage(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase().replace(/_/g, "-");
  const known = codes.get(cleaned);
  if (known) return known;
  if (!/^[a-z]{2,3}(-[a-z0-9]{1,8})*$/.test(cleaned)) return null;
  try {
    const [canonical] = Intl.getCanonicalLocales(cleaned);
    return codes.get(canonical) ?? canonical;
  } catch {
    return null;
  }
}
export function languageName(code: string) {
  if (presets[code]) return presets[code][0];
  try {
    return new Intl.DisplayNames(["zh-CN"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}
export function inferLanguage(title: string, values: string[]) {
  const name = title.toLowerCase();
  for (const [alias, code] of [...codes].sort((a, b) => b[0].length - a[0].length)) {
    if (alias.length > 1 && /[\u3400-\u9fff]/.test(alias) && name.includes(alias)) return code;
  }
  for (const token of name.split(/[\s._-]+/)) {
    if (codes.has(token)) return codes.get(token)!;
  }
  const sample = values.slice(0, 40).join(" ");
  if (/[ぁ-ヿ]/.test(sample)) return "ja-JP";
  if (/[가-힣]/.test(sample)) return "ko-KR";
  if (/[ก-๛]/.test(sample)) return "th-TH";
  if (/[א-ת]/.test(sample)) return "he-IL";
  if (/[Α-ω]/.test(sample)) return "el-GR";
  if (/[\u0600-\u06ff]/.test(sample)) return "ar-SA";
  if (/[іїєґ]/i.test(sample)) return "uk-UA";
  if (/[а-яё]/i.test(sample)) return "ru-RU";
  if (/[一-鿿]/.test(sample)) return "zh-CN";
  return "ca-ES";
}
export function extraKeys(code: string) {
  const keys: Record<string, string> = {
    ca: "àèéíïòóúüç·",
    es: "áéíóúüñ¿¡",
    fr: "àâçèéêëîïôùûüœ",
    de: "äöüß",
    it: "àèéìòù",
    pt: "áàâãçéêíóôõú",
    tr: "çğıöşü",
    pl: "ąćęłńóśźż",
    sv: "åäö",
    nl: "éëïöü",
    ru: "ё",
    gl: "áéíóúñ",
    da: "æøå",
    no: "æøå",
    fi: "äö"
  };
  return keys[code.split("-")[0]] ?? "";
}
export function greeting(code: string, hour: number) {
  const base = code.split("-")[0];
  const words: Record<string, string> = {
    ca: hour < 5 || hour >= 21 ? "Bona nit" : hour < 13 ? "Bon dia" : hour < 19 ? "Bona tarda" : "Bon vespre",
    en: "Hello",
    es: "Hola",
    fr: "Bonjour",
    de: "Hallo",
    it: "Ciao",
    pt: "Olá",
    ja: "こんにちは",
    ko: "안녕하세요",
    ar: "مرحبًا",
    ru: "Привет",
    zh: "你好",
    tr: "Merhaba",
    he: "שלום",
    nl: "Hallo",
    th: "สวัสดี"
  };
  return words[base] ?? "Meowords";
}
