import { useMemo, useState } from 'react';
import {
  Check,
  Droplet,
  Flame,
  Leaf,
  Moon,
  Plus,
  Search,
  Sun,
} from 'lucide-react';
import {
  getPermanentFieldBadges,
  type BossFilterStatus,
  type StarterType,
  type TrainerBattle,
} from '@rr41/shared';
import type { AppTheme } from '../../hooks/useTheme';
import { ROM_PROFILES } from '../../data/romProfiles';
import { useI18n } from '../../i18n/I18nContext';
import type { AboutLegalTab } from '../modals/AboutLegalModal';
import { BrandIcon } from '../common/BrandIcon';
import { SpriteImage } from '../common/SpriteImage';

interface BossSidebarProps {
  bosses: TrainerBattle[];
  selectedBossId: string;
  defeatedIds: Set<string>;
  theme: AppTheme;
  playerStarter: StarterType | null;
  onSelectStarter: (starter: StarterType) => void;
  onToggleTheme: () => void;
  onSelectBoss: (bossId: string) => void;
  onToggleDefeated: (bossId: string) => void;
  onOpenManageBosses: () => void;
  onSelectComingSoonRom?: (romName: string) => void;
  onOpenAboutLegal?: (tab: AboutLegalTab) => void;
}

const STARTER_OPTIONS: Array<{
  type: StarterType;
  title: string;
  bg: string;
  iconColor: string;
  Icon: typeof Flame;
}> = [
  {
    type: 'fire',
    title: 'Inicial de Fogo (Rival escolhe Squirtle)',
    bg: '#e8684a',
    iconColor: '#7c1e0f',
    Icon: Flame,
  },
  {
    type: 'water',
    title: 'Inicial de Água (Rival escolhe Bulbasaur)',
    bg: '#4a8fe2',
    iconColor: '#123a73',
    Icon: Droplet,
  },
  {
    type: 'grass',
    title: 'Inicial de Grama (Rival escolhe Charmander)',
    bg: '#4bb573',
    iconColor: '#13522b',
    Icon: Leaf,
  },
];

export function BossSidebar({
  bosses,
  selectedBossId,
  defeatedIds,
  theme,
  playerStarter,
  onSelectStarter,
  onToggleTheme,
  onSelectBoss,
  onToggleDefeated,
  onOpenManageBosses,
  onSelectComingSoonRom,
  onOpenAboutLegal,
}: BossSidebarProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<BossFilterStatus>('all');
  const [selectedSplit, setSelectedSplit] = useState<string>('ALL');

  const splits = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const b of bosses) {
      const baseSplit = b.split.replace(/\s*\(Opcional\)$/i, '').trim();
      if (baseSplit && !seen.has(baseSplit)) {
        seen.add(baseSplit);
        list.push(baseSplit);
      }
    }
    return list;
  }, [bosses]);

  const defeatedCount = useMemo(
    () => bosses.filter((b) => defeatedIds.has(b.id)).length,
    [bosses, defeatedIds],
  );

  const filteredBosses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bosses.filter((boss) => {
      const isDefeated = defeatedIds.has(boss.id);
      if (filter === 'pending' && isDefeated) return false;
      if (filter === 'defeated' && !isDefeated) return false;

      if (selectedSplit !== 'ALL') {
        const baseSplit = boss.split.replace(/\s*\(Opcional\)$/i, '').trim();
        if (baseSplit !== selectedSplit) return false;
      }

      if (!q) return true;
      return (
        boss.name.toLowerCase().includes(q) ||
        boss.split.toLowerCase().includes(q) ||
        boss.location.toLowerCase().includes(q) ||
        boss.team.some((mon) => mon.species.toLowerCase().includes(q))
      );
    });
  }, [bosses, defeatedIds, filter, selectedSplit, search]);

  const progressPct = bosses.length > 0 ? (defeatedCount / bosses.length) * 100 : 0;

  return (
    <aside
      className="flex h-full w-72 shrink-0 flex-col border-r"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
      }}
    >
      {/* Topo: Marca + Toggle de Tema */}
      <div
        className="border-b px-4 py-3.5"
        style={{ borderColor: 'var(--border-default)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BrandIcon theme={theme} className="h-9 w-9 shrink-0" />
            <div className="leading-tight">
              <h1
                className="text-sm font-bold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                RR 4.1 Hardcore
              </h1>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {t('appSubtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            title={
              theme === 'light'
                ? 'Mudar para tema Dark (Ultra Ball)'
                : 'Mudar para tema Light (Pokébola)'
            }
            className="flex h-8 w-8 items-center justify-center rounded-md border transition hover:opacity-80"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            {theme === 'light' ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Seletor Multi-ROM discreto */}
        <div className="mt-3">
          <select
            aria-label={t('selectGameAria')}
            value="radical-red-4.1"
            onChange={(e) => {
              const chosen = ROM_PROFILES.find((p) => p.id === e.target.value);
              if (chosen && chosen.status === 'coming-soon') {
                onSelectComingSoonRom?.(chosen.name);
              }
            }}
            className="w-full rounded-md border px-2.5 py-1.5 text-xs font-semibold focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            {ROM_PROFILES.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.status === 'coming-soon'
                  ? `${profile.shortName} (${t('comingSoon')})`
                  : profile.shortName}
              </option>
            ))}
          </select>
        </div>

        {/* Progresso da Run */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
              {t('runProgress')}
            </span>
            <span
              className="font-mono font-semibold tabular-nums"
              style={{ color: 'var(--text-primary)' }}
            >
              {defeatedCount}/{bosses.length}
            </span>
          </div>
          <div
            className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${progressPct}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          </div>
        </div>

        {/* Busca + Filtro por Split/Fase */}
        <div className="mt-3.5 space-y-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('searchBossPlaceholder')}
              className="w-full rounded-md border py-1.5 pr-3 pl-8 text-xs focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <select
            value={selectedSplit}
            onChange={(e) => setSelectedSplit(e.target.value)}
            className="w-full rounded-md border px-2.5 py-1.5 text-xs font-medium focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor:
                selectedSplit !== 'ALL'
                  ? 'var(--accent)'
                  : 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="ALL">{t('allSplits')} ({bosses.length})</option>
            {splits.map((sp) => (
              <option key={sp} value={sp}>
                {sp}
              </option>
            ))}
          </select>
        </div>

        {/* Filtros minimalistas com sublinhado */}
        <div
          className="mt-3 flex items-center gap-4 border-b text-xs"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {(
            [
              ['all', t('filterAll')],
              ['pending', t('filterPending')],
              ['defeated', t('filterDefeated')],
            ] as const
          ).map(([value, label]) => {
            const active = filter === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className="-mb-px border-b-2 pb-2 font-medium transition"
                style={{
                  borderColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Retângulo tricolor de seleção do tipo do Inicial (acima da lista de bosses) */}
      <div
        className="border-b px-4 py-2.5"
        style={{
          backgroundColor: 'var(--bg-app)',
          borderColor: 'var(--border-default)',
        }}
      >
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span
            className="font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            Tipo do seu Inicial
          </span>
          <span style={{ color: 'var(--text-muted)' }}>
            {playerStarter === 'fire'
              ? 'Fogo · Rival: Squirtle'
              : playerStarter === 'water'
                ? 'Água · Rival: Bulbasaur'
                : playerStarter === 'grass'
                  ? 'Grama · Rival: Charmander'
                  : 'Todos os rivais'}
          </span>
        </div>

        <div className="grid h-9 grid-cols-3 overflow-hidden rounded-md">
          {STARTER_OPTIONS.map(({ type, title, bg, iconColor, Icon }) => {
            const isSelected = playerStarter === type;
            const isDimmed = playerStarter !== null && !isSelected;

            return (
              <button
                key={type}
                type="button"
                title={title}
                aria-label={title}
                aria-pressed={isSelected}
                onClick={() => onSelectStarter(type)}
                className={`flex items-center justify-center transition ${
                  isDimmed ? 'opacity-35 hover:opacity-75' : 'opacity-100'
                }`}
                style={{
                  backgroundColor: bg,
                  color: iconColor,
                  boxShadow: isSelected
                    ? `inset 0 -3px 0 0 ${iconColor}`
                    : 'none',
                }}
              >
                <Icon
                  className="h-[18px] w-[18px] stroke-[2.2]"
                  style={{ fill: `${iconColor}33` }}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista de Bosses */}
      <div className="flex-1 overflow-y-auto">
        {filteredBosses.length === 0 ? (
          <p
            className="px-4 py-8 text-center text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            {t('noBossFound')}
          </p>
        ) : (
          <div
            className="divide-y"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {filteredBosses.map((boss) => {
              const isSelected = boss.id === selectedBossId;
              const isDefeated = defeatedIds.has(boss.id);
              const permBadges = getPermanentFieldBadges(boss.fieldConditions);

              return (
                <div
                  key={boss.id}
                  onClick={() => onSelectBoss(boss.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectBoss(boss.id);
                    }
                  }}
                  className="flex cursor-pointer items-center justify-between gap-2.5 border-l-[3px] px-3.5 py-3 transition"
                  style={{
                    borderLeftColor: isSelected ? 'var(--accent)' : 'transparent',
                    backgroundColor: isSelected
                      ? 'var(--accent-soft)'
                      : 'transparent',
                    borderBottomColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <SpriteImage
                      src={boss.spriteUrl}
                      alt={boss.name}
                      size={36}
                      framed
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1.5">
                        <span
                          className="font-mono text-[11px] tabular-nums"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {String(boss.order).padStart(2, '0')}
                        </span>
                        <span
                          className={`truncate text-xs font-semibold ${
                            isDefeated ? 'line-through opacity-55' : ''
                          }`}
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {boss.name}
                        </span>
                      </div>

                      <div
                        className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span>{boss.split}</span>
                        <span style={{ color: 'var(--border-default)' }}>·</span>
                        <span className="font-mono font-medium tabular-nums">
                          Cap {boss.levelCap}
                        </span>
                        {permBadges.length > 0 && (
                          <span
                            className="rounded px-1.5 py-0.2 text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-text)',
                              border: '1px solid var(--accent-border)',
                            }}
                          >
                            {permBadges[0].label}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Checkbox minimalista de derrotado */}
                  <button
                    type="button"
                    title={
                      isDefeated
                        ? 'Desmarcar boss derrotado'
                        : 'Marcar boss como derrotado'
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleDefeated(boss.id);
                    }}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded border transition"
                    style={{
                      backgroundColor: isDefeated ? 'var(--accent)' : 'var(--bg-surface)',
                      borderColor: isDefeated
                        ? 'var(--accent)'
                        : 'var(--border-default)',
                      color: isDefeated ? 'var(--accent-on)' : 'transparent',
                    }}
                  >
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Rodapé limpo */}
      <div
        className="space-y-2 border-t p-3"
        style={{ borderColor: 'var(--border-default)' }}
      >
        <button
          type="button"
          onClick={onOpenManageBosses}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition hover:opacity-85"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <Plus className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
          {t('manageBosses')}
        </button>

        <div
          className="flex items-center justify-center gap-3 text-[11px]"
          style={{ color: 'var(--text-muted)' }}
        >
          <button
            type="button"
            onClick={() => onOpenAboutLegal?.('support')}
            className="transition hover:underline"
            style={{ color: 'var(--accent-text)' }}
          >
            {t('support')}
          </button>
          <span>·</span>
          <button
            type="button"
            onClick={() => onOpenAboutLegal?.('licenses')}
            className="transition hover:underline"
          >
            {t('licensesAndPrivacy')}
          </button>
        </div>
      </div>
    </aside>
  );
}
