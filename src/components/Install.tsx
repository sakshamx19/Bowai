import { Smartphone } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '../i18n';
import { installSnoozed, snoozeInstall, useInstall } from '../lib/install';

/** Home: invites the farmer to put Bowai on the home screen, so it is one tap away next week. */
export function InstallCard() {
  const { t } = useI18n();
  const { canInstall, install } = useInstall();
  const [snoozed, setSnoozed] = useState(installSnoozed);
  if (!canInstall || snoozed) return null;
  return (
    <div className="card mt-6 border-2 border-green-800">
      <div className="flex gap-3">
        <Smartphone className="size-8 shrink-0 text-green-800" aria-hidden />
        <div>
          <p className="text-lg font-bold leading-snug">{t('install.title')}</p>
          <p className="text-stone-700">{t('install.desc')}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
        <button className="btn btn-primary" onClick={install}>
          {t('install.button')}
        </button>
        <button
          className="btn btn-ghost"
          onClick={() => {
            snoozeInstall();
            setSnoozed(true);
          }}
        >
          {t('install.later')}
        </button>
      </div>
    </div>
  );
}

/** Help: the same action, always there when the phone offers it. */
export function InstallButton() {
  const { t } = useI18n();
  const { canInstall, install } = useInstall();
  if (!canInstall) return null;
  return (
    <button className="btn btn-outline mt-3 w-full" onClick={install}>
      <Smartphone className="size-5" aria-hidden />
      {t('install.button')}
    </button>
  );
}
