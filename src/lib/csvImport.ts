import type { VocabWord } from "@/types/vocab";
import { createDefaultMemoryFields } from "./review";

export interface CsvImportResult {
  words: VocabWord[];
  imported: number;
  skipped: number;
  failed: number;
}

type CsvRow = Record<string, string>;

const requiredHeaders = ["day", "date", "theme", "catalan", "zh", "es", "en", "tags"];

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const nextChar = text[index + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        field += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && nextChar === "\n") {
        index += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  row.push(field);
  rows.push(row);
  return rows.filter((item) => item.some((value) => value.trim()));
}

function normalizeHeader(header: string): string {
  return header.trim().replace(/^\uFEFF/, "").toLowerCase();
}

function rowsToObjects(rows: string[][]): CsvRow[] {
  const [headerRow, ...dataRows] = rows;
  const headers = headerRow.map(normalizeHeader);
  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));

  if (missingHeaders.length > 0) {
    throw new Error(`CSV 缺少字段：${missingHeaders.join(", ")}`);
  }

  return dataRows.map((row) => {
    return headers.reduce<CsvRow>((result, header, index) => {
      result[header] = (row[index] || "").trim();
      return result;
    }, {});
  });
}

function parseTags(rawTags: string): string[] {
  return rawTags
    .split(/[,，;；|、]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}

export function importAnkiCsv(
  text: string,
  existingWords: VocabWord[],
  createId: () => string
): CsvImportResult {
  const rows = rowsToObjects(parseCsvRows(text));
  const existingKeys = new Set(existingWords.map((word) => `${word.language}::${word.word.trim().toLowerCase()}`));
  const importedWords: VocabWord[] = [];
  let skipped = 0;
  let failed = 0;

  rows.forEach((row) => {
    const catalan = row.catalan?.trim();
    const zh = row.zh?.trim();

    if (!catalan || !zh) {
      failed += 1;
      return;
    }

    const duplicateKey = `ca::${catalan.toLowerCase()}`;
    const legacyDuplicateKey = `ca-ES::${catalan.toLowerCase()}`;

    if (existingKeys.has(duplicateKey) || existingKeys.has(legacyDuplicateKey)) {
      skipped += 1;
      return;
    }

    const now = new Date().toISOString();
    const planDate = row.date || null;
    importedWords.push({
      id: createId(),
      language: "ca",
      word: catalan,
      pronunciationHint: catalan,
      zhMeaning: zh,
      esMeaning: row.es || "",
      enMeaning: row.en || "",
      example: "",
      exampleZh: "",
      notes: row.theme ? `主题：${row.theme}` : "",
      theme: row.theme || "",
      studyDay: row.day || "",
      tags: parseTags(row.tags || ""),
      ...createDefaultMemoryFields(),
      status: "learning",
      planDate,
      firstLearnedAt: null,
      nextReview: planDate,
      dueDate: planDate,
      repetitions: 0,
      interval: 0,
      intervalDays: 0,
      easeFactor: 2.3,
      lapses: 0,
      lastReviewedAt: null,
      createdAt: now,
      updatedAt: now
    });
    existingKeys.add(duplicateKey);
  });

  return {
    words: importedWords,
    imported: importedWords.length,
    skipped,
    failed
  };
}
