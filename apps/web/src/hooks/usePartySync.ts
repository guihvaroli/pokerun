import { useCallback, useState } from 'react';
import {
  parseRadRed41RawPartyBytes,
  parseRadRed41RawPcBoxBytes,
  parseRadRed41SaveBytes,
  parseShowdownTeam,
  type PokemonInstance,
  type SyncSource,
} from '@pokerun/shared';

const MANUAL_PARTY_STORAGE_KEY = 'rr41_manual_party_v1';
const PC_BOX_STORAGE_KEY = 'rr41_pc_box_v1';

function isValidMon(m: PokemonInstance): boolean {
  return Boolean(m && typeof m.species === 'string' && /[A-Za-z]{2,}/.test(m.species));
}

function loadInitialParty(): PokemonInstance[] {
  try {
    const raw = localStorage.getItem(MANUAL_PARTY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PokemonInstance[];
      if (Array.isArray(parsed)) {
        return parsed.filter(isValidMon);
      }
    }
  } catch {
    // ignore storage parse error
  }
  return [];
}

function loadInitialBox(): PokemonInstance[] {
  try {
    const raw = localStorage.getItem(PC_BOX_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PokemonInstance[];
      if (Array.isArray(parsed)) {
        return parsed.filter(isValidMon);
      }
    }
  } catch {
    // ignore storage parse error
  }
  return [];
}

export interface PlayerIdentity {
  trainerId: number | null;
  playerName: string | null;
}

export interface PartySyncState {
  party: PokemonInstance[];
  pcBox: PokemonInstance[];
  source: SyncSource;
  savePlayerIdentity: PlayerIdentity;
  lastSyncAt: string | null;
  lastNote: string | null;
  applyShowdownParty: (
    showdownText: string,
    defaultLevel?: number,
  ) => { ok: boolean; count: number; error?: string };
  applySavFile: (
    file: File,
  ) => Promise<{ ok: boolean; count: number; error?: string }>;
  applySavBytes: (
    bytes: Uint8Array,
    label?: string,
  ) => { ok: boolean; count: number; error?: string };
  applyRawRamParty: (
    rawBytes: Uint8Array,
    partyCount?: number,
    label?: string,
    options?: { skipPersist?: boolean },
  ) => { ok: boolean; count: number; error?: string };
  applyRawRamPcBox: (rawBoxBytes: Uint8Array) => number;
  clearParty: () => void;
  importShowdownToBox: (
    showdownText: string,
    defaultLevel?: number,
  ) => { ok: boolean; count: number; error?: string };
  savePartyToBox: () => number;
  putBoxMonIntoParty: (boxMonId: string, targetSlotIndex: number) => void;
  removeFromBox: (boxMonId: string) => void;
  clearBox: () => void;
}

export function usePartySync(minimalGrindingMode = true): PartySyncState {
  const [party, setParty] = useState<PokemonInstance[]>(() => loadInitialParty());
  const [pcBox, setPcBox] = useState<PokemonInstance[]>(() => loadInitialBox());
  const [source, setSource] = useState<SyncSource>('manual');
  const [savePlayerIdentity, setSavePlayerIdentity] = useState<PlayerIdentity>({
    trainerId: null,
    playerName: null,
  });
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [lastNote, setLastNote] = useState<string | null>(
    'Abra o mGBA Web, anexe um .sav ou importe via Showdown',
  );

  const persistParty = useCallback((next: PokemonInstance[]) => {
    try {
      localStorage.setItem(MANUAL_PARTY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }, []);

  const persistBox = useCallback((next: PokemonInstance[]) => {
    try {
      localStorage.setItem(PC_BOX_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }, []);

  const applyShowdownParty = useCallback(
    (showdownText: string, defaultLevel = 27) => {
      const parsed = parseShowdownTeam(showdownText, {
        defaultLevel,
        idPrefix: 'manual',
        minimalGrindingMode,
      });

      if (parsed.length === 0) {
        return {
          ok: false,
          count: 0,
          error: 'Nenhum Pokémon válido encontrado no texto Showdown.',
        };
      }

      setParty(parsed);
      setSource('manual');
      setLastSyncAt(new Date().toISOString());
      setLastNote(`Importado via Showdown (${parsed.length} Pokémon)`);
      persistParty(parsed);

      return { ok: true, count: parsed.length };
    },
    [persistParty, minimalGrindingMode],
  );

  const applyRawRamParty = useCallback(
    (
      rawBytes: Uint8Array,
      partyCount?: number,
      label = 'mGBA Web RAM',
      options?: { skipPersist?: boolean },
    ) => {
      const parsed = parseRadRed41RawPartyBytes(rawBytes, partyCount, 'mgba-web');
      if (parsed.length === 0) {
        return {
          ok: false,
          count: 0,
          error: 'Nenhum Pokémon válido decodificado da RAM.',
        };
      }

      setParty(parsed);
      setSource('mgba-lua');
      setLastSyncAt(new Date().toISOString());
      setLastNote(`${label} (${parsed.length} Pokémon ao vivo)`);
      if (!options?.skipPersist) {
        persistParty(parsed);
      }

      return { ok: true, count: parsed.length };
    },
    [persistParty, minimalGrindingMode],
  );

  const applyRawRamPcBox = useCallback(
    (rawBoxBytes: Uint8Array) => {
      const parsedBox = parseRadRed41RawPcBoxBytes(rawBoxBytes, 50);
      if (parsedBox.length === 0) return 0;
      setPcBox(parsedBox);
      persistBox(parsedBox);
      return parsedBox.length;
    },
    [persistBox],
  );

  const applySavBytes = useCallback(
    (bytes: Uint8Array, label = 'mGBA Web') => {
      const parsed = parseRadRed41SaveBytes(bytes);
      if (!parsed.ok || parsed.party.length === 0) {
        return {
          ok: false,
          count: 0,
          error: parsed.message ?? 'Não foi possível ler a party deste .sav.',
        };
      }

      setParty(parsed.party);
      setSource('sav-watcher');
      if (parsed.playerTrainerId !== undefined || parsed.playerName !== undefined) {
        setSavePlayerIdentity({
          trainerId: parsed.playerTrainerId ?? null,
          playerName: parsed.playerName ?? null,
        });
      }
      setLastSyncAt(new Date().toISOString());
      setLastNote(
        `${label} (Slot ${parsed.activeSlot}, ${parsed.party.length} Party${
          parsed.pcBox && parsed.pcBox.length > 0 ? ` · ${parsed.pcBox.length} Box` : ''
        })`,
      );
      persistParty(parsed.party);

      if (parsed.pcBox && parsed.pcBox.length > 0) {
        setPcBox(parsed.pcBox);
        persistBox(parsed.pcBox);
      }

      return { ok: true, count: parsed.party.length };
    },
    [persistParty, persistBox],
  );

  const applySavFile = useCallback(
    async (file: File) => {
      try {
        const buf = await file.arrayBuffer();
        return applySavBytes(new Uint8Array(buf), `Save ${file.name}`);
      } catch (err) {
        return {
          ok: false,
          count: 0,
          error: err instanceof Error ? err.message : 'Erro ao ler o arquivo .sav.',
        };
      }
    },
    [applySavBytes],
  );

  const clearParty = useCallback(() => {
    setParty([]);
    setLastSyncAt(null);
    setLastNote('Time limpo — abra o mGBA Web, anexe .sav ou importe Showdown');
    try {
      localStorage.removeItem(MANUAL_PARTY_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const importShowdownToBox = useCallback(
    (showdownText: string, defaultLevel = 27) => {
      const parsed = parseShowdownTeam(showdownText, {
        defaultLevel,
        idPrefix: `box-${Date.now()}`,
        minimalGrindingMode,
        maxCount: 120,
      });

      if (parsed.length === 0) {
        return {
          ok: false,
          count: 0,
          error: 'Nenhum Pokémon válido encontrado no texto Showdown.',
        };
      }

      setPcBox((prev) => {
        const next = [...prev, ...parsed];
        persistBox(next);
        return next;
      });

      return { ok: true, count: parsed.length };
    },
    [persistBox, minimalGrindingMode],
  );

  const savePartyToBox = useCallback(() => {
    if (party.length === 0) return 0;
    let added = 0;
    setPcBox((prev) => {
      const existingSignatures = new Set(
        prev.map((m) => `${m.species}|${m.level}|${m.nature}|${m.ability}|${m.moves.join(',')}`),
      );
      const toAdd: PokemonInstance[] = [];
      for (const mon of party) {
        const sig = `${mon.species}|${mon.level}|${mon.nature}|${mon.ability}|${mon.moves.join(',')}`;
        if (!existingSignatures.has(sig)) {
          existingSignatures.add(sig);
          toAdd.push({
            ...mon,
            id: `box-${Date.now()}-${toAdd.length}-${mon.species.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          });
        }
      }
      added = toAdd.length;
      if (toAdd.length === 0) return prev;
      const next = [...prev, ...toAdd];
      persistBox(next);
      return next;
    });
    return added;
  }, [party, persistBox]);

  const putBoxMonIntoParty = useCallback(
    (boxMonId: string, targetSlotIndex: number) => {
      const chosen = pcBox.find((m) => m.id === boxMonId);
      if (!chosen) return;

      setParty((prev) => {
        const next = [...prev];
        const cloned: PokemonInstance = {
          ...chosen,
          id: `party-box-${Date.now()}-${chosen.species.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        };
        if (next.length < 6 && targetSlotIndex >= next.length) {
          next.push(cloned);
        } else {
          const idx = Math.max(0, Math.min(Math.max(0, next.length - 1), targetSlotIndex));
          next[idx] = cloned;
        }
        persistParty(next);
        return next;
      });
      setSource('manual');
      setLastSyncAt(new Date().toISOString());
      setLastNote(`Trocado da PC Box: ${chosen.species} Lv.${chosen.level}`);
    },
    [pcBox, persistParty],
  );

  const removeFromBox = useCallback(
    (boxMonId: string) => {
      setPcBox((prev) => {
        const next = prev.filter((m) => m.id !== boxMonId);
        persistBox(next);
        return next;
      });
    },
    [persistBox],
  );

  const clearBox = useCallback(() => {
    setPcBox([]);
    try {
      localStorage.removeItem(PC_BOX_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return {
    party,
    pcBox,
    source,
    savePlayerIdentity,
    lastSyncAt,
    lastNote,
    applyShowdownParty,
    applySavFile,
    applySavBytes,
    applyRawRamParty,
    applyRawRamPcBox,
    clearParty,
    importShowdownToBox,
    savePartyToBox,
    putBoxMonIntoParty,
    removeFromBox,
    clearBox,
  };
}
