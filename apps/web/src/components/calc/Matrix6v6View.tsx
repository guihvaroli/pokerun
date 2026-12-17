import { useMemo } from 'react';
import type {
  HardcoreFieldCondition,
  PokemonInstance,
  TrainerBattle,
} from '@pokerun/shared';
import {
  calculateMatrix6v6,
  type MatrixCellSummary,
} from '../../engine/damageEngine';
import { useI18n } from '../../i18n/I18nContext';
import {
  applyFighterOverride,
  type FighterOverride,
} from '../../hooks/useBattleState';
import { getPokemonSpriteUrl } from '../../utils/sprites';
import { SpriteImage } from '../common/SpriteImage';

interface Matrix6v6ViewProps {
  party: PokemonInstance[];
  boss: TrainerBattle;
  field: HardcoreFieldCondition;
  playerOverrides: Record<string, FighterOverride>;
  bossOverrides: Record<string, FighterOverride>;
  onSelectMatchup: (playerIdx: number, bossIdx: number) => void;
}

function getCellColors(tier: MatrixCellSummary['tacticalTier']): {
  bg: string;
  border: string;
  stripe: string;
} {
  switch (tier) {
    case 'guaranteed-ohko-fast':
      return {
        bg: 'var(--ok-bg)',
        border: 'var(--ok-border)',
        stripe: '#2fa86e',
      };
    case 'guaranteed-ohko-slow':
      return {
        bg: 'var(--ok-bg)',
        border: 'var(--border-default)',
        stripe: '#2fa86e',
      };
    case 'ohko-roll':
      return {
        bg: 'var(--warn-bg)',
        border: 'var(--warn-border)',
        stripe: '#d99b26',
      };
    case 'danger-ohko':
      return {
        bg: 'var(--danger-bg)',
        border: 'var(--danger-border)',
        stripe: '#d94343',
      };
    case 'neutral':
    default:
      return {
        bg: 'var(--bg-surface)',
        border: 'var(--border-subtle)',
        stripe: 'transparent',
      };
  }
}

export function Matrix6v6View({
  party,
  boss,
  field,
  playerOverrides,
  bossOverrides,
  onSelectMatchup,
}: Matrix6v6ViewProps) {
  const { t } = useI18n();
  const effectiveParty = useMemo(
    () => party.map((m) => applyFighterOverride(m, playerOverrides[m.id])),
    [party, playerOverrides],
  );

  const effectiveBossTeam = useMemo(
    () => boss.team.map((m) => applyFighterOverride(m, bossOverrides[m.id])),
    [boss.team, bossOverrides],
  );

  const matrix = useMemo(
    () => calculateMatrix6v6(effectiveParty, effectiveBossTeam, field),
    [effectiveParty, effectiveBossTeam, field],
  );

  return (
    <div className="space-y-3">
      {/* Legenda limpa */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2 text-xs"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-default)',
        }}
      >
        <div
          className="flex flex-wrap items-center gap-4"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm border"
              style={{
                backgroundColor: 'var(--ok-bg)',
                borderColor: 'var(--ok-border)',
              }}
            />
            {t('guaranteedOhko')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm border"
              style={{
                backgroundColor: 'var(--warn-bg)',
                borderColor: 'var(--warn-border)',
              }}
            />
            {t('ohkoRoll')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm border"
              style={{
                backgroundColor: 'var(--danger-bg)',
                borderColor: 'var(--danger-border)',
              }}
            />
            {t('dangerOhko')}
          </span>
          <span>
            <strong className="font-mono" style={{ color: 'var(--ok-text)' }}>
              &gt;
            </strong>{' '}
            {t('faster')} ·{' '}
            <strong className="font-mono" style={{ color: 'var(--danger-text)' }}>
              &lt;
            </strong>{' '}
            {t('slower')}
            {field.pseudoWeather.trickRoom.active ? ' (Trick Room)' : ''}
          </span>
        </div>

        <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {t('clickCellHint')}
        </span>
      </div>

      {/* Tabela Editorial 6v6 */}
      <div
        className="overflow-x-auto rounded-xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <table className="w-full min-w-[820px] border-collapse">
          <thead>
            <tr
              className="border-b"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <th
                className="sticky left-0 z-10 w-36 border-r px-3 py-2.5 text-left text-[11px] font-bold tracking-wider uppercase sm:w-40 sm:px-3.5"
                style={{
                  color: 'var(--text-secondary)',
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-default)',
                }}
              >
                Seu Time \ Boss
              </th>
              {effectiveBossTeam.map((bossMon) => (
                <th
                  key={bossMon.id}
                  className="border-l px-2.5 py-2 text-left"
                  style={{ borderColor: 'var(--border-default)' }}
                >
                  <div className="flex items-center gap-2">
                    <SpriteImage
                      src={getPokemonSpriteUrl(bossMon)}
                      alt={bossMon.species}
                      size={30}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-1">
                        <span
                          className="truncate text-xs font-bold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {bossMon.species}
                        </span>
                        <span
                          className="font-mono text-[10px] tabular-nums"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Lv.{bossMon.level}
                        </span>
                      </div>
                      <p
                        className="truncate text-[10px] font-normal"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {bossMon.item || bossMon.ability || '—'}
                      </p>
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {effectiveParty.map((playerMon, pIdx) => (
              <tr
                key={playerMon.id}
                className="border-t"
                style={{ borderColor: 'var(--border-default)' }}
              >
                <td
                  className="sticky left-0 z-10 border-r px-2.5 py-2 align-middle sm:px-3"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-default)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <SpriteImage
                      src={getPokemonSpriteUrl(playerMon)}
                      alt={playerMon.species}
                      size={30}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-1">
                        <span
                          className="truncate text-xs font-bold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {playerMon.species}
                        </span>
                        <span
                          className="font-mono text-[10px] tabular-nums"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Lv.{playerMon.level}
                        </span>
                      </div>
                      <p
                        className="truncate text-[10px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {playerMon.item || playerMon.ability || '—'}
                      </p>
                    </div>
                  </div>
                </td>

                {matrix[pIdx]?.map((cell, bIdx) => {
                  const colors = getCellColors(cell.tacticalTier);
                  const speedStyle =
                    cell.speedRelation === '>'
                      ? {
                          backgroundColor: 'var(--ok-bg)',
                          color: 'var(--ok-text)',
                          borderColor: 'var(--ok-border)',
                        }
                      : cell.speedRelation === '<'
                        ? {
                            backgroundColor: 'var(--danger-bg)',
                            color: 'var(--danger-text)',
                            borderColor: 'var(--danger-border)',
                          }
                        : {
                            backgroundColor: 'var(--warn-bg)',
                            color: 'var(--warn-text)',
                            borderColor: 'var(--warn-border)',
                          };

                  const offense = cell.bestOffense;
                  const threat = cell.worstThreat;

                  return (
                    <td
                      key={`${playerMon.id}-${cell.bossMonId}`}
                      className="border-l p-1.5 align-top"
                      style={{ borderColor: 'var(--border-default)' }}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectMatchup(pIdx, bIdx)}
                        className="flex w-full flex-col gap-1.5 rounded-md border border-l-[3px] p-2 text-left transition hover:opacity-90"
                        style={{
                          backgroundColor: colors.bg,
                          borderColor: colors.border,
                          borderLeftColor: colors.stripe,
                        }}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="min-w-0">
                            {offense ? (
                              <>
                                <span
                                  className="block font-mono text-xs font-bold tabular-nums"
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  {offense.minPercent.toFixed(0)}–
                                  {offense.maxPercent.toFixed(0)}%
                                </span>
                                <span
                                  className="block truncate text-[10px]"
                                  style={{ color: 'var(--text-secondary)' }}
                                >
                                  {offense.moveName}
                                </span>
                              </>
                            ) : (
                              <span
                                className="text-[10px]"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                —
                              </span>
                            )}
                          </div>

                          <span
                            title={`Você: ${cell.playerEffectiveSpeed} Spe · Boss: ${cell.bossEffectiveSpeed} Spe`}
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded border font-mono text-[11px] font-bold"
                            style={speedStyle}
                          >
                            {cell.speedRelation}
                          </span>
                        </div>

                        <div
                          className="border-t pt-1"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <div className="flex items-baseline justify-between gap-1">
                            <span
                              className="text-[10px]"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              Toma
                            </span>
                            {threat ? (
                              <span
                                className="font-mono text-[11px] font-semibold tabular-nums"
                                style={{
                                  color: threat.isGuaranteedOhko
                                    ? 'var(--danger-text)'
                                    : threat.isOhkoRoll
                                      ? 'var(--warn-text)'
                                      : 'var(--text-secondary)',
                                }}
                              >
                                {threat.minPercent.toFixed(0)}–
                                {threat.maxPercent.toFixed(0)}%
                              </span>
                            ) : (
                              <span
                                className="text-[10px]"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                —
                              </span>
                            )}
                          </div>
                          {threat && (
                            <span
                              className="block truncate text-[10px]"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {threat.moveName}
                            </span>
                          )}
                        </div>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
