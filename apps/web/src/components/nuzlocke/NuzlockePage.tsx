import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Image as ImageIcon,
  Plus,
  Search,
  Skull,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { PokemonInstance } from '@pokerun/shared';
import { KANTO_ROUTES } from '../../data/kantoRoutes';
import type {
  EncounterStatus,
  NuzlockeEncounter,
} from '../../hooks/useNuzlockeTracker';
import { useI18n } from '../../i18n/I18nContext';
import { getPokemonSpriteCandidates } from '../../utils/sprites';
import { SpriteImage } from '../common/SpriteImage';

interface NuzlockePageProps {
  encounters: Record<string, NuzlockeEncounter>;
  liveWildMon: PokemonInstance | null;
  currentRoute?: string | null;
  onSetEncounter: (
    route: string,
    species: string,
    status: EncounterStatus,
    nickname?: string,
    level?: number,
    causeOfDeath?: string,
  ) => void;
  onRemoveEncounter: (route: string) => void;
  onResetNuzlocke: () => void;
  onGenerateRunCard?: () => Promise<void>;
}

function makeSpriteStub(species: string): PokemonInstance {
  return {
    id: `nuz-${species}`,
    species,
    level: 1,
    gender: 'N',
    ability: '',
    nature: 'Hardy',
    ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    moves: [],
    currentHp: 1,
    maxHp: 1,
    status: null,
    boosts: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    rrFlags: { minimalGrindingMode: true },
  };
}

export function NuzlockePage({
  encounters,
  liveWildMon,
  currentRoute = null,
  onSetEncounter,
  onRemoveEncounter,
  onResetNuzlocke,
  onGenerateRunCard,
}: NuzlockePageProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<'routes' | 'graveyard'>('routes');
  const [search, setSearch] = useState('');
  const [editingRoute, setEditingRoute] = useState<string | null>(null);
  const [draftSpecies, setDraftSpecies] = useState('');
  const [draftNick, setDraftNick] = useState('');

  const nextEmptyRoute = useMemo(
    () => KANTO_ROUTES.find((r) => !encounters[r]) ?? KANTO_ROUTES[0],
    [encounters],
  );
  const [selectedLiveRoute, setSelectedLiveRoute] = useState<string>(
    () => (currentRoute && KANTO_ROUTES.includes(currentRoute) ? currentRoute : nextEmptyRoute),
  );

  // Sincroniza automaticamente a rota selecionada no banner ao vivo quando a rota da RAM ou a próxima rota livre muda
  useEffect(() => {
    if (currentRoute && KANTO_ROUTES.includes(currentRoute)) {
      setSelectedLiveRoute(currentRoute);
    } else if (encounters[selectedLiveRoute]) {
      setSelectedLiveRoute(nextEmptyRoute);
    }
  }, [currentRoute, nextEmptyRoute, encounters, selectedLiveRoute]);

  const stats = useMemo(() => {
    const all = Object.values(encounters);
    const alive = all.filter((e) => e.status === 'caught').length;
    const dead = all.filter((e) => e.status === 'dead').length;
    const missed = all.filter((e) => e.status === 'missed').length;
    const remaining = Math.max(0, KANTO_ROUTES.length - Object.keys(encounters).filter((k) => KANTO_ROUTES.includes(k)).length);
    return { alive, dead, missed, remaining };
  }, [encounters]);

  const graveyard = useMemo(
    () =>
      Object.values(encounters)
        .filter((e) => e.status === 'dead')
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [encounters],
  );

  const filteredRoutes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return KANTO_ROUTES;
    return KANTO_ROUTES.filter((r) => {
      const enc = encounters[r];
      return (
        r.toLowerCase().includes(q) ||
        (enc?.species ?? '').toLowerCase().includes(q) ||
        (enc?.nickname ?? '').toLowerCase().includes(q)
      );
    });
  }, [search, encounters]);

  const openEditor = (route: string) => {
    const existing = encounters[route];
    setEditingRoute(route);
    setDraftSpecies(existing?.species ?? '');
    setDraftNick(existing?.nickname ?? '');
  };

  const commitEditor = (status: EncounterStatus) => {
    if (!editingRoute || !draftSpecies.trim()) return;
    onSetEncounter(editingRoute, draftSpecies.trim(), status, draftNick.trim() || undefined);
    setEditingRoute(null);
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Cabeçalho + Resumo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            className="flex items-center gap-2 text-lg font-bold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            <Skull className="h-5 w-5" style={{ color: 'var(--accent)' }} />
            {t('nuzlockeTitle')}
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {t('nuzlockeSubtitle')}
            {currentRoute ? ` · ${t('currentLocation', { route: currentRoute })}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="rounded-md border px-2.5 py-1 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--ok-bg)',
              borderColor: 'var(--ok-border)',
              color: 'var(--ok-text)',
            }}
          >
            {t('alive', { count: stats.alive })}
          </span>
          <span
            className="rounded-md border px-2.5 py-1 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--danger-bg)',
              borderColor: 'var(--danger-border)',
              color: 'var(--danger-text)',
            }}
          >
            {t('rip', { count: stats.dead })}
          </span>
          <span
            className="rounded-md border px-2.5 py-1 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--warn-bg)',
              borderColor: 'var(--warn-border)',
              color: 'var(--warn-text)',
            }}
          >
            {t('missed', { count: stats.missed })}
          </span>
          <span
            className="rounded-md border px-2.5 py-1 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-secondary)',
            }}
          >
            {t('remaining', { count: stats.remaining })}
          </span>
          {onGenerateRunCard && (
            <button
              type="button"
              onClick={() => void onGenerateRunCard()}
              className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
              style={{
                backgroundColor: 'var(--accent)',
                borderColor: 'var(--accent)',
                color: 'var(--accent-on)',
              }}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              {t('generateCard')}
            </button>
          )}
        </div>
      </div>

      {/* Banner de Encontro Ao Vivo (lido de gEnemyParty 0x0202402C no mGBA Web) */}
      {liveWildMon && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
          }}
        >
          <div className="flex items-center gap-3">
            <div style={{ imageRendering: 'pixelated' }}>
              <SpriteImage
                candidates={getPokemonSpriteCandidates(liveWildMon, true)}
                alt={liveWildMon.species}
                size={48}
                framed
                animateFallback
              />
            </div>
            <div>
              <span
                className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--accent-text)' }}
              >
                <Sparkles className="h-3 w-3" />
                {t('liveEncounterDetected')}
              </span>
              <p
                className="text-sm font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {liveWildMon.species} · Lv.{liveWildMon.level}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedLiveRoute}
              onChange={(e) => setSelectedLiveRoute(e.target.value)}
              className="rounded-md border px-2.5 py-1.5 text-xs font-semibold focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              {KANTO_ROUTES.map((r) => (
                <option key={r} value={r}>
                  {r} {encounters[r] ? t('alreadyFilled') : ''}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                onSetEncounter(
                  selectedLiveRoute,
                  liveWildMon.species,
                  'caught',
                  liveWildMon.nickname,
                  liveWildMon.level,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-bold transition hover:opacity-90"
              style={{
                backgroundColor: 'var(--ok-bg)',
                borderColor: 'var(--ok-border)',
                color: 'var(--ok-text)',
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t('caught')}
            </button>

            <button
              type="button"
              onClick={() =>
                onSetEncounter(
                  selectedLiveRoute,
                  liveWildMon.species,
                  'missed',
                  undefined,
                  liveWildMon.level,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-bold transition hover:opacity-90"
              style={{
                backgroundColor: 'var(--warn-bg)',
                borderColor: 'var(--warn-border)',
                color: 'var(--warn-text)',
              }}
            >
              <XCircle className="h-3.5 w-3.5" />
              {t('missedBtn')}
            </button>
          </div>
        </div>
      )}

      {/* Abas + Busca */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('routes')}
            className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold"
            style={
              tab === 'routes'
                ? {
                    backgroundColor: 'var(--accent)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent-on)',
                  }
                : {
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-secondary)',
                  }
            }
          >
            <Compass className="h-3.5 w-3.5" />
            {t('routes', { count: KANTO_ROUTES.length })}
          </button>

          <button
            type="button"
            onClick={() => setTab('graveyard')}
            className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold"
            style={
              tab === 'graveyard'
                ? {
                    backgroundColor: 'var(--danger-bg)',
                    borderColor: 'var(--danger-border)',
                    color: 'var(--danger-text)',
                  }
                : {
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-secondary)',
                  }
            }
          >
            <Skull className="h-3.5 w-3.5" />
            {t('graveyard', { count: graveyard.length })}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {tab === 'routes' && (
            <div className="relative w-56">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('searchRoutePlaceholder')}
                className="w-full rounded-md border py-1.5 pr-3 pl-8 text-xs focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          )}

          {Object.keys(encounters).length > 0 && (
            <button
              type="button"
              onClick={onResetNuzlocke}
              className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-secondary)',
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('resetRun')}
            </button>
          )}
        </div>
      </div>

      {/* Conteúdo: Lista de Rotas ou Cemitério */}
      {tab === 'routes' ? (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
          {filteredRoutes.map((route) => {
            const enc = encounters[route];
            const isEditing = editingRoute === route;

            return (
              <div
                key={route}
                className="flex flex-col gap-2 rounded-lg border p-3"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor:
                    enc?.status === 'caught'
                      ? 'var(--ok-border)'
                      : enc?.status === 'dead'
                        ? 'var(--danger-border)'
                        : enc?.status === 'missed'
                          ? 'var(--warn-border)'
                          : 'var(--border-default)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-xs font-bold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {route}
                  </span>

                  {enc && !isEditing && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onSetEncounter(
                            route,
                            enc.species,
                            enc.status === 'dead' ? 'caught' : 'dead',
                            enc.nickname,
                            enc.level,
                            enc.status === 'dead' ? undefined : 'Marcado manualmente',
                          )
                        }
                        title={enc.status === 'dead' ? 'Desfazer morte' : 'Marcar como RIP'}
                        className="rounded border px-1.5 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor:
                            enc.status === 'dead' ? 'var(--ok-bg)' : 'var(--danger-bg)',
                          borderColor:
                            enc.status === 'dead' ? 'var(--ok-border)' : 'var(--danger-border)',
                          color:
                            enc.status === 'dead' ? 'var(--ok-text)' : 'var(--danger-text)',
                        }}
                      >
                        {enc.status === 'dead' ? t('revive') : 'RIP'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveEncounter(route)}
                        title={t('clearRoute')}
                        className="rounded p-0.5 opacity-70 hover:opacity-100"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={draftSpecies}
                        onChange={(e) => setDraftSpecies(e.target.value)}
                        placeholder={t('speciesPlaceholder')}
                        className="rounded border px-2 py-1 text-xs focus:outline-none"
                        style={{
                          backgroundColor: 'var(--bg-app)',
                          borderColor: 'var(--border-default)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <input
                        type="text"
                        value={draftNick}
                        onChange={(e) => setDraftNick(e.target.value)}
                        placeholder={t('nicknamePlaceholder')}
                        className="rounded border px-2 py-1 text-xs focus:outline-none"
                        style={{
                          backgroundColor: 'var(--bg-app)',
                          borderColor: 'var(--border-default)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingRoute(null)}
                        className="rounded border px-2 py-1 text-[11px]"
                        style={{
                          borderColor: 'var(--border-default)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {t('cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={() => commitEditor('missed')}
                        className="rounded border px-2 py-1 text-[11px] font-semibold"
                        style={{
                          backgroundColor: 'var(--warn-bg)',
                          borderColor: 'var(--warn-border)',
                          color: 'var(--warn-text)',
                        }}
                      >
                        {t('missedBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => commitEditor('caught')}
                        className="rounded border px-2 py-1 text-[11px] font-semibold"
                        style={{
                          backgroundColor: 'var(--ok-bg)',
                          borderColor: 'var(--ok-border)',
                          color: 'var(--ok-text)',
                        }}
                      >
                        {t('caught')}
                      </button>
                    </div>
                  </div>
                ) : enc ? (
                  <div
                    onClick={() => openEditor(route)}
                    className="flex cursor-pointer items-center gap-2.5"
                  >
                    <div
                      style={{
                        imageRendering: 'pixelated',
                        filter: enc.status === 'dead' ? 'grayscale(100%)' : undefined,
                        opacity: enc.status === 'dead' ? 0.65 : 1,
                      }}
                    >
                      <SpriteImage
                        candidates={getPokemonSpriteCandidates(makeSpriteStub(enc.species), true)}
                        alt={enc.species}
                        size={38}
                        animateFallback
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className="truncate text-xs font-bold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {enc.nickname ? `${enc.nickname} (${enc.species})` : enc.species}
                      </p>
                      <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {enc.status === 'caught'
                          ? t('caughtAliveStatus')
                          : enc.status === 'missed'
                            ? t('missedEncounterStatus')
                            : `RIP${enc.causeOfDeath ? ` · ${enc.causeOfDeath}` : ''}`}
                      </p>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => openEditor(route)}
                    className="inline-flex items-center justify-center gap-1 rounded-md border border-dashed py-2 text-[11px] font-medium transition hover:opacity-85"
                    style={{
                      borderColor: 'var(--border-default)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <Plus className="h-3 w-3" />
                    {t('registerEncounter')}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : graveyard.length === 0 ? (
        <div
          className="rounded-xl border border-dashed py-14 text-center text-xs"
          style={{
            borderColor: 'var(--border-default)',
            color: 'var(--text-muted)',
          }}
        >
          {t('noDeathsYet')}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {graveyard.map((dead) => (
            <div
              key={dead.route}
              className="flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--danger-border)',
              }}
            >
              <div style={{ imageRendering: 'pixelated', filter: 'grayscale(100%)', opacity: 0.75 }}>
                <SpriteImage
                  candidates={getPokemonSpriteCandidates(makeSpriteStub(dead.species), true)}
                  alt={dead.species}
                  size={48}
                  animateFallback
                />
              </div>
              <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                {dead.nickname || dead.species}
              </span>
              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {dead.causeOfDeath || 'Em combate'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
