import {
  FIRERED_METLOC_IN_GAME_TRADE,
  type PokemonInstance,
  type SyncSource,
} from '@pokerun/shared';
import type { LiveRamTelemetry } from '../components/emulator/WebEmulatorPanel';

export interface PlayerIdentityInfo {
  trainerId: number | null;
  playerName: string | null;
}

export interface NuzlockeEncounterLike {
  personalId?: number;
}

export interface NuzlockePartyFilterInput {
  party: PokemonInstance[];
  pcBox: PokemonInstance[];
  source: SyncSource;
  telemetry: LiveRamTelemetry | null;
  savePlayerIdentity?: PlayerIdentityInfo | null;
  confirmedPartyPids: ReadonlySet<number>;
  encounters: Record<string, NuzlockeEncounterLike>;
}

export interface NuzlockePartyFilterResult {
  /** Pokémon elegíveis para registro automático de encontro na aba Nuzlocke. */
  eligibleForRegistration: PokemonInstance[];
  /** Pokémon elegíveis para detecção automática de morte (RIP). */
  eligibleForDeaths: PokemonInstance[];
  /** True quando a party atual em RAM parece ser um time pré-settado/temporário. */
  isTemporaryPresetParty: boolean;
  /** True quando podemos atualizar o conjunto de PIDs reais confirmados da party. */
  shouldUpdateConfirmedPids: boolean;
}

/**
 * Verifica se um Pokémon pertence de fato ao jogador (e não a um time pré-settado,
 * rental de puzzle battle, parceiro NPC de tag battle ou tutorial).
 */
export function isPlayerOwnedMon(
  mon: PokemonInstance,
  playerTrainerId: number | null | undefined,
  playerName: string | null | undefined,
): boolean {
  // Imports manuais (Showdown) ou dados sintéticos sem metadados binários de OT:
  // mantém compatibilidade total.
  if (mon.otId === undefined) {
    return true;
  }

  // Trocas oficiais com NPC in-game (ex: Mr. Mime, Farfetch'd) têm OT do NPC,
  // mas carregam MAPSEC 254 (METLOC_IN_GAME_TRADE).
  if (mon.metLocation === FIRERED_METLOC_IN_GAME_TRADE) {
    return true;
  }

  // Se temos o Trainer ID real do jogador (SaveBlock2 + 0x0A), o otId precisa bater.
  if (playerTrainerId !== null && playerTrainerId !== undefined && playerTrainerId !== 0) {
    if (mon.otId !== playerTrainerId) {
      return false;
    }
  }

  // Camada extra: se temos o nome do jogador e o otName do Pokémon, valida correspondência.
  const normPlayer = playerName?.trim().toLowerCase();
  const normOt = mon.otName?.trim().toLowerCase();
  if (normPlayer && normOt && normOt !== normPlayer) {
    return false;
  }

  return true;
}

/**
 * Detecta substituição completa e repentina da party em RAM ao vivo por Pokémon
 * completamente desconhecidos (0 sobreposição de PID com a party real anterior,
 * PC Box ou encontros já registrados), como ocorre em batalhas com time pré-settado
 * (ex: Battle Puzzles de Viridian/Cerulean) mesmo quando o jogo clona o OT ID do jogador.
 */
export function isTemporaryPresetPartySwap(params: {
  source: SyncSource;
  ownedParty: PokemonInstance[];
  confirmedPartyPids: ReadonlySet<number>;
  pcBox: PokemonInstance[];
  encounters: Record<string, NuzlockeEncounterLike>;
}): boolean {
  const { source, ownedParty, confirmedPartyPids, pcBox, encounters } = params;
  if (source !== 'mgba-lua') return false;
  if (confirmedPartyPids.size === 0 || ownedParty.length === 0) return false;

  const partyPids = ownedParty
    .map((m) => m.personalId)
    .filter((pid): pid is number => pid !== undefined && pid !== 0);
  if (partyPids.length === 0) return false;

  // Se qualquer Pokémon da party atual já estava na party real confirmada, não é swap total.
  if (partyPids.some((pid) => confirmedPartyPids.has(pid))) {
    return false;
  }

  // Se qualquer Pokémon é uma troca in-game, permite.
  if (ownedParty.some((m) => m.metLocation === FIRERED_METLOC_IN_GAME_TRADE)) {
    return false;
  }

  // Se qualquer Pokémon veio da PC Box ou já existe nos encontros por PID exato, não é preset.
  const knownBoxPids = new Set(
    pcBox
      .map((m) => m.personalId)
      .filter((pid): pid is number => pid !== undefined && pid !== 0),
  );
  if (partyPids.some((pid) => knownBoxPids.has(pid))) {
    return false;
  }

  const knownEncounterPids = new Set(
    Object.values(encounters)
      .map((e) => e.personalId)
      .filter((pid): pid is number => pid !== undefined && pid !== 0),
  );
  if (partyPids.some((pid) => knownEncounterPids.has(pid))) {
    return false;
  }

  return true;
}

/**
 * Aplica proteção em camadas para impedir que times pré-settados (Battle Puzzles,
 * Rental/Frontier, parceiros NPC em Multi-Battles, Old Man/PokeDude) apareçam
 * na aba Nuzlocke ou acionem falsas mortes (RIP).
 */
export function filterNuzlockeParty(
  input: NuzlockePartyFilterInput,
): NuzlockePartyFilterResult {
  const {
    party,
    pcBox,
    source,
    telemetry,
    savePlayerIdentity,
    confirmedPartyPids,
    encounters,
  } = input;

  // Camada 1: Batalhas especiais (Frontier/Battle Tower, Link, Old Man, PokeDude, Trainer Tower)
  if (telemetry?.isNonNuzlockeBattle) {
    return {
      eligibleForRegistration: [],
      eligibleForDeaths: [],
      isTemporaryPresetParty: true,
      shouldUpdateConfirmedPids: false,
    };
  }

  const effectiveTrainerId =
    telemetry?.playerTrainerId ?? savePlayerIdentity?.trainerId ?? null;
  const effectivePlayerName =
    telemetry?.playerName ?? savePlayerIdentity?.playerName ?? null;

  // Camada 2: Filtra Pokémon que não pertencem ao jogador (OT ID / OT Name diferente e não é troca NPC)
  const ownedParty = party.filter((mon) =>
    isPlayerOwnedMon(mon, effectiveTrainerId, effectivePlayerName),
  );

  // Se havia Pokémon na party mas nenhum pertence ao jogador, é time totalmente pré-settado/temporário
  if (party.length > 0 && ownedParty.length === 0) {
    return {
      eligibleForRegistration: [],
      eligibleForDeaths: [],
      isTemporaryPresetParty: true,
      shouldUpdateConfirmedPids: false,
    };
  }

  // Camada 3: Swap completo repentino da party em RAM ao vivo (ex: menu de seleção de puzzle battle)
  if (
    isTemporaryPresetPartySwap({
      source,
      ownedParty,
      confirmedPartyPids,
      pcBox,
      encounters,
    })
  ) {
    return {
      eligibleForRegistration: [],
      eligibleForDeaths: [],
      isTemporaryPresetParty: true,
      shouldUpdateConfirmedPids: false,
    };
  }

  // Camada 4: Durante batalhas contra treinadores, nunca auto-registra novos encontros
  // (não é possível capturar nem receber gifts em batalha contra treinador), mas continua
  // rastreando mortes dos Pokémon reais do jogador (com parceiros NPC já filtrados na Camada 2).
  if (telemetry?.isTrainerBattle) {
    return {
      eligibleForRegistration: [],
      eligibleForDeaths: ownedParty,
      isTemporaryPresetParty: false,
      shouldUpdateConfirmedPids: false,
    };
  }

  return {
    eligibleForRegistration: ownedParty,
    eligibleForDeaths: ownedParty,
    isTemporaryPresetParty: false,
    shouldUpdateConfirmedPids: source === 'mgba-lua' && ownedParty.length > 0,
  };
}
