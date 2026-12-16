import type { RomProfile } from '@pokerun/shared';

export const ROM_PROFILES: RomProfile[] = [
  {
    id: 'radical-red-4.1',
    name: 'Pokémon Radical Red 4.1',
    shortName: 'Radical Red 4.1',
    baseGame: 'FireRed',
    status: 'available',
    headerTitlePattern: 'POKEMON FIRE',
    hasHardcoreMode: true,
    hasNormalMode: true,
    memoryOffsets: {
      partyCount: 0x02024029,
      partyBase: 0x02024284,
      partyMonSize: 100,
      enemyCount: 0x0202402a,
      enemyBase: 0x0202402c,
      battleTypeFlags: 0x02022b4c,
      saveBlock1Ptr: 0x03005008,
    },
    description:
      'Suporte completo para Hardcore Mode e Normal Mode, leitura de RAM ao vivo, PC Box e Nuzlocke Tracker.',
  },
  {
    id: 'emerald-imperium',
    name: 'Pokémon Emerald Imperium',
    shortName: 'Emerald Imperium',
    baseGame: 'Emerald',
    status: 'coming-soon',
    hasHardcoreMode: true,
    hasNormalMode: true,
    description:
      'Suporte planejado para treinadores, overrides de Gen 9 e leitura de RAM baseada em pokeemerald-expansion.',
  },
  {
    id: 'run-and-bun',
    name: 'Pokémon Run & Bun',
    shortName: 'Run & Bun',
    baseGame: 'Emerald',
    status: 'coming-soon',
    hasHardcoreMode: true,
    hasNormalMode: false,
    description:
      'Suporte planejado para todos os splits de Hoenn, bosses e tracker focado em Hardcore Nuzlocke.',
  },
];

export function getRomProfileById(id: string): RomProfile {
  return ROM_PROFILES.find((p) => p.id === id) ?? ROM_PROFILES[0];
}

/**
 * Lê o título ASCII do cabeçalho de uma ROM GBA nos bytes `0xA0..0xAB` (12 bytes).
 */
export function detectRomHeaderTitle(romBytes: Uint8Array): string {
  if (romBytes.length < 0xac) return '';
  let title = '';
  for (let i = 0xa0; i < 0xac; i++) {
    const code = romBytes[i];
    if (code === 0) break;
    if (code >= 0x20 && code <= 0x7e) {
      title += String.fromCharCode(code);
    }
  }
  return title.trim();
}
