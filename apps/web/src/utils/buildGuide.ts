import { Generations } from '@smogon/calc';
import type { StatsTable } from '@pokerun/shared';
import { getSpeciesOverride, mergeBaseStats } from '../engine/rr41Overrides';
import type { LanguageCode } from '../i18n/translations';
import { getNatureTooltip, normalizeDexId } from './dexTooltips';

const GEN9 = Generations.get(9);

export interface CompactRoleSet {
  /** Role name (e.g., "Setup Sweeper", "Wallbreaker") */
  r: string;
  /** Preferred abilities */
  a?: string[];
  /** Preferred items */
  i?: string[];
  /** Preferred moves */
  m: string[];
}

export interface PokemonBuildsBundle {
  sets: Record<string, CompactRoleSet[]>;
  evos: Record<string, string[]>;
  megas: Record<string, string[]>;
  rrAbilities: Record<string, string[]>;
}

let cachedBuilds: PokemonBuildsBundle | null = null;
let loadingBuildsPromise: Promise<PokemonBuildsBundle> | null = null;

export async function loadPokemonBuildsData(): Promise<PokemonBuildsBundle> {
  if (cachedBuilds) return cachedBuilds;
  if (!loadingBuildsPromise) {
    loadingBuildsPromise = import('../data/pokemonBuilds.json').then((mod) => {
      cachedBuilds = (mod.default ?? mod) as PokemonBuildsBundle;
      return cachedBuilds;
    });
  }
  return loadingBuildsPromise;
}

export function getCachedPokemonBuildsData(): PokemonBuildsBundle | null {
  return cachedBuilds;
}

/**
 * Golpes banidos para o jogador no Hardcore Mode do Pokémon Radical Red 4.1
 * (setup de stats, entry hazards do jogador, clima manual, controle de speed e cheese).
 */
export const RR41_HARDCORE_BANNED_MOVES = new Set<string>([
  // Setup de stats
  'swordsdance',
  'dragondance',
  'nastyplot',
  'quiverdance',
  'shellsmash',
  'shiftgear',
  'coil',
  'bulkup',
  'calmmind',
  'bellydrum',
  'victorydance',
  'tidyup',
  'tailglow',
  'geomancy',
  'agility',
  'rockpolish',
  'autotomize',
  'irondefense',
  'amnesia',
  'acidarmor',
  'cottonguard',
  'cosmicpower',
  'stockpile',
  'workup',
  'growth',
  'honeclaws',
  'curse',
  'clangoroussoul',
  'noretreat',
  'filletaway',
  'batonpass',
  'acupressure',
  'minimize',
  'doubleteam',
  // Entry hazards do jogador
  'stealthrock',
  'spikes',
  'toxicspikes',
  'stickyweb',
  'ceaselessedge',
  'stoneaxe',
  // Clima / Speed control / Telas manuais
  'sunnyday',
  'raindance',
  'sandstorm',
  'snowscape',
  'hail',
  'trickroom',
  'tailwind',
  // Cheese / bloqueios clássicos do Hardcore
  'encore',
  'destinybond',
  'perishsong',
]);

export function isHardcoreBannedMove(moveName: string): boolean {
  return RR41_HARDCORE_BANNED_MOVES.has(normalizeDexId(moveName));
}

export type BuildRoleKey =
  | 'physicalSweeper'
  | 'bulkyPhysical'
  | 'specialSweeper'
  | 'bulkySpecial'
  | 'mixedAttacker'
  | 'physicalWall'
  | 'specialWall'
  | 'balanced';

export type CurrentNatureVerdict = 'optimal' | 'acceptable' | 'neutral' | 'suboptimal';

export interface RecommendedNatureEntry {
  name: string;
  summary: string;
  isCurrent: boolean;
}

export interface RecommendedAbilityEntry {
  name: string;
  recommended: boolean;
  isCurrent: boolean;
}

export interface RecommendedMoveEntry {
  name: string;
  hardcoreBanned: boolean;
}

export interface RecommendedRoleBuild {
  roleName: string;
  abilities: string[];
  items: string[];
  moves: RecommendedMoveEntry[];
}

export interface PokemonBuildGuide {
  species: string;
  types: string[];
  baseStats: StatsTable;
  bst: number;
  isNfe: boolean;
  rr41Note?: string;
  roleKey: BuildRoleKey;
  recommendedNatures: RecommendedNatureEntry[];
  currentNatureVerdict: CurrentNatureVerdict | null;
  evSpreadSuggestion: string | null;
  abilities: RecommendedAbilityEntry[];
  items: string[];
  roleSets: RecommendedRoleBuild[];
  finalEvos: string[];
  megaForms: string[];
}

const NEUTRAL_NATURES = new Set(['hardy', 'docile', 'serious', 'bashful', 'quirky']);

function classifyRole(stats: StatsTable): {
  roleKey: BuildRoleKey;
  natures: string[];
  evSpread: string;
  primaryStat: keyof StatsTable;
  fallbackItems: string[];
} {
  const { atk, def, spa, spd, spe } = stats;
  const maxOff = Math.max(atk, spa);
  const maxDef = Math.max(def, spd);

  // Wall defensiva se defesa supera claramente o ataque
  if (maxDef >= maxOff + 20 && maxOff < 95) {
    if (def >= spd) {
      return {
        roleKey: 'physicalWall',
        natures: atk >= spa ? ['Impish', 'Relaxed'] : ['Bold', 'Relaxed'],
        evSpread: '252 HP / 252 Def / 4 SpD',
        primaryStat: 'def',
        fallbackItems: ['Leftovers', 'Heavy-Duty Boots', 'Rocky Helmet'],
      };
    }
    return {
      roleKey: 'specialWall',
      natures: atk >= spa ? ['Careful', 'Sassy'] : ['Calm', 'Sassy'],
      evSpread: '252 HP / 252 SpD / 4 Def',
      primaryStat: 'spd',
      fallbackItems: ['Leftovers', 'Heavy-Duty Boots', 'Assault Vest'],
    };
  }

  // Atacante físico
  if (atk >= spa + 15) {
    if (spe >= 80) {
      return {
        roleKey: 'physicalSweeper',
        natures: ['Jolly', 'Adamant'],
        evSpread: '252 Atk / 4 SpD / 252 Spe',
        primaryStat: 'atk',
        fallbackItems: ['Life Orb', 'Choice Band', 'Choice Scarf', 'Focus Sash'],
      };
    }
    return {
      roleKey: 'bulkyPhysical',
      natures: spe <= 50 ? ['Adamant', 'Brave'] : ['Adamant', 'Jolly'],
      evSpread: '252 HP / 252 Atk / 4 SpD',
      primaryStat: 'atk',
      fallbackItems: ['Choice Band', 'Life Orb', 'Assault Vest', 'Leftovers'],
    };
  }

  // Atacante especial
  if (spa >= atk + 15) {
    if (spe >= 80) {
      return {
        roleKey: 'specialSweeper',
        natures: ['Timid', 'Modest'],
        evSpread: '252 SpA / 4 SpD / 252 Spe',
        primaryStat: 'spa',
        fallbackItems: ['Life Orb', 'Choice Specs', 'Choice Scarf', 'Focus Sash'],
      };
    }
    return {
      roleKey: 'bulkySpecial',
      natures: spe <= 50 ? ['Modest', 'Quiet'] : ['Modest', 'Timid'],
      evSpread: '252 HP / 252 SpA / 4 SpD',
      primaryStat: 'spa',
      fallbackItems: ['Choice Specs', 'Life Orb', 'Leftovers', 'Heavy-Duty Boots'],
    };
  }

  // Misto ofensivo
  if (maxOff >= 85) {
    return {
      roleKey: 'mixedAttacker',
      natures: spe >= 80 ? ['Naive', 'Hasty', 'Jolly', 'Timid'] : ['Adamant', 'Modest', 'Quiet'],
      evSpread: atk >= spa ? '252 Atk / 4 SpA / 252 Spe' : '4 Atk / 252 SpA / 252 Spe',
      primaryStat: atk >= spa ? 'atk' : 'spa',
      fallbackItems: ['Life Orb', 'Expert Belt', 'Choice Scarf', 'Heavy-Duty Boots'],
    };
  }

  // Equilibrado / início de jogo
  return {
    roleKey: 'balanced',
    natures: atk >= spa ? ['Jolly', 'Adamant'] : ['Timid', 'Modest'],
    evSpread: atk >= spa ? '252 Atk / 4 SpD / 252 Spe' : '252 SpA / 4 SpD / 252 Spe',
    primaryStat: atk >= spa ? 'atk' : 'spa',
    fallbackItems: ['Leftovers', 'Life Orb', 'Sitrus Berry'],
  };
}

function evaluateCurrentNature(
  currentNature: string | undefined,
  recommendedNames: string[],
  primaryStat: keyof StatsTable,
): CurrentNatureVerdict | null {
  if (!currentNature) return null;
  const norm = normalizeDexId(currentNature);
  if (recommendedNames.some((n) => normalizeDexId(n) === norm)) {
    return 'optimal';
  }
  if (NEUTRAL_NATURES.has(norm)) {
    return 'neutral';
  }
  const nat = GEN9.natures.get(norm as Parameters<typeof GEN9.natures.get>[0]);
  if (nat?.minus === primaryStat) {
    return 'suboptimal';
  }
  return 'acceptable';
}

export function buildPokemonGuide(params: {
  species: string;
  lang: LanguageCode;
  buildsData: PokemonBuildsBundle | null;
  hardcoreMode: boolean;
  minimalGrindingMode: boolean;
  /** Nature/Ability do Pokémon real do usuário (apenas quando inspecionando a própria espécie) */
  currentNature?: string;
  currentAbility?: string;
}): PokemonBuildGuide {
  const {
    species,
    lang,
    buildsData,
    hardcoreMode,
    minimalGrindingMode,
    currentNature,
    currentAbility,
  } = params;

  const id = normalizeDexId(species);
  const spec = GEN9.species.get(id as Parameters<typeof GEN9.species.get>[0]);
  const rrOverride = getSpeciesOverride(species);

  const fallbackStats: StatsTable = { hp: 70, atk: 70, def: 70, spa: 70, spd: 70, spe: 70 };
  const baseStats = mergeBaseStats(spec?.baseStats ?? fallbackStats, rrOverride?.baseStats);
  const bst =
    baseStats.hp +
    baseStats.atk +
    baseStats.def +
    baseStats.spa +
    baseStats.spd +
    baseStats.spe;
  const types = rrOverride?.types
    ? [...rrOverride.types]
    : spec?.types
      ? [...spec.types]
      : ['Normal'];
  const isNfe = Boolean(spec?.nfe || (buildsData?.evos[id]?.length ?? 0) > 0);

  const roleInfo = classifyRole(baseStats);

  const recommendedNatures: RecommendedNatureEntry[] = roleInfo.natures.map((name) => ({
    name,
    summary: getNatureTooltip(name, lang) ?? '',
    isCurrent: currentNature ? normalizeDexId(currentNature) === normalizeDexId(name) : false,
  }));

  const currentNatureVerdict = evaluateCurrentNature(
    currentNature,
    roleInfo.natures,
    roleInfo.primaryStat,
  );

  // Sets competitivos (Showdown Randbats)
  const rawSets = buildsData?.sets[id] ?? [];
  const roleSets: RecommendedRoleBuild[] = rawSets.map((s) => ({
    roleName: s.r,
    abilities: s.a ?? [],
    items: s.i ?? [],
    moves: s.m.map((mv) => ({
      name: mv,
      hardcoreBanned: hardcoreMode && isHardcoreBannedMove(mv),
    })),
  }));

  // Abilities reais do Radical Red 4.1 + destaque das recomendadas nos sets
  const setPreferredAbilities = new Set(
    roleSets.flatMap((s) => s.abilities).map((a) => normalizeDexId(a)),
  );
  const rrAbilityNames = buildsData?.rrAbilities[id] ?? [];
  const baseAbilityNames =
    rrAbilityNames.length > 0
      ? rrAbilityNames
      : spec?.abilities
        ? (Object.values(spec.abilities) as Array<string | undefined>).filter(
            (a): a is string => Boolean(a),
          )
        : [];
  const mergedAbilities = [...new Set([...baseAbilityNames, ...roleSets.flatMap((s) => s.abilities)])];

  const abilities: RecommendedAbilityEntry[] = mergedAbilities.map((name) => ({
    name,
    recommended: setPreferredAbilities.has(normalizeDexId(name)),
    isCurrent: currentAbility ? normalizeDexId(currentAbility) === normalizeDexId(name) : false,
  }));

  // Itens sugeridos (Eviolite em destaque para pré-evoluções + itens dos sets ou fallback por papel)
  const setItems = [...new Set(roleSets.flatMap((s) => s.items))];
  const rawItems = setItems.length > 0 ? setItems : roleInfo.fallbackItems;
  const items =
    isNfe && !rawItems.some((it) => normalizeDexId(it) === 'eviolite')
      ? ['Eviolite', ...rawItems].slice(0, 6)
      : rawItems.slice(0, 6);

  const finalEvos = buildsData?.evos[id] ?? [];
  const megaForms = buildsData?.megas[id] ?? [];

  return {
    species,
    types,
    baseStats,
    bst,
    isNfe,
    rr41Note: rrOverride?.note,
    roleKey: roleInfo.roleKey,
    recommendedNatures,
    currentNatureVerdict,
    evSpreadSuggestion: minimalGrindingMode ? null : roleInfo.evSpread,
    abilities,
    items,
    roleSets,
    finalEvos,
    megaForms,
  };
}
