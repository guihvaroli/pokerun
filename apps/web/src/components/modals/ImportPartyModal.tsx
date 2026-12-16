import { useMemo, useState } from 'react';
import { Check, ClipboardPaste, X } from 'lucide-react';
import { parseShowdownTeam } from '@pokerun/shared';
import { useI18n } from '../../i18n/I18nContext';

interface ImportPartyModalProps {
  isOpen: boolean;
  defaultLevel: number;
  onClose: () => void;
  onImport: (
    showdownText: string,
    defaultLevel: number,
  ) => { ok: boolean; count: number; error?: string };
}

const SAMPLE_SHOWDOWN = `Meowscarada @ Choice Band
Ability: Protean
Level: 34
Jolly Nature
- Flower Trick
- Knock Off
- U-turn
- Play Rough

Clodsire @ Black Sludge
Ability: Water Absorb
Level: 34
Careful Nature
- Earthquake
- Poison Jab
- Toxic
- Recover

Raichu-Alola @ Life Orb
Ability: Surge Surfer
Level: 34
Timid Nature
- Rising Voltage
- Psyshock
- Grass Knot
- Fake Out

Gyarados @ Wacan Berry
Ability: Intimidate
Level: 34
Adamant Nature
- Waterfall
- Crunch
- Ice Fang
- Dragon Dance`;

export function ImportPartyModal({
  isOpen,
  defaultLevel,
  onClose,
  onImport,
}: ImportPartyModalProps) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [fallbackLevel, setFallbackLevel] = useState(defaultLevel);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(
    () =>
      parseShowdownTeam(text, {
        defaultLevel: fallbackLevel,
        idPrefix: 'preview',
        minimalGrindingMode: true,
      }),
    [text, fallbackLevel],
  );

  if (!isOpen) return null;

  const handleSubmit = () => {
    const res = onImport(text, fallbackLevel);
    if (!res.ok) {
      setError(res.error ?? 'Erro ao importar time.');
      return;
    }
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--border-default)' }}
        >
          <div className="flex items-center gap-2">
            <ClipboardPaste className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <h2
              className="text-sm font-bold"
              style={{ color: 'var(--text-primary)' }}
            >
              {t('importPartyTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 transition hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p style={{ color: 'var(--text-secondary)' }}>
              Cole até 6 Pokémon. IVs omitidos assumem{' '}
              <strong style={{ color: 'var(--text-primary)' }}>31 (MGM)</strong> e EVs{' '}
              <strong style={{ color: 'var(--text-primary)' }}>0</strong>.
            </p>
            <div className="flex items-center gap-2">
              <label
                className="flex items-center gap-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                <span>Nível padrão:</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={fallbackLevel}
                  onChange={(e) =>
                    setFallbackLevel(
                      Math.max(1, Math.min(100, Number(e.target.value) || 50)),
                    )
                  }
                  className="w-16 rounded border px-2 py-0.5 font-mono text-xs"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setText(SAMPLE_SHOWDOWN);
                  setError(null);
                }}
                className="rounded border px-2.5 py-1 text-xs font-medium transition hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              >
                Carregar Exemplo
              </button>
            </div>
          </div>

          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            rows={12}
            placeholder={`Ex:\nGyarados @ Wacan Berry\nAbility: Intimidate\nLevel: 27\nAdamant Nature\n- Waterfall\n- Crunch\n- Ice Fang\n- Dragon Dance`}
            className="w-full rounded-lg border p-3 font-mono text-xs focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          />

          <div
            className="rounded-lg border p-3"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between text-xs">
              <span
                className="font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                Detectados ({preview.length}/6)
              </span>
              {preview.length > 0 && (
                <span className="font-medium" style={{ color: 'var(--ok-text)' }}>
                  Pronto para aplicar
                </span>
              )}
            </div>
            {preview.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {preview.map((mon) => (
                  <span
                    key={mon.id}
                    className="rounded border px-2 py-1 text-[11px]"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-default)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <strong>{mon.species}</strong> · Lv.{mon.level}
                    {mon.item ? ` @ ${mon.item}` : ''}
                  </span>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div
              className="rounded-md border px-3 py-2 text-xs"
              style={{
                backgroundColor: 'var(--danger-bg)',
                borderColor: 'var(--danger-border)',
                color: 'var(--danger-text)',
              }}
            >
              {error}
            </div>
          )}
        </div>

        <div
          className="flex items-center justify-end gap-2 border-t px-5 py-3"
          style={{ borderColor: 'var(--border-default)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border px-3 py-1.5 text-xs font-medium transition hover:opacity-80"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-secondary)',
            }}
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={preview.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition hover:opacity-90 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-on)',
            }}
          >
            <Check className="h-3.5 w-3.5" />
            {t('importBtn')} ({preview.length})
          </button>
        </div>
      </div>
    </div>
  );
}
