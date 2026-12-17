import { describe, expect, it } from 'vitest';
import {
  buildPokemonGuide,
  getAvailableMovesForProgression,
  isHardcoreBannedMove,
  loadPokemonBuildsData,
  loadPokemonLearnsetsData,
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

  it('filters level-up moves by Level Cap and TMs by Radical Red 4.1 progression stage', async () => {
    const learnsetsData = await loadPokemonLearnsetsData();

    // Torchic no início do jogo (Cap 15, Pré-Brock): só golpes <= Lv.15 e TMs stage 0
    const earlyTorchic = getAvailableMovesForProgression({
      species: 'Torchic',
      baseStats: { hp: 45, atk: 60, def: 40, spa: 70, spd: 50, spe: 45 },
      types: ['Fire'],
      maxLevel: 15,
      levelCap: 15,
      hardcoreMode: true,
      learnsetsData,
    });

    expect(earlyTorchic.levelUpMoves.length).toBeGreaterThan(0);
    expect(earlyTorchic.levelUpMoves.every((m) => (m.learnedAtLevel ?? 0) <= 15)).toBe(true);
    // No Radical Red 4.1, Torchic aprende Incinerate no Lv.10 (não Flame Charge de SV)
    expect(earlyTorchic.levelUpMoves.some((m) => m.name === 'Incinerate')).toBe(true);
    expect(earlyTorchic.levelUpMoves.some((m) => m.name === 'Flame Charge')).toBe(false);
    // Flamethrower (Celadon, stage 3) NÃO pode aparecer em Cap 15 (Pré-Brock)
    expect(earlyTorchic.availableTms.some((m) => m.name === 'Flamethrower')).toBe(false);

    // Em Celadon (Cap 44, stage 3), Flamethrower já está liberado!
    const midTorchic = getAvailableMovesForProgression({
      species: 'Torchic',
      baseStats: { hp: 45, atk: 60, def: 40, spa: 70, spd: 50, spe: 45 },
      types: ['Fire'],
      maxLevel: 44,
      levelCap: 44,
      hardcoreMode: true,
      learnsetsData,
    });
    expect(midTorchic.availableTms.length).toBeGreaterThan(earlyTorchic.availableTms.length);
  });
});
