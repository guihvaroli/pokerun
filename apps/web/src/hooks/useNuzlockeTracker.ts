import { useCallback, useEffect, useRef, useState } from 'react';
import type { PokemonInstance } from '@pokerun/shared';
import type { LiveRamTelemetry } from '../components/emulator/WebEmulatorPanel';
import { KANTO_ROUTES, resolveFireRedMetLocation } from '../data/kantoRoutes';

export type EncounterStatus = 'caught' | 'missed' | 'dead';

export interface NuzlockeEncounter {
  route: string;
  species: string;
  nickname?: string;
  level?: number;
  status: EncounterStatus;
  updatedAt: string;
  causeOfDeath?: string;
}

const NUZLOCKE_STORAGE_KEY = 'rr41_nuzlocke_tracker_v1';

function loadEncounters(): Record<string, NuzlockeEncounter> {
  try {
    const raw = localStorage.getItem(NUZLOCKE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, NuzlockeEncounter>;
      if (parsed && typeof parsed === 'object') {
        const clean: Record<string, NuzlockeEncounter> = {};
        for (const [k, v] of Object.entries(parsed)) {
          if (v && typeof v.species === 'string' && /[A-Za-z]{2,}/.test(v.species)) {
            clean[k] = v;
          }
        }
        return clean;
      }
    }
  } catch {
    // ignore
  }
  return {};
}

export function useNuzlockeTracker(
  enabled: boolean,
  party: PokemonInstance[],
  pcBox: PokemonInstance[],
  telemetry: LiveRamTelemetry | null,
  activeBossName?: string,
) {
  const [encounters, setEncounters] = useState<Record<string, NuzlockeEncounter>>(() =>
    loadEncounters(),
  );
  const [recentDeathBanner, setRecentDeathBanner] = useState<string | null>(null);
  const prevHpMapRef = useRef<Map<string, number>>(new Map());

  const persist = useCallback((next: Record<string, NuzlockeEncounter>) => {
    try {
      localStorage.setItem(NUZLOCKE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const setRouteEncounter = useCallback(
    (
      route: string,
      species: string,
      status: EncounterStatus,
      nickname?: string,
      level?: number,
      causeOfDeath?: string,
    ) => {
      setEncounters((prev) => {
        const next: Record<string, NuzlockeEncounter> = {
          ...prev,
          [route]: {
            route,
            species: species.trim(),
            nickname: nickname?.trim() || undefined,
            level,
            status,
            updatedAt: new Date().toISOString(),
            causeOfDeath,
          },
        };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const removeRouteEncounter = useCallback(
    (route: string) => {
      setEncounters((prev) => {
        const next = { ...prev };
        delete next[route];
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const resetNuzlocke = useCallback(() => {
    setEncounters({});
    setRecentDeathBanner(null);
    try {
      localStorage.removeItem(NUZLOCKE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  // 1. Registro automático EXATO usando `metLocation` (MAPSEC oficial do Pokémon) + fallback de rota atual
  useEffect(() => {
    if (!enabled) return;
    const allOwned = [...party, ...pcBox];
    if (allOwned.length === 0) return;

    setEncounters((prev) => {
      const next = { ...prev };
      let changed = false;

      const isAlreadyRegistered = (mon: PokemonInstance) =>
        Object.values(next).some(
          (e) =>
            e.species.toLowerCase() === mon.species.toLowerCase() &&
            (!e.nickname || !mon.nickname || e.nickname.toLowerCase() === mon.nickname.toLowerCase()),
        );

      for (const mon of allOwned) {
        if (!mon.species || !/[A-Za-z]{2,}/.test(mon.species)) continue;
        if (isAlreadyRegistered(mon)) continue;

        // Prioridade 1: metLocation real gravado na struct do próprio Pokémon (100% exato!)
        const metRoute = resolveFireRedMetLocation(mon.metLocation);
        // Prioridade 2: rota atual do mapa na RAM
        // Prioridade 3: próxima rota livre (apenas se não houver metLocation)
        const targetRoute =
          (metRoute && !next[metRoute] ? metRoute : null) ??
          (telemetry?.currentRoute && !next[telemetry.currentRoute] ? telemetry.currentRoute : null) ??
          KANTO_ROUTES.find((r) => !next[r]) ??
          null;

        if (targetRoute) {
          next[targetRoute] = {
            route: targetRoute,
            species: mon.species,
            nickname: mon.nickname,
            level: mon.level,
            status: mon.currentHp === 0 ? 'dead' : 'caught',
            updatedAt: new Date().toISOString(),
          };
          changed = true;
        }
      }

      if (changed) persist(next);
      return changed ? next : prev;
    });
  }, [enabled, party, pcBox, telemetry?.currentRoute, persist]);

  // 2. Detecção automática em tempo real de mortes em combate (HP > 0 -> HP === 0)
  useEffect(() => {
    if (!enabled) return;

    const prevMap = prevHpMapRef.current;
    const newlyFainted: PokemonInstance[] = [];

    for (const mon of party) {
      const key = `${mon.species}|${mon.nickname ?? ''}`;
      const prevHp = prevMap.get(key);
      if (prevHp !== undefined && prevHp > 0 && mon.currentHp === 0) {
        newlyFainted.push(mon);
      }
      prevMap.set(key, mon.currentHp);
    }

    if (newlyFainted.length === 0) return;

    const cause = activeBossName ? `vs ${activeBossName}` : 'Em combate';
    setEncounters((prev) => {
      const next = { ...prev };
      let changed = false;

      for (const mon of newlyFainted) {
        const matchEntry = Object.values(next).find(
          (e) =>
            e.status === 'caught' &&
            e.species.toLowerCase() === mon.species.toLowerCase() &&
            (!e.nickname || !mon.nickname || e.nickname.toLowerCase() === mon.nickname.toLowerCase()),
        );

        if (matchEntry) {
          next[matchEntry.route] = {
            ...matchEntry,
            status: 'dead',
            causeOfDeath: cause,
            updatedAt: new Date().toISOString(),
          };
          changed = true;
        } else {
          const fallbackKey = `RIP: ${mon.nickname || mon.species} (${Date.now()})`;
          next[fallbackKey] = {
            route: fallbackKey,
            species: mon.species,
            nickname: mon.nickname,
            level: mon.level,
            status: 'dead',
            causeOfDeath: cause,
            updatedAt: new Date().toISOString(),
          };
          changed = true;
        }
      }

      if (changed) persist(next);
      return next;
    });

    setRecentDeathBanner(
      `RIP: ${newlyFainted.map((m) => m.nickname || m.species).join(', ')} caiu ${cause}!`,
    );
  }, [enabled, party, activeBossName, persist]);

  return {
    encounters,
    recentDeathBanner,
    dismissDeathBanner: () => setRecentDeathBanner(null),
    setRouteEncounter,
    removeRouteEncounter,
    resetNuzlocke,
  };
}
