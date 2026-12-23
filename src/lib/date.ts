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
// Keep public/fonts/story.woff2 and public/sw.js updated whenever adding new characters.
const greetings = [
  [
    5,
    "还没睡呀？",
    "夜深啦，慢慢来。",
    "小夜猫，你好呀！",
    "灯还亮着呢！",
    "星光陪你读两页。",
    "翻完几页就睡吧～",
    "夜风轻轻的呢～",
    "今夜也在发光呀！",
    "月亮还没打烊呢。",
    "安静的夜最宜记词。"
  ],
  [
    9,
    "早安，新的一天！",
    "早呀，睡得好吗？",
    "早安，今天也加油！",
    "晨光落在书页上啦！",
    "伸个懒腰再开始～",
    "早起的猫有词背！",
    "先喝口水醒醒神吧。",
    "清晨记词最灵光啦！",
    "今天也会很顺利的！",
    "太阳刚刚探头呢～"
  ],
  [
    12,
    "上午好呀！",
    "早上好，又见面啦！",
    "早呀，今天好吗？",
    "趁头脑清醒学几词！",
    "今天的风很温柔呢～",
    "翻开新的一页吧！",
    "小步走也能走很远。",
    "状态正好，来一组？",
    "把词收进口袋里吧！",
    "猫猫陪你认真学！"
  ],
  [
    14,
    "午安，吃过饭了吗？",
    "中午好呀！",
    "午安，歇一会儿吧。",
    "饭后翻两页刚好～",
    "晒会儿太阳再出发！",
    "午休前记几个词？",
    "慢悠悠地学也很好。",
    "暖洋洋的中午呀！",
    "小憩片刻，充充电～",
    "午间时光真舒服呢。"
  ],
  [
    18,
    "下午好，喝杯茶吗？",
    "下午好，又见面啦！",
    "下午好，来坐坐。",
    "泡杯热茶慢慢背～",
    "午后的阳光真甜呀！",
    "困了就听听发音吧！",
    "偷得浮生半日学～",
    "橘色黄昏快到啦！",
    "学几个词解解闷？",
    "今天也要夸夸自己！"
  ],
  [
    22,
    "晚上好，今天好吗？",
    "晚上好，又见面啦！",
    "晚上好，辛苦啦！",
    "点亮台灯，翻开书吧。",
    "忙碌一天，喘口气～",
    "晚风很适合读几句！",
    "收尾今日小目标吧！",
    "今晚也来打个卡？",
    "静下心来学一会儿。",
    "猫猫等你很久啦！"
  ],
  [
    24,
    "晚安，读完就睡吧。",
    "睡前复习记得牢哦！",
    "今天已经很棒啦！",
    "记完这组去梦乡～",
    "小猫打哈欠啦！",
    "把词带进好梦里吧。",
    "夜色温柔，慢慢收尾。",
    "最后看一眼单词吧！",
    "早点休息，明天见！",
    "关灯前的小小仪式～"
  ]
] as const;

export function greeting(now: Date) {
  const [, ...options] = greetings.find(([end]) => now.getHours() < end)!;
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  return options[((day % options.length) + options.length) % options.length];
}
