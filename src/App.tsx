import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ALL_WEAPONS,
  CAMP_PROP_IMAGES,
  CHARACTERS,
  CHEST_SPRITE_IMAGES,
  ENEMY_SPRITE_IMAGES,
  HIDING_COVER_IMAGES,
  KAELEN_STAGE_IMAGES,
  LOCATIONS,
  OBSTACLE_SPRITE_IMAGES,
  STATUS_ICON_IMAGES,
  UI_ICON_IMAGES,
  getWeaponById,
} from './data/gameData';
import { audioFx } from './systems/audioFx';
import {
  acknowledgeLevelUp,
  activateSpecialAbility,
  advanceOnboardingIntro,
  advanceTrail,
  bypassEncounterWithShadowVeil,
  clearActiveObstacle,
  createInitialState,
  dismissOnboardingHint,
  emergeFromHiding,
  engageBypassedEnemy,
  equipWeapon,
  getEffectivePower,
  getLevelUpStatus,
  getTravelSpeedLabel,
  initiateRetreat,
  joinTrail,
  leaveResting,
  markEncounterDialogueSeen,
  pauseJourney,
  recordSteps,
  replayOnboardingIntro,
  resolveBattle,
  restWithEnergyCells,
  resumeJourney,
  selectCharacter,
  setWeatherPreviewMode,
  showOnboardingHint,
  skipOnboardingIntro,
  startBattle,
  startResting,
  storeChestForLater,
  tickHiding,
  tickResting,
  unlockChest,
} from './systems/gameEngine';
import {
  clearSavedGameState,
  loadGameState,
  saveGameState,
} from './systems/persistence';
import {
  StepTrackerSnapshot,
  createStepTrackerController,
} from './systems/stepTracker';
import {
  CharacterId,
  GameState,
  NavTab,
  OnboardingHintId,
  StepSource,
} from './types/game';
import { CharacterArt } from './components/art/CharacterArt';
import { EnergyIcon, XpIcon } from './components/art/ResourceIcons';
import { preloadSprites } from './components/art/TransparentSprite';
import { BottomNav, TopHud } from './components/layout/GameChrome';
import { EvolutionModal } from './components/screens/EvolutionModal';
import { GameGuideModal } from './components/screens/GameGuideModal';
import { HeroProfileView } from './components/screens/HeroProfileView';
import {
  CharacterSelectScreen,
  StoryIntroScreen,
  TitleScreen,
} from './components/screens/IntroAndSelect';
import { InventoryView } from './components/screens/InventoryView';
import { JourneyStage } from './components/screens/JourneyStage';
import { OnboardingOverlay } from './components/screens/OnboardingOverlay';
import { QuestsAndTestingView } from './components/screens/QuestsAndTestingView';

export default function App() {
  const [{ state: initialLoadedState, hasSavedRun }] = useState(() =>
    loadGameState()
  );
  const [state, setState] = useState<GameState>(initialLoadedState);
  const [savedRunAvailable, setSavedRunAvailable] = useState(hasSavedRun);
  const [now, setNow] = useState(() => Date.now());
  const [trackerSnapshot, setTrackerSnapshot] = useState<StepTrackerSnapshot>({
    status: 'idle',
    sourceMode: 'unavailable',
    activityState: 'idle',
    pendingConfirmSteps: 0,
    cadenceSpm: 0,
    rejectedShakeBursts: 0,
    lastRejectionReason: null,
    wakeLockActive: false,
    lastRecoveredSteps: 0,
    lastSyncAtMs: null,
    autoEnabled: true,
    rebootDetectedOnLastSync: false,
  });
  const [autoSimRunning, setAutoSimRunning] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [encounterDecisionReady, setEncounterDecisionReady] = useState(false);

  // Preload transparent sprite cutouts for Kaelen stages, weapons, enemies, obstacles, cover & camp props
  useEffect(() => {
    preloadSprites([
      ...Object.values(KAELEN_STAGE_IMAGES),
      ...ALL_WEAPONS.map((w) => w.imageSrc),
      ...Object.values(ENEMY_SPRITE_IMAGES),
      OBSTACLE_SPRITE_IMAGES.log,
      OBSTACLE_SPRITE_IMAGES.rock,
      { src: OBSTACLE_SPRITE_IMAGES.vine, clearInnerWhite: true },
      ...Object.values(CHEST_SPRITE_IMAGES),
      ...Object.values(STATUS_ICON_IMAGES),
      ...Object.values(UI_ICON_IMAGES),
      HIDING_COVER_IMAGES.cavern_outcrop,
      HIDING_COVER_IMAGES.sandstone_ruin,
      HIDING_COVER_IMAGES.celestial_ruin,
      { src: CAMP_PROP_IMAGES.chair, clearInnerWhite: true },
      CAMP_PROP_IMAGES.campfire,
    ]);
  }, []);

  // Persist state transitions without blocking rapid step ticks:
  // Critical state transitions save immediately; high-frequency step progress debounces cleanly
  // and always flushes on page hide / visibility hidden / unmount.
  const latestStateRef = useRef<GameState>(state);
  latestStateRef.current = state;
  const lastCriticalSignatureRef = useRef<string>('');
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const locNodeCursor =
      state.locationProgress[state.currentLocationIndex]?.nodeCursor ?? 0;
    const bypassedCount =
      state.locationProgress[state.currentLocationIndex]?.bypassedEnemyNodeIndices
        ?.length ?? 0;
    const onboardingSig = `${state.onboarding?.introPhase ?? 'done'}|${
      state.onboarding?.seenHints.length ?? 0
    }|${state.onboarding?.activeHintId ?? ''}`;
    const criticalSig = `${state.started}|${state.scene}|${state.level}|${state.energyCells}|${state.xp}|${state.currentLocationIndex}|${locNodeCursor}|${bypassedCount}|${state.journeyAutoState}|${state.equippedWeaponId}|${state.ownedWeaponIds.length}|${state.chests.length}|${state.walkingMinimalMode}|${onboardingSig}`;
    const criticalChanged = criticalSig !== lastCriticalSignatureRef.current;
    lastCriticalSignatureRef.current = criticalSig;

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    if (criticalChanged) {
      saveGameState(state);
    } else {
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        saveGameState(latestStateRef.current);
      }, 350);
    }
  }, [state]);

  useEffect(() => {
    const flushNow = () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      saveGameState(latestStateRef.current);
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', flushNow);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', flushNow);
      flushNow();
    };
  }, []);

  const handleSteps = useCallback((deltaSteps: number, source: StepSource) => {
    setState((prev) => {
      if (!prev.started || !prev.selectedCharacterId) return prev;
      const beforeCells = prev.energyCells;
      const beforeLevel = prev.level;
      const next = recordSteps(prev, deltaSteps, source);
      if (next.energyCells > beforeCells) {
        audioFx.cellEarned(prev.soundEnabled);
      } else {
        audioFx.step(prev.soundEnabled);
      }
      if (next.level > beforeLevel) {
        audioFx.levelUp(prev.soundEnabled);
      }
      return next;
    });
  }, []);

  // Singleton decoupled step-tracking controller (lives independently of tabs & JourneyStage)
  const trackerRef = useRef<ReturnType<typeof createStepTrackerController> | null>(
    null
  );
  useEffect(() => {
    const controller = createStepTrackerController({
      onCommitSteps: (count, source) => {
        handleSteps(count, source);
      },
      onSnapshot: (snap) => {
        setTrackerSnapshot(snap);
      },
    });
    trackerRef.current = controller;
    setTrackerSnapshot(controller.getSnapshot());
    return () => {
      controller.dispose();
      trackerRef.current = null;
    };
  }, [handleSteps]);

  // Automatically initialize live step tracking as soon as the expedition is active
  const autoInitAttemptedRef = useRef(false);
  useEffect(() => {
    if (state.started && state.selectedCharacterId && !autoInitAttemptedRef.current) {
      autoInitAttemptedRef.current = true;
      void trackerRef.current?.autoInitialize();
    } else if (!state.started) {
      autoInitAttemptedRef.current = false;
    }
  }, [state.started, state.selectedCharacterId]);

  // Acquire Screen Wake Lock during Walking Mode so pocket walks don't auto-sleep browser sensors
  useEffect(() => {
    const shouldKeepAwake =
      Boolean(state.started && state.selectedCharacterId) &&
      state.walkingMinimalMode &&
      state.scene === 'JOURNEY';
    trackerRef.current?.setWakeLockEnabled(shouldKeepAwake);
  }, [state.started, state.selectedCharacterId, state.walkingMinimalMode, state.scene]);

  // 1-second tick for Hiding, Time-Based Resting, Cooldowns, and optional QA Auto-Walk
  useEffect(() => {
    const id = window.setInterval(() => {
      const currentNow = Date.now();
      setNow(currentNow);
      setState((prev) => {
        let next = prev;
        if (next.scene === 'HIDING') {
          next = tickHiding(next, currentNow);
        } else if (next.scene === 'RESTING') {
          next = tickResting(next, currentNow);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!autoSimRunning) return;
    const id = window.setInterval(() => {
      handleSteps(25, 'simulation');
    }, 1000);
    return () => window.clearInterval(id);
  }, [autoSimRunning, handleSteps]);

  // Reset decision phase readiness whenever leaving ENCOUNTER
  useEffect(() => {
    if (state.scene !== 'ENCOUNTER') {
      setEncounterDecisionReady(false);
    }
  }, [state.scene]);

  // Strict one-at-a-time contextual first-time onboarding hint dispatcher
  useEffect(() => {
    if (
      !state.started ||
      !state.selectedCharacterId ||
      state.activeTab !== 'trail' ||
      state.pendingLevelUp ||
      isGuideOpen
    ) {
      return;
    }
    const ob = state.onboarding;
    if (!ob || ob.introPhase !== 'done' || ob.activeHintId !== null) {
      return;
    }

    const seen = ob.seenHints;
    let candidate: OnboardingHintId | null = null;
    const locProg = state.locationProgress[state.currentLocationIndex];

    if (state.scene === 'OBSTACLE' && !seen.includes('obstacle')) {
      candidate = 'obstacle';
    } else if (
      state.scene === 'ENCOUNTER' &&
      encounterDecisionReady &&
      !seen.includes('battle')
    ) {
      candidate = 'battle';
    } else if (
      (state.scene === 'RESTING' || state.currentStamina <= 84) &&
      !seen.includes('stamina')
    ) {
      candidate = 'stamina';
    } else if (
      state.scene === 'JOURNEY' &&
      state.energyCells >= 1 &&
      !seen.includes('energy_cells')
    ) {
      candidate = 'energy_cells';
    } else if (state.scene === 'JOURNEY' && state.xp > 0 && !seen.includes('xp')) {
      candidate = 'xp';
    } else if (
      state.scene === 'JOURNEY' &&
      state.selectedCharacterId === 'kaelen' &&
      (!state.abilityCooldownUntil || now >= state.abilityCooldownUntil) &&
      ((locProg?.nodeCursor ?? 0) >= 1 || state.energyCells >= 1) &&
      !seen.includes('shadow_veil')
    ) {
      candidate = 'shadow_veil';
    }

    if (candidate) {
      const hintToShow = candidate;
      setState((prev) => showOnboardingHint(prev, hintToShow));
    }
  }, [
    state.started,
    state.selectedCharacterId,
    state.activeTab,
    state.pendingLevelUp,
    state.onboarding,
    state.scene,
    state.currentStamina,
    state.energyCells,
    state.xp,
    state.currentLocationIndex,
    state.locationProgress,
    state.abilityCooldownUntil,
    encounterDecisionReady,
    isGuideOpen,
    now,
  ]);

  const handleTogglePedometer = async () => {
    if (!trackerRef.current) return;
    if (trackerSnapshot.status === 'listening') {
      trackerRef.current.stop(true);
    } else {
      await trackerRef.current.start();
    }
  };

  const handleEnablePedometer = async () => {
    if (!trackerRef.current) return;
    await trackerRef.current.start();
  };

  const handleResetGame = () => {
    trackerRef.current?.stop(false);
    trackerRef.current?.resetCheckpoint();
    autoInitAttemptedRef.current = false;
    setAutoSimRunning(false);
    const fresh = clearSavedGameState();
    setSavedRunAvailable(false);
    setState(fresh);
  };

  // Pre-game screens (Title, Story Intro, Character Select)
  if (state.scene === 'TITLE') {
    return (
      <TitleScreen
        hasSavedRun={savedRunAvailable}
        savedState={state}
        onContinue={() =>
          setState((prev) => ({
            ...prev,
            scene: prev.selectedCharacterId ? 'JOURNEY' : 'CHARACTER_SELECT',
          }))
        }
        onNewExpedition={() => {
          const fresh = createInitialState();
          setSavedRunAvailable(false);
          setState({ ...fresh, scene: 'STORY_INTRO' });
        }}
        onSkipToSelect={() => {
          const fresh = createInitialState();
          setSavedRunAvailable(false);
          setState({ ...fresh, scene: 'CHARACTER_SELECT' });
        }}
      />
    );
  }

  if (state.scene === 'STORY_INTRO') {
    return (
      <StoryIntroScreen
        onComplete={() =>
          setState((prev) => ({ ...prev, scene: 'CHARACTER_SELECT' }))
        }
        onSkip={() =>
          setState((prev) => ({ ...prev, scene: 'CHARACTER_SELECT' }))
        }
      />
    );
  }

  if (state.scene === 'CHARACTER_SELECT' || !state.selectedCharacterId) {
    return (
      <CharacterSelectScreen
        onSelect={(id: CharacterId) => {
          setSavedRunAvailable(true);
          setState((prev) => selectCharacter(prev, id));
        }}
        onBack={() => setState((prev) => ({ ...prev, scene: 'TITLE' }))}
      />
    );
  }

  const charDef = CHARACTERS[state.selectedCharacterId];
  const loc = LOCATIONS[state.currentLocationIndex];
  const levelStatus = getLevelUpStatus(state);
  const lockedChestsCount = state.chests.filter((c) => !c.unlocked).length;
  const equippedWeapon = getWeaponById(state.equippedWeaponId);

  const isTrailTab = state.activeTab === 'trail';

  return (
    <div
      className={`min-h-dvh flex flex-col pb-14 lg:pb-0 ${
        isTrailTab ? 'bg-[#111916] lg:bg-[#F3EDE0]' : 'bg-[#F3EDE0]'
      }`}
    >
      <TopHud
        state={state}
        onToggleSound={() =>
          setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
        }
        onOpenGuide={() => setIsGuideOpen(true)}
        onSelectTab={(tab: NavTab) =>
          setState((prev) => ({ ...prev, activeTab: tab }))
        }
      />

      <main
        className={`flex-1 w-full mx-auto grid grid-cols-1 lg:grid-cols-12 items-start ${
          isTrailTab
            ? 'max-w-7xl px-0 pt-0 lg:px-6 lg:py-5 lg:gap-6'
            : 'max-w-6xl px-3.5 sm:px-6 pt-4 sm:pt-6 pb-6 gap-6'
        }`}
      >
        {/* Primary Active View */}
        <section className="lg:col-span-8">
          {state.activeTab === 'trail' && (
            <JourneyStage
              state={state}
              now={now}
              trackerSnapshot={trackerSnapshot}
              onEnablePedometer={handleEnablePedometer}
              onJoinTrail={() => setState((prev) => joinTrail(prev))}
              onPauseJourney={() => setState((prev) => pauseJourney(prev))}
              onResumeJourney={() => setState((prev) => resumeJourney(prev))}
              onAdvanceTrail={() => setState((prev) => advanceTrail(prev))}
              onClearObstacle={() =>
                setState((prev) => {
                  const next = clearActiveObstacle(prev);
                  if (next.level > prev.level) audioFx.levelUp(prev.soundEnabled);
                  return next;
                })
              }
              onStartBattle={() => setState((prev) => startBattle(prev))}
              onFinishBattle={() =>
                setState((prev) => {
                  const next = resolveBattle(prev);
                  if (next.level > prev.level) audioFx.levelUp(prev.soundEnabled);
                  return next;
                })
              }
              onRetreat={() =>
                setState((prev) => initiateRetreat(prev, Date.now()))
              }
              onEmergeFromHiding={() =>
                setState((prev) => emergeFromHiding(prev))
              }
              onActivateAbility={() =>
                setState((prev) => {
                  const next = activateSpecialAbility(prev, Date.now());
                  if (
                    prev.selectedCharacterId === 'kaelen' &&
                    next.abilityActiveUntil !== prev.abilityActiveUntil
                  ) {
                    audioFx.shadowVeil(prev.soundEnabled);
                  }
                  return next;
                })
              }
              onBypassWithShadowVeil={() =>
                setState((prev) => {
                  const next = bypassEncounterWithShadowVeil(prev, Date.now());
                  if (next.scene === 'JOURNEY') {
                    audioFx.shadowVeil(prev.soundEnabled);
                  }
                  return next;
                })
              }
              onEngageBypassedEnemy={(nodeIndex) =>
                setState((prev) => engageBypassedEnemy(prev, nodeIndex))
              }
              onEncounterDecisionPhaseChange={setEncounterDecisionReady}
              onMarkEncounterSeen={(key) =>
                setState((prev) => markEncounterDialogueSeen(prev, key))
              }
              onStartRest={() =>
                setState((prev) => startResting(prev, Date.now()))
              }
              onRestWithCells={(cells) =>
                setState((prev) => restWithEnergyCells(prev, cells, false))
              }
              onLeaveRest={() => setState((prev) => leaveResting(prev))}
              onUnlockChest={(chestId) =>
                setState((prev) => {
                  const next = unlockChest(prev, chestId);
                  audioFx.chestUnlock(prev.soundEnabled);
                  return next;
                })
              }
              onStoreChest={() => setState((prev) => storeChestForLater(prev))}
              onToggleMinimalMode={() =>
                setState((prev) => ({
                  ...prev,
                  walkingMinimalMode: !prev.walkingMinimalMode,
                }))
              }
              onResetGame={handleResetGame}
            />
          )}

          {state.activeTab === 'hero' && (
            <HeroProfileView state={state} now={now} />
          )}

          {state.activeTab === 'bag' && (
            <InventoryView
              state={state}
              onEquipWeapon={(weaponId) =>
                setState((prev) => equipWeapon(prev, weaponId))
              }
              onUnlockChest={(chestId) =>
                setState((prev) => {
                  const next = unlockChest(prev, chestId);
                  audioFx.chestUnlock(prev.soundEnabled);
                  return next;
                })
              }
            />
          )}

          {state.activeTab === 'quests' && (
            <QuestsAndTestingView
              state={state}
              now={now}
              trackerSnapshot={trackerSnapshot}
              autoSimRunning={autoSimRunning}
              onTogglePedometer={handleTogglePedometer}
              onSimulateSteps={(steps) => handleSteps(steps, 'simulation')}
              onToggleAutoSim={() => setAutoSimRunning((v) => !v)}
              onSetWeatherPreviewMode={(mode) =>
                setState((prev) => setWeatherPreviewMode(prev, mode))
              }
              onOpenGuide={() => setIsGuideOpen(true)}
              onReplayIntro={() =>
                setState((prev) => ({
                  ...replayOnboardingIntro(prev),
                  activeTab: 'trail',
                }))
              }
              onResetGame={handleResetGame}
            />
          )}
        </section>

        {/* Desktop Companion Ledger */}
        <aside className="hidden lg:block lg:col-span-4 space-y-5 sticky top-16">
          <div className="rpg-vellum-surface rounded-2xl p-5 space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-xl bg-[#EAE2CF] flex items-center justify-center shrink-0">
                <CharacterArt
                  characterId={charDef.id}
                  stage={state.growthStage}
                  equippedWeaponId={state.equippedWeaponId}
                  className="w-14 h-14"
                />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#0D8A5F]">
                  Stage {state.growthStage} · {charDef.growthStages[state.growthStage - 1].title}
                </div>
                <div className="font-display text-lg font-bold text-[#141C19] truncate">
                  {charDef.name} · Lv.{state.level}
                </div>
                <div className="text-xs text-[#4A5552]">
                  {getTravelSpeedLabel(state.speed)} · Speed {state.speed}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-4 border-t border-[#141C19]/10 text-xs font-mono tabular-nums">
              <div>
                <div className="font-sans text-[#4A5552]">Power</div>
                <div className="text-base font-bold text-[#141C19]">
                  {getEffectivePower(state).toFixed(1)}
                </div>
              </div>
              <div>
                <div className="font-sans text-[#4A5552] inline-flex items-center gap-1">
                  <EnergyIcon className="w-3.5 h-3.5" />
                  <span>Energy Cells</span>
                </div>
                <div className="text-base font-bold text-[#0D8A5F]">
                  {state.energyCells}/20
                </div>
              </div>
              <div>
                <div className="font-sans text-[#4A5552]">Stamina</div>
                <div className="text-base font-bold text-[#141C19]">
                  {Math.round(state.currentStamina)}/100
                </div>
              </div>
              <div>
                <div className="font-sans text-[#4A5552]">Equipped</div>
                <div className="font-sans text-xs font-semibold text-[#141C19] truncate">
                  {equippedWeapon ? equippedWeapon.name : 'Unarmed'}
                </div>
              </div>
            </div>

            {/* Realm Quest Ledger */}
            <div className="pt-4 border-t border-[#141C19]/10 space-y-2.5 text-xs">
              <div className="font-display font-bold text-sm text-[#141C19]">
                {loc.name} · Ledger
              </div>
              <div className="space-y-1.5 font-mono tabular-nums text-[#4A5552]">
                <div className="flex justify-between">
                  <span className="inline-flex items-center gap-1 font-sans">
                    <XpIcon className="w-3.5 h-3.5" />
                    <span>XP Progress</span>
                  </span>
                  <span className="font-semibold text-[#141C19]">
                    {state.level >= 5
                      ? 'MAX'
                      : `${levelStatus.xpCurrent}/${levelStatus.xpRequired}`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans">Obstacles Cleared</span>
                  <span className="font-semibold text-[#141C19]">
                    {levelStatus.obstaclesCurrent}/{levelStatus.obstaclesRequired}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans">Guardians Defeated</span>
                  <span className="font-semibold text-[#141C19]">
                    {levelStatus.enemiesCurrent}/{levelStatus.enemiesRequired}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </main>

      <BottomNav
        activeTab={state.activeTab}
        lockedChestsCount={lockedChestsCount}
        onSelectTab={(tab: NavTab) =>
          setState((prev) => ({ ...prev, activeTab: tab }))
        }
      />

      {state.pendingLevelUp && (
        <EvolutionModal
          state={state}
          onContinue={() => setState((prev) => acknowledgeLevelUp(prev))}
        />
      )}

      <OnboardingOverlay
        state={state}
        onAdvanceIntro={() => setState((prev) => advanceOnboardingIntro(prev))}
        onSkipIntro={() => setState((prev) => skipOnboardingIntro(prev))}
        onDismissHint={() => setState((prev) => dismissOnboardingHint(prev))}
      />

      <GameGuideModal
        open={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        onReplayIntro={() =>
          setState((prev) => ({
            ...replayOnboardingIntro(prev),
            activeTab: 'trail',
          }))
        }
      />
    </div>
  );
}
