import type { LanguageCode } from "@/types/vocab";

export type SpeechRate = 0.75 | 1 | 1.15;

export interface SpeechSettings {
  catalanVoiceURI: string;
  catalanVoiceName: string;
  catalanVoiceLang: string;
  rate: SpeechRate;
  allowCatalanFallback: boolean;
  autoSpeak: boolean;
}

export interface SpeakResult {
  ok: boolean;
  warning: string;
}

export interface VoiceInfo {
  name: string;
  lang: string;
  voiceURI: string;
  default: boolean;
  localService: boolean;
}

const SPEECH_SETTINGS_KEY = "catalan-vocab-app-speech-settings-v1";
const CATALAN_TEST_SENTENCE = "Bon dia, em dic Eason. Estic aprenent català.";

export const catalanTestSentence = CATALAN_TEST_SENTENCE;

export const defaultSpeechSettings: SpeechSettings = {
  catalanVoiceURI: "",
  catalanVoiceName: "",
  catalanVoiceLang: "",
  rate: 1,
  allowCatalanFallback: false,
  autoSpeak: true
};

export function loadSpeechSettings(): SpeechSettings {
  if (typeof window === "undefined") {
    return defaultSpeechSettings;
  }

  try {
    const parsed = JSON.parse(window.localStorage.getItem(SPEECH_SETTINGS_KEY) || "{}") as Partial<SpeechSettings>;
    return normalizeSpeechSettings(parsed);
  } catch {
    return defaultSpeechSettings;
  }
}

export function saveSpeechSettings(settings: SpeechSettings): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(SPEECH_SETTINGS_KEY, JSON.stringify(normalizeSpeechSettings(settings)));
}

export function normalizeSpeechSettings(settings: Partial<SpeechSettings>): SpeechSettings {
  const rate = settings.rate === 0.75 || settings.rate === 1.15 ? settings.rate : 1;

  return {
    catalanVoiceURI: settings.catalanVoiceURI || "",
    catalanVoiceName: settings.catalanVoiceName || "",
    catalanVoiceLang: settings.catalanVoiceLang || "",
    rate,
    allowCatalanFallback: Boolean(settings.allowCatalanFallback),
    autoSpeak: settings.autoSpeak !== false
  };
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [];
  }

  return window.speechSynthesis.getVoices();
}

export function toVoiceInfo(voice: SpeechSynthesisVoice): VoiceInfo {
  return {
    name: voice.name,
    lang: voice.lang,
    voiceURI: voice.voiceURI,
    default: voice.default,
    localService: voice.localService
  };
}

export function isCatalanLanguage(language: LanguageCode): boolean {
  return language === "ca" || language === "ca-ES";
}

export function findMontseVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return voices.find((voice) => voice.name.toLowerCase().includes("montse"));
}

export function isCatalanVoice(voice: SpeechSynthesisVoice): boolean {
  const lang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  return (
    lang === "ca-es" ||
    lang.startsWith("ca") ||
    name.includes("montse") ||
    name.includes("catalan") ||
    name.includes("català") ||
    name.includes("catala")
  );
}

export function findRecommendedCatalanVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return (
    findMontseVoice(voices) ||
    voices.find((voice) => voice.lang.toLowerCase() === "ca-es") ||
    voices.find((voice) => voice.lang.toLowerCase().startsWith("ca")) ||
    voices.find((voice) => voice.name.toLowerCase().includes("catalan")) ||
    voices.find((voice) => voice.name.toLowerCase().includes("català")) ||
    voices.find((voice) => voice.name.toLowerCase().includes("catala"))
  );
}

export function findSelectedVoice(
  voices: SpeechSynthesisVoice[],
  settings: SpeechSettings
): SpeechSynthesisVoice | undefined {
  if (!settings.catalanVoiceURI && !settings.catalanVoiceName) {
    return undefined;
  }

  return (
    voices.find((voice) => voice.voiceURI === settings.catalanVoiceURI) ||
    voices.find((voice) => voice.name === settings.catalanVoiceName && voice.lang === settings.catalanVoiceLang)
  );
}

export function applyRecommendedCatalanVoice(
  voices: SpeechSynthesisVoice[],
  settings: SpeechSettings
): SpeechSettings {
  if (settings.catalanVoiceURI || settings.catalanVoiceName) {
    return settings;
  }

  const recommendedVoice = findRecommendedCatalanVoice(voices);
  if (!recommendedVoice) {
    return settings;
  }

  return {
    ...settings,
    catalanVoiceURI: recommendedVoice.voiceURI,
    catalanVoiceName: recommendedVoice.name,
    catalanVoiceLang: recommendedVoice.lang
  };
}

function getLanguageTag(language: LanguageCode): string {
  if (language === "ca") {
    return "ca-ES";
  }

  return language;
}

function findSpanishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return (
    voices.find((voice) => voice.lang.toLowerCase() === "es-es") ||
    voices.find((voice) => voice.lang.toLowerCase().startsWith("es"))
  );
}

function findSystemDefaultVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return voices.find((voice) => voice.default) || voices[0];
}

export function speakText(
  text: string,
  language: LanguageCode,
  voices: SpeechSynthesisVoice[],
  settings: SpeechSettings
): SpeakResult {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return {
      ok: false,
      warning: "当前浏览器不支持系统发音功能，可以继续学习文字内容。"
    };
  }

  const utterance = new SpeechSynthesisUtterance(text);
  const normalizedLanguage = getLanguageTag(language);
  const selectedCatalanVoice = findSelectedVoice(voices, settings);
  let voice: SpeechSynthesisVoice | undefined;
  let warning = "";

  if (isCatalanLanguage(language)) {
    voice = selectedCatalanVoice || findRecommendedCatalanVoice(voices);

    if (!voice) {
      voice = findSpanishVoice(voices) || findSystemDefaultVoice(voices);
      warning = "当前设备无加泰语语音，已使用西班牙语或系统默认语音。";
    }
  } else {
    voice =
      voices.find((item) => item.lang.toLowerCase() === normalizedLanguage.toLowerCase()) ||
      voices.find((item) => item.lang.toLowerCase().startsWith(normalizedLanguage.slice(0, 2).toLowerCase())) ||
      findSystemDefaultVoice(voices);
  }

  utterance.lang = normalizedLanguage;
  utterance.rate = settings.rate;
  utterance.voice = voice ?? null;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);

  return { ok: true, warning };
}
