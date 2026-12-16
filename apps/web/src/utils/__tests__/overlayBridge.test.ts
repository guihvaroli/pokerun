import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OVERLAY_STORAGE_KEY,
  publishOverlaySnapshot,
  readStoredOverlaySnapshot,
  type OverlaySnapshot,
} from '../overlayBridge';

describe('overlayBridge', () => {
  const storage = new Map<string, string>();

  beforeEach(() => {
    storage.clear();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storage.set(k, v);
      },
      removeItem: (k: string) => {
        storage.delete(k);
      },
    });
  });

  it('publishes and reads OverlaySnapshot reliably', () => {
    const sample: OverlaySnapshot = {
      updatedAt: '2026-12-16T12:00:00.000Z',
      romName: 'Radical Red 4.1',
      hardcoreMode: true,
      nuzlockeMode: true,
      bossName: 'Gym Leader Brock',
      levelCap: 15,
      defeatedCount: 2,
      totalBosses: 183,
      deathsCount: 1,
      party: [],
    };

    publishOverlaySnapshot(sample);
    expect(storage.has(OVERLAY_STORAGE_KEY)).toBe(true);

    const restored = readStoredOverlaySnapshot();
    expect(restored).toEqual(sample);
  });

  it('returns null when storage is empty or malformed', () => {
    expect(readStoredOverlaySnapshot()).toBeNull();
    storage.set(OVERLAY_STORAGE_KEY, '{invalid-json');
    expect(readStoredOverlaySnapshot()).toBeNull();
  });
});
