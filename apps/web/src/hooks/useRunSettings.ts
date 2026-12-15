import { useCallback, useState } from 'react';

export interface RunSettings {
  hardcoreMode: boolean;
  minimalGrindingMode: boolean;
  nuzlockeMode: boolean;
}

const RUN_SETTINGS_STORAGE_KEY = 'rr41_run_settings_v1';

const DEFAULT_RUN_SETTINGS: RunSettings = {
  hardcoreMode: true,
  minimalGrindingMode: true,
  nuzlockeMode: false,
};

function loadInitialSettings(): RunSettings {
  try {
    const raw = localStorage.getItem(RUN_SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RunSettings>;
      const hardcoreMode = parsed.hardcoreMode ?? true;
      return {
        hardcoreMode,
        minimalGrindingMode: hardcoreMode ? true : (parsed.minimalGrindingMode ?? true),
        nuzlockeMode: parsed.nuzlockeMode ?? false,
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_RUN_SETTINGS;
}

export function useRunSettings() {
  const [settings, setSettings] = useState<RunSettings>(() => loadInitialSettings());

  const persist = useCallback((next: RunSettings) => {
    try {
      localStorage.setItem(RUN_SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const toggleHardcoreMode = useCallback(() => {
    setSettings((prev) => {
      const nextHardcore = !prev.hardcoreMode;
      const next: RunSettings = {
        ...prev,
        hardcoreMode: nextHardcore,
        // No Radical Red, Hardcore sempre ativa Minimal Grinding Mode automaticamente
        minimalGrindingMode: nextHardcore ? true : prev.minimalGrindingMode,
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const toggleMinimalGrindingMode = useCallback(() => {
    setSettings((prev) => {
      // Travado ligado enquanto Hardcore estiver ativo
      if (prev.hardcoreMode) return prev;
      const next: RunSettings = {
        ...prev,
        minimalGrindingMode: !prev.minimalGrindingMode,
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const toggleNuzlockeMode = useCallback(() => {
    setSettings((prev) => {
      const next: RunSettings = {
        ...prev,
        nuzlockeMode: !prev.nuzlockeMode,
      };
      persist(next);
      return next;
    });
  }, [persist]);

  return {
    settings,
    toggleHardcoreMode,
    toggleMinimalGrindingMode,
    toggleNuzlockeMode,
  };
}
