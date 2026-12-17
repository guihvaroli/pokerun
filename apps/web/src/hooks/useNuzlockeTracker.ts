import { useCallback, useEffect, useRef, useState } from 'react';
import type { PokemonInstance, SyncSource } from '@pokerun/shared';
import type { LiveRamTelemetry } from '../components/emulator/WebEmulatorPanel';
import { KANTO_ROUTES, resolveFireRedMetLocation } from '../data/kantoRoutes';
import {
  filterNuzlockeParty,
  isPlayerOwnedMon,
  type PlayerIdentityInfo,
} from '../utils/nuzlockeFilter';

export type EncounterStatus = 'caught' | 'missed' | 'dead';

export interface NuzlockeEncounter {
  route: string;
  species: string;
  nickname?: string;
  level?: number;
  personalId?: number;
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
  source: SyncSource = 'manual',
  savePlayerIdentity?: PlayerIdentityInfo | null,
  emulatorStateEpoch = 0,
) {
  const [encounters, setEncounters] = useState<Record<string, NuzlockeEncounter>>(() =>
    loadEncounters(),
  );
  const [recentDeathBanner, setRecentDeathBanner] = useState<string | null>(null);
  const prevHpMapRef = useRef<Map<string, number>>(new Map());
  const confirmedPartyPidsRef = useRef<Set<number>>(new Set());
  const lastTrainerIdRef = useRef<number | null>(null);
  const encountersRef = useRef<Record<string, NuzlockeEncounter>>(encounters);
  encountersRef.current = encounters;

  // Reseta cache de PIDs e HP ao carregar Save State ou fazer Soft Reset no emulador
  useEffect(() => {
    if (emulatorStateEpoch === 0) return;
    confirmedPartyPidsRef.current = new Set();
    prevHpMapRef.current = new Map();
  }, [emulatorStateEpoch]);

  // Reseta cache de PIDs e HP se o jogador trocar de save / iniciar um New Game (Trainer ID diferente)
  const effectiveTrainerId =
    telemetry?.playerTrainerId ?? savePlayerIdentity?.trainerId ?? null;
  const effectivePlayerName =
    telemetry?.playerName ?? savePlayerIdentity?.playerName ?? null;

  useEffect(() => {
    if (effectiveTrainerId === null || effectiveTrainerId === 0) return;
    if (
      lastTrainerIdRef.current !== null &&
      lastTrainerIdRef.current !== effectiveTrainerId
    ) {
      confirmedPartyPidsRef.current = new Set();
      prevHpMapRef.current = new Map();
    }
    lastTrainerIdRef.current = effectiveTrainerId;
  }, [effectiveTrainerId]);

  // Ao importar/sincronizar um .sav persistente, atualiza a base de PIDs reais confirmados
  useEffect(() => {
    if (source !== 'sav-watcher') return;
    const pids = new Set<number>();
    for (const mon of party) {
      if (
        mon.personalId &&
        isPlayerOwnedMon(mon, effectiveTrainerId, effectivePlayerName)
      ) {
        pids.add(mon.personalId);
      }
    }
    if (pids.size > 0) {
      confirmedPartyPidsRef.current = pids;
    }
  }, [source, party, effectiveTrainerId, effectivePlayerName]);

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
    prevHpMapRef.current = new Map();
    confirmedPartyPidsRef.current = new Set();
    try {
      localStorage.removeItem(NUZLOCKE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  // 1. Registro automático EXATO usando `metLocation` (MAPSEC oficial do Pokémon) + fallback de rota atual
  //    Com proteção em camadas contra times pré-settados (Battle Puzzles, Frontier/Rental, parceiros NPC, tutoriais)
  useEffect(() => {
    if (!enabled) return;

    const filtered = filterNuzlockeParty({
      party,
      pcBox,
      source,
      telemetry,
      savePlayerIdentity,
      confirmedPartyPids: confirmedPartyPidsRef.current,
      encounters: encountersRef.current,
    });

    if (filtered.shouldUpdateConfirmedPids) {
      const nextPids = new Set<number>();
      for (const mon of filtered.eligibleForRegistration) {
        if (mon.personalId && mon.personalId !== 0) {
          nextPids.add(mon.personalId);
        }
      }
      if (nextPids.size > 0) {
        confirmedPartyPidsRef.current = nextPids;
      }
    }

    if (
      filtered.isTemporaryPresetParty ||
      telemetry?.isTrainerBattle ||
      telemetry?.isNonNuzlockeBattle
    ) {
      return;
    }

    const allOwned = [...filtered.eligibleForRegistration, ...pcBox];
    if (allOwned.length === 0) return;

    setEncounters((prev) => {
      const next = { ...prev };
      let changed = false;

      const isAlreadyRegistered = (mon: PokemonInstance) =>
        Object.values(next).some(
          (e) =>
            (e.personalId !== undefined &&
              mon.personalId !== undefined &&
              e.personalId === mon.personalId) ||
            (e.species.toLowerCase() === mon.species.toLowerCase() &&
              (!e.nickname || !mon.nickname || e.nickname.toLowerCase() === mon.nickname.toLowerCase())),
        );

      // Passagem 1: atualiza evoluções pelo PID exato e registra TODOS os Pokémon com `metLocation` exato
      // (Party + PC Box). Pokémon com `metLocation` válido nunca caem no fallback de outra rota.
      const pendingFallback: PokemonInstance[] = [];

      for (const mon of allOwned) {
        if (!mon.species || !/[A-Za-z]{2,}/.test(mon.species)) continue;

        // 1a. Match exato por personalId (PID): se evoluiu (ex: Torchic -> Combusken), atualiza a espécie na mesma rota!
        if (mon.personalId !== undefined && mon.personalId !== 0) {
          const pidMatch = Object.values(next).find(
            (e) => e.personalId !== undefined && e.personalId === mon.personalId,
          );
          if (pidMatch) {
            if (
              pidMatch.species !== mon.species ||
              pidMatch.nickname !== mon.nickname ||
              pidMatch.level !== mon.level
            ) {
              next[pidMatch.route] = {
                ...pidMatch,
                species: mon.species,
                nickname: mon.nickname,
                level: mon.level,
                updatedAt: new Date().toISOString(),
              };
              changed = true;
            }
            continue;
          }
        }

        // 1b. Match legado por espécie + apelido (para entradas antigas sem personalId)
        const legacyMatch = Object.values(next).find(
          (e) =>
            e.species.toLowerCase() === mon.species.toLowerCase() &&
            (!e.nickname || !mon.nickname || e.nickname.toLowerCase() === mon.nickname.toLowerCase()),
        );
        if (legacyMatch) {
          if (legacyMatch.personalId === undefined && mon.personalId) {
            next[legacyMatch.route] = {
              ...legacyMatch,
              personalId: mon.personalId,
              level: mon.level,
            };
            changed = true;
          }
          continue;
        }

        const metRoute = resolveFireRedMetLocation(mon.metLocation);
        if (metRoute) {
          if (!next[metRoute]) {
            next[metRoute] = {
              route: metRoute,
              species: mon.species,
              nickname: mon.nickname,
              level: mon.level,
              personalId: mon.personalId,
              status: mon.currentHp === 0 ? 'dead' : 'caught',
              updatedAt: new Date().toISOString(),
            };
            changed = true;
          } else if (next[metRoute].personalId === undefined && mon.personalId) {
            // Entrada legada na mesma rota exata (ex: evoluiu antes de ter PID salvo) -> atualiza no lugar!
            next[metRoute] = {
              ...next[metRoute],
              species: mon.species,
              nickname: mon.nickname,
              level: mon.level,
              personalId: mon.personalId,
              updatedAt: new Date().toISOString(),
            };
            changed = true;
          }
          // Nunca empurra um Pokémon com `metRoute` válido para outra rota aleatória
          continue;
        }

        pendingFallback.push(mon);
      }

      // Passagem 2: fallback apenas para Pokémon sem `metLocation` (ex: import manual Showdown)
      for (const mon of pendingFallback) {
        if (isAlreadyRegistered(mon)) continue;
        const targetRoute =
          (telemetry?.currentRoute && !next[telemetry.currentRoute] ? telemetry.currentRoute : null) ??
          KANTO_ROUTES.find((r) => !next[r]) ??
          null;

        if (targetRoute) {
          next[targetRoute] = {
            route: targetRoute,
            species: mon.species,
            nickname: mon.nickname,
            level: mon.level,
            personalId: mon.personalId,
            status: mon.currentHp === 0 ? 'dead' : 'caught',
            updatedAt: new Date().toISOString(),
          };
          changed = true;
        }
      }

      if (changed) persist(next);
      return changed ? next : prev;
    });
  }, [enabled, party, pcBox, source, telemetry, savePlayerIdentity, persist]);

  // 2. Detecção automática em tempo real de mortes em combate (HP > 0 -> HP === 0)
  //    Ignora times pré-settados/temporários, parceiros NPC e batalhas especiais (Frontier/Puzzle/Tutorial)
  useEffect(() => {
    if (!enabled) return;

    const filtered = filterNuzlockeParty({
      party,
      pcBox,
      source,
      telemetry,
      savePlayerIdentity,
      confirmedPartyPids: confirmedPartyPidsRef.current,
      encounters: encountersRef.current,
    });

    if (filtered.eligibleForDeaths.length === 0) return;

    const prevMap = prevHpMapRef.current;
    const newlyFainted: PokemonInstance[] = [];

    for (const mon of filtered.eligibleForDeaths) {
      const key =
        mon.personalId !== undefined && mon.personalId !== 0
          ? `pid:${mon.personalId}`
          : `${mon.species}|${mon.nickname ?? ''}`;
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
        const matchEntry =
          Object.values(next).find(
            (e) =>
              e.status === 'caught' &&
              e.personalId !== undefined &&
              mon.personalId !== undefined &&
              e.personalId === mon.personalId,
          ) ??
          Object.values(next).find(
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
            personalId: mon.personalId,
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
  }, [enabled, party, pcBox, source, telemetry, savePlayerIdentity, activeBossName, persist]);

  return {
    encounters,
    recentDeathBanner,
    dismissDeathBanner: () => setRecentDeathBanner(null),
    setRouteEncounter,
    removeRouteEncounter,
    resetNuzlocke,
  };
}
