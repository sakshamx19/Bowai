// Say the village name instead of typing it (Web Speech API speech recognition).
// Chrome on Android sends the audio to Google to turn it into text, so it needs internet,
// which the place search needs anyway.

type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  abort: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;

const ctor = (): RecognitionCtor | null => {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export const voiceSupported = () => ctor() != null;

export type VoiceError = 'denied' | 'nothing' | 'failed';

/** Listens once and resolves with what was said. Call the returned stop() to cancel. */
export function listenOnce(lang: string): { result: Promise<string>; stop: () => void } {
  const Ctor = ctor();
  if (!Ctor) return { result: Promise.reject<string>('failed' satisfies VoiceError), stop: () => {} };
  const rec = new Ctor();
  rec.lang = lang;
  rec.interimResults = false;
  rec.maxAlternatives = 1;

  const result = new Promise<string>((resolve, reject) => {
    let heard = '';
    rec.onresult = (e) => {
      heard = e.results[0]?.[0]?.transcript?.trim() ?? '';
    };
    rec.onerror = (e) => {
      const kind: VoiceError =
        e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : e.error === 'no-speech' || e.error === 'aborted' ? 'nothing' : 'failed';
      reject(kind);
    };
    // onend always comes last, after onresult or onerror.
    rec.onend = () => (heard ? resolve(heard) : reject('nothing' satisfies VoiceError));
  });
  try {
    rec.start();
  } catch {
    return { result: Promise.reject<string>('failed' satisfies VoiceError), stop: () => {} };
  }
  return { result, stop: () => rec.abort() };
}
