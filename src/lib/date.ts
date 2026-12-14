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

// Each local time window keeps the same greeting until the next part of the day.
const greetings = [
  [5, "还没睡呀？", "夜深啦，慢慢来。", "小夜猫，你好呀！"],
  [9, "早安，新的一天！", "早呀，睡得好吗？", "早安，今天也加油！"],
  [12, "上午好呀！", "早上好，又见面啦！", "早呀，今天好吗？"],
  [14, "午安，吃过饭了吗？", "中午好呀！", "午安，歇一会儿吧。"],
  [18, "下午好，喝杯茶吗？", "下午好，又见面啦！", "下午好，来坐坐。"],
  [22, "晚上好，今天好吗？", "晚上好，又见面啦！", "晚上好，辛苦啦！"],
  [24, "夜深啦，慢慢来。", "小夜猫，你好呀！", "晚安，读完就睡吧。"]
] as const;
export function greeting(now: Date) {
  const [, ...options] = greetings.find(([end]) => now.getHours() < end)!;
  return options[now.getDate() % options.length];
}
