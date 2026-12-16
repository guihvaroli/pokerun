import { useEffect, useMemo, useState } from 'react';
import { ClipboardPaste, Skull, X } from 'lucide-react';
import type { StarterType } from '@pokerun/shared';
import { FieldControlsBar } from './components/calc/FieldControlsBar';
import { Matrix6v6View } from './components/calc/Matrix6v6View';
import { OneVsOneView } from './components/calc/OneVsOneView';
import {
  WorkspaceHeader,
  type CalcViewMode,
} from './components/calc/WorkspaceHeader';
import { BossSidebar } from './components/layout/BossSidebar';
import { LivePartyBar } from './components/layout/LivePartyBar';
import { ImportPartyModal } from './components/modals/ImportPartyModal';
import { ManageBossesModal } from './components/modals/ManageBossesModal';
import { PcBoxModal } from './components/modals/PcBoxModal';
import { RunSettingsModal } from './components/modals/RunSettingsModal';
import { AboutLegalModal, type AboutLegalTab } from './components/modals/AboutLegalModal';
import { NuzlockePage } from './components/nuzlocke/NuzlockePage';
import { WebEmulatorPanel, type LiveRamTelemetry } from './components/emulator/WebEmulatorPanel';
import { useBattleState } from './hooks/useBattleState';
import { useBossProgress } from './hooks/useBossProgress';
import { useNuzlockeTracker } from './hooks/useNuzlockeTracker';
import { usePartySync } from './hooks/usePartySync';
import { useRunSettings } from './hooks/useRunSettings';
import { useTheme } from './hooks/useTheme';
import { useI18n } from './i18n/I18nContext';
import { LANGUAGE_LOCALES } from './i18n/translations';
import { SpriteImage } from './components/common/SpriteImage';
import { publishOverlaySnapshot } from './utils/overlayBridge';
import { downloadRunCardPng } from './utils/runCardGenerator';
import { getPokemonSpriteCandidates } from './utils/sprites';

const STARTER_STORAGE_KEY = 'rr41_player_starter_v1';
const SELECTED_BOSS_STORAGE_KEY = 'rr41_selected_boss_v1';

function loadInitialSelectedBoss(): string {
  try {
    if (typeof window !== 'undefined') {
      const fromUrl = new URLSearchParams(window.location.search).get('boss');
      if (fromUrl) return fromUrl;
    }
    return localStorage.getItem(SELECTED_BOSS_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function loadInitialStarter(): StarterType | null {
  try {
    const raw = localStorage.getItem(STARTER_STORAGE_KEY);
    if (raw === 'fire' || raw === 'water' || raw === 'grass') return raw;
  } catch {
    // ignore
  }
  return null;
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const { lang, t } = useI18n();
  const {
    settings: runSettings,
    toggleHardcoreMode,
    toggleMinimalGrindingMode,
    toggleNuzlockeMode,
  } = useRunSettings();

  const {
    party,
    pcBox,
    source,
    lastSyncAt,
    lastNote,
    applyShowdownParty,
    applySavFile,
    applySavBytes,
    applyRawRamParty,
    clearParty,
    importShowdownToBox,
    savePartyToBox,
    putBoxMonIntoParty,
    removeFromBox,
    clearBox,
  } = usePartySync();

  const {
    bosses,
    defeatedIds,
    seedIds,
    toggleDefeated,
    upsertBoss,
    deleteCustomBoss,
    importBossesJson,
    exportBossesJson,
    resetCustomBosses,
  } = useBossProgress(runSettings.hardcoreMode);

  const [playerStarter, setPlayerStarter] = useState<StarterType | null>(() =>
    loadInitialStarter(),
  );

  const visibleBosses = useMemo(() => {
    if (!playerStarter) return bosses;
    return bosses.filter(
      (b) => !b.playerStarter || b.playerStarter === playerStarter,
    );
  }, [bosses, playerStarter]);

  const handleToggleStarter = (starter: StarterType) => {
    setPlayerStarter((prev) => {
      const next = prev === starter ? null : starter;
      try {
        if (next) {
          localStorage.setItem(STARTER_STORAGE_KEY, next);
        } else {
          localStorage.removeItem(STARTER_STORAGE_KEY);
        }
      } catch {
        // ignore
      }
      return next;
    });
  };

  const [selectedBossId, setSelectedBossId] = useState<string>(() => {
    const saved = loadInitialSelectedBoss();
    if (saved && visibleBosses.some((b) => b.id === saved)) return saved;
    const nextUndefeated = visibleBosses.find((b) => !defeatedIds.has(b.id));
    return nextUndefeated?.id ?? visibleBosses[0]?.id ?? '';
  });
  const [selectedPlayerIdx, setSelectedPlayerIdx] = useState(0);
  const [selectedBossMonIdx, setSelectedBossMonIdx] = useState(0);
  const [viewMode, setViewMode] = useState<CalcViewMode>('1v1');
  const [isImportPartyOpen, setIsImportPartyOpen] = useState(false);
  const [isManageBossesOpen, setIsManageBossesOpen] = useState(false);
  const [isPcBoxOpen, setIsPcBoxOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAboutLegalOpen, setIsAboutLegalOpen] = useState(false);
  const [aboutLegalTab, setAboutLegalTab] = useState<AboutLegalTab>('licenses');
  const [comingSoonRomName, setComingSoonRomName] = useState<string | null>(null);
  const [isWebEmuOpen, setIsWebEmuOpen] = useState(false);
  const [isNuzlockePageOpen, setIsNuzlockePageOpen] = useState(false);
  const [liveTelemetry, setLiveTelemetry] = useState<LiveRamTelemetry | null>(null);

  // Persiste o último boss selecionado em localStorage
  useEffect(() => {
    if (!selectedBossId) return;
    try {
      localStorage.setItem(SELECTED_BOSS_STORAGE_KEY, selectedBossId);
    } catch {
      // ignore
    }
  }, [selectedBossId]);

  // Se o boss atualmente selecionado for excluído pelo filtro de inicial ou troca de modo,
  // abre no próximo boss ainda não derrotado (ou no primeiro compatível)
  useEffect(() => {
    if (visibleBosses.length > 0 && !visibleBosses.some((b) => b.id === selectedBossId)) {
      const nextUndefeated = visibleBosses.find((b) => !defeatedIds.has(b.id));
      setSelectedBossId(nextUndefeated?.id ?? visibleBosses[0].id);
    }
  }, [visibleBosses, selectedBossId, defeatedIds]);

  const activeBoss = useMemo(
    () =>
      visibleBosses.find((b) => b.id === selectedBossId) ??
      visibleBosses[0] ??
      null,
    [visibleBosses, selectedBossId],
  );

  useEffect(() => {
    if (selectedPlayerIdx >= party.length) {
      setSelectedPlayerIdx(0);
    }
  }, [party.length, selectedPlayerIdx]);

  useEffect(() => {
    setSelectedBossMonIdx(0);
  }, [activeBoss?.id]);

  const {
    field,
    fieldModified,
    playerOverrides,
    bossOverrides,
    updateField,
    resetFieldToBoss,
    setSideHpPercent,
    setSideStatus,
    setSideBoost,
    setSideMeta,
    resetFighterOverride,
  } = useBattleState(activeBoss);

  const {
    encounters: nuzlockeEncounters,
    recentDeathBanner,
    dismissDeathBanner,
    setRouteEncounter,
    removeRouteEncounter,
    resetNuzlocke,
  } = useNuzlockeTracker(
    runSettings.nuzlockeMode,
    party,
    pcBox,
    liveTelemetry,
    activeBoss?.name,
  );

  useEffect(() => {
    if (!runSettings.nuzlockeMode && isNuzlockePageOpen) {
      setIsNuzlockePageOpen(false);
    }
  }, [runSettings.nuzlockeMode, isNuzlockePageOpen]);

  // SEO dinâmico / título da aba
  useEffect(() => {
    if (runSettings.nuzlockeMode && isNuzlockePageOpen) {
      document.title = 'Nuzlocke Tracker — PokeRun';
    } else if (activeBoss) {
      document.title = `${activeBoss.name} (Cap ${activeBoss.levelCap}) — PokeRun`;
    } else {
      document.title = 'PokeRun — Live Calc & Nuzlocke Companion';
    }
  }, [runSettings.nuzlockeMode, isNuzlockePageOpen, activeBoss]);

  const nuzlockeStats = useMemo(() => {
    const vals = Object.values(nuzlockeEncounters);
    return {
      alive: vals.filter((e) => e.status === 'caught').length,
      dead: vals.filter((e) => e.status === 'dead').length,
    };
  }, [nuzlockeEncounters]);

  // Publica snapshot ao vivo para o OBS Streamer Overlay (/overlay)
  useEffect(() => {
    publishOverlaySnapshot({
      updatedAt: new Date().toISOString(),
      romName: 'Radical Red 4.1',
      hardcoreMode: runSettings.hardcoreMode,
      nuzlockeMode: runSettings.nuzlockeMode,
      bossName: activeBoss?.name ?? null,
      levelCap: activeBoss?.levelCap ?? 100,
      defeatedCount: bosses.filter((b) => defeatedIds.has(b.id)).length,
      totalBosses: bosses.length,
      deathsCount: nuzlockeStats.dead,
      party,
    });
  }, [
    party,
    activeBoss,
    bosses,
    defeatedIds,
    nuzlockeStats.dead,
    runSettings.hardcoreMode,
    runSettings.nuzlockeMode,
  ]);

  const handleGenerateRunCard = async () => {
    await downloadRunCardPng({
      romName: 'Pokémon Radical Red 4.1',
      hardcoreMode: runSettings.hardcoreMode,
      minimalGrindingMode: runSettings.minimalGrindingMode,
      nuzlockeMode: runSettings.nuzlockeMode,
      defeatedCount: bosses.filter((b) => defeatedIds.has(b.id)).length,
      totalBosses: bosses.length,
      currentBossName: activeBoss?.name ?? null,
      levelCap: activeBoss?.levelCap ?? 100,
      nuzlockeAlive: nuzlockeStats.alive,
      nuzlockeDead: nuzlockeStats.dead,
      pcBoxCount: pcBox.length,
      party,
      locale: LANGUAGE_LOCALES[lang],
      labels: {
        canvasUnavailable: t('cardCanvasUnavailable'),
        exportError: t('cardExportError'),
        bossesDefeated: t('cardBossesDefeated'),
        nuzlockeStatus: t('cardNuzlockeStatus'),
        pcBoxTotal: t('cardPcBoxTotal'),
        nextBossCap: t('cardNextBossCap'),
        aliveRipValue: t('cardAliveRip', { alive: nuzlockeStats.alive, dead: nuzlockeStats.dead }),
        inBoxValue: t('cardInBox', { count: pcBox.length }),
        levelCapValue: t('cardLevelCap', { cap: activeBoss?.levelCap ?? 100 }),
        emptySlotValue: t('cardEmptySlot'),
        noAbility: t('noAbility'),
        noItem: t('noItem'),
        generatedVia: t('cardGeneratedVia'),
      },
    });
  };

  const selectedPlayerMon = party[selectedPlayerIdx] ?? party[0];

  const handleSelectMatrixMatchup = (playerIdx: number, bossIdx: number) => {
    setSelectedPlayerIdx(playerIdx);
    setSelectedBossMonIdx(bossIdx);
    setViewMode('1v1');
  };

  return (
    <div
      className="flex h-screen w-screen overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-app)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Painel esquerdo opcional: mGBA Web lado a lado (~2/5 da tela) */}
      <WebEmulatorPanel
        isOpen={isWebEmuOpen}
        onClose={() => setIsWebEmuOpen(false)}
        onSyncSaveBytes={applySavBytes}
        onSyncRawRam={applyRawRamParty}
        onLiveTelemetry={setLiveTelemetry}
      />

      {/* Área 1: Sidebar Esquerda (Progressão da Run) */}
      <BossSidebar
        bosses={visibleBosses}
        selectedBossId={activeBoss?.id ?? ''}
        defeatedIds={defeatedIds}
        theme={theme}
        playerStarter={playerStarter}
        onSelectStarter={handleToggleStarter}
        onToggleTheme={toggleTheme}
        onSelectBoss={setSelectedBossId}
        onToggleDefeated={toggleDefeated}
        onOpenManageBosses={() => setIsManageBossesOpen(true)}
        onSelectComingSoonRom={(romName) => {
          setComingSoonRomName(romName);
          setAboutLegalTab('support');
          setIsAboutLegalOpen(true);
        }}
        onOpenAboutLegal={(tab) => {
          setComingSoonRomName(null);
          setAboutLegalTab(tab);
          setIsAboutLegalOpen(true);
        }}
      />

      {/* Coluna Direita: Área 2 (Live Party) + Área 3 (Calculadora) */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <LivePartyBar
          party={party}
          selectedPlayerIndex={selectedPlayerIdx}
          onSelectPlayerIndex={setSelectedPlayerIdx}
          source={source}
          lastSyncAt={lastSyncAt}
          lastNote={lastNote}
          levelCap={activeBoss?.levelCap ?? 100}
          boxCount={pcBox.length}
          isWebEmuOpen={isWebEmuOpen}
          nuzlockeEnabled={runSettings.nuzlockeMode}
          isNuzlockePageOpen={isNuzlockePageOpen}
          onOpenImportParty={() => setIsImportPartyOpen(true)}
          onOpenPcBox={() => setIsPcBoxOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onToggleNuzlockePage={() => setIsNuzlockePageOpen((v) => !v)}
          onToggleWebEmu={() => setIsWebEmuOpen((v) => !v)}
          onUploadSav={applySavFile}
          onClearParty={clearParty}
        />

        <main className="flex-1 overflow-y-auto px-6 py-5">
          {recentDeathBanner && (
            <div
              className="mx-auto mb-4 flex max-w-[1440px] items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs font-bold"
              style={{
                backgroundColor: 'var(--danger-bg)',
                borderColor: 'var(--danger-border)',
                color: 'var(--danger-text)',
              }}
            >
              <span className="inline-flex items-center gap-2">
                <Skull className="h-4 w-4" />
                {recentDeathBanner}
              </span>
              <button
                type="button"
                onClick={dismissDeathBanner}
                className="rounded p-0.5 hover:opacity-75"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {runSettings.nuzlockeMode && isNuzlockePageOpen ? (
            <NuzlockePage
              encounters={nuzlockeEncounters}
              liveWildMon={liveTelemetry?.wildMon ?? null}
              currentRoute={liveTelemetry?.currentRoute ?? null}
              onSetEncounter={setRouteEncounter}
              onRemoveEncounter={removeRouteEncounter}
              onResetNuzlocke={resetNuzlocke}
              onGenerateRunCard={handleGenerateRunCard}
            />
          ) : activeBoss ? (
            <div className="mx-auto max-w-[1440px] space-y-5">
              <WorkspaceHeader
                boss={activeBoss}
                viewMode={viewMode}
                onChangeViewMode={setViewMode}
              />

              <FieldControlsBar
                field={field}
                fieldModified={fieldModified}
                onUpdateField={updateField}
                onResetField={resetFieldToBoss}
              />

              {selectedPlayerMon ? (
                viewMode === '1v1' ? (
                  <OneVsOneView
                    playerMon={selectedPlayerMon}
                    boss={activeBoss}
                    selectedBossIndex={selectedBossMonIdx}
                    onSelectBossIndex={setSelectedBossMonIdx}
                    field={field}
                    playerOverride={playerOverrides[selectedPlayerMon.id]}
                    bossOverride={
                      activeBoss.team[selectedBossMonIdx]
                        ? bossOverrides[activeBoss.team[selectedBossMonIdx].id]
                        : undefined
                    }
                    compactLayout={isWebEmuOpen}
                    onChangeHpPercent={setSideHpPercent}
                    onChangeStatus={setSideStatus}
                    onChangeBoost={setSideBoost}
                    onChangeMeta={setSideMeta}
                    onResetOverride={resetFighterOverride}
                  />
                ) : (
                  <Matrix6v6View
                    party={party}
                    boss={activeBoss}
                    field={field}
                    playerOverrides={playerOverrides}
                    bossOverrides={bossOverrides}
                    onSelectMatchup={handleSelectMatrixMatchup}
                  />
                )
              ) : (
                <div className="space-y-4">
                  {/* Aviso limpo enquanto nenhum .sav / party foi carregado */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-5 py-4"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    <div>
                      <p
                        className="text-sm font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {t('noTeamLoaded')}
                      </p>
                      <p
                        className="mt-0.5 text-xs"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {t('noTeamHint')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsImportPartyOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-on)',
                      }}
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" />
                      {t('importShowdown')}
                    </button>
                  </div>

                  {/* Prévia do time do boss selecionado para consulta imediata */}
                  <div>
                    <h3
                      className="mb-2 text-[11px] font-bold tracking-wider uppercase"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {t('bossTeamHeading', {
                        name: activeBoss.name,
                        count: activeBoss.team.length,
                      })}
                    </h3>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                      {activeBoss.team.map((mon) => (
                        <div
                          key={mon.id}
                          className="rounded-xl border p-3.5"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-default)',
                            boxShadow: 'var(--shadow-card)',
                          }}
                        >
                          <div className="flex items-center gap-3">
                            <SpriteImage
                              candidates={getPokemonSpriteCandidates(mon, true)}
                              alt={mon.species}
                              size={54}
                              framed
                              animateFallback
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <span
                                  className="truncate text-sm font-bold"
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  {mon.species}
                                </span>
                                <span
                                  className="shrink-0 font-mono text-xs tabular-nums"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  Lv.{mon.level} · {mon.nature}
                                </span>
                              </div>
                              <p
                                className="mt-1 truncate text-xs"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                {mon.ability || '—'} ·{' '}
                                <strong style={{ color: 'var(--text-primary)' }}>
                                  {mon.item || 'Sem item'}
                                </strong>
                              </p>
                            </div>
                          </div>
                          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                            {mon.moves.map((mv, i) => (
                              <span
                                key={`${mon.id}-${i}`}
                                className="truncate rounded border px-2 py-1 text-[11px] font-medium"
                                style={{
                                  backgroundColor: 'var(--bg-app)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                {mv}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div
              className="flex h-full items-center justify-center text-sm"
              style={{ color: 'var(--text-muted)' }}
            >
              {t('selectBossToStart')}
            </div>
          )}
        </main>
      </div>

      {/* Modais */}
      <ImportPartyModal
        isOpen={isImportPartyOpen}
        defaultLevel={activeBoss?.levelCap ?? 27}
        onClose={() => setIsImportPartyOpen(false)}
        onImport={applyShowdownParty}
      />

      <PcBoxModal
        isOpen={isPcBoxOpen}
        pcBox={pcBox}
        party={party}
        selectedSlotIndex={selectedPlayerIdx}
        defaultLevel={activeBoss?.levelCap ?? 27}
        targetBossMon={activeBoss?.team[selectedBossMonIdx] ?? activeBoss?.team[0] ?? null}
        field={field}
        onClose={() => setIsPcBoxOpen(false)}
        onSavePartyToBox={savePartyToBox}
        onImportShowdownToBox={importShowdownToBox}
        onPutIntoParty={putBoxMonIntoParty}
        onRemoveFromBox={removeFromBox}
        onClearBox={clearBox}
      />

      <RunSettingsModal
        isOpen={isSettingsOpen}
        settings={runSettings}
        onClose={() => setIsSettingsOpen(false)}
        onToggleHardcore={toggleHardcoreMode}
        onToggleMgm={toggleMinimalGrindingMode}
        onToggleNuzlocke={toggleNuzlockeMode}
        onGenerateRunCard={handleGenerateRunCard}
      />

      <AboutLegalModal
        isOpen={isAboutLegalOpen}
        initialTab={aboutLegalTab}
        focusRomName={comingSoonRomName}
        onClose={() => setIsAboutLegalOpen(false)}
      />

      <ManageBossesModal
        isOpen={isManageBossesOpen}
        bosses={bosses}
        seedIds={seedIds}
        onClose={() => setIsManageBossesOpen(false)}
        onUpsertBoss={upsertBoss}
        onDeleteCustomBoss={deleteCustomBoss}
        onExportJson={exportBossesJson}
        onImportJson={importBossesJson}
        onResetToSeed={resetCustomBosses}
      />
    </div>
  );
}

export default App;
