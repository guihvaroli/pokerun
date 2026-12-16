interface TouchControlsProps {
  onPress: (button: string) => void;
  onRelease: (button: string) => void;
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

export function TouchControls({ onPress, onRelease }: TouchControlsProps) {
  return (
    <div
      className="touch-none select-none border-t px-3 py-2.5"
      style={{
        backgroundColor: 'var(--bg-app)',
        borderColor: 'var(--border-default)',
      }}
    >
      {/* L / Select / Start / R */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <TouchButton
          label="L"
          gbaButton="L"
          className="px-4 py-1"
          onPress={onPress}
          onRelease={onRelease}
        />
        <div className="flex items-center gap-2">
          <TouchButton
            label="SEL"
            gbaButton="Select"
            className="px-2.5 py-1 text-[10px]"
            onPress={onPress}
            onRelease={onRelease}
          />
          <TouchButton
            label="START"
            gbaButton="Start"
            className="px-2.5 py-1 text-[10px]"
            onPress={onPress}
            onRelease={onRelease}
          />
        </div>
        <TouchButton
          label="R"
          gbaButton="R"
          className="px-4 py-1"
          onPress={onPress}
          onRelease={onRelease}
        />
      </div>

      {/* D-Pad à esquerda e B / A à direita */}
      <div className="flex items-center justify-between gap-4">
        <div className="grid grid-cols-3 gap-1">
          <div />
          <TouchButton
            label="▲"
            gbaButton="Up"
            className="h-9 w-9"
            onPress={onPress}
            onRelease={onRelease}
          />
          <div />
          <TouchButton
            label="◀"
            gbaButton="Left"
            className="h-9 w-9"
            onPress={onPress}
            onRelease={onRelease}
          />
          <div />
          <TouchButton
            label="▶"
            gbaButton="Right"
            className="h-9 w-9"
            onPress={onPress}
            onRelease={onRelease}
          />
          <div />
          <TouchButton
            label="▼"
            gbaButton="Down"
            className="h-9 w-9"
            onPress={onPress}
            onRelease={onRelease}
          />
          <div />
        </div>

        <div className="flex items-center gap-3 pr-1">
          <TouchButton
            label="B"
            gbaButton="B"
            className="mt-4 h-11 w-11 rounded-full text-sm"
            onPress={onPress}
            onRelease={onRelease}
          />
          <TouchButton
            label="A"
            gbaButton="A"
            className="-mt-4 h-11 w-11 rounded-full text-sm"
            onPress={onPress}
            onRelease={onRelease}
          />
        </div>
      </div>
    </div>
  );
}
