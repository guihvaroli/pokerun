import { Generations } from '@smogon/calc';
import type { StatsTable } from '@pokerun/shared';
import {
  resolveProgressionStage,
  RR41_TM_BY_NAME,
} from '../data/rr41Tms';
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

export interface CompactLearnset {
  /** Level-up moves: [moveName, level][] */
  l: Array<[string, number]>;
  /** TM moves available in Radical Red 4.1 */
  t: string[];
}

export type PokemonLearnsetsBundle = Record<string, CompactLearnset>;

let cachedLearnsets: PokemonLearnsetsBundle | null = null;
let loadingLearnsetsPromise: Promise<PokemonLearnsetsBundle> | null = null;

export async function loadPokemonLearnsetsData(): Promise<PokemonLearnsetsBundle> {
  if (cachedLearnsets) return cachedLearnsets;
  if (!loadingLearnsetsPromise) {
    loadingLearnsetsPromise = import('../data/pokemonLearnsets.json').then((mod) => {
      cachedLearnsets = (mod.default ?? mod) as unknown as PokemonLearnsetsBundle;
      return cachedLearnsets;
    });
  }
  return loadingLearnsetsPromise;
}

export function getCachedPokemonLearnsetsData(): PokemonLearnsetsBundle | null {
  return cachedLearnsets;
}

export interface ProgressionMoveEntry {
  name: string;
  source: 'level' | 'tm';
  learnedAtLevel?: number;
  tmLocation?: string;
  hardcoreBanned: boolean;
}

const HIGH_VALUE_STATUS_MOVES = new Set([
  'protect', 'willowisp', 'thunderwave', 'toxic', 'roost', 'recover',
  'softboiled', 'slackoff', 'synthesis', 'moonlight', 'morningsun',
  'taunt', 'defog', 'substitute', 'swordsdance', 'dragondance', 'nastyplot',
  'calmmind', 'bulkup', 'quiverdance', 'shellsmash', 'stealthrock', 'spikes',
  'toxicspikes', 'stickyweb', 'trickroom', 'tailwind', 'encore', 'spore',
  'sleeppowder', 'yawn', 'leechseed', 'reflect', 'lightscreen', 'auroraveil',
]);

function scoreMoveForBuild(
  moveName: string,
  baseStats: StatsTable,
  types: string[],
  hardcoreMode: boolean,
): number {
  const id = normalizeDexId(moveName);
  const mv = GEN9.moves.get(id as Parameters<typeof GEN9.moves.get>[0]);
  if (!mv) return 10;

  const banned = hardcoreMode && isHardcoreBannedMove(moveName);
  let score = 0;

  if (mv.category === 'Status') {
    score = HIGH_VALUE_STATUS_MOVES.has(id) ? 92 : 12;
  } else {
    let bp = mv.basePower || 50;
    if (mv.multihit) {
      bp = bp * 2.4;
    }
    const isStab = types.includes(mv.type);
    score = bp * (isStab ? 1.45 : 1.0);

    const isPhys = mv.category === 'Physical';
    if (isPhys && baseStats.atk >= baseStats.spa) {
      score *= 1.25;
    } else if (!isPhys && baseStats.spa >= baseStats.atk) {
      score *= 1.25;
    } else if (Math.abs(baseStats.atk - baseStats.spa) >= 25) {
      score *= 0.55;
    }

    if (mv.priority && mv.priority > 0) {
      score += 28;
    }
    // Pivot moves são muito valiosos em Nuzlocke/Hardcore
    if (id === 'uturn' || id === 'voltswitch' || id === 'flipturn' || id === 'partingshot') {
      score += 35;
    }
  }

  // Mantém golpes banidos visíveis, mas prioriza golpes legais no Hardcore
  if (banned) {
    score *= 0.5;
  }

  return score;
}

/**
 * Retorna os melhores golpes disponíveis AGORA para o Pokémon:
 * - Golpes naturais por Level-Up até `max(currentLevel, levelCap)`
 * - TMs do Radical Red 4.1 já desbloqueados no estágio atual (`levelCap`)
 */
export function getAvailableMovesForProgression(params: {
  species: string;
  baseStats: StatsTable;
  types: string[];
  maxLevel: number;
  levelCap: number;
  hardcoreMode: boolean;
  learnsetsData: PokemonLearnsetsBundle | null;
}): {
  levelUpMoves: ProgressionMoveEntry[];
  availableTms: ProgressionMoveEntry[];
} {
  const { species, baseStats, types, maxLevel, levelCap, hardcoreMode, learnsetsData } = params;
  if (!learnsetsData) {
    return { levelUpMoves: [], availableTms: [] };
  }

  const entry = learnsetsData[normalizeDexId(species)];
  if (!entry) {
    return { levelUpMoves: [], availableTms: [] };
  }

  const stage = resolveProgressionStage(levelCap);
  const seenLevelMoves = new Set<string>();

  const levelCandidates: Array<ProgressionMoveEntry & { _score: number }> = [];
  for (const [mvName, lvl] of entry.l) {
    if (lvl > maxLevel) continue;
    const key = mvName.toLowerCase();
    if (seenLevelMoves.has(key)) continue;
    seenLevelMoves.add(key);
    levelCandidates.push({
      name: mvName,
      source: 'level',
      learnedAtLevel: lvl,
      hardcoreBanned: hardcoreMode && isHardcoreBannedMove(mvName),
      _score: scoreMoveForBuild(mvName, baseStats, types, hardcoreMode),
    });
  }

  levelCandidates.sort((a, b) => b._score - a._score);
  const levelUpMoves: ProgressionMoveEntry[] = levelCandidates
    .slice(0, 8)
    .map(({ _score: _, ...rest }) => rest);

  const tmCandidates: Array<ProgressionMoveEntry & { _score: number }> = [];
  for (const mvName of entry.t) {
    const key = mvName.toLowerCase();
    if (seenLevelMoves.has(key)) continue;
    const tmInfo = RR41_TM_BY_NAME.get(key);
    if (!tmInfo || tmInfo.stage > stage) continue;
    tmCandidates.push({
      name: mvName,
      source: 'tm',
      tmLocation: tmInfo.location,
      hardcoreBanned: hardcoreMode && isHardcoreBannedMove(mvName),
      _score: scoreMoveForBuild(mvName, baseStats, types, hardcoreMode),
    });
  }

  tmCandidates.sort((a, b) => b._score - a._score);
  const availableTms: ProgressionMoveEntry[] = tmCandidates
    .slice(0, 8)
    .map(({ _score: _, ...rest }) => rest);

  return { levelUpMoves, availableTms };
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
