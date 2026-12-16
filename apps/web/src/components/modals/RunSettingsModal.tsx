import { useRef, useState } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  Flame,
  Globe,
  Image as ImageIcon,
  Settings,
  ShieldAlert,
  Skull,
  Tv,
  Upload,
  X,
} from 'lucide-react';
import type { RunSettings } from '../../hooks/useRunSettings';
import { useI18n } from '../../i18n/I18nContext';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../../i18n/translations';

const BACKUP_KEYS = [
  'rr41_defeated_bosses_v1',
  'rr41_selected_boss_v1',
  'rr41_player_starter_v1',
  'rr41_run_settings_v1',
  'rr41_nuzlocke_tracker_v1',
  'rr41_pc_box_v1',
  'rr41_manual_party_v1',
  'rr41_custom_bosses_v1',
] as const;

interface RunSettingsModalProps {
  isOpen: boolean;
  settings: RunSettings;
  onClose: () => void;
  onToggleHardcore: () => void;
  onToggleMgm: () => void;
  onToggleNuzlocke: () => void;
  onGenerateRunCard?: () => Promise<void>;
}

interface ToggleRowProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  badge?: string;
  onToggle: () => void;
}

function ToggleRow({
  icon,
  title,
  description,
  checked,
  disabled = false,
  badge,
  onToggle,
}: ToggleRowProps) {
  return (
    <div
      className="flex items-start justify-between gap-4 rounded-lg border p-3.5"
      style={{
        backgroundColor: 'var(--bg-app)',
        borderColor: checked ? 'var(--accent)' : 'var(--border-default)',
        opacity: disabled ? 0.85 : 1,
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className="mt-0.5 rounded-md p-1.5"
          style={{
            backgroundColor: checked ? 'var(--accent-soft)' : 'var(--bg-surface)',
            color: checked ? 'var(--accent)' : 'var(--text-muted)',
          }}
        >
          {icon}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="text-xs font-bold"
              style={{ color: 'var(--text-primary)' }}
            >
              {title}
            </span>
            {badge && (
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-text)',
                }}
              >
                {badge}
              </span>
            )}
          </div>
          <p
            className="mt-1 text-[11px] leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            {description}
          </p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={onToggle}
        className="relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none disabled:cursor-not-allowed"
        style={{
          backgroundColor: checked ? 'var(--accent)' : 'var(--border-strong)',
        }}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
            checked ? 'translate-x-4.5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function RunSettingsModal({
  isOpen,
  settings,
  onClose,
  onToggleHardcore,
  onToggleMgm,
  onToggleNuzlocke,
  onGenerateRunCard,
}: RunSettingsModalProps) {
  const { lang, setLang, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [overlayLayout, setOverlayLayout] = useState<'horizontal' | 'vertical'>('horizontal');
  const [overlayBg, setOverlayBg] = useState<'transparent' | 'chroma' | 'dark'>('transparent');
  const [copiedOverlay, setCopiedOverlay] = useState(false);

  if (!isOpen) return null;

  const overlayUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/overlay?layout=${overlayLayout}&bg=${overlayBg}`
      : `/overlay?layout=${overlayLayout}&bg=${overlayBg}`;

  const handleCopyOverlayUrl = async () => {
    try {
      await navigator.clipboard.writeText(overlayUrl);
      setCopiedOverlay(true);
      window.setTimeout(() => setCopiedOverlay(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleExportBackup = () => {
    const data: Record<string, string | null> = {};
    for (const key of BACKUP_KEYS) {
      try {
        data[key] = localStorage.getItem(key);
      } catch {
        data[key] = null;
      }
    }
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      storage: data,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rr41-run-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg('Backup da run exportado com sucesso!');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { storage?: Record<string, string | null> };
      if (!parsed || typeof parsed.storage !== 'object' || !parsed.storage) {
        setBackupMsg('Arquivo de backup inválido.');
        return;
      }
      for (const key of BACKUP_KEYS) {
        const val = parsed.storage[key];
        if (typeof val === 'string') {
          localStorage.setItem(key, val);
        } else if (val === null) {
          localStorage.removeItem(key);
        }
      }
      window.location.reload();
    } catch {
      setBackupMsg('Erro ao ler o arquivo JSON de backup.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.6)' }}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--border-default)' }}
        >
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <h2
              className="text-sm font-bold"
              style={{ color: 'var(--text-primary)' }}
            >
              {t('runSettingsTitle')}
            </h2>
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

        {/* Idioma + Toggles */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          <div
            className="flex items-center justify-between gap-4 rounded-lg border p-3.5"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
            }}
          >
            <div className="flex items-start gap-3">
              <div
                className="mt-0.5 rounded-md p-1.5"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <Globe className="h-4 w-4" />
              </div>
              <div>
                <span
                  className="text-xs font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {t('language')}
                </span>
                <p
                  className="mt-1 text-[11px] leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {t('languageDesc')}
                </p>
              </div>
            </div>

            <select
              aria-label={t('selectLanguage')}
              value={lang}
              onChange={(e) => setLang(e.target.value as LanguageCode)}
              className="shrink-0 rounded-md border px-2.5 py-1.5 text-xs font-semibold focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              {SUPPORTED_LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <ToggleRow
            icon={<Flame className="h-4 w-4" />}
            title={t('hardcoreMode')}
            description={t('hardcoreDesc')}
            checked={settings.hardcoreMode}
            badge={settings.hardcoreMode ? 'Hardcore' : 'Normal'}
            onToggle={onToggleHardcore}
          />

          <ToggleRow
            icon={<ShieldAlert className="h-4 w-4" />}
            title={t('mgmMode')}
            description={t('mgmDesc')}
            checked={settings.minimalGrindingMode}
            disabled={settings.hardcoreMode}
            badge={settings.hardcoreMode ? t('mgmRequiredBadge') : undefined}
            onToggle={onToggleMgm}
          />

          <ToggleRow
            icon={<Skull className="h-4 w-4" />}
            title={t('nuzlockeMode')}
            description={t('nuzlockeModeDesc')}
            checked={settings.nuzlockeMode}
            badge={settings.nuzlockeMode ? t('activeBadge') : undefined}
            onToggle={onToggleNuzlocke}
          />

          {/* Backup completo da Run (Bosses + Nuzlocke + PC Box + Configurações) */}
          <div
            className="mt-2 rounded-lg border p-3.5"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
            }}
          >
            <p
              className="text-xs font-bold"
              style={{ color: 'var(--text-primary)' }}
            >
              {t('runBackup')}
            </p>
            <p
              className="mt-0.5 text-[11px]"
              style={{ color: 'var(--text-secondary)' }}
            >
              {t('runBackupDesc')}
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => void handleImportBackup(e)}
            />

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Download className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                {t('exportProgress')}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              >
                <Upload className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                {t('importProgress')}
              </button>

              {onGenerateRunCard && (
                <button
                  type="button"
                  onClick={() => void onGenerateRunCard()}
                  className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition hover:opacity-85"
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

            {backupMsg && (
              <p
                className="mt-2 text-[11px] font-medium"
                style={{ color: 'var(--accent-text)' }}
              >
                {backupMsg}
              </p>
            )}
          </div>

          {/* OBS Streamer Overlay */}
          <div
            className="rounded-lg border p-3.5"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
            }}
          >
            <div className="flex items-center gap-1.5">
              <Tv className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <p
                className="text-xs font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {t('obsOverlay')}
              </p>
            </div>
            <p
              className="mt-0.5 text-[11px]"
              style={{ color: 'var(--text-secondary)' }}
            >
              {t('obsOverlayDesc')}
            </p>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                  {t('layout')}
                </span>
                <select
                  value={overlayLayout}
                  onChange={(e) => setOverlayLayout(e.target.value as 'horizontal' | 'vertical')}
                  className="rounded border px-2 py-1 text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="horizontal">{t('horizontal')}</option>
                  <option value="vertical">{t('vertical')}</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                  {t('background')}
                </span>
                <select
                  value={overlayBg}
                  onChange={(e) =>
                    setOverlayBg(e.target.value as 'transparent' | 'chroma' | 'dark')
                  }
                  className="rounded border px-2 py-1 text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="transparent">{t('transparent')}</option>
                  <option value="chroma">{t('chromaGreen')}</option>
                  <option value="dark">{t('dark')}</option>
                </select>
              </label>
            </div>

            <div
              className="mt-2 truncate rounded border px-2.5 py-1.5 font-mono text-[10px]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              title={overlayUrl}
            >
              {overlayUrl}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyOverlayUrl()}
                className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Copy className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                {copiedOverlay ? t('urlCopied') : t('copyUrl')}
              </button>

              <button
                type="button"
                onClick={() =>
                  window.open(
                    overlayUrl,
                    '_blank',
                    overlayLayout === 'vertical'
                      ? 'width=260,height=640'
                      : 'width=960,height=220',
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              >
                <ExternalLink className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                {t('openOverlayWindow')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
