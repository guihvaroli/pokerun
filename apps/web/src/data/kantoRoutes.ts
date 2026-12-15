export const KANTO_ROUTES: readonly string[] = [
  'Pallet Town',
  'Route 21',
  'Route 1',
  'Viridian City',
  'Route 22',
  'Route 2',
  'Viridian Forest',
  'Pewter City',
  'Route 3',
  'Mt. Moon',
  'Route 4',
  'Cerulean City',
  'Route 24',
  'Route 25',
  'Route 5',
  'Route 6',
  'Vermilion City',
  'S.S. Anne',
  "Diglett's Cave",
  'Route 11',
  'Route 9',
  'Route 10',
  'Rock Tunnel',
  'Lavender Town',
  'Pokémon Tower',
  'Route 8',
  'Route 7',
  'Celadon City',
  'Route 16',
  'Route 17',
  'Route 18',
  'Fuchsia City',
  'Safari Zone',
  'Route 12',
  'Route 13',
  'Route 14',
  'Route 15',
  'Saffron City',
  'Silph Co.',
  'Power Plant',
  'Route 19',
  'Route 20',
  'Seafoam Islands',
  'Cinnabar Island',
  'Pokémon Mansion',
  'Route 23',
  'Victory Road',
  'Cerulean Cave',
  // Postgame — Sevii Islands
  'One Island',
  'Treasure Beach',
  'Kindle Road',
  'Mt. Ember',
  'Two Island',
  'Cape Brink',
  'Three Island',
  'Bond Bridge',
  'Berry Forest',
];

const OVERWORLD_GROUP_3: Record<number, string> = {
  0: 'Pallet Town',
  1: 'Viridian City',
  2: 'Pewter City',
  3: 'Cerulean City',
  4: 'Lavender Town',
  5: 'Vermilion City',
  6: 'Celadon City',
  7: 'Fuchsia City',
  8: 'Cinnabar Island',
  10: 'Saffron City',
  12: 'One Island',
  13: 'Two Island',
  14: 'Three Island',
  19: 'Route 1',
  20: 'Route 2',
  21: 'Route 3',
  22: 'Route 4',
  23: 'Route 5',
  24: 'Route 6',
  25: 'Route 7',
  26: 'Route 8',
  27: 'Route 9',
  28: 'Route 10',
  29: 'Route 11',
  30: 'Route 12',
  31: 'Route 13',
  32: 'Route 14',
  33: 'Route 15',
  34: 'Route 16',
  35: 'Route 17',
  36: 'Route 18',
  37: 'Route 19',
  38: 'Route 20',
  39: 'Route 21',
  40: 'Route 22',
  41: 'Route 23',
  42: 'Route 24',
  43: 'Route 25',
  44: 'Kindle Road',
  45: 'Treasure Beach',
  46: 'Cape Brink',
  47: 'Bond Bridge',
};

/**
 * Tabela oficial MAPSEC_* do FireRed / Radical Red 4.1 (byte 0x45 do PartyMon).
 * Permite identificar com 100% de precisão em qual rota/cidade/caverna cada Pokémon foi capturado.
 */
const FIRERED_MAPSEC_TO_ROUTE: Record<number, string> = {
  88: 'Pallet Town',
  89: 'Viridian City',
  90: 'Pewter City',
  91: 'Cerulean City',
  92: 'Lavender Town',
  93: 'Vermilion City',
  94: 'Celadon City',
  95: 'Fuchsia City',
  96: 'Cinnabar Island',
  98: 'Saffron City',
  101: 'Route 1',
  102: 'Route 2',
  103: 'Route 3',
  104: 'Route 4',
  105: 'Route 5',
  106: 'Route 6',
  107: 'Route 7',
  108: 'Route 8',
  109: 'Route 9',
  110: 'Route 10',
  111: 'Route 11',
  112: 'Route 12',
  113: 'Route 13',
  114: 'Route 14',
  115: 'Route 15',
  116: 'Route 16',
  117: 'Route 17',
  118: 'Route 18',
  119: 'Route 19',
  120: 'Route 20',
  121: 'Route 21',
  122: 'Route 22',
  123: 'Route 23',
  124: 'Route 24',
  125: 'Route 25',
  126: 'Viridian Forest',
  127: 'Mt. Moon',
  128: 'S.S. Anne',
  130: "Diglett's Cave",
  131: 'Victory Road',
  133: 'Silph Co.',
  134: 'Pokémon Mansion',
  135: 'Safari Zone',
  137: 'Rock Tunnel',
  138: 'Seafoam Islands',
  139: 'Pokémon Tower',
  140: 'Cerulean Cave',
  141: 'Power Plant',
  142: 'One Island',
  143: 'Two Island',
  144: 'Three Island',
  149: 'Kindle Road',
  150: 'Treasure Beach',
  151: 'Cape Brink',
  152: 'Bond Bridge',
  154: 'Berry Forest',
  157: 'Pallet Town', // Oak's Lab / Starter
  165: 'Mt. Ember',
};

export function resolveFireRedMetLocation(metLocation?: number): string | null {
  if (metLocation === undefined || metLocation <= 0) return null;
  return FIRERED_MAPSEC_TO_ROUTE[metLocation] ?? null;
}

/**
 * Resolve o nome da rota/área de encontro a partir de `(mapGroup, mapNum)`
 * lidos de `gSaveBlock1Ptr->location` na RAM do FireRed / Radical Red 4.1.
 */
export function resolveFireRedMapLocation(
  mapGroup: number,
  mapNum: number,
): string | null {
  if (mapGroup === 3) {
    return OVERWORLD_GROUP_3[mapNum] ?? null;
  }

  // Group 4: interiores de Pallet Town (ex: Oak's Lab onde pega o inicial!)
  if (mapGroup === 4) {
    return 'Pallet Town';
  }

  // Group 1: Dungeons / Cavernas / Prédios com encontros
  if (mapGroup === 1) {
    if (mapNum === 0) return 'Viridian Forest';
    if (mapNum >= 1 && mapNum <= 3) return 'Mt. Moon';
    if (mapNum >= 4 && mapNum <= 13) return 'S.S. Anne';
    if (mapNum >= 14 && mapNum <= 16) return "Diglett's Cave";
    if (mapNum >= 17 && mapNum <= 19) return 'Victory Road';
    if (mapNum >= 25 && mapNum <= 35) return 'Silph Co.';
    if (mapNum >= 36 && mapNum <= 39) return 'Pokémon Mansion';
    if (mapNum >= 40 && mapNum <= 44) return 'Safari Zone';
    if (mapNum >= 45 && mapNum <= 47) return 'Cerulean Cave';
    if (mapNum >= 52 && mapNum <= 53) return 'Rock Tunnel';
    if (mapNum >= 54 && mapNum <= 58) return 'Seafoam Islands';
    if (mapNum >= 59 && mapNum <= 65) return 'Pokémon Tower';
    if (mapNum === 66) return 'Power Plant';
    if (mapNum >= 67 && mapNum <= 74) return 'Mt. Ember';
    if (mapNum === 75) return 'Berry Forest';
  }

  return null;
}
