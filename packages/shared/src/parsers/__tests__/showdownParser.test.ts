import { describe, expect, it } from 'vitest';
import { formatShowdownTeam, parseShowdownTeam } from '../showdownParser.js';

describe('showdownParser', () => {
  it('parses a standard Showdown set with nickname, gender, item, ability, level, nature and moves', () => {
    const input = `
Sparky (Luxray) (M) @ Flame Orb
Ability: Guts
Level: 44
Jolly Nature
- Facade
- Wild Charge
- Crunch
- Volt Switch
`;
    const team = parseShowdownTeam(input);
    expect(team).toHaveLength(1);
    const mon = team[0];
    expect(mon.species).toBe('Luxray');
    expect(mon.nickname).toBe('Sparky');
    expect(mon.gender).toBe('M');
    expect(mon.item).toBe('Flame Orb');
    expect(mon.ability).toBe('Guts');
    expect(mon.level).toBe(44);
    expect(mon.nature).toBe('Jolly');
    expect(mon.moves).toEqual(['Facade', 'Wild Charge', 'Crunch', 'Volt Switch']);
    expect(mon.rrFlags.minimalGrindingMode).toBe(true);
  });

  it('respects maxCount for PC Box imports (more than 6 Pokémon)', () => {
    const blocks = Array.from({ length: 8 }, (_, i) => `Pikachu\nLevel: ${10 + i}\n- Thunderbolt`).join('\n\n');
    expect(parseShowdownTeam(blocks)).toHaveLength(6);
    expect(parseShowdownTeam(blocks, { maxCount: 20 })).toHaveLength(8);
  });

  it('parses explicit HP percentage and status', () => {
    const input = `
Garchomp @ Focus Sash
Ability: Rough Skin
Level: 50
Status: brn
HP: 50%
Jolly Nature
- Earthquake
`;
    const [mon] = parseShowdownTeam(input);
    expect(mon.status).toBe('brn');
    expect(mon.currentHp).toBe(Math.round(mon.maxHp * 0.5));
  });

  it('roundtrips team formatting cleanly', () => {
    const input = `
Dragapult @ Choice Specs
Ability: Infiltrator
Level: 85
Timid Nature
- Shadow Ball
- Draco Meteor
`;
    const parsed = parseShowdownTeam(input);
    const formatted = formatShowdownTeam(parsed);
    const reparsed = parseShowdownTeam(formatted);
    expect(reparsed[0].species).toBe('Dragapult');
    expect(reparsed[0].item).toBe('Choice Specs');
    expect(reparsed[0].nature).toBe('Timid');
    expect(reparsed[0].moves).toEqual(['Shadow Ball', 'Draco Meteor']);
  });
});
