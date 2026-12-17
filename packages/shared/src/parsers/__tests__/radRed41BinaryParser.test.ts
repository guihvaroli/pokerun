import { describe, expect, it } from 'vitest';
import {
  FIRERED_SECTOR_SIGNATURE,
  GBA_SAVE_SIZE_BYTES,
  parseRadRed41SaveBytes,
  RR41_PARTY_DATA_OFFSET,
  RR41_PARTY_SECTOR_ID,
  RR41_SAVEBLOCK2_PLAYER_NAME_OFFSET,
  RR41_SAVEBLOCK2_SECTOR_ID,
  RR41_SAVEBLOCK2_TRAINER_ID_OFFSET,
  SECTOR_SIZE_BYTES,
  SLOT_SIZE_BYTES,
} from '../radRed41BinaryParser.js';

function writeGen3Text(buf: Uint8Array, offset: number, text: string, maxLen: number) {
  for (let i = 0; i < maxLen; i++) {
    if (i >= text.length) {
      buf[offset + i] = 0xff;
      break;
    }
    const ch = text.charCodeAt(i);
    if (ch >= 65 && ch <= 90) {
      buf[offset + i] = 0xbb + (ch - 65);
    } else if (ch >= 97 && ch <= 122) {
      buf[offset + i] = 0xd5 + (ch - 97);
    } else {
      buf[offset + i] = 0x00;
    }
  }
}

function writePartyMon(
  buf: Uint8Array,
  offset: number,
  opts: {
    personalId: number;
    otId?: number;
    otName?: string;
    speciesId: number;
    itemId?: number;
    moves?: number[];
    level: number;
    currentHp: number;
    maxHp: number;
    metLocation?: number;
  },
) {
  const view = new DataView(buf.buffer, buf.byteOffset + offset, 100);
  view.setUint32(0, opts.personalId, true);
  view.setUint32(4, opts.otId ?? 0, true);
  if (opts.otName) {
    writeGen3Text(buf, offset + 20, opts.otName, 7);
  }
  view.setUint16(32, opts.speciesId, true);
  view.setUint16(34, opts.itemId ?? 0, true);
  (opts.moves ?? [1]).forEach((mv, idx) => {
    view.setUint16(44 + idx * 2, mv, true);
  });
  if (opts.metLocation !== undefined) {
    view.setUint8(69, opts.metLocation);
  }
  // 31 IVs em todos os stats, isEgg=0, hiddenBit=0
  const all31 = 31 | (31 << 5) | (31 << 10) | (31 << 15) | (31 << 20) | (31 << 25);
  view.setUint32(72, all31, true);
  view.setUint8(84, opts.level);
  view.setUint16(86, opts.currentHp, true);
  view.setUint16(88, opts.maxHp, true);
}

function writeSectionFooter(
  buf: Uint8Array,
  sectorOffset: number,
  sectionId: number,
  saveIndex: number,
) {
  const view = new DataView(buf.buffer, buf.byteOffset + sectorOffset, SECTOR_SIZE_BYTES);
  view.setUint16(0x0ff4, sectionId, true);
  view.setUint32(0x0ff8, FIRERED_SECTOR_SIGNATURE, true);
  view.setUint32(0x0ffc, saveIndex, true);
}

describe('radRed41BinaryParser', () => {
  it('rejects files smaller than 128 KB', () => {
    const res = parseRadRed41SaveBytes(new Uint8Array(1024));
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('INVALID_FILE_SIZE');
  });

  it('rejects 128 KB buffers without valid FireRed sector signature', () => {
    const res = parseRadRed41SaveBytes(new Uint8Array(GBA_SAVE_SIZE_BYTES));
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('NO_VALID_SAVE_SLOT');
  });

  it('picks the save slot (A vs B) with the highest saveIndex and decodes party', () => {
    const sav = new Uint8Array(GBA_SAVE_SIZE_BYTES);

    // Slot A (saveIndex 5): Bulbasaur Lv 10
    writeSectionFooter(sav, 0, RR41_PARTY_SECTOR_ID, 5);
    writePartyMon(sav, RR41_PARTY_DATA_OFFSET, {
      personalId: 100,
      speciesId: 1,
      level: 10,
      currentHp: 28,
      maxHp: 30,
    });

    // Slot B (saveIndex 12 — mais recente): Charmander Lv 15
    writeSectionFooter(sav, SLOT_SIZE_BYTES, RR41_PARTY_SECTOR_ID, 12);
    writePartyMon(sav, SLOT_SIZE_BYTES + RR41_PARTY_DATA_OFFSET, {
      personalId: 103, // 103 % 25 = 3 (Adamant)
      speciesId: 4,
      level: 15,
      currentHp: 35,
      maxHp: 40,
    });

    const res = parseRadRed41SaveBytes(sav);
    expect(res.ok).toBe(true);
    expect(res.activeSlot).toBe('B');
    expect(res.saveIndex).toBe(12);
    expect(res.party).toHaveLength(1);
    expect(res.party[0].species).toBe('Charmander');
    expect(res.party[0].level).toBe(15);
    expect(res.party[0].nature).toBe('Adamant');
    expect(res.party[0].currentHp).toBe(35);
    expect(res.party[0].maxHp).toBe(40);
  });

  it('extracts personalId, otId, otName and SaveBlock2 player identity from Section 0', () => {
    const sav = new Uint8Array(GBA_SAVE_SIZE_BYTES);
    const trainerId = 0x12345678;

    // Section 0 (SaveBlock2) no Slot A
    writeSectionFooter(sav, 0, RR41_SAVEBLOCK2_SECTOR_ID, 7);
    writeGen3Text(sav, RR41_SAVEBLOCK2_PLAYER_NAME_OFFSET, 'Red', 8);
    new DataView(sav.buffer, 0, SECTOR_SIZE_BYTES).setUint32(
      RR41_SAVEBLOCK2_TRAINER_ID_OFFSET,
      trainerId,
      true,
    );

    // Section 1 (Party) no Slot A (sector 1)
    const sec1Offset = SECTOR_SIZE_BYTES;
    writeSectionFooter(sav, sec1Offset, RR41_PARTY_SECTOR_ID, 7);
    writePartyMon(sav, sec1Offset + RR41_PARTY_DATA_OFFSET, {
      personalId: 0xdeadbeef,
      otId: trainerId,
      otName: 'Red',
      speciesId: 4,
      level: 12,
      currentHp: 32,
      maxHp: 32,
      metLocation: 157,
    });

    const res = parseRadRed41SaveBytes(sav);
    expect(res.ok).toBe(true);
    expect(res.playerTrainerId).toBe(trainerId);
    expect(res.playerName).toBe('Red');
    expect(res.party).toHaveLength(1);
    expect(res.party[0].personalId).toBe(0xdeadbeef);
    expect(res.party[0].otId).toBe(trainerId);
    expect(res.party[0].otName).toBe('Red');
    expect(res.party[0].metLocation).toBe(157);
  });
});
