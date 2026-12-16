import type { PokemonInstance } from '@pokerun/shared';

export const OVERLAY_CHANNEL_NAME = 'rr41_live_overlay_v1';
export const OVERLAY_STORAGE_KEY = 'rr41_overlay_snapshot_v1';

export interface OverlaySnapshot {
  updatedAt: string;
  romName: string;
  hardcoreMode: boolean;
  nuzlockeMode: boolean;
  bossName: string | null;
  levelCap: number;
  defeatedCount: number;
  totalBosses: number;
  deathsCount: number;
  party: PokemonInstance[];
}

export function readStoredOverlaySnapshot(): OverlaySnapshot | null {
  try {
    const raw = localStorage.getItem(OVERLAY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OverlaySnapshot;
    if (parsed && Array.isArray(parsed.party)) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function publishOverlaySnapshot(snapshot: OverlaySnapshot): void {
  try {
    localStorage.setItem(OVERLAY_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const channel = new BroadcastChannel(OVERLAY_CHANNEL_NAME);
      channel.postMessage(snapshot);
      channel.close();
    } catch {
      // ignore
    }
  }
}

export function subscribeOverlaySnapshot(
  cb: (snapshot: OverlaySnapshot) => void,
): () => void {
  const initial = readStoredOverlaySnapshot();
  if (initial) {
    cb(initial);
  }

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(OVERLAY_CHANNEL_NAME);
      channel.onmessage = (evt: MessageEvent<OverlaySnapshot>) => {
        if (evt.data && Array.isArray(evt.data.party)) {
          cb(evt.data);
        }
      };
    } catch {
      channel = null;
    }
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === OVERLAY_STORAGE_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue) as OverlaySnapshot;
        if (parsed && Array.isArray(parsed.party)) {
          cb(parsed);
        }
      } catch {
        // ignore
      }
    }
  };

  window.addEventListener('storage', onStorage);

  return () => {
    window.removeEventListener('storage', onStorage);
    if (channel) {
      channel.close();
    }
  };
}
