import { LoaderCircle, RefreshCw, TriangleAlert, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { useI18n } from '../i18n';

export function Loading({ text }: { text?: string }) {
  const { t } = useI18n();
  return (
    <div className="card flex items-center gap-3 text-stone-700" role="status">
      <LoaderCircle className="size-6 animate-spin text-green-800" aria-hidden />
      <span>{text ?? t('loading')}</span>
    </div>
  );
}

export function ErrorBox({ text, onRetry }: { text: string; onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div className="card border-red-300 bg-red-50" role="alert">
      <p className="flex items-start gap-3 text-red-950">
        <TriangleAlert className="mt-1 size-6 shrink-0 text-red-700" aria-hidden />
        <span>{text}</span>
      </p>
      <button className="btn btn-primary mt-3 w-full" onClick={onRetry}>
        <RefreshCw className="size-5" aria-hidden />
        {t('action.retry')}
      </button>
    </div>
  );
}

export function OfflineBanner() {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-3 rounded-xl bg-stone-800 px-4 py-3 text-white" role="status">
      <WifiOff className="size-5 shrink-0" aria-hidden />
      <span className="text-base">{t('offline')}</span>
    </div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-2 mt-6 text-xl font-bold text-stone-950">{children}</h2>;
}
