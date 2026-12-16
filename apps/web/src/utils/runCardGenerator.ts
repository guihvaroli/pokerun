import type { PokemonInstance } from '@pokerun/shared';
import { getPokemonSpriteCandidates } from './sprites';

export interface RunCardLabels {
  canvasUnavailable: string;
  exportError: string;
  bossesDefeated: string;
  nuzlockeStatus: string;
  pcBoxTotal: string;
  nextBossCap: string;
  aliveRipValue: string;
  inBoxValue: string;
  levelCapValue: string;
  emptySlotValue: string;
  noAbility: string;
  noItem: string;
  generatedVia: string;
}

const DEFAULT_RUN_CARD_LABELS: RunCardLabels = {
  canvasUnavailable: '2D Canvas is unavailable in this browser.',
  exportError: 'Failed to generate Run Card PNG.',
  bossesDefeated: 'BOSSES DEFEATED',
  nuzlockeStatus: 'NUZLOCKE (ALIVE / RIP)',
  pcBoxTotal: 'PC BOX POKÉMON',
  nextBossCap: 'NEXT BOSS / CAP',
  aliveRipValue: '{alive} Alive · {dead} RIP',
  inBoxValue: '{count} in Box',
  levelCapValue: 'Level Cap {cap}',
  emptySlotValue: 'Slot {slot} empty',
  noAbility: 'No ability',
  noItem: 'No item',
  generatedVia: 'Generated via {host}',
};

export interface RunCardInput {
  romName: string;
  hardcoreMode: boolean;
  minimalGrindingMode: boolean;
  nuzlockeMode: boolean;
  defeatedCount: number;
  totalBosses: number;
  currentBossName: string | null;
  levelCap: number;
  nuzlockeAlive: number;
  nuzlockeDead: number;
  pcBoxCount: number;
  party: PokemonInstance[];
  siteHost?: string;
  locale?: string;
  labels?: Partial<RunCardLabels>;
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 3500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function generateRunCardPng(input: RunCardInput): Promise<Blob> {
  const labels: RunCardLabels = { ...DEFAULT_RUN_CARD_LABELS, ...input.labels };
  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(labels.canvasUnavailable);
  }

  // Fundo gradiente dark elegante
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0f1218');
  grad.addColorStop(1, '#181c26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Moldura sutil dourada/accent
  ctx.strokeStyle = '#d49b38';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 20, 20, width - 40, height - 40, 18);
  ctx.stroke();

  // Cabeçalho
  ctx.fillStyle = '#f4f4f5';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(input.romName, 48, 76);

  // Badges de modo
  const badges: Array<{ label: string; bg: string; fg: string }> = [
    {
      label: input.hardcoreMode ? 'HARDCORE' : 'NORMAL',
      bg: input.hardcoreMode ? '#7f1d1d' : '#1e3a8a',
      fg: '#fecaca',
    },
    ...(input.minimalGrindingMode
      ? [{ label: 'MGM', bg: '#1e293b', fg: '#cbd5e1' }]
      : []),
    ...(input.nuzlockeMode
      ? [{ label: 'NUZLOCKE', bg: '#4c1d95', fg: '#e9d5ff' }]
      : []),
  ];

  let bx = 48;
  for (const b of badges) {
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    const tw = ctx.measureText(b.label).width;
    const bw = tw + 22;
    ctx.fillStyle = b.bg;
    drawRoundedRect(ctx, bx, 94, bw, 26, 6);
    ctx.fill();
    ctx.fillStyle = b.fg;
    ctx.fillText(b.label, bx + 11, 112);
    bx += bw + 10;
  }

  // Data no canto superior direito
  const todayStr = new Date().toLocaleDateString(input.locale || 'en-US');
  ctx.fillStyle = '#9ca3af';
  ctx.font = '600 16px monospace';
  const dateW = ctx.measureText(todayStr).width;
  ctx.fillText(todayStr, width - 48 - dateW, 74);

  // 3 Cards de Métricas
  const metricCards = [
    {
      title: labels.bossesDefeated,
      value: `${input.defeatedCount} / ${input.totalBosses}`,
      accent: '#eab308',
    },
    {
      title: input.nuzlockeMode ? labels.nuzlockeStatus : labels.pcBoxTotal,
      value: input.nuzlockeMode
        ? labels.aliveRipValue
            .replace('{alive}', String(input.nuzlockeAlive))
            .replace('{dead}', String(input.nuzlockeDead))
        : labels.inBoxValue.replace('{count}', String(input.pcBoxCount)),
      accent: input.nuzlockeMode && input.nuzlockeDead > 0 ? '#f87171' : '#34d399',
    },
    {
      title: labels.nextBossCap,
      value: input.currentBossName
        ? `${input.currentBossName} (Cap ${input.levelCap})`
        : labels.levelCapValue.replace('{cap}', String(input.levelCap)),
      accent: '#60a5fa',
    },
  ];

  const cardW = (width - 96 - 32) / 3;
  metricCards.forEach((mc, idx) => {
    const cx = 48 + idx * (cardW + 16);
    const cy = 142;
    ctx.fillStyle = '#141821';
    ctx.strokeStyle = '#2b3242';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, cx, cy, cardW, 84, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#9ca3af';
    ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
    ctx.fillText(mc.title, cx + 16, cy + 28);

    ctx.fillStyle = mc.accent;
    ctx.font = 'bold 21px system-ui, -apple-system, sans-serif';
    const valText =
      mc.value.length > 28 ? `${mc.value.slice(0, 27)}…` : mc.value;
    ctx.fillText(valText, cx + 16, cy + 62);
  });

  // Grade dos 6 Pokémon da Party
  const slots = input.party.slice(0, 6);
  const loadedSprites = await Promise.all(
    slots.map(async (mon) => {
      const candidates = getPokemonSpriteCandidates(mon, false);
      for (const c of candidates) {
        const img = await loadCorsImage(c.url);
        if (img) return img;
      }
      return null;
    }),
  );

  const slotW = (width - 96 - 32) / 3;
  const slotH = 148;
  for (let i = 0; i < 6; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const sx = 48 + col * (slotW + 16);
    const sy = 250 + row * (slotH + 16);

    ctx.fillStyle = '#141821';
    ctx.strokeStyle = slots[i] ? '#374151' : '#232836';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, sx, sy, slotW, slotH, 12);
    ctx.fill();
    ctx.stroke();

    const mon = slots[i];
    if (!mon) {
      ctx.fillStyle = '#4b5563';
      ctx.font = '600 14px system-ui, -apple-system, sans-serif';
      ctx.fillText(labels.emptySlotValue.replace('{slot}', String(i + 1)), sx + 20, sy + 78);
      continue;
    }

    const img = loadedSprites[i];
    if (img) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, sx + 14, sy + 26, 88, 88);
      ctx.imageSmoothingEnabled = true;
    } else {
      // Fallback elegante sem tainted canvas
      ctx.fillStyle = '#272e3f';
      ctx.beginPath();
      ctx.arc(sx + 58, sy + 70, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e5e7eb';
      ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(mon.species.slice(0, 2).toUpperCase(), sx + 42, sy + 78);
    }

    const textX = sx + 114;
    ctx.fillStyle = '#f9fafb';
    ctx.font = 'bold 19px system-ui, -apple-system, sans-serif';
    const nameLabel = mon.nickname ? `${mon.nickname} (${mon.species})` : mon.species;
    ctx.fillText(
      nameLabel.length > 18 ? `${nameLabel.slice(0, 17)}…` : nameLabel,
      textX,
      sy + 44,
    );

    ctx.fillStyle = '#d49b38';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`Lv.${mon.level} · ${mon.nature}`, textX, sy + 68);

    ctx.fillStyle = '#d1d5db';
    ctx.font = '500 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(mon.ability || labels.noAbility, textX, sy + 92);

    ctx.fillStyle = '#9ca3af';
    ctx.font = '500 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(mon.item || labels.noItem, textX, sy + 114);
  }

  // Rodapé com marca d'água
  const hostText =
    input.siteHost ||
    (typeof window !== 'undefined' && window.location.host) ||
    'pokerun.pages.dev';
  ctx.fillStyle = '#6b7280';
  ctx.font = '600 13px monospace';
  ctx.fillText(labels.generatedVia.replace('{host}', hostText), 48, height - 34);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error(labels.exportError));
    }, 'image/png');
  });
}

export async function downloadRunCardPng(input: RunCardInput): Promise<void> {
  const blob = await generateRunCardPng(input);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pokerun-card-${new Date().toISOString().slice(0, 10)}.png`;
  a.click();
  URL.revokeObjectURL(url);
}
