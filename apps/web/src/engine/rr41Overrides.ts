import type { StatsTable } from '@pokerun/shared';

export type PokemonTypeName =
  | 'Normal'
  | 'Fire'
  | 'Water'
  | 'Electric'
  | 'Grass'
  | 'Ice'
  | 'Fighting'
  | 'Poison'
  | 'Ground'
  | 'Flying'
  | 'Psychic'
  | 'Bug'
  | 'Rock'
  | 'Ghost'
  | 'Dragon'
  | 'Dark'
  | 'Steel'
  | 'Fairy';

export interface RR41SpeciesOverride {
  types?: [PokemonTypeName] | [PokemonTypeName, PokemonTypeName];
  baseStats?: Partial<StatsTable>;
  note?: string;
}

export interface RR41CustomAbilityEffect {
  /** Ability equivalente no motor padrão do @smogon/calc (opcional). */
  calcFallbackAbility?: string;
  /** Multiplicador ofensivo determinístico aplicado sobre o dano calculado (opcional). */
  damageMultiplier?: {
    category?: 'Physical' | 'Special' | 'Any';
    moveTypes?: PokemonTypeName[];
    /** Se definido, restringe o multiplicador apenas a estes golpes (nomes em lowercase). */
    moveNames?: readonly string[];
    factor: number;
  };
  /** Multiplicador defensivo aplicado quando o defensor recebe golpe super efetivo (ex: Primal Armor = 0.5). */
  defenderSuperEffectiveMultiplier?: number;
  /** Multiplicador de Speed condicional (opcional). */
  speedMultiplier?: number;
  description: string;
}

/** Golpes de chute afetados pela ability Striker no Radical Red 4.1. */
export const KICKING_MOVES: readonly string[] = [
  'axe kick',
  'blaze kick',
  'double kick',
  'high horsepower',
  'high jump kick',
  'jump kick',
  'low kick',
  'low sweep',
  'mega kick',
  'pyro ball',
  'rolling kick',
  'stomp',
  'thunderous kick',
  'triple axel',
  'triple kick',
  'trop kick',
];

/** Golpes de soco afetados por ORAORAORAORA! (Mega Machamp) no Radical Red 4.1. */
export const PUNCHING_MOVES: readonly string[] = [
  'bullet punch',
  'comet punch',
  'dizzy punch',
  'double iron bash',
  'drain punch',
  'dynamic punch',
  'fire punch',
  'focus punch',
  'hammer arm',
  'headlong rush',
  'ice hammer',
  'ice punch',
  'jet punch',
  'mach punch',
  'mega punch',
  'meteor mash',
  'plasma fists',
  'power-up punch',
  'rage fist',
  'shadow punch',
  'sky uppercut',
  'surging strikes',
  'thunder punch',
  'wicked blow',
];

/**
 * Normaliza nomes de itens abreviados ou incompatíveis vindos do seed/save do RR 4.1
 * para os nomes canônicos esperados pelo `@smogon/calc`.
 */
export const RR41_ITEM_ALIASES: Record<string, string | undefined> = {
  'No Item': undefined,
  None: undefined,
  'Weakness Pol.': 'Weakness Policy',
  'Corner. Mask': 'Cornerstone Mask',
  'Hearth. Mask': 'Hearthflame Mask',
  'Well. Mask': 'Wellspring Mask',
  Abomasnite: 'Abomasite',
};

export function normalizeCalcItem(item?: string): string | undefined {
  if (!item) return undefined;
  const trimmed = item.trim();
  if (!trimmed) return undefined;
  if (trimmed in RR41_ITEM_ALIASES) {
    return RR41_ITEM_ALIASES[trimmed];
  }
  return trimmed;
}

/**
 * Resolve o nome de ability compatível com o `@smogon/calc` (Gen 9),
 * tratando casos como `As One` (que precisa do cavalo no `@smogon/calc`)
 * e fallbacks de abilities customizadas do RR 4.1.
 */
export function resolveCalcAbility(species: string, ability: string): string | undefined {
  const trimmed = ability.trim();
  if (!trimmed) return undefined;

  if (trimmed === 'As One') {
    if (species.includes('Shadow')) return 'As One (Spectrier)';
    if (species.includes('Ice')) return 'As One (Glastrier)';
  }

  const custom = getCustomAbilityEffect(trimmed);
  if (custom?.calcFallbackAbility) {
    return custom.calcFallbackAbility;
  }

  return trimmed;
}

/**
 * Overrides representativos do Pokémon Radical Red 4.1.
 * Estrutura declarativa pensada para receber novos buffs/retypings do RR 4.1
 * sem tocar na UI ou no núcleo do @smogon/calc.
 */
export const RR41_SPECIES_OVERRIDES: Record<string, RR41SpeciesOverride> = {
  Luxray: {
    types: ['Electric', 'Dark'],
    baseStats: { spe: 80 },
    note: 'RR 4.1: Electric/Dark, Base Speed 80',
  },
  Electivire: {
    types: ['Electric', 'Fighting'],
    baseStats: { atk: 123, spe: 100 },
    note: 'RR 4.1: Electric/Fighting, Base Speed 100',
  },
  Golduck: {
    types: ['Water', 'Psychic'],
    baseStats: { spa: 105, spe: 95 },
    note: 'RR 4.1: Water/Psychic, Base SpA 105 / Spe 95',
  },
  Sunflora: {
    types: ['Grass', 'Fire'],
    baseStats: { hp: 95, spa: 135, spe: 55 },
    note: 'RR 4.1: Grass/Fire, Base SpA 135',
  },
  Samurott: {
    types: ['Water', 'Steel'],
    baseStats: { atk: 108, spe: 85 },
    note: 'RR 4.1: Water/Steel, Base Spe 85',
  },
  Rapidash: {
    types: ['Fire', 'Fairy'],
    note: 'RR 4.1: Fire/Fairy',
  },
  Mightyena: {
    baseStats: { atk: 105, spe: 85 },
    note: 'RR 4.1: Base Atk 105 / Spe 85',
  },
  Vikavolt: {
    baseStats: { spe: 65 },
    note: 'RR 4.1: Base Speed 65',
  },
  Arbok: {
    types: ['Poison', 'Dark'],
    baseStats: { hp: 75, atk: 105, spe: 90 },
    note: 'RR 4.1: Poison/Dark, buffed stats',
  },
  Ledian: {
    types: ['Bug', 'Fighting'],
    baseStats: { atk: 90, spe: 95 },
    note: 'RR 4.1: Bug/Fighting, Base Atk 90',
  },
};

/**
 * Abilities customizadas ou modificadas do Radical Red 4.1 que não existem
 * nativamente no @smogon/calc (Gen 9 vanilla).
 */
export const RR41_CUSTOM_ABILITIES: Record<string, RR41CustomAbilityEffect> = {
  'Feline Prowess': {
    damageMultiplier: { category: 'Special', factor: 2.0 },
    description: 'RR 4.1: Dobra o Special Attack efetivo (equivalente especial de Huge Power).',
  },
  'Sage Power': {
    damageMultiplier: { category: 'Special', factor: 1.5 },
    description: 'RR 4.1: 1.5x Special Attack (equivalente especial de Gorilla Tactics).',
  },
  'Bull Rush': {
    damageMultiplier: { category: 'Physical', factor: 1.2 },
    speedMultiplier: 1.5,
    description: 'RR 4.1: +20% Atk e +50% Speed no primeiro turno em campo.',
  },
  'Quill Rush': {
    damageMultiplier: { category: 'Physical', factor: 1.2 },
    speedMultiplier: 1.5,
    description: 'RR 4.1: +20% Atk e +50% Speed no primeiro turno em campo.',
  },
  'Fatal Precision': {
    calcFallbackAbility: 'Neuroforce',
    description: 'RR 4.1: Golpes super efetivos nunca erram e causam +20% de dano.',
  },
  'Bad Company': {
    calcFallbackAbility: 'Rock Head',
    description: 'RR 4.1: Impede recuo e quedas próprias de stats.',
  },
  Striker: {
    damageMultiplier: { category: 'Physical', moveNames: KICKING_MOVES, factor: 1.3 },
    description: 'RR 4.1: +30% de dano em golpes de chute.',
  },
  'ORAORAORAORA!': {
    damageMultiplier: { category: 'Physical', moveNames: PUNCHING_MOVES, factor: 1.5 },
    description: 'RR 4.1: Golpes de soco acertam 2x (2º hit com 50% de dano).',
  },
  'Blubber Defense': {
    calcFallbackAbility: 'Multiscale',
    description: 'RR 4.1: Reduz dano recebido pela metade com HP cheio (equivalente a Multiscale).',
  },
  'Primal Armor': {
    defenderSuperEffectiveMultiplier: 0.5,
    description: 'RR 4.1: Reduz dano super efetivo recebido em 50%.',
  },
  'Blazing Soul': {
    description: 'RR 4.1: Prioridade +1 em golpes Fire com HP cheio (equivalente Fire de Gale Wings).',
  },
  'Bone Zone': {
    description: 'RR 4.1: Golpes de osso ignoram imunidades e resistências.',
  },
  'Self Sufficient': {
    description: 'RR 4.1: Recupera 1/16 do HP máximo no fim de cada turno.',
  },
  'Cash Splash': {
    description: 'RR 4.1: Aumenta dinheiro ganho em batalha (sem efeito direto no dano).',
  },
  'Phoenix Down': {
    description: 'RR 4.1: Revive com 50% do HP uma vez por batalha ao ser nocauteado.',
  },
  'Parasitic Waste': {
    description: 'RR 4.1: Golpes que envenenam também curam 50% do dano causado.',
  },
};

export function getSpeciesOverride(species: string): RR41SpeciesOverride | undefined {
  return RR41_SPECIES_OVERRIDES[species];
}

export function getCustomAbilityEffect(ability: string): RR41CustomAbilityEffect | undefined {
  if (!ability) return undefined;
  return RR41_CUSTOM_ABILITIES[ability];
}

export function mergeBaseStats(
  original: StatsTable,
  partial?: Partial<StatsTable>,
): StatsTable {
  if (!partial) return { ...original };
  return {
    hp: partial.hp ?? original.hp,
    atk: partial.atk ?? original.atk,
    def: partial.def ?? original.def,
    spa: partial.spa ?? original.spa,
    spd: partial.spd ?? original.spd,
    spe: partial.spe ?? original.spe,
  };
}
