export function toDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToDateKey(days: number, from = new Date()): string {
  const next = new Date(from);
  next.setHours(12, 0, 0, 0);
  next.setDate(next.getDate() + days);
  return toDateKey(next);
}

export function parseDate(value: string) {
  if (!value) return null;
  const match = /^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/.exec(value);
  if (!match) return undefined;
  const key = match[1] + "-" + match[2].padStart(2, "0") + "-" + match[3].padStart(2, "0");
  if (toDateKey(new Date(key + "T12:00:00")) === key) return key;
}
