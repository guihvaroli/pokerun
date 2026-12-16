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
import { parseRadRed41PartyEntry, type PokemonInstance } from '@pokerun/shared';
import { resolveFireRedMapLocation } from '../../data/kantoRoutes';
import { detectRomHeaderTitle } from '../../data/romProfiles';
import { useGamepadBridge } from '../../hooks/useGamepadBridge';
import { useI18n } from '../../i18n/I18nContext';
import mGBA from '../../vendor/mgba-wasm/mgba.wrapper.js';
import type { mGBAEmulator } from '../../vendor/mgba-wasm/mgba';
import { TouchControls } from './TouchControls';

const RR41_ADDR_PARTY_COUNT = 0x02024029;
const RR41_ADDR_ENEMY_COUNT = 0x0202402a;
const RR41_ADDR_ENEMY_BASE = 0x0202402c;
const RR41_ADDR_PARTY_BASE = 0x02024284;
const RR41_ADDR_BATTLE_TYPE_FLAGS = 0x02022b4c;
const RR41_ADDR_SAVE_BLOCK1_PTR = 0x03005008;
const RR41_PARTY_MON_SIZE = 100;

const SAVESTATE_SLOTS_STORAGE_KEY = 'rr41_savestate_slots_v1';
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
}

interface WebEmulatorPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSyncSaveBytes: (
    bytes: Uint8Array,
    label?: string,
  ) => { ok: boolean; count: number; error?: string };
  onSyncRawRam: (
    rawBytes: Uint8Array,
    partyCount?: number,
    label?: string,
  ) => { ok: boolean; count: number; error?: string };
  onLiveTelemetry?: (telemetry: LiveRamTelemetry) => void;
}

export function WebEmulatorPanel({
  isOpen,
  onClose,
  onSyncSaveBytes,
  onSyncRawRam,
  onLiveTelemetry,
}: WebEmulatorPanelProps) {
  const { t } = useI18n();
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
  const [showTouch, setShowTouch] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  );
  const [showKeybinds, setShowKeybinds] = useState(false);
  const [keybinds, setKeybinds] = useState<Record<GbaButton, string>>(() => loadKeybinds());
  const [capturingButton, setCapturingButton] = useState<GbaButton | null>(null);
  const lastRamSnapshotRef = useRef<string | null>(null);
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
    setStatusMsg('Inicializando mGBA WebAssembly...');

    void (async () => {
      try {
        if (!window.crossOriginIsolated) {
          setStatusMsg(
            'Cross-Origin Isolation desativado. Reinicie o servidor dev (npm run dev) para ativar COOP/COEP.',
          );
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
              const res = onSyncSaveBytes(bytes, 'mGBA Web (auto-sync)');
              if (res.ok) {
                setStatusMsg(`Save persistido e party sincronizada (${res.count} Pokémon).`);
              }
            }
          },
        });
        emuRef.current = emu;
        setReady(true);

        const existingRoms = emu.listRoms().filter((f) => f.toLowerCase().endsWith('.gba'));
        if (existingRoms.length > 0) {
          setStatusMsg(
            `mGBA Web pronto! Carregue uma ROM .gba ou clique em "${existingRoms[0]}".`,
          );
        } else {
          setStatusMsg('mGBA Web pronto! Selecione sua ROM .gba (e opcionalmente seu .sav).');
        }
      } catch (err) {
        if (!cancelled) {
          setStatusMsg(
            `Erro ao iniciar mGBA Web: ${err instanceof Error ? err.message : String(err)}`,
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

  // Polling ao vivo da RAM (gPlayerParty em 0x02024284) a cada 500ms usando o fork custom do mGBA-WASM
  useEffect(() => {
    if (!isOpen || !romLoaded) return;

    const timer = window.setInterval(() => {
      const emu = emuRef.current;
      if (!emu || typeof emu.readBus8 !== 'function' || typeof emu.readRamRange !== 'function') {
        return;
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

      const res = onSyncRawRam(raw, partyCount, 'mGBA Web RAM');
      if (res.ok) {
        lastRamSnapshotRef.current = snap;
      }

      // Lê mapa atual (gSaveBlock1Ptr -> mapGroup/mapNum) + batalha selvagem (gBattleTypeFlags + gEnemyParty[0])
      if (onLiveTelemetry) {
        let currentRoute: string | null = null;
        const ptrBytes = emu.readRamRange(RR41_ADDR_SAVE_BLOCK1_PTR, 4);
        if (ptrBytes && ptrBytes.length === 4) {
          const sb1Ptr =
            (ptrBytes[0] |
              (ptrBytes[1] << 8) |
              (ptrBytes[2] << 16) |
              (ptrBytes[3] << 24)) >>>
            0;
          if (sb1Ptr >= 0x02000000 && sb1Ptr < 0x02040000) {
            const mapGroup = emu.readBus8(sb1Ptr + 4);
            const mapNum = emu.readBus8(sb1Ptr + 5);
            if (mapGroup >= 0 && mapNum >= 0) {
              currentRoute = resolveFireRedMapLocation(mapGroup, mapNum);
            }
          }
        }

        const flagBytes = emu.readRamRange(RR41_ADDR_BATTLE_TYPE_FLAGS, 4);
        const battleFlags =
          flagBytes && flagBytes.length === 4
            ? ((flagBytes[0] |
                (flagBytes[1] << 8) |
                (flagBytes[2] << 16) |
                (flagBytes[3] << 24)) >>>
                0)
            : 0;
        const isTrainerBattle = (battleFlags & 0x08) !== 0;

        const enemyCount = emu.readBus8(RR41_ADDR_ENEMY_COUNT);
        let wildMon: PokemonInstance | null = null;
        if (!isTrainerBattle && enemyCount === 1) {
          const enemyRaw = emu.readRamRange(RR41_ADDR_ENEMY_BASE, RR41_PARTY_MON_SIZE);
          wildMon = enemyRaw ? parseRadRed41PartyEntry(enemyRaw, 0, 0, 'wild') : null;
        }

        onLiveTelemetry({
          currentRoute,
          wildMon,
          isInWildBattle: Boolean(wildMon && !isTrainerBattle),
        });
      }
    }, 500);

    return () => window.clearInterval(timer);
  }, [isOpen, romLoaded, onSyncRawRam, onLiveTelemetry]);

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
          const time = new Date().toLocaleTimeString('pt-BR', {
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
          setStatusMsg(`Save State S${slot} salvo (${time}).`);
        }
      } else {
        const ok = emu.loadState(slot);
        setStatusMsg(ok ? `Save State S${slot} carregado.` : `Slot S${slot} vazio.`);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, romLoaded, inputFocused, capturingButton]);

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

    setStatusMsg(`Carregando ${file.name}...`);
    emu.uploadRom(file, () => {
      const romPath = `${emu.filePaths().gamePath}/${file.name}`;
      const ok = emu.loadGame(romPath);
      if (ok) {
        setRomLoaded(file.name);
        setPaused(false);
        const headerBadge = detectedHeader ? ` [Header: ${detectedHeader}]` : '';
        setStatusMsg(
          `Rodando ${file.name}${headerBadge}. Setas, Z(A), X(B), Enter(Start), Backspace(Select), A/S(L/R).`,
        );
        const bytes = emu.getSave();
        if (bytes && bytes.length > 0) {
          onSyncSaveBytes(bytes, 'Emulador Web');
        }
      } else {
        setStatusMsg(`Falha ao abrir ${file.name}.`);
      }
    });
  };

  const handleSaveStateSlot = (slot: 1 | 2 | 3) => {
    const emu = emuRef.current;
    if (!emu || !romLoaded) return;
    const ok = emu.saveState(slot);
    if (ok) {
      void emu.FSSync();
      const time = new Date().toLocaleTimeString('pt-BR', {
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
      setStatusMsg(`Save State S${slot} salvo (${time}).`);
    } else {
      setStatusMsg(`Não foi possível salvar no slot S${slot}.`);
    }
  };

  const handleLoadStateSlot = (slot: 1 | 2 | 3) => {
    const emu = emuRef.current;
    if (!emu || !romLoaded) return;
    const ok = emu.loadState(slot);
    setStatusMsg(ok ? `Save State S${slot} carregado.` : `Slot S${slot} está vazio.`);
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
    setStatusMsg('Teclas restauradas para o padrão.');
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

      const res = onSyncSaveBytes(bytes, `mGBA Web (${file.name})`);
      setStatusMsg(
        res.ok
          ? `Save ${file.name} carregado e sincronizado (${res.count} Pokémon).`
          : `Save ${file.name} carregado no emulador.`,
      );
    } catch (err) {
      setStatusMsg(
        `Erro ao carregar save: ${err instanceof Error ? err.message : String(err)}`,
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
    setPaused(false);
    setStatusMsg(`Jogo reiniciado (${romLoaded}).`);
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
      const partyCount = emu.readBus8(RR41_ADDR_PARTY_COUNT);
      if (partyCount >= 1 && partyCount <= 6) {
        const raw = emu.readRamRange(RR41_ADDR_PARTY_BASE, partyCount * RR41_PARTY_MON_SIZE);
        if (raw && raw.length >= partyCount * RR41_PARTY_MON_SIZE) {
          const res = onSyncRawRam(raw, partyCount, 'mGBA Web RAM');
          if (res.ok) {
            setStatusMsg(`Party sincronizada ao vivo da RAM (${res.count} Pokémon)!`);
            return;
          }
        }
      }
    }

    const bytes = emu.getSave();
    if (!bytes || bytes.length === 0) {
      setStatusMsg('Nenhum Pokémon encontrado na RAM nem no .sav ainda.');
      return;
    }
    const res = onSyncSaveBytes(bytes, 'mGBA Web');
    setStatusMsg(
      res.ok
        ? `Party sincronizada do .sav (${res.count} Pokémon).`
        : (res.error ?? 'Falha ao ler party do save.'),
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
      setStatusMsg('Nenhum save disponível para download.');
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
    setStatusMsg('Backup .sav baixado e salvo no navegador!');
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
          : 'flex h-full w-[32vw] min-w-[320px] max-w-[460px] shrink-0 flex-col border-r'
      }
      style={{
        backgroundColor: isFullscreen ? '#000000' : 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between gap-2 border-b px-3.5 py-2.5"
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
              className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold"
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

      {/* Canvas GBA (240x160 = 3:2) */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black p-2">
        <canvas
          ref={canvasRef}
          width={240}
          height={160}
          className="max-h-full max-w-full object-contain"
          style={{
            width: isFullscreen ? 'auto' : '100%',
            height: isFullscreen ? '100%' : 'auto',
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
            title={paused ? 'Retomar' : 'Pausar'}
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
            onClick={handleSoftReset}
            title="Reiniciar jogo (volta ao menu inicial com o save carregado)"
            className="rounded border p-1 transition hover:opacity-80 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={!romLoaded}
            onClick={handleCycleSpeed}
            title="Velocidade (1x / 2x / 4x)"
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
            title={muted ? 'Ativar som' : 'Mutar'}
            className="rounded border p-1 transition hover:opacity-80 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            disabled={!romLoaded}
            onClick={handleManualSync}
            title="Sincronizar party agora"
            className="rounded border p-1 transition hover:opacity-80 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--accent)',
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={!romLoaded}
            onClick={() => void handleDownloadSave()}
            title="Baixar backup do .sav"
            className="rounded border p-1 transition hover:opacity-80 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            <Download className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowTouch((v) => !v)}
            title="Mostrar/ocultar controles Touch"
            className="rounded border p-1 transition hover:opacity-80"
            style={{
              backgroundColor: showTouch ? 'var(--accent-soft)' : 'var(--bg-surface)',
              borderColor: showTouch ? 'var(--accent)' : 'var(--border-default)',
              color: showTouch ? 'var(--accent-text)' : 'var(--text-primary)',
            }}
          >
            <Smartphone className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowKeybinds((v) => !v);
              setCapturingButton(null);
            }}
            title="Remapear teclas do teclado"
            className="rounded border p-1 transition hover:opacity-80"
            style={{
              backgroundColor: showKeybinds ? 'var(--accent-soft)' : 'var(--bg-surface)',
              borderColor: showKeybinds ? 'var(--accent)' : 'var(--border-default)',
              color: showKeybinds ? 'var(--accent-text)' : 'var(--text-primary)',
            }}
          >
            <Keyboard className="h-3.5 w-3.5" />
          </button>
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
                    ? `Slot ${slot} (salvo às ${time}) — Shift+F${slot} salva / F${slot} carrega`
                    : `Slot ${slot} — Shift+F${slot} salva / F${slot} carrega`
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
          <button
            type="button"
            disabled={!romLoaded}
            onClick={() => handleSaveStateSlot(activeStateSlot)}
            title={`Salvar State no slot S${activeStateSlot} (Shift+F${activeStateSlot})`}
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
            title={`Load S${activeStateSlot} (F${activeStateSlot})`}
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

      {/* Controles Touch opcionais */}
      {showTouch && (
        <TouchControls
          onPress={(btn) => emuRef.current?.buttonPress(btn)}
          onRelease={(btn) => emuRef.current?.buttonUnpress(btn)}
        />
      )}

      {/* Status bar */}
      <div
        className="border-t px-3 py-1.5 text-[11px]"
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
