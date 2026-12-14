import { languageName } from "./language";
import type { LanguageCode } from "@/types/vocab";

export interface SpeechSettings {
  catalanVoiceURI: string;
  catalanVoiceName: string;
  catalanVoiceLang: string;
  rate: number;
  allowCatalanFallback: boolean;
  autoSpeak: boolean;
  voiceByLanguage?: Record<string, string>;
}

export const defaultSpeechSettings: SpeechSettings = {
  catalanVoiceURI: "",
  catalanVoiceName: "",
  catalanVoiceLang: "",
  rate: 1,
  allowCatalanFallback: false,
  autoSpeak: true
};

export function getVoices() {
  return typeof window !== "undefined" ? (window.speechSynthesis?.getVoices() ?? []) : [];
}

export function matches(voice: SpeechSynthesisVoice, lang: LanguageCode) {
  return voice.lang.toLowerCase().split(/[-_]/)[0] === lang.split("-")[0].toLowerCase();
}

export function selectVoice(voices: SpeechSynthesisVoice[], lang: LanguageCode, settings: SpeechSettings) {
  const valid = voices.filter((v) => matches(v, lang));
  const preferredURI = settings.voiceByLanguage?.[lang];
  const saved = valid.find((v) => preferredURI && v.voiceURI === preferredURI);
  if (saved) return saved;
  if (lang === "ca-ES") {
    const manual =
      valid.find((v) => settings.catalanVoiceURI && v.voiceURI === settings.catalanVoiceURI) ??
      valid.find((v) => v.name === settings.catalanVoiceName && v.lang === settings.catalanVoiceLang);
    const preferred = manual ?? valid.find((v) => /montse/i.test(v.name));
    if (preferred) return preferred;
    if (!valid.length && settings.allowCatalanFallback) return selectVoice(voices, "es-ES", settings);
  }
  const exact = valid.filter((v) => v.lang.toLowerCase().replace(/_/g, "-") === lang.toLowerCase());
  return exact.find((v) => v.localService) ?? exact[0] ?? valid.find((v) => v.localService) ?? valid[0];
}

export function stopSpeech() {
  window.speechSynthesis?.cancel();
}

export function speak(
  text: string,
  lang: LanguageCode,
  settings: SpeechSettings,
  notify: (message: string) => void,
  slow = false
) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    notify("此浏览器不支持系统朗读");
    return;
  }
  const voice = selectVoice(getVoices(), lang, settings);
  if (!voice) {
    notify("未找到" + languageName(lang) + "语音，请在系统中安装对应语音后重试");
    return;
  }
  stopSpeech();
  if (!matches(voice, lang)) notify("当前使用西班牙语替代发音");
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voice.lang;
  utterance.voice = voice;
  utterance.rate = slow ? Math.min(0.7, settings.rate * 0.72) : settings.rate;
  utterance.onerror = ({ error }) => {
    if (!["interrupted", "canceled"].includes(error)) notify("朗读失败，请检查系统语音或在设置中更换声音");
  };
  try {
    window.speechSynthesis.speak(utterance);
  } catch {
    notify("无法播放，请检查系统语音设置");
  }
}
