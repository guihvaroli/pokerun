import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { mGBAEmulator } from '../vendor/mgba-wasm/mgba';

interface UseGamepadBridgeOptions {
  enabled: boolean;
  emuRef: MutableRefObject<mGBAEmulator | null>;
}

const STANDARD_BUTTON_MAP: Array<[number, string]> = [
  [0, 'A'],      // A / Cross
  [1, 'B'],      // B / Circle
  [2, 'B'],      // X / Square
  [3, 'A'],      // Y / Triangle
  [4, 'L'],      // LB / L1
  [5, 'R'],      // RB / R1
  [8, 'Select'], // Back / Select
  [9, 'Start'],  // Start
  [12, 'Up'],
  [13, 'Down'],
  [14, 'Left'],
  [15, 'Right'],
];

const AXIS_DEADZONE = 0.45;

export function useGamepadBridge({ enabled, emuRef }: UseGamepadBridgeOptions): {
  connectedGamepadName: string | null;
} {
  const [connectedGamepadName, setConnectedGamepadName] = useState<string | null>(null);
  const pressedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return;
    }

    const syncConnectedName = () => {
      const pads = navigator.getGamepads();
      const first = pads.find((p) => p && p.connected);
      setConnectedGamepadName(first ? first.id : null);
    };

    syncConnectedName();
    window.addEventListener('gamepadconnected', syncConnectedName);
    window.addEventListener('gamepaddisconnected', syncConnectedName);

    return () => {
      window.removeEventListener('gamepadconnected', syncConnectedName);
      window.removeEventListener('gamepaddisconnected', syncConnectedName);
    };
  }, []);

  useEffect(() => {
    if (
      !enabled ||
      !connectedGamepadName ||
      typeof navigator.getGamepads !== 'function'
    ) {
      // Solta quaisquer botões ativos ao desabilitar ou desconectar
      const emu = emuRef.current;
      if (emu) {
        for (const btn of pressedRef.current) {
          emu.buttonUnpress(btn);
        }
      }
      pressedRef.current.clear();
      return;
    }

    let rafId = 0;

    const poll = () => {
      const emu = emuRef.current;
      if (emu) {
        const pads = navigator.getGamepads();
        const pad = pads.find((p) => p && p.connected);
        const nextPressed = new Set<string>();

        if (pad) {
          for (const [idx, gbaBtn] of STANDARD_BUTTON_MAP) {
            if (pad.buttons[idx]?.pressed) {
              nextPressed.add(gbaBtn);
            }
          }
          const axX = pad.axes[0] ?? 0;
          const axY = pad.axes[1] ?? 0;
          if (axX < -AXIS_DEADZONE) nextPressed.add('Left');
          else if (axX > AXIS_DEADZONE) nextPressed.add('Right');
          if (axY < -AXIS_DEADZONE) nextPressed.add('Up');
          else if (axY > AXIS_DEADZONE) nextPressed.add('Down');
        }

        const prev = pressedRef.current;
        for (const btn of nextPressed) {
          if (!prev.has(btn)) {
            emu.buttonPress(btn);
          }
        }
        for (const btn of prev) {
          if (!nextPressed.has(btn)) {
            emu.buttonUnpress(btn);
          }
        }
        pressedRef.current = nextPressed;
      }

      rafId = window.requestAnimationFrame(poll);
    };

    rafId = window.requestAnimationFrame(poll);

    return () => {
      window.cancelAnimationFrame(rafId);
      const emu = emuRef.current;
      if (emu) {
        for (const btn of pressedRef.current) {
          emu.buttonUnpress(btn);
        }
      }
      pressedRef.current.clear();
    };
  }, [enabled, connectedGamepadName, emuRef]);

  return { connectedGamepadName };
}
