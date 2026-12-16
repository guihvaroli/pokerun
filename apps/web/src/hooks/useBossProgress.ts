import { useCallback, useMemo, useState } from 'react';
import type { TrainerBattle } from '@pokerun/shared';
import hardcoreTrainersJson from '../data/hardcore_trainers.seed.json';
import normalTrainersJson from '../data/normal_trainers.seed.json';

const DEFEATED_STORAGE_KEY = 'rr41_defeated_bosses_v1';
const CUSTOM_BOSSES_STORAGE_KEY = 'rr41_custom_bosses_v1';

const HARDCORE_SEED_TRAINERS = hardcoreTrainersJson as TrainerBattle[];
const NORMAL_SEED_TRAINERS = normalTrainersJson as TrainerBattle[];

function loadDefeatedSet(): Set<string> {
  try {
    const raw = localStorage.getItem(DEFEATED_STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return new Set(arr.filter((v): v is string => typeof v === 'string'));
      }
    }
  } catch {
    // ignore
  }
  return new Set();
}

function loadCustomBosses(): TrainerBattle[] {
  try {
    const raw = localStorage.getItem(CUSTOM_BOSSES_STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return arr as TrainerBattle[];
      }
    }
  } catch {
    // ignore
  }
  return [];
}

export function useBossProgress(hardcoreMode = true) {
  const activeSeed = hardcoreMode ? HARDCORE_SEED_TRAINERS : NORMAL_SEED_TRAINERS;
  const [defeatedIds, setDefeatedIds] = useState<Set<string>>(() => loadDefeatedSet());
  const [customBosses, setCustomBosses] = useState<TrainerBattle[]>(() =>
    loadCustomBosses(),
  );

  const persistDefeated = (next: Set<string>) => {
    try {
      localStorage.setItem(DEFEATED_STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      // ignore
    }
  };

  const persistCustom = (next: TrainerBattle[]) => {
    try {
      localStorage.setItem(CUSTOM_BOSSES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  // Mescla seed + overrides/customizações pelo id, ordenado cronologicamente por `order`
  const bosses = useMemo(() => {
    const byId = new Map<string, TrainerBattle>();
    for (const seed of activeSeed) {
      byId.set(seed.id, seed);
    }
    for (const custom of customBosses) {
      const seedMatch = byId.get(custom.id);
      const spriteUrl =
        custom.spriteUrl && !custom.spriteUrl.includes('i.ibb.co')
          ? custom.spriteUrl
          : (seedMatch?.spriteUrl ?? custom.spriteUrl);
      byId.set(custom.id, { ...custom, spriteUrl, isCustom: true });
    }
    return [...byId.values()].sort((a, b) => a.order - b.order);
  }, [activeSeed, customBosses]);

  const toggleDefeated = useCallback((bossId: string) => {
    setDefeatedIds((prev) => {
      const next = new Set(prev);
      if (next.has(bossId)) {
        next.delete(bossId);
      } else {
        next.add(bossId);
      }
      persistDefeated(next);
      return next;
    });
  }, []);

  const upsertBoss = useCallback((boss: TrainerBattle) => {
    setCustomBosses((prev) => {
      const filtered = prev.filter((b) => b.id !== boss.id);
      const next = [...filtered, { ...boss, isCustom: true }];
      persistCustom(next);
      return next;
    });
  }, []);

  const deleteCustomBoss = useCallback((bossId: string) => {
    setCustomBosses((prev) => {
      const next = prev.filter((b) => b.id !== bossId);
      persistCustom(next);
      return next;
    });
  }, []);

  const importBossesJson = useCallback((rawJson: string): { ok: boolean; count: number; error?: string } => {
    try {
      const parsed = JSON.parse(rawJson);
      if (!Array.isArray(parsed)) {
        return { ok: false, count: 0, error: 'O JSON deve ser um array de TrainerBattle.' };
      }

      const valid = parsed.filter(
        (item): item is TrainerBattle =>
          item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          Array.isArray(item.team),
      );

      if (valid.length === 0) {
        return { ok: false, count: 0, error: 'Nenhum boss válido encontrado no JSON.' };
      }

      const marked = valid.map((b) => ({ ...b, isCustom: true }));
      setCustomBosses(marked);
      persistCustom(marked);
      return { ok: true, count: marked.length };
    } catch (err) {
      return {
        ok: false,
        count: 0,
        error: err instanceof Error ? err.message : 'JSON inválido.',
      };
    }
  }, []);

  const exportBossesJson = useCallback(() => {
    return JSON.stringify(bosses, null, 2);
  }, [bosses]);

  const resetCustomBosses = useCallback(() => {
    setCustomBosses([]);
    persistCustom([]);
  }, []);

  return {
    bosses,
    defeatedIds,
    seedIds: new Set(activeSeed.map((b) => b.id)),
    toggleDefeated,
    upsertBoss,
    deleteCustomBoss,
    importBossesJson,
    exportBossesJson,
    resetCustomBosses,
  };
}
