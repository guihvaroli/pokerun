import { describe, expect, it } from 'vitest';
import {
  createDefaultBoosts,
  createDefaultEvs,
  createDefaultFieldCondition,
  createDefaultIvs,
  type PokemonInstance,
} from '@pokerun/shared';
import { calculateOneVsOne } from '../damageEngine';
import { normalizeCalcItem, resolveCalcAbility } from '../rr41Overrides';
import { calculateEffectiveSpeed, compareSpeed } from '../speedEngine';

function makeMon(overrides: Partial<PokemonInstance> & { species: string }): PokemonInstance {
  return {
    id: `test-${overrides.species.toLowerCase()}`,
    species: overrides.species,
    level: overrides.level ?? 50,
    gender: 'N',
    ability: overrides.ability ?? '',
    item: overrides.item,
    nature: overrides.nature ?? 'Hardy',
    ivs: overrides.ivs ?? createDefaultIvs(),
    evs: overrides.evs ?? createDefaultEvs(),
    moves: overrides.moves ?? ['Tackle'],
    currentHp: overrides.currentHp ?? 200,
    maxHp: overrides.maxHp ?? 200,
    status: overrides.status ?? null,
    boosts: overrides.boosts ?? createDefaultBoosts(),
    rrFlags: { minimalGrindingMode: true },
  };
}

describe('rr41Overrides', () => {
  it('normalizes abbreviated and sentinel items', () => {
    expect(normalizeCalcItem('No Item')).toBeUndefined();
    expect(normalizeCalcItem('Weakness Pol.')).toBe('Weakness Policy');
    expect(normalizeCalcItem('Hearth. Mask')).toBe('Hearthflame Mask');
    expect(normalizeCalcItem('Abomasnite')).toBe('Abomasite');
    expect(normalizeCalcItem('Choice Scarf')).toBe('Choice Scarf');
  });

  it('resolves As One and custom ability fallbacks', () => {
    expect(resolveCalcAbility('Calyrex-Shadow', 'As One')).toBe('As One (Spectrier)');
    expect(resolveCalcAbility('Calyrex-Ice', 'As One')).toBe('As One (Glastrier)');
    expect(resolveCalcAbility('Wailord', 'Blubber Defense')).toBe('Multiscale');
  });
});

describe('damageEngine', () => {
  it('applies Striker 1.3x only to kicking moves and not all physical moves', () => {
    const field = createDefaultFieldCondition('Singles');
    const target = makeMon({ species: 'Snorlax', ability: 'Thick Fat' });

    const hitmonleeStriker = makeMon({
      species: 'Hitmonlee',
      ability: 'Striker',
      moves: ['High Jump Kick', 'Close Combat'],
    });
    const hitmonleeNoAbility = makeMon({
      species: 'Hitmonlee',
      ability: 'Limber',
      moves: ['High Jump Kick', 'Close Combat'],
    });

    const withStriker = calculateOneVsOne(hitmonleeStriker, target, field);
    const withoutStriker = calculateOneVsOne(hitmonleeNoAbility, target, field);

    // High Jump Kick deve ter +30% de dano
    expect(withStriker.playerMoves[0].maxDamage).toBeGreaterThan(
      withoutStriker.playerMoves[0].maxDamage,
    );
    // Close Combat NÃO é golpe de chute -> dano idêntico
    expect(withStriker.playerMoves[1].maxDamage).toBe(
      withoutStriker.playerMoves[1].maxDamage,
    );
  });

  it('applies Primal Armor 0.5x on super effective hits', () => {
    const field = createDefaultFieldCondition('Singles');
    const attacker = makeMon({
      species: 'Garchomp',
      nature: 'Jolly',
      moves: ['Earthquake'],
    });
    const dialgaPrimal = makeMon({
      species: 'Dialga-Origin',
      ability: 'Primal Armor',
      moves: ['Roar of Time'],
    });
    const dialgaPressure = makeMon({
      species: 'Dialga-Origin',
      ability: 'Pressure',
      moves: ['Roar of Time'],
    });

    const vsPrimal = calculateOneVsOne(attacker, dialgaPrimal, field);
    const vsPressure = calculateOneVsOne(attacker, dialgaPressure, field);

    expect(vsPrimal.playerMoves[0].maxDamage).toBe(
      Math.floor(vsPressure.playerMoves[0].maxDamage * 0.5),
    );
  });

  it('applies Critical Hit (1.5x and ignores Reflect)', () => {
    const field = createDefaultFieldCondition('Singles');
    field.sideConditions.boss.reflect = true;

    const attacker = makeMon({
      species: 'Garchomp',
      moves: ['Earthquake'],
    });
    const defender = makeMon({
      species: 'Tyranitar',
      moves: ['Crunch'],
    });

    const normal = calculateOneVsOne(attacker, defender, field);
    const crit = calculateOneVsOne(attacker, defender, field, { playerCrit: true });

    expect(crit.playerMoves[0].maxDamage).toBeGreaterThan(normal.playerMoves[0].maxDamage * 2);
  });

  it('swaps Nature Def/SpD correctly under Wonder Room', () => {
    const normalField = createDefaultFieldCondition('Singles');
    const wonderField = createDefaultFieldCondition('Singles');
    wonderField.pseudoWeather.wonderRoom = { active: true, isPermanent: true };

    const attacker = makeMon({ species: 'Alakazam', moves: ['Psychic'] });
    // Blissey Bold (+Def) tem Def baixíssima e SpD altíssima; em Wonder Room, Psychic bate na Def!
    const defender = makeMon({ species: 'Blissey', nature: 'Bold', moves: ['Soft-Boiled'] });

    const normal = calculateOneVsOne(attacker, defender, normalField);
    const wonder = calculateOneVsOne(attacker, defender, wonderField);

    expect(wonder.playerMoves[0].maxDamage).toBeGreaterThan(normal.playerMoves[0].maxDamage * 3);
  });
});

describe('speedEngine', () => {
  it('inverts turn order under Trick Room', () => {
    const field = createDefaultFieldCondition('Singles');
    const slow = makeMon({ species: 'Torkoal' });
    const fast = makeMon({ species: 'Dragapult' });

    expect(compareSpeed(slow, fast, field).relation).toBe('<');

    field.pseudoWeather.trickRoom = { active: true, isPermanent: true };
    expect(compareSpeed(slow, fast, field).relation).toBe('>');
  });

  it('applies Protosynthesis 1.5x Speed with Booster Energy when Spe is highest stat', () => {
    const field = createDefaultFieldCondition('Singles');
    const flutterNoItem = makeMon({
      species: 'Flutter Mane',
      ability: 'Protosynthesis',
      nature: 'Timid',
    });
    const flutterBooster = makeMon({
      species: 'Flutter Mane',
      ability: 'Protosynthesis',
      nature: 'Timid',
      item: 'Booster Energy',
    });

    const baseSpe = calculateEffectiveSpeed(flutterNoItem, field, 'boss');
    const boostedSpe = calculateEffectiveSpeed(flutterBooster, field, 'boss');

    expect(boostedSpe.effectiveSpeed).toBe(Math.floor(baseSpe.rawSpeed * 1.5));
    expect(boostedSpe.modifiers).toContain('Protosynthesis (1.5x)');
  });

  it('applies Unburden 2x when holding no item', () => {
    const field = createDefaultFieldCondition('Singles');
    const hawlucha = makeMon({
      species: 'Hawlucha',
      ability: 'Unburden',
      item: 'No Item',
    });

    const res = calculateEffectiveSpeed(hawlucha, field, 'boss');
    expect(res.effectiveSpeed).toBe(res.rawSpeed * 2);
    expect(res.modifiers).toContain('Unburden (2x)');
  });
});
