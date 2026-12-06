import { MessageCircle, Square, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { findVoice, speak, speechSupported, stopSpeaking } from '../lib/speech';

type State = 'idle' | 'speaking' | 'noVoice' | 'unsupported';

/** Reads the advice aloud. With no voice for the language it says so instead of using another language's voice. */
export function ListenButton({ getText }: { getText: () => string }) {
  const { t, info } = useI18n();
  const [state, setState] = useState<State>(() => (speechSupported() ? 'idle' : 'unsupported'));

  useEffect(() => {
    setState(speechSupported() ? 'idle' : 'unsupported');
    return () => {
      if (speechSupported()) stopSpeaking();
    };
  }, [info.code]);

  async function onClick() {
    if (state === 'speaking') {
      stopSpeaking();
      setState('idle');
      return;
    }
    const voice = await findVoice(info.speechLang);
    if (!voice) return setState('noVoice');
    setState('speaking');
    speak(getText(), voice, () => setState('idle'));
  }

  if (state === 'noVoice' || state === 'unsupported') {
    return (
      <div className="flex min-h-14 items-center gap-2 rounded-xl border-2 border-stone-300 bg-stone-100 px-3 text-base text-stone-700" role="status">
        <VolumeX className="size-5 shrink-0" aria-hidden />
        {t(state === 'noVoice' ? 'listen.noVoice' : 'listen.unsupported')}
      </div>
    );
  }
  return (
    <button className="btn btn-outline min-h-14 w-full" onClick={onClick} aria-pressed={state === 'speaking'}>
      {state === 'speaking' ? <Square className="size-5 shrink-0 fill-current" aria-hidden /> : <Volume2 className="size-6 shrink-0" aria-hidden />}
      {t(state === 'speaking' ? 'action.stop' : 'action.listen')}
    </button>
  );
}

export function ShareButton({ getText }: { getText: () => string }) {
  const { t } = useI18n();
  // Built on tap so the message always has the latest forecast.
  return (
    <a
      className="btn min-h-14 w-full bg-[#25D366] text-stone-950 active:bg-[#1fb857]"
      href="https://wa.me/"
      target="_blank"
      rel="noopener"
      onClick={(e) => {
        e.currentTarget.href = `https://wa.me/?text=${encodeURIComponent(getText())}`;
      }}
    >
      <MessageCircle className="size-6 shrink-0" aria-hidden />
      {t('action.share')}
    </a>
  );
}
