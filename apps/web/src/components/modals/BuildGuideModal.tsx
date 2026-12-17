import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  createDefaultBoosts,
  createDefaultEvs,
  createDefaultIvs,
  type PokemonInstance,
} from '@pokerun/shared';
import { useI18n } from '../../i18n/I18nContext';
import {
  buildPokemonGuide,
  getAvailableMovesForProgression,
  getCachedPokemonBuildsData,
  getCachedPokemonLearnsetsData,
  loadPokemonBuildsData,
  loadPokemonLearnsetsData,
  type BuildRoleKey,
  type PokemonBuildsBundle,
  type PokemonLearnsetsBundle,
} from '../../utils/buildGuide';
import {
  getAbilityTooltip,
  getCachedDexDescriptions,
  getItemTooltip,
  getMoveTooltip,
  getNatureTooltip,
  loadDexDescriptions,
  type DexDescriptionsBundle,
} from '../../utils/dexTooltips';
import { getPokemonSpriteCandidates } from '../../utils/sprites';
import { getTypeDotColor } from '../../utils/typeColors';
import { InfoTooltip } from '../common/InfoTooltip';
import { SpriteImage } from '../common/SpriteImage';

interface BuildGuideModalProps {
  mon: PokemonInstance | null;
  levelCap: number;
  currentSplit: string;
  hardcoreMode: boolean;
  minimalGrindingMode: boolean;
  onClose: () => void;
}

const STAT_ORDER = [
  ['hp', 'HP'],
  ['atk', 'Atk'],
  ['def', 'Def'],
  ['spa', 'SpA'],
  ['spd', 'SpD'],
  ['spe', 'Spe'],
] as const;

const ROLE_I18N_KEY: Record<
  BuildRoleKey,
  | 'buildRolePhysicalSweeper'
  | 'buildRoleBulkyPhysical'
  | 'buildRoleSpecialSweeper'
  | 'buildRoleBulkySpecial'
  | 'buildRoleMixedAttacker'
  | 'buildRolePhysicalWall'
  | 'buildRoleSpecialWall'
  | 'buildRoleBalanced'
> = {
  physicalSweeper: 'buildRolePhysicalSweeper',
  bulkyPhysical: 'buildRoleBulkyPhysical',
  specialSweeper: 'buildRoleSpecialSweeper',
  bulkySpecial: 'buildRoleBulkySpecial',
  mixedAttacker: 'buildRoleMixedAttacker',
  physicalWall: 'buildRolePhysicalWall',
  specialWall: 'buildRoleSpecialWall',
  balanced: 'buildRoleBalanced',
};

function makeSpriteStub(species: string): PokemonInstance {
  return {
    id: `guide-${species}`,
    species,
    level: 50,
    gender: 'N',
    ability: '',
    nature: 'Hardy',
    ivs: createDefaultIvs(),
    evs: createDefaultEvs(),
    moves: [],
    currentHp: 100,
    maxHp: 100,
    status: null,
    boosts: createDefaultBoosts(),
    rrFlags: { minimalGrindingMode: true },
  };
}

function statBarColor(value: number): string {
  if (value >= 115) return '#22a06b';
  if (value >= 85) return '#3b82f6';
  if (value >= 60) return '#d99b26';
  return '#d94343';
}

export function BuildGuideModal({
  mon,
  levelCap,
  currentSplit,
  hardcoreMode,
  minimalGrindingMode,
  onClose,
}: BuildGuideModalProps) {
  const { lang, t } = useI18n();
  const [viewedSpecies, setViewedSpecies] = useState<string>(mon?.species ?? '');
  const [movesTab, setMovesTab] = useState<'now' | 'endgame'>('now');
  const [buildsData, setBuildsData] = useState<PokemonBuildsBundle | null>(() =>
    getCachedPokemonBuildsData(),
  );
  const [learnsetsData, setLearnsetsData] = useState<PokemonLearnsetsBundle | null>(() =>
    getCachedPokemonLearnsetsData(),
  );
  const [dexBundle, setDexBundle] = useState<DexDescriptionsBundle | null>(() =>
    getCachedDexDescriptions(),
  );

  useEffect(() => {
    if (mon) {
      setViewedSpecies(mon.species);
      setMovesTab('now');
    }
  }, [mon]);

  useEffect(() => {
    if (!mon) return;
    let cancelled = false;
    if (!buildsData) {
      void loadPokemonBuildsData().then((b) => {
        if (!cancelled) setBuildsData(b);
      });
    }
    if (!learnsetsData) {
      void loadPokemonLearnsetsData().then((l) => {
        if (!cancelled) setLearnsetsData(l);
      });
    }
    if (!dexBundle) {
      void loadDexDescriptions().then((d) => {
        if (!cancelled) setDexBundle(d);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [mon, buildsData, learnsetsData, dexBundle]);

  // Fecha no Escape
  useEffect(() => {
    if (!mon) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mon, onClose]);

  const activeSpecies = viewedSpecies || mon?.species || '';
  const isViewingOriginal = Boolean(mon && activeSpecies === mon.species);

  const guide = useMemo(() => {
    if (!activeSpecies) return null;
    return buildPokemonGuide({
      species: activeSpecies,
      lang,
      buildsData,
      hardcoreMode,
      minimalGrindingMode,
      currentNature: isViewingOriginal ? mon?.nature : undefined,
      currentAbility: isViewingOriginal ? mon?.ability : undefined,
    });
  }, [
    activeSpecies,
    lang,
    buildsData,
    hardcoreMode,
    minimalGrindingMode,
    isViewingOriginal,
    mon?.nature,
    mon?.ability,
  ]);

  const effectiveCap = Math.max(mon?.level ?? 1, levelCap);

  const progressionMoves = useMemo(() => {
    if (!guide) return { levelUpMoves: [], availableTms: [] };
    return getAvailableMovesForProgression({
      species: guide.species,
      baseStats: guide.baseStats,
      types: guide.types,
      maxLevel: effectiveCap,
      levelCap,
      hardcoreMode,
      learnsetsData,
    });
  }, [guide, effectiveCap, levelCap, hardcoreMode, learnsetsData]);

  if (!mon || !guide) return null;

  const spriteTarget = isViewingOriginal ? mon : makeSpriteStub(activeSpecies);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.6)' }}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div
          className="flex items-center justify-between gap-3 border-b px-5 py-3.5"
          style={{ borderColor: 'var(--border-default)' }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <SpriteImage
              candidates={getPokemonSpriteCandidates(spriteTarget, true)}
              alt={guide.species}
              size={50}
              framed
              animateFallback
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <BookOpen className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <h2
                  className="truncate text-base font-bold tracking-tight"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {guide.species}
                </h2>
                <span
                  className="rounded-full border px-2 py-0.5 text-[10px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent-border)',
                    color: 'var(--accent-text)',
                  }}
                >
                  {t(ROLE_I18N_KEY[guide.roleKey])}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {guide.types.map((tp) => (
                  <span
                    key={tp}
                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--bg-app)',
                      borderColor: 'var(--border-default)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: getTypeDotColor(tp) }}
                    />
                    {tp}
                  </span>
                ))}
                <span
                  className="font-mono text-[11px] font-semibold tabular-nums"
                  style={{ color: 'var(--text-muted)' }}
                >
                  · BST {guide.bst}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            title={t('close')}
            className="rounded-md p-1 transition hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Corpo com scroll */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Barra de navegação para Evolução Final / Megas */}
          {(!isViewingOriginal || guide.finalEvos.length > 0 || guide.megaForms.length > 0) && (
            <div
              className="flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-default)',
              }}
            >
              {!isViewingOriginal && (
                <button
                  type="button"
                  onClick={() => setViewedSpecies(mon.species)}
                  className="rounded border px-2 py-0.5 text-[11px] font-semibold transition hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  ← {mon.species}
                </button>
              )}

              {guide.finalEvos.length > 0 && (
                <>
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <ArrowRight className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                    {t('buildEvolvesTo')}:
                  </span>
                  {guide.finalEvos.map((evo) => (
                    <button
                      key={evo}
                      type="button"
                      onClick={() => setViewedSpecies(evo)}
                      className="rounded-md border px-2 py-0.5 text-[11px] font-bold transition hover:opacity-85"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      {evo}
                    </button>
                  ))}
                </>
              )}

              {guide.megaForms.length > 0 && (
                <>
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Sparkles className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                    Mega:
                  </span>
                  {guide.megaForms.map((mega) => (
                    <button
                      key={mega}
                      type="button"
                      onClick={() => setViewedSpecies(mega)}
                      className="rounded-md border px-2 py-0.5 text-[11px] font-bold transition hover:opacity-85"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--accent-border)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      {mega}
                    </button>
                  ))}
                </>
              )}
            </div>
          )}

          {/* Nota de buff exclusivo do Radical Red 4.1 */}
          {guide.rr41Note && (
            <div
              className="rounded-lg border px-3.5 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent-text)',
              }}
            >
              {guide.rr41Note}
            </div>
          )}

          {/* 1. Base Stats */}
          <div
            className="rounded-lg border p-3.5"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
            }}
          >
            <div className="mb-2 flex items-center justify-between">
              <h3
                className="text-[11px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                {t('buildBaseStats')}
              </h3>
              {guide.evSpreadSuggestion && (
                <span
                  className="rounded border px-2 py-0.5 font-mono text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  EVs: {guide.evSpreadSuggestion}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {STAT_ORDER.map(([key, label]) => {
                const val = guide.baseStats[key];
                const pct = Math.min(100, Math.round((val / 180) * 100));
                return (
                  <div key={key} className="flex items-center gap-2 text-xs">
                    <span
                      className="w-8 font-mono text-[11px] font-semibold"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {label}
                    </span>
                    <span
                      className="w-8 text-right font-mono text-[11px] font-bold tabular-nums"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {val}
                    </span>
                    <div
                      className="h-2 flex-1 overflow-hidden rounded-full"
                      style={{ backgroundColor: 'var(--border-subtle)' }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: statBarColor(val),
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Melhores Natures + Avaliação da Nature atual */}
          <div
            className="rounded-lg border p-3.5"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3
                className="text-[11px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                {t('buildRecommendedNatures')}
              </h3>

              {isViewingOriginal && guide.currentNatureVerdict && (
                <span
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold"
                  style={
                    guide.currentNatureVerdict === 'optimal'
                      ? {
                          backgroundColor: 'var(--ok-bg)',
                          borderColor: 'var(--ok-border)',
                          color: 'var(--ok-text)',
                        }
                      : guide.currentNatureVerdict === 'suboptimal'
                        ? {
                            backgroundColor: 'var(--danger-bg)',
                            borderColor: 'var(--danger-border)',
                            color: 'var(--danger-text)',
                          }
                        : {
                            backgroundColor: 'var(--warn-bg)',
                            borderColor: 'var(--warn-border)',
                            color: 'var(--warn-text)',
                          }
                  }
                >
                  {guide.currentNatureVerdict === 'optimal' ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <AlertTriangle className="h-3 w-3" />
                  )}
                  {guide.currentNatureVerdict === 'optimal'
                    ? t('buildNatureOptimal', { nature: mon.nature })
                    : guide.currentNatureVerdict === 'suboptimal'
                      ? t('buildNatureSuboptimal', { nature: mon.nature })
                      : guide.currentNatureVerdict === 'neutral'
                        ? t('buildNatureNeutral', { nature: mon.nature })
                        : t('buildNatureAcceptable', { nature: mon.nature })}
                </span>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {guide.recommendedNatures.map((nat) => (
                <div
                  key={nat.name}
                  className="rounded-lg border px-3 py-1.5"
                  style={{
                    backgroundColor: nat.isCurrent ? 'var(--ok-bg)' : 'var(--bg-surface)',
                    borderColor: nat.isCurrent ? 'var(--ok-border)' : 'var(--border-default)',
                  }}
                >
                  <InfoTooltip
                    title={nat.name}
                    description={getNatureTooltip(nat.name, lang)}
                  >
                    <span
                      className="text-xs font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {nat.name}
                    </span>
                  </InfoTooltip>
                  <p
                    className="mt-0.5 font-mono text-[10px]"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {nat.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Abilities (RR 4.1) & Itens */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Abilities */}
            <div
              className="rounded-lg border p-3.5"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-default)',
              }}
            >
              <h3
                className="mb-2 text-[11px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                {t('buildAbilities')}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {guide.abilities.map((ab) => (
                  <span
                    key={ab.name}
                    className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: ab.recommended
                        ? 'var(--accent-soft)'
                        : 'var(--bg-surface)',
                      borderColor: ab.recommended
                        ? 'var(--accent)'
                        : 'var(--border-default)',
                      color: ab.recommended
                        ? 'var(--accent-text)'
                        : 'var(--text-primary)',
                    }}
                  >
                    <InfoTooltip
                      title={ab.name}
                      description={getAbilityTooltip(ab.name, lang, dexBundle)}
                    >
                      <span>{ab.name}</span>
                    </InfoTooltip>
                    {ab.isCurrent && (
                      <span
                        className="rounded px-1 text-[9px] font-bold uppercase"
                        style={{
                          backgroundColor: 'var(--ok-bg)',
                          color: 'var(--ok-text)',
                        }}
                      >
                        {t('buildCurrentBadge')}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </div>

            {/* Itens */}
            <div
              className="rounded-lg border p-3.5"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-default)',
              }}
            >
              <h3
                className="mb-2 text-[11px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                {t('buildRecommendedItems')}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {guide.items.map((item) => (
                  <span
                    key={item}
                    className="rounded-md border px-2 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-default)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <InfoTooltip
                      title={item}
                      description={getItemTooltip(item, lang, dexBundle)}
                    >
                      <span>{item}</span>
                    </InfoTooltip>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Melhores Golpes: Disponível agora (Level-Up + TMs do split) vs Build Final */}
          <div
            className="rounded-lg border p-3.5"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
            }}
          >
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMovesTab('now')}
                  className="rounded-md border px-2.5 py-1 text-[11px] font-bold transition"
                  style={
                    movesTab === 'now'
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
                  {t('buildTabNow', { cap: effectiveCap })}
                </button>
                <button
                  type="button"
                  onClick={() => setMovesTab('endgame')}
                  className="rounded-md border px-2.5 py-1 text-[11px] font-bold transition"
                  style={
                    movesTab === 'endgame'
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
                  {t('buildTabEndgame')}
                </button>
              </div>

              {hardcoreMode && (
                <span
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--warn-bg)',
                    color: 'var(--warn-text)',
                  }}
                >
                  <ShieldAlert className="h-3 w-3" />
                  {t('buildHardcoreHint')}
                </span>
              )}
            </div>

            {movesTab === 'now' ? (
              !learnsetsData ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {t('buildLoading')}
                </p>
              ) : (
                <div className="space-y-3">
                  {/* Golpes naturais por Level-Up até o Level Cap */}
                  <div
                    className="rounded-md border p-2.5"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <p
                      className="mb-2 text-[11px] font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {t('buildLevelUpHeading', { cap: effectiveCap })}
                    </p>
                    {progressionMoves.levelUpMoves.length === 0 ? (
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {t('buildNoLevelMoves')}
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {progressionMoves.levelUpMoves.map((mv) => {
                          const tip = getMoveTooltip(mv.name, lang, dexBundle);
                          return (
                            <span
                              key={`lvl-${mv.name}`}
                              className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium"
                              style={
                                mv.hardcoreBanned
                                  ? {
                                      backgroundColor: 'var(--danger-bg)',
                                      borderColor: 'var(--danger-border)',
                                      color: 'var(--danger-text)',
                                    }
                                  : {
                                      backgroundColor: 'var(--bg-app)',
                                      borderColor: 'var(--border-default)',
                                      color: 'var(--text-primary)',
                                    }
                              }
                            >
                              <InfoTooltip
                                title={mv.name}
                                subtitle={tip.metaLine}
                                description={tip.description}
                              >
                                <span className={mv.hardcoreBanned ? 'line-through opacity-85' : ''}>
                                  {mv.name}
                                </span>
                              </InfoTooltip>
                              <span
                                className="font-mono text-[10px]"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                Lv.{mv.learnedAtLevel}
                              </span>
                              {mv.hardcoreBanned && (
                                <span className="text-[9px] font-bold uppercase">
                                  {t('buildHardcoreBanned')}
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* TMs disponíveis no ponto atual da run */}
                  <div
                    className="rounded-md border p-2.5"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <p
                      className="mb-2 text-[11px] font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {t('buildAvailableTmsHeading', { split: currentSplit })}
                    </p>
                    {progressionMoves.availableTms.length === 0 ? (
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {t('buildNoTmsAtStage')}
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {progressionMoves.availableTms.map((mv) => {
                          const tip = getMoveTooltip(mv.name, lang, dexBundle);
                          return (
                            <span
                              key={`tm-${mv.name}`}
                              className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium"
                              style={
                                mv.hardcoreBanned
                                  ? {
                                      backgroundColor: 'var(--danger-bg)',
                                      borderColor: 'var(--danger-border)',
                                      color: 'var(--danger-text)',
                                    }
                                  : {
                                      backgroundColor: 'var(--bg-app)',
                                      borderColor: 'var(--border-default)',
                                      color: 'var(--text-primary)',
                                    }
                              }
                            >
                              <InfoTooltip
                                title={mv.name}
                                subtitle={
                                  mv.tmLocation
                                    ? `TM · ${mv.tmLocation}${tip.metaLine ? ` · ${tip.metaLine}` : ''}`
                                    : tip.metaLine
                                }
                                description={tip.description}
                              >
                                <span className={mv.hardcoreBanned ? 'line-through opacity-85' : ''}>
                                  {mv.name}
                                </span>
                              </InfoTooltip>
                              <span
                                className="rounded px-1 text-[9px] font-bold"
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent-text)',
                                }}
                              >
                                TM
                              </span>
                              {mv.hardcoreBanned && (
                                <span className="text-[9px] font-bold uppercase">
                                  {t('buildHardcoreBanned')}
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )
            ) : !buildsData ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('buildLoading')}
              </p>
            ) : guide.roleSets.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {t('buildNoSetFallback')}
              </p>
            ) : (
              <div className="space-y-3">
                {guide.roleSets.map((set) => (
                  <div
                    key={set.roleName}
                    className="rounded-md border p-2.5"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <p
                      className="mb-2 text-[11px] font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {set.roleName}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {set.moves.map((mv) => {
                        const tip = getMoveTooltip(mv.name, lang, dexBundle);
                        return (
                          <span
                            key={mv.name}
                            className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium"
                            style={
                              mv.hardcoreBanned
                                ? {
                                    backgroundColor: 'var(--danger-bg)',
                                    borderColor: 'var(--danger-border)',
                                    color: 'var(--danger-text)',
                                  }
                                : {
                                    backgroundColor: 'var(--bg-app)',
                                    borderColor: 'var(--border-default)',
                                    color: 'var(--text-primary)',
                                  }
                            }
                          >
                            <InfoTooltip
                              title={mv.name}
                              subtitle={tip.metaLine}
                              description={tip.description}
                            >
                              <span className={mv.hardcoreBanned ? 'line-through opacity-85' : ''}>
                                {mv.name}
                              </span>
                            </InfoTooltip>
                            {mv.hardcoreBanned && (
                              <span className="text-[9px] font-bold uppercase">
                                {t('buildHardcoreBanned')}
                              </span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
