import type { MoveCalcSummary } from '../../engine/damageEngine';
import { useI18n } from '../../i18n/I18nContext';
import { getMoveTooltip, type DexDescriptionsBundle } from '../../utils/dexTooltips';
import { getTypeDotColor } from '../../utils/typeColors';
import { InfoTooltip } from '../common/InfoTooltip';

interface MoveResultRowProps {
  move: MoveCalcSummary;
  perspective: 'offense' | 'threat';
  dexBundle?: DexDescriptionsBundle | null;
  onEnsureDexLoaded?: () => void;
}

export function MoveResultRow({
  move,
  perspective,
  dexBundle = null,
  onEnsureDexLoaded,
}: MoveResultRowProps) {
  const { lang } = useI18n();
  const isStatus = move.category === 'Status';
  const moveTip = getMoveTooltip(move.moveName, lang, dexBundle);

  const koStyle = (() => {
    if (isStatus || move.maxDamage === 0) {
      return {
        backgroundColor: 'var(--bg-subtle)',
        borderColor: 'var(--border-default)',
        color: 'var(--text-muted)',
      };
    }

    if (perspective === 'offense') {
      if (move.isGuaranteedOhko) {
        return {
          backgroundColor: 'var(--ok-bg)',
          borderColor: 'var(--ok-border)',
          color: 'var(--ok-text)',
        };
      }
      if (move.isOhkoRoll) {
        return {
          backgroundColor: 'var(--warn-bg)',
          borderColor: 'var(--warn-border)',
          color: 'var(--warn-text)',
        };
      }
      return {
        backgroundColor: 'var(--bg-subtle)',
        borderColor: 'var(--border-default)',
        color: 'var(--text-secondary)',
      };
    }

    // Perspectiva de ameaça (Boss atacando você)
    if (move.isGuaranteedOhko) {
      return {
        backgroundColor: 'var(--danger-bg)',
        borderColor: 'var(--danger-border)',
        color: 'var(--danger-text)',
      };
    }
    if (move.isOhkoRoll) {
      return {
        backgroundColor: 'var(--warn-bg)',
        borderColor: 'var(--warn-border)',
        color: 'var(--warn-text)',
      };
    }
    return {
      backgroundColor: 'var(--bg-subtle)',
      borderColor: 'var(--border-default)',
      color: 'var(--text-secondary)',
    };
  })();

  const barRemColor =
    move.remainingHpAfterMaxPct === 0
      ? '#d94343'
      : move.remainingHpAfterMaxPct <= 25
        ? '#d99b26'
        : '#2fa86e';

  return (
    <div className="py-2.5 first:pt-1 last:pb-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            title={move.moveType}
            style={{ backgroundColor: getTypeDotColor(move.moveType) }}
          />
          <InfoTooltip
            title={move.moveName}
            subtitle={moveTip.metaLine}
            description={moveTip.description}
            onBeforeOpen={onEnsureDexLoaded}
          >
            <span
              className="truncate text-sm font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              {move.moveName}
            </span>
          </InfoTooltip>
          <span
            className="font-mono text-[11px]"
            style={{ color: 'var(--text-muted)' }}
          >
            {move.moveType} ·{' '}
            {move.category === 'Physical'
              ? 'Phy'
              : move.category === 'Special'
                ? 'Spe'
                : 'Status'}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {!isStatus && (
            <span
              className="font-mono text-sm font-bold tabular-nums"
              style={{ color: 'var(--text-primary)' }}
            >
              {move.minPercent.toFixed(1)}% – {move.maxPercent.toFixed(1)}%
            </span>
          )}
          <span
            className="rounded border px-2 py-0.5 text-[11px] font-semibold"
            style={koStyle}
          >
            {move.koText}
          </span>
        </div>
      </div>

      {/* Barra fina e limpa de vida restante */}
      {!isStatus && (
        <div className="mt-1.5 flex items-center gap-3">
          <div
            className="relative h-1.5 flex-1 overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <div
              className="absolute inset-y-0 left-0 opacity-35"
              style={{
                width: `${Math.min(100, move.remainingHpAfterMinPct)}%`,
                backgroundColor: barRemColor,
              }}
            />
            <div
              className="absolute inset-y-0 left-0 transition-all"
              style={{
                width: `${Math.min(100, move.remainingHpAfterMaxPct)}%`,
                backgroundColor: barRemColor,
              }}
            />
          </div>
          <span
            className="w-24 text-right font-mono text-[11px] tabular-nums"
            style={{ color: 'var(--text-muted)' }}
          >
            HP {move.remainingHpAfterMaxPct.toFixed(0)}–
            {move.remainingHpAfterMinPct.toFixed(0)}%
          </span>
        </div>
      )}
    </div>
  );
}
