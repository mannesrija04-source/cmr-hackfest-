import { SUPPORTED_LANGUAGES } from '../i18n/languages';
import type { LanguageCode } from '../types';

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  window.speechSynthesis.cancel();
}

export function speakText(
  text: string,
  language: LanguageCode,
  onEnd?: () => void,
): boolean {
  if (!isSpeechSupported()) {
    onEnd?.();
    return false;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === language);
  const targetLocale = langMeta?.speechLocale ?? 'en-IN';
  utterance.lang = targetLocale;
  utterance.rate = 0.94; // Slightly slower for clarity for farmers
  utterance.pitch = 1.0;

  const voices = window.speechSynthesis.getVoices();
  const exactVoice = voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase());
  const prefixVoice = voices.find((v) =>
    v.lang.toLowerCase().startsWith(language.toLowerCase()),
  );
  if (exactVoice) {
    utterance.voice = exactVoice;
  } else if (prefixVoice) {
    utterance.voice = prefixVoice;
  }

  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  window.speechSynthesis.speak(utterance);
  return true;
}
