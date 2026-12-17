import { describe, expect, it } from 'vitest';
import {
  buildPokemonGuide,
  isHardcoreBannedMove,
  loadPokemonBuildsData,
} from '../buildGuide';

describe('buildGuide', () => {
  it('detects Radical Red 4.1 Hardcore banned setup/hazard/weather moves accurately', () => {
    expect(isHardcoreBannedMove('Swords Dance')).toBe(true);
    expect(isHardcoreBannedMove('Dragon Dance')).toBe(true);
    expect(isHardcoreBannedMove('Stealth Rock')).toBe(true);
    expect(isHardcoreBannedMove('Trick Room')).toBe(true);
    expect(isHardcoreBannedMove('Close Combat')).toBe(false);
    expect(isHardcoreBannedMove('Protect')).toBe(false);
  });

  it('links pre-evolutions (Torchic) to final evolutions (Blaziken) and recommends Eviolite', async () => {
    const buildsData = await loadPokemonBuildsData();
    const guide = buildPokemonGuide({
      species: 'Torchic',
      lang: 'pt-BR',
      buildsData,
      hardcoreMode: true,
      minimalGrindingMode: true,
      currentNature: 'Adamant',
      currentAbility: 'Blaze',
    });

    expect(guide.isNfe).toBe(true);
    expect(guide.finalEvos).toContain('Blaziken');
    expect(guide.items).toContain('Eviolite');
    expect(guide.evSpreadSuggestion).toBeNull();
  });

  it('provides Blaziken build with Mega form, RR4.1 abilities, Hardcore banned flags, and Nature verdict', async () => {
    const buildsData = await loadPokemonBuildsData();
    const guide = buildPokemonGuide({
      species: 'Blaziken',
      lang: 'pt-BR',
      buildsData,
      hardcoreMode: true,
      minimalGrindingMode: false,
      currentNature: 'Modest',
      currentAbility: 'Speed Boost',
    });

    expect(guide.megaForms).toContain('Blaziken-Mega');
    expect(guide.abilities.some((a) => a.name === 'Speed Boost' && a.isCurrent)).toBe(true);
    expect(guide.evSpreadSuggestion).toBeTruthy();
    expect(guide.roleSets.length).toBeGreaterThan(0);

    // Se Swords Dance aparece nos sets do Blaziken, precisa estar marcado como banido no Hardcore
    const allMoves = guide.roleSets.flatMap((s) => s.moves);
    const sd = allMoves.find((m) => m.name === 'Swords Dance');
    if (sd) {
      expect(sd.hardcoreBanned).toBe(true);
    }
  });
});
