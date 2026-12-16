export type RomProfileId = 'radical-red-4.1' | 'emerald-imperium' | 'run-and-bun';

export interface RomMemoryOffsets {
  partyCount: number;
  partyBase: number;
  partyMonSize: number;
  enemyCount: number;
  enemyBase: number;
  battleTypeFlags: number;
  saveBlock1Ptr: number;
}

export interface RomProfile {
  id: RomProfileId;
  name: string;
  shortName: string;
  baseGame: 'FireRed' | 'Emerald';
  status: 'available' | 'coming-soon';
  headerTitlePattern?: string;
  hasHardcoreMode: boolean;
  hasNormalMode: boolean;
  memoryOffsets?: RomMemoryOffsets;
  description: string;
}
