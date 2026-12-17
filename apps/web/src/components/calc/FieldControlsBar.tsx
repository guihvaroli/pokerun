import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type {
  GameType,
  HardcoreFieldCondition,
  SideConditionState,
  TailwindTarget,
  TerrainType,
  WeatherType,
} from '@pokerun/shared';
import { useI18n } from '../../i18n/I18nContext';

interface FieldControlsBarProps {
  field: HardcoreFieldCondition;
  fieldModified: boolean;
  onUpdateField: (
    updater: (prev: HardcoreFieldCondition) => HardcoreFieldCondition,
  ) => void;
  onResetField: () => void;
}

const WEATHERS: WeatherType[] = [
  'None',
  'Sun',
  'Rain',
  'Sand',
  'Snow',
  'Harsh Sunshine',
  'Heavy Rain',
];

const TERRAINS: TerrainType[] = [
  'None',
  'Electric',
  'Grassy',
  'Misty',
  'Psychic',
];

export function FieldControlsBar({
  field,
  fieldModified,
  onUpdateField,
  onResetField,
}: FieldControlsBarProps) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const [showExtras, setShowExtras] = useState(false);

  const activeSummary = useMemo(() => {
    const badges: string[] = [];
    if (field.weather.type !== 'None') {
      badges.push(`${field.weather.type}${field.weather.isPermanent ? ' (PERM)' : ''}`);
    }
    if (field.terrain.type !== 'None') {
      badges.push(`${field.terrain.type} Terrain${field.terrain.isPermanent ? ' (PERM)' : ''}`);
    }
    if (field.pseudoWeather.trickRoom.active) badges.push('Trick Room');
    if (field.pseudoWeather.tailwind.active) badges.push(`Tailwind (${field.pseudoWeather.tailwind.appliesTo})`);
    if (field.gameType === 'Doubles') badges.push('Doubles');
    if (field.pseudoWeather.gravity.active) badges.push('Gravity');
    if (field.pseudoWeather.wonderRoom.active) badges.push('Wonder Room');
    return badges;
  }, [field]);

  const activeExtrasCount = useMemo(() => {
    let count = 0;
    if (field.gameType === 'Doubles') count += 1;
    if (field.pseudoWeather.gravity.active) count += 1;
    if (field.pseudoWeather.wonderRoom.active) count += 1;
    for (const side of [field.sideConditions.player, field.sideConditions.boss]) {
      if (side.stealthRock) count += 1;
      if (side.spikes > 0) count += 1;
      if (side.reflect) count += 1;
      if (side.lightScreen) count += 1;
      if (side.auroraVeil) count += 1;
    }
    return count;
  }, [field]);

  const toggleSideBool = (
    side: 'player' | 'boss',
    key: Exclude<keyof SideConditionState, 'spikes'>,
  ) => {
    onUpdateField((next) => {
      next.sideConditions[side][key] = !next.sideConditions[side][key];
      return next;
    });
  };

  const cycleSpikes = (side: 'player' | 'boss') => {
    onUpdateField((next) => {
      const curr = next.sideConditions[side].spikes;
      next.sideConditions[side].spikes = ((curr + 1) % 4) as 0 | 1 | 2 | 3;
      return next;
    });
  };

  return (
    <div
      className="rounded-lg border"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-default)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Cabeçalho compacto colapsável */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-left"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
          <span
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            {t('field')}
          </span>
          {activeSummary.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {activeSummary.map((item) => (
                <span
                  key={item}
                  className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent-border)',
                    color: 'var(--accent-text)',
                  }}
                >
                  {item}
                </span>
              ))}
              {activeExtrasCount > 0 && (
                <span
                  className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  +{activeExtrasCount} {t('extras')}
                </span>
              )}
            </div>
          ) : (
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {t('none')}
            </span>
          )}
        </button>

        <div className="flex items-center gap-1.5">
          {fieldModified && (
            <button
              type="button"
              onClick={onResetField}
              className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition hover:opacity-85"
              style={{
                backgroundColor: 'var(--warn-bg)',
                borderColor: 'var(--warn-border)',
                color: 'var(--warn-text)',
              }}
            >
              <RotateCcw className="h-3 w-3" />
              {t('resetField')}
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition hover:opacity-80"
            style={{
              backgroundColor: expanded ? 'var(--bg-subtle)' : 'var(--bg-app)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-secondary)',
            }}
          >
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Linha principal expansível */}
      {expanded && (
      <div
        className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-3.5 py-2.5 text-xs"
        style={{ borderColor: 'var(--border-subtle)' }}
      >

        {/* Clima */}
        <div className="flex items-center gap-1.5">
          <label
            className="text-[11px] font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            {t('weather')}
          </label>
          <select
            value={field.weather.type}
            onChange={(e) =>
              onUpdateField((next) => {
                next.weather.type = e.target.value as WeatherType;
                return next;
              })
            }
            className="rounded-md border px-2 py-1 text-xs font-medium focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor:
                field.weather.type !== 'None'
                  ? 'var(--accent)'
                  : 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            {WEATHERS.map((w) => (
              <option key={w} value={w}>
                {w === 'None' ? t('none') : w}
              </option>
            ))}
          </select>
          {field.weather.type !== 'None' && field.weather.isPermanent && (
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-bold"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-text)',
              }}
            >
              PERM
            </span>
          )}
        </div>

        {/* Terreno */}
        <div className="flex items-center gap-1.5">
          <label
            className="text-[11px] font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            {t('terrain')}
          </label>
          <select
            value={field.terrain.type}
            onChange={(e) =>
              onUpdateField((next) => {
                next.terrain.type = e.target.value as TerrainType;
                return next;
              })
            }
            className="rounded-md border px-2 py-1 text-xs font-medium focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor:
                field.terrain.type !== 'None'
                  ? 'var(--accent)'
                  : 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            {TERRAINS.map((ter) => (
              <option key={ter} value={ter}>
                {ter === 'None' ? t('none') : ter}
              </option>
            ))}
          </select>
          {field.terrain.type !== 'None' && field.terrain.isPermanent && (
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-bold"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-text)',
              }}
            >
              PERM
            </span>
          )}
        </div>

        {/* Trick Room */}
        <button
          type="button"
          onClick={() =>
            onUpdateField((next) => {
              next.pseudoWeather.trickRoom.active =
                !next.pseudoWeather.trickRoom.active;
              return next;
            })
          }
          className="rounded-md border px-2.5 py-1 text-xs font-medium transition"
          style={{
            backgroundColor: field.pseudoWeather.trickRoom.active
              ? 'var(--accent-soft)'
              : 'var(--bg-app)',
            borderColor: field.pseudoWeather.trickRoom.active
              ? 'var(--accent)'
              : 'var(--border-default)',
            color: field.pseudoWeather.trickRoom.active
              ? 'var(--accent-text)'
              : 'var(--text-secondary)',
          }}
        >
          Trick Room
        </button>

        {/* Tailwind */}
        <div className="inline-flex items-center">
          <button
            type="button"
            onClick={() =>
              onUpdateField((next) => {
                next.pseudoWeather.tailwind.active =
                  !next.pseudoWeather.tailwind.active;
                return next;
              })
            }
            className={`border px-2.5 py-1 text-xs font-medium transition ${
              field.pseudoWeather.tailwind.active ? 'rounded-l-md' : 'rounded-md'
            }`}
            style={{
              backgroundColor: field.pseudoWeather.tailwind.active
                ? 'var(--accent-soft)'
                : 'var(--bg-app)',
              borderColor: field.pseudoWeather.tailwind.active
                ? 'var(--accent)'
                : 'var(--border-default)',
              color: field.pseudoWeather.tailwind.active
                ? 'var(--accent-text)'
                : 'var(--text-secondary)',
            }}
          >
            Tailwind
          </button>
          {field.pseudoWeather.tailwind.active && (
            <select
              value={field.pseudoWeather.tailwind.appliesTo}
              onChange={(e) =>
                onUpdateField((next) => {
                  next.pseudoWeather.tailwind.appliesTo = e.target
                    .value as TailwindTarget;
                  return next;
                })
              }
              className="rounded-r-md border-y border-r px-1.5 py-1 text-xs font-semibold focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--accent)',
                color: 'var(--accent-text)',
              }}
            >
              <option value="boss">Boss</option>
              <option value="player">{t('you')}</option>
              <option value="both">{t('both')}</option>
            </select>
          )}
        </div>

        {/* Direita: Reset + Gaveta de Hazards & Telas */}
        <div className="ml-auto flex items-center gap-2">
          {fieldModified && (
            <button
              type="button"
              onClick={onResetField}
              className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold transition hover:opacity-85"
              style={{
                backgroundColor: 'var(--warn-bg)',
                borderColor: 'var(--warn-border)',
                color: 'var(--warn-text)',
              }}
            >
              <RotateCcw className="h-3 w-3" />
              {t('resetField')}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowExtras((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition"
            style={{
              backgroundColor:
                showExtras || activeExtrasCount > 0
                  ? 'var(--bg-subtle)'
                  : 'var(--bg-app)',
              borderColor:
                activeExtrasCount > 0 ? 'var(--accent)' : 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>
              {t('extras')}
              {activeExtrasCount > 0 ? ` (${activeExtrasCount})` : ''}
            </span>
            {showExtras ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
      )}

      {/* Gaveta expansível: Formato, Gravity, Wonder Room, Hazards & Screens */}
      {expanded && showExtras && (
        <div
          className="space-y-2.5 border-t px-3.5 py-3 text-xs"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-app)',
          }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span
                className="text-[11px] font-semibold"
                style={{ color: 'var(--text-muted)' }}
              >
                {t('format')}:
              </span>
              {(['Singles', 'Doubles'] as GameType[]).map((gt) => {
                const active = field.gameType === gt;
                return (
                  <button
                    key={gt}
                    type="button"
                    onClick={() =>
                      onUpdateField((next) => {
                        next.gameType = gt;
                        return next;
                      })
                    }
                    className="rounded border px-2 py-0.5 text-xs font-medium transition"
                    style={{
                      backgroundColor: active
                        ? 'var(--accent-soft)'
                        : 'var(--bg-surface)',
                      borderColor: active
                        ? 'var(--accent)'
                        : 'var(--border-default)',
                      color: active
                        ? 'var(--accent-text)'
                        : 'var(--text-secondary)',
                    }}
                  >
                    {gt}
                  </button>
                );
              })}
            </div>

            {(
              [
                ['gravity', 'Gravity'],
                ['wonderRoom', 'Wonder Room'],
              ] as const
            ).map(([key, label]) => {
              const active = field.pseudoWeather[key].active;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    onUpdateField((next) => {
                      next.pseudoWeather[key].active = !next.pseudoWeather[key].active;
                      return next;
                    })
                  }
                  className="rounded border px-2 py-0.5 text-xs font-medium transition"
                  style={{
                    backgroundColor: active
                      ? 'var(--accent-soft)'
                      : 'var(--bg-surface)',
                    borderColor: active
                      ? 'var(--accent)'
                      : 'var(--border-default)',
                    color: active
                      ? 'var(--accent-text)'
                      : 'var(--text-secondary)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {(
              [
                ['player', t('yourSide')],
                ['boss', t('bossSide')],
              ] as const
            ).map(([side, label]) => {
              const sc = field.sideConditions[side];
              const pillStyle = (active: boolean) => ({
                backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                borderColor: active ? 'var(--accent)' : 'var(--border-default)',
                color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
              });

              return (
                <div
                  key={side}
                  className="flex flex-wrap items-center gap-1.5 rounded-md border px-2.5 py-2"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <span
                    className="mr-1 text-[11px] font-bold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {label}:
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleSideBool(side, 'stealthRock')}
                    className="rounded border px-2 py-0.5 text-[11px] font-medium"
                    style={pillStyle(sc.stealthRock)}
                  >
                    Stealth Rock
                  </button>
                  <button
                    type="button"
                    onClick={() => cycleSpikes(side)}
                    className="rounded border px-2 py-0.5 font-mono text-[11px] font-medium"
                    style={pillStyle(sc.spikes > 0)}
                  >
                    Spikes {sc.spikes}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSideBool(side, 'reflect')}
                    className="rounded border px-2 py-0.5 text-[11px] font-medium"
                    style={pillStyle(sc.reflect)}
                  >
                    Reflect
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSideBool(side, 'lightScreen')}
                    className="rounded border px-2 py-0.5 text-[11px] font-medium"
                    style={pillStyle(sc.lightScreen)}
                  >
                    Light Screen
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSideBool(side, 'auroraVeil')}
                    className="rounded border px-2 py-0.5 text-[11px] font-medium"
                    style={pillStyle(sc.auroraVeil)}
                  >
                    Aurora Veil
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
