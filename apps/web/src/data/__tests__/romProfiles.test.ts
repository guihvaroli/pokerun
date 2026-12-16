import { describe, expect, it } from 'vitest';
import {
  detectRomHeaderTitle,
  getRomProfileById,
  ROM_PROFILES,
} from '../romProfiles';

describe('romProfiles', () => {
  it('defines Radical Red 4.1 with verified memory offsets and planned Emerald profiles', () => {
    const rr41 = getRomProfileById('radical-red-4.1');
    expect(rr41.status).toBe('available');
    expect(rr41.baseGame).toBe('FireRed');
    expect(rr41.memoryOffsets?.partyBase).toBe(0x02024284);
    expect(rr41.memoryOffsets?.saveBlock1Ptr).toBe(0x03005008);

    const ids = ROM_PROFILES.map((p) => p.id);
    expect(ids).toContain('emerald-imperium');
    expect(ids).toContain('run-and-bun');
  });

  it('detects ASCII ROM header title at offset 0xA0..0xAB', () => {
    const buf = new Uint8Array(256);
    const title = 'POKEMON FIRE';
    for (let i = 0; i < title.length; i++) {
      buf[0xa0 + i] = title.charCodeAt(i);
    }
    expect(detectRomHeaderTitle(buf)).toBe('POKEMON FIRE');
    expect(detectRomHeaderTitle(new Uint8Array(10))).toBe('');
  });
});
