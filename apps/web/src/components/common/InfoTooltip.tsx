import { useState, type ReactNode } from 'react';

interface InfoTooltipProps {
  title: string;
  subtitle?: string | null;
  description: string | null;
  onBeforeOpen?: () => void;
  children: ReactNode;
}

/**
 * Balão de descrição (tooltip) limpo e acessível ao passar o mouse ou focar,
 * usado para Ability, Item, Nature e Moves.
 */
export function InfoTooltip({
  title,
  subtitle,
  description,
  onBeforeOpen,
  children,
}: InfoTooltipProps) {
  const [open, setOpen] = useState(false);

  const handleOpen = () => {
    onBeforeOpen?.();
    setOpen(true);
  };

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={handleOpen}
      onMouseLeave={() => setOpen(false)}
      onFocus={handleOpen}
      onBlur={() => setOpen(false)}
    >
      <span
        tabIndex={0}
        className="cursor-help border-b border-dotted border-current/40 focus:outline-none"
      >
        {children}
      </span>

      {open && (description || subtitle) && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-64 -translate-x-1/2 rounded-lg border px-3 py-2 text-left shadow-xl"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <span
            className="block text-[11px] font-bold"
            style={{ color: 'var(--text-primary)' }}
          >
            {title}
          </span>
          {subtitle && (
            <span
              className="mt-0.5 block font-mono text-[10px] font-semibold"
              style={{ color: 'var(--accent-text)' }}
            >
              {subtitle}
            </span>
          )}
          {description && (
            <span
              className="mt-1 block text-[11px] leading-snug font-normal"
              style={{ color: 'var(--text-secondary)' }}
            >
              {description}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
