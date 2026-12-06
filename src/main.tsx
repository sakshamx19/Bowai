import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { I18nProvider } from './i18n';
import './index.css';
// Imported before rendering: Chrome can offer "add to home screen" as soon as the page loads.
import './lib/install';
import { applyTextSize, loadTextSize } from './lib/textSize';

applyTextSize(loadTextSize());

// Keeps the app itself on the phone so it opens with no internet (see src/sw.js).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Without it the site still works online.
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
);
