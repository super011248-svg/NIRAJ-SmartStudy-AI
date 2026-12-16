import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './styles/katex/katex.min.css';
import { LanguageProvider } from './lib/LanguageContext';
import { initAutomaticOfflineSync } from './lib/offlinePackService';

if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  (window.location.protocol === 'https:' || window.location.hostname === 'localhost')
) {
  window.addEventListener('load', () => {
    const registerIfScript = async (scriptUrl: string): Promise<ServiceWorkerRegistration | null> => {
      try {
        const res = await fetch(scriptUrl, { method: 'HEAD' });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && ct.includes('javascript')) {
          return await navigator.serviceWorker.register(scriptUrl);
        }
      } catch {
        // Non-fatal in environments that restrict SW registration
      }
      return null;
    };

    void registerIfScript('/sw.js')
      .then((reg) => reg || registerIfScript('/sw-notifications.js'))
      .then((registration) => {
        if (registration && navigator.onLine) {
          void registration.update();
        }
      })
      .catch(() => {
        // Non-fatal in APK WebViews or restricted environments
      });
  });
}

initAutomaticOfflineSync();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </StrictMode>,
);
