import { useState } from 'react';
import {
  Copy,
  Download,
  FileJson,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createDefaultFieldCondition,
  formatShowdownTeam,
  parseShowdownTeam,
  type GameType,
  type TailwindTarget,
  type TerrainType,
  type TrainerBattle,
  type WeatherType,
} from '@pokerun/shared';

interface ManageBossesModalProps {
  isOpen: boolean;
  bosses: TrainerBattle[];
  seedIds: Set<string>;
  onClose: () => void;
  onUpsertBoss: (boss: TrainerBattle) => void;
  onDeleteCustomBoss: (bossId: string) => void;
  onExportJson: () => string;
  onImportJson: (rawJson: string) => { ok: boolean; count: number; error?: string };
  onResetToSeed: () => void;
}

const WEATHERS: WeatherType[] = [
  'None',
  'Sun',
  'Rain',
  'Sand',
  'Snow',
  'Harsh Sunshine',
  'Heavy Rain',
];

const TERRAINS: TerrainType[] = [
  'None',
  'Electric',
  'Grassy',
  'Misty',
  'Psychic',
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const INPUT_STYLE = {
  backgroundColor: 'var(--bg-app)',
  borderColor: 'var(--border-default)',
  color: 'var(--text-primary)',
};

export function ManageBossesModal({
  isOpen,
  bosses,
  seedIds,
  onClose,
  onUpsertBoss,
  onDeleteCustomBoss,
  onExportJson,
  onImportJson,
  onResetToSeed,
}: ManageBossesModalProps) {
  const [tab, setTab] = useState<'editor' | 'json'>('editor');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [order, setOrder] = useState<number>(bosses.length + 1);
  const [split, setSplit] = useState('Mid-Game');
  const [location, setLocation] = useState('');
  const [levelCap, setLevelCap] = useState<number>(44);
  const [format, setFormat] = useState<GameType>('Singles');
  const [notes, setNotes] = useState('');
  const [weatherType, setWeatherType] = useState<WeatherType>('None');
  const [weatherPerm, setWeatherPerm] = useState(true);
  const [terrainType, setTerrainType] = useState<TerrainType>('None');
  const [terrainPerm, setTerrainPerm] = useState(true);
  const [trickRoom, setTrickRoom] = useState(false);
  const [trickRoomPerm, setTrickRoomPerm] = useState(true);
  const [tailwind, setTailwind] = useState(false);
  const [tailwindPerm, setTailwindPerm] = useState(true);
  const [tailwindTarget, setTailwindTarget] = useState<TailwindTarget>('boss');
  const [gravity, setGravity] = useState(false);
  const [wonderRoom, setWonderRoom] = useState(false);
  const [teamText, setTeamText] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const [jsonInput, setJsonInput] = useState('');

  if (!isOpen) return null;

  const resetFormForNew = () => {
    setEditingId(null);
    setName('');
    setOrder(Math.max(0, ...bosses.map((b) => b.order)) + 1);
    setSplit('Pré-Erika');
    setLocation('');
    setLevelCap(44);
    setFormat('Singles');
    setNotes('');
    setWeatherType('None');
    setWeatherPerm(true);
    setTerrainType('None');
    setTerrainPerm(true);
    setTrickRoom(false);
    setTrickRoomPerm(true);
    setTailwind(false);
    setTailwindPerm(true);
    setTailwindTarget('boss');
    setGravity(false);
    setWonderRoom(false);
    setTeamText('');
    setFeedback(null);
  };

  const loadBossIntoForm = (boss: TrainerBattle) => {
    setEditingId(boss.id);
    setName(boss.name);
    setOrder(boss.order);
    setSplit(boss.split);
    setLocation(boss.location);
    setLevelCap(boss.levelCap);
    setFormat(boss.format);
    setNotes(boss.notes);
    setWeatherType(boss.fieldConditions.weather.type);
    setWeatherPerm(boss.fieldConditions.weather.isPermanent);
    setTerrainType(boss.fieldConditions.terrain.type);
    setTerrainPerm(boss.fieldConditions.terrain.isPermanent);
    setTrickRoom(boss.fieldConditions.pseudoWeather.trickRoom.active);
    setTrickRoomPerm(boss.fieldConditions.pseudoWeather.trickRoom.isPermanent);
    setTailwind(boss.fieldConditions.pseudoWeather.tailwind.active);
    setTailwindPerm(boss.fieldConditions.pseudoWeather.tailwind.isPermanent);
    setTailwindTarget(boss.fieldConditions.pseudoWeather.tailwind.appliesTo);
    setGravity(boss.fieldConditions.pseudoWeather.gravity.active);
    setWonderRoom(boss.fieldConditions.pseudoWeather.wonderRoom.active);
    setTeamText(formatShowdownTeam(boss.team));
    setFeedback(null);
  };

  const handleSaveBoss = () => {
    if (!name.trim()) {
      setFeedback({ kind: 'err', text: 'Informe o nome do boss.' });
      return;
    }

    const parsedTeam = parseShowdownTeam(teamText, {
      defaultLevel: levelCap,
      idPrefix: slugify(name) || 'boss',
      minimalGrindingMode: true,
    });

    if (parsedTeam.length === 0) {
      setFeedback({
        kind: 'err',
        text: 'Cole ao menos 1 Pokémon válido no formato Showdown para o time do boss.',
      });
      return;
    }

    const fieldConditions = createDefaultFieldCondition(format);
    fieldConditions.weather = {
      type: weatherType,
      isPermanent: weatherType !== 'None' && weatherPerm,
    };
    fieldConditions.terrain = {
      type: terrainType,
      isPermanent: terrainType !== 'None' && terrainPerm,
    };
    fieldConditions.pseudoWeather.trickRoom = {
      active: trickRoom,
      isPermanent: trickRoom && trickRoomPerm,
    };
    fieldConditions.pseudoWeather.tailwind = {
      active: tailwind,
      isPermanent: tailwind && tailwindPerm,
      appliesTo: tailwindTarget,
    };
    fieldConditions.pseudoWeather.gravity = {
      active: gravity,
      isPermanent: gravity,
    };
    fieldConditions.pseudoWeather.wonderRoom = {
      active: wonderRoom,
      isPermanent: wonderRoom,
    };

    const id =
      editingId ??
      `rr41-custom-${String(order).padStart(2, '0')}-${slugify(name)}-${Date.now().toString(36)}`;

    const bossObj: TrainerBattle = {
      id,
      order,
      name: name.trim(),
      split: split.trim() || 'Custom',
      location: location.trim() || 'Kanto',
      levelCap,
      format,
      fieldConditions,
      notes: notes.trim(),
      team: parsedTeam,
      isCustom: true,
    };

    onUpsertBoss(bossObj);
    setEditingId(id);
    setFeedback({
      kind: 'ok',
      text: `Boss "${bossObj.name}" salvo com ${parsedTeam.length} Pokémon.`,
    });
  };

  const handleDownloadJson = () => {
    const content = onExportJson();
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pokerun-bosses.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(onExportJson());
      setFeedback({ kind: 'ok', text: 'JSON copiado para a área de transferência.' });
    } catch {
      setFeedback({ kind: 'err', text: 'Não foi possível copiar automaticamente.' });
    }
  };

  const handleImportJsonSubmit = () => {
    const res = onImportJson(jsonInput);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error ?? 'Erro ao importar JSON.' });
      return;
    }
    setFeedback({
      kind: 'ok',
      text: `${res.count} bosses importados com sucesso.`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div
        className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--border-default)' }}
        >
          <div className="flex flex-wrap items-center gap-4">
            <h2
              className="text-sm font-bold"
              style={{ color: 'var(--text-primary)' }}
            >
              Gerenciar / Importar Bosses
            </h2>
            <div
              className="inline-flex rounded-md border p-0.5 text-xs"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-default)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setTab('editor');
                  setFeedback(null);
                }}
                className="rounded px-2.5 py-1 font-medium transition"
                style={{
                  backgroundColor: tab === 'editor' ? 'var(--accent)' : 'transparent',
                  color: tab === 'editor' ? 'var(--accent-on)' : 'var(--text-secondary)',
                }}
              >
                Editor / Showdown
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('json');
                  setJsonInput(onExportJson());
                  setFeedback(null);
                }}
                className="inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition"
                style={{
                  backgroundColor: tab === 'json' ? 'var(--accent)' : 'transparent',
                  color: tab === 'json' ? 'var(--accent-on)' : 'var(--text-secondary)',
                }}
              >
                <FileJson className="h-3.5 w-3.5" />
                Exportar / Importar JSON
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 transition hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {tab === 'editor' ? (
          <div className="flex flex-1 overflow-hidden">
            {/* Lista lateral */}
            <div
              className="flex w-60 shrink-0 flex-col border-r p-3"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-default)',
              }}
            >
              <button
                type="button"
                onClick={resetFormForNew}
                className="mb-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-on)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Novo Boss
              </button>

              <div className="flex-1 space-y-1.5 overflow-y-auto">
                {bosses.map((boss) => {
                  const active = editingId === boss.id;
                  const canDelete = boss.isCustom && !seedIds.has(boss.id);
                  return (
                    <div
                      key={boss.id}
                      onClick={() => loadBossIntoForm(boss)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') loadBossIntoForm(boss);
                      }}
                      className="flex cursor-pointer items-center justify-between rounded-md border px-2.5 py-2 text-xs transition"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent-soft)'
                          : 'var(--bg-surface)',
                        borderColor: active
                          ? 'var(--accent)'
                          : 'var(--border-default)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <div className="min-w-0">
                        <span
                          className="font-mono text-[10px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          #{boss.order}{' '}
                        </span>
                        <span className="truncate font-semibold">{boss.name}</span>
                        <span
                          className="block text-[10px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Cap {boss.levelCap} · {boss.team.length}v
                        </span>
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          title="Excluir boss customizado"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCustomBoss(boss.id);
                            if (editingId === boss.id) resetFormForNew();
                          }}
                          className="rounded p-1 transition hover:opacity-75"
                          style={{ color: 'var(--danger-text)' }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  onResetToSeed();
                  resetFormForNew();
                  setFeedback({
                    kind: 'ok',
                    text: 'Seed padrão restaurado.',
                  });
                }}
                className="mt-2.5 inline-flex items-center justify-center gap-1 rounded border py-1.5 text-[11px] font-medium transition hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-secondary)',
                }}
              >
                <RotateCcw className="h-3 w-3" />
                Restaurar Seed Padrão
              </button>
            </div>

            {/* Formulário */}
            <div className="flex-1 space-y-3.5 overflow-y-auto p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <label className="sm:col-span-2">
                  <span
                    className="block text-[11px] font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Nome do Boss *
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Erika, Giovanni (Silph Co)"
                    className="mt-1 w-full rounded-md border px-2.5 py-1.5 text-xs focus:outline-none"
                    style={INPUT_STYLE}
                  />
                </label>

                <label>
                  <span
                    className="block text-[11px] font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Ordem
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={order}
                    onChange={(e) => setOrder(Number(e.target.value) || 1)}
                    className="mt-1 w-full rounded-md border px-2.5 py-1.5 font-mono text-xs"
                    style={INPUT_STYLE}
                  />
                </label>

                <label>
                  <span
                    className="block text-[11px] font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Level Cap
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={levelCap}
                    onChange={(e) =>
                      setLevelCap(Math.max(1, Math.min(100, Number(e.target.value) || 50)))
                    }
                    className="mt-1 w-full rounded-md border px-2.5 py-1.5 font-mono text-xs"
                    style={INPUT_STYLE}
                  />
                </label>

                <label>
                  <span
                    className="block text-[11px] font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Split
                  </span>
                  <input
                    type="text"
                    value={split}
                    onChange={(e) => setSplit(e.target.value)}
                    placeholder="Ex: Ginásio 4"
                    className="mt-1 w-full rounded-md border px-2.5 py-1.5 text-xs"
                    style={INPUT_STYLE}
                  />
                </label>

                <label className="sm:col-span-2">
                  <span
                    className="block text-[11px] font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Localização
                  </span>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Ex: Celadon City Gym"
                    className="mt-1 w-full rounded-md border px-2.5 py-1.5 text-xs"
                    style={INPUT_STYLE}
                  />
                </label>

                <label>
                  <span
                    className="block text-[11px] font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Formato
                  </span>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as GameType)}
                    className="mt-1 w-full rounded-md border px-2.5 py-1.5 text-xs"
                    style={INPUT_STYLE}
                  >
                    <option value="Singles">Singles</option>
                    <option value="Doubles">Doubles</option>
                  </select>
                </label>
              </div>

              {/* Condições de Campo Hardcore */}
              <div
                className="rounded-lg border p-3.5"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-default)',
                }}
              >
                <span
                  className="block text-[11px] font-bold tracking-wider uppercase"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Condições de Campo Hardcore
                </span>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className="w-16"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Clima:
                    </span>
                    <select
                      value={weatherType}
                      onChange={(e) => setWeatherType(e.target.value as WeatherType)}
                      className="flex-1 rounded border px-2 py-1 text-xs"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-default)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {WEATHERS.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                    <label
                      className="flex items-center gap-1 text-[11px]"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <input
                        type="checkbox"
                        checked={weatherPerm}
                        onChange={(e) => setWeatherPerm(e.target.checked)}
                      />
                      Perm
                    </label>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className="w-16"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Terreno:
                    </span>
                    <select
                      value={terrainType}
                      onChange={(e) => setTerrainType(e.target.value as TerrainType)}
                      className="flex-1 rounded border px-2 py-1 text-xs"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-default)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {TERRAINS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <label
                      className="flex items-center gap-1 text-[11px]"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <input
                        type="checkbox"
                        checked={terrainPerm}
                        onChange={(e) => setTerrainPerm(e.target.checked)}
                      />
                      Perm
                    </label>
                  </div>
                </div>

                <div
                  className="mt-2.5 flex flex-wrap items-center gap-4 text-xs"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={trickRoom}
                      onChange={(e) => setTrickRoom(e.target.checked)}
                    />
                    Trick Room (Perm)
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={tailwind}
                      onChange={(e) => setTailwind(e.target.checked)}
                    />
                    Tailwind (Perm)
                  </label>
                  {tailwind && (
                    <select
                      value={tailwindTarget}
                      onChange={(e) =>
                        setTailwindTarget(e.target.value as TailwindTarget)
                      }
                      className="rounded border px-2 py-0.5 text-xs"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-default)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <option value="boss">Lado Boss</option>
                      <option value="player">Lado Jogador</option>
                      <option value="both">Ambos</option>
                    </select>
                  )}
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={gravity}
                      onChange={(e) => setGravity(e.target.checked)}
                    />
                    Gravity
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={wonderRoom}
                      onChange={(e) => setWonderRoom(e.target.checked)}
                    />
                    Wonder Room
                  </label>
                </div>
              </div>

              <label className="block">
                <span
                  className="block text-[11px] font-semibold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Notas / Dicas de IA Hardcore
                </span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Permanent Grassy Terrain + Sun..."
                  className="mt-1 w-full rounded-md border px-2.5 py-1.5 text-xs"
                  style={INPUT_STYLE}
                />
              </label>

              <label className="block">
                <span
                  className="block text-[11px] font-semibold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Time do Boss (Formato Pokémon Showdown) *
                </span>
                <textarea
                  value={teamText}
                  onChange={(e) => setTeamText(e.target.value)}
                  rows={9}
                  placeholder={`Rillaboom @ Grassy Seed\nAbility: Grassy Surge\nLevel: 44\nAdamant Nature\n- Grassy Glide\n- Knock Off\n- High Horsepower\n- U-turn`}
                  className="mt-1 w-full rounded-lg border p-2.5 font-mono text-xs focus:outline-none"
                  style={INPUT_STYLE}
                />
              </label>

              {feedback && (
                <div
                  className="rounded-md border px-3 py-2 text-xs"
                  style={{
                    backgroundColor:
                      feedback.kind === 'ok' ? 'var(--ok-bg)' : 'var(--danger-bg)',
                    borderColor:
                      feedback.kind === 'ok'
                        ? 'var(--ok-border)'
                        : 'var(--danger-border)',
                    color:
                      feedback.kind === 'ok'
                        ? 'var(--ok-text)'
                        : 'var(--danger-text)',
                  }}
                >
                  {feedback.text}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveBoss}
                  className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold transition hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-on)',
                  }}
                >
                  <Save className="h-3.5 w-3.5" />
                  Salvar Boss
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col space-y-3 overflow-y-auto p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Exporte sua lista completa de bosses ou cole um JSON pronto para importar.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copiar
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Baixar .json
                </button>
              </div>
            </div>

            <textarea
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              rows={18}
              className="flex-1 rounded-lg border p-3 font-mono text-[11px] focus:outline-none"
              style={INPUT_STYLE}
            />

            {feedback && (
              <div
                className="rounded-md border px-3 py-2 text-xs"
                style={{
                  backgroundColor:
                    feedback.kind === 'ok' ? 'var(--ok-bg)' : 'var(--danger-bg)',
                  borderColor:
                    feedback.kind === 'ok'
                      ? 'var(--ok-border)'
                      : 'var(--danger-border)',
                  color:
                    feedback.kind === 'ok'
                      ? 'var(--ok-text)'
                      : 'var(--danger-text)',
                }}
              >
                {feedback.text}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleImportJsonSubmit}
                className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-on)',
                }}
              >
                <Upload className="h-3.5 w-3.5" />
                Importar Array JSON
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
