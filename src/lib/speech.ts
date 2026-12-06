// Reads advice aloud with the phone's own voice (Web Speech API, no server cost).

export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Finds a voice for the language, or null. Voices load late on Android, so wait briefly. */
export function findVoice(langPrefix: string): Promise<SpeechSynthesisVoice | null> {
  const pick = () =>
    speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().replace('_', '-').startsWith(langPrefix.toLowerCase())) ?? null;
  if (speechSynthesis.getVoices().length) return Promise.resolve(pick());
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(pick()), 1500);
    speechSynthesis.addEventListener(
      'voiceschanged',
      () => {
        clearTimeout(timer);
        resolve(pick());
      },
      { once: true },
    );
  });
}

/** Speaks sentence by sentence: Chrome on Android cuts off long single utterances. */
export function speak(text: string, voice: SpeechSynthesisVoice, onDone: () => void): void {
  speechSynthesis.cancel();
  const parts = text.split(/(?<=[।.!?])\s+/).filter((p) => p.trim());
  parts.forEach((part, i) => {
    const u = new SpeechSynthesisUtterance(part);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.9;
    if (i === parts.length - 1) {
      u.onend = onDone;
      u.onerror = onDone;
    }
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking(): void {
  if (speechSynthesis) speechSynthesis.cancel();
}
