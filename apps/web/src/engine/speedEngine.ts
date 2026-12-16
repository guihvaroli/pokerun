import { Generations, Pokemon, toID } from '@smogon/calc';
import type { HardcoreFieldCondition, PokemonInstance } from '@pokerun/shared';
import {
  getCustomAbilityEffect,
  getSpeciesOverride,
  mergeBaseStats,
  normalizeCalcItem,
} from './rr41Overrides';

const gen9 = Generations.get(9);

export type SpeedRelation = '>' | '<' | '=';

export interface SpeedBreakdown {
  rawSpeed: number;
  effectiveSpeed: number;
  modifiers: string[];
}

export interface SpeedComparison {
  player: SpeedBreakdown;
  boss: SpeedBreakdown;
  /**
   * Relação de ordem de ação real:
   * '>' = Jogador age primeiro
   * '<' = Boss age primeiro
   * '=' = Speed Tie
   * Já leva Trick Room em consideração!
   */
  relation: SpeedRelation;
  trickRoomActive: boolean;
}

const BOOST_STAGE_MULTIPLIERS: Record<number, number> = {
  [-6]: 2 / 8,
  [-5]: 2 / 7,
  [-4]: 2 / 6,
  [-3]: 2 / 5,
  [-2]: 2 / 4,
  [-1]: 2 / 3,
  [0]: 1,
  [1]: 3 / 2,
  [2]: 4 / 2,
  [3]: 5 / 2,
  [4]: 6 / 2,
  [5]: 7 / 2,
  [6]: 8 / 2,
};

function computeRawStats(mon: PokemonInstance): {
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
} {
  const override = getSpeciesOverride(mon.species);
  try {
    const baseSpecie = gen9.species.get(toID(mon.species));
    const mergedBaseStats =
      override?.baseStats && baseSpecie
        ? mergeBaseStats(baseSpecie.baseStats, override.baseStats)
        : undefined;

    const calcMon = new Pokemon(gen9, mon.species, {
      level: mon.level,
      nature: mon.nature,
      ivs: mon.ivs,
      evs: mon.evs,
      overrides: override
        ? {
            ...(override.types ? { types: override.types } : {}),
            ...(mergedBaseStats ? { baseStats: mergedBaseStats } : {}),
          }
        : undefined,
    });
    return {
      atk: calcMon.rawStats.atk,
      def: calcMon.rawStats.def,
      spa: calcMon.rawStats.spa,
      spd: calcMon.rawStats.spd,
      spe: calcMon.rawStats.spe,
    };
  } catch {
    // Fallback determinístico caso a espécie não exista na tabela padrão
    const baseSpe = override?.baseStats?.spe ?? 75;
    const spe =
      Math.floor(((2 * baseSpe + mon.ivs.spe + Math.floor(mon.evs.spe / 4)) * mon.level) / 100) + 5;
    return { atk: 100, def: 100, spa: 100, spd: 100, spe };
  }
}

function isSpeedHighestStat(stats: {
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}): boolean {
  // Em caso de empate, a ordem de prioridade oficial é Atk > Def > SpA > SpD > Spe,
  // então Spe só vence se for estritamente maior que todos os outros stats.
  return (
    stats.spe > stats.atk &&
    stats.spe > stats.def &&
    stats.spe > stats.spa &&
    stats.spe > stats.spd
  );
}

export function calculateEffectiveSpeed(
  mon: PokemonInstance,
  field: HardcoreFieldCondition,
  side: 'player' | 'boss',
): SpeedBreakdown {
  const rawStats = computeRawStats(mon);
  const rawSpeed = rawStats.spe;
  let speed = rawSpeed;
  const modifiers: string[] = [];
  const effectiveItem = normalizeCalcItem(mon.item);

  // 1. Stat boost stage (-6 a +6)
  const stage = mon.boosts.spe;
  if (stage !== 0) {
    const mult = BOOST_STAGE_MULTIPLIERS[stage] ?? 1;
    speed = Math.floor(speed * mult);
    modifiers.push(`${stage > 0 ? `+${stage}` : stage} Spe`);
  }

  // 2. Paralysis (Gen 7+: 0.5x, ignorado por Quick Feet)
  if (mon.status === 'par' && mon.ability !== 'Quick Feet') {
    speed = Math.floor(speed * 0.5);
    modifiers.push('PAR (0.5x)');
  } else if (mon.status !== null && mon.ability === 'Quick Feet') {
    speed = Math.floor(speed * 1.5);
    modifiers.push('Quick Feet (1.5x)');
  }

  // 3. Weather abilities
  const weather = field.weather.type;
  if (
    mon.ability === 'Swift Swim' &&
    (weather === 'Rain' || weather === 'Heavy Rain')
  ) {
    speed = Math.floor(speed * 2);
    modifiers.push('Swift Swim (2x)');
  } else if (
    mon.ability === 'Chlorophyll' &&
    (weather === 'Sun' || weather === 'Harsh Sunshine')
  ) {
    speed = Math.floor(speed * 2);
    modifiers.push('Chlorophyll (2x)');
  } else if (mon.ability === 'Sand Rush' && weather === 'Sand') {
    speed = Math.floor(speed * 2);
    modifiers.push('Sand Rush (2x)');
  } else if (mon.ability === 'Slush Rush' && weather === 'Snow') {
    speed = Math.floor(speed * 2);
    modifiers.push('Slush Rush (2x)');
  }

  // 4. Terrain, Paradox (Protosynthesis / Quark Drive) e Unburden
  if (mon.ability === 'Surge Surfer' && field.terrain.type === 'Electric') {
    speed = Math.floor(speed * 2);
    modifiers.push('Surge Surfer (2x)');
  }

  const protoActive =
    mon.ability === 'Protosynthesis' &&
    (weather === 'Sun' || weather === 'Harsh Sunshine' || effectiveItem === 'Booster Energy');
  const quarkActive =
    mon.ability === 'Quark Drive' &&
    (field.terrain.type === 'Electric' || effectiveItem === 'Booster Energy');

  if ((protoActive || quarkActive) && isSpeedHighestStat(rawStats)) {
    speed = Math.floor(speed * 1.5);
    modifiers.push(`${mon.ability} (1.5x)`);
  }

  if (mon.ability === 'Unburden' && !effectiveItem) {
    speed = Math.floor(speed * 2);
    modifiers.push('Unburden (2x)');
  }

  // 5. Custom RR 4.1 ability speed multiplier
  const customAbility = getCustomAbilityEffect(mon.ability);
  if (customAbility?.speedMultiplier && customAbility.speedMultiplier !== 1) {
    speed = Math.floor(speed * customAbility.speedMultiplier);
    modifiers.push(`${mon.ability} (${customAbility.speedMultiplier}x)`);
  }

  // 6. Items
  if (effectiveItem === 'Choice Scarf') {
    speed = Math.floor(speed * 1.5);
    modifiers.push('Choice Scarf (1.5x)');
  } else if (
    effectiveItem === 'Iron Ball' ||
    effectiveItem === 'Macho Brace' ||
    effectiveItem?.startsWith('Power ')
  ) {
    speed = Math.floor(speed * 0.5);
    modifiers.push(`${effectiveItem} (0.5x)`);
  } else if (effectiveItem === 'Quick Powder' && mon.species === 'Ditto') {
    speed = Math.floor(speed * 2);
    modifiers.push('Quick Powder (2x)');
  }

  // 7. Tailwind (respeitando lado configurado em pseudoWeather.tailwind)
  if (field.pseudoWeather.tailwind.active) {
    const applies =
      field.pseudoWeather.tailwind.appliesTo === 'both' ||
      field.pseudoWeather.tailwind.appliesTo === side;
    if (applies) {
      speed = Math.floor(speed * 2);
      modifiers.push('Tailwind (2x)');
    }
  }

  return {
    rawSpeed,
    effectiveSpeed: Math.max(1, speed),
    modifiers,
  };
}

export function compareSpeed(
  playerMon: PokemonInstance,
  bossMon: PokemonInstance,
  field: HardcoreFieldCondition,
): SpeedComparison {
  const player = calculateEffectiveSpeed(playerMon, field, 'player');
  const boss = calculateEffectiveSpeed(bossMon, field, 'boss');
  const trickRoomActive = field.pseudoWeather.trickRoom.active;

  let relation: SpeedRelation = '=';
  if (player.effectiveSpeed !== boss.effectiveSpeed) {
    const playerFasterNormally = player.effectiveSpeed > boss.effectiveSpeed;
    const playerActsFirst = trickRoomActive ? !playerFasterNormally : playerFasterNormally;
    relation = playerActsFirst ? '>' : '<';
  }

  return {
    player,
    boss,
    relation,
    trickRoomActive,
  };
}
