import { useRef, useState } from 'react';
import { AlertTriangle, Box, ClipboardPaste, FileUp, Gamepad2, Globe, Settings, Skull, Trash2 } from 'lucide-react';
import type { PokemonInstance, SyncSource } from '@pokerun/shared';
import { useI18n } from '../../i18n/I18nContext';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../../i18n/translations';
import { getPokemonSpriteCandidates } from '../../utils/sprites';
import { STATUS_COLORS } from '../../utils/typeColors';
import { SpriteImage } from '../common/SpriteImage';

interface LivePartyBarProps {
  party: PokemonInstance[];
  selectedPlayerIndex: number;
  onSelectPlayerIndex: (index: number) => void;
  source: SyncSource;
  lastSyncAt: string | null;
  lastNote: string | null;
  levelCap: number;
  boxCount: number;
  isWebEmuOpen: boolean;
  nuzlockeEnabled: boolean;
  isNuzlockePageOpen: boolean;
  onOpenImportParty: () => void;
  onOpenPcBox: () => void;
  onOpenSettings: () => void;
  onToggleNuzlockePage: () => void;
  onToggleWebEmu: () => void;
  onUploadSav: (file: File) => Promise<{ ok: boolean; count: number; error?: string }>;
  onClearParty: () => void;
}

const SOURCE_LABELS: Record<SyncSource, string> = {
  'mgba-lua': 'mGBA Web RAM',
  'sav-watcher': 'Save .sav',
  simulator: 'Simulador',
  manual: 'Manual',
};

function formatTime(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('pt-BR', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

export function LivePartyBar({
  party,
  selectedPlayerIndex,
  onSelectPlayerIndex,
  source,
  lastSyncAt,
  lastNote,
  levelCap,
  boxCount,
  isWebEmuOpen,
  nuzlockeEnabled,
  isNuzlockePageOpen,
  onOpenImportParty,
  onOpenPcBox,
  onOpenSettings,
  onToggleNuzlockePage,
  onToggleWebEmu,
  onUploadSav,
  onClearParty,
}: LivePartyBarProps) {
  const { lang, setLang, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [savError, setSavError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await onUploadSav(file);
    setSavError(res.ok ? null : (res.error ?? 'Erro ao ler .sav'));
  };
  const statusInfo =
    isWebEmuOpen
      ? { label: t('emulatorActive'), dotColor: '#22a06b' }
      : party.length > 0
        ? { label: t('teamLoaded'), dotColor: '#22a06b' }
        : { label: t('waitingTeam'), dotColor: '#d99b26' };

  const timeText = formatTime(lastSyncAt);

  return (
    <header
      className="shrink-0 border-b px-5 py-3"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
      }}
    >
      {/* Linha superior ultra-enxuta */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-primary)' }}
          >
            {t('yourTeam')}
          </span>

          <span
            className="h-3.5 w-px"
            style={{ backgroundColor: 'var(--border-default)' }}
          />

          <div
            className="inline-flex items-center gap-1.5"
            title={lastNote ?? undefined}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: statusInfo.dotColor }}
            />
            <span
              className="font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              {statusInfo.label}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              · {SOURCE_LABELS[source]}
              {timeText ? ` (${timeText})` : ''}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".sav"
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
          />
          {savError && (
            <span
              className="text-[11px] font-medium"
              style={{ color: 'var(--danger-text)' }}
            >
              {savError}
            </span>
          )}
          {party.length > 0 && (
            <button
              type="button"
              onClick={onClearParty}
              title="Limpar time carregado"
              className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-secondary)',
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('clear')}
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            <FileUp className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            {t('attachSav')}
          </button>
          {nuzlockeEnabled && (
            <button
              type="button"
              onClick={onToggleNuzlockePage}
              className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
              style={
                isNuzlockePageOpen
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
              <Skull className="h-3.5 w-3.5" />
              {t('nuzlocke')}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleWebEmu}
            className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
            style={
              isWebEmuOpen
                ? {
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }
                : {
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }
            }
          >
            <Gamepad2 className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            {t('webEmulator')}
          </button>
          <button
            type="button"
            onClick={onOpenPcBox}
            className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            <Box className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            {t('pcBox')}{boxCount > 0 ? ` (${boxCount})` : ''}
          </button>
          <button
            type="button"
            onClick={onOpenImportParty}
            className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            <ClipboardPaste className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            {t('showdown')}
          </button>

          {/* Seletor rápido de idioma */}
          <div
            className="inline-flex items-center gap-1 rounded-md border px-1.5 py-1"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-secondary)',
            }}
            title={t('selectLanguage')}
          >
            <Globe className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <select
              aria-label={t('selectLanguage')}
              value={lang}
              onChange={(e) => setLang(e.target.value as LanguageCode)}
              className="cursor-pointer bg-transparent text-[11px] font-bold focus:outline-none"
              style={{ color: 'var(--text-primary)' }}
            >
              {SUPPORTED_LANGUAGES.map((item) => (
                <option
                  key={item.code}
                  value={item.code}
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {item.shortLabel}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            title={t('runSettings')}
            className="inline-flex items-center justify-center rounded-md border p-1.5 transition hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-secondary)',
            }}
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 6 slots limpos e legíveis (3 colunas quando mGBA Web está aberto para não cortar nomes) */}
      <div
        className={
          isWebEmuOpen
            ? 'mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3'
            : 'mt-2.5 grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-6'
        }
      >
        {Array.from({ length: 6 }).map((_, idx) => {
          const mon = party[idx];
          if (!mon) {
            return (
              <div
                key={`empty-${idx}`}
                className="flex h-[64px] items-center justify-center rounded-lg border border-dashed text-[11px]"
                style={{
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-muted)',
                  backgroundColor: 'var(--bg-app)',
                }}
              >
                {t('emptySlot')}
              </div>
            );
          }

          const isSelected = idx === selectedPlayerIndex;
          const hpPct =
            mon.maxHp > 0
              ? Math.max(0, Math.min(100, Math.round((mon.currentHp / mon.maxHp) * 100)))
              : 100;
          const overCap = mon.level > levelCap;
          const hpBarColor =
            hpPct > 50 ? '#2fa86e' : hpPct > 20 ? '#d99b26' : '#d94343';

          return (
            <button
              key={mon.id}
              type="button"
              onClick={() => onSelectPlayerIndex(idx)}
              className="flex flex-col justify-between rounded-lg border px-3 py-2 text-left transition"
              style={{
                backgroundColor: isSelected
                  ? 'var(--accent-soft)'
                  : 'var(--bg-app)',
                borderColor: isSelected
                  ? 'var(--accent)'
                  : 'var(--border-default)',
                boxShadow: isSelected
                  ? 'inset 0 2px 0 0 var(--accent)'
                  : 'none',
              }}
            >
              <div className="flex items-center gap-2">
                <SpriteImage
                  candidates={getPokemonSpriteCandidates(mon, true)}
                  alt={mon.species}
                  size={38}
                  animateFallback
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="truncate text-xs font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {mon.species}
                    </span>

                    <div className="flex shrink-0 items-center gap-1">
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
                      <span
                        title={
                          overCap
                            ? `Acima do Level Cap (${levelCap}) do boss selecionado`
                            : `Nível ${mon.level}`
                        }
                        className="inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold tabular-nums"
                        style={{
                          color: overCap
                            ? 'var(--danger-text)'
                            : 'var(--text-secondary)',
                        }}
                      >
                        {overCap && <AlertTriangle className="h-3 w-3" />}
                        Lv.{mon.level}
                      </span>
                    </div>
                  </div>

                  <div
                    className="mt-0.5 truncate text-[11px]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {mon.item || mon.ability || 'Sem item'}
                  </div>
                </div>
              </div>

              <div className="mt-2 flex items-center gap-2">
                <div
                  className="h-1.5 flex-1 overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--border-subtle)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${hpPct}%`, backgroundColor: hpBarColor }}
                  />
                </div>
                <span
                  className="font-mono text-[10px] font-semibold tabular-nums"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {hpPct}%
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </header>
  );
}
