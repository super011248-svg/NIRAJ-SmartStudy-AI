import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import './styles/katex/katex.min.css';
import { LanguageProvider } from './lib/LanguageContext';
import { initAutomaticOfflineSync } from './lib/offlinePackService';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (registration && navigator.onLine) {
        void registration.update();
      }
    },
    onRegisterError() {
      // Non-fatal in environments that restrict SW registration
    },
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
