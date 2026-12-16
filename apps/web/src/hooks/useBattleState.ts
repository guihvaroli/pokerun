import { useCallback, useEffect, useState } from 'react';
import {
  clampBoost,
  cloneFieldCondition,
  createDefaultBoosts,
  type BoostableStat,
  type BoostsTable,
  type HardcoreFieldCondition,
  type PokemonInstance,
  type StatusCondition,
  type TrainerBattle,
} from '@pokerun/shared';

export interface FighterOverride {
  hpPercent?: number;
  status?: StatusCondition;
  boosts?: BoostsTable;
  item?: string;
  nature?: string;
  ability?: string;
}

export function applyFighterOverride(
  mon: PokemonInstance,
  override?: FighterOverride,
): PokemonInstance {
  if (!override) return mon;

  const maxHp = Math.max(1, mon.maxHp);
  const currentHp =
    override.hpPercent !== undefined
      ? Math.max(0, Math.round((maxHp * override.hpPercent) / 100))
      : mon.currentHp;

  return {
    ...mon,
    currentHp,
    status: override.status !== undefined ? override.status : mon.status,
    boosts: override.boosts ? { ...override.boosts } : { ...mon.boosts },
    item: override.item !== undefined ? (override.item.trim() || undefined) : mon.item,
    nature: override.nature !== undefined ? override.nature : mon.nature,
    ability: override.ability !== undefined ? override.ability : mon.ability,
  };
}

export function useBattleState(activeBoss: TrainerBattle | null) {
  const [field, setField] = useState<HardcoreFieldCondition>(() =>
    activeBoss
      ? cloneFieldCondition(activeBoss.fieldConditions)
      : {
          gameType: 'Singles',
          weather: { type: 'None', isPermanent: false },
          terrain: { type: 'None', isPermanent: false },
          pseudoWeather: {
            trickRoom: { active: false, isPermanent: false },
            tailwind: { active: false, isPermanent: false, appliesTo: 'boss' },
            gravity: { active: false, isPermanent: false },
            wonderRoom: { active: false, isPermanent: false },
          },
          sideConditions: {
            player: {
              stealthRock: false,
              spikes: 0,
              reflect: false,
              lightScreen: false,
              auroraVeil: false,
            },
            boss: {
              stealthRock: false,
              spikes: 0,
              reflect: false,
              lightScreen: false,
              auroraVeil: false,
            },
          },
        },
  );
  const [fieldModified, setFieldModified] = useState(false);
  const [playerOverrides, setPlayerOverrides] = useState<Record<string, FighterOverride>>({});
  const [bossOverrides, setBossOverrides] = useState<Record<string, FighterOverride>>({});

  // Aplica automaticamente as fieldConditions permanentes do boss selecionado
  useEffect(() => {
    if (!activeBoss) return;
    setField(cloneFieldCondition(activeBoss.fieldConditions));
    setFieldModified(false);
    setBossOverrides({});
  }, [activeBoss?.id, activeBoss]);

  const updateField = useCallback(
    (updater: (prev: HardcoreFieldCondition) => HardcoreFieldCondition) => {
      setField((prev) => updater(cloneFieldCondition(prev)));
      setFieldModified(true);
    },
    [],
  );

  const resetFieldToBoss = useCallback(() => {
    if (!activeBoss) return;
    setField(cloneFieldCondition(activeBoss.fieldConditions));
    setFieldModified(false);
  }, [activeBoss]);

  const setSideHpPercent = useCallback(
    (side: 'player' | 'boss', monId: string, hpPercent: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(hpPercent)));
      const setter = side === 'player' ? setPlayerOverrides : setBossOverrides;
      setter((prev) => ({
        ...prev,
        [monId]: {
          ...prev[monId],
          hpPercent: clamped,
        },
      }));
    },
    [],
  );

  const setSideStatus = useCallback(
    (side: 'player' | 'boss', monId: string, status: StatusCondition) => {
      const setter = side === 'player' ? setPlayerOverrides : setBossOverrides;
      setter((prev) => ({
        ...prev,
        [monId]: {
          ...prev[monId],
          status,
        },
      }));
    },
    [],
  );

  const setSideBoost = useCallback(
    (
      side: 'player' | 'boss',
      monId: string,
      stat: BoostableStat,
      stage: number,
      baseBoosts?: BoostsTable,
    ) => {
      const setter = side === 'player' ? setPlayerOverrides : setBossOverrides;
      setter((prev) => {
        const current = prev[monId]?.boosts ?? baseBoosts ?? createDefaultBoosts();
        return {
          ...prev,
          [monId]: {
            ...prev[monId],
            boosts: {
              ...current,
              [stat]: clampBoost(stage),
            },
          },
        };
      });
    },
    [],
  );

  const setSideMeta = useCallback(
    (
      side: 'player' | 'boss',
      monId: string,
      patch: { item?: string; nature?: string; ability?: string },
    ) => {
      const setter = side === 'player' ? setPlayerOverrides : setBossOverrides;
      setter((prev) => ({
        ...prev,
        [monId]: {
          ...prev[monId],
          ...patch,
        },
      }));
    },
    [],
  );

  const resetFighterOverride = useCallback((side: 'player' | 'boss', monId: string) => {
    const setter = side === 'player' ? setPlayerOverrides : setBossOverrides;
    setter((prev) => {
      const next = { ...prev };
      delete next[monId];
      return next;
    });
  }, []);

  return {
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
  };
}
