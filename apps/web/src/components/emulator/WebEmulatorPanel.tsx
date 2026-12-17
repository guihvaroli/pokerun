import { useEffect, useRef, useState } from 'react';
import {
  Download,
  FastForward,
  FileUp,
  FolderOpen,
  Gamepad,
  Gamepad2,
  Keyboard,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  decodeGen3Text,
  FIRERED_METLOC_IN_GAME_TRADE,
  parseRadRed41PartyEntry,
  parseRadRed41RawPartyBytes,
  type PokemonInstance,
} from '@pokerun/shared';
import { resolveFireRedMapLocation } from '../../data/kantoRoutes';
import { detectRomHeaderTitle } from '../../data/romProfiles';
import { useGamepadBridge } from '../../hooks/useGamepadBridge';
import { useI18n } from '../../i18n/I18nContext';
import { LANGUAGE_LOCALES } from '../../i18n/translations';
import mGBA from '../../vendor/mgba-wasm/mgba.wrapper.js';
import type { mGBAEmulator } from '../../vendor/mgba-wasm/mgba';
import { TouchControls } from './TouchControls';

const RR41_ADDR_PARTY_COUNT = 0x02024029;
const RR41_ADDR_ENEMY_COUNT = 0x0202402a;
const RR41_ADDR_ENEMY_BASE = 0x0202402c;
const RR41_ADDR_PARTY_BASE = 0x02024284;
const RR41_ADDR_BATTLE_TYPE_FLAGS = 0x02022b4c;
const RR41_ADDR_SAVE_BLOCK1_PTR = 0x03005008;
const RR41_ADDR_SAVE_BLOCK2_PTR = 0x0300500c;
const RR41_ADDR_POKEMON_STORAGE_PTR = 0x03005010;
const RR41_ADDR_MAIN_IN_BATTLE = 0x03003529;
const RR41_PARTY_MON_SIZE = 100;
const RR41_PC_BOX_RAW_SIZE = 540 * 58; // 18 boxes x 30 slots x 58 bytes CompressedPokemon

// Flags oficiais gBattleTypeFlags (FireRed 1.0 BPRE / CFRU)
const BATTLE_TYPE_LINK = 0x00000002;
const BATTLE_TYPE_TRAINER = 0x00000008;
const BATTLE_TYPE_BATTLE_TOWER = 0x00000100;
const BATTLE_TYPE_OLD_MAN_TUTORIAL = 0x00000200;
const BATTLE_TYPE_POKEDUDE = 0x00010000;
const BATTLE_TYPE_TRAINER_TOWER = 0x00080000;
const NON_NUZLOCKE_BATTLE_FLAGS =
  BATTLE_TYPE_LINK |
  BATTLE_TYPE_BATTLE_TOWER |
  BATTLE_TYPE_OLD_MAN_TUTORIAL |
  BATTLE_TYPE_POKEDUDE |
  BATTLE_TYPE_TRAINER_TOWER;

const SAVESTATE_SLOTS_STORAGE_KEY = 'rr41_savestate_slots_v1';
const AUTOSAVE_TIME_STORAGE_KEY = 'rr41_autosave_time_v1';
const AUTOSAVE_STATE_SLOT = 9;
const AUTOSAVE_INTERVAL_MS = 30_000;
const KEYBINDS_STORAGE_KEY = 'rr41_keybinds_v1';

const GBA_BUTTONS = [
  'Up',
  'Down',
  'Left',
  'Right',
  'A',
  'B',
  'L',
  'R',
  'Start',
  'Select',
] as const;

type GbaButton = (typeof GBA_BUTTONS)[number];

const DEFAULT_KEYBINDS: Record<GbaButton, string> = {
  Up: 'Up',
  Down: 'Down',
  Left: 'Left',
  Right: 'Right',
  A: 'Z',
  B: 'X',
  L: 'A',
  R: 'S',
  Start: 'Return',
  Select: 'Backspace',
};

function browserKeyToSdlName(e: KeyboardEvent): string | null {
  if (e.key === 'ArrowUp') return 'Up';
  if (e.key === 'ArrowDown') return 'Down';
  if (e.key === 'ArrowLeft') return 'Left';
  if (e.key === 'ArrowRight') return 'Right';
  if (e.key === 'Enter') return 'Return';
  if (e.key === 'Backspace') return 'Backspace';
  if (e.key === ' ') return 'Space';
  if (e.key === 'Tab') return 'Tab';
  if (e.key === 'Shift') return 'Left Shift';
  if (e.key.length === 1 && /[a-z0-9]/i.test(e.key)) {
    return e.key.toUpperCase();
  }
  return null;
}

function loadSavedSlots(): Record<number, string> {
  try {
    const raw = localStorage.getItem(SAVESTATE_SLOTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<number, string>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function loadKeybinds(): Record<GbaButton, string> {
  try {
    const raw = localStorage.getItem(KEYBINDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<GbaButton, string>>;
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_KEYBINDS, ...parsed };
      }
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_KEYBINDS };
}

export interface LiveRamTelemetry {
  currentRoute: string | null;
  wildMon: PokemonInstance | null;
  isInWildBattle: boolean;
  /** True quando gMain.inBattle (0x03003529 bit 1) indica combate ativo. */
  isInBattle: boolean;
  /** True quando está em batalha contra treinador (BATTLE_TYPE_TRAINER = 0x08). */
  isTrainerBattle: boolean;
  /** True em batalhas especiais/temporárias (Frontier/Battle Tower, Link, Old Man, PokeDude, Trainer Tower). */
  isNonNuzlockeBattle: boolean;
  /** Bitmask cru de gBattleTypeFlags (0x02022B4C). */
  battleFlags: number;
  /** Trainer ID (TID + SID, uint32) lido de gSaveBlock2Ptr + 0x0A. */
  playerTrainerId: number | null;
  /** Nome do jogador lido de gSaveBlock2Ptr + 0x00. */
  playerName: string | null;
}

function readUint32LE(bytes: Uint8Array | null | undefined, offset = 0): number | null {
  if (!bytes || bytes.length < offset + 4) return null;
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function readLiveTelemetryFromEmu(emu: mGBAEmulator): LiveRamTelemetry {
  let currentRoute: string | null = null;
  const sb1Ptr = readUint32LE(emu.readRamRange(RR41_ADDR_SAVE_BLOCK1_PTR, 4));
  if (sb1Ptr !== null && sb1Ptr >= 0x02000000 && sb1Ptr < 0x02040000) {
    const mapGroup = emu.readBus8(sb1Ptr + 4);
    const mapNum = emu.readBus8(sb1Ptr + 5);
    if (mapGroup >= 0 && mapNum >= 0) {
      currentRoute = resolveFireRedMapLocation(mapGroup, mapNum);
    }
  }

  let playerTrainerId: number | null = null;
  let playerName: string | null = null;
  const sb2Ptr = readUint32LE(emu.readRamRange(RR41_ADDR_SAVE_BLOCK2_PTR, 4));
  if (sb2Ptr !== null && sb2Ptr >= 0x02000000 && sb2Ptr < 0x02040000) {
    const sb2Header = emu.readRamRange(sb2Ptr, 14);
    if (sb2Header && sb2Header.length >= 14) {
      const name = decodeGen3Text(sb2Header, 0, 8);
      if (name) playerName = name;
      const tid = readUint32LE(sb2Header, 0x0a);
      if (tid !== null && tid > 0) playerTrainerId = tid;
    }
  }

  const inBattleByte = emu.readBus8(RR41_ADDR_MAIN_IN_BATTLE);
  const isInBattle = (inBattleByte & 0x02) !== 0;

  const battleFlags = readUint32LE(emu.readRamRange(RR41_ADDR_BATTLE_TYPE_FLAGS, 4)) ?? 0;
  const isTrainerBattle = isInBattle && (battleFlags & BATTLE_TYPE_TRAINER) !== 0;
  const isNonNuzlockeBattle = isInBattle && (battleFlags & NON_NUZLOCKE_BATTLE_FLAGS) !== 0;

  const enemyCount = emu.readBus8(RR41_ADDR_ENEMY_COUNT);
  let wildMon: PokemonInstance | null = null;
  if (isInBattle && !isTrainerBattle && !isNonNuzlockeBattle && enemyCount === 1) {
    const enemyRaw = emu.readRamRange(RR41_ADDR_ENEMY_BASE, RR41_PARTY_MON_SIZE);
    wildMon = enemyRaw ? parseRadRed41PartyEntry(enemyRaw, 0, 0, 'wild') : null;
  }

  return {
    currentRoute,
    wildMon,
    isInWildBattle: Boolean(wildMon && isInBattle && !isTrainerBattle && !isNonNuzlockeBattle),
    isInBattle,
    isTrainerBattle,
    isNonNuzlockeBattle,
    battleFlags,
    playerTrainerId,
    playerName,
  };
}

function isTemporaryPresetRamParty(
  rawBytes: Uint8Array,
  partyCount: number,
  telemetry: LiveRamTelemetry,
): boolean {
  if (telemetry.isNonNuzlockeBattle) return true;
  if (telemetry.playerTrainerId === null || telemetry.playerTrainerId === 0) return false;
  const parsed = parseRadRed41RawPartyBytes(rawBytes, partyCount, 'mgba-web');
  if (parsed.length === 0) return false;
  // Se nenhum Pokémon da party pertence ao Trainer ID do jogador (nem é troca NPC in-game),
  // trata-se de um time temporário/pré-settado (ex: puzzle battle / rental / tutorial).
  const hasOwnedMon = parsed.some(
    (m) =>
      m.otId === telemetry.playerTrainerId ||
      m.metLocation === FIRERED_METLOC_IN_GAME_TRADE,
  );
  return !hasOwnedMon;
}

interface WebEmulatorPanelProps {
  isOpen: boolean;
  mobileExpanded?: boolean;
  onClose: () => void;
  onSyncSaveBytes: (
    bytes: Uint8Array,
    label?: string,
  ) => { ok: boolean; count: number; error?: string };
  onSyncRawRam: (
    rawBytes: Uint8Array,
    partyCount?: number,
    label?: string,
    options?: { skipPersist?: boolean },
  ) => { ok: boolean; count: number; error?: string };
  onSyncRawRamPcBox?: (rawBoxBytes: Uint8Array) => number;
  onLiveTelemetry?: (telemetry: LiveRamTelemetry) => void;
  onEmulatorStateLoaded?: () => void;
}

export function WebEmulatorPanel({
  isOpen,
  mobileExpanded = false,
  onClose,
  onSyncSaveBytes,
  onSyncRawRam,
  onSyncRawRamPcBox,
  onLiveTelemetry,
  onEmulatorStateLoaded,
}: WebEmulatorPanelProps) {
  const { lang, t } = useI18n();
  const tRef = useRef(t);
  tRef.current = t;
  const langRef = useRef(lang);
  langRef.current = lang;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const emuRef = useRef<mGBAEmulator | null>(null);
  const romInputRef = useRef<HTMLInputElement | null>(null);
  const savInputRef = useRef<HTMLInputElement | null>(null);

  const [ready, setReady] = useState(false);
  const [romLoaded, setRomLoaded] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ffSpeed, setFfSpeed] = useState<1 | 2 | 4>(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [inputFocused, setInputFocused] = useState(true);
  const [activeStateSlot, setActiveStateSlot] = useState<1 | 2 | 3>(1);
  const [savedSlots, setSavedSlots] = useState<Record<number, string>>(() => loadSavedSlots());
  const [autosaveTime, setAutosaveTime] = useState<string | null>(() => {
    try {
      return localStorage.getItem(AUTOSAVE_TIME_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [showTouch, setShowTouch] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  );
  const [showKeybinds, setShowKeybinds] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const [keybinds, setKeybinds] = useState<Record<GbaButton, string>>(() => loadKeybinds());

  useEffect(() => {
    if (!showMoreMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [showMoreMenu]);
  const [capturingButton, setCapturingButton] = useState<GbaButton | null>(null);
  const lastRamSnapshotRef = useRef<string | null>(null);
  const lastTelemetrySnapshotRef = useRef<string | null>(null);
  const lastPcBoxHashRef = useRef<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>(
    t('loadRomHint'),
  );

  const { connectedGamepadName } = useGamepadBridge({
    enabled: isOpen && Boolean(romLoaded),
    emuRef,
  });

  // Inicializa o core mGBA-WASM uma vez quando o painel abre
  useEffect(() => {
    if (!isOpen || emuRef.current || !canvasRef.current) return;

    let cancelled = false;
    setStatusMsg(tRef.current('emuInitializing'));

    void (async () => {
      try {
        if (!window.crossOriginIsolated) {
          setStatusMsg(tRef.current('emuCoopDisabled'));
          return;
        }
        const emu = await mGBA({ canvas: canvasRef.current! });
        if (cancelled) {
          emu.quitMgba();
          return;
        }
        await emu.FSInit();
        emu.setCoreSettings({
          autoSaveStateEnable: false,
          restoreAutoSaveStateOnLoad: false,
        });
        // Aplica mapeamento de teclas salvo pelo usuário
        const storedBinds = loadKeybinds();
        for (const btn of GBA_BUTTONS) {
          if (storedBinds[btn]) {
            emu.bindKey(storedBinds[btn], btn);
          }
        }
        emu.addCoreCallbacks({
          saveDataUpdatedCallback: () => {
            // Persiste imediatamente no IndexedDB para nunca perder progresso ao recarregar a aba!
            void emu.FSSync();
            const bytes = emu.getSave();
            if (bytes && bytes.length > 0) {
              const res = onSyncSaveBytes(bytes, 'Web Emulator (auto-sync)');
              if (res.ok) {
                setStatusMsg(tRef.current('emuSavePersistedSynced', { count: res.count }));
              }
            }
          },
        });
        emuRef.current = emu;
        setReady(true);

        const existingRoms = emu.listRoms().filter((f) => f.toLowerCase().endsWith('.gba'));
        if (existingRoms.length > 0) {
          setStatusMsg(tRef.current('emuReadyWithRom', { rom: existingRoms[0] }));
        } else {
          setStatusMsg(tRef.current('emulatorReady'));
        }
      } catch (err) {
        if (!cancelled) {
          setStatusMsg(
            tRef.current('emuStartError', {
              err: err instanceof Error ? err.message : String(err),
            }),
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, onSyncSaveBytes]);

  // Limpa o core ao desmontar
  useEffect(() => {
    return () => {
      if (emuRef.current) {
        try {
          emuRef.current.quitGame();
          emuRef.current.quitMgba();
        } catch {
          // ignore
        }
        emuRef.current = null;
      }
    };
  }, []);

  // Quando o usuário clica fora do painel do emulador (na calculadora), pausa o teclado do emulador
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-mgba-panel="true"]')) {
        setInputFocused(true);
        emuRef.current?.toggleInput(true);
      } else {
        setInputFocused(false);
        emuRef.current?.toggleInput(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => window.removeEventListener('pointerdown', onPointerDown, true);
  }, [isOpen]);

  // Polling ao vivo da RAM (gPlayerParty em 0x02024284 + telemetria de batalha/mapa/OT) a cada 500ms
  useEffect(() => {
    if (!isOpen || !romLoaded) return;

    const timer = window.setInterval(() => {
      const emu = emuRef.current;
      if (!emu || typeof emu.readBus8 !== 'function' || typeof emu.readRamRange !== 'function') {
        return;
      }

      // Sempre atualiza a telemetria leve (mapa, inBattle, gBattleTypeFlags, playerTrainerId, wildMon)
      // mesmo quando os bytes da party não mudaram, evitando estado obsoleto ao entrar/sair de batalha.
      const telemetry = readLiveTelemetryFromEmu(emu);
      if (onLiveTelemetry) {
        const tSnap = [
          telemetry.currentRoute ?? '',
          telemetry.isInBattle ? '1' : '0',
          telemetry.isTrainerBattle ? '1' : '0',
          telemetry.isNonNuzlockeBattle ? '1' : '0',
          telemetry.battleFlags,
          telemetry.playerTrainerId ?? '',
          telemetry.playerName ?? '',
          telemetry.wildMon ? `${telemetry.wildMon.species}:${telemetry.wildMon.level}:${telemetry.wildMon.personalId ?? ''}` : '',
        ].join('|');

        if (tSnap !== lastTelemetrySnapshotRef.current) {
          lastTelemetrySnapshotRef.current = tSnap;
          onLiveTelemetry(telemetry);
        }
      }

      const partyCount = emu.readBus8(RR41_ADDR_PARTY_COUNT);
      if (partyCount < 1 || partyCount > 6) return;

      const raw = emu.readRamRange(RR41_ADDR_PARTY_BASE, partyCount * RR41_PARTY_MON_SIZE);
      if (!raw || raw.length < partyCount * RR41_PARTY_MON_SIZE) return;

      // Snapshot rápido para só atualizar o React quando algo na party mudar
      let snap = `${partyCount}:`;
      for (let i = 0; i < raw.length; i++) {
        snap += raw[i].toString(16).padStart(2, '0');
      }
      if (snap === lastRamSnapshotRef.current) return;

      const skipPersist = isTemporaryPresetRamParty(raw, partyCount, telemetry);
      const res = onSyncRawRam(raw, partyCount, 'mGBA Web RAM', { skipPersist });
      if (res.ok) {
        lastRamSnapshotRef.current = snap;
      }
    }, 500);

    return () => window.clearInterval(timer);
  }, [isOpen, romLoaded, onSyncRawRam, onLiveTelemetry]);

  // Polling ao vivo da PC Box na RAM (gPokemonStoragePtr em 0x03005010) a cada 2s
  // Garante que capturas enviadas direto para a Box (time cheio) apareçam em tempo real no Nuzlocke!
  useEffect(() => {
    if (!isOpen || !romLoaded || !onSyncRawRamPcBox) return;

    const timer = window.setInterval(() => {
      const emu = emuRef.current;
      if (!emu || typeof emu.readRamRange !== 'function') return;

      const pcPtr = readUint32LE(emu.readRamRange(RR41_ADDR_POKEMON_STORAGE_PTR, 4));
      if (pcPtr === null || pcPtr < 0x02000000 || pcPtr >= 0x02040000) return;

      const rawBox = emu.readRamRange(pcPtr + 4, RR41_PC_BOX_RAW_SIZE);
      if (!rawBox || rawBox.length < 58) return;

      // Hash FNV-1a rápido (32-bit) para só reparsear a Box quando algum byte mudar
      let hash = 0x811c9dc5;
      for (let i = 0; i < rawBox.length; i++) {
        hash ^= rawBox[i];
        hash = Math.imul(hash, 0x01000193) >>> 0;
      }
      if (hash === lastPcBoxHashRef.current) return;

      const count = onSyncRawRamPcBox(rawBox);
      if (count > 0) {
        lastPcBoxHashRef.current = hash;
      }
    }, 2000);

    return () => window.clearInterval(timer);
  }, [isOpen, romLoaded, onSyncRawRamPcBox]);

  // Autosave automático em slot dedicado (Slot 9) a cada 30s + ao trocar de aba / fechar página
  useEffect(() => {
    if (!isOpen || !romLoaded) return;

    const runAutosave = () => {
      const emu = emuRef.current;
      if (!emu) return;
      try {
        const ok = emu.saveState(AUTOSAVE_STATE_SLOT);
        if (ok) {
          void emu.FSSync();
          const time = new Date().toLocaleTimeString(LANGUAGE_LOCALES[langRef.current], {
            hour: '2-digit',
            minute: '2-digit',
          });
          setAutosaveTime(time);
          try {
            localStorage.setItem(AUTOSAVE_TIME_STORAGE_KEY, time);
          } catch {
            // ignore
          }
        }
      } catch {
        // ignore autosave errors
      }
    };

    const timer = window.setInterval(() => {
      if (!paused) runAutosave();
    }, AUTOSAVE_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        runAutosave();
      }
    };

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      runAutosave();
      e.preventDefault();
      e.returnValue = '';
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [isOpen, romLoaded, paused]);

  // Captura de tecla para remapeamento de controles
  useEffect(() => {
    if (!isOpen || !capturingButton) return;

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setCapturingButton(null);
        return;
      }
      const sdlKey = browserKeyToSdlName(e);
      if (!sdlKey) return;

      setKeybinds((prev) => {
        const next = { ...prev, [capturingButton]: sdlKey };
        try {
          localStorage.setItem(KEYBINDS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      emuRef.current?.bindKey(sdlKey, capturingButton);
      setStatusMsg(`Botão ${capturingButton} mapeado para "${sdlKey}".`);
      setCapturingButton(null);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, capturingButton]);

  // Atalhos de Save State (Shift+F1/F2/F3 salva, F1/F2/F3 carrega)
  useEffect(() => {
    if (!isOpen || !romLoaded || !inputFocused || capturingButton) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const slotMap: Record<string, 1 | 2 | 3> = { F1: 1, F2: 2, F3: 3 };
      const slot = slotMap[e.key];
      if (!slot) return;
      e.preventDefault();
      const emu = emuRef.current;
      if (!emu) return;

      setActiveStateSlot(slot);
      if (e.shiftKey) {
        const ok = emu.saveState(slot);
        if (ok) {
          void emu.FSSync();
          const time = new Date().toLocaleTimeString(LANGUAGE_LOCALES[langRef.current], {
            hour: '2-digit',
            minute: '2-digit',
          });
          setSavedSlots((prev) => {
            const next = { ...prev, [slot]: time };
            try {
              localStorage.setItem(SAVESTATE_SLOTS_STORAGE_KEY, JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });
          setStatusMsg(tRef.current('emuSaveStateSaved', { slot, time }));
        }
      } else {
        const ok = emu.loadState(slot);
        if (ok) {
          lastRamSnapshotRef.current = null;
          lastTelemetrySnapshotRef.current = null;
          onEmulatorStateLoaded?.();
        }
        setStatusMsg(
          ok
            ? tRef.current('emuSaveStateLoaded', { slot })
            : tRef.current('emuSaveStateEmpty', { slot }),
        );
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, romLoaded, inputFocused, capturingButton, onEmulatorStateLoaded]);

  if (!isOpen) return null;

  const handleRomUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const emu = emuRef.current;
    if (!file || !emu) return;

    let detectedHeader = '';
    try {
      const headBuf = await file.slice(0, 256).arrayBuffer();
      detectedHeader = detectRomHeaderTitle(new Uint8Array(headBuf));
    } catch {
      // ignore header detection failure
    }

    setStatusMsg(t('emuLoadingRom', { rom: file.name }));
    emu.uploadRom(file, () => {
      const romPath = `${emu.filePaths().gamePath}/${file.name}`;
      const ok = emu.loadGame(romPath);
      if (ok) {
        setRomLoaded(file.name);
        setPaused(false);
        const headerBadge = detectedHeader ? ` [${detectedHeader}]` : '';
        setStatusMsg(
          t('emuRunningRom', { rom: file.name, header: headerBadge }),
        );
        const bytes = emu.getSave();
        if (bytes && bytes.length > 0) {
          onSyncSaveBytes(bytes, 'Web Emulator');
        }
      } else {
        setStatusMsg(t('emuOpenFailed', { rom: file.name }));
      }
    });
  };

  const handleSaveStateSlot = (slot: 1 | 2 | 3) => {
    const emu = emuRef.current;
    if (!emu || !romLoaded) return;
    const ok = emu.saveState(slot);
    if (ok) {
      void emu.FSSync();
      const time = new Date().toLocaleTimeString(LANGUAGE_LOCALES[lang], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setSavedSlots((prev) => {
        const next = { ...prev, [slot]: time };
        try {
          localStorage.setItem(SAVESTATE_SLOTS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setStatusMsg(t('emuSaveStateSaved', { slot, time }));
    } else {
      setStatusMsg(t('emuSaveStateSaveErr', { slot }));
    }
  };

  const handleLoadAutosave = () => {
    const emu = emuRef.current;
    if (!emu || !romLoaded) return;
    const ok = emu.loadState(AUTOSAVE_STATE_SLOT);
    if (ok) {
      lastRamSnapshotRef.current = null;
      lastTelemetrySnapshotRef.current = null;
      onEmulatorStateLoaded?.();
    }
    setStatusMsg(
      ok
        ? `Autosave restaurado (${autosaveTime ?? ''}).`
        : 'Nenhum autosave encontrado para esta ROM.',
    );
  };

  const handleLoadStateSlot = (slot: 1 | 2 | 3) => {
    const emu = emuRef.current;
    if (!emu || !romLoaded) return;
    const ok = emu.loadState(slot);
    if (ok) {
      lastRamSnapshotRef.current = null;
      lastTelemetrySnapshotRef.current = null;
      onEmulatorStateLoaded?.();
    }
    setStatusMsg(
      ok
        ? t('emuSaveStateLoaded', { slot })
        : t('emuSaveStateEmpty', { slot }),
    );
  };

  const handleResetKeybinds = () => {
    setKeybinds({ ...DEFAULT_KEYBINDS });
    try {
      localStorage.setItem(KEYBINDS_STORAGE_KEY, JSON.stringify(DEFAULT_KEYBINDS));
    } catch {
      // ignore
    }
    const emu = emuRef.current;
    if (emu) {
      for (const btn of GBA_BUTTONS) {
        emu.bindKey(DEFAULT_KEYBINDS[btn], btn);
      }
    }
    setCapturingButton(null);
    setStatusMsg(t('emuKeysReset'));
  };

  const handleSavUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const emu = emuRef.current;
    if (!file || !emu) return;

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      // Para a ROM ANTES de gravar o .sav no VFS, evitando que quitGame sobrescreva o save com SRAM vazio
      if (romLoaded) {
        emu.quitGame();
      }

      // Garante que nenhum auto-savestate antigo restaure a tela anterior por cima do .sav
      emu.setCoreSettings({
        autoSaveStateEnable: false,
        restoreAutoSaveStateOnLoad: false,
      });
      try {
        if (emu.autoSaveStateName) {
          emu.FS.unlink(emu.autoSaveStateName);
        }
      } catch {
        // ignore if no autoSaveState exists
      }

      const targetSaveName = romLoaded
        ? romLoaded.replace(/\.gba$/i, '.sav')
        : file.name;
      const uploadedSavePath = `${emu.filePaths().savePath}/${targetSaveName}`;

      emu.FS.writeFile(uploadedSavePath, bytes);
      await emu.FSSync();

      if (romLoaded) {
        const romPath = `${emu.filePaths().gamePath}/${romLoaded}`;
        emu.loadGame(romPath, uploadedSavePath);
        setPaused(false);
      }

      const res = onSyncSaveBytes(bytes, `Web Emulator (${file.name})`);
      setStatusMsg(
        res.ok
          ? t('emuSavLoadedSynced', { file: file.name, count: res.count })
          : t('emuSavLoadedOnly', { file: file.name }),
      );
    } catch (err) {
      setStatusMsg(
        t('emuSavError', {
          err: err instanceof Error ? err.message : String(err),
        }),
      );
    }
  };

  const handleSoftReset = () => {
    const emu = emuRef.current;
    if (!emu || !romLoaded) return;
    emu.setCoreSettings({
      autoSaveStateEnable: false,
      restoreAutoSaveStateOnLoad: false,
    });
    try {
      if (emu.autoSaveStateName) {
        emu.FS.unlink(emu.autoSaveStateName);
      }
    } catch {
      // ignore
    }
    emu.quickReload();
    lastRamSnapshotRef.current = null;
    lastTelemetrySnapshotRef.current = null;
    onEmulatorStateLoaded?.();
    setPaused(false);
    setStatusMsg(t('emuGameReset', { rom: romLoaded }));
  };

  const handleTogglePause = () => {
    const emu = emuRef.current;
    if (!emu || !romLoaded) return;
    if (paused) {
      emu.resumeGame();
      setPaused(false);
    } else {
      emu.pauseGame();
      setPaused(true);
    }
  };

  const handleToggleMute = () => {
    const emu = emuRef.current;
    if (!emu) return;
    const next = !muted;
    emu.setVolume(next ? 0 : 1);
    setMuted(next);
  };

  const handleCycleSpeed = () => {
    const emu = emuRef.current;
    if (!emu) return;
    const next: 1 | 2 | 4 = ffSpeed === 1 ? 2 : ffSpeed === 2 ? 4 : 1;
    emu.setFastForwardMultiplier(next);
    setFfSpeed(next);
  };

  const handleManualSync = () => {
    const emu = emuRef.current;
    if (!emu) return;

    // Tenta ler direto da RAM ao vivo primeiro (sem precisar salvar o jogo!)
    if (typeof emu.readBus8 === 'function' && typeof emu.readRamRange === 'function') {
      const telemetry = readLiveTelemetryFromEmu(emu);
      onLiveTelemetry?.(telemetry);
      const partyCount = emu.readBus8(RR41_ADDR_PARTY_COUNT);
      if (partyCount >= 1 && partyCount <= 6) {
        const raw = emu.readRamRange(RR41_ADDR_PARTY_BASE, partyCount * RR41_PARTY_MON_SIZE);
        if (raw && raw.length >= partyCount * RR41_PARTY_MON_SIZE) {
          const skipPersist = isTemporaryPresetRamParty(raw, partyCount, telemetry);
          const res = onSyncRawRam(raw, partyCount, 'Web Emulator RAM', { skipPersist });
          if (res.ok) {
            setStatusMsg(t('emuRamSynced', { count: res.count }));
            return;
          }
        }
      }
    }

    const bytes = emu.getSave();
    if (!bytes || bytes.length === 0) {
      setStatusMsg(t('emuNoPokemonFound'));
      return;
    }
    const res = onSyncSaveBytes(bytes, 'Web Emulator');
    setStatusMsg(
      res.ok
        ? t('emuSavSynced', { count: res.count })
        : (res.error ?? t('emuSavReadFail')),
    );
  };

  const handleDownloadSave = async () => {
    const emu = emuRef.current;
    if (!emu) return;
    try {
      await emu.FSSync();
    } catch {
      // ignore
    }
    const bytes = emu.getSave();
    if (!bytes || bytes.length === 0) {
      setStatusMsg(t('emuNoSaveDownload'));
      return;
    }
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    const blob = new Blob([copy], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = romLoaded ? romLoaded.replace(/\.gba$/i, '.sav') : 'radicalred41.sav';
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(t('emuSaveDownloaded'));
  };

  const handleFocusEmulator = () => {
    setInputFocused(true);
    emuRef.current?.toggleInput(true);
  };

  return (
    <aside
      data-mgba-panel="true"
      onClick={handleFocusEmulator}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-black'
          : mobileExpanded
            ? 'flex min-h-0 w-full flex-1 flex-col border-b lg:h-full lg:w-[32vw] lg:min-w-[320px] lg:max-w-[460px] lg:flex-none lg:shrink-0 lg:border-r lg:border-b-0'
            : 'flex w-full shrink-0 flex-col border-b lg:h-full lg:w-[32vw] lg:min-w-[320px] lg:max-w-[460px] lg:border-r lg:border-b-0'
      }
      style={{
        backgroundColor: isFullscreen ? '#000000' : 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between gap-2 border-b px-3 py-1.5 lg:px-3.5 lg:py-2.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-default)',
        }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Gamepad2 className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <span
            className="text-xs font-bold"
            style={{ color: 'var(--text-primary)' }}
            title="Powered by mGBA (MPL-2.0)"
          >
            {t('emulatorTitle')}
          </span>
          {romLoaded && (
            <span
              className="truncate text-[11px]"
              style={{ color: 'var(--text-muted)' }}
            >
              · {romLoaded}
            </span>
          )}
          {connectedGamepadName && (
            <span
              title={`${t('gamepad')}: ${connectedGamepadName}`}
              className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-text)',
              }}
            >
              <Gamepad className="h-3 w-3" />
              {t('gamepad')}
            </span>
          )}
          {romLoaded && !isFullscreen && (
            <span
              className="hidden shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold lg:inline-block"
              style={{
                backgroundColor: inputFocused ? 'var(--ok-bg)' : 'var(--bg-app)',
                color: inputFocused ? 'var(--ok-text)' : 'var(--text-muted)',
              }}
            >
              {inputFocused ? t('keyboardActive') : t('clickGame')}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {/* Atalho rápido de 1 toque para exibir/ocultar controles touch no mobile */}
          <button
            type="button"
            onClick={() => setShowTouch((v) => !v)}
            title={t('emuTouchToggleTitle')}
            className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition hover:opacity-80 lg:hidden"
            style={{
              backgroundColor: showTouch ? 'var(--accent-soft)' : 'var(--bg-app)',
              borderColor: showTouch ? 'var(--accent)' : 'var(--border-default)',
              color: showTouch ? 'var(--accent-text)' : 'var(--text-secondary)',
            }}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>{showTouch ? 'Pad ON' : 'Pad'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            title={isFullscreen ? t('exitFullscreen') : t('fullscreen')}
            className="rounded p-1 transition hover:opacity-75"
            style={{ color: 'var(--text-secondary)' }}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsFullscreen(false);
              emuRef.current?.toggleInput(true);
              onClose();
            }}
            title={t('close')}
            className="rounded p-1 transition hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Canvas GBA (240x160 = 3:2) — altura compacta no Split-Screen mobile para deixar a calculadora livre embaixo */}
      <div
        className={
          isFullscreen || mobileExpanded
            ? 'relative flex min-h-0 flex-1 items-center justify-center bg-black p-2'
            : 'relative flex h-[148px] shrink-0 items-center justify-center bg-black p-1.5 sm:h-[180px] lg:h-auto lg:min-h-0 lg:flex-1 lg:p-2'
        }
      >
        <canvas
          ref={canvasRef}
          width={240}
          height={160}
          className="h-full max-h-full max-w-full object-contain lg:h-auto lg:w-full"
          style={{
            aspectRatio: '3 / 2',
            imageRendering: 'pixelated',
          }}
        />
      </div>

      {/* Controles */}
      <div
        className="flex flex-wrap items-center justify-between gap-1.5 border-t px-3 py-2"
        style={{
          backgroundColor: 'var(--bg-app)',
          borderColor: 'var(--border-default)',
        }}
      >
        <input
          ref={romInputRef}
          type="file"
          accept=".gba"
          className="hidden"
          onChange={(e) => void handleRomUpload(e)}
        />
        <input
          ref={savInputRef}
          type="file"
          accept=".sav"
          className="hidden"
          onChange={(e) => void handleSavUpload(e)}
        />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!ready}
            onClick={() => romInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition hover:opacity-85 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--accent)',
              borderColor: 'var(--accent)',
              color: 'var(--accent-on)',
            }}
          >
            <FileUp className="h-3 w-3" />
            {t('romButton')}
          </button>

          <button
            type="button"
            disabled={!ready}
            onClick={() => savInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold transition hover:opacity-85 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            .sav
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!romLoaded}
            onClick={handleTogglePause}
            title={paused ? t('emuResume') : t('emuPause')}
            className="rounded border p-1 transition hover:opacity-80 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            disabled={!romLoaded}
            onClick={handleCycleSpeed}
            title={t('emuSpeedTitle')}
            className="inline-flex items-center gap-0.5 rounded border px-1.5 py-1 font-mono text-[10px] font-bold transition hover:opacity-80 disabled:opacity-40"
            style={{
              backgroundColor: ffSpeed > 1 ? 'var(--accent-soft)' : 'var(--bg-surface)',
              borderColor: ffSpeed > 1 ? 'var(--accent)' : 'var(--border-default)',
              color: ffSpeed > 1 ? 'var(--accent-text)' : 'var(--text-primary)',
            }}
          >
            <FastForward className="h-3 w-3" />
            {ffSpeed}x
          </button>

          <button
            type="button"
            disabled={!ready}
            onClick={handleToggleMute}
            title={muted ? t('emuUnmute') : t('emuMute')}
            className="rounded border p-1 transition hover:opacity-80 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          {/* Menu secundário (⋯): Sync manual, Download .sav, Soft Reset, Touch, Teclas */}
          <div ref={moreMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setShowMoreMenu((v) => !v)}
              title="Mais opções"
              className="rounded border p-1 transition hover:opacity-80"
              style={{
                backgroundColor:
                  showMoreMenu || showKeybinds || showTouch
                    ? 'var(--accent-soft)'
                    : 'var(--bg-surface)',
                borderColor:
                  showMoreMenu || showKeybinds || showTouch
                    ? 'var(--accent)'
                    : 'var(--border-default)',
                color:
                  showMoreMenu || showKeybinds || showTouch
                    ? 'var(--accent-text)'
                    : 'var(--text-primary)',
              }}
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>

            {showMoreMenu && (
              <div
                className="absolute right-0 bottom-full z-40 mb-1.5 w-48 overflow-hidden rounded-lg border py-1 shadow-lg"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <button
                  type="button"
                  disabled={!romLoaded}
                  onClick={() => {
                    setShowMoreMenu(false);
                    handleManualSync();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium transition hover:opacity-80 disabled:opacity-40"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <RefreshCw className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  {t('emuSyncNowTitle')}
                </button>
                <button
                  type="button"
                  disabled={!romLoaded}
                  onClick={() => {
                    setShowMoreMenu(false);
                    void handleDownloadSave();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium transition hover:opacity-80 disabled:opacity-40"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Download className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  {t('emuDownloadSavTitle')}
                </button>
                <button
                  type="button"
                  disabled={!romLoaded}
                  onClick={() => {
                    setShowMoreMenu(false);
                    handleSoftReset();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium transition hover:opacity-80 disabled:opacity-40"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <RotateCcw className="h-3.5 w-3.5" style={{ color: 'var(--text-secondary)' }} />
                  {t('emuSoftResetTitle')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowTouch((v) => !v);
                  }}
                  className="flex w-full items-center justify-between gap-2 border-t px-3 py-1.5 text-left text-xs font-medium transition hover:opacity-80"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: showTouch ? 'var(--accent-text)' : 'var(--text-primary)',
                  }}
                >
                  <span className="inline-flex items-center gap-2">
                    <Smartphone className="h-3.5 w-3.5" />
                    {t('emuTouchToggleTitle')}
                  </span>
                  {showTouch && <span className="text-[10px] font-bold">ON</span>}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowKeybinds((v) => !v);
                    setCapturingButton(null);
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs font-medium transition hover:opacity-80"
                  style={{ color: showKeybinds ? 'var(--accent-text)' : 'var(--text-primary)' }}
                >
                  <span className="inline-flex items-center gap-2">
                    <Keyboard className="h-3.5 w-3.5" />
                    {t('emuRemapKeysTitle')}
                  </span>
                  {showKeybinds && <span className="text-[10px] font-bold">ON</span>}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Barra secundária compacta de Save States (S1 / S2 / S3) */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5"
        style={{
          backgroundColor: 'var(--bg-app)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-1">
          <span
            className="mr-1 text-[10px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            {t('stateLabel')}
          </span>
          {([1, 2, 3] as const).map((slot) => {
            const active = activeStateSlot === slot;
            const time = savedSlots[slot];
            return (
              <button
                key={slot}
                type="button"
                onClick={() => setActiveStateSlot(slot)}
                title={
                  time
                    ? t('emuStateSlotSavedTitle', { slot, time })
                    : t('emuStateSlotTitle', { slot })
                }
                className="rounded border px-2 py-0.5 font-mono text-[10px] font-bold transition"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-default)',
                  color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                }}
              >
                S{slot}
                {time ? '•' : ''}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {autosaveTime && (
            <button
              type="button"
              disabled={!romLoaded}
              onClick={handleLoadAutosave}
              title={`Restaurar último Autosave automático (${autosaveTime})`}
              className="inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-bold transition hover:opacity-85 disabled:opacity-40"
              style={{
                backgroundColor: 'var(--ok-bg)',
                borderColor: 'var(--ok-border)',
                color: 'var(--ok-text)',
              }}
            >
              Auto {autosaveTime}
            </button>
          )}

          <button
            type="button"
            disabled={!romLoaded}
            onClick={() => handleSaveStateSlot(activeStateSlot)}
            title={t('emuSaveStateSlotTitle', { slot: activeStateSlot })}
            className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold transition hover:opacity-85 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            <Save className="h-3 w-3" style={{ color: 'var(--accent)' }} />
            {t('saveState')}
          </button>

          <button
            type="button"
            disabled={!romLoaded}
            onClick={() => handleLoadStateSlot(activeStateSlot)}
            title={t('emuLoadStateSlotTitle', { slot: activeStateSlot })}
            className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold transition hover:opacity-85 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            <FolderOpen className="h-3 w-3" style={{ color: 'var(--accent)' }} />
            {t('loadState')}
          </button>
        </div>
      </div>

      {/* Painel expansível de remapeamento de teclas */}
      {showKeybinds && (
        <div
          className="border-t px-3 py-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-default)',
          }}
        >
          <div className="mb-1.5 flex items-center justify-between">
            <span
              className="text-[11px] font-bold"
              style={{ color: 'var(--text-primary)' }}
            >
              {t('remapKeyboard')}
            </span>
            <button
              type="button"
              onClick={handleResetKeybinds}
              className="text-[10px] font-semibold underline"
              style={{ color: 'var(--accent-text)' }}
            >
              {t('restoreDefault')}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {GBA_BUTTONS.map((btn) => {
              const isCapturing = capturingButton === btn;
              return (
                <button
                  key={btn}
                  type="button"
                  onClick={() => setCapturingButton(isCapturing ? null : btn)}
                  className="flex items-center justify-between rounded border px-2 py-1 text-[10px]"
                  style={{
                    backgroundColor: isCapturing ? 'var(--accent-soft)' : 'var(--bg-app)',
                    borderColor: isCapturing ? 'var(--accent)' : 'var(--border-default)',
                    color: isCapturing ? 'var(--accent-text)' : 'var(--text-primary)',
                  }}
                >
                  <span className="font-bold">{btn}</span>
                  <span className="font-mono">
                    {isCapturing ? '...' : keybinds[btn]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Controles Touch opcionais (compacto no Split-Screen mobile, ergonômico em Fullscreen ou quando a calc está recolhida) */}
      {showTouch && (
        <TouchControls
          compact={!isFullscreen && !mobileExpanded}
          onPress={(btn) => emuRef.current?.buttonPress(btn)}
          onRelease={(btn) => emuRef.current?.buttonUnpress(btn)}
        />
      )}

      {/* Status bar (oculta no split mobile para economizar espaço vertical) */}
      <div
        className={`${isFullscreen ? 'block' : 'hidden lg:block'} border-t px-3 py-1.5 text-[11px]`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        {statusMsg}
      </div>
    </aside>
  );
}
