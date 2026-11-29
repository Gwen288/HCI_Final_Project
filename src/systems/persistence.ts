import {
  GAME_CONSTANTS,
  NORMAL_WEAPONS,
  SPECIAL_WEAPONS,
  getWeaponById,
} from '../data/gameData';
import { GameState } from '../types/game';
import { createInitialState } from './gameEngine';

export function sanitizeLegacyWeapons(state: GameState): GameState {
  const ownedWeaponIds = state.ownedWeaponIds.filter((id) => getWeaponById(id) !== null);
  const equippedWeaponId =
    state.equippedWeaponId && getWeaponById(state.equippedWeaponId)
      ? state.equippedWeaponId
      : ownedWeaponIds[0] ?? null;

  const locationProgress = state.locationProgress.map((loc) => ({
    ...loc,
    bypassedEnemyNodeIndices: Array.isArray(loc.bypassedEnemyNodeIndices)
      ? loc.bypassedEnemyNodeIndices.filter((n) => typeof n === 'number')
      : [],
    nodes: loc.nodes.map((node) => {
      if (!node.droppedWeaponId || getWeaponById(node.droppedWeaponId)) {
        return node;
      }
      const fallback = NORMAL_WEAPONS[node.nodeIndex % NORMAL_WEAPONS.length];
      return {
        ...node,
        droppedWeaponId: fallback ? fallback.id : null,
      };
    }),
  })) as GameState['locationProgress'];

  const chests = (state.chests ?? []).map((chest, idx) => {
    if (!chest.unlockedWeaponId || getWeaponById(chest.unlockedWeaponId)) {
      return chest;
    }
    const fallback = SPECIAL_WEAPONS[idx % SPECIAL_WEAPONS.length];
    return {
      ...chest,
      unlockedWeaponId: fallback ? fallback.id : null,
    };
  });

  const isExperiencedLegacySave =
    !state.onboarding &&
    (state.totalSteps > 0 ||
      state.currentLocationIndex > 0 ||
      (state.locationProgress[0]?.nodeCursor ?? 0) > 0);

  return {
    ...state,
    journeyAutoState:
      state.journeyAutoState ??
      (state.locationProgress[state.currentLocationIndex]?.nodeCursor > 0 ||
      state.currentLocationIndex > 0
        ? 'paused'
        : 'not_started'),
    weatherPreviewMode: state.weatherPreviewMode ?? 'auto',
    seenEncounterKeys: Array.isArray(state.seenEncounterKeys)
      ? state.seenEncounterKeys.filter((k) => typeof k === 'string')
      : [],
    activeStealthVantage: Boolean(state.activeStealthVantage),
    activeBypassedNodeIndex:
      typeof state.activeBypassedNodeIndex === 'number'
        ? state.activeBypassedNodeIndex
        : null,
    onboarding: state.onboarding
      ? {
          introPhase: state.onboarding.introPhase ?? 'done',
          introSkipped: Boolean(state.onboarding.introSkipped),
          seenHints: Array.isArray(state.onboarding.seenHints)
            ? state.onboarding.seenHints
            : [],
          activeHintId: null, // never reopen stale transient hint toast across reload; seenHints stays persisted
        }
      : isExperiencedLegacySave
      ? {
          introPhase: 'done',
          introSkipped: false,
          seenHints: [],
          activeHintId: null,
        }
      : {
          introPhase: 'journey_begins',
          introSkipped: false,
          seenHints: [],
          activeHintId: null,
        },
    ownedWeaponIds,
    equippedWeaponId,
    locationProgress,
    chests,
  };
}

export function saveGameState(state: GameState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(GAME_CONSTANTS.STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota or private browsing restriction; state remains live in memory
  }
}

export function loadGameState(): { state: GameState; hasSavedRun: boolean } {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { state: createInitialState(), hasSavedRun: false };
    }
    const raw = window.localStorage.getItem(GAME_CONSTANTS.STORAGE_KEY);
    if (!raw) {
      return { state: createInitialState(), hasSavedRun: false };
    }
    const parsed = JSON.parse(raw) as GameState;
    if (
      !parsed ||
      parsed.version !== GAME_CONSTANTS.STATE_VERSION ||
      !Array.isArray(parsed.locationProgress) ||
      parsed.locationProgress.length !== 4
    ) {
      return { state: createInitialState(), hasSavedRun: false };
    }
    const sanitized = sanitizeLegacyWeapons(parsed);
    return {
      state: sanitized,
      hasSavedRun: Boolean(sanitized.started && sanitized.selectedCharacterId),
    };
  } catch {
    return { state: createInitialState(), hasSavedRun: false };
  }
}

export function clearSavedGameState(): GameState {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(GAME_CONSTANTS.STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  return createInitialState();
}
