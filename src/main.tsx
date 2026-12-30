import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './styles/katex/katex.min.css';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LanguageProvider } from './lib/LanguageContext';
import { initAutomaticOfflineSync } from './lib/offlinePackService';

const isEmbeddedFrame = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();

if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  !isEmbeddedFrame &&
  (window.location.protocol === 'https:' || window.location.hostname === 'localhost')
) {
  window.addEventListener('load', () => {
    const registerIfScript = async (scriptUrl: string): Promise<ServiceWorkerRegistration | null> => {
      try {
        const res = await fetch(scriptUrl, { method: 'HEAD', cache: 'no-store' });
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
      .catch(() => null);
  });
}

initAutomaticOfflineSync();

const bootFallback = typeof document !== 'undefined' ? document.getElementById('niraj-boot-fallback') : null;
if (bootFallback) {
  bootFallback.remove();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </ErrorBoundary>
  </StrictMode>,
);
