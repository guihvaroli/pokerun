import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface InfoTooltipProps {
  title: string;
  subtitle?: string | null;
  description: string | null;
  onBeforeOpen?: () => void;
  children: ReactNode;
}

const TOOLTIP_WIDTH = 256;
const VIEWPORT_MARGIN = 12;

/**
 * Balão de descrição (tooltip) renderizado via Portal com `position: fixed` e
 * clamp automático na viewport — nunca corta em modais com scroll ou bordas da tela.
 */
export function InfoTooltip({
  title,
  subtitle,
  description,
  onBeforeOpen,
  children,
}: InfoTooltipProps) {
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    left: number;
    top: number;
    placeBelow: boolean;
  } | null>(null);

  const handleOpen = () => {
    onBeforeOpen?.();
    setOpen(true);
  };

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;

    const centeredLeft = rect.left + rect.width / 2 - TOOLTIP_WIDTH / 2;
    const clampedLeft = Math.max(
      VIEWPORT_MARGIN,
      Math.min(vw - TOOLTIP_WIDTH - VIEWPORT_MARGIN, centeredLeft),
    );

    // Se estiver muito perto do topo da janela, abre abaixo do elemento
    const placeBelow = rect.top < 110;
    const top = placeBelow ? rect.bottom + 8 : rect.top - 8;

    setCoords({ left: clampedLeft, top, placeBelow });
  }, [open, title, subtitle, description]);

  const bubble =
    open && coords && (description || subtitle)
      ? createPortal(
          <span
            role="tooltip"
            className="pointer-events-none fixed z-[100] rounded-lg border px-3 py-2 text-left shadow-xl"
            style={{
              width: TOOLTIP_WIDTH,
              left: coords.left,
              top: coords.top,
              transform: coords.placeBelow ? 'none' : 'translateY(-100%)',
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
          </span>,
          document.body,
        )
      : null;

  return (
    <span
      ref={triggerRef}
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
      {bubble}
    </span>
  );
}
