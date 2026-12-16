import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_LANGUAGE,
  formatTranslation,
  SUPPORTED_LANGUAGES,
  type LanguageCode,
  type TranslationKey,
} from './translations';

const LANGUAGE_STORAGE_KEY = 'rr41_language_v1';

function isValidLanguage(value: string | null): value is LanguageCode {
  return Boolean(
    value && SUPPORTED_LANGUAGES.some((item) => item.code === value),
  );
}

function loadInitialLanguage(): LanguageCode {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isValidLanguage(saved)) return saved;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_LANGUAGE;
}

interface I18nContextValue {
  lang: LanguageCode;
  setLang: (next: LanguageCode) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: DEFAULT_LANGUAGE,
  setLang: () => undefined,
  t: (key, vars) => formatTranslation(DEFAULT_LANGUAGE, key, vars),
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>(() => loadInitialLanguage());

  const setLang = useCallback((next: LanguageCode) => {
    setLangState(next);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) =>
      formatTranslation(lang, key, vars),
    [lang],
  );

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
