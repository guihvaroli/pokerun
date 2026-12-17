import { useMemo, useState } from 'react';
import {
  BookOpen,
  Box,
  Download,
  Plus,
  Search,
  Sword,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { HardcoreFieldCondition, PokemonInstance } from '@pokerun/shared';
import { calculateOneVsOne } from '../../engine/damageEngine';
import { useI18n } from '../../i18n/I18nContext';
import { getPokemonSpriteCandidates } from '../../utils/sprites';
import { SpriteImage } from '../common/SpriteImage';

interface PcBoxModalProps {
  isOpen: boolean;
  pcBox: PokemonInstance[];
  party: PokemonInstance[];
  selectedSlotIndex: number;
  defaultLevel: number;
  targetBossMon: PokemonInstance | null;
  field: HardcoreFieldCondition;
  onClose: () => void;
  onSavePartyToBox: () => number;
  onImportShowdownToBox: (
    text: string,
    defaultLevel?: number,
  ) => { ok: boolean; count: number; error?: string };
  onPutIntoParty: (boxMonId: string, targetSlotIndex: number) => void;
  onRemoveFromBox: (boxMonId: string) => void;
  onClearBox: () => void;
  onOpenBuildGuide?: (mon: PokemonInstance) => void;
}

interface BoxMatchupBadge {
  ohko: 'guaranteed' | 'roll' | 'none';
  outspeeds: boolean;
  bestMoveLabel: string;
  speedSummary: string;
}

export function PcBoxModal({
  isOpen,
  pcBox,
  party,
  selectedSlotIndex,
  defaultLevel,
  targetBossMon,
  field,
  onClose,
  onSavePartyToBox,
  onImportShowdownToBox,
  onPutIntoParty,
  onRemoveFromBox,
  onClearBox,
  onOpenBuildGuide,
}: PcBoxModalProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pcBox;
    return pcBox.filter(
      (m) =>
        m.species.toLowerCase().includes(q) ||
        m.ability.toLowerCase().includes(q) ||
        (m.item ?? '').toLowerCase().includes(q) ||
        m.moves.some((mv) => mv.toLowerCase().includes(q)),
    );
  }, [pcBox, search]);

  // Calcula OHKO e Outspeed de cada Pokémon da Box contra o Pokémon inimigo selecionado
  const matchupMap = useMemo(() => {
    const map = new Map<string, BoxMatchupBadge>();
    if (!isOpen || !targetBossMon) return map;

    for (const mon of filtered) {
      try {
        const res = calculateOneVsOne(mon, targetBossMon, field);
        let ohko: BoxMatchupBadge['ohko'] = 'none';
        let bestMoveLabel = '—';
        let bestMax = -1;

        for (const mv of res.playerMoves) {
          if (mv.category === 'Status') continue;
          if (mv.isGuaranteedOhko) {
            ohko = 'guaranteed';
          } else if (mv.isOhkoRoll && ohko === 'none') {
            ohko = 'roll';
          }
          if (mv.maxPercent > bestMax) {
            bestMax = mv.maxPercent;
            bestMoveLabel = `${mv.moveName} (${mv.minPercent}–${mv.maxPercent}%)`;
          }
        }

        const outspeeds = res.speed.relation === '>';
        const speedSummary = `${res.speed.player.effectiveSpeed} vs ${res.speed.boss.effectiveSpeed} Spe`;

        map.set(mon.id, { ohko, outspeeds, bestMoveLabel, speedSummary });
      } catch {
        // ignore calc errors on exotic species
      }
    }
    return map;
  }, [isOpen, filtered, targetBossMon, field]);

  if (!isOpen) return null;

  const targetSlotLabel =
    party.length < 6
      ? t('slotEmptyLabel', { slot: party.length + 1 })
      : t('slotOccupiedLabel', {
          slot: selectedSlotIndex + 1,
          species: party[selectedSlotIndex]?.species ?? t('currentWord'),
        });

  const handleSaveParty = () => {
    const added = onSavePartyToBox();
    setFeedback(
      added > 0
        ? t('pcBoxSavedParty', { count: added })
        : t('pcBoxAllAlreadyInBox'),
    );
  };

  const handleImport = () => {
    const res = onImportShowdownToBox(importText, defaultLevel);
    if (!res.ok) {
      setFeedback(res.error ?? t('pcBoxImportError'));
      return;
    }
    setImportText('');
    setShowImport(false);
    setFeedback(t('pcBoxImportedCount', { count: res.count }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.6)' }}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5"
          style={{ borderColor: 'var(--border-default)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Box className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <h2
              className="text-sm font-bold"
              style={{ color: 'var(--text-primary)' }}
            >
              {t('pcBoxTitle', { count: pcBox.length })}
            </h2>
            {targetBossMon && (
              <span
                className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-secondary)',
                }}
              >
                vs {targetBossMon.species} Lv.{targetBossMon.level}
              </span>
            )}
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              · {t('clickToSendSlot', { slot: targetSlotLabel })}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 transition hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Toolbar + Legenda */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-2.5"
          style={{
            backgroundColor: 'var(--bg-app)',
            borderColor: 'var(--border-default)',
          }}
        >
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('filterBoxPlaceholder')}
              className="w-full rounded-md border py-1.5 pr-3 pl-8 text-xs focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            <span className="inline-flex items-center gap-1" title={t('pcBoxOhkoTooltip')}>
              <Sword className="h-3.5 w-3.5 text-emerald-400" />
              OHKO
            </span>
            <span className="inline-flex items-center gap-1" title={t('pcBoxRollTooltip')}>
              <Sword className="h-3.5 w-3.5 text-amber-400" />
              Roll
            </span>
            <span className="inline-flex items-center gap-1" title={t('pcBoxOutspeedTooltip')}>
              <Zap className="h-3.5 w-3.5 text-emerald-400" />
              Outspeed
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {party.length > 0 && (
              <button
                type="button"
                onClick={handleSaveParty}
                className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Download className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                {t('saveParty')}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowImport((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-on)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              {t('showdown')}
            </button>

            {pcBox.length > 0 && (
              <button
                type="button"
                onClick={onClearBox}
                title={t('pcBoxClearBoxTitle')}
                className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div
            className="border-b px-5 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border-default)',
              color: 'var(--accent-text)',
            }}
          >
            {feedback}
          </div>
        )}

        {/* Área de importação Showdown */}
        {showImport && (
          <div
            className="space-y-2 border-b px-5 py-3"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
            }}
          >
            <textarea
              rows={4}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={t('pcBoxShowdownPlaceholder')}
              className="w-full rounded-md border p-2.5 font-mono text-xs focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-primary)',
              }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="rounded-md border px-3 py-1 text-xs font-medium"
                style={{
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-secondary)',
                }}
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleImport}
                className="rounded-md px-3 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-on)',
                }}
              >
                {t('pcBoxAddToBox')}
              </button>
            </div>
          </div>
        )}

        {/* Grid estilo PC Box (6 colunas × N linhas, sprites pixelizados pequenos) */}
        <div className="flex-1 overflow-y-auto p-5">
          {filtered.length === 0 ? (
            <div
              className="rounded-lg border border-dashed py-12 text-center text-xs"
              style={{
                borderColor: 'var(--border-default)',
                color: 'var(--text-muted)',
              }}
            >
              {pcBox.length === 0
                ? t('emptyBoxHint')
                : t('noBoxMatch')}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {filtered.map((mon) => {
                const badge = matchupMap.get(mon.id);
                const tooltipLines = [
                  `${mon.species} Lv.${mon.level} (${mon.nature})`,
                  `${mon.ability || t('noAbility')} · ${mon.item || t('noItem')}`,
                  mon.moves.length > 0 ? mon.moves.join(' / ') : t('pcBoxNoMoves'),
                  badge ? t('pcBoxBestMoveLabel', { move: badge.bestMoveLabel }) : '',
                  badge ? t('pcBoxSpeedLabel', { speed: badge.speedSummary }) : '',
                ]
                  .filter(Boolean)
                  .join('\n');

                return (
                  <div
                    key={mon.id}
                    title={tooltipLines}
                    className="group relative flex flex-col items-center rounded-lg border p-2 transition hover:scale-[1.03]"
                    style={{
                      backgroundColor: 'var(--bg-app)',
                      borderColor:
                        badge?.ohko === 'guaranteed' && badge.outspeeds
                          ? 'var(--ok-border)'
                          : 'var(--border-default)',
                    }}
                  >
                    {/* Botão discreto de Guia de Build no canto superior esquerdo */}
                    {onOpenBuildGuide && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenBuildGuide(mon);
                        }}
                        title={t('buildGuideTitle')}
                        className="absolute top-1 left-1 rounded p-0.5 opacity-0 transition group-hover:opacity-85 hover:opacity-100"
                        style={{ color: 'var(--accent)' }}
                      >
                        <BookOpen className="h-3 w-3" />
                      </button>
                    )}

                    {/* Botão discreto de remover no canto superior direito */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveFromBox(mon.id);
                      }}
                      title="Remover da Box"
                      className="absolute top-1 right-1 rounded p-0.5 opacity-0 transition group-hover:opacity-80 hover:opacity-100"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <X className="h-3 w-3" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onPutIntoParty(
                          mon.id,
                          party.length < 6 ? party.length : selectedSlotIndex,
                        );
                        onClose();
                      }}
                      className="flex w-full flex-col items-center gap-1 focus:outline-none"
                    >
                      {/* Sprite pixelizado pequeno estilo PC Box */}
                      <div style={{ imageRendering: 'pixelated' }}>
                        <SpriteImage
                          candidates={getPokemonSpriteCandidates(mon, true)}
                          alt={mon.species}
                          size={44}
                          animateFallback
                        />
                      </div>

                      <span
                        className="w-full truncate text-center text-[11px] font-bold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {mon.species}
                      </span>

                      {/* Indicadores táticos embaixo do Pokémon: Espadinha (OHKO) + Raio (Outspeed) */}
                      <div className="flex h-4 items-center justify-center gap-1.5">
                        {badge?.ohko === 'guaranteed' && (
                          <span title={`OHKO garantido: ${badge.bestMoveLabel}`}>
                            <Sword className="h-3.5 w-3.5 text-emerald-400" />
                          </span>
                        )}
                        {badge?.ohko === 'roll' && (
                          <span title={`Roll de OHKO: ${badge.bestMoveLabel}`}>
                            <Sword className="h-3.5 w-3.5 text-amber-400" />
                          </span>
                        )}
                        {badge?.outspeeds && (
                          <span title={`Outspeed (${badge.speedSummary})`}>
                            <Zap className="h-3.5 w-3.5 text-emerald-400" />
                          </span>
                        )}
                        {!badge?.outspeeds && badge?.ohko === 'none' && (
                          <span
                            className="font-mono text-[10px]"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            Lv.{mon.level}
                          </span>
                        )}
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
