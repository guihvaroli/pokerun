import { useCallback, useEffect, useRef, useState } from 'react';
import type { PokemonInstance } from '@rr41/shared';
import type { LiveRamTelemetry } from '../components/emulator/WebEmulatorPanel';
import { KANTO_ROUTES } from '../data/kantoRoutes';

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
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

interface PendingWildEncounter {
  route: string;
  species: string;
  level: number;
  ownedCountBefore: number;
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
  const pendingWildRef = useRef<PendingWildEncounter | null>(null);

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
    pendingWildRef.current = null;
    try {
      localStorage.removeItem(NUZLOCKE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  // 1. Registro automático do Inicial (Pallet Town) e de qualquer novo Pokémon capturado na party/box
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

      // 1a. Inicial em Pallet Town
      if (!next['Pallet Town'] && party[0]) {
        const starter = party[0];
        next['Pallet Town'] = {
          route: 'Pallet Town',
          species: starter.species,
          nickname: starter.nickname,
          level: starter.level,
          status: starter.currentHp === 0 ? 'dead' : 'caught',
          updatedAt: new Date().toISOString(),
        };
        changed = true;
      }

      // 1b. Qualquer novo Pokémon capturado na party/box que ainda não foi registrado:
      // usa a rota atual lida da RAM (se disponível e livre), ou a próxima rota livre como fallback
      for (const mon of allOwned) {
        if (isAlreadyRegistered(mon)) continue;

        const targetRoute =
          telemetry?.currentRoute && !next[telemetry.currentRoute]
            ? telemetry.currentRoute
            : KANTO_ROUTES.find((r) => !next[r]);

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

  // 2. Rastreamento automático de primeiro encontro selvagem por rota REAL (capturado ou perdido/fugiu)
  useEffect(() => {
    if (!enabled || !telemetry) return;

    const totalOwned = party.length + pcBox.length;

    // Começou uma batalha selvagem em uma rota conhecida que ainda não tem encontro registrado
    if (telemetry.isInWildBattle && telemetry.wildMon && telemetry.currentRoute) {
      if (!pendingWildRef.current && !encounters[telemetry.currentRoute]) {
        pendingWildRef.current = {
          route: telemetry.currentRoute,
          species: telemetry.wildMon.species,
          level: telemetry.wildMon.level,
          ownedCountBefore: totalOwned,
        };
      }
      return;
    }

    // Batalha selvagem acabou! Verifica se o Pokémon foi capturado ou perdido/fugiu
    if (!telemetry.isInWildBattle && pendingWildRef.current) {
      const pending = pendingWildRef.current;
      pendingWildRef.current = null;

      // Verifica se apareceu na party (ou aumentou o número de Pokémon)
      const caughtMon = party.find(
        (m) => m.species.toLowerCase() === pending.species.toLowerCase(),
      );
      const wasCaught = totalOwned > pending.ownedCountBefore || Boolean(caughtMon);

      setEncounters((prev) => {
        if (prev[pending.route]) return prev;
        const next: Record<string, NuzlockeEncounter> = {
          ...prev,
          [pending.route]: {
            route: pending.route,
            species: pending.species,
            nickname: caughtMon?.nickname,
            level: caughtMon?.level ?? pending.level,
            status: wasCaught ? 'caught' : 'missed',
            updatedAt: new Date().toISOString(),
          },
        };
        persist(next);
        return next;
      });
    }
  }, [enabled, telemetry, party, pcBox, encounters, persist]);

  // 3. Detecção automática em tempo real de mortes em combate (HP > 0 -> HP === 0)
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
