import { useRef } from 'react';

interface TouchControlsProps {
  onPress: (button: string) => void;
  onRelease: (button: string) => void;
  compact?: boolean;
}

interface TouchButtonProps {
  label: string;
  gbaButton: string;
  className?: string;
  onPress: (button: string) => void;
  onRelease: (button: string) => void;
}

function TouchButton({
  label,
  gbaButton,
  className = '',
  onPress,
  onRelease,
}: TouchButtonProps) {
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        onPress(gbaButton);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        onRelease(gbaButton);
      }}
      onPointerCancel={() => onRelease(gbaButton)}
      onPointerLeave={() => onRelease(gbaButton)}
      className={`touch-none select-none rounded-md border font-mono text-xs font-bold active:scale-95 ${className}`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text-primary)',
      }}
    >
      {label}
    </button>
  );
}

const DPAD_DIRS = ['Up', 'Down', 'Left', 'Right'] as const;

export function TouchControls({
  onPress,
  onRelease,
  compact = false,
}: TouchControlsProps) {
  const activeDirRef = useRef<string | null>(null);

  const setActiveDir = (next: string | null) => {
    if (activeDirRef.current === next) return;
    if (activeDirRef.current) onRelease(activeDirRef.current);
    activeDirRef.current = next;
    if (next) onPress(next);
  };

  const handleDpadPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const dir = el?.dataset?.dpadDir ?? null;
    setActiveDir(dir);
  };

  const releaseAllDirs = () => {
    if (activeDirRef.current) {
      onRelease(activeDirRef.current);
      activeDirRef.current = null;
    } else {
      for (const d of DPAD_DIRS) onRelease(d);
    }
  };

  const dpadBtnSize = compact ? 'h-8 w-8 text-[11px]' : 'h-12 w-12 text-sm';
  const abBtnSize = compact ? 'h-10 w-10 text-sm' : 'h-14 w-14 text-base';

  return (
    <div
      className={`touch-none select-none border-t ${compact ? 'px-2.5 py-1.5' : 'px-4 py-3 pb-safe'}`}
      style={{
        backgroundColor: 'var(--bg-app)',
        borderColor: 'var(--border-default)',
      }}
    >
      {/* L / Select / Start / R */}
      <div className={`${compact ? 'mb-1.5' : 'mb-3'} flex items-center justify-between gap-2`}>
        <TouchButton
          label="L"
          gbaButton="L"
          className={compact ? 'px-3.5 py-0.5 text-[11px]' : 'px-5 py-1.5 text-xs'}
          onPress={onPress}
          onRelease={onRelease}
        />
        <div className="flex items-center gap-2">
          <TouchButton
            label="SEL"
            gbaButton="Select"
            className={compact ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-[11px]'}
            onPress={onPress}
            onRelease={onRelease}
          />
          <TouchButton
            label="START"
            gbaButton="Start"
            className={compact ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-[11px]'}
            onPress={onPress}
            onRelease={onRelease}
          />
        </div>
        <TouchButton
          label="R"
          gbaButton="R"
          className={compact ? 'px-3.5 py-0.5 text-[11px]' : 'px-5 py-1.5 text-xs'}
          onPress={onPress}
          onRelease={onRelease}
        />
      </div>

      {/* D-Pad à esquerda (com suporte a deslizar o polegar) e B / A à direita */}
      <div className="flex items-center justify-between gap-4">
        <div
          className="grid touch-none grid-cols-3 gap-1"
          onPointerDown={handleDpadPointer}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pressure > 0) handleDpadPointer(e);
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            releaseAllDirs();
          }}
          onPointerCancel={releaseAllDirs}
          onPointerLeave={releaseAllDirs}
        >
          <div />
          <div
            data-dpad-dir="Up"
            className={`flex items-center justify-center rounded-md border font-mono font-bold ${dpadBtnSize}`}
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            ▲
          </div>
          <div />
          <div
            data-dpad-dir="Left"
            className={`flex items-center justify-center rounded-md border font-mono font-bold ${dpadBtnSize}`}
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            ◀
          </div>
          <div
            className="rounded-sm"
            style={{ backgroundColor: 'var(--border-subtle)' }}
          />
          <div
            data-dpad-dir="Right"
            className={`flex items-center justify-center rounded-md border font-mono font-bold ${dpadBtnSize}`}
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            ▶
          </div>
          <div />
          <div
            data-dpad-dir="Down"
            className={`flex items-center justify-center rounded-md border font-mono font-bold ${dpadBtnSize}`}
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            ▼
          </div>
          <div />
        </div>

        <div className="flex items-center gap-3 pr-1">
          <TouchButton
            label="B"
            gbaButton="B"
            className={`mt-4 rounded-full ${abBtnSize}`}
            onPress={onPress}
            onRelease={onRelease}
          />
          <TouchButton
            label="A"
            gbaButton="A"
            className={`-mt-4 rounded-full ${abBtnSize}`}
            onPress={onPress}
            onRelease={onRelease}
          />
        </div>
      </div>
    </div>
  );
}
