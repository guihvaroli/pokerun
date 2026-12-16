import type { PokemonInstance } from '@pokerun/shared';
import spriteMapJson from '../data/pokemon_sprites.json';

const RR41_SPRITE_BASE =
  'https://raw.githubusercontent.com/darkbooker/RadicalRedSprites/main/Sprites/';
const GEN5_ANI_BASE = 'https://play.pokemonshowdown.com/sprites/gen5ani/';

const SPRITE_SLUGS = spriteMapJson as Record<string, string>;

export interface SpriteCandidate {
  url: string;
  isAnimatedGif: boolean;
  pixelated: boolean;
}

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/**
 * Converte nomes de espécies canônicos do @smogon/calc para o padrão de slug
 * de sprites do Pokémon Showdown (ex: "Charizard-Mega-Y" -> "charizard-megay",
 * "Tapu Fini" -> "tapufini", "Urshifu-Rapid-Strike" -> "urshifu-rapidstrike").
 */
const MULTIWORD_BASE_SPECIES = new Set([
  'ho-oh',
  'porygon-z',
  'jangmo-o',
  'hakamo-o',
  'kommo-o',
  'wo-chien',
  'chien-pao',
  'ting-lu',
  'chi-yu',
  'type: null',
  'mr. mime',
  'mr. rime',
  'mime jr.',
  'tapu koko',
  'tapu lele',
  'tapu bulu',
  'tapu fini',
  'great tusk',
  'scream tail',
  'brute bonnet',
  'flutter mane',
  'slither wing',
  'sandy shocks',
  'roaring moon',
  'walking wake',
  'gouging fire',
  'raging bolt',
  'iron treads',
  'iron bundle',
  'iron hands',
  'iron jugulis',
  'iron moth',
  'iron thorns',
  'iron valiant',
  'iron leaves',
  'iron boulder',
  'iron crown',
]);

function toShowdownSpriteSlug(species: string): string {
  const lower = species.trim().toLowerCase();

  if (MULTIWORD_BASE_SPECIES.has(lower)) {
    return lower.replace(/[^a-z0-9]/g, '');
  }

  // Trata Mr. Mime-Galar -> mrmime-galar, etc.
  for (const base of MULTIWORD_BASE_SPECIES) {
    if (lower.startsWith(`${base}-`)) {
      const formPart = lower.slice(base.length + 1).replace(/[^a-z0-9]/g, '');
      return `${base.replace(/[^a-z0-9]/g, '')}-${formPart}`;
    }
  }

  const firstDash = lower.indexOf('-');
  if (firstDash === -1) {
    return lower.replace(/[^a-z0-9]/g, '');
  }

  const basePart = lower.slice(0, firstDash).replace(/[^a-z0-9]/g, '');
  const formPart = lower.slice(firstDash + 1).replace(/[^a-z0-9]/g, '');
  return formPart ? `${basePart}-${formPart}` : basePart;
}

export function getPokemonSpriteUrl(
  mon: Pick<PokemonInstance, 'species' | 'spriteUrl' | 'rrFlags'>,
): string | undefined {
  if (mon.spriteUrl) return mon.spriteUrl;

  const customForm = mon.rrFlags?.customForm;
  if (customForm) {
    const customSlug = SPRITE_SLUGS[normalizeKey(customForm)];
    if (customSlug) return `${RR41_SPRITE_BASE}${customSlug}.png`;
  }

  const directSlug = SPRITE_SLUGS[normalizeKey(mon.species)];
  if (directSlug) return `${RR41_SPRITE_BASE}${directSlug}.png`;

  const baseName = mon.species.split('-')[0];
  const baseSlug = SPRITE_SLUGS[normalizeKey(baseName)];
  if (baseSlug) return `${RR41_SPRITE_BASE}${baseSlug}.png`;

  return undefined;
}

/**
 * Retorna a lista ordenada de candidatos de sprite 100% pixel-art:
 * - animated = false (ex: Matriz 6v6): apenas a PNG pixel-art estática do RR 4.1.
 * - animated = true (1v1, Live Party, Prévia dos Chefes):
 *   1. GIF pixel-art clássico (Gen 5 `gen5ani`, para Gen 1–5)
 *   2. PNG pixel-art oficial do RR 4.1 (Gen 6–9, Megas, formas regionais e Sevii)
 *      com animação idle pixel-art em CSS (sem usar modelos 3D!).
 */
export function getPokemonSpriteCandidates(
  mon: Pick<PokemonInstance, 'species' | 'spriteUrl' | 'rrFlags'>,
  animated: boolean,
): SpriteCandidate[] {
  const staticPng = getPokemonSpriteUrl(mon);
  const candidates: SpriteCandidate[] = [];

  const isExclusiveRRForm = Boolean(
    mon.rrFlags?.customForm &&
      /(-S$|MegaS$|Dialga-Primal|Butterfree-Mega|Machamp-Mega|Kingler-Mega|Lapras-Mega|Snorlax-Mega|Garbodor-Mega|Flapple-Mega|Appletun-Mega|Sandaconda-Mega|Toxtricity-Mega|Centiskorch-Mega|Coalossal-Mega|Drednaw-Mega|Orbeetle-Mega|Copperajah-Mega|Duraludon-Mega|Alcremie-Mega)/i.test(
        mon.rrFlags.customForm,
      ),
  );

  if (animated && !isExclusiveRRForm) {
    const slug = toShowdownSpriteSlug(mon.species);
    if (slug) {
      candidates.push({
        url: `${GEN5_ANI_BASE}${slug}.gif`,
        isAnimatedGif: true,
        pixelated: true,
      });
    }
  }

  if (staticPng) {
    candidates.push({
      url: staticPng,
      isAnimatedGif: false,
      pixelated: true,
    });
  }

  return candidates;
}
