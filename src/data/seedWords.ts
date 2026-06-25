import type { VocabWord } from "@/types/vocab";
import { createDefaultMemoryFields } from "@/lib/review";

type SeedEntry = Pick<
  VocabWord,
  "language" | "word" | "pronunciationHint" | "zhMeaning" | "example" | "exampleZh" | "notes"
>;

const catalanSeedEntries: SeedEntry[] = [
  {
    language: "ca-ES",
    word: "hola",
    pronunciationHint: "类似“奥拉”",
    zhMeaning: "你好",
    example: "Hola, com estàs?",
    exampleZh: "你好，你怎么样？",
    notes: "最常见的问候语。"
  },
  {
    language: "ca-ES",
    word: "adéu",
    pronunciationHint: "a-DÉ-u",
    zhMeaning: "再见",
    example: "Adéu, fins demà.",
    exampleZh: "再见，明天见。",
    notes: "也可以说 fins aviat。"
  },
  {
    language: "ca-ES",
    word: "si us plau",
    pronunciationHint: "si us plau",
    zhMeaning: "请",
    example: "Un cafè, si us plau.",
    exampleZh: "请给我一杯咖啡。",
    notes: "礼貌表达。"
  },
  {
    language: "ca-ES",
    word: "gràcies",
    pronunciationHint: "GRA-si-es",
    zhMeaning: "谢谢",
    example: "Moltes gràcies per l'ajuda.",
    exampleZh: "非常感谢你的帮助。",
    notes: "moltes gràcies 表示“非常感谢”。"
  },
  {
    language: "ca-ES",
    word: "perdó",
    pronunciationHint: "per-DÓ",
    zhMeaning: "对不起；抱歉",
    example: "Perdó, no ho entenc.",
    exampleZh: "抱歉，我不明白。",
    notes: "也可用于引起别人注意。"
  },
  {
    language: "ca-ES",
    word: "sí",
    pronunciationHint: "sí",
    zhMeaning: "是；对",
    example: "Sí, vull aprendre català.",
    exampleZh: "是的，我想学习加泰语。",
    notes: "注意重音符号。"
  },
  {
    language: "ca-ES",
    word: "no",
    pronunciationHint: "no",
    zhMeaning: "不；不是",
    example: "No tinc temps avui.",
    exampleZh: "我今天没有时间。",
    notes: "否定句常直接放在动词前。"
  },
  {
    language: "ca-ES",
    word: "avui",
    pronunciationHint: "a-VUI",
    zhMeaning: "今天",
    example: "Avui fa bon temps.",
    exampleZh: "今天天气很好。",
    notes: "时间副词。"
  },
  {
    language: "ca-ES",
    word: "demà",
    pronunciationHint: "de-MÀ",
    zhMeaning: "明天",
    example: "Demà treballo a casa.",
    exampleZh: "明天我在家工作。",
    notes: "结尾重音。"
  },
  {
    language: "ca-ES",
    word: "ahir",
    pronunciationHint: "a-IR",
    zhMeaning: "昨天",
    example: "Ahir vaig estudiar molt.",
    exampleZh: "昨天我学习了很多。",
    notes: "常和过去时连用。"
  },
  {
    language: "ca-ES",
    word: "casa",
    pronunciationHint: "CA-sa",
    zhMeaning: "家；房子",
    example: "La meva casa és petita.",
    exampleZh: "我的房子很小。",
    notes: "阴性名词。"
  },
  {
    language: "ca-ES",
    word: "carrer",
    pronunciationHint: "ca-RER",
    zhMeaning: "街道",
    example: "Visc en aquest carrer.",
    exampleZh: "我住在这条街上。",
    notes: "r 音较明显。"
  },
  {
    language: "ca-ES",
    word: "ciutat",
    pronunciationHint: "siu-TAT",
    zhMeaning: "城市",
    example: "Barcelona és una ciutat gran.",
    exampleZh: "巴塞罗那是一座大城市。",
    notes: "阴性名词。"
  },
  {
    language: "ca-ES",
    word: "pa",
    pronunciationHint: "pa",
    zhMeaning: "面包",
    example: "Compro pa cada matí.",
    exampleZh: "我每天早上买面包。",
    notes: "短词，常见食品词。"
  },
  {
    language: "ca-ES",
    word: "aigua",
    pronunciationHint: "AI-gua",
    zhMeaning: "水",
    example: "Vull una ampolla d'aigua.",
    exampleZh: "我想要一瓶水。",
    notes: "阴性名词，但单数常用 l'aigua。"
  },
  {
    language: "ca-ES",
    word: "cafè",
    pronunciationHint: "ca-FÈ",
    zhMeaning: "咖啡",
    example: "Prenc un cafè al matí.",
    exampleZh: "我早上喝一杯咖啡。",
    notes: "和西语 café 相近。"
  },
  {
    language: "ca-ES",
    word: "menjar",
    pronunciationHint: "men-JAR",
    zhMeaning: "吃；食物",
    example: "M'agrada menjar arròs.",
    exampleZh: "我喜欢吃米饭。",
    notes: "既可作动词，也可作名词。"
  },
  {
    language: "ca-ES",
    word: "beure",
    pronunciationHint: "BEU-re",
    zhMeaning: "喝",
    example: "Necessito beure aigua.",
    exampleZh: "我需要喝水。",
    notes: "不规则动词之一。"
  },
  {
    language: "ca-ES",
    word: "anar",
    pronunciationHint: "a-NAR",
    zhMeaning: "去",
    example: "Vull anar al mercat.",
    exampleZh: "我想去市场。",
    notes: "高频动词。"
  },
  {
    language: "ca-ES",
    word: "venir",
    pronunciationHint: "ve-NIR",
    zhMeaning: "来",
    example: "Pots venir demà?",
    exampleZh: "你明天能来吗？",
    notes: "和西语 venir 同源。"
  },
  {
    language: "ca-ES",
    word: "fer",
    pronunciationHint: "fer",
    zhMeaning: "做；制造",
    example: "Què vols fer avui?",
    exampleZh: "你今天想做什么？",
    notes: "极高频动词。"
  },
  {
    language: "ca-ES",
    word: "tenir",
    pronunciationHint: "te-NIR",
    zhMeaning: "有",
    example: "Tinc una pregunta.",
    exampleZh: "我有一个问题。",
    notes: "tinc 是第一人称现在时。"
  },
  {
    language: "ca-ES",
    word: "ser",
    pronunciationHint: "ser",
    zhMeaning: "是；存在",
    example: "Soc estudiant.",
    exampleZh: "我是学生。",
    notes: "soc 是第一人称现在时。"
  },
  {
    language: "ca-ES",
    word: "estar",
    pronunciationHint: "es-TAR",
    zhMeaning: "在；处于",
    example: "Estic a casa.",
    exampleZh: "我在家。",
    notes: "estic 是第一人称现在时。"
  },
  {
    language: "ca-ES",
    word: "parlar",
    pronunciationHint: "par-LAR",
    zhMeaning: "说；讲话",
    example: "Parlo una mica de català.",
    exampleZh: "我会说一点加泰语。",
    notes: "学习语言时非常实用。"
  },
  {
    language: "ca-ES",
    word: "aprendre",
    pronunciationHint: "a-PREN-dre",
    zhMeaning: "学习",
    example: "Aprenc català cada dia.",
    exampleZh: "我每天学习加泰语。",
    notes: "和“aprender”相近。"
  },
  {
    language: "ca-ES",
    word: "entendre",
    pronunciationHint: "en-TEN-dre",
    zhMeaning: "理解",
    example: "Entens aquesta frase?",
    exampleZh: "你理解这个句子吗？",
    notes: "entenc 表示“我理解”。"
  },
  {
    language: "ca-ES",
    word: "llegir",
    pronunciationHint: "lle-GIR",
    zhMeaning: "读",
    example: "M'agrada llegir llibres.",
    exampleZh: "我喜欢读书。",
    notes: "ll 是加泰语常见拼写。"
  },
  {
    language: "ca-ES",
    word: "escriure",
    pronunciationHint: "es-CRIu-re",
    zhMeaning: "写",
    example: "Puc escriure el meu nom.",
    exampleZh: "我可以写我的名字。",
    notes: "动词原形。"
  },
  {
    language: "ca-ES",
    word: "llibre",
    pronunciationHint: "LLI-bre",
    zhMeaning: "书",
    example: "Aquest llibre és interessant.",
    exampleZh: "这本书很有趣。",
    notes: "阳性名词。"
  },
  {
    language: "ca-ES",
    word: "temps",
    pronunciationHint: "tems",
    zhMeaning: "时间；天气",
    example: "No tinc gaire temps.",
    exampleZh: "我没有太多时间。",
    notes: "也可指天气。"
  },
  {
    language: "ca-ES",
    word: "amic",
    pronunciationHint: "a-MIC",
    zhMeaning: "朋友",
    example: "El meu amic viu aquí.",
    exampleZh: "我的朋友住在这里。",
    notes: "阴性形式 amiga。"
  },
  {
    language: "ca-ES",
    word: "família",
    pronunciationHint: "fa-MÍ-li-a",
    zhMeaning: "家庭；家人",
    example: "La meva família és gran.",
    exampleZh: "我的家庭很大。",
    notes: "阴性名词。"
  },
  {
    language: "ca-ES",
    word: "treball",
    pronunciationHint: "tre-BALL",
    zhMeaning: "工作",
    example: "Tinc molta feina al treball.",
    exampleZh: "我工作上有很多事。",
    notes: "treball 是名词，也关联 treballar。"
  },
  {
    language: "ca-ES",
    word: "escola",
    pronunciationHint: "es-CO-la",
    zhMeaning: "学校",
    example: "Els nens van a l'escola.",
    exampleZh: "孩子们去学校。",
    notes: "阴性名词。"
  },
  {
    language: "ca-ES",
    word: "mercat",
    pronunciationHint: "mer-CAT",
    zhMeaning: "市场",
    example: "Compro fruita al mercat.",
    exampleZh: "我在市场买水果。",
    notes: "生活场景高频词。"
  },
  {
    language: "ca-ES",
    word: "botiga",
    pronunciationHint: "bo-TI-ga",
    zhMeaning: "商店",
    example: "La botiga obre a les nou.",
    exampleZh: "商店九点开门。",
    notes: "阴性名词。"
  },
  {
    language: "ca-ES",
    word: "diners",
    pronunciationHint: "di-NERS",
    zhMeaning: "钱",
    example: "No porto diners.",
    exampleZh: "我没带钱。",
    notes: "通常用复数。"
  },
  {
    language: "ca-ES",
    word: "cotxe",
    pronunciationHint: "COT-xe",
    zhMeaning: "汽车",
    example: "El cotxe és vermell.",
    exampleZh: "这辆车是红色的。",
    notes: "阳性名词。"
  },
  {
    language: "ca-ES",
    word: "tren",
    pronunciationHint: "tren",
    zhMeaning: "火车",
    example: "El tren arriba tard.",
    exampleZh: "火车晚点到了。",
    notes: "交通词。"
  },
  {
    language: "ca-ES",
    word: "platja",
    pronunciationHint: "PLAT-ja",
    zhMeaning: "海滩",
    example: "Anem a la platja diumenge.",
    exampleZh: "我们周日去海滩。",
    notes: "阴性名词。"
  },
  {
    language: "ca-ES",
    word: "muntanya",
    pronunciationHint: "mun-TA-nya",
    zhMeaning: "山",
    example: "La muntanya és molt alta.",
    exampleZh: "这座山很高。",
    notes: "ny 类似西语 ñ。"
  },
  {
    language: "ca-ES",
    word: "bonic",
    pronunciationHint: "bo-NIC",
    zhMeaning: "漂亮的；美好的",
    example: "Aquest poble és molt bonic.",
    exampleZh: "这个村庄很漂亮。",
    notes: "阴性形式 bonica。"
  },
  {
    language: "ca-ES",
    word: "gran",
    pronunciationHint: "gran",
    zhMeaning: "大的",
    example: "És una plaça gran.",
    exampleZh: "这是一个大广场。",
    notes: "常放在名词后。"
  },
  {
    language: "ca-ES",
    word: "petit",
    pronunciationHint: "pe-TIT",
    zhMeaning: "小的",
    example: "Tinc un gos petit.",
    exampleZh: "我有一只小狗。",
    notes: "阴性形式 petita。"
  },
  {
    language: "ca-ES",
    word: "bo",
    pronunciationHint: "bo",
    zhMeaning: "好的；好吃的",
    example: "Aquest formatge és molt bo.",
    exampleZh: "这个奶酪很好吃。",
    notes: "阴性形式 bona。"
  },
  {
    language: "ca-ES",
    word: "dolent",
    pronunciationHint: "do-LENT",
    zhMeaning: "坏的；差的",
    example: "El temps és dolent avui.",
    exampleZh: "今天天气不好。",
    notes: "形容词。"
  },
  {
    language: "ca-ES",
    word: "ràpid",
    pronunciationHint: "RÀ-pid",
    zhMeaning: "快的",
    example: "El metro és ràpid.",
    exampleZh: "地铁很快。",
    notes: "阴性形式 ràpida。"
  },
  {
    language: "ca-ES",
    word: "lent",
    pronunciationHint: "lent",
    zhMeaning: "慢的",
    example: "Aquest ordinador és lent.",
    exampleZh: "这台电脑很慢。",
    notes: "反义词是 ràpid。"
  },
  {
    language: "ca-ES",
    word: "fàcil",
    pronunciationHint: "FÀ-cil",
    zhMeaning: "容易的",
    example: "Aquesta paraula és fàcil.",
    exampleZh: "这个词很简单。",
    notes: "学习反馈常用词。"
  },
  {
    language: "ca-ES",
    word: "difícil",
    pronunciationHint: "di-FÍ-cil",
    zhMeaning: "困难的",
    example: "La pronunciació és difícil.",
    exampleZh: "发音很难。",
    notes: "注意重音。"
  },
  {
    language: "ca-ES",
    word: "sempre",
    pronunciationHint: "SEM-pre",
    zhMeaning: "总是",
    example: "Sempre estudio després de sopar.",
    exampleZh: "我总是在晚饭后学习。",
    notes: "频率副词。"
  },
  {
    language: "ca-ES",
    word: "mai",
    pronunciationHint: "mai",
    zhMeaning: "从不；曾经",
    example: "Mai no menjo tard.",
    exampleZh: "我从不很晚吃饭。",
    notes: "否定时常与 no 连用。"
  },
  {
    language: "ca-ES",
    word: "ara",
    pronunciationHint: "A-ra",
    zhMeaning: "现在",
    example: "Ara visc a Barcelona.",
    exampleZh: "我现在住在巴塞罗那。",
    notes: "时间副词。"
  }
];

export function createSeedWords(): VocabWord[] {
  return catalanSeedEntries.map((entry, index) => ({
    id: `seed-ca-${String(index + 1).padStart(3, "0")}`,
    ...entry,
    esMeaning: "",
    enMeaning: "",
    theme: "常用词",
    studyDay: "",
    planDate: "",
    tags: ["内置词库"],
    ...createDefaultMemoryFields()
  }));
}
