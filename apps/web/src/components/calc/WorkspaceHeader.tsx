import { useState } from 'react';
import { Check, Grid3X3, Share2, Swords } from 'lucide-react';
import { getPermanentFieldBadges, type TrainerBattle } from '@pokerun/shared';
import { useI18n } from '../../i18n/I18nContext';
import { SpriteImage } from '../common/SpriteImage';

export type CalcViewMode = '1v1' | 'matrix';

interface WorkspaceHeaderProps {
  boss: TrainerBattle;
  viewMode: CalcViewMode;
  onChangeViewMode: (mode: CalcViewMode) => void;
}

export function WorkspaceHeader({
  boss,
  viewMode,
  onChangeViewMode,
}: WorkspaceHeaderProps) {
  const { t } = useI18n();
  const [copiedLink, setCopiedLink] = useState(false);
  const permBadges = getPermanentFieldBadges(boss.fieldConditions);

  const handleCopyBossLink = async () => {
    const shareUrl = `${window.location.origin}/?boss=${encodeURIComponent(boss.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <SpriteImage
            src={boss.spriteUrl}
            alt={boss.name}
            size={56}
            framed
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                className="text-xl font-bold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                {boss.name}
              </h2>

              <span
                className="rounded px-2 py-0.5 font-mono text-xs font-semibold tabular-nums"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-default)',
                }}
              >
                Cap {boss.levelCap}
              </span>

              {permBadges.map((badge) => (
                <span
                  key={badge.label}
                  className="rounded px-2 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {t('permanent')}: {badge.label}
                </span>
              ))}

              <button
                type="button"
                onClick={() => void handleCopyBossLink()}
                title={t('share')}
                className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: copiedLink ? 'var(--ok-bg)' : 'var(--bg-app)',
                  borderColor: copiedLink ? 'var(--ok-border)' : 'var(--border-default)',
                  color: copiedLink ? 'var(--ok-text)' : 'var(--text-secondary)',
                }}
              >
                {copiedLink ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Share2 className="h-3 w-3" />
                )}
                {copiedLink ? t('copied') : t('share')}
              </button>
            </div>

            <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
              #{String(boss.order).padStart(2, '0')} · {boss.split} · {boss.location} ·{' '}
              {boss.format} ({boss.team.length} Pokémon)
            </p>
          </div>
        </div>

        {/* Alternância de Abas Clean */}
        <div
          className="inline-flex shrink-0 rounded-lg border p-1"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <button
            type="button"
            onClick={() => onChangeViewMode('1v1')}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition"
            style={{
              backgroundColor: viewMode === '1v1' ? 'var(--accent)' : 'transparent',
              color: viewMode === '1v1' ? 'var(--accent-on)' : 'var(--text-secondary)',
            }}
          >
            <Swords className="h-3.5 w-3.5" />
            {t('view1v1')}
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('matrix')}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition"
            style={{
              backgroundColor: viewMode === 'matrix' ? 'var(--accent)' : 'transparent',
              color: viewMode === 'matrix' ? 'var(--accent-on)' : 'var(--text-secondary)',
            }}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            {t('viewMatrix')}
          </button>
        </div>
      </div>

      {/* Nota tática editorial discreta */}
      {boss.notes && (
        <div
          className="rounded-r-md border-l-[3px] px-3.5 py-2 text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderLeftColor: 'var(--accent)',
            borderTop: '1px solid var(--border-subtle)',
            borderRight: '1px solid var(--border-subtle)',
            borderBottom: '1px solid var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {boss.notes}
        </div>
      )}
    </div>
  );
}
