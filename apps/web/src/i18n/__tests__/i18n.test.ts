import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LANGUAGE,
  formatTranslation,
  SUPPORTED_LANGUAGES,
  translations,
  type LanguageCode,
} from '../translations';

describe('i18n', () => {
  it('sets English (en) as the default language and lists all 5 supported languages', () => {
    expect(DEFAULT_LANGUAGE).toBe('en');
    const codes = SUPPORTED_LANGUAGES.map((l) => l.code);
    expect(codes).toEqual(['en', 'es', 'pt-BR', 'ja', 'ru']);
  });

  it('has identical, non-empty translation keys across all 5 languages', () => {
    const baseKeys = Object.keys(translations.en).sort();
    expect(baseKeys.length).toBeGreaterThan(50);

    for (const lang of ['en', 'es', 'pt-BR', 'ja', 'ru'] as LanguageCode[]) {
      const dict = translations[lang];
      expect(Object.keys(dict).sort()).toEqual(baseKeys);
      for (const key of baseKeys) {
        const val = dict[key as keyof typeof dict];
        expect(typeof val).toBe('string');
        expect(val.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('interpolates placeholder variables correctly', () => {
    expect(formatTranslation('en', 'actsFirst', { species: 'Dragapult' })).toBe(
      'Dragapult moves first',
    );
    expect(formatTranslation('pt-BR', 'actsFirst', { species: 'Dragapult' })).toBe(
      'Dragapult age primeiro',
    );
    expect(formatTranslation('es', 'alive', { count: 5 })).toBe('Vivos: 5');
  });
});
