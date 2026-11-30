import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CloudRain,
  Flame,
  Footprints,
  Lock,
  Pause,
  Play,
  Snowflake,
  Swords,
  Unlock,
  Wind,
} from 'lucide-react';
import {
  CHARACTERS,
  GAME_CONSTANTS,
  LOCATIONS,
  getWeaponById,
  getXpRequirementForLevel,
} from '../../data/gameData';
import { audioFx } from '../../systems/audioFx';
import {
  CAMPFIRE_ENTRY_TIMINGS,
  CampfireChoreographyFrame,
  CampfireMode,
  evaluateCampfireRestFrame,
} from '../../systems/campfireChoreography';
import {
  CHEST_OPENING_DURATION_MS,
  ChestOpeningFrame,
  evaluateChestOpeningFrame,
} from '../../systems/chestChoreography';
import {
  EnemyEntranceFrame,
  evaluateEnemyEntranceFrame,
  getEnemyEntranceDurationMs,
} from '../../systems/enemyEncounterChoreography';
import {
  buildEncounterDialogueKey,
  getActiveEncounterEnemy,
  getEnemyForNode,
  getHidingShortfallAnalysis,
  getLevelUpStatus,
  getStaminaCostForLevel,
  getTravelPaceForSpeed,
  getTravelSpeedLabel,
} from '../../systems/gameEngine';
import { getWeaponAttackStyle } from '../../systems/battleChoreography';
import { evaluateAtmosphereFrame } from '../../systems/weatherSystem';
import {
  HidingChoreographyFrame,
  HidingSequenceMode,
  evaluateHidingFrame,
} from '../../systems/hidingChoreography';
import {
  ObstacleChoreographyFrame,
  ObstacleSoundCue,
  classifyObstacleInteraction,
  evaluateObstacleChoreography,
  getObstacleDurationMs,
  getObstacleSoundMilestones,
} from '../../systems/obstacleChoreography';
import {
  TrailMovementState,
  buildArcLengthLut,
  computeLegWalkPacing,
  computeUniformCruiseFraction,
  getLegStopT,
  getSectionAtGlobalT,
  getVisualGaitForSpeed,
  mapArcFractionToPathT,
  nodeCursorToPathT,
  sampleObstacleTraversalAt,
  sampleRouteAt,
} from '../../systems/trailPathSystem';
import {
  STEP_TRACKING_GUIDANCE,
  StepTrackerSnapshot,
} from '../../systems/stepTracker';
import { GameState } from '../../types/game';
import { EnergyIcon, XpIcon } from '../art/ResourceIcons';
import { WeaponIcon } from '../art/WeaponIcon';
import { CharacterStateIcon } from '../art/WorldArt';
import {
  TrailDustPuff,
  TrailStageViewport,
  UpcomingTrailNode,
} from '../world/TrailStageViewport';
import { BattleArena } from './BattleArena';
import { EncounterFlowPanel } from './EncounterFlowPanel';

interface JourneyStageProps {
  state: GameState;
  now: number;
  trackerSnapshot: StepTrackerSnapshot;
  onEnablePedometer: () => void;
  onJoinTrail: () => void;
  onPauseJourney: () => void;
  onResumeJourney: () => void;
  onAdvanceTrail: () => void;
  onClearObstacle: () => void;
  onStartBattle: () => void;
  onFinishBattle: () => void;
  onRetreat: () => void;
  onEmergeFromHiding: () => void;
  onActivateAbility: () => void;
  onBypassWithShadowVeil?: () => void;
  onEngageBypassedEnemy?: (nodeIndex?: number) => void;
  onEncounterDecisionPhaseChange?: (isDecision: boolean) => void;
  onMarkEncounterSeen?: (key?: string | null) => void;
  onStartRest: () => void;
  onRestWithCells: (cells: 1 | 2) => void;
  onLeaveRest: () => void;
  onUnlockChest: (chestId: string) => void;
  onStoreChest: () => void;
  onToggleMinimalMode: () => void;
  onResetGame: () => void;
}

export const JourneyStage: React.FC<JourneyStageProps> = ({
  state,
  now,
  trackerSnapshot,
  onEnablePedometer,
  onJoinTrail,
  onPauseJourney,
  onResumeJourney,
  onAdvanceTrail,
  onClearObstacle,
  onStartBattle,
  onFinishBattle,
  onRetreat,
  onEmergeFromHiding,
  onActivateAbility,
  onBypassWithShadowVeil,
  onEngageBypassedEnemy,
  onEncounterDecisionPhaseChange,
  onMarkEncounterSeen,
  onStartRest,
  onRestWithCells,
  onLeaveRest,
  onUnlockChest,
  onStoreChest,
  onToggleMinimalMode,
  onResetGame,
}) => {
  const loc = LOCATIONS[state.currentLocationIndex];
  const locProg = state.locationProgress[state.currentLocationIndex];
  const persistentPathT = nodeCursorToPathT(locProg.nodeCursor, 8, locProg.nodes);
  const legStopT = getLegStopT(Math.min(7, locProg.nodeCursor), 8, locProg.nodes);

  const [movementState, setMovementState] = useState<TrailMovementState>('idle');
  const [heroPathT, setHeroPathT] = useState<number>(persistentPathT);
  const [stridePhase, setStridePhase] = useState<number>(0);
  const [walkCycleRad, setWalkCycleRad] = useState<number>(0);
  const [walkAmplitude, setWalkAmplitude] = useState<number>(0);
  const [obstacleChoreo, setObstacleChoreo] = useState<ObstacleChoreographyFrame | null>(
    null
  );
  const [hidingChoreo, setHidingChoreo] = useState<HidingChoreographyFrame | null>(null);
  const [hidingOutcomeMode, setHidingOutcomeMode] =
    useState<HidingSequenceMode>('active_search');
  const [campfireChoreo, setCampfireChoreo] = useState<CampfireChoreographyFrame | null>(
    null
  );
  const [campfireMode, setCampfireMode] = useState<CampfireMode>('resting');
  const [activeChestOpening, setActiveChestOpening] = useState<{
    chestId: string;
    startedAtMs: number;
  } | null>(null);
  const [chestOpeningChoreo, setChestOpeningChoreo] = useState<ChestOpeningFrame | null>(
    null
  );
  const [enemyEntranceChoreo, setEnemyEntranceChoreo] =
    useState<EnemyEntranceFrame | null>(null);
  const [isRepeatEncounterView, setIsRepeatEncounterView] = useState<boolean>(false);
  const [clearedObstacleBehind, setClearedObstacleBehind] = useState<{
    visualType: import('../../types/game').ObstacleDef['visualType'];
    obstacleId?: string;
  } | null>(null);
  const [dustPuffs, setDustPuffs] = useState<TrailDustPuff[]>([]);
  const [minimalStridePhase, setMinimalStridePhase] = useState<number>(0);
  const [minimalWalkCycleRad, setMinimalWalkCycleRad] = useState<number>(0);
  const [rainOverride, setRainOverride] = useState<boolean | null>(null);
  const [snowEnabled, setSnowEnabled] = useState<boolean>(false);
  const [showTrackingGuide, setShowTrackingGuide] = useState<boolean>(false);
  const [dialogueOverlayEl, setDialogueOverlayEl] = useState<HTMLDivElement | null>(null);

  const heroPathTRef = useRef<number>(persistentPathT);
  const prevLocationIndexRef = useRef<number>(state.currentLocationIndex);
  const prevPersistentPathTRef = useRef<number>(persistentPathT);
  const prevSceneRef = useRef<GameState['scene']>(state.scene);
  const rafRef = useRef<number | null>(null);
  const stateTimerRef = useRef<number | null>(null);
  const obstacleStartedRef = useRef<boolean>(false);
  const puffSeqRef = useRef<number>(1);
  const dustTimersRef = useRef<number[]>([]);
  const hidingStartedAtRef = useRef<number>(0);
  const hidingOutcomeStartedAtRef = useRef<number>(0);
  const emergeCompletedRef = useRef<boolean>(false);
  const hidingAudioMarksRef = useRef<{
    notice: boolean;
    bush: boolean;
    latePulse: boolean;
    spotted: boolean;
  }>({ notice: false, bush: false, latePulse: false, spotted: false });

  const campfireRestStartedAtRef = useRef<number>(0);
  const campfireWakeStartedAtRef = useRef<number>(0);
  const campfireWakeDoneRef = useRef<boolean>(false);
  const restEnteredFullRef = useRef<boolean>(false);

  const onAdvanceTrailRef = useRef(onAdvanceTrail);
  onAdvanceTrailRef.current = onAdvanceTrail;
  const onClearObstacleRef = useRef(onClearObstacle);
  onClearObstacleRef.current = onClearObstacle;
  const onLeaveRestRef = useRef(onLeaveRest);
  onLeaveRestRef.current = onLeaveRest;

  const cancelMovementAnimations = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (stateTimerRef.current !== null) {
      window.clearTimeout(stateTimerRef.current);
      stateTimerRef.current = null;
    }
  };

  useEffect(() => {
    cancelMovementAnimations();
    setStridePhase(0);
    setWalkCycleRad(0);
    setWalkAmplitude(0);
    setObstacleChoreo(null);
    obstacleStartedRef.current = false;

    const locationChanged = prevLocationIndexRef.current !== state.currentLocationIndex;
    const pathMilestoneChanged =
      Math.abs(prevPersistentPathTRef.current - persistentPathT) > 0.0005;
    const prevScene = prevSceneRef.current;

    prevLocationIndexRef.current = state.currentLocationIndex;
    prevPersistentPathTRef.current = persistentPathT;
    prevSceneRef.current = state.scene;

    if (state.scene !== 'JOURNEY') {
      setClearedObstacleBehind(null);
    }

    const engagedStopT = locProg.nodeCursor < 8 ? legStopT : persistentPathT;

    if (state.scene === 'RESTING') {
      const restAnchorT =
        locationChanged || pathMilestoneChanged
          ? persistentPathT
          : Math.max(persistentPathT, Math.min(engagedStopT, heroPathTRef.current));
      heroPathTRef.current = restAnchorT;
      setHeroPathT(restAnchorT);
      setMovementState('idle');
      setHidingChoreo(null);
      setCampfireMode('resting');
      campfireRestStartedAtRef.current = performance.now();
      campfireWakeStartedAtRef.current = 0;
      campfireWakeDoneRef.current = false;
      restEnteredFullRef.current = state.currentStamina >= state.staminaCapacity;
      return;
    }

    setCampfireChoreo(null);
    setCampfireMode('resting');
    campfireWakeDoneRef.current = false;

    if (state.scene === 'JOURNEY_COMPLETE') {
      const endT = nodeCursorToPathT(8);
      heroPathTRef.current = endT;
      setHeroPathT(endT);
      setMovementState('journey_complete');
      setHidingChoreo(null);
      return;
    }

    if (state.scene === 'HIDING') {
      heroPathTRef.current = engagedStopT;
      setHeroPathT(engagedStopT);
      setMovementState('retreating');
      setHidingOutcomeMode(state.hidingState?.detected ? 'discovered' : 'active_search');
      hidingStartedAtRef.current = performance.now();
      hidingOutcomeStartedAtRef.current = performance.now();
      emergeCompletedRef.current = false;
      hidingAudioMarksRef.current = {
        notice: false,
        bush: false,
        latePulse: false,
        spotted: false,
      };
      return;
    }

    setHidingChoreo(null);
    setHidingOutcomeMode('active_search');

    if (state.scene === 'ENCOUNTER') {
      heroPathTRef.current = engagedStopT;
      setHeroPathT(engagedStopT);
      const currentEncounterKey = buildEncounterDialogueKey(state);
      const alreadySeen =
        prevScene === 'HIDING' ||
        Boolean(
          currentEncounterKey &&
            (state.seenEncounterKeys ?? []).includes(currentEncounterKey)
        );
      setIsRepeatEncounterView(alreadySeen);
      if (alreadySeen) {
        setEnemyEntranceChoreo(null);
        setMovementState('idle');
      } else {
        setMovementState('encounter_transition');
        stateTimerRef.current = window.setTimeout(() => {
          setMovementState('idle');
        }, 420);
      }
      return;
    }

    setEnemyEntranceChoreo(null);

    if (state.scene === 'OBSTACLE') {
      heroPathTRef.current = engagedStopT;
      setHeroPathT(engagedStopT);
      setMovementState('idle');
      return;
    }

    const journeyStartT =
      locationChanged || pathMilestoneChanged || prevScene === 'ENCOUNTER'
        ? persistentPathT
        : Math.max(persistentPathT, Math.min(engagedStopT, heroPathTRef.current));
    heroPathTRef.current = journeyStartT;
    setHeroPathT(journeyStartT);
    setMovementState('idle');
  }, [state.currentLocationIndex, state.scene, persistentPathT, legStopT, locProg.nodeCursor]);

  // Animated Enemy Entrance rAF driver upon fresh ENCOUNTER arrival
  const activeEncounterVisualForEffect =
    state.scene === 'ENCOUNTER' ? getActiveEncounterEnemy(state)?.visualType ?? null : null;

  useEffect(() => {
    if (state.scene !== 'ENCOUNTER' || !activeEncounterVisualForEffect) {
      setEnemyEntranceChoreo(null);
      return;
    }
    if (isRepeatEncounterView) return;

    let frameId = 0;
    const durationMs = getEnemyEntranceDurationMs(activeEncounterVisualForEffect);
    const startedAt = performance.now();

    const tickEntrance = (frameNow: number) => {
      const elapsed = frameNow - startedAt;
      const frame = evaluateEnemyEntranceFrame(activeEncounterVisualForEffect, elapsed);
      setEnemyEntranceChoreo(frame);
      if (elapsed < durationMs) {
        frameId = requestAnimationFrame(tickEntrance);
      }
    };

    frameId = requestAnimationFrame(tickEntrance);
    return () => cancelAnimationFrame(frameId);
  }, [
    state.scene,
    activeEncounterVisualForEffect,
    state.activeEncounterEnemySlot,
    locProg.nodeCursor,
    isRepeatEncounterView,
  ]);

  // Animated Chest Opening rAF driver (~3.4s lid hinge -> item emergence -> hover -> bag)
  useEffect(() => {
    if (!activeChestOpening) {
      setChestOpeningChoreo(null);
      return;
    }

    let frameId = 0;
    const tickChest = (frameNow: number) => {
      const elapsed = frameNow - activeChestOpening.startedAtMs;
      const frame = evaluateChestOpeningFrame(elapsed, true);
      setChestOpeningChoreo(frame);
      if (elapsed < CHEST_OPENING_DURATION_MS + 120) {
        frameId = requestAnimationFrame(tickChest);
      } else {
        setActiveChestOpening(null);
        setChestOpeningChoreo(null);
      }
    };

    frameId = requestAnimationFrame(tickChest);
    return () => cancelAnimationFrame(frameId);
  }, [activeChestOpening]);

  // Trigger dramatic discovery sequence immediately when the 60s hiding timer expires
  useEffect(() => {
    if (
      state.scene === 'HIDING' &&
      state.hidingState?.detected &&
      hidingOutcomeMode !== 'discovered'
    ) {
      hidingOutcomeStartedAtRef.current = performance.now();
      setHidingOutcomeMode('discovered');
    }
  }, [state.scene, state.hidingState?.detected, hidingOutcomeMode]);

  // Continuous cinematic rAF driver for cover entry, enemy search, escape, and discovery
  const hidingElapsedSec = state.hidingState?.elapsedSec ?? 0;
  const hidingMaxDurationSec = state.hidingState?.maxDurationSec ?? 60;
  const hidingDetected = state.hidingState?.detected ?? false;
  const hidingActive = state.scene === 'HIDING' && state.hidingState !== null;

  const onEmergeRef = useRef(onEmergeFromHiding);
  onEmergeRef.current = onEmergeFromHiding;

  const latestHidingParamsRef = useRef({
    elapsedSec: hidingElapsedSec,
    maxDurationSec: hidingMaxDurationSec,
    detected: hidingDetected,
    soundEnabled: state.soundEnabled,
    locationIndex: state.currentLocationIndex,
  });
  latestHidingParamsRef.current = {
    elapsedSec: hidingElapsedSec,
    maxDurationSec: hidingMaxDurationSec,
    detected: hidingDetected,
    soundEnabled: state.soundEnabled,
    locationIndex: state.currentLocationIndex,
  };

  useEffect(() => {
    if (!hidingActive) return;

    let frameId = 0;
    const tickHidingScene = (frameNow: number) => {
      const { elapsedSec, maxDurationSec, soundEnabled, locationIndex } =
        latestHidingParamsRef.current;
      const hidingElapsedMs = frameNow - hidingStartedAtRef.current;
      const outcomeElapsedMs = frameNow - hidingOutcomeStartedAtRef.current;

      const frame = evaluateHidingFrame({
        mode: hidingOutcomeMode,
        locationIndex,
        hidingElapsedMs,
        hidingElapsedSec: elapsedSec,
        maxDurationSec,
        outcomeElapsedMs,
      });

      const marks = hidingAudioMarksRef.current;
      if (!marks.notice && frame.phase === 'notice_danger') {
        marks.notice = true;
        audioFx.alertChime(soundEnabled);
      }
      if (!marks.bush && frame.phase === 'enter_cover') {
        marks.bush = true;
        audioFx.bushRustle(soundEnabled);
      }
      if (!marks.latePulse && hidingOutcomeMode === 'active_search' && maxDurationSec - elapsedSec <= 8) {
        marks.latePulse = true;
        audioFx.suspensePulse(soundEnabled);
      }
      if (!marks.spotted && hidingOutcomeMode === 'discovered' && frame.phase === 'eye_to_eye') {
        marks.spotted = true;
        audioFx.spottedShock(soundEnabled);
      }

      setHidingChoreo(frame);

      if (frame.outcomeReadyToTransition && !emergeCompletedRef.current) {
        emergeCompletedRef.current = true;
        onEmergeRef.current();
        return;
      }

      frameId = requestAnimationFrame(tickHidingScene);
    };

    frameId = requestAnimationFrame(tickHidingScene);
    return () => cancelAnimationFrame(frameId);
  }, [hidingActive, hidingOutcomeMode]);

  // Continuous gentle stride loop when Minimal Walking Mode is active
  useEffect(() => {
    if (!(state.walkingMinimalMode && state.scene === 'JOURNEY')) {
      setMinimalStridePhase(0);
      setMinimalWalkCycleRad(0);
      return;
    }
    let frameId = 0;
    const { strideFrequencyHz } = getVisualGaitForSpeed(state.speed);
    const start = performance.now();
    const tick = (frameNow: number) => {
      const elapsedSec = (frameNow - start) / 1000;
      const theta = elapsedSec * strideFrequencyHz * Math.PI * 2;
      setMinimalWalkCycleRad(theta);
      setMinimalStridePhase(Math.sin(theta));
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [state.walkingMinimalMode, state.scene, state.speed]);

  useEffect(() => {
    return () => {
      cancelMovementAnimations();
      dustTimersRef.current.forEach((id) => window.clearTimeout(id));
      dustTimersRef.current = [];
    };
  }, []);

  const spawnDustPuff = (xPct: number, bottomPct: number, scale: number) => {
    const id = puffSeqRef.current++;
    setDustPuffs((prev) => [...prev.slice(-4), { id, xPct, bottomPct, scale }]);
    const timer = window.setTimeout(() => {
      setDustPuffs((prev) => prev.filter((p) => p.id !== id));
    }, 460);
    dustTimersRef.current.push(timer);
  };

  const charId = state.selectedCharacterId ?? 'kaelen';
  const charDef = CHARACTERS[charId];
  const pace = getTravelPaceForSpeed(state.speed);
  const speedLabel = getTravelSpeedLabel(state.speed);
  const staminaCost = getStaminaCostForLevel(state.level);
  const isOutOfStamina = state.currentStamina < staminaCost;
  const topStateIcon: 'hiding' | 'sleeping' | null =
    state.scene === 'HIDING'
      ? 'hiding'
      : state.scene === 'RESTING' || isOutOfStamina
      ? 'sleeping'
      : null;
  const levelStatus = getLevelUpStatus(state);
  const equippedWeapon = getWeaponById(state.equippedWeaponId);
  const equippedWeaponStyle = getWeaponAttackStyle(equippedWeapon);
  const baseAtmosphere = evaluateAtmosphereFrame({
    locationIndex: state.currentLocationIndex,
    nowMs: now,
    runSeed: state.runSeed,
    previewMode: state.weatherPreviewMode,
  });
  const effectiveRainIntensity =
    rainOverride === null
      ? baseAtmosphere.rainIntensity
      : rainOverride
      ? Math.max(0.68, baseAtmosphere.rainIntensity)
      : 0;
  const isRainToggledOn = effectiveRainIntensity > 0.03;
  const snowIntensity = snowEnabled ? 0.85 : 0;
  const baseTodLabel = baseAtmosphere.atmosphereLabel.split(' · ')[1] ?? 'Day';
  const baseWxLabel = baseAtmosphere.atmosphereLabel.split(' · ')[0] ?? 'Sunny';
  const effectiveWxLabel =
    isRainToggledOn && snowEnabled
      ? 'Rain & Snow'
      : snowEnabled
      ? 'Snowing'
      : isRainToggledOn
      ? effectiveRainIntensity >= 0.68
        ? 'Heavy Rain'
        : effectiveRainIntensity >= 0.34
        ? 'Rain'
        : 'Light Rain'
      : rainOverride === false
      ? baseAtmosphere.overcastRatio >= 0.65
        ? 'Overcast'
        : baseAtmosphere.cloudDensity >= 0.42
        ? 'Cloudy'
        : 'Clear'
      : baseWxLabel;
  const atmosphere = {
    ...baseAtmosphere,
    rainIntensity: effectiveRainIntensity,
    wetnessRatio:
      rainOverride === false
        ? 0
        : Math.max(baseAtmosphere.wetnessRatio, effectiveRainIntensity * 0.8),
    atmosphereLabel: `${effectiveWxLabel} · ${baseTodLabel}`,
  };

  const abilityActive =
    state.abilityActiveUntil !== null && now < state.abilityActiveUntil;
  const activeLeft = state.abilityActiveUntil
    ? Math.max(0, Math.ceil((state.abilityActiveUntil - now) / 1000))
    : 0;

  // Trigger wake-up choreography cleanly (used both by 100% recovery & manual Wake Up click)
  const triggerCampfireWakeUp = () => {
    if (state.scene !== 'RESTING' || campfireMode === 'waking') return;
    campfireWakeStartedAtRef.current = performance.now();
    campfireWakeDoneRef.current = false;
    setCampfireMode('waking');
  };

  // Continuous Campfire Rest & Wake-Up rAF Choreography Driver
  const restParamsRef = useRef({
    hasWeapon: Boolean(equippedWeapon),
    weaponStyle: equippedWeapon?.attackStyle ?? ('unarmed' as const),
    stamina: state.currentStamina,
    capacity: state.staminaCapacity,
  });
  restParamsRef.current = {
    hasWeapon: Boolean(equippedWeapon),
    weaponStyle: equippedWeapon?.attackStyle ?? ('unarmed' as const),
    stamina: state.currentStamina,
    capacity: state.staminaCapacity,
  };

  useEffect(() => {
    if (state.scene !== 'RESTING') return;

    let frameId = 0;
    const tickCampfire = (frameNow: number) => {
      const restElapsedMs = frameNow - campfireRestStartedAtRef.current;
      const wakeElapsedMs =
        campfireMode === 'waking' ? frameNow - campfireWakeStartedAtRef.current : 0;
      const { hasWeapon, weaponStyle, stamina, capacity } = restParamsRef.current;

      // Once stamina reaches 100% during rest (after stow+sit+sleep beat), auto-trigger wake-up sequence
      if (
        campfireMode === 'resting' &&
        !restEnteredFullRef.current &&
        stamina >= capacity &&
        restElapsedMs >= CAMPFIRE_ENTRY_TIMINGS.reclineEndMs + 850
      ) {
        campfireWakeStartedAtRef.current = frameNow;
        campfireWakeDoneRef.current = false;
        setCampfireMode('waking');
        return;
      }

      const frame = evaluateCampfireRestFrame({
        mode: campfireMode,
        hasEquippedWeapon: hasWeapon,
        weaponStyle,
        restElapsedMs,
        wakeElapsedMs,
      });

      setCampfireChoreo(frame);

      if (frame.readyToLeaveCamp && !campfireWakeDoneRef.current) {
        campfireWakeDoneRef.current = true;
        onLeaveRestRef.current();
        return;
      }

      frameId = requestAnimationFrame(tickCampfire);
    };

    frameId = requestAnimationFrame(tickCampfire);
    return () => cancelAnimationFrame(frameId);
  }, [state.scene, campfireMode]);

  // Continuous Automatic Journey Walk Driver (runs when journeyAutoState === 'active')
  useEffect(() => {
    if (
      state.scene !== 'JOURNEY' ||
      state.journeyAutoState !== 'active' ||
      state.walkingMinimalMode ||
      activeChestOpening !== null
    ) {
      return;
    }

    if (locProg.nodeCursor >= 8) {
      return;
    }

    if (state.currentStamina < staminaCost) {
      onAdvanceTrailRef.current();
      return;
    }

    setClearedObstacleBehind(null);
    const endT = getLegStopT(locProg.nodeCursor, 8, locProg.nodes);
    const startT = Math.max(persistentPathT, Math.min(endT, heroPathTRef.current));
    const segSpan = Math.max(0.001, endT - persistentPathT);
    const remainingFrac = Math.max(0.08, Math.min(1, (endT - startT) / segSpan));
    const pacing = computeLegWalkPacing(
      state.currentLocationIndex,
      persistentPathT,
      endT,
      state.speed,
      locProg.nodeCursor
    );
    const effectiveDurationMs = Math.max(420, Math.round(pacing.walkDurationMs * remainingFrac));
    const effectiveStrideCycles = Math.max(2, pacing.strideCycles * remainingFrac);
    const puffIntervalMs = Math.max(
      260,
      Math.round(effectiveDurationMs / Math.max(4, effectiveStrideCycles * 1.35))
    );
    const lut = buildArcLengthLut(state.currentLocationIndex, startT, endT, 64);
    const startSample = sampleRouteAt(state.currentLocationIndex, startT);
    const initialDir = Math.sign(startSample.tangentDx);
    let lastFrameAt = performance.now();
    let elapsedMs = 0;
    let lastPuffAt = 0;

    setMovementState('walking');

    const stepCurve = (frameNow: number) => {
      // Frame-rate-independent delta time (clamped to 50ms to prevent tab-switch teleports)
      const dt = Math.min(50, Math.max(0, frameNow - lastFrameAt));
      lastFrameAt = frameNow;
      elapsedMs = Math.min(effectiveDurationMs, elapsedMs + dt);

      const raw = Math.min(1, elapsedMs / effectiveDurationMs);
      const u = computeUniformCruiseFraction(raw);
      const currentT = mapArcFractionToPathT(lut, u);
      const pt = sampleRouteAt(state.currentLocationIndex, currentT);
      const dirSign = Math.sign(pt.tangentDx);

      if (dirSign !== initialDir || Math.abs(pt.tangentDx) > 0.7) {
        setMovementState('turning');
      } else {
        setMovementState('walking');
      }

      // Couple step cadence directly to arc-length distance traveled so feet match ground velocity
      const startDamp = raw < 0.04 ? raw / 0.04 : 1;
      const decelDamp = raw > 0.94 ? Math.max(0, (1 - raw) / 0.06) : 1;
      const amp = startDamp * decelDamp;
      const theta = u * effectiveStrideCycles * Math.PI * 2;
      const phase = Math.sin(theta) * amp;
      heroPathTRef.current = currentT;
      setHeroPathT(currentT);
      setWalkCycleRad(theta);
      setWalkAmplitude(amp);
      setStridePhase(phase);

      if (elapsedMs - lastPuffAt >= puffIntervalMs && raw < 0.92) {
        lastPuffAt = elapsedMs;
        spawnDustPuff(pt.xPct, pt.bottomPct, pt.scale);
      }

      if (raw < 1) {
        rafRef.current = requestAnimationFrame(stepCurve);
      } else {
        rafRef.current = null;
        heroPathTRef.current = endT;
        setHeroPathT(endT);
        setStridePhase(0);
        setWalkCycleRad(0);
        setWalkAmplitude(0);
        setMovementState('idle');
        onAdvanceTrailRef.current();
      }
    };

    rafRef.current = requestAnimationFrame(stepCurve);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setStridePhase(0);
      setWalkCycleRad(0);
      setWalkAmplitude(0);
      setMovementState('idle');
    };
  }, [
    state.scene,
    state.journeyAutoState,
    state.walkingMinimalMode,
    state.currentLocationIndex,
    locProg.nodeCursor,
    persistentPathT,
    state.currentStamina,
    staminaCost,
    state.speed,
    activeChestOpening,
  ]);

  const startActiveObstacleChoreography = () => {
    if (state.scene !== 'OBSTACLE' || state.activeObstacleSlot === null) return;
    if (obstacleStartedRef.current) return;
    obstacleStartedRef.current = true;

    const obs = loc.obstacles[state.activeObstacleSlot];
    const kind = classifyObstacleInteraction(obs.visualType, obs.id);
    const durationMs = getObstacleDurationMs(kind);
    const milestones = getObstacleSoundMilestones(kind, equippedWeaponStyle);
    const firedCues = new Set<ObstacleSoundCue>();
    const startedAt = performance.now();
    let lastDustMs = -999;

    const fireCue = (cue: ObstacleSoundCue) => {
      if (cue === 'jump_takeoff') audioFx.jumpTakeoff(state.soundEnabled);
      else if (cue === 'land_thud') audioFx.landThud(state.soundEnabled);
      else if (cue === 'leaves_rustle') audioFx.leavesRustle(state.soundEnabled);
      else if (cue === 'weapon_whoosh') audioFx.whoosh(state.soundEnabled, true);
      else if (cue === 'bow_release') audioFx.bowRelease(state.soundEnabled);
      else if (cue === 'wood_crack') audioFx.woodCrack(state.soundEnabled);
      else if (cue === 'wood_break') audioFx.woodBreak(state.soundEnabled);
      else if (cue === 'stone_impact') audioFx.stoneImpact(state.soundEnabled);
      else if (cue === 'stone_break') audioFx.stoneBreak(state.soundEnabled);
      else if (cue === 'magic_release' || cue === 'barrier_shatter') {
        audioFx.magicBarrier(state.soundEnabled);
      }
    };

    setMovementState('approaching_obstacle');
    setObstacleChoreo(evaluateObstacleChoreography(kind, 0, equippedWeaponStyle));

    const runSequence = (frameNow: number) => {
      const elapsedMs = frameNow - startedAt;
      const frame = evaluateObstacleChoreography(kind, elapsedMs, equippedWeaponStyle);

      for (const m of milestones) {
        if (elapsedMs >= m.atMs && !firedCues.has(m.cue)) {
          firedCues.add(m.cue);
          fireCue(m.cue);
        }
      }

      if (frame.dustMoment && elapsedMs - lastDustMs > 260) {
        lastDustMs = elapsedMs;
        const pt = sampleObstacleTraversalAt(
          state.currentLocationIndex,
          Math.min(7, locProg.nodeCursor),
          frame.heroAdvanceRatio,
          frame.lateralArcPct,
          locProg.nodes
        );
        spawnDustPuff(pt.boundedX, pt.bottomPct, pt.scale);
      }

      setMovementState(
        frame.phase === 'approach' ? 'approaching_obstacle' : 'interacting'
      );
      setObstacleChoreo(frame);

      if (elapsedMs < durationMs) {
        rafRef.current = requestAnimationFrame(runSequence);
      } else {
        rafRef.current = null;
        setObstacleChoreo(null);
        setStridePhase(0);
        setMovementState('idle');
        if (frame.staysIntactBehind) {
          setClearedObstacleBehind({
            visualType: obs.visualType,
            obstacleId: obs.id,
          });
        }
        onClearObstacleRef.current();
      }
    };

    rafRef.current = requestAnimationFrame(runSequence);
  };

  if (state.scene === 'BATTLE') {
    return (
      <BattleArena
        state={state}
        now={now}
        onActivateBattleAbility={onActivateAbility}
        onFinishBattle={onFinishBattle}
      />
    );
  }

  const isTrailBusy =
    movementState === 'walking' ||
    movementState === 'turning' ||
    movementState === 'approaching_obstacle' ||
    movementState === 'interacting';

  const activeObstacleVisual =
    state.scene === 'OBSTACLE' && state.activeObstacleSlot !== null
      ? loc.obstacles[state.activeObstacleSlot].visualType
      : null;

  const activeEncounterEnemy =
    state.scene === 'ENCOUNTER' || state.scene === 'HIDING'
      ? getActiveEncounterEnemy(state)
      : null;
  const activeEnemyVisual = activeEncounterEnemy?.visualType ?? null;

  const upcomingRaw =
    state.scene === 'JOURNEY' && locProg.nodeCursor < locProg.nodes.length
      ? locProg.nodes[locProg.nodeCursor]
      : null;

  const upcomingEnemy =
    upcomingRaw?.type === 'enemy'
      ? getEnemyForNode(state.currentLocationIndex, upcomingRaw, upcomingRaw.enemySlot)
      : null;

  const upcomingNode: UpcomingTrailNode =
    upcomingRaw?.type === 'obstacle' && upcomingRaw.obstacleSlot !== undefined
      ? {
          type: 'obstacle',
          visualType: loc.obstacles[upcomingRaw.obstacleSlot].visualType,
          obstacleId: loc.obstacles[upcomingRaw.obstacleSlot].id,
        }
      : upcomingEnemy
      ? {
          type: 'enemy',
          visualType: upcomingEnemy.visualType,
        }
      : null;

  const xpReq = getXpRequirementForLevel(state.level);
  const activeSection = getSectionAtGlobalT(state.currentLocationIndex, heroPathT);
  const legSpan = Math.max(0.001, legStopT - persistentPathT);
  const legProgress =
    locProg.nodeCursor >= 8
      ? 1
      : Math.max(0, Math.min(1, (heroPathT - persistentPathT) / legSpan));
  const showUpcomingPreview =
    state.scene === 'JOURNEY' &&
    state.journeyAutoState !== 'not_started' &&
    upcomingRaw?.type === 'enemy' &&
    legProgress >= 0.56;

  const activeOpeningChest = activeChestOpening
    ? state.chests.find((c) => c.id === activeChestOpening.chestId) ?? null
    : null;
  const chestRewardWeapon = getWeaponById(activeOpeningChest?.unlockedWeaponId);

  // Minimal Walking Mode (real-world pocket/outdoor walking view)
  if (state.walkingMinimalMode && state.scene === 'JOURNEY') {
    return (
      <div className="bg-[#111916] text-[#F4EFE4] lg:rounded-2xl overflow-hidden lg:border lg:border-[#E7DEC8]/20 p-5 sm:p-8 flex flex-col justify-between min-h-[calc(100dvh-6.5rem)] lg:min-h-[600px] space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div>
              <p className="text-[11px] text-[#34D399] font-medium">
                Live Walking Mode
              </p>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#F4EFE4] truncate">
                {loc.name} · {activeSection.name}
              </h2>
            </div>
            {topStateIcon && (
              <CharacterStateIcon status={topStateIcon} className="w-8 h-8 shrink-0" />
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setRainOverride(!isRainToggledOn)}
              aria-pressed={isRainToggledOn}
              aria-label="Toggle rain particles"
              className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                isRainToggledOn
                  ? 'bg-sky-700/85 hover:bg-sky-700 border-sky-300/50 text-white'
                  : 'bg-white/10 hover:bg-white/20 border-transparent text-[#F4EFE4]'
              }`}
            >
              <CloudRain className="w-3.5 h-3.5" />
              <span>Rain</span>
            </button>
            <button
              type="button"
              onClick={() => setSnowEnabled((v) => !v)}
              aria-pressed={snowEnabled}
              aria-label="Toggle snow particles"
              className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                snowEnabled
                  ? 'bg-indigo-600/85 hover:bg-indigo-600 border-indigo-200/55 text-white'
                  : 'bg-white/10 hover:bg-white/20 border-transparent text-[#F4EFE4]'
              }`}
            >
              <Snowflake className="w-3.5 h-3.5" />
              <span>Snow</span>
            </button>
            <button
              onClick={onToggleMinimalMode}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-[#F4EFE4] cursor-pointer whitespace-nowrap"
            >
              Exit Walking Mode
            </button>
          </div>
        </div>

        <TrailStageViewport
          locationIndex={state.currentLocationIndex}
          characterId={charId}
          stage={state.growthStage}
          equippedWeaponId={state.equippedWeaponId}
          scene={state.scene}
          movementState="walking"
          heroPathT={heroPathT}
          stridePhase={minimalStridePhase}
          walkCycleRad={minimalWalkCycleRad}
          walkAmplitude={1}
          pace={pace}
          nodeCursor={locProg.nodeCursor}
          nodes={locProg.nodes}
          invisible={charId === 'kaelen' && abilityActive}
          isOutOfStamina={isOutOfStamina}
          atmosphere={atmosphere}
          snowIntensity={snowIntensity}
          heightClassName="flex-1 min-h-[240px] rounded-xl border border-[#E7DEC8]/15"
        />

        <div className="grid grid-cols-3 gap-4 pt-2 border-t border-[#E7DEC8]/15 text-center font-mono tabular-nums">
          <div>
            <div className="text-[11px] text-[#B8B2A4] font-sans">Total Steps</div>
            <div className="text-xl font-bold text-[#F4EFE4]">
              {state.totalSteps.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#B8B2A4] font-sans inline-flex items-center justify-center gap-1">
              <EnergyIcon className="w-3.5 h-3.5" />
              <span>Energy Cells</span>
            </div>
            <div className="text-xl font-bold text-[#34D399]">
              {state.energyCells}/20
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#B8B2A4] font-sans">Next Cell</div>
            <div className="text-xl font-bold text-amber-300">
              {state.energyCells >= 20 ? 'FULL' : `${state.energyStepProgress}/100`}
            </div>
          </div>
        </div>

        <div className="space-y-2.5 text-center">
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                trackerSnapshot.status === 'listening'
                  ? 'bg-[#0D8A5F]/20 border-[#34D399]/40 text-[#34D399]'
                  : trackerSnapshot.status === 'permission_required' ||
                    trackerSnapshot.status === 'permission_denied'
                  ? 'bg-amber-900/40 border-amber-400/40 text-amber-200'
                  : 'bg-white/5 border-[#E7DEC8]/15 text-[#B8B2A4]'
              }`}
            >
              {trackerSnapshot.status === 'listening'
                ? trackerSnapshot.activityState === 'confirming'
                  ? 'Confirming walking cadence...'
                  : trackerSnapshot.activityState === 'rejected_shake'
                  ? 'Irregular burst filtered'
                  : trackerSnapshot.wakeLockActive
                  ? 'Sensor Active · Screen Awake Lock On'
                  : 'Motion Sensor Active'
                : trackerSnapshot.status === 'permission_required'
                ? 'Tap to allow motion tracking'
                : trackerSnapshot.status === 'permission_denied'
                ? 'Motion permission denied'
                : trackerSnapshot.status === 'unsupported'
                ? 'Motion sensor unavailable'
                : 'Tracker Paused'}
            </span>

            {(trackerSnapshot.status === 'permission_required' ||
              trackerSnapshot.status === 'permission_denied' ||
              trackerSnapshot.status === 'idle') && (
              <button
                type="button"
                onClick={onEnablePedometer}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-[#0D8A5F] hover:bg-[#0B7450] text-white text-xs font-semibold cursor-pointer"
              >
                Enable Motion Tracking
              </button>
            )}
          </div>

          <p className="text-xs text-[#B8B2A4] max-w-xl mx-auto leading-relaxed">
            {STEP_TRACKING_GUIDANCE.recommendedPlacement}{' '}
            {trackerSnapshot.sourceMode === 'native_android_bridge'
              ? 'Native step reconciliation is active.'
              : trackerSnapshot.wakeLockActive
              ? 'Keep this screen open in your pocket without pressing the power button—browser sensors pause if manually locked.'
              : 'Exit Walking Mode anytime to engage obstacles, guardians, or relic chests.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-[calc(100dvh-6.5rem)] lg:min-h-[620px] bg-[#111916] text-[#F4EFE4] lg:rounded-2xl lg:border lg:border-[#E7DEC8]/20 overflow-hidden shadow-lg">
      {/* LAYER 1 & LAYER 2: Dominant Full-Screen Fantasy World + Floating RPG HUD */}
      <TrailStageViewport
        locationIndex={state.currentLocationIndex}
        characterId={charId}
        stage={state.growthStage}
        equippedWeaponId={state.equippedWeaponId}
        scene={state.scene}
        movementState={movementState}
        heroPathT={heroPathT}
        stridePhase={stridePhase}
        walkCycleRad={walkCycleRad}
        walkAmplitude={walkAmplitude}
        pace={pace}
        nodeCursor={locProg.nodeCursor}
        nodes={locProg.nodes}
        invisible={charId === 'kaelen' && abilityActive}
        activeObstacleVisual={activeObstacleVisual}
        obstacleChoreo={obstacleChoreo}
        hidingChoreo={hidingChoreo}
        campfireChoreo={campfireChoreo}
        restingWeapon={equippedWeapon ?? null}
        clearedObstacleBehind={clearedObstacleBehind}
        activeEnemyVisual={activeEnemyVisual}
        enemyEntranceChoreo={enemyEntranceChoreo}
        chestOpeningChoreo={chestOpeningChoreo}
        chestRewardWeapon={chestRewardWeapon}
        upcomingNode={upcomingNode}
        dustPuffs={dustPuffs}
        isOutOfStamina={isOutOfStamina}
        showUpcomingPreview={showUpcomingPreview}
        atmosphere={atmosphere}
        snowIntensity={snowIntensity}
        heightClassName="flex-1 min-h-[340px] sm:min-h-[420px] lg:min-h-[450px]"
      >
        {/* Top Atmospheric Scrim & Floating RPG HUD */}
        <div className="absolute top-0 inset-x-0 z-30 px-3.5 pt-3 pb-8 bg-gradient-to-b from-[#0C1310]/85 via-[#0C1310]/45 to-transparent pointer-events-none">
          <div className="flex items-start justify-between gap-3">
            {/* Region Title & Unboxed Trail Breadcrumb */}
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base sm:text-xl font-bold text-[#F4EFE4] drop-shadow-sm truncate">
                  {loc.name}
                </h2>
                {topStateIcon && (
                  <CharacterStateIcon status={topStateIcon} className="w-8 h-8 shrink-0" />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-[#E7DEC8]/90 font-mono tabular-nums">
                <span className="font-sans text-[#34D399] font-medium">
                  {activeSection.name}
                </span>
                <span aria-hidden="true">·</span>
                <span>Trail {Math.min(8, locProg.nodeCursor)}/8</span>
                <span aria-hidden="true">·</span>
                <span className="font-sans">{speedLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-sans text-amber-200/90">
                  {atmosphere.atmosphereLabel}
                </span>
              </div>

              {/* Contextual Live Action Status Whisper */}
              {(movementState === 'walking' ||
                movementState === 'turning' ||
                obstacleChoreo ||
                chestOpeningChoreo ||
                (state.scene === 'RESTING' && campfireChoreo) ||
                (state.scene === 'HIDING' && hidingChoreo) ||
                (charId === 'kaelen' && abilityActive)) && (
                <div className="pt-1">
                  <span
                    className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-md shadow-sm ${
                      movementState === 'walking' || movementState === 'turning'
                        ? 'bg-[#0D8A5F]/90 text-white'
                        : chestOpeningChoreo
                        ? 'bg-[#D97706]/95 text-white'
                        : obstacleChoreo
                        ? 'bg-[#D97706]/90 text-white'
                        : state.scene === 'RESTING'
                        ? 'bg-[#B45309]/90 text-white'
                        : hidingChoreo?.mode === 'discovered'
                        ? 'bg-rose-700/90 text-white'
                        : hidingChoreo && hidingChoreo.suspicionLevel > 0.5
                        ? 'bg-amber-600/90 text-white'
                        : 'bg-[#101815]/85 text-[#E7DEC8]'
                    }`}
                  >
                    {movementState === 'walking' || movementState === 'turning'
                      ? movementState === 'turning'
                        ? 'Following Trail Bend...'
                        : 'Walking Along Trail...'
                      : chestOpeningChoreo
                      ? chestOpeningChoreo.statusLabel
                      : obstacleChoreo
                      ? obstacleChoreo.phaseLabel
                      : state.scene === 'RESTING' && campfireChoreo
                      ? campfireChoreo.statusLabel
                      : state.scene === 'HIDING' && hidingChoreo
                      ? hidingChoreo.statusLabel
                      : `Shadow Veil ${activeLeft}s`}
                  </span>
                </div>
              )}
            </div>

            {/* Compact Translucent RPG Status Plate + Walking Mode Action */}
            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <div className="rpg-glass-hud rounded-xl px-2.5 py-1.5 flex items-center gap-2.5 text-[11px] font-mono tabular-nums text-[#F4EFE4]">
                <span className="font-semibold text-[#F4EFE4]">Lv.{state.level}</span>
                <span
                  data-onboard-target="xp"
                  className={`inline-flex items-center gap-1 text-amber-300 transition-all ${
                    state.onboarding?.introPhase === 'done' &&
                    state.onboarding?.activeHintId === 'xp'
                      ? 'ring-2 ring-amber-400 bg-amber-950/70 px-1.5 py-0.5 rounded-md shadow-[0_0_14px_rgba(245,158,11,0.45)]'
                      : ''
                  }`}
                >
                  <XpIcon className="w-3.5 h-3.5" />
                  <span>{state.level >= 5 ? 'MAX' : `${state.xp}/${xpReq}`}</span>
                </span>
                <span
                  data-onboard-target="stamina"
                  className={`inline-flex items-center gap-1 transition-all ${
                    isOutOfStamina ? 'text-rose-300 font-semibold' : 'text-[#34D399]'
                  } ${
                    state.onboarding?.introPhase === 'done' &&
                    state.onboarding?.activeHintId === 'stamina'
                      ? 'ring-2 ring-sky-400 bg-sky-950/70 px-1.5 py-0.5 rounded-md shadow-[0_0_14px_rgba(56,189,248,0.45)]'
                      : ''
                  }`}
                >
                  <span>Stam {Math.round(state.currentStamina)}%</span>
                </span>
              </div>

              <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setRainOverride(!isRainToggledOn)}
                  aria-pressed={isRainToggledOn}
                  aria-label="Toggle rain particle effect"
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    isRainToggledOn
                      ? 'bg-sky-700/85 hover:bg-sky-700 border-sky-300/50 text-white shadow-sm'
                      : 'bg-[#101815]/75 hover:bg-[#101815]/95 border-[#E7DEC8]/20 text-[#E7DEC8]'
                  }`}
                >
                  <CloudRain className="w-3.5 h-3.5" />
                  <span>Rain</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSnowEnabled((v) => !v)}
                  aria-pressed={snowEnabled}
                  aria-label="Toggle snow particle effect"
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    snowEnabled
                      ? 'bg-indigo-600/85 hover:bg-indigo-600 border-indigo-200/55 text-white shadow-sm'
                      : 'bg-[#101815]/75 hover:bg-[#101815]/95 border-[#E7DEC8]/20 text-[#E7DEC8]'
                  }`}
                >
                  <Snowflake className="w-3.5 h-3.5" />
                  <span>Snow</span>
                </button>
                {state.scene === 'JOURNEY' && (
                  <button
                    type="button"
                    onClick={onToggleMinimalMode}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#101815]/75 hover:bg-[#101815]/95 border border-[#E7DEC8]/20 text-[11px] font-medium text-[#E7DEC8] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    Walking Mode
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* In-Game RPG Dialogue Overlay Slot (portaled from EncounterFlowPanel during dialogue) */}
        <div
          ref={setDialogueOverlayEl}
          className="absolute inset-x-0 bottom-0 z-30 pointer-events-none"
        />
      </TrailStageViewport>

      {/* LAYER 3: Contextual Adventure Interface Dock */}
      <div className="shrink-0 bg-[#111916] border-t border-[#E7DEC8]/15 px-4 py-3.5 sm:px-6 sm:py-4 space-y-3">
        {/* Quiet Chronicle Notification */}
        {state.lastEventMessage && (
          <p className="text-xs text-[#D8D2C5] leading-snug border-b border-[#E7DEC8]/10 pb-2">
            {state.lastEventMessage}
          </p>
        )}

        {/* Active Chest Opening Reveal Dock Strip */}
        {activeChestOpening && chestOpeningChoreo && (
          <div className="rounded-xl bg-amber-950/60 border border-amber-500/35 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {chestRewardWeapon && (
                <div className="w-10 h-10 rounded-lg bg-[#101815]/80 border border-amber-400/35 flex items-center justify-center shrink-0">
                  <WeaponIcon
                    visualType={chestRewardWeapon.visualType}
                    className="w-8 h-8"
                  />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-amber-300">
                  {chestOpeningChoreo.statusLabel}
                </p>
                <p className="font-display text-sm font-bold text-[#F4EFE4] truncate">
                  {chestRewardWeapon
                    ? `${chestRewardWeapon.name} (+${chestRewardWeapon.power} Power · ${chestRewardWeapon.rarity})`
                    : 'Unsealing Relic Chest...'}
                </p>
              </div>
            </div>
            <span className="font-mono text-[11px] text-[#34D399] shrink-0">
              Bag Updated
            </span>
          </div>
        )}

        {/* SCENE: JOURNEY */}
        {state.scene === 'JOURNEY' && !activeChestOpening && (
          <div className="space-y-3">
            {levelStatus.blockingReason && (
              <div className="px-3 py-2 rounded-xl bg-amber-950/60 border border-amber-500/35 text-xs text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{levelStatus.blockingReason}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <div className="font-display text-sm font-bold text-[#F4EFE4]">
                  {loc.questTitle}
                </div>
                <p className="text-xs text-[#B8B2A4]">
                  {locProg.nodeCursor < 8
                    ? `Obstacles ${locProg.obstaclesCleared}/5 · Guardians ${locProg.enemiesDefeated}/3 · ${staminaCost} Stamina per leg`
                    : state.level < 5
                    ? `${loc.name} cleared — earn ${
                        levelStatus.xpRequired - state.xp
                      } more XP walking to reach Level ${state.level + 1}.`
                    : 'All four Waystone Lanterns restored!'}
                </p>
              </div>

              {equippedWeapon && (
                <div className="flex items-center gap-2 text-xs text-[#E7DEC8] shrink-0">
                  <WeaponIcon visualType={equippedWeapon.visualType} className="w-6 h-6" />
                  <span className="font-medium">{equippedWeapon.name}</span>
                  <span className="font-mono text-[#34D399] tabular-nums">
                    +{equippedWeapon.power}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(() => {
                const isClearedWait = locProg.nodeCursor >= 8;
                const isAutoActive = state.journeyAutoState === 'active';
                const isPaused = state.journeyAutoState === 'paused';

                const handlePrimaryJourneyAction = () => {
                  if (isClearedWait) {
                    onAdvanceTrail();
                    return;
                  }
                  if (state.currentStamina < staminaCost) {
                    onStartRest();
                    return;
                  }
                  if (state.journeyAutoState === 'not_started') {
                    onJoinTrail();
                  } else if (isAutoActive) {
                    onPauseJourney();
                  } else {
                    onResumeJourney();
                  }
                };

                return (
                  <button
                    onClick={handlePrimaryJourneyAction}
                    disabled={isClearedWait && state.level >= 5}
                    className={`min-h-[48px] px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:bg-white/10 disabled:text-[#8E897E] ${
                      isAutoActive && !isClearedWait && state.currentStamina >= staminaCost
                        ? 'bg-[#D97706] hover:bg-[#B45309] text-white'
                        : 'bg-[#0D8A5F] hover:bg-[#0B7450] text-white'
                    }`}
                  >
                    {isClearedWait ? (
                      <>
                        <span>
                          {state.level >= 5
                            ? 'All Realms Restored'
                            : 'Trail Cleared (Walk for XP)'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    ) : state.currentStamina < staminaCost ? (
                      <>
                        <Flame className="w-4 h-4" />
                        <span>Exhausted — Enter Camp to Rest</span>
                      </>
                    ) : isAutoActive ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Pause Journey</span>
                      </>
                    ) : isPaused ? (
                      <>
                        <Play className="w-4 h-4" />
                        <span>Resume Journey</span>
                      </>
                    ) : (
                      <>
                        <ArrowRight className="w-4 h-4" />
                        <span>Join the Trail</span>
                      </>
                    )}
                  </button>
                );
              })()}

              <button
                onClick={onStartRest}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-[#E7DEC8]/15 text-[#F4EFE4] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Flame className="w-4 h-4 text-amber-400" />
                <span>Rest at Campfire ({Math.round(state.currentStamina)}/100)</span>
              </button>
            </div>

            {/* Kaelen Trail Stealth & Bypassed Patrol Controls */}
            {((charDef.ability.category === 'journey' && locProg.nodeCursor < 8) ||
              (locProg.bypassedEnemyNodeIndices ?? []).length > 0) && (
              <div className="flex flex-wrap items-center gap-2.5">
                {charDef.ability.category === 'journey' &&
                  locProg.nodeCursor < 8 &&
                  (() => {
                    const cooldownLeft = state.abilityCooldownUntil
                      ? Math.max(0, Math.ceil((state.abilityCooldownUntil - now) / 1000))
                      : 0;
                    const onCooldown = cooldownLeft > 0;
                    const highlightVeil =
                      state.onboarding?.introPhase === 'done' &&
                      state.onboarding?.activeHintId === 'shadow_veil';
                    return (
                      <button
                        type="button"
                        disabled={onCooldown || abilityActive}
                        onClick={onActivateAbility}
                        className={`flex-1 min-w-[210px] min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
                          abilityActive
                            ? 'bg-indigo-700/85 border border-indigo-300/60 text-indigo-100 cursor-default shadow-[0_0_16px_rgba(99,102,241,0.35)]'
                            : onCooldown
                            ? 'bg-white/5 border border-[#E7DEC8]/10 text-[#8E897E] cursor-not-allowed'
                            : 'bg-indigo-900/80 hover:bg-indigo-800 border border-indigo-400/40 text-indigo-100 cursor-pointer'
                        } ${highlightVeil ? 'ring-2 ring-[#F59E0B] shadow-[0_0_18px_rgba(245,158,11,0.45)]' : ''}`}
                      >
                        <Wind className="w-4 h-4 shrink-0" />
                        <span>
                          {abilityActive
                            ? `Shadow Veil · Stealth Active (${activeLeft}s)`
                            : onCooldown
                            ? `Shadow Veil (${cooldownLeft}s Cooldown)`
                            : 'Activate Shadow Veil (15s Stealth)'}
                        </span>
                      </button>
                    );
                  })()}

                {(locProg.bypassedEnemyNodeIndices ?? []).length > 0 &&
                  onEngageBypassedEnemy && (
                    <button
                      type="button"
                      onClick={() => onEngageBypassedEnemy()}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-950/60 hover:bg-amber-950/85 border border-amber-400/35 text-amber-200 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Swords className="w-4 h-4 shrink-0" />
                      <span>
                        Confront Skipped Patrol (
                        {(locProg.bypassedEnemyNodeIndices ?? []).length})
                      </span>
                    </button>
                  )}
              </div>
            )}
          </div>
        )}

        {/* SCENE: OBSTACLE (Strictly Player-Initiated) */}
        {state.scene === 'OBSTACLE' && state.activeObstacleSlot !== null && (
          <div className="space-y-3">
            {(() => {
              const obs = loc.obstacles[state.activeObstacleSlot];
              return (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold text-[#34D399]">
                        Path Blocked
                      </p>
                      <h3 className="font-display text-lg sm:text-xl font-bold text-[#F4EFE4]">
                        {obs.name}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#C7C0B0] mt-0.5">
                        {obs.description}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-300 tabular-nums shrink-0">
                      <XpIcon className="w-4 h-4" />
                      <span>+{obs.xpReward} XP</span>
                    </span>
                  </div>
                  <button
                    onClick={startActiveObstacleChoreography}
                    disabled={isTrailBusy}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0D8A5F] hover:bg-[#0B7450] disabled:bg-white/10 disabled:text-[#8E897E] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>
                      {isTrailBusy && obstacleChoreo
                        ? obstacleChoreo.phaseLabel
                        : `${obs.actionLabel} (+${obs.xpReward} XP)`}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              );
            })()}
          </div>
        )}

        {/* SCENE: ENCOUNTER CONFRONTATION & DECISION */}
        {state.scene === 'ENCOUNTER' && state.activeEncounterEnemySlot !== null && (
          <EncounterFlowPanel
            state={state}
            now={now}
            enemy={
              activeEncounterEnemy ?? loc.enemies[state.activeEncounterEnemySlot - 1]
            }
            enemySlot={state.activeEncounterEnemySlot}
            entranceSettled={
              isRepeatEncounterView || Boolean(enemyEntranceChoreo?.settled)
            }
            isRepeatEncounter={isRepeatEncounterView}
            encounterKey={buildEncounterDialogueKey(state)}
            onMarkDialogueSeen={(key) => onMarkEncounterSeen?.(key)}
            onStartBattle={onStartBattle}
            onRetreat={onRetreat}
            onActivateAbility={onActivateAbility}
            onBypassWithShadowVeil={onBypassWithShadowVeil}
            onDecisionPhaseChange={onEncounterDecisionPhaseChange}
            dialogueOverlayTarget={dialogueOverlayEl}
          />
        )}

        {/* SCENE: HIDING */}
        {state.scene === 'HIDING' && state.hidingState && (
          <div className="space-y-3">
            {(() => {
              const h = state.hidingState;
              const analysis = getHidingShortfallAnalysis(state);
              const remainingSec = Math.max(0, h.maxDurationSec - h.elapsedSec);
              const canEmerge = h.detected || h.elapsedSec >= h.minConcealmentSec;

              return (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold text-amber-300">
                        {h.detected ? 'Detected!' : 'Concealed in Cover'}
                      </p>
                      <h3 className="font-display text-lg sm:text-xl font-bold text-[#F4EFE4]">
                        {h.detected
                          ? 'Enemy Found Your Hiding Spot!'
                          : 'Hiding & Scavenging Energy'}
                      </h3>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-lg font-bold text-[#F4EFE4]">
                        {remainingSec}s
                      </div>
                      <div className="text-[11px] text-[#B8B2A4]">until detection</div>
                    </div>
                  </div>

                  <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${
                        remainingSec <= 15 ? 'bg-rose-500' : 'bg-[#D97706]'
                      }`}
                      style={{ width: `${(h.elapsedSec / h.maxDurationSec) * 100}%` }}
                    />
                  </div>

                  <div
                    className={`px-3 py-2 rounded-xl border text-xs space-y-0.5 ${
                      h.recoveryDisabled || !analysis.isRecoverable
                        ? 'bg-rose-950/60 border-rose-500/35 text-rose-200'
                        : analysis.shortfall === 0
                        ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-200'
                        : 'bg-amber-950/60 border-amber-500/35 text-amber-200'
                    }`}
                  >
                    <div className="font-semibold">
                      {h.recoveryDisabled
                        ? 'No further Energy Cells can be recovered in this encounter.'
                        : analysis.shortfall === 0
                        ? `Energy Threshold Met (${state.energyCells}/${analysis.requiredCells} Cells)! Ready to emerge.`
                        : analysis.isRecoverable
                        ? `Need ${analysis.shortfall} more Cell(s) — up to ${analysis.maxRecoverableInWindow} recoverable in cover (+1 Cell / 20s).`
                        : `Need ${analysis.shortfall} more Cell(s), max ${analysis.maxRecoverableInWindow} recoverable in hiding.`}
                    </div>
                    <div className="text-[11px] opacity-85 font-mono tabular-nums">
                      Recovered: +{h.cellsRecovered} Cell(s) · Min lock:{' '}
                      {Math.min(h.elapsedSec, h.minConcealmentSec)}/{h.minConcealmentSec}s
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      if (!canEmerge) return;
                      if (h.detected) {
                        if (!emergeCompletedRef.current) {
                          emergeCompletedRef.current = true;
                          onEmergeFromHiding();
                        }
                        return;
                      }
                      if (hidingOutcomeMode === 'active_search') {
                        hidingOutcomeStartedAtRef.current = performance.now();
                        setHidingOutcomeMode('escaping');
                      }
                    }}
                    disabled={!canEmerge || hidingOutcomeMode === 'escaping'}
                    className={`w-full min-h-[48px] px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      h.detected
                        ? 'bg-rose-700 hover:bg-rose-800 text-white'
                        : hidingOutcomeMode === 'escaping'
                        ? 'bg-emerald-700 text-white cursor-wait'
                        : canEmerge
                        ? 'bg-[#0D8A5F] hover:bg-[#0B7450] text-white'
                        : 'bg-white/10 text-[#8E897E] cursor-not-allowed'
                    }`}
                  >
                    <Swords className="w-4 h-4" />
                    <span>
                      {h.detected
                        ? 'Defend Yourself (Forced Battle)'
                        : hidingOutcomeMode === 'escaping'
                        ? 'Coast Clearing — Emerging Safely...'
                        : !canEmerge
                        ? `Stay Hidden (${h.minConcealmentSec - h.elapsedSec}s before emerging)`
                        : 'Emerge & Confront Enemy'}
                    </span>
                  </button>
                </>
              );
            })()}
          </div>
        )}

        {/* SCENE: RESTING */}
        {state.scene === 'RESTING' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-amber-300">Trail Campfire</p>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#F4EFE4]">
                  Resting &amp; Stamina Recovery
                </h3>
              </div>
              <span className="font-mono text-base font-bold tabular-nums text-[#34D399]">
                {Math.round(state.currentStamina)}/100
              </span>
            </div>

            <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#34D399] transition-all duration-500"
                style={{ width: `${state.currentStamina}%` }}
              />
            </div>

            <p className="text-xs text-[#C7C0B0]">
              Replenishes <strong className="text-[#F4EFE4]">+5 Stamina/sec</strong>{' '}
              automatically while steps keep recording. Or spend Energy Cells:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={() => onRestWithCells(1)}
                disabled={
                  campfireMode === 'waking' ||
                  state.energyCells < 1 ||
                  state.currentStamina >= 100
                }
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-45 text-xs font-semibold text-[#F4EFE4] flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                <EnergyIcon className="w-4 h-4" />
                <span>Spend 1 Cell (+50 Stamina)</span>
              </button>
              <button
                onClick={() => onRestWithCells(2)}
                disabled={
                  campfireMode === 'waking' ||
                  state.energyCells < 2 ||
                  state.currentStamina >= 100
                }
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-45 text-xs font-semibold text-[#F4EFE4] flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                <EnergyIcon className="w-4 h-4" />
                <span>Spend 2 Cells (Full 100)</span>
              </button>
            </div>

            <button
              onClick={triggerCampfireWakeUp}
              disabled={campfireMode === 'waking' || state.currentStamina < staminaCost}
              className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0D8A5F] hover:bg-[#0B7450] disabled:bg-white/10 disabled:text-[#8E897E] text-white font-semibold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {campfireMode === 'waking'
                ? 'Waking Up & Retrieving Weapon...'
                : state.currentStamina < staminaCost
                ? `Recovering... Need ${staminaCost} Stamina to Resume`
                : state.journeyAutoState === 'active'
                ? 'Wake Up & Resume Journey'
                : 'Wake Up & Leave Camp'}
            </button>
          </div>
        )}

        {/* SCENE: CHEST DISCOVERY */}
        {state.scene === 'CHEST_DISCOVERY' && state.pendingChestId && (
          <div className="space-y-3">
            {(() => {
              const canAfford =
                state.energyCells >= GAME_CONSTANTS.CHEST_UNLOCK_COST;
              return (
                <>
                  <div>
                    <p className="text-[11px] font-semibold text-amber-300">
                      Relic Discovery · Special Locked Chest
                    </p>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-[#F4EFE4]">
                      Sealed {loc.name} Chest
                    </h3>
                    <p className="text-xs sm:text-sm text-[#C7C0B0] mt-0.5">
                      Contains a permanent Special Weapon scaled for Tier {loc.levelNumber}.
                      Unlocking costs 4 Energy Cells (You have {state.energyCells}/20).
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      onClick={() => {
                        if (!canAfford || !state.pendingChestId || activeChestOpening) return;
                        const chestId = state.pendingChestId;
                        setActiveChestOpening({
                          chestId,
                          startedAtMs: performance.now(),
                        });
                        onUnlockChest(chestId);
                      }}
                      disabled={!canAfford || activeChestOpening !== null}
                      className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:bg-white/10 disabled:text-[#8E897E] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Unlock className="w-4 h-4" />
                      <span>
                        {canAfford
                          ? 'Unlock Now (-4 Energy Cells)'
                          : 'Need 4 Energy Cells'}
                      </span>
                    </button>

                    <button
                      onClick={onStoreChest}
                      disabled={activeChestOpening !== null}
                      className="min-h-[48px] px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-[#E7DEC8]/15 text-[#F4EFE4] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Lock className="w-4 h-4" />
                      <span>Store Locked Chest in Bag</span>
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* SCENE: JOURNEY COMPLETE */}
        {state.scene === 'JOURNEY_COMPLETE' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[#34D399] text-xs font-semibold">
              <XpIcon className="w-4 h-4" />
              <span>All Four Realms Restored · Level 5 Paragon</span>
            </div>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F4EFE4]">
              {charDef.name} Stands Triumphant at Starfall Summit!
            </h3>
            <p className="text-xs sm:text-sm text-[#C7C0B0]">
              You walked {state.totalSteps.toLocaleString()} steps, collected{' '}
              {state.ownedWeaponIds.length} weapons, and awakened all four Waystone
              Lanterns.
            </p>
            <button
              onClick={onResetGame}
              className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0D8A5F] hover:bg-[#0B7450] text-white font-semibold text-sm cursor-pointer"
            >
              Start a New Expedition
            </button>
          </div>
        )}

        {/* Subtle Real-World Step, Tracker Status & Energy Progress Sliver */}
        <div
          data-onboard-target="steps"
          className={`pt-2.5 border-t border-[#E7DEC8]/10 space-y-2 text-[11px] text-[#B8B2A4] transition-all ${
            state.onboarding?.introPhase === 'walking_power'
              ? 'ring-2 ring-[#F59E0B] bg-amber-950/35 rounded-xl px-2.5 py-2 shadow-[0_0_16px_rgba(245,158,11,0.3)]'
              : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5 font-mono tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Footprints className="w-3.5 h-3.5 text-[#34D399]" />
                <span>{state.totalSteps.toLocaleString()} steps</span>
              </span>

              {trackerSnapshot.status === 'permission_required' ||
              trackerSnapshot.status === 'permission_denied' ? (
                <button
                  type="button"
                  onClick={onEnablePedometer}
                  className="font-sans px-2 py-0.5 rounded-md bg-[#0D8A5F] hover:bg-[#0B7450] text-white text-[11px] font-semibold cursor-pointer"
                >
                  {trackerSnapshot.status === 'permission_denied'
                    ? 'Retry Motion Permission'
                    : 'Enable Step Sensor'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowTrackingGuide((v) => !v)}
                  className="font-sans inline-flex items-center gap-1.5 text-[11px] text-[#D8D2C5] hover:text-white cursor-pointer"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      trackerSnapshot.status === 'listening'
                        ? trackerSnapshot.activityState === 'rejected_shake'
                          ? 'bg-amber-400'
                          : 'bg-[#34D399]'
                        : trackerSnapshot.status === 'paused_background'
                        ? 'bg-amber-400'
                        : 'bg-[#8E897E]'
                    }`}
                  />
                  <span>
                    {trackerSnapshot.status === 'listening'
                      ? trackerSnapshot.activityState === 'confirming'
                        ? 'Confirming stride…'
                        : trackerSnapshot.activityState === 'rejected_shake'
                        ? 'Shake filtered'
                        : trackerSnapshot.sourceMode === 'native_android_bridge'
                        ? 'Step Sensor Live'
                        : 'Motion Active'
                      : trackerSnapshot.status === 'paused_background'
                      ? 'Paused in background'
                      : trackerSnapshot.status === 'unsupported'
                      ? 'Web Desktop'
                      : 'Tracker Idle'}
                  </span>
                  <span className="underline decoration-[#E7DEC8]/35 underline-offset-2 text-[#B8B2A4]">
                    {showTrackingGuide ? 'Hide Tip' : 'Carry Tip'}
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-4 font-mono tabular-nums">
              <span className="inline-flex items-center gap-1">
                <EnergyIcon className="w-3.5 h-3.5" />
                <span>
                  Next Cell:{' '}
                  {state.energyCells >= 20 ? 'FULL' : `${state.energyStepProgress}/100`}
                </span>
              </span>
              <span className="inline-flex items-center gap-1">
                <XpIcon className="w-3.5 h-3.5" />
                <span>Next XP: {state.xpStepProgress}/50</span>
              </span>
            </div>
          </div>

          {showTrackingGuide && (
            <div className="rounded-xl bg-white/5 border border-[#E7DEC8]/15 px-3 py-2.5 space-y-1 text-[11px] text-[#D8D2C5] leading-relaxed">
              <p>
                <strong className="text-[#F4EFE4]">Best Carrying Position:</strong>{' '}
                {STEP_TRACKING_GUIDANCE.recommendedPlacement}
              </p>
              <p className="text-[#B8B2A4]">
                {STEP_TRACKING_GUIDANCE.alternatePlacements}{' '}
                {STEP_TRACKING_GUIDANCE.accuracyDisclaimer}
              </p>
              <p className="text-[#B8B2A4]">
                {trackerSnapshot.sourceMode === 'native_android_bridge'
                  ? 'Native Android foreground step tracking & background reconciliation are active.'
                  : STEP_TRACKING_GUIDANCE.androidBackgroundNote}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
