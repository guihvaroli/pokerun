import type { StatusCondition } from '@pokerun/shared';

/**
 * Cores limpas e sóbrias para tipos Pokémon que funcionam tanto no tema
 * Light (fundo neve) quanto no Dark (preto fosco), usando bolinha + texto
 * ou badge sutil sem aspecto neon.
 */
export const TYPE_DOT_COLORS: Record<string, string> = {
  Normal: '#9ca3af',
  Fire: '#e0633b',
  Water: '#3b82c4',
  Electric: '#d4a72c',
  Grass: '#439c5f',
  Ice: '#4ea8b8',
  Fighting: '#b84239',
  Poison: '#9354a8',
  Ground: '#b5884a',
  Flying: '#7582c4',
  Psychic: '#cf5784',
  Bug: '#7f9c37',
  Rock: '#9c8a4f',
  Ghost: '#6c5a99',
  Dragon: '#5963bd',
  Dark: '#5c5550',
  Steel: '#7a8a99',
  Fairy: '#cf7ea3',
};

export const STATUS_COLORS: Record<Exclude<StatusCondition, null>, { bg: string; text: string }> = {
  brn: { bg: '#c9532b', text: '#ffffff' },
  par: { bg: '#b88c1a', text: '#ffffff' },
  psn: { bg: '#834699', text: '#ffffff' },
  tox: { bg: '#682b80', text: '#ffffff' },
  slp: { bg: '#5a6069', text: '#ffffff' },
  frz: { bg: '#2f8da1', text: '#ffffff' },
};

export function getTypeDotColor(typeName: string): string {
  return TYPE_DOT_COLORS[typeName] ?? '#787880';
}
