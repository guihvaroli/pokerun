import { useEffect, useMemo, useState } from 'react';
import { Skull } from 'lucide-react';
import {
  subscribeOverlaySnapshot,
  type OverlaySnapshot,
} from '../../utils/overlayBridge';
import { getPokemonSpriteCandidates } from '../../utils/sprites';
import { STATUS_COLORS } from '../../utils/typeColors';
import { SpriteImage } from '../common/SpriteImage';

export function OverlayPage() {
  const [snapshot, setSnapshot] = useState<OverlaySnapshot | null>(null);

  const params = useMemo(() => {
    const sp = new URLSearchParams(window.location.search);
    const layout = sp.get('layout') === 'vertical' ? 'vertical' : 'horizontal';
    const bgParam = sp.get('bg');
    const bg: 'transparent' | 'chroma' | 'dark' =
      bgParam === 'chroma' || bgParam === 'dark' ? bgParam : 'transparent';
    const showCap = sp.get('showCap') !== '0';
    const showDeaths = sp.get('showDeaths') !== '0';
    return { layout, bg, showCap, showDeaths };
  }, []);

  useEffect(() => {
    const bgCss =
      params.bg === 'chroma'
        ? '#00ff00'
        : params.bg === 'dark'
          ? '#0f1115'
          : 'transparent';
    document.documentElement.style.background = bgCss;
    document.body.style.background = bgCss;
    document.body.style.overflow = 'hidden';
    document.title = 'OBS Live Overlay — PokeRun';

    return subscribeOverlaySnapshot((next) => {
      setSnapshot(next);
    });
  }, [params.bg]);

  const party = snapshot?.party ?? [];

  return (
    <div
      className="flex min-h-screen w-screen flex-col justify-start p-3 select-none"
      style={{
        backgroundColor:
          params.bg === 'chroma'
            ? '#00ff00'
            : params.bg === 'dark'
              ? '#0f1115'
              : 'transparent',
      }}
    >
      {/* Barra compacta de meta da Run */}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-zinc-900/90 px-2.5 py-1 text-xs font-bold text-amber-400 shadow">
          {snapshot?.romName ?? 'Radical Red 4.1'} ·{' '}
          {snapshot?.hardcoreMode ? 'Hardcore' : 'Normal'}
        </span>

        {params.showCap && snapshot && (
          <span className="rounded-md bg-zinc-900/90 px-2.5 py-1 font-mono text-xs font-bold text-zinc-100 shadow">
            {snapshot.bossName ? `${snapshot.bossName} · ` : ''}Cap{' '}
            {snapshot.levelCap} ({snapshot.defeatedCount}/{snapshot.totalBosses})
          </span>
        )}

        {params.showDeaths && snapshot?.nuzlockeMode && (
          <span className="inline-flex items-center gap-1 rounded-md bg-red-950/95 px-2.5 py-1 font-mono text-xs font-bold text-red-300 shadow">
            <Skull className="h-3.5 w-3.5" />
            RIP: {snapshot.deathsCount}
          </span>
        )}
      </div>

      {/* Slots da Party */}
      <div
        className={
          params.layout === 'vertical'
            ? 'flex w-56 flex-col gap-2'
            : 'grid max-w-5xl grid-cols-6 gap-2'
        }
      >
        {Array.from({ length: 6 }).map((_, idx) => {
          const mon = party[idx];
          if (!mon) {
            return (
              <div
                key={`empty-${idx}`}
                className="flex h-16 items-center justify-center rounded-lg border border-dashed border-zinc-700/70 bg-zinc-900/60 text-[11px] font-medium text-zinc-500"
              >
                Slot {idx + 1}
              </div>
            );
          }

          const hpPct =
            mon.maxHp > 0
              ? Math.max(0, Math.min(100, Math.round((mon.currentHp / mon.maxHp) * 100)))
              : 0;
          const hpColor =
            hpPct === 0
              ? '#ef4444'
              : hpPct > 50
                ? '#22c55e'
                : hpPct > 20
                  ? '#eab308'
                  : '#ef4444';

          return (
            <div
              key={`${mon.id}-${idx}`}
              className="flex items-center gap-2 rounded-lg border border-zinc-700/80 bg-zinc-900/90 px-2 py-1.5 shadow-lg backdrop-blur-sm"
            >
              <div
                className="shrink-0"
                style={{
                  imageRendering: 'pixelated',
                  filter: mon.currentHp === 0 ? 'grayscale(100%)' : undefined,
                  opacity: mon.currentHp === 0 ? 0.55 : 1,
                }}
              >
                <SpriteImage
                  candidates={getPokemonSpriteCandidates(mon, true)}
                  alt={mon.species}
                  size={44}
                  animateFallback
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-1">
                  <span className="truncate text-xs font-bold text-zinc-100">
                    {mon.nickname || mon.species}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] font-semibold text-zinc-400">
                    Lv.{mon.level}
                  </span>
                </div>

                {/* Barra de HP */}
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-700">
                  <div
                    className="h-full transition-all duration-300"
                    style={{ width: `${hpPct}%`, backgroundColor: hpColor }}
                  />
                </div>

                <div className="mt-1 flex items-center justify-between gap-1">
                  <span className="truncate text-[10px] text-zinc-400">
                    {mon.item || mon.ability || '—'}
                  </span>
                  {mon.status && (
                    <span
                      className="rounded px-1 py-0.2 font-mono text-[9px] font-bold uppercase"
                      style={{
                        backgroundColor: STATUS_COLORS[mon.status].bg,
                        color: STATUS_COLORS[mon.status].text,
                      }}
                    >
                      {mon.status}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
