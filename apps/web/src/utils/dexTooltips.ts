import { Generations } from '@smogon/calc';
import type { LanguageCode } from '../i18n/translations';

const GEN9 = Generations.get(9);

export interface DexDescriptionsBundle {
  abilities: Record<string, string>;
  items: Record<string, string>;
  moves: Record<string, string>;
}

let cachedBundle: DexDescriptionsBundle | null = null;
let loadingPromise: Promise<DexDescriptionsBundle> | null = null;

export function normalizeDexId(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export async function loadDexDescriptions(): Promise<DexDescriptionsBundle> {
  if (cachedBundle) return cachedBundle;
  if (!loadingPromise) {
    loadingPromise = import('../data/dexDescriptions.en.json').then((mod) => {
      cachedBundle = (mod.default ?? mod) as DexDescriptionsBundle;
      return cachedBundle;
    });
  }
  return loadingPromise;
}

export function getCachedDexDescriptions(): DexDescriptionsBundle | null {
  return cachedBundle;
}

const STAT_LABELS: Record<LanguageCode, Record<string, string>> = {
  en: { atk: 'Attack', def: 'Defense', spa: 'Sp. Atk', spd: 'Sp. Def', spe: 'Speed' },
  'pt-BR': { atk: 'Ataque', def: 'Defesa', spa: 'Atq. Esp.', spd: 'Def. Esp.', spe: 'Velocidade' },
  es: { atk: 'Ataque', def: 'Defensa', spa: 'At. Esp.', spd: 'Def. Esp.', spe: 'Velocidad' },
  ja: { atk: '攻撃', def: '防御', spa: '特攻', spd: '特防', spe: '素早さ' },
  ru: { atk: 'Атака', def: 'Защита', spa: 'Сп. Атк.', spd: 'Сп. Защ.', spe: 'Скорость' },
};

const NEUTRAL_NATURE_TEXT: Record<LanguageCode, string> = {
  en: 'Neutral nature (no stat changes).',
  'pt-BR': 'Nature neutra (sem alteração de stats).',
  es: 'Naturaleza neutra (sin cambios de stats).',
  ja: '無補正の性格（ステータス変化なし）。',
  ru: 'Нейтральный характер (без изменений статов).',
};

export function getNatureTooltip(natureName: string, lang: LanguageCode): string | null {
  if (!natureName) return null;
  const nat = GEN9.natures.get(normalizeDexId(natureName) as Parameters<typeof GEN9.natures.get>[0]);
  if (!nat) return null;
  if (!nat.plus || !nat.minus || nat.plus === nat.minus) {
    return NEUTRAL_NATURE_TEXT[lang];
  }
  const labels = STAT_LABELS[lang];
  return `+10% ${labels[nat.plus] ?? nat.plus} · -10% ${labels[nat.minus] ?? nat.minus}`;
}

const MOVE_META_LABELS: Record<
  LanguageCode,
  {
    bp: string;
    priority: string;
    physical: string;
    special: string;
    status: string;
    contact: string;
    sound: string;
    punch: string;
    slicing: string;
    bullet: string;
    bite: string;
    pulse: string;
    multiHit: string;
    spread: string;
  }
> = {
  en: {
    bp: 'BP',
    priority: 'Priority',
    physical: 'Physical',
    special: 'Special',
    status: 'Status',
    contact: 'Contact',
    sound: 'Sound',
    punch: 'Punch',
    slicing: 'Slicing',
    bullet: 'Bullet',
    bite: 'Bite',
    pulse: 'Pulse',
    multiHit: 'Multi-hit',
    spread: 'Spread',
  },
  'pt-BR': {
    bp: 'Poder',
    priority: 'Prioridade',
    physical: 'Físico',
    special: 'Especial',
    status: 'Status',
    contact: 'Contato',
    sound: 'Som',
    punch: 'Soco',
    slicing: 'Corte',
    bullet: 'Projétil',
    bite: 'Mordida',
    pulse: 'Pulso',
    multiHit: 'Múltiplos acertos',
    spread: 'Em área',
  },
  es: {
    bp: 'Pot.',
    priority: 'Prioridad',
    physical: 'Físico',
    special: 'Especial',
    status: 'Estado',
    contact: 'Contacto',
    sound: 'Sonido',
    punch: 'Puño',
    slicing: 'Corte',
    bullet: 'Bala',
    bite: 'Mordisco',
    pulse: 'Pulso',
    multiHit: 'Multigolpe',
    spread: 'En área',
  },
  ja: {
    bp: '威力',
    priority: '優先度',
    physical: '物理',
    special: '特殊',
    status: '変化',
    contact: '接触',
    sound: '音',
    punch: 'パンチ',
    slicing: '斬る',
    bullet: '弾',
    bite: '牙',
    pulse: '波動',
    multiHit: '連続攻撃',
    spread: '全体攻撃',
  },
  ru: {
    bp: 'Сила',
    priority: 'Приоритет',
    physical: 'Физ.',
    special: 'Спец.',
    status: 'Статус',
    contact: 'Контакт',
    sound: 'Звук',
    punch: 'Удар',
    slicing: 'Режущий',
    bullet: 'Снаряд',
    bite: 'Укус',
    pulse: 'Импульс',
    multiHit: 'Мульти-удар',
    spread: 'По области',
  },
};

// Traduções curadas em PT-BR para descrições mais comuns (Radical Red 4.1 + competitivo)
const PT_BR_OVERRIDES: Record<string, string> = {
  // RR 4.1 custom abilities
  felineprowess: 'Dobra o Ataque Especial deste Pokémon.',
  sagepower: 'Aumenta o Ataque Especial em 1,5x, mas trava o Pokémon no primeiro golpe escolhido.',
  blazingsoul: 'Com HP cheio, golpes do tipo Fire ganham +1 de prioridade.',
  striker: 'Golpes de chute têm o poder multiplicado por 1,3x.',
  bonezone: 'Golpes de osso ignoram imunidades e causam dano neutro em alvos resistentes.',
  bullrush: 'No primeiro turno em campo, Ataque aumenta 1,2x e Velocidade 1,5x.',
  fatalprecision: 'Golpes super efetivos nunca erram e causam 1,2x de dano.',
  mountaineer: 'Imune a ataques do tipo Rock e a Stealth Rock ao entrar em campo.',
  oraoraoraora: 'Golpes de soco acertam duas vezes (o segundo acerto causa 50% de dano).',
  selfsufficient: 'Recupera 1/16 do HP máximo no final de cada turno.',
  badcompany: 'Impede dano de recuo (recoil) e quedas de stats causadas por si mesmo.',
  parasiticwaste: 'Golpes que envenenam também curam o usuário em 50% do dano causado.',
  primalarmor: 'Reduz em 50% o dano recebido de golpes super efetivos.',
  phoenixdown: 'Uma vez por batalha, revive este Pokémon com 50% de HP ao desmaiar.',
  quillrush: 'No primeiro turno em campo, Ataque aumenta 1,2x e Velocidade 1,5x.',
  cashsplash: 'Golpes do tipo Water causam 1,2x de dano.',
  // Abilities clássicas muito frequentes
  earlybird: 'O contador de sono cai 2 turnos por vez em vez de 1 (acorda na metade do tempo).',
  blaze: 'Com 1/3 ou menos de HP, golpes Fire ganham 1,5x de poder ofensivo.',
  torrent: 'Com 1/3 ou menos de HP, golpes Water ganham 1,5x de poder ofensivo.',
  overgrow: 'Com 1/3 ou menos de HP, golpes Grass ganham 1,5x de poder ofensivo.',
  intimidate: 'Ao entrar em campo, reduz o Ataque dos oponentes adjacentes em 1 estágio.',
  levitate: 'Imune a golpes do tipo Ground, Spikes, Toxic Spikes e Arena Trap.',
  sturdy: 'Com HP cheio, sobrevive a qualquer golpe com 1 HP. Imune a golpes OHKO.',
  speedboost: 'Aumenta a Velocidade em 1 estágio no final de cada turno.',
  technician: 'Golpes com poder base 60 ou menor recebem bônus de 1,5x.',
  hugepower: 'Dobra o stat de Ataque deste Pokémon.',
  purepower: 'Dobra o stat de Ataque deste Pokémon.',
  guts: 'Se estiver com status (queimadura, paralisia, veneno, sono), ganha 1,5x Ataque e ignora redução de burn.',
  multiscale: 'Com HP cheio, reduz pela metade o dano recebido de ataques.',
  magicguard: 'Só recebe dano direto de ataques (imune a hazards, clima, burn, poison e recoil).',
  regenerator: 'Recupera 1/3 do HP máximo ao sair de campo.',
  // Itens muito frequentes
  oranberry: 'Recupera 10 HP quando o HP cai para 50% ou menos. Uso único.',
  sitrusberry: 'Recupera 25% do HP máximo quando o HP cai para 50% ou menos. Uso único.',
  leftovers: 'Recupera 1/16 do HP máximo no final de cada turno.',
  lifeorb: 'Aumenta o dano dos golpes em 1,3x, mas consome 10% do HP máximo a cada ataque.',
  focussash: 'Com HP cheio, sobrevive a um golpe que causaria nocaute com 1 HP. Uso único.',
  choiceband: 'Aumenta o Ataque em 1,5x, mas trava o usuário no primeiro golpe escolhido.',
  choicespecs: 'Aumenta o Ataque Especial em 1,5x, mas trava o usuário no primeiro golpe escolhido.',
  choicescarf: 'Aumenta a Velocidade em 1,5x, mas trava o usuário no primeiro golpe escolhido.',
  eviolite: 'Se o usuário ainda puder evoluir, aumenta Defesa e Def. Esp. em 1,5x.',
  assaultvest: 'Aumenta a Def. Esp. em 1,5x, mas impede o uso de golpes de Status.',
  heavydutyboots: 'Imune aos efeitos de entry hazards (Stealth Rock, Spikes, Sticky Web) ao entrar.',
  expertbelt: 'Golpes super efetivos causam 1,2x de dano.',
  rockyhelmet: 'Se atingido por um golpe de contato, o atacante perde 1/6 do HP máximo.',
};

const PHRASE_RULES: Record<Exclude<LanguageCode, 'en'>, Array<[RegExp, string]>> = {
  'pt-BR': [
    [/^This Pokemon's /i, 'Deste Pokémon: '],
    [/^Holder's /i, 'Do portador: '],
    [/^If this Pokemon is /i, 'Se este Pokémon estiver '],
    [/^If holder is /i, 'Se o portador estiver '],
    [/^On switch-in, /i, 'Ao entrar em campo, '],
    [/^Raises the user's /i, 'Aumenta do usuário: '],
    [/^Lowers the target's /i, 'Reduz do alvo: '],
    [/^No additional effect\./i, 'Sem efeito adicional.'],
    [/\bSingle use\./gi, 'Uso único.'],
    [/\b100% chance to\b/gi, '100% de chance de'],
    [/\b(\d+)% chance to\b/gi, '$1% de chance de'],
    [/\bAttack\b/g, 'Ataque'],
    [/\bDefense\b/g, 'Defesa'],
    [/\bSp\. Atk\b/g, 'Atq. Esp.'],
    [/\bSp\. Def\b/g, 'Def. Esp.'],
    [/\bSpeed\b/g, 'Velocidade'],
    [/\bmax HP\b/gi, 'HP máximo'],
    [/\bfull HP\b/gi, 'HP cheio'],
    [/\bsuper effective\b/gi, 'super efetivo'],
    [/\bpriority\b/gi, 'prioridade'],
    [/\bflinch\b/gi, 'recuar (flinch)'],
    [/\bburn\b/gi, 'queimar (burn)'],
    [/\bparalyze\b/gi, 'paralisar'],
    [/\bpoison\b/gi, 'envenenar'],
    [/\bfreeze\b/gi, 'congelar'],
    [/\bsleep\b/gi, 'sono'],
    [/\bthe target\b/gi, 'o alvo'],
    [/\bthe user\b/gi, 'o usuário'],
    [/\bopponent\b/gi, 'oponente'],
    [/\bRestores\b/g, 'Recupera'],
    [/\bHeals\b/g, 'Cura'],
    [/\bUser recovers\b/gi, 'Usuário recupera'],
    [/\bpower\b/gi, 'poder'],
    [/\bdamage\b/gi, 'dano'],
  ],
  es: [
    [/^This Pokemon's /i, 'De este Pokémon: '],
    [/^Holder's /i, 'Del portador: '],
    [/^On switch-in, /i, 'Al entrar, '],
    [/^No additional effect\./i, 'Sin efecto adicional.'],
    [/\bSingle use\./gi, 'Un solo uso.'],
    [/\b(\d+)% chance to\b/gi, '$1% de probabilidad de'],
    [/\bAttack\b/g, 'Ataque'],
    [/\bDefense\b/g, 'Defensa'],
    [/\bSpeed\b/g, 'Velocidad'],
    [/\bmax HP\b/gi, 'PS máx.'],
    [/\bthe target\b/gi, 'al objetivo'],
    [/\bthe user\b/gi, 'el usuario'],
    [/\bRestores\b/g, 'Recupera'],
    [/\bdamage\b/gi, 'daño'],
  ],
  ja: [
    [/^No additional effect\./i, '追加効果なし。'],
    [/\bSingle use\./gi, '1回限り。'],
  ],
  ru: [
    [/^No additional effect\./i, 'Без доп. эффекта.'],
    [/\bSingle use\./gi, 'Одноразовый.'],
  ],
};

function localizeEnglishDesc(id: string, enDesc: string, lang: LanguageCode): string {
  if (lang === 'en') return enDesc;
  if (lang === 'pt-BR' && PT_BR_OVERRIDES[id]) {
    return PT_BR_OVERRIDES[id];
  }
  const rules = PHRASE_RULES[lang];
  let out = enDesc;
  for (const [re, rep] of rules) {
    out = out.replace(re, rep);
  }
  return out;
}

export function getAbilityTooltip(
  abilityName: string,
  lang: LanguageCode,
  bundle: DexDescriptionsBundle | null,
): string | null {
  if (!abilityName || !bundle) return null;
  const id = normalizeDexId(abilityName);
  const enDesc = bundle.abilities[id];
  if (!enDesc) return null;
  return localizeEnglishDesc(id, enDesc, lang);
}

export function getItemTooltip(
  itemName: string | undefined,
  lang: LanguageCode,
  bundle: DexDescriptionsBundle | null,
): string | null {
  if (!itemName || !bundle) return null;
  const id = normalizeDexId(itemName);
  const enDesc = bundle.items[id];
  if (!enDesc) return null;
  return localizeEnglishDesc(id, enDesc, lang);
}

export function getMoveTooltip(
  moveName: string,
  lang: LanguageCode,
  bundle: DexDescriptionsBundle | null,
): { metaLine: string | null; description: string | null } {
  const id = normalizeDexId(moveName);
  const move = GEN9.moves.get(id as Parameters<typeof GEN9.moves.get>[0]);
  const labels = MOVE_META_LABELS[lang];

  let metaLine: string | null = null;
  if (move) {
    const parts: string[] = [];
    if (move.category === 'Physical') parts.push(labels.physical);
    else if (move.category === 'Special') parts.push(labels.special);
    else parts.push(labels.status);

    if (move.basePower > 0) parts.push(`${labels.bp} ${move.basePower}`);
    if (move.priority && move.priority !== 0) {
      parts.push(`${labels.priority} ${move.priority > 0 ? `+${move.priority}` : move.priority}`);
    }
    if (move.flags?.contact) parts.push(labels.contact);
    if (move.flags?.punch) parts.push(labels.punch);
    if (move.flags?.sound) parts.push(labels.sound);
    if (move.flags?.slicing) parts.push(labels.slicing);
    if (move.flags?.bullet) parts.push(labels.bullet);
    if (move.flags?.bite) parts.push(labels.bite);
    if (move.flags?.pulse) parts.push(labels.pulse);
    if (move.multihit) parts.push(labels.multiHit);
    if (move.target === 'allAdjacentFoes' || move.target === 'allAdjacent') {
      parts.push(labels.spread);
    }
    metaLine = parts.join(' · ');
  }

  const enDesc = bundle?.moves[id];
  const description = enDesc ? localizeEnglishDesc(id, enDesc, lang) : null;
  return { metaLine, description };
}
