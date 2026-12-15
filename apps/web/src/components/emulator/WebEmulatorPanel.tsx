import { useEffect, useRef, useState } from 'react';
import {
  Download,
  FastForward,
  FileUp,
  Gamepad2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { parseRadRed41PartyEntry, type PokemonInstance } from '@rr41/shared';
import { resolveFireRedMapLocation } from '../../data/kantoRoutes';
import mGBA from '../../vendor/mgba-wasm/mgba.wrapper.js';
import type { mGBAEmulator } from '../../vendor/mgba-wasm/mgba';

const RR41_ADDR_PARTY_COUNT = 0x02024029;
const RR41_ADDR_ENEMY_COUNT = 0x0202402a;
const RR41_ADDR_ENEMY_BASE = 0x0202402c;
const RR41_ADDR_PARTY_BASE = 0x02024284;
const RR41_ADDR_BATTLE_TYPE_FLAGS = 0x02022b4c;
const RR41_ADDR_SAVE_BLOCK1_PTR = 0x03005008;
const RR41_PARTY_MON_SIZE = 100;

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
  const lastRamSnapshotRef = useRef<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>(
    'Carregue a ROM (.gba) do Radical Red 4.1 para jogar aqui.',
  );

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

  if (!isOpen) return null;

  const handleRomUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const emu = emuRef.current;
    if (!file || !emu) return;

    setStatusMsg(`Carregando ${file.name}...`);
    emu.uploadRom(file, () => {
      const romPath = `${emu.filePaths().gamePath}/${file.name}`;
      const ok = emu.loadGame(romPath);
      if (ok) {
        setRomLoaded(file.name);
        setPaused(false);
        setStatusMsg(`Rodando ${file.name}. Teclas: Setas, Z (A), X (B), Enter (Start), Backspace (Select), A/S (L/R).`);
        const bytes = emu.getSave();
        if (bytes && bytes.length > 0) {
          onSyncSaveBytes(bytes, 'mGBA Web');
        }
      } else {
        setStatusMsg(`Falha ao abrir ${file.name}.`);
      }
    });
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
          >
            mGBA Web
          </span>
          {romLoaded && (
            <span
              className="truncate text-[11px]"
              style={{ color: 'var(--text-muted)' }}
            >
              · {romLoaded}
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
              {inputFocused ? 'Teclado ativo' : 'Clique no jogo'}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            title={isFullscreen ? 'Voltar ao modo lado a lado' : 'Tela cheia'}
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
            title="Fechar emulador web"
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
          onChange={handleRomUpload}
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
            ROM .gba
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
        </div>
      </div>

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
