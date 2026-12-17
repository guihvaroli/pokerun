import { describe, expect, it } from 'vitest';
import {
  getAbilityTooltip,
  getItemTooltip,
  getMoveTooltip,
  getNatureTooltip,
  loadDexDescriptions,
} from '../dexTooltips';

describe('dexTooltips', () => {
  it('formats Nature stat modifiers in all supported languages', () => {
    expect(getNatureTooltip('Adamant', 'en')).toBe('+10% Attack · -10% Sp. Atk');
    expect(getNatureTooltip('Adamant', 'pt-BR')).toBe('+10% Ataque · -10% Atq. Esp.');
    expect(getNatureTooltip('Adamant', 'ja')).toBe('+10% 攻撃 · -10% 特攻');
    expect(getNatureTooltip('Hardy', 'pt-BR')).toContain('neutra');
  });

  it('loads lazy dex descriptions for standard and Radical Red 4.1 abilities, items, and moves', async () => {
    const bundle = await loadDexDescriptions();

    expect(getAbilityTooltip('Early Bird', 'pt-BR', bundle)).toContain('sono');
    expect(getAbilityTooltip('Feline Prowess', 'pt-BR', bundle)).toContain('Ataque Especial');
    expect(getAbilityTooltip('Feline Prowess', 'en', bundle)).toContain('Special Attack');

    expect(getItemTooltip('Oran Berry', 'pt-BR', bundle)).toContain('10 HP');
    expect(getItemTooltip('Choice Scarf', 'en', bundle)).toContain('Speed');

    const flareBlitz = getMoveTooltip('Flare Blitz', 'pt-BR', bundle);
    expect(flareBlitz.metaLine).toContain('Físico');
    expect(flareBlitz.metaLine).toContain('Poder 120');
    expect(flareBlitz.description).toBeTruthy();
  });
});
