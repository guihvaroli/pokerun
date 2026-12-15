import {
  createDefaultBoosts,
  createDefaultEvs,
  createDefaultIvs,
  type Gender,
  type PokemonInstance,
  type StatName,
  type StatusCondition,
  type StatsTable,
} from '../types/pokemon.js';

const STAT_LABEL_MAP: Record<string, StatName> = {
  hp: 'hp',
  atk: 'atk',
  def: 'def',
  spa: 'spa',
  spatk: 'spa',
  spd: 'spd',
  spdef: 'spd',
  spe: 'spe',
};

const VALID_STATUSES = new Set(['brn', 'par', 'psn', 'tox', 'slp', 'frz']);

export interface ParseShowdownOptions {
  defaultLevel?: number;
  idPrefix?: string;
  minimalGrindingMode?: boolean;
  /** Limite máximo de Pokémon a extrair (padrão: 6 para party; use Infinity para PC Box). */
  maxCount?: number;
}

function parseStatSpread(raw: string, base: StatsTable): StatsTable {
  const result: StatsTable = { ...base };
  const parts = raw.split('/');
  for (const part of parts) {
    const trimmed = part.trim();
    const match = trimmed.match(/^(\d+)\s+([A-Za-z]+)$/);
    if (!match) continue;
    const value = Number.parseInt(match[1], 10);
    const key = STAT_LABEL_MAP[match[2].toLowerCase()];
    if (key && Number.isFinite(value)) {
      result[key] = value;
    }
  }
  return result;
}

function parseHeaderLine(line: string): {
  species: string;
  nickname?: string;
  gender: Gender;
  item?: string;
} {
  let left = line.trim();
  let item: string | undefined;

  const atIndex = left.lastIndexOf(' @ ');
  if (atIndex !== -1) {
    const rawItem = left.slice(atIndex + 3).trim();
    if (rawItem) {
      item = rawItem;
    }
    left = left.slice(0, atIndex).trim();
  }

  let gender: Gender = 'N';
  const genderMatch = left.match(/\s+\((M|F)\)$/);
  if (genderMatch) {
    gender = genderMatch[1] as Gender;
    left = left.slice(0, genderMatch.index).trim();
  }

  let species = left;
  let nickname: string | undefined;
  const nickMatch = left.match(/^(.+?)\s+\(([^()]+)\)$/);
  if (nickMatch) {
    nickname = nickMatch[1].trim();
    species = nickMatch[2].trim();
  }

  return { species, nickname, gender, item };
}

/**
 * Estima um maxHp determinístico provisório caso o texto Showdown não inclua HP explícito.
 * O motor de dano (@smogon/calc) recalcula o HP exato a partir dos base stats da espécie.
 */
function estimatePlaceholderMaxHp(level: number, ivHp: number, evHp: number): number {
  const assumedBaseHp = 75;
  return Math.floor(((2 * assumedBaseHp + ivHp + Math.floor(evHp / 4)) * level) / 100) + level + 10;
}

export function parseShowdownTeam(
  input: string,
  options: ParseShowdownOptions = {},
): PokemonInstance[] {
  const defaultLevel = options.defaultLevel ?? 50;
  const idPrefix = options.idPrefix ?? 'mon';
  const minimalGrindingMode = options.minimalGrindingMode ?? true;
  const maxCount = options.maxCount ?? 6;

  const normalized = input.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const blocks = normalized
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean);

  const team: PokemonInstance[] = [];

  for (let idx = 0; idx < blocks.length && team.length < maxCount; idx++) {
    const lines = blocks[idx]
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) continue;

    const { species, nickname, gender, item } = parseHeaderLine(lines[0]);
    if (!species) continue;

    let ability = '';
    let level = defaultLevel;
    let nature = 'Hardy';
    let ivs = createDefaultIvs();
    let evs = createDefaultEvs();
    let status: StatusCondition = null;
    let explicitCurrentHp: number | null = null;
    let explicitMaxHp: number | null = null;
    let explicitHpPercent: number | null = null;
    const moves: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];

      if (line.startsWith('-')) {
        const moveName = line.replace(/^-\s*/, '').trim();
        if (moveName && moves.length < 4) {
          moves.push(moveName);
        }
        continue;
      }

      if (/^Ability:/i.test(line)) {
        ability = line.replace(/^Ability:\s*/i, '').trim();
        continue;
      }

      if (/^Level:/i.test(line)) {
        const parsedLevel = Number.parseInt(line.replace(/^Level:\s*/i, '').trim(), 10);
        if (Number.isFinite(parsedLevel)) {
          level = Math.max(1, Math.min(100, parsedLevel));
        }
        continue;
      }

      if (/^EVs:/i.test(line)) {
        evs = parseStatSpread(line.replace(/^EVs:\s*/i, ''), evs);
        continue;
      }

      if (/^IVs:/i.test(line)) {
        ivs = parseStatSpread(line.replace(/^IVs:\s*/i, ''), ivs);
        continue;
      }

      if (/^Status:/i.test(line)) {
        const st = line.replace(/^Status:\s*/i, '').trim().toLowerCase();
        if (VALID_STATUSES.has(st)) {
          status = st as StatusCondition;
        }
        continue;
      }

      if (/^HP:/i.test(line)) {
        const rawHp = line.replace(/^HP:\s*/i, '').trim();
        const fracMatch = rawHp.match(/^(\d+)\s*\/\s*(\d+)$/);
        const pctMatch = rawHp.match(/^(\d+)%$/);
        if (fracMatch) {
          explicitCurrentHp = Number.parseInt(fracMatch[1], 10);
          explicitMaxHp = Math.max(1, Number.parseInt(fracMatch[2], 10));
        } else if (pctMatch) {
          explicitHpPercent = Math.max(0, Math.min(100, Number.parseInt(pctMatch[1], 10)));
        }
        continue;
      }

      const natureMatch = line.match(/^([A-Za-z]+)\s+Nature$/i);
      if (natureMatch) {
        nature =
          natureMatch[1].charAt(0).toUpperCase() +
          natureMatch[1].slice(1).toLowerCase();
      }
    }

    const maxHp =
      explicitMaxHp ?? estimatePlaceholderMaxHp(level, ivs.hp, evs.hp);
    const currentHp =
      explicitCurrentHp !== null
        ? Math.max(0, Math.min(maxHp, explicitCurrentHp))
        : explicitHpPercent !== null
          ? Math.max(0, Math.round((maxHp * explicitHpPercent) / 100))
          : maxHp;

    const hasCustomEvs = Object.values(evs).some((v) => v > 0);

    team.push({
      id: `${idPrefix}-${idx}-${species.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      slot: idx,
      species,
      nickname,
      level,
      gender,
      ability,
      item,
      nature,
      ivs,
      evs,
      moves,
      currentHp,
      maxHp,
      status,
      boosts: createDefaultBoosts(),
      rrFlags: {
        minimalGrindingMode: minimalGrindingMode && !hasCustomEvs,
        isMega: species.includes('-Mega'),
      },
    });
  }

  return team;
}

function formatSpread(
  stats: StatsTable,
  omitValue: number,
  prefix: 'EVs' | 'IVs',
): string | null {
  const labels: Array<[StatName, string]> = [
    ['hp', 'HP'],
    ['atk', 'Atk'],
    ['def', 'Def'],
    ['spa', 'SpA'],
    ['spd', 'SpD'],
    ['spe', 'Spe'],
  ];
  const entries = labels
    .filter(([k]) => stats[k] !== omitValue)
    .map(([k, label]) => `${stats[k]} ${label}`);

  if (entries.length === 0) return null;
  return `${prefix}: ${entries.join(' / ')}`;
}

export function formatShowdownTeam(team: PokemonInstance[]): string {
  return team
    .map((mon) => {
      const lines: string[] = [];
      let header = mon.nickname ? `${mon.nickname} (${mon.species})` : mon.species;
      if (mon.gender === 'M' || mon.gender === 'F') {
        header += ` (${mon.gender})`;
      }
      if (mon.item) {
        header += ` @ ${mon.item}`;
      }
      lines.push(header);

      if (mon.ability) {
        lines.push(`Ability: ${mon.ability}`);
      }
      lines.push(`Level: ${mon.level}`);

      const evLine = formatSpread(mon.evs, 0, 'EVs');
      if (evLine) lines.push(evLine);

      const ivLine = formatSpread(mon.ivs, 31, 'IVs');
      if (ivLine) lines.push(ivLine);

      lines.push(`${mon.nature} Nature`);

      for (const move of mon.moves.slice(0, 4)) {
        lines.push(`- ${move}`);
      }

      return lines.join('\n');
    })
    .join('\n\n');
}
