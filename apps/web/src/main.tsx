import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { OverlayPage } from './components/overlay/OverlayPage';
import { I18nProvider } from './i18n/I18nContext';

const isOverlayRoute =
  typeof window !== 'undefined' &&
  (window.location.pathname === '/overlay' ||
    new URLSearchParams(window.location.search).get('mode') === 'overlay');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      {isOverlayRoute ? <OverlayPage /> : <App />}
    </I18nProvider>
  </StrictMode>,
);
