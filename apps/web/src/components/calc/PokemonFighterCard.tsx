import { useCallback, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Pencil, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import type {
  BoostableStat,
  PokemonInstance,
  StatsTable,
  StatusCondition,
} from '@pokerun/shared';
import type { MoveCalcSummary } from '../../engine/damageEngine';
import { useI18n } from '../../i18n/I18nContext';
import {
  getAbilityTooltip,
  getCachedDexDescriptions,
  getItemTooltip,
  getNatureTooltip,
  loadDexDescriptions,
  type DexDescriptionsBundle,
} from '../../utils/dexTooltips';
import { getPokemonSpriteCandidates } from '../../utils/sprites';
import { getTypeDotColor, STATUS_COLORS } from '../../utils/typeColors';
import { InfoTooltip } from '../common/InfoTooltip';
import { SpriteImage } from '../common/SpriteImage';
import { MoveResultRow } from './MoveResultRow';

interface PokemonFighterCardProps {
  side: 'player' | 'boss';
  opponentName: string;
  mon: PokemonInstance;
  types: string[];
  stats: StatsTable;
  realCurrentHp: number;
  realMaxHp: number;
  moves: MoveCalcSummary[];
  overrideNote?: string;
  hasManualOverride: boolean;
  isCrit: boolean;
  onToggleCrit: () => void;
  onChangeHpPercent: (pct: number) => void;
  onChangeStatus: (status: StatusCondition) => void;
  onChangeBoost: (stat: BoostableStat, stage: number) => void;
  onChangeMeta: (patch: { item?: string; nature?: string; ability?: string }) => void;
  onResetOverride: () => void;
  onOpenBuildGuide?: () => void;
}

const NATURES = [
  'Hardy', 'Lonely', 'Brave', 'Adamant', 'Naughty',
  'Bold', 'Docile', 'Relaxed', 'Impish', 'Lax',
  'Timid', 'Hasty', 'Serious', 'Jolly', 'Naive',
  'Modest', 'Mild', 'Quiet', 'Bashful', 'Rash',
  'Calm', 'Gentle', 'Sassy', 'Careful', 'Quirky',
] as const;

const COMMON_HARDCORE_ITEMS = [
  'Choice Scarf',
  'Choice Band',
  'Choice Specs',
  'Life Orb',
  'Focus Sash',
  'Leftovers',
  'Assault Vest',
  'Eviolite',
  'Heavy-Duty Boots',
  'Expert Belt',
  'Sitrus Berry',
  'Weakness Policy',
  'Rocky Helmet',
  'Air Balloon',
  'Booster Energy',
  'Loaded Dice',
  'Muscle Band',
  'Wise Glasses',
  'Safety Goggles',
  'Black Sludge',
  'Toxic Orb',
  'Flame Orb',
] as const;

const BOOST_STATS: Array<[BoostableStat, string]> = [
  ['atk', 'Atk'],
  ['def', 'Def'],
  ['spa', 'SpA'],
  ['spd', 'SpD'],
  ['spe', 'Spe'],
];

const BOOST_STAGES = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];

const STATUSES: Array<{ value: StatusCondition; label: string }> = [
  { value: null, label: 'OK' },
  { value: 'brn', label: 'BRN' },
  { value: 'par', label: 'PAR' },
  { value: 'psn', label: 'PSN' },
  { value: 'tox', label: 'TOX' },
  { value: 'slp', label: 'SLP' },
  { value: 'frz', label: 'FRZ' },
];

export function PokemonFighterCard({
  side,
  opponentName,
  mon,
  types,
  stats,
  realCurrentHp,
  realMaxHp,
  moves,
  overrideNote,
  hasManualOverride,
  isCrit,
  onToggleCrit,
  onChangeHpPercent,
  onChangeStatus,
  onChangeBoost,
  onChangeMeta,
  onResetOverride,
  onOpenBuildGuide,
}: PokemonFighterCardProps) {
  const { lang, t } = useI18n();
  const [editingMeta, setEditingMeta] = useState(false);
  const [showTurnControls, setShowTurnControls] = useState(false);
  const [dexBundle, setDexBundle] = useState<DexDescriptionsBundle | null>(() =>
    getCachedDexDescriptions(),
  );
  const ensureDexLoaded = useCallback(() => {
    if (dexBundle) return;
    void loadDexDescriptions().then((b) => setDexBundle(b));
  }, [dexBundle]);
  const itemDatalistId = `rr41-items-${side}-${mon.id}`;
  const hpPct =
    realMaxHp > 0
      ? Math.max(0, Math.min(100, Math.round((realCurrentHp / realMaxHp) * 100)))
      : 100;
  const activeBoostCount = BOOST_STATS.filter(([stat]) => mon.boosts[stat] !== 0).length;
  const activeTurnExtrasCount = activeBoostCount + (mon.status ? 1 : 0);

  return (
    <section
      className="flex flex-col rounded-xl border"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* 1. Cabeçalho do Pokémon */}
      <div
        className="border-b px-3 py-3 sm:px-4 sm:py-3.5"
        style={{ borderColor: 'var(--border-default)' }}
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <SpriteImage
              candidates={getPokemonSpriteCandidates(mon, true)}
              alt={mon.species}
              size={64}
              framed
              animateFallback
            />
            <div className="min-w-0 flex-1">
              <span
                className="text-[10px] font-bold tracking-wider uppercase"
                style={{
                  color: side === 'player' ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                {side === 'player'
                  ? t('yourAttack', { name: opponentName })
                  : t('bossThreat', { name: opponentName })}
              </span>

              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h3
                  className="text-lg font-bold tracking-tight"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {mon.species}
                </h3>
                <span
                  className="font-mono text-xs font-semibold tabular-nums"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Lv.{mon.level}
                </span>
                <div className="flex items-center gap-1.5">
                  {types.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--bg-app)',
                        borderColor: 'var(--border-default)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: getTypeDotColor(t) }}
                      />
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {mon.ability ? (
                  <InfoTooltip
                    title={mon.ability}
                    description={getAbilityTooltip(mon.ability, lang, dexBundle)}
                    onBeforeOpen={ensureDexLoaded}
                  >
                    {mon.ability}
                  </InfoTooltip>
                ) : (
                  <span>{t('noAbility')}</span>
                )}
                <span>·</span>
                {mon.item ? (
                  <InfoTooltip
                    title={mon.item}
                    description={getItemTooltip(mon.item, lang, dexBundle)}
                    onBeforeOpen={ensureDexLoaded}
                  >
                    <strong style={{ color: 'var(--text-primary)' }}>{mon.item}</strong>
                  </InfoTooltip>
                ) : (
                  <strong style={{ color: 'var(--text-primary)' }}>{t('noItem')}</strong>
                )}
                <span>·</span>
                <InfoTooltip
                  title={mon.nature}
                  description={getNatureTooltip(mon.nature, lang)}
                >
                  {mon.nature}
                </InfoTooltip>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {onOpenBuildGuide && (
              <button
                type="button"
                onClick={onOpenBuildGuide}
                title={t('buildGuideTitle')}
                className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent-text)',
                }}
              >
                <BookOpen className="h-3 w-3" />
                {t('buildGuide')}
              </button>
            )}

            <button
              type="button"
              onClick={onToggleCrit}
              title="Simular Critical Hit (1.5x, ignora screens e drops ofensivos / boosts defensivos)"
              className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-bold transition hover:opacity-85"
              style={
                isCrit
                  ? {
                      backgroundColor: 'var(--danger-bg)',
                      borderColor: 'var(--danger-border)',
                      color: 'var(--danger-text)',
                    }
                  : {
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-default)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              <Sparkles className="h-3 w-3" />
              {isCrit ? t('critOn') : t('crit')}
            </button>

            <button
              type="button"
              onClick={() => setEditingMeta((v) => !v)}
              title={t('edit')}
              className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition hover:opacity-85"
              style={
                editingMeta
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }
                  : {
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-default)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              <Pencil className="h-3 w-3" />
              {t('edit')}
            </button>

            {hasManualOverride && (
              <button
                type="button"
                onClick={onResetOverride}
                className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-secondary)',
                }}
              >
                <RotateCcw className="h-3 w-3" />
                {t('clear')}
              </button>
            )}
          </div>
        </div>

        {editingMeta && (
          <div
            className="mt-2.5 grid grid-cols-1 gap-2 rounded-lg border p-2.5 sm:grid-cols-3"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
            }}
          >
            <label className="flex flex-col gap-1">
              <span
                className="text-[10px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                Item
              </span>
              <input
                type="text"
                list={itemDatalistId}
                value={mon.item ?? ''}
                placeholder={t('noItem')}
                onChange={(e) => onChangeMeta({ item: e.target.value })}
                className="w-full rounded border px-2 py-1 text-xs focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              />
              <datalist id={itemDatalistId}>
                {COMMON_HARDCORE_ITEMS.map((it) => (
                  <option key={it} value={it} />
                ))}
              </datalist>
            </label>

            <label className="flex flex-col gap-1">
              <span
                className="text-[10px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                Nature
              </span>
              <select
                value={mon.nature}
                onChange={(e) => onChangeMeta({ nature: e.target.value })}
                className="w-full rounded border px-2 py-1 text-xs focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              >
                {NATURES.map((nat) => (
                  <option key={nat} value={nat}>
                    {nat}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span
                className="text-[10px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                Ability
              </span>
              <input
                type="text"
                value={mon.ability}
                placeholder="Ability"
                onChange={(e) => onChangeMeta({ ability: e.target.value })}
                className="w-full rounded border px-2 py-1 text-xs focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>
          </div>
        )}

        {overrideNote && (
          <p
            className="mt-2 inline-block rounded px-2 py-0.5 text-[11px] font-medium"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-text)',
            }}
          >
            {overrideNote}
          </p>
        )}
      </div>

      {/* 2. Golpes & Dano (foco visual principal!) */}
      <div
        className="flex-1 divide-y px-4 py-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {moves.length === 0 ? (
          <p
            className="py-6 text-center text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            {t('noMoves')}
          </p>
        ) : (
          moves.map((mv, idx) => (
            <div
              key={`${mv.moveName}-${idx}`}
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <MoveResultRow
                move={mv}
                perspective={side === 'player' ? 'offense' : 'threat'}
                dexBundle={dexBundle}
                onEnsureDexLoaded={ensureDexLoaded}
              />
            </div>
          ))
        )}
      </div>

      {/* 3. Ajustes de Turno: HP sempre acessível + Status/Boosts recolhíveis */}
      <div
        className="space-y-2.5 border-t px-4 py-2.5"
        style={{
          backgroundColor: 'var(--bg-app)',
          borderColor: 'var(--border-default)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-[170px] flex-1 items-center gap-2">
            <span
              className="text-[11px] font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              HP
            </span>
            <input
              type="range"
              min={1}
              max={100}
              value={Math.max(1, hpPct)}
              onChange={(e) => onChangeHpPercent(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer"
              style={{ accentColor: 'var(--accent)' }}
            />
            <span
              className="w-24 text-right font-mono text-[11px] font-semibold tabular-nums"
              style={{ color: 'var(--text-primary)' }}
            >
              {realCurrentHp}/{realMaxHp} ({hpPct}%)
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowTurnControls((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition hover:opacity-85"
            style={{
              backgroundColor:
                showTurnControls || activeTurnExtrasCount > 0
                  ? 'var(--accent-soft)'
                  : 'var(--bg-surface)',
              borderColor:
                activeTurnExtrasCount > 0 ? 'var(--accent)' : 'var(--border-default)',
              color:
                activeTurnExtrasCount > 0 ? 'var(--accent-text)' : 'var(--text-secondary)',
            }}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>
              Status / Boosts{activeTurnExtrasCount > 0 ? ` (${activeTurnExtrasCount})` : ''}
            </span>
            {showTurnControls ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>
        </div>

        {showTurnControls && (
          <div className="space-y-2.5 border-t pt-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex flex-wrap items-center gap-1">
              {STATUSES.map((st) => {
                const active = mon.status === st.value;
                const pillStyle =
                  st.value && active
                    ? {
                        backgroundColor: STATUS_COLORS[st.value].bg,
                        borderColor: STATUS_COLORS[st.value].bg,
                        color: STATUS_COLORS[st.value].text,
                      }
                    : active
                      ? {
                          backgroundColor: 'var(--text-primary)',
                          borderColor: 'var(--text-primary)',
                          color: 'var(--bg-surface)',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-default)',
                          color: 'var(--text-muted)',
                        };

                return (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => onChangeStatus(st.value)}
                    className="rounded border px-2 py-1 font-mono text-[10px] font-bold transition sm:px-1.5 sm:py-0.5"
                    style={pillStyle}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {BOOST_STATS.map(([stat, label]) => {
                const stage = mon.boosts[stat];
                const isModified = stage !== 0;

                return (
                  <label key={stat} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between text-[11px]">
                      <span
                        className="font-semibold"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {label}
                      </span>
                      <span
                        className="font-mono text-[10px] tabular-nums"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {stats[stat]}
                      </span>
                    </div>
                    <select
                      value={stage}
                      onChange={(e) => onChangeBoost(stat, Number(e.target.value))}
                      className="w-full rounded-md border px-1.5 py-1 font-mono text-xs font-semibold tabular-nums focus:outline-none"
                      style={{
                        backgroundColor: isModified
                          ? 'var(--accent-soft)'
                          : 'var(--bg-surface)',
                        borderColor: isModified
                          ? 'var(--accent)'
                          : 'var(--border-default)',
                        color: isModified
                          ? 'var(--accent-text)'
                          : 'var(--text-primary)',
                      }}
                    >
                      {BOOST_STAGES.map((s) => (
                        <option key={s} value={s}>
                          {s > 0 ? `+${s}` : s === 0 ? '0' : String(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
