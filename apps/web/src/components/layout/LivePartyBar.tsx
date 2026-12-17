import { memo, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  ChevronDown,
  ClipboardPaste,
  FileUp,
  Gamepad2,
  PanelLeft,
  PanelLeftClose,
  Settings,
  Skull,
  Trash2,
  Upload,
} from 'lucide-react';
import type { PokemonInstance, SyncSource } from '@pokerun/shared';
import { useI18n } from '../../i18n/I18nContext';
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
  isSidebarOpen: boolean;
  isWebEmuOpen: boolean;
  nuzlockeEnabled: boolean;
  isNuzlockePageOpen: boolean;
  onToggleSidebar: () => void;
  onOpenImportParty: () => void;
  onOpenPcBox: () => void;
  onOpenSettings: () => void;
  onToggleNuzlockePage: () => void;
  onToggleWebEmu: () => void;
  onUploadSav: (file: File) => Promise<{ ok: boolean; count: number; error?: string }>;
  onClearParty: () => void;
}

const SOURCE_LABELS: Record<SyncSource, string> = {
  'mgba-lua': 'Web Emu RAM',
  'sav-watcher': '.sav',
  simulator: 'Sim',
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

export const LivePartyBar = memo(function LivePartyBar({
  party,
  selectedPlayerIndex,
  onSelectPlayerIndex,
  source,
  lastSyncAt,
  lastNote,
  levelCap,
  boxCount,
  isSidebarOpen,
  isWebEmuOpen,
  nuzlockeEnabled,
  isNuzlockePageOpen,
  onToggleSidebar,
  onOpenImportParty,
  onOpenPcBox,
  onOpenSettings,
  onToggleNuzlockePage,
  onToggleWebEmu,
  onUploadSav,
  onClearParty,
}: LivePartyBarProps) {
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const importMenuRef = useRef<HTMLDivElement | null>(null);
  const [savError, setSavError] = useState<string | null>(null);
  const [importMenuOpen, setImportMenuOpen] = useState(false);

  useEffect(() => {
    if (!importMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (importMenuRef.current && !importMenuRef.current.contains(e.target as Node)) {
        setImportMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [importMenuOpen]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await onUploadSav(file);
    setSavError(res.ok ? null : (res.error ?? t('emuSavReadFail')));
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
      className="shrink-0 border-b px-2.5 py-2 sm:px-4 sm:py-2.5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
      }}
    >
      {/* Linha superior enxuta */}
      <div className="flex items-center justify-between gap-1.5 sm:flex-wrap sm:gap-2">
        <div className="flex min-w-0 items-center gap-2 text-xs sm:gap-2.5">
          <button
            type="button"
            onClick={onToggleSidebar}
            title={isSidebarOpen ? 'Recolher lista de bosses' : 'Mostrar lista de bosses'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition hover:opacity-80 sm:h-7 sm:w-7"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-secondary)',
            }}
          >
            {isSidebarOpen ? (
              <PanelLeftClose className="h-3.5 w-3.5" />
            ) : (
              <PanelLeft className="h-3.5 w-3.5" />
            )}
          </button>

          <span
            className="truncate text-[11px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-primary)' }}
          >
            {t('yourTeam')}
          </span>

          <span
            className="hidden h-3.5 w-px sm:inline-block"
            style={{ backgroundColor: 'var(--border-default)' }}
          />

          <div
            className="hidden items-center gap-1.5 sm:inline-flex"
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

        <div className="flex shrink-0 items-center gap-1 sm:flex-wrap sm:gap-1.5">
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

          {/* Menu unificado de Importação (.sav / Showdown / Limpar) */}
          <div ref={importMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setImportMenuOpen((v) => !v)}
              title=".sav / Showdown"
              className="inline-flex h-8 items-center gap-1 rounded-md border px-2 text-xs font-semibold transition hover:opacity-85 sm:h-auto sm:gap-1.5 sm:px-2.5 sm:py-1"
              style={{
                backgroundColor: importMenuOpen ? 'var(--accent-soft)' : 'var(--bg-app)',
                borderColor: importMenuOpen ? 'var(--accent)' : 'var(--border-default)',
                color: importMenuOpen ? 'var(--accent-text)' : 'var(--text-primary)',
              }}
            >
              <Upload className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span className="hidden sm:inline">.sav / Showdown</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </button>

            {importMenuOpen && (
              <div
                className="absolute right-0 z-40 mt-1.5 w-44 overflow-hidden rounded-lg border py-1 shadow-lg"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setImportMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium transition hover:opacity-80"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <FileUp className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  {t('attachSav')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportMenuOpen(false);
                    onOpenImportParty();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium transition hover:opacity-80"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <ClipboardPaste className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  {t('showdown')}
                </button>
                {party.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setImportMenuOpen(false);
                      onClearParty();
                    }}
                    className="flex w-full items-center gap-2 border-t px-3 py-1.5 text-left text-xs font-medium transition hover:opacity-80"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--danger-text)',
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t('clear')}
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleWebEmu}
            title={t('webEmulator')}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-semibold transition hover:opacity-85 sm:h-auto sm:px-2.5 sm:py-1"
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
            <span className="hidden xs:inline sm:inline">{t('webEmulator')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenPcBox}
            title={t('pcBox')}
            className="inline-flex h-8 items-center gap-1 rounded-md border px-2 text-xs font-semibold transition hover:opacity-85 sm:h-auto sm:gap-1.5 sm:px-2.5 sm:py-1"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            <Box className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span className="hidden sm:inline">{t('pcBox')}</span>
            {boxCount > 0 && <span className="font-mono text-[11px]">({boxCount})</span>}
          </button>

          {nuzlockeEnabled && (
            <button
              type="button"
              onClick={onToggleNuzlockePage}
              title={t('nuzlocke')}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-semibold transition hover:opacity-85 sm:h-auto sm:px-2.5 sm:py-1"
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
              <span className="hidden sm:inline">{t('nuzlocke')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            title={t('runSettings')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border transition hover:opacity-85 sm:h-auto sm:w-auto sm:p-1.5"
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

      {/* 6 slots compactos: carrossel horizontal no mobile, grid no md+ */}
      <div
        className={
          isWebEmuOpen
            ? 'no-scrollbar mt-1.5 flex gap-1.5 overflow-x-auto pb-0.5 md:mt-2 md:grid md:grid-cols-3 md:overflow-visible md:pb-0'
            : 'no-scrollbar mt-1.5 flex gap-1.5 overflow-x-auto pb-0.5 md:mt-2 md:grid md:grid-cols-3 md:gap-2 md:overflow-visible md:pb-0 lg:grid-cols-6'
        }
      >
        {Array.from({ length: 6 }).map((_, idx) => {
          const mon = party[idx];
          if (!mon) {
            return (
              <div
                key={`empty-${idx}`}
                className="flex h-[52px] w-[124px] shrink-0 items-center justify-center rounded-lg border border-dashed text-[11px] md:w-auto"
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
              className="flex w-[136px] shrink-0 flex-col justify-between rounded-lg border px-2 py-1.5 text-left transition md:w-auto md:px-2.5"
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
                  size={32}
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
                            ? t('overCapTitle', { cap: levelCap })
                            : t('levelTooltip', { level: mon.level })
                        }
                        className="inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold tabular-nums"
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
                    className="truncate text-[10px]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {mon.item || mon.ability || t('noItem')}
                  </div>
                </div>
              </div>

              <div className="mt-1.5 flex items-center gap-1.5">
                <div
                  className="h-1 flex-1 overflow-hidden rounded-full"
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
});
