import {
  CHARACTERS,
  GAME_CONSTANTS,
  LOCATIONS,
  getWeaponById,
  getXpRequirementForLevel,
} from '../data/gameData';
import {
  BattleOutcomeSummary,
  CharacterId,
  EnemyDef,
  GameState,
  LocationProgress,
  LockedChest,
  OnboardingHintId,
  OnboardingState,
  StepSource,
  TrailNode,
  TravelPace,
  WeatherPreviewMode,
} from '../types/game';
import { buildLocationNodes, rollSpecialWeaponForChest } from './rng';

export function createDefaultOnboardingState(): OnboardingState {
  return {
    introPhase: 'journey_begins',
    introSkipped: false,
    seenHints: [],
    activeHintId: null,
  };
}

function buildAllLocationProgress(runSeed: number): [
  LocationProgress,
  LocationProgress,
  LocationProgress,
  LocationProgress
] {
  const placedIds = new Set<string>();
  const loc0: LocationProgress = {
    locationIndex: 0,
    nodeCursor: 0,
    obstaclesCleared: 0,
    enemiesDefeated: 0,
    bypassedEnemyNodeIndices: [],
    chestSpawned: false,
    questCompleted: false,
    nodes: buildLocationNodes(runSeed, 0, placedIds),
  };
  const loc1: LocationProgress = {
    locationIndex: 1,
    nodeCursor: 0,
    obstaclesCleared: 0,
    enemiesDefeated: 0,
    bypassedEnemyNodeIndices: [],
    chestSpawned: false,
    questCompleted: false,
    nodes: buildLocationNodes(runSeed, 1, placedIds),
  };
  const loc2: LocationProgress = {
    locationIndex: 2,
    nodeCursor: 0,
    obstaclesCleared: 0,
    enemiesDefeated: 0,
    bypassedEnemyNodeIndices: [],
    chestSpawned: false,
    questCompleted: false,
    nodes: buildLocationNodes(runSeed, 2, placedIds),
  };
  const loc3: LocationProgress = {
    locationIndex: 3,
    nodeCursor: 0,
    obstaclesCleared: 0,
    enemiesDefeated: 0,
    bypassedEnemyNodeIndices: [],
    chestSpawned: false,
    questCompleted: false,
    nodes: buildLocationNodes(runSeed, 3, placedIds),
  };
  return [loc0, loc1, loc2, loc3];
}

export function createInitialState(customSeed?: number): GameState {
  const runSeed = (customSeed ?? (Date.now() & 0x7fffffff)) || 48271;
  return {
    version: GAME_CONSTANTS.STATE_VERSION,
    runSeed,
    started: false,
    scene: 'TITLE',
    journeyAutoState: 'not_started',
    activeTab: 'trail',
    walkingMinimalMode: false,
    soundEnabled: true,
    weatherPreviewMode: 'auto',

    selectedCharacterId: null,
    level: GAME_CONSTANTS.STARTING_LEVEL,
    highestLevelReached: GAME_CONSTANTS.STARTING_LEVEL,
    growthStage: 1,
    power: GAME_CONSTANTS.STARTING_POWER,
    speed: GAME_CONSTANTS.STARTING_SPEED,
    staminaCapacity: GAME_CONSTANTS.STAMINA_CAPACITY,
    currentStamina: GAME_CONSTANTS.STAMINA_CAPACITY,

    totalSteps: 0,
    sensorSteps: 0,
    simulatedSteps: 0,
    energyStepProgress: 0,
    xpStepProgress: 0,
    energyCells: GAME_CONSTANTS.STARTING_ENERGY_CELLS,
    xp: GAME_CONSTANTS.STARTING_XP,

    abilityActiveUntil: null,
    abilityCooldownUntil: null,

    currentLocationIndex: 0,
    locationProgress: buildAllLocationProgress(runSeed),
    activeEncounterEnemySlot: null,
    activeEncounterRetreatedOnce: false,
    activeStealthVantage: false,
    activeBypassedNodeIndex: null,
    activeObstacleSlot: null,

    hidingState: null,
    restStartedAt: null,
    lastRestTickAt: null,
    pendingChestId: null,
    lastBattleSummary: null,
    pendingLevelUp: null,
    lastEventMessage: null,
    seenEncounterKeys: [],
    onboarding: createDefaultOnboardingState(),

    ownedWeaponIds: [],
    equippedWeaponId: null,
    chests: [],
  };
}

export function getStaminaCostForLevel(level: number): number {
  const factor = Math.max(
    0.5,
    1 - (level - 1) * GAME_CONSTANTS.STAMINA_LEVEL_REDUCTION_PER_LEVEL
  );
  return Number((GAME_CONSTANTS.BASE_TRAIL_STAMINA_COST * factor).toFixed(1));
}

export function getTravelPaceForSpeed(speed: number): TravelPace {
  if (speed >= 12) return 'sprinting';
  if (speed >= 9) return 'jogging';
  if (speed >= 6) return 'brisk';
  return 'walking';
}

export function getTravelSpeedLabel(speed: number): string {
  const pace = getTravelPaceForSpeed(speed);
  if (pace === 'sprinting') return 'Sprinting';
  if (pace === 'jogging') return 'Jogging';
  if (pace === 'brisk') return 'Brisk Walk';
  return 'Steady Walk';
}

export function getEffectivePower(state: GameState): number {
  const weapon = getWeaponById(state.equippedWeaponId);
  return state.power + (weapon ? weapon.power : 0);
}

export function getEnemyForNode(
  locationIndex: 0 | 1 | 2 | 3,
  node: TrailNode | undefined | null,
  fallbackSlot?: 1 | 2 | 3 | null
): EnemyDef | null {
  const slot = node?.enemySlot ?? fallbackSlot;
  if (!slot) return null;
  const base = LOCATIONS[locationIndex].enemies[slot - 1];
  if (!base) return null;
  if (!node?.enemyVisualType) return base;
  return {
    ...base,
    name: node.enemyVariantName ?? base.name,
    enemyClass: node.enemyVariantClass ?? base.enemyClass,
    visualType: node.enemyVisualType,
    lore: node.enemyVariantLore ?? base.lore,
  };
}

export function getActiveEncounterEnemy(state: GameState): EnemyDef | null {
  if (state.activeEncounterEnemySlot === null) return null;
  const locProg = state.locationProgress[state.currentLocationIndex];
  const nodeIndex =
    state.activeBypassedNodeIndex !== null && state.activeBypassedNodeIndex !== undefined
      ? state.activeBypassedNodeIndex
      : locProg.nodeCursor;
  const currentNode = locProg.nodes[nodeIndex];
  return getEnemyForNode(
    state.currentLocationIndex,
    currentNode,
    state.activeEncounterEnemySlot
  );
}

export function buildEncounterDialogueKey(state: GameState): string | null {
  if (state.activeEncounterEnemySlot === null) return null;
  const locProg = state.locationProgress[state.currentLocationIndex];
  const nodeIndex =
    state.activeBypassedNodeIndex !== null && state.activeBypassedNodeIndex !== undefined
      ? state.activeBypassedNodeIndex
      : locProg.nodeCursor;
  const enemy = getActiveEncounterEnemy(state);
  const enemyId =
    enemy?.id ??
    LOCATIONS[state.currentLocationIndex].enemies[state.activeEncounterEnemySlot - 1]?.id ??
    `slot_${state.activeEncounterEnemySlot}`;
  return `${state.currentLocationIndex}:${nodeIndex}:${enemyId}`;
}

export function markEncounterDialogueSeen(
  state: GameState,
  explicitKey?: string | null
): GameState {
  const key = explicitKey ?? buildEncounterDialogueKey(state);
  if (!key) return state;
  const existing = state.seenEncounterKeys ?? [];
  if (existing.includes(key)) return state;
  return {
    ...state,
    seenEncounterKeys: [...existing, key],
  };
}

export function getLevelUpStatus(state: GameState): {
  isMaxLevel: boolean;
  xpCurrent: number;
  xpRequired: number;
  xpMet: boolean;
  obstaclesCurrent: number;
  obstaclesRequired: number;
  obstaclesMet: boolean;
  enemiesCurrent: number;
  enemiesRequired: number;
  enemiesMet: boolean;
  canLevelUp: boolean;
  blockingReason: string | null;
} {
  if (state.level >= 5) {
    return {
      isMaxLevel: true,
      xpCurrent: state.xp,
      xpRequired: 400,
      xpMet: true,
      obstaclesCurrent: 5,
      obstaclesRequired: 5,
      obstaclesMet: true,
      enemiesCurrent: 3,
      enemiesRequired: 3,
      enemiesMet: true,
      canLevelUp: false,
      blockingReason: null,
    };
  }

  const loc = state.locationProgress[state.currentLocationIndex];
  const xpRequired = getXpRequirementForLevel(state.level);
  const xpMet = state.xp >= xpRequired;
  const obstaclesMet = loc.obstaclesCleared >= GAME_CONSTANTS.OBSTACLES_PER_LEVEL;
  const enemiesMet = loc.enemiesDefeated >= GAME_CONSTANTS.ENEMIES_PER_LEVEL;
  const canLevelUp = xpMet && obstaclesMet && enemiesMet;

  let blockingReason: string | null = null;
  if (xpMet && !canLevelUp) {
    const missingParts: string[] = [];
    if (!obstaclesMet) {
      missingParts.push(
        `${GAME_CONSTANTS.OBSTACLES_PER_LEVEL - loc.obstaclesCleared} obstacle(s)`
      );
    }
    if (!enemiesMet) {
      const bypassedCount = (loc.bypassedEnemyNodeIndices ?? []).length;
      missingParts.push(
        bypassedCount > 0
          ? `${GAME_CONSTANTS.ENEMIES_PER_LEVEL - loc.enemiesDefeated} enemy encounter(s) (${bypassedCount} slipped past via Shadow Veil—confront from Trail dock)`
          : `${GAME_CONSTANTS.ENEMIES_PER_LEVEL - loc.enemiesDefeated} enemy encounter(s)`
      );
    }
    blockingReason = `XP threshold reached (${state.xp}/${xpRequired}), but you must still clear ${missingParts.join(' and ')} in ${LOCATIONS[state.currentLocationIndex].name} to unlock Level ${state.level + 1}.`;
  }

  return {
    isMaxLevel: false,
    xpCurrent: state.xp,
    xpRequired,
    xpMet,
    obstaclesCurrent: loc.obstaclesCleared,
    obstaclesRequired: GAME_CONSTANTS.OBSTACLES_PER_LEVEL,
    obstaclesMet,
    enemiesCurrent: loc.enemiesDefeated,
    enemiesRequired: GAME_CONSTANTS.ENEMIES_PER_LEVEL,
    enemiesMet,
    canLevelUp,
    blockingReason,
  };
}

/**
 * Checks if both XP threshold and required location activities (5 obstacles + 3 enemies)
 * are complete. Triggers automatic level-up with XP carryover, attribute gains,
 * growth stage evolution, and location progression.
 */
export function checkAndApplyLevelUp(state: GameState): GameState {
  if (!state.selectedCharacterId || state.level >= 5) {
    return state;
  }

  const status = getLevelUpStatus(state);
  if (!status.canLevelUp) {
    return state;
  }

  const fromLevel = state.level;
  const toLevel = (fromLevel + 1) as 2 | 3 | 4 | 5;
  const xpRequired = getXpRequirementForLevel(fromLevel);
  const leftoverXp = Math.max(0, state.xp - xpRequired);

  const isFirstTimeMilestone = toLevel > state.highestLevelReached;
  const powerGain = isFirstTimeMilestone ? GAME_CONSTANTS.POWER_PER_LEVEL_UP : 0;
  const speedGain = isFirstTimeMilestone ? GAME_CONSTANTS.SPEED_PER_LEVEL_UP : 0;

  const updatedProgress = [...state.locationProgress] as GameState['locationProgress'];
  const completedLocIdx = state.currentLocationIndex;
  updatedProgress[completedLocIdx] = {
    ...updatedProgress[completedLocIdx],
    questCompleted: true,
  };

  const fromStage = state.growthStage;
  const toStage = Math.min(5, toLevel) as 1 | 2 | 3 | 4 | 5;
  const isFinalMilestone = toLevel === 5;
  const nextLocationIndex = isFinalMilestone
    ? 3
    : ((toLevel - 1) as 0 | 1 | 2 | 3);

  const completedLoc = LOCATIONS[completedLocIdx];
  const nextLoc = LOCATIONS[nextLocationIndex];

  return {
    ...state,
    level: toLevel,
    highestLevelReached: Math.max(state.highestLevelReached, toLevel) as GameState['highestLevelReached'],
    growthStage: toStage,
    power: Number((state.power + powerGain).toFixed(4)),
    speed: state.speed + speedGain,
    xp: leftoverXp,
    currentLocationIndex: nextLocationIndex,
    locationProgress: updatedProgress,
    activeEncounterEnemySlot: null,
    activeObstacleSlot: null,
    activeEncounterRetreatedOnce: false,
    scene: state.pendingChestId ? state.scene : 'LEVEL_UP_EVOLUTION',
    pendingLevelUp: {
      fromLevel,
      toLevel,
      fromStage,
      toStage,
      powerGain,
      speedGain,
      completedLocationName: completedLoc.name,
      newLocationName: isFinalMilestone ? 'Aethelgard Restored' : nextLoc.name,
      questCompletedTitle: completedLoc.questTitle,
      isFinalMilestone,
    },
    lastEventMessage: `Reached Level ${toLevel}! Evolved to Stage ${toStage}.`,
  };
}

/**
 * Core step recording function shared by live accelerometer sensors and QA simulation.
 * - 100 steps = 1 Energy Cell (partial steps preserved)
 * - Max 20 Energy Cells; steps recorded while at 20 cells create NO overflow buffer
 * - 50 steps = 1 XP (partial steps preserved, XP carryover preserved)
 */
export function recordSteps(
  state: GameState,
  rawSteps: number,
  source: StepSource
): GameState {
  const deltaSteps = Math.floor(rawSteps);
  if (deltaSteps <= 0) return state;

  // XP calculation (50 steps = 1 XP)
  const combinedXpSteps = state.xpStepProgress + deltaSteps;
  const earnedXp = Math.floor(combinedXpSteps / GAME_CONSTANTS.STEPS_PER_XP);
  const newXpStepProgress = combinedXpSteps % GAME_CONSTANTS.STEPS_PER_XP;

  // Energy Cell calculation (100 steps = 1 Cell, strict cap at 20 with zero overflow)
  let newEnergyCells = state.energyCells;
  let newEnergyStepProgress = state.energyStepProgress;

  if (state.energyCells >= GAME_CONSTANTS.MAX_ENERGY_CELLS) {
    // At full capacity: do not store overflow steps toward Energy Cells
    newEnergyCells = GAME_CONSTANTS.MAX_ENERGY_CELLS;
    newEnergyStepProgress = 0;
  } else {
    const combinedEnergySteps = state.energyStepProgress + deltaSteps;
    const earnedCells = Math.floor(
      combinedEnergySteps / GAME_CONSTANTS.STEPS_PER_ENERGY_CELL
    );
    const candidateCells = state.energyCells + earnedCells;
    if (candidateCells >= GAME_CONSTANTS.MAX_ENERGY_CELLS) {
      newEnergyCells = GAME_CONSTANTS.MAX_ENERGY_CELLS;
      newEnergyStepProgress = 0; // Discard overflow past max capacity
    } else {
      newEnergyCells = candidateCells;
      newEnergyStepProgress =
        combinedEnergySteps % GAME_CONSTANTS.STEPS_PER_ENERGY_CELL;
    }
  }

  const nextState: GameState = {
    ...state,
    totalSteps: state.totalSteps + deltaSteps,
    sensorSteps: source === 'sensor' ? state.sensorSteps + deltaSteps : state.sensorSteps,
    simulatedSteps:
      source === 'simulation' ? state.simulatedSteps + deltaSteps : state.simulatedSteps,
    energyStepProgress: newEnergyStepProgress,
    xpStepProgress: newXpStepProgress,
    energyCells: newEnergyCells,
    xp: state.xp + earnedXp,
  };

  return checkAndApplyLevelUp(nextState);
}

export function selectCharacter(
  state: GameState,
  characterId: CharacterId
): GameState {
  return {
    ...state,
    started: true,
    selectedCharacterId: characterId,
    scene: 'JOURNEY',
    journeyAutoState: 'not_started',
    activeTab: 'trail',
    lastEventMessage: `${CHARACTERS[characterId].name}, ${CHARACTERS[characterId].epithet}, begins the expedition in Whispering Mossvale.`,
  };
}

export function joinTrail(state: GameState): GameState {
  if (!state.selectedCharacterId || state.scene === 'JOURNEY_COMPLETE') return state;
  return {
    ...state,
    journeyAutoState: 'active',
  };
}

export function pauseJourney(state: GameState): GameState {
  if (state.journeyAutoState !== 'active') return state;
  return {
    ...state,
    journeyAutoState: 'paused',
  };
}

export function resumeJourney(state: GameState): GameState {
  if (!state.selectedCharacterId || state.scene === 'JOURNEY_COMPLETE') return state;
  return {
    ...state,
    journeyAutoState: 'active',
  };
}

export function setWeatherPreviewMode(
  state: GameState,
  mode: WeatherPreviewMode
): GameState {
  return {
    ...state,
    weatherPreviewMode: mode,
  };
}

export function isShadowVeilActive(state: GameState, now: number = Date.now()): boolean {
  if (!state.selectedCharacterId) return false;
  if (CHARACTERS[state.selectedCharacterId].ability.category !== 'journey') return false;
  return state.abilityActiveUntil !== null && now < state.abilityActiveUntil;
}

export function canShadowVeilBypassEnemy(enemy: EnemyDef): boolean {
  // Patrolling scouts and wild forest/ruin beasts (slots 1 & 2, non-colossus guardians) fail to detect veiled Kaelen;
  // Shrine Guardians (slot 3 or stone guardian colossi) maintain heightened warded perception.
  return enemy.slotIndex < 3 && enemy.visualType !== 'guardian';
}

/**
 * Advances along the current location's trail.
 * Consumes stamina according to level scaling; enters RESTING if exhausted.
 */
export function advanceTrail(state: GameState, now: number = Date.now()): GameState {
  if (!state.selectedCharacterId) return state;
  const locProg = state.locationProgress[state.currentLocationIndex];
  const staminaCost = getStaminaCostForLevel(state.level);

  if (state.currentStamina < staminaCost) {
    return {
      ...state,
      scene: 'RESTING',
      restStartedAt: now,
      lastRestTickAt: now,
      lastEventMessage: 'Stamina depleted! Rest at camp or spend Energy Cells to recover.',
    };
  }

  if (locProg.nodeCursor >= locProg.nodes.length) {
    // All 8 nodes in this location are traversed; check if level-up is complete
    const checked = checkAndApplyLevelUp(state);
    if (checked.level !== state.level) {
      return checked;
    }
    const bypassedCount = (locProg.bypassedEnemyNodeIndices ?? []).length;
    return {
      ...state,
      lastEventMessage:
        state.level >= 5
          ? 'All four realms are restored!'
          : bypassedCount > 0
          ? `Reached the end of ${LOCATIONS[state.currentLocationIndex].name}! Engage ${bypassedCount} slipped-past patrol(s) from the Trail dock to complete the realm.`
          : `All encounters in ${LOCATIONS[state.currentLocationIndex].name} are cleared! Walk to earn the remaining XP.`,
    };
  }

  const nextNode = locProg.nodes[locProg.nodeCursor];
  const nextStamina = Math.max(0, Number((state.currentStamina - staminaCost).toFixed(1)));

  if (nextNode.type === 'obstacle' && nextNode.obstacleSlot !== undefined) {
    return {
      ...state,
      currentStamina: nextStamina,
      scene: 'OBSTACLE',
      activeObstacleSlot: nextNode.obstacleSlot,
      activeEncounterEnemySlot: null,
      activeStealthVantage: false,
      activeBypassedNodeIndex: null,
      lastEventMessage: `Encountered obstacle: ${LOCATIONS[state.currentLocationIndex].obstacles[nextNode.obstacleSlot].name}.`,
    };
  }

  if (nextNode.type === 'enemy' && nextNode.enemySlot !== undefined) {
    const enemy =
      getEnemyForNode(state.currentLocationIndex, nextNode, nextNode.enemySlot) ??
      LOCATIONS[state.currentLocationIndex].enemies[nextNode.enemySlot - 1];
    const veiled = isShadowVeilActive(state, now);
    const stealthUndetected = veiled && canShadowVeilBypassEnemy(enemy);
    return {
      ...state,
      currentStamina: nextStamina,
      scene: 'ENCOUNTER',
      activeEncounterEnemySlot: nextNode.enemySlot,
      activeEncounterRetreatedOnce: false,
      activeStealthVantage: stealthUndetected,
      activeBypassedNodeIndex: null,
      activeObstacleSlot: null,
      lastEventMessage: stealthUndetected
        ? `Shadow Veil conceals you—${enemy.name} hasn't detected your approach. Slip past unseen or strike from the shadows!`
        : veiled
        ? `Shadow Veil dampens your approach, though ${enemy.name} guards this threshold vigilantly.`
        : `${enemy.name} (${enemy.requiredCells} Energy Cells required) blocks the trail!`,
    };
  }

  return state;
}

export function clearActiveObstacle(state: GameState): GameState {
  if (state.scene !== 'OBSTACLE' || state.activeObstacleSlot === null) {
    return state;
  }

  const locIdx = state.currentLocationIndex;
  const locProg = state.locationProgress[locIdx];
  const currentNode = locProg.nodes[locProg.nodeCursor];

  let nextOwnedWeapons = state.ownedWeaponIds;
  let droppedWeaponName: string | null = null;
  if (currentNode?.droppedWeaponId && !state.ownedWeaponIds.includes(currentNode.droppedWeaponId)) {
    nextOwnedWeapons = [...state.ownedWeaponIds, currentNode.droppedWeaponId];
    droppedWeaponName = getWeaponById(currentNode.droppedWeaponId)?.name ?? null;
  }

  const updatedProgress = [...state.locationProgress] as GameState['locationProgress'];
  updatedProgress[locIdx] = {
    ...locProg,
    nodeCursor: locProg.nodeCursor + 1,
    obstaclesCleared: Math.min(
      GAME_CONSTANTS.OBSTACLES_PER_LEVEL,
      locProg.obstaclesCleared + 1
    ),
  };

  const nextState: GameState = {
    ...state,
    xp: state.xp + GAME_CONSTANTS.OBSTACLE_XP,
    locationProgress: updatedProgress,
    ownedWeaponIds: nextOwnedWeapons,
    activeObstacleSlot: null,
    scene: 'JOURNEY',
    lastEventMessage: droppedWeaponName
      ? `Obstacle cleared (+4 XP) and discovered ${droppedWeaponName}!`
      : `Obstacle cleared! Earned +4 XP.`,
  };

  return checkAndApplyLevelUp(nextState);
}

/**
 * Initiates the Battle Arena from an Enemy Encounter.
 */
export function startBattle(state: GameState): GameState {
  if (state.scene === 'BATTLE' || state.activeEncounterEnemySlot === null) return state;
  return {
    ...state,
    scene: 'BATTLE',
    hidingState: null,
  };
}

/**
 * Resolves an automatic battle simulation based strictly on Energy Cells:
 * Victory iff state.energyCells >= enemy.requiredCells.
 */
export function resolveBattle(state: GameState): GameState {
  if (state.activeEncounterEnemySlot === null) return state;

  const locIdx = state.currentLocationIndex;
  const locDef = LOCATIONS[locIdx];
  const locProg = state.locationProgress[locIdx];
  const isBypassedTarget =
    state.activeBypassedNodeIndex !== null && state.activeBypassedNodeIndex !== undefined;
  const targetNodeIndex = isBypassedTarget
    ? state.activeBypassedNodeIndex!
    : locProg.nodeCursor;
  const currentNode = locProg.nodes[targetNodeIndex];
  const enemy =
    getEnemyForNode(locIdx, currentNode, state.activeEncounterEnemySlot) ??
    locDef.enemies[state.activeEncounterEnemySlot - 1];

  const cellsBefore = state.energyCells;
  const powerBefore = state.power;
  const levelBefore = state.level;
  const victory = cellsBefore >= enemy.requiredCells;

  if (victory) {
    // Deduct Energy Cells once
    const cellsAfter = Math.max(0, cellsBefore - enemy.requiredCells);
    const xpAwarded = enemy.xpReward;

    let nextOwnedWeapons = state.ownedWeaponIds;
    let normalWeaponDroppedId: string | null = null;
    if (
      currentNode?.droppedWeaponId &&
      !state.ownedWeaponIds.includes(currentNode.droppedWeaponId)
    ) {
      nextOwnedWeapons = [...state.ownedWeaponIds, currentNode.droppedWeaponId];
      normalWeaponDroppedId = currentNode.droppedWeaponId;
    }

    // Spawn Special Locked Chest after defeating Enemy 2 (if not already spawned for this location)
    let nextChests = state.chests;
    let chestDroppedId: string | null = null;
    let chestSpawned = locProg.chestSpawned;
    if (enemy.slotIndex === 2 && !locProg.chestSpawned) {
      const chestId = `chest_loc${locIdx}_${state.runSeed}`;
      const newChest: LockedChest = {
        id: chestId,
        locationIndex: locIdx,
        locationName: locDef.name,
        tier: (locIdx + 1) as 1 | 2 | 3 | 4,
        unlocked: false,
        unlockedWeaponId: null,
        obtainedAt: Date.now(),
      };
      nextChests = [...state.chests, newChest];
      chestDroppedId = chestId;
      chestSpawned = true;
    }

    const updatedProgress = [...state.locationProgress] as GameState['locationProgress'];
    const remainingBypassed = (locProg.bypassedEnemyNodeIndices ?? []).filter(
      (idx) => idx !== targetNodeIndex
    );
    updatedProgress[locIdx] = {
      ...locProg,
      nodeCursor: isBypassedTarget ? locProg.nodeCursor : locProg.nodeCursor + 1,
      enemiesDefeated: Math.min(
        GAME_CONSTANTS.ENEMIES_PER_LEVEL,
        locProg.enemiesDefeated + 1
      ),
      bypassedEnemyNodeIndices: remainingBypassed,
      chestSpawned,
    };

    const summary: BattleOutcomeSummary = {
      victory: true,
      enemyName: enemy.name,
      enemyClass: enemy.enemyClass,
      requiredCells: enemy.requiredCells,
      cellsBefore,
      cellsAfter,
      xpAwarded,
      powerBefore,
      powerAfter: powerBefore,
      levelBefore,
      levelAfter: levelBefore,
      chestDroppedId,
      normalWeaponDroppedId,
      triggeredLevelUp: false,
    };

    let nextState: GameState = {
      ...state,
      energyCells: cellsAfter,
      xp: state.xp + xpAwarded,
      locationProgress: updatedProgress,
      ownedWeaponIds: nextOwnedWeapons,
      chests: nextChests,
      pendingChestId: chestDroppedId,
      activeEncounterEnemySlot: null,
      activeEncounterRetreatedOnce: false,
      activeStealthVantage: false,
      activeBypassedNodeIndex: null,
      hidingState: null,
      scene: chestDroppedId ? 'CHEST_DISCOVERY' : 'JOURNEY',
      lastBattleSummary: summary,
      lastEventMessage: `Defeated ${enemy.name}! Spent ${enemy.requiredCells} Energy Cells, gained +${xpAwarded} XP.`,
    };

    nextState = checkAndApplyLevelUp(nextState);
    if (nextState.level > levelBefore) {
      summary.levelAfter = nextState.level;
      summary.powerAfter = nextState.power;
      summary.triggeredLevelUp = true;
      nextState = {
        ...nextState,
        lastBattleSummary: { ...summary },
      };
    }

    return nextState;
  }

  // DEFEAT PENALTIES (Part 10):
  // 1. Power decreases by 1% of current Power (internal float preserved)
  const powerAfter = Number(
    (powerBefore * (1 - GAME_CONSTANTS.DEFEAT_POWER_LOSS_RATIO)).toFixed(4)
  );
  // 2. Energy Cells halved from pre-defeat balance (floor rounding rule documented)
  const cellsAfter = Math.floor(cellsBefore / 2);
  // 3. Level regresses by 1 (minimum Level 1)
  const levelAfter = Math.max(1, levelBefore - 1) as 1 | 2 | 3 | 4 | 5;
  // 4. Speed, Stamina, Weapons, Special Weapons, Character preserved!

  let nextLocationIndex = state.currentLocationIndex;
  let nextGrowthStage = state.growthStage;
  let nextXp = state.xp;
  const updatedProgress = [...state.locationProgress] as GameState['locationProgress'];

  if (levelAfter < levelBefore) {
    // Reconcile level-dependent systems on level regression
    nextLocationIndex = (levelAfter - 1) as 0 | 1 | 2 | 3;
    nextGrowthStage = Math.min(5, levelAfter) as 1 | 2 | 3 | 4 | 5;
    const regressedReq = getXpRequirementForLevel(levelAfter);
    // Keep XP below regressed level threshold so level doesn't immediately ping-pong
    nextXp = Math.min(state.xp, Math.max(0, regressedReq - 25));

    // Re-open only the final Guardian (node index 7, enemy slot 3) in the regressed location
    // while keeping obstacles & chests intact so nothing duplicates or resets completely.
    const regressedLoc = updatedProgress[nextLocationIndex];
    updatedProgress[nextLocationIndex] = {
      ...regressedLoc,
      nodeCursor: 7,
      enemiesDefeated: 2,
      bypassedEnemyNodeIndices: [],
      questCompleted: false,
    };
  }

  const summary: BattleOutcomeSummary = {
    victory: false,
    enemyName: enemy.name,
    enemyClass: enemy.enemyClass,
    requiredCells: enemy.requiredCells,
    cellsBefore,
    cellsAfter,
    xpAwarded: 0,
    powerBefore,
    powerAfter,
    levelBefore,
    levelAfter,
    chestDroppedId: null,
    normalWeaponDroppedId: null,
    triggeredLevelUp: false,
  };

  return {
    ...state,
    level: levelAfter,
    growthStage: nextGrowthStage,
    power: powerAfter,
    energyCells: cellsAfter,
    xp: nextXp,
    currentLocationIndex: nextLocationIndex,
    locationProgress: updatedProgress,
    activeEncounterEnemySlot: null,
    activeEncounterRetreatedOnce: false,
    activeStealthVantage: false,
    activeBypassedNodeIndex: null,
    hidingState: null,
    scene: 'JOURNEY',
    // On defeat, pause automatic walking safely so the hero doesn't walk into a defeat loop
    journeyAutoState:
      state.journeyAutoState === 'active' ? 'paused' : state.journeyAutoState,
    lastBattleSummary: summary,
    lastEventMessage:
      levelAfter < levelBefore
        ? `Defeated by ${enemy.name}. Regressed to Level ${levelAfter}, Power -1%, Energy Cells halved to ${cellsAfter}.`
        : `Defeated by ${enemy.name}. Power -1%, Energy Cells halved to ${cellsAfter}.`,
  };
}

/**
 * Retreat & Hiding mechanics (Part 8):
 * - 60s safe hiding window
 * - Recovers +1 Energy Cell every 20s (max +3 Cells, capped at 20)
 * - Anti-exploit: only first retreat in a given enemy encounter grants energy recovery
 * - Cannot emerge before 15s initial concealment
 * - Triggers forced enemy detection battle at 60s
 */
export function initiateRetreat(state: GameState, now: number = Date.now()): GameState {
  if (state.activeEncounterEnemySlot === null) return state;
  const enemy =
    getActiveEncounterEnemy(state) ??
    LOCATIONS[state.currentLocationIndex].enemies[state.activeEncounterEnemySlot - 1];
  const encounterKey = buildEncounterDialogueKey(state);
  const existingSeen = state.seenEncounterKeys ?? [];
  const nextSeen =
    encounterKey && !existingSeen.includes(encounterKey)
      ? [...existingSeen, encounterKey]
      : existingSeen;

  return {
    ...state,
    scene: 'HIDING',
    hidingState: {
      enemyId: enemy.id,
      startedAt: now,
      elapsedSec: 0,
      maxDurationSec: GAME_CONSTANTS.SAFE_HIDING_DURATION_SEC,
      minConcealmentSec: GAME_CONSTANTS.MIN_HIDING_CONCEALMENT_SEC,
      cellsRecovered: 0,
      recoveryDisabled: state.activeEncounterRetreatedOnce,
      detected: false,
    },
    activeEncounterRetreatedOnce: true,
    seenEncounterKeys: nextSeen,
    lastEventMessage: state.activeEncounterRetreatedOnce
      ? 'Re-entering cover—the enemy is alert; no additional Energy Cells can be scavenged here.'
      : 'Slipped into cover! Recovering Energy Cells while out of sight (60s max safe window).',
  };
}

export function getHidingShortfallAnalysis(state: GameState): {
  requiredCells: number;
  currentCells: number;
  shortfall: number;
  maxRecoverableInWindow: number;
  isRecoverable: boolean;
} {
  if (state.activeEncounterEnemySlot === null) {
    return {
      requiredCells: 0,
      currentCells: state.energyCells,
      shortfall: 0,
      maxRecoverableInWindow: 0,
      isRecoverable: true,
    };
  }
  const enemy =
    LOCATIONS[state.currentLocationIndex].enemies[state.activeEncounterEnemySlot - 1];
  const shortfall = Math.max(0, enemy.requiredCells - state.energyCells);
  const maxByWindow = state.hidingState?.recoveryDisabled
    ? 0
    : Math.floor(
        GAME_CONSTANTS.SAFE_HIDING_DURATION_SEC / GAME_CONSTANTS.HIDING_ENERGY_INTERVAL_SEC
      ) - (state.hidingState?.cellsRecovered ?? 0);
  const roomInTank = GAME_CONSTANTS.MAX_ENERGY_CELLS - state.energyCells;
  const maxRecoverableInWindow = Math.max(0, Math.min(maxByWindow, roomInTank));

  return {
    requiredCells: enemy.requiredCells,
    currentCells: state.energyCells,
    shortfall,
    maxRecoverableInWindow,
    isRecoverable: shortfall <= maxRecoverableInWindow,
  };
}

export function tickHiding(state: GameState, now: number = Date.now()): GameState {
  if (state.scene !== 'HIDING' || !state.hidingState) return state;

  const h = state.hidingState;
  if (h.detected) return state;

  const elapsedSec = Math.min(
    h.maxDurationSec,
    Math.floor((now - h.startedAt) / 1000)
  );

  // Determine how many cells should have been earned by elapsedSec
  let nextCellsRecovered = h.cellsRecovered;
  let nextEnergyCells = state.energyCells;

  if (!h.recoveryDisabled) {
    const targetTicks = Math.floor(
      elapsedSec / GAME_CONSTANTS.HIDING_ENERGY_INTERVAL_SEC
    );
    const deltaCells = Math.max(0, targetTicks - h.cellsRecovered);
    if (deltaCells > 0) {
      const added = Math.min(
        deltaCells,
        GAME_CONSTANTS.MAX_ENERGY_CELLS - state.energyCells
      );
      nextEnergyCells = state.energyCells + added;
      nextCellsRecovered = h.cellsRecovered + deltaCells;
    }
  }

  const detected = elapsedSec >= h.maxDurationSec;

  return {
    ...state,
    energyCells: nextEnergyCells,
    energyStepProgress:
      nextEnergyCells >= GAME_CONSTANTS.MAX_ENERGY_CELLS ? 0 : state.energyStepProgress,
    hidingState: {
      ...h,
      elapsedSec,
      cellsRecovered: nextCellsRecovered,
      detected,
    },
    lastEventMessage: detected
      ? 'Cover blown! The enemy spotted your hiding place and attacks!'
      : state.lastEventMessage,
  };
}

export function emergeFromHiding(state: GameState): GameState {
  if (state.scene !== 'HIDING' || !state.hidingState) return state;
  if (
    !state.hidingState.detected &&
    state.hidingState.elapsedSec < state.hidingState.minConcealmentSec
  ) {
    return state;
  }

  // If detected at 60s, forces immediate Battle; otherwise returns to Encounter decision
  const nextScene = state.hidingState.detected ? 'BATTLE' : 'ENCOUNTER';
  return {
    ...state,
    scene: nextScene,
    hidingState: null,
  };
}

/**
 * Special Ability Activation (Part 15)
 */
export function activateSpecialAbility(
  state: GameState,
  now: number = Date.now()
): GameState {
  if (!state.selectedCharacterId) return state;
  const charDef = CHARACTERS[state.selectedCharacterId];
  const ability = charDef.ability;

  if (state.abilityCooldownUntil && now < state.abilityCooldownUntil) {
    return state;
  }

  const activeUntil = now + ability.activeDurationSec * 1000;
  const cooldownUntil = now + ability.cooldownSec * 1000;

  if (ability.category === 'journey') {
    // Kaelen's Shadow Veil: usable on JOURNEY or ENCOUNTER (not inside BATTLE)
    if (state.scene === 'BATTLE') return state;

    if (state.scene === 'ENCOUNTER' && state.activeEncounterEnemySlot !== null) {
      const updatedProgress = [...state.locationProgress] as GameState['locationProgress'];
      const encounterKey = buildEncounterDialogueKey(state);
      const existingSeen = state.seenEncounterKeys ?? [];
      const nextSeen =
        encounterKey && !existingSeen.includes(encounterKey)
          ? [...existingSeen, encounterKey]
          : existingSeen;
      // Returns Kaelen safely to JOURNEY shrouded in Shadow Veil for 15s (so walking forward can slip past suitable enemies!)
      return {
        ...state,
        abilityActiveUntil: activeUntil,
        abilityCooldownUntil: cooldownUntil,
        scene: 'JOURNEY',
        activeEncounterEnemySlot: null,
        activeStealthVantage: false,
        activeBypassedNodeIndex: null,
        locationProgress: updatedProgress,
        seenEncounterKeys: nextSeen,
        lastEventMessage: `${charDef.name} activated ${ability.name}! Concealed in shadow for ${ability.activeDurationSec}s—approach again to slip past undetected.`,
      };
    }

    return {
      ...state,
      abilityActiveUntil: activeUntil,
      abilityCooldownUntil: cooldownUntil,
      lastEventMessage: `${ability.name} active for ${ability.activeDurationSec}s — your presence is veiled from patrolling beasts.`,
    };
  }

  // Battle abilities (Lyra's Thousand Strikes, Orin's Aegis Pulse): usable only in BATTLE
  if (state.scene !== 'BATTLE') return state;

  return {
    ...state,
    abilityActiveUntil: activeUntil,
    abilityCooldownUntil: cooldownUntil,
    lastEventMessage: `${charDef.name} unleashed ${ability.name}!`,
  };
}

/**
 * Allows stealthily cloaked Kaelen to slip past a suitable enemy without triggering battle,
 * advancing nodeCursor past that node so exploration continues cleanly (0 XP / 0 Cells / re-engageable anytime).
 */
export function bypassEncounterWithShadowVeil(
  state: GameState,
  now: number = Date.now()
): GameState {
  if (state.scene !== 'ENCOUNTER' || state.activeEncounterEnemySlot === null) {
    return state;
  }
  const enemy = getActiveEncounterEnemy(state);
  if (!enemy || !canShadowVeilBypassEnemy(enemy)) {
    return state;
  }
  const hasStealth = state.activeStealthVantage || isShadowVeilActive(state, now);
  if (!hasStealth) {
    return state;
  }

  const locIdx = state.currentLocationIndex;
  const locProg = state.locationProgress[locIdx];
  const encounterKey = buildEncounterDialogueKey(state);
  const existingSeen = state.seenEncounterKeys ?? [];
  const nextSeen =
    encounterKey && !existingSeen.includes(encounterKey)
      ? [...existingSeen, encounterKey]
      : existingSeen;

  const isAlreadyBypassedTarget =
    state.activeBypassedNodeIndex !== null && state.activeBypassedNodeIndex !== undefined;
  const bypassedIndices = locProg.bypassedEnemyNodeIndices ?? [];
  const nextBypassedIndices = isAlreadyBypassedTarget
    ? bypassedIndices
    : bypassedIndices.includes(locProg.nodeCursor)
    ? bypassedIndices
    : [...bypassedIndices, locProg.nodeCursor];

  const updatedProgress = [...state.locationProgress] as GameState['locationProgress'];
  updatedProgress[locIdx] = {
    ...locProg,
    nodeCursor: isAlreadyBypassedTarget ? locProg.nodeCursor : locProg.nodeCursor + 1,
    bypassedEnemyNodeIndices: nextBypassedIndices,
  };

  return {
    ...state,
    locationProgress: updatedProgress,
    scene: 'JOURNEY',
    activeEncounterEnemySlot: null,
    activeEncounterRetreatedOnce: false,
    activeStealthVantage: false,
    activeBypassedNodeIndex: null,
    seenEncounterKeys: nextSeen,
    lastEventMessage: `Slipped past ${enemy.name} unseen under Shadow Veil! No Energy Cells spent.`,
  };
}

/**
 * Re-engages an enemy previously slipped past via Shadow Veil so the player can fight or inspect on their own terms.
 */
export function engageBypassedEnemy(state: GameState, nodeIndex?: number): GameState {
  if (!state.selectedCharacterId || state.scene !== 'JOURNEY') return state;
  const locIdx = state.currentLocationIndex;
  const locProg = state.locationProgress[locIdx];
  const bypassed = locProg.bypassedEnemyNodeIndices ?? [];
  if (bypassed.length === 0) return state;

  const targetIdx =
    nodeIndex !== undefined && bypassed.includes(nodeIndex) ? nodeIndex : bypassed[0];
  const node = locProg.nodes[targetIdx];
  if (!node || node.type !== 'enemy' || node.enemySlot === undefined) return state;
  const enemy =
    getEnemyForNode(locIdx, node, node.enemySlot) ??
    LOCATIONS[locIdx].enemies[node.enemySlot - 1];

  return {
    ...state,
    scene: 'ENCOUNTER',
    activeEncounterEnemySlot: node.enemySlot,
    activeEncounterRetreatedOnce: false,
    activeStealthVantage: false,
    activeBypassedNodeIndex: targetIdx,
    activeObstacleSlot: null,
    lastEventMessage: `Ambushed ${enemy.name} (${enemy.requiredCells} Energy Cells required) from the trail!`,
  };
}

/**
 * First-Time Onboarding & Contextual Hint State Actions
 */
export function advanceOnboardingIntro(state: GameState): GameState {
  const ob = state.onboarding ?? createDefaultOnboardingState();
  const nextPhase =
    ob.introPhase === 'journey_begins'
      ? 'walking_power'
      : 'done';
  return {
    ...state,
    onboarding: {
      ...ob,
      introPhase: nextPhase,
    },
  };
}

export function skipOnboardingIntro(state: GameState): GameState {
  const ob = state.onboarding ?? createDefaultOnboardingState();
  return {
    ...state,
    onboarding: {
      ...ob,
      introPhase: 'done',
      introSkipped: true,
      activeHintId: null,
    },
  };
}

export function replayOnboardingIntro(state: GameState): GameState {
  return {
    ...state,
    onboarding: {
      introPhase: 'journey_begins',
      introSkipped: false,
      seenHints: [],
      activeHintId: null,
    },
  };
}

export function showOnboardingHint(
  state: GameState,
  hintId: OnboardingHintId
): GameState {
  const ob = state.onboarding ?? createDefaultOnboardingState();
  if (ob.introPhase !== 'done') return state;
  if (ob.activeHintId !== null) return state;
  if (ob.seenHints.includes(hintId)) return state;
  return {
    ...state,
    onboarding: {
      ...ob,
      seenHints: [...ob.seenHints, hintId],
      activeHintId: hintId,
    },
  };
}

export function dismissOnboardingHint(state: GameState): GameState {
  const ob = state.onboarding ?? createDefaultOnboardingState();
  if (ob.activeHintId === null) return state;
  const seenHints = ob.seenHints.includes(ob.activeHintId)
    ? ob.seenHints
    : [...ob.seenHints, ob.activeHintId];
  return {
    ...state,
    onboarding: {
      ...ob,
      seenHints,
      activeHintId: null,
    },
  };
}

/**
 * Stamina & Resting (Part 9)
 */
export function startResting(state: GameState, now: number = Date.now()): GameState {
  return {
    ...state,
    scene: 'RESTING',
    restStartedAt: now,
    lastRestTickAt: now,
  };
}

export function tickResting(state: GameState, now: number = Date.now()): GameState {
  if (state.scene !== 'RESTING' || state.lastRestTickAt === null) return state;
  const elapsedSec = Math.max(0, Math.floor((now - state.lastRestTickAt) / 1000));
  if (elapsedSec <= 0) return state;

  const restored = elapsedSec * GAME_CONSTANTS.TIME_REST_STAMINA_PER_SEC;
  const nextStamina = Math.min(
    state.staminaCapacity,
    Number((state.currentStamina + restored).toFixed(1))
  );

  return {
    ...state,
    currentStamina: nextStamina,
    lastRestTickAt: state.lastRestTickAt + elapsedSec * 1000,
  };
}

export function restWithEnergyCells(
  state: GameState,
  cellsToSpend: 1 | 2,
  autoLeaveWhenFull = true
): GameState {
  if (state.energyCells < cellsToSpend) return state;
  if (state.currentStamina >= state.staminaCapacity) return state;

  const staminaGain =
    cellsToSpend === 2 ? state.staminaCapacity : GAME_CONSTANTS.STAMINA_PER_CELL;
  const nextStamina = Math.min(state.staminaCapacity, state.currentStamina + staminaGain);
  const leaveNow = autoLeaveWhenFull && nextStamina >= state.staminaCapacity;

  return {
    ...state,
    energyCells: state.energyCells - cellsToSpend,
    currentStamina: nextStamina,
    scene: leaveNow ? 'JOURNEY' : state.scene,
    restStartedAt: leaveNow ? null : state.restStartedAt,
    lastRestTickAt: leaveNow ? null : state.lastRestTickAt,
    lastEventMessage: `Spent ${cellsToSpend} Energy Cell${cellsToSpend > 1 ? 's' : ''} to restore stamina to ${Math.round(nextStamina)}%.`,
  };
}

export function leaveResting(state: GameState): GameState {
  return {
    ...state,
    scene: 'JOURNEY',
    restStartedAt: null,
    lastRestTickAt: null,
  };
}

/**
 * Special Chest & Inventory (Part 13, 14, 16)
 */
export function unlockChest(state: GameState, chestId: string): GameState {
  const chest = state.chests.find((c) => c.id === chestId);
  if (!chest || chest.unlocked) return state;
  if (state.energyCells < GAME_CONSTANTS.CHEST_UNLOCK_COST) return state;

  const specialWeapon = rollSpecialWeaponForChest(
    state.runSeed,
    chest.tier,
    state.ownedWeaponIds
  );

  const nextChests = state.chests.map((c) =>
    c.id === chestId
      ? { ...c, unlocked: true, unlockedWeaponId: specialWeapon.id }
      : c
  );

  const nextOwned = state.ownedWeaponIds.includes(specialWeapon.id)
    ? state.ownedWeaponIds
    : [...state.ownedWeaponIds, specialWeapon.id];

  let nextState: GameState = {
    ...state,
    energyCells: state.energyCells - GAME_CONSTANTS.CHEST_UNLOCK_COST,
    chests: nextChests,
    ownedWeaponIds: nextOwned,
    equippedWeaponId: state.equippedWeaponId ?? specialWeapon.id,
    pendingChestId: state.pendingChestId === chestId ? null : state.pendingChestId,
    scene:
      state.scene === 'CHEST_DISCOVERY'
        ? state.pendingLevelUp
          ? 'LEVEL_UP_EVOLUTION'
          : 'JOURNEY'
        : state.scene,
    lastEventMessage: `Unlocked Special Chest (-4 Energy Cells) and permanently claimed ${specialWeapon.name} (+${specialWeapon.power} Power)!`,
  };

  return checkAndApplyLevelUp(nextState);
}

export function storeChestForLater(state: GameState): GameState {
  return {
    ...state,
    pendingChestId: null,
    scene: state.pendingLevelUp ? 'LEVEL_UP_EVOLUTION' : 'JOURNEY',
    lastEventMessage:
      'Locked Special Chest safely stored in your Bag. Unlock it anytime with 4 Energy Cells.',
  };
}

export function equipWeapon(state: GameState, weaponId: string | null): GameState {
  if (weaponId !== null && !state.ownedWeaponIds.includes(weaponId)) {
    return state;
  }
  const weapon = getWeaponById(weaponId);
  return {
    ...state,
    equippedWeaponId: weaponId,
    lastEventMessage: weapon
      ? `Equipped ${weapon.name} (+${weapon.power} Power).`
      : 'Unequipped active weapon.',
  };
}

export function acknowledgeLevelUp(state: GameState): GameState {
  const isFinal = state.pendingLevelUp?.isFinalMilestone ?? false;
  return {
    ...state,
    pendingLevelUp: null,
    scene: isFinal ? 'JOURNEY_COMPLETE' : 'JOURNEY',
  };
}
