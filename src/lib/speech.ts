import { onaClip } from "./ona";
import { languageName } from "./language";
import type { LanguageCode } from "@/types/vocab";

export interface SpeechSettings {
  catalanVoiceURI: string;
  catalanVoiceName: string;
  catalanVoiceLang: string;
  useOna?: boolean;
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

let sequence = 0;
let player: HTMLAudioElement | undefined;
let source = "";

export function usesOna(lang: string, settings: SpeechSettings) {
  return /^ca(?:[-_]|$)/i.test(lang) && settings.useOna !== false;
}

function clearAudio() {
  if (player) {
    player.onended = null;
    player.pause();
    player.removeAttribute("src");
  }
  if (source) URL.revokeObjectURL(source);
  source = "";
}

export function stopSpeech() {
  sequence++;
  clearAudio();
  window.speechSynthesis?.cancel();
}

export async function speak(
  text: string,
  lang: LanguageCode,
  settings: SpeechSettings,
  notify: (message: string) => void,
  slow = false
) {
  stopSpeech();
  const ticket = sequence;
  const rate = slow ? Math.min(0.8, settings.rate * 0.8) : settings.rate;
  if (usesOna(lang, settings)) {
    try {
      const clip = await onaClip(text);
      if (ticket !== sequence) return;
      if (clip) {
        player ??= new Audio();
        player.src = source = URL.createObjectURL(clip);
        player.preservesPitch = true;
        player.playbackRate = rate;
        player.onended = clearAudio;
        await player.play();
        return;
      }
    } catch {
      if (ticket !== sequence) return;
      clearAudio();
    }
  }
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    notify("此浏览器不支持系统朗读");
    return;
  }
  const voice = selectVoice(getVoices(), lang, settings);
  if (!voice) {
    notify("未找到" + languageName(lang) + "语音，请在系统中安装对应语音后重试");
    return;
  }
  if (!matches(voice, lang)) notify("当前使用西班牙语替代发音");
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voice.lang;
  utterance.voice = voice;
  utterance.rate = rate;
  utterance.onerror = ({ error }) => {
    if (!["interrupted", "canceled"].includes(error)) notify("朗读失败，请检查系统语音或在设置中更换声音");
  };
  try {
    window.speechSynthesis.speak(utterance);
  } catch {
    notify("无法播放，请检查系统语音设置");
  }
}
