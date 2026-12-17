export type StatName = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe';
export type BoostableStat = Exclude<StatName, 'hp'>;
export type BoostStage = -6 | -5 | -4 | -3 | -2 | -1 | 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type StatsTable = Record<StatName, number>;
export type BoostsTable = Record<BoostableStat, BoostStage>;

export type Gender = 'M' | 'F' | 'N';
export type StatusCondition = 'brn' | 'par' | 'psn' | 'tox' | 'slp' | 'frz' | null;

export interface RadicalRedFlags {
  /** Hardcore Mode usa Minimal Grinding Mode (31 IVs / 0 EVs). */
  minimalGrindingMode: boolean;
  /** Indica forma Mega / Primal ativa em batalha. */
  isMega?: boolean;
  /** Indica gimmick especial de boss no modo Hardcore. */
  isBossGimmick?: boolean;
  /** Identificador de forma customizada caso difira do nome Showdown. */
  customForm?: string;
}

export interface PokemonInstance {
  id: string;
  slot?: number;
  species: string;
  nickname?: string;
  level: number;
  gender: Gender;
  ability: string;
  item?: string;
  nature: string;
  ivs: StatsTable;
  evs: StatsTable;
  moves: string[];
  currentHp: number;
  maxHp: number;
  status: StatusCondition;
  boosts: BoostsTable;
  /** Personality Value (PID, offset 0x00 do PartyMon) — identifica unicamente a instância. */
  personalId?: number;
  /** Original Trainer ID (offset 0x04 do PartyMon: TID + SID como uint32). */
  otId?: number;
  /** Original Trainer Name (offset 0x14 do PartyMon, até 7 caracteres Gen 3). */
  otName?: string;
  /** ID de região MAPSEC (byte 0x45 do PartyMon no FireRed/CFRU) indicando onde foi capturado. */
  metLocation?: number;
  spriteUrl?: string;
  rrFlags: RadicalRedFlags;
}

export const DEFAULT_MGM_IVS: StatsTable = {
  hp: 31,
  atk: 31,
  def: 31,
  spa: 31,
  spd: 31,
  spe: 31,
};

export const DEFAULT_MGM_EVS: StatsTable = {
  hp: 0,
  atk: 0,
  def: 0,
  spa: 0,
  spd: 0,
  spe: 0,
};

export const DEFAULT_BOOSTS: BoostsTable = {
  atk: 0,
  def: 0,
  spa: 0,
  spd: 0,
  spe: 0,
};

export function createDefaultBoosts(): BoostsTable {
  return { ...DEFAULT_BOOSTS };
}

export function createDefaultIvs(): StatsTable {
  return { ...DEFAULT_MGM_IVS };
}

export function createDefaultEvs(): StatsTable {
  return { ...DEFAULT_MGM_EVS };
}

export function clampBoost(value: number): BoostStage {
  const clamped = Math.max(-6, Math.min(6, Math.round(value)));
  return clamped as BoostStage;
}
