import lookupTables from '../data/rr41LookupTables.json' with { type: 'json' };
import {
  createDefaultBoosts,
  type PokemonInstance,
  type StatusCondition,
} from '../types/pokemon.js';

export const GBA_SAVE_SIZE_BYTES = 128 * 1024; // 131072 bytes
export const SECTOR_SIZE_BYTES = 4096;
export const SECTORS_PER_SLOT = 14;
export const SLOT_SIZE_BYTES = SECTOR_SIZE_BYTES * SECTORS_PER_SLOT;
export const FIRERED_SECTOR_SIGNATURE = 0x08012025;

// Offsets verificados do Pokémon Radical Red 4.1 (CFRU)
export const RR41_SAVEBLOCK2_SECTOR_ID = 0x00;
export const RR41_SAVEBLOCK2_PLAYER_NAME_OFFSET = 0x0000;
export const RR41_SAVEBLOCK2_TRAINER_ID_OFFSET = 0x000a;
export const RR41_PARTY_SECTOR_ID = 0x01;
export const RR41_PARTY_DATA_OFFSET = 0x0038;
export const RR41_PARTY_MON_STRUCT_SIZE = 100;
export const RR41_MAX_PARTY_SIZE = 6;
/** MAPSEC especial de trocas com NPC in-game (METLOC_IN_GAME_TRADE = 0xFE). */
export const FIRERED_METLOC_IN_GAME_TRADE = 254;

const NATURES = [
  'Hardy',
  'Lonely',
  'Brave',
  'Adamant',
  'Naughty',
  'Bold',
  'Docile',
  'Relaxed',
  'Impish',
  'Lax',
  'Timid',
  'Hasty',
  'Serious',
  'Jolly',
  'Naive',
  'Modest',
  'Mild',
  'Quiet',
  'Bashful',
  'Rash',
  'Calm',
  'Gentle',
  'Sassy',
  'Careful',
  'Quirky',
] as const;

const GEN3_CHAR_MAP: Record<number, string> = {
  0x00: ' ',
  0x2d: '&',
  0x2e: '+',
  0x2f: '=',
  0x39: '(',
  0x3a: ')',
  0x3e: '♀',
  0x3f: '♂',
  0xa1: '0',
  0xa2: '1',
  0xa3: '2',
  0xa4: '3',
  0xa5: '4',
  0xa6: '5',
  0xa7: '6',
  0xa8: '7',
  0xa9: '8',
  0xaa: '9',
  0xab: '!',
  0xac: '?',
  0xad: '.',
  0xae: '-',
  0xb4: "'",
  0xb8: ',',
  0xba: '/',
  0xbb: 'A',
  0xbc: 'B',
  0xbd: 'C',
  0xbe: 'D',
  0xbf: 'E',
  0xc0: 'F',
  0xc1: 'G',
  0xc2: 'H',
  0xc3: 'I',
  0xc4: 'J',
  0xc5: 'K',
  0xc6: 'L',
  0xc7: 'M',
  0xc8: 'N',
  0xc9: 'O',
  0xca: 'P',
  0xcb: 'Q',
  0xcc: 'R',
  0xcd: 'S',
  0xce: 'T',
  0xcf: 'U',
  0xd0: 'V',
  0xd1: 'W',
  0xd2: 'X',
  0xd3: 'Y',
  0xd4: 'Z',
  0xd5: 'a',
  0xd6: 'b',
  0xd7: 'c',
  0xd8: 'd',
  0xd9: 'e',
  0xda: 'f',
  0xdb: 'g',
  0xdc: 'h',
  0xdd: 'i',
  0xde: 'j',
  0xdf: 'k',
  0xe0: 'l',
  0xe1: 'm',
  0xe2: 'n',
  0xe3: 'o',
  0xe4: 'p',
  0xe5: 'q',
  0xe6: 'r',
  0xe7: 's',
  0xe8: 't',
  0xe9: 'u',
  0xea: 'v',
  0xeb: 'w',
  0xec: 'x',
  0xed: 'y',
  0xee: 'z',
  0xf0: ':',
};

const tables = lookupTables as {
  species: string[];
  moves: string[];
  items: string[];
  abilities: Record<string, string[]>;
};

const SPECIES_CALC_ALIASES: Record<string, string> = {
  'Nidoran-F': 'Nidoran-F',
  'Nidoran-M': 'Nidoran-M',
  'Mr. Mime': 'Mr. Mime',
  'Aegislash': 'Aegislash-Shield',
  'Urshifu-Single-Strike': 'Urshifu',
  'Urshifu-Rapid-Strike': 'Urshifu-Rapid-Strike',
  'Indeedee-M': 'Indeedee',
  'Meowstic-M': 'Meowstic',
  'Basculegion-M': 'Basculegion',
  'Oinkologne-M': 'Oinkologne',
  'Landorus-Incarnate': 'Landorus',
  'Thundurus-Incarnate': 'Thundurus',
  'Tornadus-Incarnate': 'Tornadus',
  'Enamorus-Incarnate': 'Enamorus',
  'Lycanroc-Midday': 'Lycanroc',
  'Toxtricity-Amped': 'Toxtricity',
  'Wishiwashi-Solo': 'Wishiwashi',
  'Mimikyu-Disguised': 'Mimikyu',
  'Eiscue-Ice': 'Eiscue',
  'Morpeko-Full-Belly': 'Morpeko',
};

export function decodeGen3Text(bytes: Uint8Array, offset: number, length = 10): string {
  let out = '';
  for (let i = 0; i < length && offset + i < bytes.length; i++) {
    const b = bytes[offset + i];
    if (b === 0xff) break;
    out += GEN3_CHAR_MAP[b] ?? '';
  }
  return out.trim();
}

function decodeGen3Nickname(bytes: Uint8Array, offset: number, length = 10): string {
  return decodeGen3Text(bytes, offset, length);
}

function decodeGen3Status(statusWord: number): StatusCondition {
  if (!statusWord) return null;
  if ((statusWord & 0x07) !== 0) return 'slp';
  if ((statusWord & 0x08) !== 0) return 'psn';
  if ((statusWord & 0x10) !== 0) return 'brn';
  if ((statusWord & 0x20) !== 0) return 'frz';
  if ((statusWord & 0x40) !== 0) return 'par';
  if ((statusWord & 0x80) !== 0) return 'tox';
  return null;
}

function normalizeSpeciesName(raw: string): { species: string; customForm?: string } {
  const cleaned = raw.trim();
  if (SPECIES_CALC_ALIASES[cleaned]) {
    return { species: SPECIES_CALC_ALIASES[cleaned] };
  }
  if (/-Sevii$/i.test(cleaned)) {
    return { species: cleaned.replace(/-Sevii$/i, ''), customForm: cleaned.replace(/-Sevii$/i, '-S') };
  }
  return { species: cleaned };
}

function resolveAbility(rawSpecies: string, personalId: number, hiddenBit: number): string {
  const row = tables.abilities[rawSpecies];
  if (!row) return '';
  if (hiddenBit === 1) {
    return row[2] || row[0] || '';
  }
  return personalId % 2 === 0 ? row[0] || '' : row[1] || row[0] || '';
}

function resolveItem(itemId: number): string | undefined {
  if (itemId <= 0) return undefined;
  const name = tables.items[itemId - 1]?.trim();
  if (!name || name === 'None' || name === '????????') return undefined;
  return name;
}

function resolveMove(moveId: number): string | null {
  if (moveId <= 0) return null;
  const name = tables.moves[moveId - 1]?.trim();
  if (!name || name === '-' || name === 'None') return null;
  return name;
}

/**
 * Decodifica uma única struct de 100 bytes de um Pokémon da party do Radical Red 4.1 (CFRU).
 * Compatível tanto com leitura direta da RAM do mGBA (`0x02024284`) quanto com `.sav` (Section 1 + `0x38`).
 */
export function parseRadRed41PartyEntry(
  bytes: Uint8Array,
  entryOffset: number,
  slotIndex: number,
  idPrefix = 'rr41',
): PokemonInstance | null {
  if (entryOffset + RR41_PARTY_MON_STRUCT_SIZE > bytes.length) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset + entryOffset, RR41_PARTY_MON_STRUCT_SIZE);
  const personalId = view.getUint32(0, true);
  const otId = view.getUint32(4, true);
  const speciesId = view.getUint16(32, true);
  const level = view.getUint8(84);

  if (personalId === 0 || speciesId === 0 || level === 0 || level > 100) {
    return null;
  }

  const rawSpecies = tables.species[speciesId - 1]?.trim();
  if (!rawSpecies || !/[A-Za-z]{2,}/.test(rawSpecies)) return null;

  const { species, customForm } = normalizeSpeciesName(rawSpecies);
  const heldItemId = view.getUint16(34, true);
  const item = resolveItem(heldItemId);

  const rawNickname = decodeGen3Nickname(bytes, entryOffset + 8, 10);
  const nickname =
    rawNickname && rawNickname.toLowerCase() !== species.toLowerCase()
      ? rawNickname
      : undefined;
  const rawOtName = decodeGen3Text(bytes, entryOffset + 20, 7);
  const otName = rawOtName || undefined;

  const moves: string[] = [];
  for (let m = 0; m < 4; m++) {
    const mvId = view.getUint16(44 + m * 2, true);
    const mvName = resolveMove(mvId);
    if (mvName) moves.push(mvName);
  }

  const evHp = view.getUint8(56);
  const evAtk = view.getUint8(57);
  const evDef = view.getUint8(58);
  const evSpe = view.getUint8(59);
  const evSpa = view.getUint8(60);
  const evSpd = view.getUint8(61);

  const ivsData = view.getUint32(72, true);
  const ivHp = ivsData & 0x1f;
  const ivAtk = (ivsData >>> 5) & 0x1f;
  const ivDef = (ivsData >>> 10) & 0x1f;
  const ivSpe = (ivsData >>> 15) & 0x1f;
  const ivSpa = (ivsData >>> 20) & 0x1f;
  const ivSpd = (ivsData >>> 25) & 0x1f;
  const isEgg = (ivsData >>> 30) & 0x01;
  const abilityHiddenBit = (ivsData >>> 31) & 0x01;

  if (isEgg === 1) return null;

  const metLocation = view.getUint8(69);
  const statusWord = view.getUint32(80, true);
  const currentHp = view.getUint16(86, true);
  const rawMaxHp = view.getUint16(88, true);
  const maxHp = rawMaxHp > 0 ? rawMaxHp : Math.max(1, currentHp);

  const ability = resolveAbility(rawSpecies, personalId, abilityHiddenBit);
  const nature = NATURES[personalId % 25] ?? 'Hardy';
  const hasEvs = evHp + evAtk + evDef + evSpa + evSpd + evSpe > 0;

  return {
    id: `${idPrefix}-slot-${slotIndex}-${species.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    slot: slotIndex,
    species,
    nickname,
    level,
    gender: 'N',
    ability,
    item,
    nature,
    ivs: {
      hp: ivHp,
      atk: ivAtk,
      def: ivDef,
      spa: ivSpa,
      spd: ivSpd,
      spe: ivSpe,
    },
    evs: {
      hp: evHp,
      atk: evAtk,
      def: evDef,
      spa: evSpa,
      spd: evSpd,
      spe: evSpe,
    },
    moves,
    currentHp: Math.min(maxHp, currentHp),
    maxHp,
    status: decodeGen3Status(statusWord),
    boosts: createDefaultBoosts(),
    personalId,
    otId,
    otName,
    metLocation: metLocation > 0 ? metLocation : undefined,
    rrFlags: {
      minimalGrindingMode: !hasEvs,
      isMega: species.includes('-Mega') || undefined,
      customForm,
    },
  };
}

/**
 * Decodifica um buffer contínuo de até 600 bytes (`gPlayerParty[0..5]` na RAM ou no `.sav`).
 */
export function parseRadRed41RawPartyBytes(
  rawPartyBytes: Uint8Array,
  partyCount?: number,
  idPrefix = 'mgba',
): PokemonInstance[] {
  const maxSlots = Math.min(
    RR41_MAX_PARTY_SIZE,
    partyCount !== undefined && partyCount > 0 ? partyCount : RR41_MAX_PARTY_SIZE,
    Math.floor(rawPartyBytes.length / RR41_PARTY_MON_STRUCT_SIZE),
  );

  const party: PokemonInstance[] = [];
  for (let i = 0; i < maxSlots; i++) {
    const mon = parseRadRed41PartyEntry(
      rawPartyBytes,
      i * RR41_PARTY_MON_STRUCT_SIZE,
      i,
      idPrefix,
    );
    if (!mon) {
      if (partyCount === undefined) break;
      continue;
    }
    party.push(mon);
  }
  return party;
}

export function hexToUint8Array(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const len = Math.floor(clean.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export interface RadRed41SavParseResult {
  ok: boolean;
  party: PokemonInstance[];
  pcBox?: PokemonInstance[];
  playerTrainerId?: number;
  playerName?: string;
  activeSlot?: 'A' | 'B';
  saveIndex?: number;
  errorCode?: 'INVALID_FILE_SIZE' | 'NO_VALID_SAVE_SLOT' | 'EMPTY_PARTY';
  message?: string;
}

const RR41_COMPRESSED_BOX_MON_SIZE = 58;

/**
 * Decodifica uma struct CompressedPokemon (58 bytes) das PC Boxes do Radical Red 4.1 (CFRU).
 */
export function parseRadRed41BoxMon(
  bytes: Uint8Array,
  offset: number,
  boxIndex: number,
  slotIndex: number,
  defaultLevel = 50,
): PokemonInstance | null {
  if (offset + RR41_COMPRESSED_BOX_MON_SIZE > bytes.length) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, RR41_COMPRESSED_BOX_MON_SIZE);
  const personalId = view.getUint32(0, true);
  const otId = view.getUint32(4, true);
  const speciesId = view.getUint16(0x1c, true);
  if (personalId === 0 || speciesId === 0) return null;

  const rawSpecies = tables.species[speciesId - 1]?.trim();
  if (!rawSpecies || !/[A-Za-z]{2,}/.test(rawSpecies)) return null;

  const metLocation = view.getUint8(0x33);
  const ivsData = view.getUint32(0x36, true);
  const isEgg = (ivsData >>> 30) & 0x01;
  if (isEgg === 1) return null;

  const { species, customForm } = normalizeSpeciesName(rawSpecies);
  const heldItemId = view.getUint16(0x1e, true);
  const item = resolveItem(heldItemId);

  const rawNickname = decodeGen3Nickname(bytes, offset + 8, 10);
  const nickname =
    rawNickname && rawNickname.toLowerCase() !== species.toLowerCase()
      ? rawNickname
      : undefined;
  const rawOtName = decodeGen3Text(bytes, offset + 0x14, 7);
  const otName = rawOtName || undefined;

  // 4 moves empacotados em 10 bits cada a partir de 0x27 (5 bytes = 40 bits)
  const b0 = bytes[offset + 0x27];
  const b1 = bytes[offset + 0x28];
  const b2 = bytes[offset + 0x29];
  const b3 = bytes[offset + 0x2a];
  const b4 = bytes[offset + 0x2b];
  const moveIds = [
    b0 | ((b1 & 0x03) << 8),
    (b1 >>> 2) | ((b2 & 0x0f) << 6),
    (b2 >>> 4) | ((b3 & 0x3f) << 4),
    (b3 >>> 6) | (b4 << 2),
  ];

  const moves: string[] = [];
  for (const mvId of moveIds) {
    const mvName = resolveMove(mvId);
    if (mvName) moves.push(mvName);
  }
  // Todo Pokémon real na PC Box possui ao menos 1 golpe válido (filtra lixo de boxNames/wallpapers)
  if (moves.length === 0) return null;

  const evHp = view.getUint8(0x2c);
  const evAtk = view.getUint8(0x2d);
  const evDef = view.getUint8(0x2e);
  const evSpe = view.getUint8(0x2f);
  const evSpa = view.getUint8(0x30);
  const evSpd = view.getUint8(0x31);

  const ivHp = ivsData & 0x1f;
  const ivAtk = (ivsData >>> 5) & 0x1f;
  const ivDef = (ivsData >>> 10) & 0x1f;
  const ivSpe = (ivsData >>> 15) & 0x1f;
  const ivSpa = (ivsData >>> 20) & 0x1f;
  const ivSpd = (ivsData >>> 25) & 0x1f;
  const abilityHiddenBit = (ivsData >>> 31) & 0x01;

  // Estima o nível a partir da experiência (curva Medium Fast = n^3) com clamp seguro
  const exp = view.getUint32(0x20, true);
  const estLevel =
    exp > 0 ? Math.max(1, Math.min(100, Math.round(Math.cbrt(exp)))) : defaultLevel;

  const ability = resolveAbility(rawSpecies, personalId, abilityHiddenBit);
  const nature = NATURES[personalId % 25] ?? 'Hardy';
  const hasEvs = evHp + evAtk + evDef + evSpa + evSpd + evSpe > 0;
  const estMaxHp = Math.floor(((2 * 75 + ivHp + Math.floor(evHp / 4)) * estLevel) / 100) + estLevel + 10;

  return {
    id: `pc-b${boxIndex}-s${slotIndex}-${species.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    slot: boxIndex * 30 + slotIndex,
    species,
    nickname,
    level: estLevel,
    gender: 'N',
    ability,
    item,
    nature,
    ivs: { hp: ivHp, atk: ivAtk, def: ivDef, spa: ivSpa, spd: ivSpd, spe: ivSpe },
    evs: { hp: evHp, atk: evAtk, def: evDef, spa: evSpa, spd: evSpd, spe: evSpe },
    moves,
    currentHp: estMaxHp,
    maxHp: estMaxHp,
    status: null,
    boosts: createDefaultBoosts(),
    personalId,
    otId,
    otName,
    metLocation: metLocation > 0 ? metLocation : undefined,
    rrFlags: {
      minimalGrindingMode: !hasEvs,
      isMega: species.includes('-Mega') || undefined,
      customForm,
    },
  };
}

/**
 * Decodifica um buffer contínuo das PC Boxes lido diretamente da RAM (`*(0x03005010) + 4`).
 */
export function parseRadRed41RawPcBoxBytes(
  rawBoxBytes: Uint8Array,
  defaultLevel = 50,
): PokemonInstance[] {
  const maxSlots = Math.min(
    540,
    Math.floor(rawBoxBytes.length / RR41_COMPRESSED_BOX_MON_SIZE),
  );
  const result: PokemonInstance[] = [];
  for (let i = 0; i < maxSlots; i++) {
    const mon = parseRadRed41BoxMon(
      rawBoxBytes,
      i * RR41_COMPRESSED_BOX_MON_SIZE,
      Math.floor(i / 30),
      i % 30,
      defaultLevel,
    );
    if (mon) {
      result.push(mon);
    }
  }
  return result;
}

/**
 * Extrai os Pokémon das PC Boxes (Sections 5..13) do slot ativo de um `.sav` RR 4.1.
 */
function parsePcBoxesFromSlot(
  bytes: Uint8Array,
  slotBlock: number,
  defaultLevel: number,
): PokemonInstance[] {
  const sectorSlices = new Map<number, Uint8Array>();
  for (let s = 0; s < SECTORS_PER_SLOT; s++) {
    const offset = slotBlock * SLOT_SIZE_BYTES + s * SECTOR_SIZE_BYTES;
    if (offset + SECTOR_SIZE_BYTES > bytes.length) continue;
    const view = new DataView(bytes.buffer, bytes.byteOffset + offset, SECTOR_SIZE_BYTES);
    const sectionId = view.getUint16(0x0ff4, true);
    const signature = view.getUint32(0x0ff8, true);
    if (signature === FIRERED_SECTOR_SIGNATURE && sectionId >= 5 && sectionId <= 13) {
      const dataLen = sectionId === 13 ? 2000 : 3968;
      sectorSlices.set(sectionId, bytes.subarray(offset, offset + dataLen));
    }
  }

  let totalLen = 0;
  for (let id = 5; id <= 13; id++) {
    totalLen += sectorSlices.get(id)?.length ?? 0;
  }
  if (totalLen < 4 + RR41_COMPRESSED_BOX_MON_SIZE) return [];

  const pcBuf = new Uint8Array(totalLen);
  let cursor = 0;
  for (let id = 5; id <= 13; id++) {
    const slice = sectorSlices.get(id);
    if (slice) {
      pcBuf.set(slice, cursor);
      cursor += slice.length;
    }
  }

  // Limita a 540 slots (18 boxes x 30) para não invadir a região de boxNames/boxWallpapers no final do PC buffer
  const maxSlots = Math.min(540, Math.floor((pcBuf.length - 4) / RR41_COMPRESSED_BOX_MON_SIZE));
  const result: PokemonInstance[] = [];
  for (let i = 0; i < maxSlots; i++) {
    const mon = parseRadRed41BoxMon(
      pcBuf,
      4 + i * RR41_COMPRESSED_BOX_MON_SIZE,
      Math.floor(i / 30),
      i % 30,
      defaultLevel,
    );
    if (mon) {
      result.push(mon);
    }
  }
  return result;
}

/**
 * Decodifica um arquivo `.sav` completo (128 KB) do Pokémon Radical Red 4.1.
 * Funciona tanto no Node.js (file watcher) quanto no navegador (upload direto de `.sav`).
 */
export function parseRadRed41SaveBytes(bytes: Uint8Array): RadRed41SavParseResult {
  if (bytes.length < GBA_SAVE_SIZE_BYTES) {
    return {
      ok: false,
      party: [],
      errorCode: 'INVALID_FILE_SIZE',
      message: `Arquivo .sav menor que 128 KB (${bytes.length} bytes).`,
    };
  }

  let bestSection: { slot: 'A' | 'B'; saveIndex: number; offset: number } | null = null;

  for (let block = 0; block < 2; block++) {
    const slotLabel: 'A' | 'B' = block === 0 ? 'A' : 'B';
    for (let s = 0; s < SECTORS_PER_SLOT; s++) {
      const offset = block * SLOT_SIZE_BYTES + s * SECTOR_SIZE_BYTES;
      if (offset + SECTOR_SIZE_BYTES > bytes.length) continue;

      const view = new DataView(bytes.buffer, bytes.byteOffset + offset, SECTOR_SIZE_BYTES);
      const sectionId = view.getUint16(0x0ff4, true);
      const signature = view.getUint32(0x0ff8, true);
      const saveIndex = view.getUint32(0x0ffc, true);

      if (sectionId === RR41_PARTY_SECTOR_ID && signature === FIRERED_SECTOR_SIGNATURE) {
        if (!bestSection || saveIndex > bestSection.saveIndex) {
          bestSection = { slot: slotLabel, saveIndex, offset };
        }
      }
    }
  }

  if (!bestSection) {
    return {
      ok: false,
      party: [],
      errorCode: 'NO_VALID_SAVE_SLOT',
      message:
        'Nenhum bloco de save GBA válido (Section 1 / assinatura 0x08012025) encontrado neste arquivo .sav.',
    };
  }

  const partySlice = bytes.subarray(
    bestSection.offset + RR41_PARTY_DATA_OFFSET,
    bestSection.offset +
      RR41_PARTY_DATA_OFFSET +
      RR41_PARTY_MON_STRUCT_SIZE * RR41_MAX_PARTY_SIZE,
  );

  const party = parseRadRed41RawPartyBytes(partySlice, undefined, 'sav');
  const activeBlock = bestSection.slot === 'A' ? 0 : 1;
  const avgLevel = party.length > 0 ? party[0].level : 50;
  const pcBox = parsePcBoxesFromSlot(bytes, activeBlock, avgLevel);

  // Lê Section 0 (SaveBlock2) do slot ativo para extrair playerTrainerId e playerName
  let playerTrainerId: number | undefined;
  let playerName: string | undefined;
  for (let s = 0; s < SECTORS_PER_SLOT; s++) {
    const offset = activeBlock * SLOT_SIZE_BYTES + s * SECTOR_SIZE_BYTES;
    if (offset + SECTOR_SIZE_BYTES > bytes.length) continue;
    const view = new DataView(bytes.buffer, bytes.byteOffset + offset, SECTOR_SIZE_BYTES);
    const sectionId = view.getUint16(0x0ff4, true);
    const signature = view.getUint32(0x0ff8, true);
    if (sectionId === RR41_SAVEBLOCK2_SECTOR_ID && signature === FIRERED_SECTOR_SIGNATURE) {
      const tid = view.getUint32(RR41_SAVEBLOCK2_TRAINER_ID_OFFSET, true);
      if (tid > 0) playerTrainerId = tid;
      const name = decodeGen3Text(bytes, offset + RR41_SAVEBLOCK2_PLAYER_NAME_OFFSET, 8);
      if (name) playerName = name;
      break;
    }
  }

  if (party.length === 0) {
    return {
      ok: false,
      party: [],
      pcBox,
      playerTrainerId,
      playerName,
      activeSlot: bestSection.slot,
      saveIndex: bestSection.saveIndex,
      errorCode: 'EMPTY_PARTY',
      message: `Save válido (Slot ${bestSection.slot}), mas nenhum Pokémon encontrado na party.`,
    };
  }

  return {
    ok: true,
    party,
    pcBox,
    playerTrainerId,
    playerName,
    activeSlot: bestSection.slot,
    saveIndex: bestSection.saveIndex,
  };
}
