import { Flame, Settings, ShieldAlert, Skull, X } from 'lucide-react';
import type { RunSettings } from '../../hooks/useRunSettings';

interface RunSettingsModalProps {
  isOpen: boolean;
  settings: RunSettings;
  onClose: () => void;
  onToggleHardcore: () => void;
  onToggleMgm: () => void;
  onToggleNuzlocke: () => void;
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
}: RunSettingsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.6)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border shadow-2xl"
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
              Configurações da Run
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

        {/* Toggles */}
        <div className="space-y-3 p-5">
          <ToggleRow
            icon={<Flame className="h-4 w-4" />}
            title="Hardcore Mode"
            description="Alterna entre os bosses e regras de campo permanente do Modo Hardcore e do Modo Normal."
            checked={settings.hardcoreMode}
            badge={settings.hardcoreMode ? 'Hardcore' : 'Normal'}
            onToggle={onToggleHardcore}
          />

          <ToggleRow
            icon={<ShieldAlert className="h-4 w-4" />}
            title="Minimal Grinding Mode (MGM)"
            description="Assume 31 IVs e 0 EVs para todos os Pokémon. Ativado automaticamente quando o Hardcore Mode está ligado."
            checked={settings.minimalGrindingMode}
            disabled={settings.hardcoreMode}
            badge={settings.hardcoreMode ? 'Obrigatório no Hardcore' : undefined}
            onToggle={onToggleMgm}
          />

          <ToggleRow
            icon={<Skull className="h-4 w-4" />}
            title="Nuzlocke Mode"
            description="Ativa os recursos extras de Nuzlocke na interface (rastreamento de encontros, rotas e baixas da run)."
            checked={settings.nuzlockeMode}
            badge={settings.nuzlockeMode ? 'Ativo' : undefined}
            onToggle={onToggleNuzlocke}
          />
        </div>
      </div>
    </div>
  );
}
