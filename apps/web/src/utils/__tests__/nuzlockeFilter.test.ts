import { describe, expect, it } from 'vitest';
import {
  createDefaultBoosts,
  createDefaultEvs,
  createDefaultIvs,
  FIRERED_METLOC_IN_GAME_TRADE,
  type PokemonInstance,
} from '@pokerun/shared';
import type { LiveRamTelemetry } from '../../components/emulator/WebEmulatorPanel';
import {
  filterNuzlockeParty,
  isPlayerOwnedMon,
} from '../nuzlockeFilter';

const PLAYER_TID = 0x55aa1234;
const PLAYER_NAME = 'Red';

function makeMon(overrides: Partial<PokemonInstance> = {}): PokemonInstance {
  return {
    id: `mgba-web-slot-0-${(overrides.species ?? 'Charmander').toLowerCase()}`,
    species: 'Charmander',
    level: 15,
    gender: 'N',
    ability: 'Blaze',
    nature: 'Adamant',
    ivs: createDefaultIvs(),
    evs: createDefaultEvs(),
    moves: ['Scratch'],
    currentHp: 35,
    maxHp: 35,
    status: null,
    boosts: createDefaultBoosts(),
    personalId: 1001,
    otId: PLAYER_TID,
    otName: PLAYER_NAME,
    metLocation: 157,
    rrFlags: { minimalGrindingMode: true },
    ...overrides,
  };
}

function makeTelemetry(overrides: Partial<LiveRamTelemetry> = {}): LiveRamTelemetry {
  return {
    currentRoute: 'Viridian City',
    wildMon: null,
    isInWildBattle: false,
    isInBattle: false,
    isTrainerBattle: false,
    isNonNuzlockeBattle: false,
    battleFlags: 0,
    playerTrainerId: PLAYER_TID,
    playerName: PLAYER_NAME,
    ...overrides,
  };
}

describe('nuzlockeFilter', () => {
  it('blocks preset puzzle battle teams with different OT ID from registration and deaths', () => {
    const presetTeam = [
      makeMon({ species: 'Skarmory', personalId: 9001, otId: 0x00001111, otName: 'Teacher', metLocation: 89 }),
      makeMon({ species: 'Aron', personalId: 9002, otId: 0x00001111, otName: 'Teacher', metLocation: 89 }),
      makeMon({ species: 'Gible', personalId: 9003, otId: 0x00001111, otName: 'Teacher', currentHp: 0, metLocation: 89 }),
    ];

    // Mesmo antes da batalha começar (tela de seleção de 3 Pokémon do puzzle)
    const resPreBattle = filterNuzlockeParty({
      party: presetTeam,
      pcBox: [],
      source: 'mgba-lua',
      telemetry: makeTelemetry({ isInBattle: false, isTrainerBattle: false }),
      confirmedPartyPids: new Set([1001, 1002]),
      encounters: { 'Pallet Town': { personalId: 1001 } },
    });

    expect(resPreBattle.isTemporaryPresetParty).toBe(true);
    expect(resPreBattle.eligibleForRegistration).toHaveLength(0);
    expect(resPreBattle.eligibleForDeaths).toHaveLength(0);
    expect(resPreBattle.shouldUpdateConfirmedPids).toBe(false);
  });

  it('blocks preset teams even if the ROM cloned the player OT ID and OT Name (sudden full party swap)', () => {
    const clonedPresetTeam = [
      makeMon({ species: 'Buneary', personalId: 8001, otId: PLAYER_TID, otName: PLAYER_NAME, metLocation: 91 }),
      makeMon({ species: 'Fletchling', personalId: 8002, otId: PLAYER_TID, otName: PLAYER_NAME, metLocation: 91 }),
      makeMon({ species: 'Phanpy', personalId: 8003, otId: PLAYER_TID, otName: PLAYER_NAME, currentHp: 0, metLocation: 91 }),
    ];

    const res = filterNuzlockeParty({
      party: clonedPresetTeam,
      pcBox: [],
      source: 'mgba-lua',
      telemetry: makeTelemetry({ currentRoute: 'Cerulean City', isInBattle: false }),
      confirmedPartyPids: new Set([1001, 1002]),
      encounters: { 'Pallet Town': { personalId: 1001 } },
    });

    expect(res.isTemporaryPresetParty).toBe(true);
    expect(res.eligibleForRegistration).toHaveLength(0);
    expect(res.eligibleForDeaths).toHaveLength(0);
    expect(res.shouldUpdateConfirmedPids).toBe(false);
  });

  it('prevents a preset Gible from colliding with a real player Gible in encounters', () => {
    // Jogador já tem um Gible real (PID 5555) nos encontros, mas entra no puzzle de Viridian com Gible preset (PID 9999)
    const clonedPresetTeam = [
      makeMon({ species: 'Skarmory', personalId: 9997, otId: PLAYER_TID, otName: PLAYER_NAME }),
      makeMon({ species: 'Aron', personalId: 9998, otId: PLAYER_TID, otName: PLAYER_NAME }),
      makeMon({ species: 'Gible', personalId: 9999, otId: PLAYER_TID, otName: PLAYER_NAME, currentHp: 0 }),
    ];

    const res = filterNuzlockeParty({
      party: clonedPresetTeam,
      pcBox: [],
      source: 'mgba-lua',
      telemetry: makeTelemetry({ isInBattle: true, isTrainerBattle: true, battleFlags: 0x08 }),
      confirmedPartyPids: new Set([1001, 1002]),
      encounters: { 'Route 2': { personalId: 5555 } },
    });

    expect(res.isTemporaryPresetParty).toBe(true);
    expect(res.eligibleForRegistration).toHaveLength(0);
    expect(res.eligibleForDeaths).toHaveLength(0);
  });

  it('filters out partner NPC Pokemon (slots 3-5) in Tag/Multi battles while keeping player death tracking', () => {
    const playerMon = makeMon({ species: 'Charizard', personalId: 1001, otId: PLAYER_TID, otName: PLAYER_NAME });
    const partnerMon = makeMon({ species: 'Dragonite', personalId: 7777, otId: 0x99999999, otName: 'Lance', metLocation: 140 });

    const res = filterNuzlockeParty({
      party: [playerMon, partnerMon],
      pcBox: [],
      source: 'mgba-lua',
      telemetry: makeTelemetry({ isInBattle: true, isTrainerBattle: true, battleFlags: 0x49 }),
      confirmedPartyPids: new Set([1001]),
      encounters: { 'Pallet Town': { personalId: 1001 } },
    });

    expect(res.isTemporaryPresetParty).toBe(false);
    expect(res.eligibleForRegistration).toHaveLength(0);
    expect(res.eligibleForDeaths.map((m) => m.species)).toEqual(['Charizard']);
  });

  it('blocks special non-Nuzlocke battles (Frontier/Battle Tower, Old Man, PokeDude, Link, Trainer Tower)', () => {
    const realMon = makeMon({ species: 'Charmander', personalId: 1001, currentHp: 0 });
    const res = filterNuzlockeParty({
      party: [realMon],
      pcBox: [],
      source: 'mgba-lua',
      telemetry: makeTelemetry({
        isInBattle: true,
        isTrainerBattle: true,
        isNonNuzlockeBattle: true,
        battleFlags: 0x108,
      }),
      confirmedPartyPids: new Set([1001]),
      encounters: { 'Pallet Town': { personalId: 1001 } },
    });

    expect(res.isTemporaryPresetParty).toBe(true);
    expect(res.eligibleForRegistration).toHaveLength(0);
    expect(res.eligibleForDeaths).toHaveLength(0);
  });

  it('registers newly caught real Pokemon in overworld and wild battles', () => {
    const starter = makeMon({ species: 'Charmander', personalId: 1001, metLocation: 157 });
    const caughtPidgey = makeMon({ species: 'Pidgey', personalId: 1002, metLocation: 101 });

    const res = filterNuzlockeParty({
      party: [starter, caughtPidgey],
      pcBox: [],
      source: 'mgba-lua',
      telemetry: makeTelemetry({ currentRoute: 'Route 1', isInBattle: false }),
      confirmedPartyPids: new Set([1001]),
      encounters: { 'Pallet Town': { personalId: 1001 } },
    });

    expect(res.isTemporaryPresetParty).toBe(false);
    expect(res.eligibleForRegistration.map((m) => m.species)).toEqual(['Charmander', 'Pidgey']);
    expect(res.eligibleForDeaths.map((m) => m.species)).toEqual(['Charmander', 'Pidgey']);
    expect(res.shouldUpdateConfirmedPids).toBe(true);
  });

  it('allows legitimate in-game NPC trade Pokemon (METLOC_IN_GAME_TRADE = 254)', () => {
    const tradedMime = makeMon({
      species: 'Mr. Mime',
      nickname: 'MIMIEN',
      personalId: 4001,
      otId: 0x00004321,
      otName: 'REYLEY',
      metLocation: FIRERED_METLOC_IN_GAME_TRADE,
    });

    expect(isPlayerOwnedMon(tradedMime, PLAYER_TID, PLAYER_NAME)).toBe(true);

    const res = filterNuzlockeParty({
      party: [tradedMime],
      pcBox: [],
      source: 'mgba-lua',
      telemetry: makeTelemetry({ currentRoute: 'Route 2', isInBattle: false }),
      confirmedPartyPids: new Set([1001]),
      encounters: {},
    });

    expect(res.isTemporaryPresetParty).toBe(false);
    expect(res.eligibleForRegistration.map((m) => m.species)).toEqual(['Mr. Mime']);
  });

  it('keeps manual Showdown imports (without binary OT metadata) working normally', () => {
    const manualMon = makeMon({
      id: 'manual-0-garchomp',
      species: 'Garchomp',
      personalId: undefined,
      otId: undefined,
      otName: undefined,
      metLocation: undefined,
    });

    const res = filterNuzlockeParty({
      party: [manualMon],
      pcBox: [],
      source: 'manual',
      telemetry: null,
      confirmedPartyPids: new Set(),
      encounters: {},
    });

    expect(res.isTemporaryPresetParty).toBe(false);
    expect(res.eligibleForRegistration.map((m) => m.species)).toEqual(['Garchomp']);
  });
});
