import { calculate, Field, Generations, Move, Pokemon, toID } from '@smogon/calc';
import type {
  HardcoreFieldCondition,
  PokemonInstance,
  SideConditionState,
  StatsTable,
} from '@pokerun/shared';
import {
  getCustomAbilityEffect,
  getSpeciesOverride,
  mergeBaseStats,
  normalizeCalcItem,
  resolveCalcAbility,
  type PokemonTypeName,
} from './rr41Overrides';
import { compareSpeed, type SpeedComparison, type SpeedRelation } from './speedEngine';

const gen9 = Generations.get(9);

export interface MoveCalcSummary {
  moveName: string;
  moveType: string;
  category: 'Physical' | 'Special' | 'Status';
  basePower: number;
  minDamage: number;
  maxDamage: number;
  minPercent: number;
  maxPercent: number;
  defenderCurrentHpPercent: number;
  /** Porcentagem de HP restante do defensor após o min roll (melhor cenário defensivo). */
  remainingHpAfterMinPct: number;
  /** Porcentagem de HP restante do defensor após o max roll (pior cenário defensivo). */
  remainingHpAfterMaxPct: number;
  koText: string;
  hitsToKo: number | null;
  ohkoChancePercent: number;
  isGuaranteedOhko: boolean;
  isOhkoRoll: boolean;
  isGuaranteed2Hko: boolean;
  appliedOverrides: string[];
  error?: string;
}

export interface OneVsOneMatchup {
  playerStats: StatsTable;
  bossStats: StatsTable;
  playerTypes: string[];
  bossTypes: string[];
  playerMaxHp: number;
  bossMaxHp: number;
  playerCurrentHp: number;
  bossCurrentHp: number;
  playerMoves: MoveCalcSummary[];
  bossMoves: MoveCalcSummary[];
  speed: SpeedComparison;
  playerOverrideNote?: string;
  bossOverrideNote?: string;
}

export interface MatrixCellSummary {
  playerMonId: string;
  bossMonId: string;
  bestOffense: MoveCalcSummary | null;
  worstThreat: MoveCalcSummary | null;
  speedRelation: SpeedRelation;
  trickRoomActive: boolean;
  playerEffectiveSpeed: number;
  bossEffectiveSpeed: number;
  /** Classificação tática da célula para colorização imediata na Matriz 6v6 */
  tacticalTier:
    | 'guaranteed-ohko-fast'
    | 'guaranteed-ohko-slow'
    | 'ohko-roll'
    | 'danger-ohko'
    | 'neutral';
}

function toCalcSide(
  side: SideConditionState,
  tailwindActive: boolean,
) {
  return {
    isSR: side.stealthRock,
    spikes: side.spikes,
    isReflect: side.reflect,
    isLightScreen: side.lightScreen,
    isAuroraVeil: side.auroraVeil,
    isTailwind: tailwindActive,
  };
}

function buildCalcField(
  field: HardcoreFieldCondition,
  attackerIsPlayer: boolean,
): Field {
  const playerTailwind =
    field.pseudoWeather.tailwind.active &&
    (field.pseudoWeather.tailwind.appliesTo === 'player' ||
      field.pseudoWeather.tailwind.appliesTo === 'both');
  const bossTailwind =
    field.pseudoWeather.tailwind.active &&
    (field.pseudoWeather.tailwind.appliesTo === 'boss' ||
      field.pseudoWeather.tailwind.appliesTo === 'both');

  const attackerSide = attackerIsPlayer
    ? toCalcSide(field.sideConditions.player, playerTailwind)
    : toCalcSide(field.sideConditions.boss, bossTailwind);

  const defenderSide = attackerIsPlayer
    ? toCalcSide(field.sideConditions.boss, bossTailwind)
    : toCalcSide(field.sideConditions.player, playerTailwind);

  return new Field({
    gameType: field.gameType,
    weather: field.weather.type === 'None' ? undefined : field.weather.type,
    terrain: field.terrain.type === 'None' ? undefined : field.terrain.type,
    isGravity: field.pseudoWeather.gravity.active,
    attackerSide,
    defenderSide,
  });
}

const WONDER_ROOM_NATURE_SWAP: Record<string, string> = {
  // +Def -> +SpD
  Bold: 'Calm',
  Impish: 'Careful',
  Relaxed: 'Sassy',
  Lax: 'Gentle',
  // +SpD -> +Def
  Calm: 'Bold',
  Careful: 'Impish',
  Sassy: 'Relaxed',
  Gentle: 'Lax',
  // -Def -> -SpD
  Lonely: 'Naughty',
  Mild: 'Rash',
  Hasty: 'Naive',
  // -SpD -> -Def
  Naughty: 'Lonely',
  Rash: 'Mild',
  Naive: 'Hasty',
};

function swapNatureForWonderRoom(nature: string): string {
  return WONDER_ROOM_NATURE_SWAP[nature] ?? nature;
}

function buildCalcPokemon(
  mon: PokemonInstance,
  swapDefForWonderRoom: boolean,
): { pokemon: Pokemon; appliedNotes: string[] } {
  const speciesOverride = getSpeciesOverride(mon.species);
  const customAbility = getCustomAbilityEffect(mon.ability);
  const appliedNotes: string[] = [];

  if (speciesOverride?.note) {
    appliedNotes.push(speciesOverride.note);
  }
  if (customAbility) {
    appliedNotes.push(`${mon.ability}: ${customAbility.description}`);
  }

  const effectiveAbility = resolveCalcAbility(mon.species, mon.ability);
  const effectiveItem = normalizeCalcItem(mon.item);
  const baseSpecie = gen9.species.get(toID(mon.species));
  const mergedBaseStats =
    speciesOverride?.baseStats && baseSpecie
      ? mergeBaseStats(baseSpecie.baseStats, speciesOverride.baseStats)
      : undefined;

  // Construção base primeiro para obter maxHP exato e baseStats reais
  const baseCalcMon = new Pokemon(gen9, mon.species, {
    level: mon.level,
    ability: effectiveAbility,
    item: effectiveItem,
    nature: mon.nature,
    ivs: mon.ivs,
    evs: mon.evs,
    boosts: { ...mon.boosts },
    status: mon.status ?? undefined,
    overrides: speciesOverride
      ? {
          ...(speciesOverride.types ? { types: speciesOverride.types } : {}),
          ...(mergedBaseStats ? { baseStats: mergedBaseStats } : {}),
        }
      : undefined,
  });

  // Preserva a porcentagem de HP real do PokemonInstance sobre o maxHP calculado pelo motor
  const hpRatio =
    mon.maxHp > 0 ? Math.max(0, Math.min(1, mon.currentHp / mon.maxHp)) : 1;
  const realMaxHp = baseCalcMon.maxHP();
  const realCurrentHp =
    mon.currentHp <= 0 ? 0 : Math.max(1, Math.round(realMaxHp * hpRatio));

  // Suporte explícito a Wonder Room: troca Def e SpD efetivos (incluindo Nature) no defensor
  if (swapDefForWonderRoom) {
    const swappedBase = {
      ...baseCalcMon.species.baseStats,
      def: baseCalcMon.species.baseStats.spd,
      spd: baseCalcMon.species.baseStats.def,
    };
    const swappedMon = new Pokemon(gen9, mon.species, {
      level: mon.level,
      ability: effectiveAbility,
      item: effectiveItem,
      nature: swapNatureForWonderRoom(mon.nature),
      ivs: { ...mon.ivs, def: mon.ivs.spd, spd: mon.ivs.def },
      evs: { ...mon.evs, def: mon.evs.spd, spd: mon.evs.def },
      boosts: { ...mon.boosts, def: mon.boosts.spd, spd: mon.boosts.def },
      status: mon.status ?? undefined,
      curHP: realCurrentHp,
      overrides: {
        types: speciesOverride?.types,
        baseStats: swappedBase,
      },
    });
    appliedNotes.push('Wonder Room ativo (Def/SpD trocados)');
    return { pokemon: swappedMon, appliedNotes };
  }

  baseCalcMon.originalCurHP = realCurrentHp;
  return { pokemon: baseCalcMon, appliedNotes };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function computeSingleMove(
  attackerMon: PokemonInstance,
  defenderMon: PokemonInstance,
  moveName: string,
  field: HardcoreFieldCondition,
  attackerIsPlayer: boolean,
  isCrit = false,
): MoveCalcSummary {
  const wonderRoom = field.pseudoWeather.wonderRoom.active;
  const { pokemon: attacker, appliedNotes: atkNotes } = buildCalcPokemon(
    attackerMon,
    false,
  );
  const { pokemon: defender, appliedNotes: defNotes } = buildCalcPokemon(
    defenderMon,
    wonderRoom,
  );

  const calcField = buildCalcField(field, attackerIsPlayer);
  const appliedOverrides = [...atkNotes, ...defNotes];

  const defenderMaxHp = Math.max(1, defender.maxHP());
  const defenderCurHp = Math.max(0, defender.curHP());
  const defenderCurrentHpPercent = round1((defenderCurHp / defenderMaxHp) * 100);

  let move: Move;
  try {
    move = new Move(gen9, moveName, isCrit ? { isCrit: true } : undefined);
  } catch {
    return {
      moveName,
      moveType: 'Normal',
      category: 'Status',
      basePower: 0,
      minDamage: 0,
      maxDamage: 0,
      minPercent: 0,
      maxPercent: 0,
      defenderCurrentHpPercent,
      remainingHpAfterMinPct: defenderCurrentHpPercent,
      remainingHpAfterMaxPct: defenderCurrentHpPercent,
      koText: 'Golpe não reconhecido',
      hitsToKo: null,
      ohkoChancePercent: 0,
      isGuaranteedOhko: false,
      isOhkoRoll: false,
      isGuaranteed2Hko: false,
      appliedOverrides,
      error: `Golpe "${moveName}" não encontrado no @smogon/calc`,
    };
  }

  if (move.category === 'Status') {
    return {
      moveName: move.name,
      moveType: move.type,
      category: 'Status',
      basePower: 0,
      minDamage: 0,
      maxDamage: 0,
      minPercent: 0,
      maxPercent: 0,
      defenderCurrentHpPercent,
      remainingHpAfterMinPct: defenderCurrentHpPercent,
      remainingHpAfterMaxPct: defenderCurrentHpPercent,
      koText: 'Status / Utility',
      hitsToKo: null,
      ohkoChancePercent: 0,
      isGuaranteedOhko: false,
      isOhkoRoll: false,
      isGuaranteed2Hko: false,
      appliedOverrides,
    };
  }

  try {
    const result = calculate(gen9, attacker, defender, move, calcField);
    let [minDmg, maxDmg] = result.range();

    // Extrai os 16 rolls reais do @smogon/calc para cálculo exato de chance de OHKO
    const rawDamage = result.damage;
    let rolls: number[] = Array.isArray(rawDamage)
      ? rawDamage.map((d) => (Array.isArray(d) ? d.reduce((a, b) => a + b, 0) : d))
      : [typeof rawDamage === 'number' ? rawDamage : minDmg];

    let totalCustomFactor = 1;

    // Aplica multiplicadores de abilities ofensivas exclusivas do RR 4.1
    const atkCustomAbility = getCustomAbilityEffect(attackerMon.ability);
    const customMult = atkCustomAbility?.damageMultiplier;
    if (customMult) {
      const catMatches =
        !customMult.category ||
        customMult.category === 'Any' ||
        customMult.category === move.category;
      const typeMatches =
        !customMult.moveTypes ||
        customMult.moveTypes.includes(move.type as PokemonTypeName);
      const moveMatches =
        !customMult.moveNames ||
        customMult.moveNames.includes(move.name.toLowerCase());

      if (catMatches && typeMatches && moveMatches) {
        totalCustomFactor *= customMult.factor;
      }
    }

    // Aplica multiplicadores de abilities defensivas exclusivas do RR 4.1 (ex: Primal Armor)
    const defCustomAbility = getCustomAbilityEffect(defenderMon.ability);
    if (defCustomAbility?.defenderSuperEffectiveMultiplier !== undefined) {
      const typeEntry = gen9.types.get(toID(move.type));
      if (typeEntry) {
        let effectiveness = 1;
        for (const defType of defender.types) {
          const eff = typeEntry.effectiveness[defType];
          if (typeof eff === 'number') {
            effectiveness *= eff;
          }
        }
        if (effectiveness > 1) {
          totalCustomFactor *= defCustomAbility.defenderSuperEffectiveMultiplier;
        }
      }
    }

    const usedCustomScale = totalCustomFactor !== 1;
    if (usedCustomScale) {
      rolls = rolls.map((r) => Math.floor(r * totalCustomFactor));
      minDmg = rolls.length > 0 ? Math.min(...rolls) : Math.floor(minDmg * totalCustomFactor);
      maxDmg = rolls.length > 0 ? Math.max(...rolls) : Math.floor(maxDmg * totalCustomFactor);
    }

    const minPercent = round1((minDmg / defenderMaxHp) * 100);
    const maxPercent = round1((maxDmg / defenderMaxHp) * 100);

    const remainingHpAfterMinPct = round1(
      Math.max(0, ((defenderCurHp - minDmg) / defenderMaxHp) * 100),
    );
    const remainingHpAfterMaxPct = round1(
      Math.max(0, ((defenderCurHp - maxDmg) / defenderMaxHp) * 100),
    );

    let koText = '—';
    let hitsToKo: number | null = null;
    let ohkoChancePercent = 0;

    if (maxDmg === 0) {
      koText = 'Imune / 0 dano';
    } else if (usedCustomScale) {
      // Cálculo exato de KO baseado nos 16 rolls reais ajustados pela ability customizada RR 4.1
      if (minDmg >= defenderCurHp) {
        koText = 'guaranteed OHKO';
        hitsToKo = 1;
        ohkoChancePercent = 100;
      } else if (maxDmg >= defenderCurHp) {
        const lethalCount = rolls.filter((r) => r >= defenderCurHp).length;
        ohkoChancePercent = round1((lethalCount / Math.max(1, rolls.length)) * 100);
        koText = `${ohkoChancePercent}% chance to OHKO`;
        hitsToKo = 1;
      } else if (minDmg * 2 >= defenderCurHp) {
        koText = 'guaranteed 2HKO';
        hitsToKo = 2;
      } else if (maxDmg * 2 >= defenderCurHp) {
        koText = 'possible 2HKO';
        hitsToKo = 2;
      } else if (minDmg * 3 >= defenderCurHp) {
        koText = 'guaranteed 3HKO';
        hitsToKo = 3;
      } else {
        const approxHits = Math.ceil(defenderCurHp / Math.max(1, minDmg));
        koText = `${approxHits}HKO`;
        hitsToKo = approxHits;
      }
    } else {
      try {
        const ko = result.kochance();
        if (ko && ko.n > 0) {
          hitsToKo = ko.n;
          koText = ko.text || `${ko.n}HKO`;
          if (ko.n === 1) {
            ohkoChancePercent =
              ko.chance !== undefined ? round1(ko.chance * 100) : 100;
          }
        }
      } catch {
        // Fallback determinístico caso kochance falhe em edge cases
        if (minDmg >= defenderCurHp) {
          koText = 'guaranteed OHKO';
          hitsToKo = 1;
          ohkoChancePercent = 100;
        } else if (maxDmg >= defenderCurHp) {
          koText = 'possible OHKO';
          hitsToKo = 1;
          ohkoChancePercent = 50;
        }
      }
    }

    const isGuaranteedOhko = defenderCurHp > 0 && minDmg >= defenderCurHp;
    const isOhkoRoll = !isGuaranteedOhko && defenderCurHp > 0 && maxDmg >= defenderCurHp;
    const isGuaranteed2Hko =
      !isGuaranteedOhko && defenderCurHp > 0 && minDmg * 2 >= defenderCurHp;

    return {
      moveName: move.name,
      moveType: move.type,
      category: move.category as 'Physical' | 'Special',
      basePower: move.bp,
      minDamage: minDmg,
      maxDamage: maxDmg,
      minPercent,
      maxPercent,
      defenderCurrentHpPercent,
      remainingHpAfterMinPct,
      remainingHpAfterMaxPct,
      koText,
      hitsToKo,
      ohkoChancePercent,
      isGuaranteedOhko,
      isOhkoRoll,
      isGuaranteed2Hko,
      appliedOverrides,
    };
  } catch (err) {
    return {
      moveName,
      moveType: move.type,
      category: move.category as 'Physical' | 'Special',
      basePower: move.bp,
      minDamage: 0,
      maxDamage: 0,
      minPercent: 0,
      maxPercent: 0,
      defenderCurrentHpPercent,
      remainingHpAfterMinPct: defenderCurrentHpPercent,
      remainingHpAfterMaxPct: defenderCurrentHpPercent,
      koText: 'Erro no cálculo',
      hitsToKo: null,
      ohkoChancePercent: 0,
      isGuaranteedOhko: false,
      isOhkoRoll: false,
      isGuaranteed2Hko: false,
      appliedOverrides,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function getRealMaxHp(mon: PokemonInstance): number {
  try {
    const { pokemon } = buildCalcPokemon(mon, false);
    return pokemon.maxHP();
  } catch {
    return Math.max(1, mon.maxHp);
  }
}

export interface OneVsOneOptions {
  playerCrit?: boolean;
  bossCrit?: boolean;
}

export function calculateOneVsOne(
  playerMon: PokemonInstance,
  bossMon: PokemonInstance,
  field: HardcoreFieldCondition,
  options: OneVsOneOptions = {},
): OneVsOneMatchup {
  const { pokemon: calcPlayer } = buildCalcPokemon(playerMon, false);
  const { pokemon: calcBoss } = buildCalcPokemon(bossMon, false);

  const playerMoves = playerMon.moves
    .slice(0, 4)
    .map((m) =>
      computeSingleMove(playerMon, bossMon, m, field, true, Boolean(options.playerCrit)),
    );
  const bossMoves = bossMon.moves
    .slice(0, 4)
    .map((m) =>
      computeSingleMove(bossMon, playerMon, m, field, false, Boolean(options.bossCrit)),
    );

  const speed = compareSpeed(playerMon, bossMon, field);

  return {
    playerStats: {
      hp: calcPlayer.maxHP(),
      atk: calcPlayer.rawStats.atk,
      def: calcPlayer.rawStats.def,
      spa: calcPlayer.rawStats.spa,
      spd: calcPlayer.rawStats.spd,
      spe: calcPlayer.rawStats.spe,
    },
    bossStats: {
      hp: calcBoss.maxHP(),
      atk: calcBoss.rawStats.atk,
      def: calcBoss.rawStats.def,
      spa: calcBoss.rawStats.spa,
      spd: calcBoss.rawStats.spd,
      spe: calcBoss.rawStats.spe,
    },
    playerTypes: [...calcPlayer.types],
    bossTypes: [...calcBoss.types],
    playerMaxHp: calcPlayer.maxHP(),
    bossMaxHp: calcBoss.maxHP(),
    playerCurrentHp: calcPlayer.curHP(),
    bossCurrentHp: calcBoss.curHP(),
    playerMoves,
    bossMoves,
    speed,
    playerOverrideNote: getSpeciesOverride(playerMon.species)?.note,
    bossOverrideNote: getSpeciesOverride(bossMon.species)?.note,
  };
}

function pickBestDamagingMove(moves: MoveCalcSummary[]): MoveCalcSummary | null {
  const damaging = moves.filter((m) => m.category !== 'Status');
  if (damaging.length === 0) return null;

  return damaging.reduce((best, curr) => {
    if (curr.maxPercent > best.maxPercent) return curr;
    if (curr.maxPercent === best.maxPercent && curr.minPercent > best.minPercent) {
      return curr;
    }
    return best;
  });
}

export function calculateMatrix6v6(
  playerParty: PokemonInstance[],
  bossTeam: PokemonInstance[],
  field: HardcoreFieldCondition,
): MatrixCellSummary[][] {
  return playerParty.map((playerMon) =>
    bossTeam.map((bossMon) => {
      const playerMoves = playerMon.moves
        .slice(0, 4)
        .map((m) => computeSingleMove(playerMon, bossMon, m, field, true));
      const bossMoves = bossMon.moves
        .slice(0, 4)
        .map((m) => computeSingleMove(bossMon, playerMon, m, field, false));

      const bestOffense = pickBestDamagingMove(playerMoves);
      const worstThreat = pickBestDamagingMove(bossMoves);
      const speed = compareSpeed(playerMon, bossMon, field);

      let tacticalTier: MatrixCellSummary['tacticalTier'] = 'neutral';
      const playerOhko = bestOffense?.isGuaranteedOhko ?? false;
      const playerOhkoRoll = bestOffense?.isOhkoRoll ?? false;
      const bossThreatOhko =
        (worstThreat?.isGuaranteedOhko ?? false) || (worstThreat?.isOhkoRoll ?? false);

      if (playerOhko && speed.relation === '>') {
        tacticalTier = 'guaranteed-ohko-fast';
      } else if (bossThreatOhko && speed.relation === '<') {
        tacticalTier = 'danger-ohko';
      } else if (playerOhko) {
        tacticalTier = 'guaranteed-ohko-slow';
      } else if (playerOhkoRoll) {
        tacticalTier = 'ohko-roll';
      } else if (bossThreatOhko) {
        tacticalTier = 'danger-ohko';
      }

      return {
        playerMonId: playerMon.id,
        bossMonId: bossMon.id,
        bestOffense,
        worstThreat,
        speedRelation: speed.relation,
        trickRoomActive: speed.trickRoomActive,
        playerEffectiveSpeed: speed.player.effectiveSpeed,
        bossEffectiveSpeed: speed.boss.effectiveSpeed,
        tacticalTier,
      };
    }),
  );
}
