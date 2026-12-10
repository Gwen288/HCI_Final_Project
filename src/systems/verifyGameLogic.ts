import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CAMP_PROP_IMAGES,
  CHARACTERS,
  ENEMY_SPRITE_IMAGES,
  HIDING_COVER_IMAGES,
  NORMAL_WEAPONS,
  OBSTACLE_SPRITE_IMAGES,
  CHARACTER_STAGE_IMAGES,
  KAELEN_STAGE_IMAGES,
  LYRA_STAGE_IMAGES,
  ORIN_STAGE_IMAGES,
  SPECIAL_WEAPONS,
  UI_ICON_IMAGES,
  assertWeaponHierarchy,
  getWeaponById,
  resolveEnemySpriteKey,
} from '../data/gameData';
import { GameState, WeaponDef } from '../types/game';
import { buildBattleTimeline, evaluateBattleFrame } from './battleChoreography';
import {
  CAMPFIRE_ENTRY_TIMINGS,
  CAMPFIRE_WAKE_DURATION_MS,
  CAMPFIRE_WAKE_TIMINGS,
  evaluateCampfireRestFrame,
} from './campfireChoreography';
import {
  CHEST_OPENING_DURATION_MS,
  evaluateChestOpeningFrame,
} from './chestChoreography';
import { LOCATIONS } from '../data/gameData';
import {
  audioFx,
  getSpeechAudioDebugState,
  getVoiceProfile,
} from './audioFx';
import {
  advanceEncounterPhase,
  evaluateEnemyEntranceFrame,
  getEncounterConversation,
  getEncounterDialogue,
  getEnemyEntranceDurationMs,
  getEnemyEntranceStyle,
  getInitialEncounterPhase,
  skipEncounterDialogue,
} from './enemyEncounterChoreography';
import {
  HIDING_DISCOVERY_DURATION_MS,
  HIDING_ENTRY_DURATION_MS,
  HIDING_ESCAPE_DURATION_MS,
  evaluateHidingFrame,
  getCoverTypeForLocation,
} from './hidingChoreography';
import {
  OBSTACLE_SPATIAL_ANCHORS,
  ObstacleInteractionKind,
  classifyObstacleInteraction,
  computeObstacleJumpGeometry,
  evaluateObstacleChoreography,
  getObstacleDurationMs,
} from './obstacleChoreography';
import {
  REGION_ATMOSPHERE_PROFILES,
  evaluateAtmosphereFrame,
  getWeatherPreviewLabel,
} from './weatherSystem';
import {
  REGION_SECTIONS,
  clampToWalkableCorridor,
  computeCampfireWorldPlacement,
  computeEngagementPositions,
  computeHidingWorldPlacement,
  computeLegWalkPacing,
  buildArcLengthLut,
  buildLevel1ProgressionObstacles,
  computeObstacleFootprint,
  computeTrailCamera,
  computeUniformCruiseFraction,
  evaluateObstacleVisibilityStage,
  getAheadTargetT,
  getEngagementTargetT,
  getLegStopT,
  getNextTrailTargetT,
  getObstacleLandingT,
  getSectionAtGlobalT,
  getSectionEntryT,
  getSectionForNodeCursor,
  isPointInsideWalkableCorridor,
  mapArcFractionToPathT,
  nodeCursorToPathT,
  sampleObstacleTraversalAt,
  sampleRouteAt,
  sampleSectionLookAhead,
} from './trailPathSystem';
import {
  CHARACTER_STAGE_RIGS,
  KAELEN_STAGE_RIGS,
  evaluateKaelenLegPose,
} from '../components/art/KaelenRig';
import {
  acknowledgeLevelUp,
  activateSpecialAbility,
  advanceOnboardingIntro,
  advanceTrail,
  buildEncounterDialogueKey,
  bypassEncounterWithShadowVeil,
  canShadowVeilBypassEnemy,
  clearActiveObstacle,
  createDefaultOnboardingState,
  createInitialState,
  dismissOnboardingHint,
  emergeFromHiding,
  engageBypassedEnemy,
  equipWeapon,
  getActiveEncounterEnemy,
  getEnemyForNode,
  getHidingShortfallAnalysis,
  getLevelUpStatus,
  getStaminaCostForLevel,
  initiateRetreat,
  isShadowVeilActive,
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
} from './gameEngine';
import { sanitizeLegacyWeapons } from './persistence';
import { buildLocationNodes } from './rng';
import { createWalkingValidator } from './walkingValidator';
import {
  consumePendingSteps,
  createInitialStepCheckpoint,
  queuePendingSteps,
  reconcileBackgroundStepBatches,
  reconcileCumulativeHardwareSteps,
} from './stepReconciliation';

function advanceToNextEncounter(state: GameState, now: number = Date.now()): GameState {
  let s = state;
  for (let i = 0; i < 10; i++) {
    s = advanceTrail(s, now);
    if (s.scene === 'OBSTACLE') {
      s = clearActiveObstacle(s);
    } else if (s.scene === 'ENCOUNTER') {
      return s;
    } else if (s.scene === 'RESTING') {
      s = { ...s, currentStamina: 100, scene: 'JOURNEY' };
    } else {
      break;
    }
  }
  return s;
}

interface TestResult {
  category: string;
  name: string;
  passed: boolean;
  detail: string;
}

const results: TestResult[] = [];

function test(category: string, name: string, fn: () => void) {
  try {
    fn();
    results.push({ category, name, passed: true, detail: 'Passed' });
  } catch (err) {
    results.push({
      category,
      name,
      passed: false,
      detail: err instanceof Error ? err.message : String(err),
    });
  }
}

// 22.1 Step and Energy Cell tests
test('22.1 Steps & Energy', '99 steps produce 0 Energy Cells; 100 steps produce 1; partial preserved', () => {
  let s = selectCharacter(createInitialState(101), 'kaelen');
  s = recordSteps(s, 99, 'simulation');
  assert.equal(s.energyCells, 0);
  assert.equal(s.energyStepProgress, 99);
  s = recordSteps(s, 51, 'simulation'); // 150 total
  assert.equal(s.energyCells, 1);
  assert.equal(s.energyStepProgress, 50);
  assert.equal(s.totalSteps, 150);
});

test('22.1 Steps & Energy', 'Energy Cells capped at 20 with zero overflow when spending', () => {
  let s = selectCharacter(createInitialState(102), 'lyra');
  s = recordSteps(s, 2500, 'simulation'); // 25 cells worth -> capped at 20, progress 0
  assert.equal(s.energyCells, 20);
  assert.equal(s.energyStepProgress, 0);
  // Spend 4 cells via rest or battle setup, verify no hidden overflow auto-refills
  s = { ...s, currentStamina: 0 };
  s = restWithEnergyCells(s, 2); // 20 -> 18
  assert.equal(s.energyCells, 18);
  s = recordSteps(s, 100, 'simulation'); // 18 -> 19
  assert.equal(s.energyCells, 19);
});

// 22.2 XP tests
test('22.2 XP', '50 steps = 1 XP, 2000 steps = 40 XP, carryover & activity gating', () => {
  let s = selectCharacter(createInitialState(103), 'kaelen');
  s = recordSteps(s, 50, 'simulation');
  assert.equal(s.xp, 1);
  s = recordSteps(s, 1950, 'simulation'); // 2000 steps total
  assert.equal(s.xp, 40);

  // Push XP past 100 without completing obstacles/enemies -> must remain Level 1
  s = recordSteps(s, 3500, 'simulation'); // +70 XP = 110 XP
  assert.equal(s.xp, 110);
  assert.equal(s.level, 1);
  const gate = getLevelUpStatus(s);
  assert.equal(gate.xpMet, true);
  assert.equal(gate.canLevelUp, false);
  assert.ok(gate.blockingReason && gate.blockingReason.length > 0);
});

test('22.2 XP', 'Clearing 5 obstacles (+4 XP each) and 3 enemies (5, 10, 25 XP) triggers Level 2 with carryover', () => {
  let s = selectCharacter(createInitialState(104), 'lyra');
  s = recordSteps(s, 2500, 'simulation'); // 50 XP, 20 Energy Cells
  assert.equal(s.xp, 50);

  // Clear all 8 trail nodes in Location 1
  for (let i = 0; i < 8; i++) {
    s = advanceTrail(s);
    if (s.scene === 'RESTING') {
      s = restWithEnergyCells(s, 2);
      s = advanceTrail(s);
    }
    if (s.scene === 'OBSTACLE') {
      s = clearActiveObstacle(s);
    } else if (s.scene === 'ENCOUNTER') {
      s = startBattle(s);
      s = resolveBattle(s);
      if (s.scene === 'CHEST_DISCOVERY') {
        s = storeChestForLater(s);
      }
    }
  }

  // Total XP earned: 50 (steps) + 20 (5 obstacles) + 40 (5+10+25 enemies) = 110 XP -> Level 2 with 10 XP carryover!
  assert.equal(s.level, 2);
  assert.equal(s.xp, 10);
  assert.equal(s.power, 6);
  assert.equal(s.speed, 6);
  assert.equal(s.growthStage, 2);
  assert.equal(s.currentLocationIndex, 1);
});

// 22.3 & 22.4 Battle & Defeat tests
test('22.3 & 22.4 Battle & Defeat', 'Equal/exceed Energy wins once; below Energy loses with exact penalties & maintained Speed/Weapons', () => {
  let s = selectCharacter(createInitialState(105), 'orin');
  // Reach Enemy 1 (requires 2 cells) with 2 cells -> Win
  s = recordSteps(s, 200, 'simulation'); // 2 cells, 4 XP
  s = advanceToNextEncounter(s); // Enemy 1 (req 2)
  assert.equal(s.scene, 'ENCOUNTER');
  s = startBattle(s);
  s = resolveBattle(s);
  assert.equal(s.lastBattleSummary?.victory, true);
  assert.equal(s.energyCells, 0); // deducted once

  // Reach Enemy 2 (req 4) with 3 cells -> Lose
  s = { ...s, currentStamina: 100 };
  s = recordSteps(s, 300, 'simulation'); // 3 cells
  s = advanceToNextEncounter(s); // Enemy 2 (req 4)
  assert.equal(s.scene, 'ENCOUNTER');
  const prePower = s.power;
  const preSpeed = s.speed;
  const preStamina = s.currentStamina;
  s = startBattle(s);
  s = resolveBattle(s);
  assert.equal(s.lastBattleSummary?.victory, false);
  assert.equal(s.level, 1); // never below 1
  assert.equal(s.power, Number((prePower * 0.99).toFixed(4)));
  assert.equal(s.energyCells, 1); // floor(3/2) = 1
  assert.equal(s.speed, preSpeed);
  assert.equal(s.currentStamina, preStamina);
});

test('22.4 Defeat Regression', 'Defeat at Level 2 regresses to Level 1, updates stage/location, preserves Speed & Weapons', () => {
  let s = selectCharacter(createInitialState(106), 'kaelen');
  s = recordSteps(s, 2500, 'simulation');
  for (let i = 0; i < 8; i++) {
    s = advanceTrail(s);
    if (s.scene === 'RESTING') {
      s = restWithEnergyCells(s, 2);
      s = advanceTrail(s);
    }
    if (s.scene === 'OBSTACLE') s = clearActiveObstacle(s);
    else if (s.scene === 'ENCOUNTER') {
      s = startBattle(s);
      s = resolveBattle(s);
      if (s.scene === 'CHEST_DISCOVERY') s = storeChestForLater(s);
    }
  }
  s = acknowledgeLevelUp(s);
  assert.equal(s.level, 2);
  assert.equal(s.speed, 6);
  const ownedCount = s.ownedWeaponIds.length;

  // Encounter Enemy 1 in Location 2 (requires 5 cells) with only 3 cells
  s = { ...s, energyCells: 3, currentStamina: 100 };
  s = advanceToNextEncounter(s); // Enemy 1
  assert.equal(s.scene, 'ENCOUNTER');
  s = startBattle(s);
  s = resolveBattle(s);

  assert.equal(s.lastBattleSummary?.victory, false);
  assert.equal(s.level, 1);
  assert.equal(s.growthStage, 1);
  assert.equal(s.currentLocationIndex, 0);
  assert.equal(s.speed, 6); // Speed maintained!
  assert.equal(s.energyCells, 1); // floor(3/2)
  assert.equal(s.ownedWeaponIds.length, ownedCount); // Weapons preserved!
});

// 22.5 Retreat & Hiding tests
test('22.5 Retreat & Hiding', '60s timer, min concealment lock, +1/20s recovery, shortfall detection & forced combat', () => {
  let s = selectCharacter(createInitialState(107), 'lyra');
  s = advanceToNextEncounter(s); // Enemy 1 (req 2 cells)
  s = { ...s, energyCells: 1 }; // Shortfall 1 -> recoverable in 20s

  const t0 = 1000000;
  s = initiateRetreat(s, t0);
  assert.equal(s.scene, 'HIDING');
  const analysis = getHidingShortfallAnalysis(s);
  assert.equal(analysis.shortfall, 1);
  assert.equal(analysis.isRecoverable, true);

  // Cannot emerge at 5s
  s = tickHiding(s, t0 + 5000);
  s = emergeFromHiding(s);
  assert.equal(s.scene, 'HIDING');

  // At 20s: +1 Energy Cell recovered (1 -> 2), can emerge cleanly
  s = tickHiding(s, t0 + 20000);
  assert.equal(s.energyCells, 2);
  s = emergeFromHiding(s);
  assert.equal(s.scene, 'ENCOUNTER');

  // Second retreat on same encounter disables energy recovery (anti-exploit) and detects at 60s
  s = initiateRetreat(s, t0 + 25000);
  assert.equal(s.hidingState?.recoveryDisabled, true);
  s = tickHiding(s, t0 + 85000);
  assert.equal(s.energyCells, 2); // no extra recovery
  assert.equal(s.hidingState?.detected, true);
  s = emergeFromHiding(s);
  assert.equal(s.scene, 'BATTLE'); // forced battle!
});

// 22.6 Stamina & Rest tests
test('22.6 Stamina', 'Level scaling slows depletion; 1 Cell = +50, 2 Cells = 100; time rest +5/s; steps still record', () => {
  assert.ok(getStaminaCostForLevel(4) < getStaminaCostForLevel(1));
  let s = selectCharacter(createInitialState(108), 'orin');
  s = { ...s, currentStamina: 0, energyCells: 2 };
  s = restWithEnergyCells(s, 1);
  assert.equal(s.currentStamina, 50);
  assert.equal(s.energyCells, 1);
  s = restWithEnergyCells(s, 2); // cannot spend 2 when only 1 left
  assert.equal(s.energyCells, 1);
  assert.equal(s.currentStamina, 50);

  const t0 = 2000000;
  s = startResting(s, t0);
  s = tickResting(s, t0 + 4000); // +20 stamina
  assert.equal(s.currentStamina, 70);

  // Walking still records while exhausted/resting
  s = recordSteps(s, 100, 'simulation');
  assert.equal(s.energyCells, 2);
});

// 22.7 Chests, Randomization & Weapon Hierarchy tests
test('22.7 Chests & Weapons', 'Hierarchy strictly enforced; chest collectible with <4 cells and unlockable later; 1 weapon equipped', () => {
  const h = assertWeaponHierarchy();
  assert.ok(h.maxNormal < h.minSpecial);
  assert.ok(Math.max(...NORMAL_WEAPONS.map((w) => w.power)) < Math.min(...SPECIAL_WEAPONS.map((w) => w.power)));

  let s = selectCharacter(createInitialState(109), 'kaelen');
  // Put player at Enemy 2 with exact 4 cells -> after victory has 0 cells -> chest drops!
  s = { ...s, energyCells: 4 };
  let chestSafety = 0;
  while (s.scene !== 'CHEST_DISCOVERY' && chestSafety < 10) {
    chestSafety += 1;
    if (s.currentStamina < 20) {
      s = { ...s, currentStamina: 100 };
    }
    s = advanceTrail(s);
    if (s.scene === 'OBSTACLE') s = clearActiveObstacle(s);
    else if (s.scene === 'ENCOUNTER') {
      if (s.activeEncounterEnemySlot === 1) {
        s = { ...s, energyCells: 2 + 4 }; // ensure 4 left for Enemy 2
      }
      s = startBattle(s);
      s = resolveBattle(s);
    }
  }
  assert.equal(s.scene, 'CHEST_DISCOVERY');
  assert.equal(s.energyCells, 0);
  const chestId = s.pendingChestId!;
  s = storeChestForLater(s);
  assert.equal(s.chests.length, 1);
  assert.equal(s.chests[0].unlocked, false);

  // Walk 400 steps -> 4 Energy Cells -> unlock chest
  s = recordSteps(s, 400, 'simulation');
  assert.equal(s.energyCells, 4);
  s = unlockChest(s, chestId);
  assert.equal(s.energyCells, 0);
  assert.equal(s.chests[0].unlocked, true);
  assert.ok(s.chests[0].unlockedWeaponId !== null);
  assert.ok(s.ownedWeaponIds.includes(s.chests[0].unlockedWeaponId!));

  // Equip one weapon at a time
  const w1 = s.ownedWeaponIds[0];
  s = equipWeapon(s, w1);
  assert.equal(s.equippedWeaponId, w1);
  s = equipWeapon(s, null);
  assert.equal(s.equippedWeaponId, null);
});

// 22.8 Abilities & 22.9 Full Level 1 -> Level 5 Progression
test('22.8 & 22.9 Abilities & Lv1->Lv5 Progression', 'All characters have classified abilities with cooldowns; full 4-location progression reaches Level 5', () => {
  assert.equal(CHARACTERS.kaelen.ability.category, 'journey');
  assert.equal(CHARACTERS.lyra.ability.category, 'battle');
  assert.equal(CHARACTERS.orin.ability.category, 'battle');

  let s = selectCharacter(createInitialState(110), 'kaelen');
  // Test Journey ability in Encounter
  s = advanceToNextEncounter(s); // Enemy 1
  const t0 = 3000000;
  s = activateSpecialAbility(s, t0);
  assert.equal(s.scene, 'JOURNEY'); // cleanly evaded
  // Cannot re-activate during cooldown
  const sDuringCd = activateSpecialAbility(s, t0 + 5000);
  assert.equal(sDuringCd.abilityCooldownUntil, s.abilityCooldownUntil);

  // Complete all 4 locations to Level 5
  const stepTargets = [2000, 7000, 12000, 17000];
  for (let locIdx = 0; locIdx < 4; locIdx++) {
    // Walk enough steps for XP + top up Energy Cells as needed
    s = recordSteps(s, stepTargets[locIdx], 'simulation');
    while (s.locationProgress[locIdx].nodeCursor < 8) {
      if (s.energyCells < 18) {
        s = recordSteps(s, 2000, 'simulation');
      }
      if (s.currentStamina < 25) {
        s = restWithEnergyCells(s, 2);
      }
      s = advanceTrail(s);
      if (s.scene === 'OBSTACLE') {
        s = clearActiveObstacle(s);
      } else if (s.scene === 'ENCOUNTER') {
        s = startBattle(s);
        s = resolveBattle(s);
        if (s.scene === 'CHEST_DISCOVERY') {
          if (s.energyCells >= 4) s = unlockChest(s, s.pendingChestId!);
          else s = storeChestForLater(s);
        }
      }
      if (s.pendingLevelUp) {
        s = acknowledgeLevelUp(s);
      }
    }
    if (s.pendingLevelUp) {
      s = acknowledgeLevelUp(s);
    }
  }

  assert.equal(s.level, 5);
  assert.equal(s.growthStage, 5);
  assert.equal(s.power, 15); // 3 + 4*3
  assert.equal(s.speed, 15); // 3 + 4*3
  assert.equal(s.scene, 'JOURNEY_COMPLETE');
});

// 23.1 Weapon-Dependent Attack Animations & Choreography Tests
function sampleHeroAttackFrames(weapon: WeaponDef | null, willWin = true) {
  const timeline = buildBattleTimeline({
    locationIndex: 0,
    willWin,
    charId: 'lyra',
    charName: 'Lyra',
    enemyName: 'Sporeling Scout',
    weapon,
    totalPower: 6,
  });
  const firstHeroBeat = timeline.beats.find((b) => b.kind === 'hero_attack')!;
  assert.ok(firstHeroBeat);
  const beatDur = firstHeroBeat.endMs - firstHeroBeat.startMs;
  const atU = (u: number) =>
    evaluateBattleFrame(timeline, firstHeroBeat.startMs + Math.round(beatDur * u));

  const samples = Array.from({ length: 21 }, (_, idx) => atU(idx / 20));
  return { timeline, firstHeroBeat, atU, samples };
}

test('23.1 Weapon Choreography', 'Knife executes close-range stab/slash with compact impact and zero projectiles', () => {
  const knifeWeapon: WeaponDef = {
    id: 'test_knife',
    name: 'Trail Knife',
    category: 'normal',
    tier: 1,
    rarity: 'Common',
    power: 2,
    description: 'Compact close-range blade.',
    imageSrc: '/assets/aistudio/Forest_Blade_Sword_Illustration_604eb095.png',
    gripX: 0.25,
    gripY: 0.75,
    holdScale: 0.48,
    visualType: 'forest_blade',
    attackStyle: 'knife',
    cinematicName: 'Quick Slash',
    cinematicColor: '#F59E0B',
    restAngle: -10,
    attackAngle: 20,
  };
  const { timeline, atU, samples } = sampleHeroAttackFrames(knifeWeapon);
  assert.equal(timeline.attackStyle, 'knife');
  assert.equal(timeline.profile.rangeMode, 'close');

  const maxHeroX = Math.max(...samples.map((f) => f.hero.xPct));
  assert.ok(maxHeroX > timeline.heroBaseX + 20, 'Knife should advance to close range');
  assert.ok(
    samples.every((f) => f.hero.projectileProgress === 0),
    'Knife must never emit ranged projectiles'
  );

  const strikeFrame = atU(0.49);
  assert.equal(strikeFrame.hero.weaponPoseMode, 'execute');
  assert.ok(strikeFrame.hero.thrustOffsetPx > 0);
  assert.equal(strikeFrame.contactVfx?.impactEffect, 'knife_slash');
  assert.equal(strikeFrame.enemy.mood, 'pain');
  assert.ok(strikeFrame.enemy.xPct > timeline.enemyBaseX);

  const recovered = atU(0.99);
  assert.ok(Math.abs(recovered.hero.xPct - timeline.heroBaseX) < 1.5);
});

test('23.1 Weapon Choreography', 'Sword performs deliberate melee swing arc with cleave impact', () => {
  const sword = getWeaponById('forest_blade')!;
  const { timeline, atU, samples } = sampleHeroAttackFrames(sword);
  assert.equal(timeline.attackStyle, 'sword');
  assert.ok(
    samples.some((f) => f.hero.xPct > timeline.heroBaseX + 20),
    'Sword advances into melee reach'
  );
  assert.ok(
    samples.some((f) => f.hero.swingArcProgress > 0.3 && f.hero.showSlashArc),
    'Sword renders sweeping slash arc'
  );
  const hit = atU(0.55);
  assert.equal(hit.contactVfx?.impactEffect, 'sword_cleave');
  assert.equal(hit.enemy.mood, 'pain');
  assert.ok(hit.enemy.xPct > timeline.enemyBaseX);
});

test('23.1 Weapon Choreography', 'Bow stays at ranged distance, visibly draws string, looses flying arrow, and triggers recoil', () => {
  for (const bowId of ['vine_wrapped_bow', 'moonleaf_radiance_bow']) {
    const bow = getWeaponById(bowId)!;
    const { timeline, atU, samples } = sampleHeroAttackFrames(bow);
    assert.equal(timeline.attackStyle, 'bow');
    assert.equal(timeline.profile.projectileType, 'arrow');

    // Never runs into melee range or renders a sword slash arc
    assert.ok(
      samples.every((f) => Math.abs(f.hero.xPct - timeline.heroBaseX) <= 2.6),
      `${bow.name} must remain at ranged distance`
    );
    assert.ok(
      samples.every((f) => f.hero.swingArcProgress === 0 && !f.hero.showSlashArc),
      `${bow.name} must never draw a sword slash arc`
    );

    const drawFrame = atU(0.38);
    assert.equal(drawFrame.hero.bowArrowNocked, true);
    assert.ok(drawFrame.hero.bowDrawProgress > 0.85, 'Bowstring must visibly stretch during draw');

    const flightFrame = atU(0.53);
    assert.equal(flightFrame.hero.bowArrowNocked, false);
    assert.ok(
      flightFrame.hero.projectileProgress > 0.25 && flightFrame.hero.projectileProgress < 0.95,
      'Arrow projectile must visibly travel across arena'
    );

    const impactFrame = atU(0.65);
    assert.equal(impactFrame.contactVfx?.impactEffect, 'arrow_pierce');
    assert.equal(impactFrame.enemy.mood, 'pain');
    assert.ok(impactFrame.enemy.xPct > timeline.enemyBaseX + 2, 'Enemy must physically recoil from arrow');

    const peakRecoilFrame = atU(0.74);
    assert.ok(peakRecoilFrame.enemy.xPct > timeline.enemyBaseX + 4);
    assert.equal(peakRecoilFrame.enemy.mood, 'pain');

    const recovered = atU(0.99);
    assert.equal(recovered.hero.bowDrawProgress, 0);
  }
});

test('23.1 Weapon Choreography', 'Magic wand stays ranged, gathers casting energy, fires magic bolt, and triggers burst impact', () => {
  const wandWeapon: WeaponDef = {
    id: 'test_wand',
    name: 'Starlight Wand',
    category: 'normal',
    tier: 1,
    rarity: 'Common',
    power: 3,
    description: 'Channels focused arcane bolts.',
    imageSrc: '/assets/aistudio/Elder_Staff_with_Glowing_Blue_Crystal_3f09a573.png',
    gripX: 0.42,
    gripY: 0.72,
    holdScale: 0.56,
    visualType: 'elder_staff',
    attackStyle: 'magic_wand',
    cinematicName: 'Arcane Bolt',
    cinematicColor: '#38BDF8',
    restAngle: -14,
    attackAngle: 22,
  };
  const { timeline, atU, samples } = sampleHeroAttackFrames(wandWeapon);
  assert.equal(timeline.attackStyle, 'magic_wand');
  assert.equal(timeline.profile.projectileType, 'magic_bolt');

  assert.ok(
    samples.every((f) => Math.abs(f.hero.xPct - timeline.heroBaseX) <= 2.5),
    'Magic wand must stay at ranged casting distance'
  );

  const gatherFrame = atU(0.32);
  assert.ok(gatherFrame.hero.castGatherProgress > 0.7);
  assert.ok(gatherFrame.hero.freeHandCastProgress > 0.7);

  const boltFrame = atU(0.52);
  assert.ok(boltFrame.hero.projectileProgress > 0.3 && boltFrame.hero.projectileProgress < 0.95);

  const impactFrame = atU(0.64);
  assert.equal(impactFrame.contactVfx?.impactEffect, 'wand_burst');
  assert.equal(impactFrame.enemy.mood, 'pain');
});

test('23.1 Weapon Choreography', 'Physical staff strikes in melee while magic staff casts ranged energy waves', () => {
  const physicalStaff = getWeaponById('vined_bark_staff')!;
  const magicStaff = getWeaponById('elder_crystal_staff')!;

  const phys = sampleHeroAttackFrames(physicalStaff);
  assert.equal(phys.timeline.attackStyle, 'physical_staff');
  assert.equal(phys.timeline.profile.projectileType, 'none');
  assert.ok(
    phys.samples.some((f) => f.hero.xPct > phys.timeline.heroBaseX + 20),
    'Physical staff advances into melee range'
  );
  assert.ok(phys.samples.every((f) => f.hero.twoHandGrip === true && f.hero.projectileProgress === 0));
  assert.equal(phys.atU(0.56).contactVfx?.impactEffect, 'staff_blunt');

  const mag = sampleHeroAttackFrames(magicStaff);
  assert.equal(mag.timeline.attackStyle, 'magic_staff');
  assert.equal(mag.timeline.profile.projectileType, 'magic_wave');
  assert.ok(
    mag.samples.every((f) => Math.abs(f.hero.xPct - mag.timeline.heroBaseX) <= 2.5),
    'Crystal magic staff stays at ranged distance'
  );
  assert.ok(mag.atU(0.32).hero.castGatherProgress > 0.7);
  assert.ok(mag.atU(0.52).hero.projectileProgress > 0.3);
  assert.equal(mag.atU(0.64).contactVfx?.impactEffect, 'staff_arcane');
});

test('23.1 Weapon Choreography', 'Unarmed fallback executes close punch without weapon and weapon swaps immediately update style without changing Energy Cell outcome', () => {
  const unarmed = sampleHeroAttackFrames(null);
  assert.equal(unarmed.timeline.attackStyle, 'unarmed');
  assert.ok(unarmed.samples.some((f) => f.hero.xPct > unarmed.timeline.heroBaseX + 20));
  assert.ok(unarmed.atU(0.52).hero.thrustOffsetPx > 0);
  assert.equal(unarmed.atU(0.55).contactVfx?.impactEffect, 'unarmed_strike');

  // Equipment changes update next battle's attack style while preserving identical Energy Cell rules
  let base = selectCharacter(createInitialState(901), 'orin');
  base = recordSteps(base, 500, 'simulation'); // 5 cells
  while (base.scene !== 'ENCOUNTER') {
    base = advanceTrail(base);
    if (base.scene === 'OBSTACLE') base = clearActiveObstacle(base);
  } // Enemy 1 (requires 2 cells)

  const afterSword = resolveBattle(startBattle(equipWeapon(base, 'forest_blade')));
  const afterBow = resolveBattle(startBattle(equipWeapon(base, 'vine_wrapped_bow')));
  const afterMagicStaff = resolveBattle(startBattle(equipWeapon(base, 'elder_crystal_staff')));
  const afterUnarmed = resolveBattle(startBattle(equipWeapon(base, null)));

  assert.equal(afterSword.energyCells, 3);
  assert.equal(afterBow.energyCells, 3);
  assert.equal(afterMagicStaff.energyCells, 3);
  assert.equal(afterUnarmed.energyCells, 3);
  assert.equal(afterSword.xp, afterBow.xp);
  assert.equal(afterBow.xp, afterMagicStaff.xp);
  assert.equal(afterMagicStaff.xp, afterUnarmed.xp);

  // Also ensure every defined weapon resolves to a valid profile
  for (const w of [...NORMAL_WEAPONS, ...SPECIAL_WEAPONS]) {
    const tl = buildBattleTimeline({
      locationIndex: 1,
      willWin: true,
      charId: 'kaelen',
      charName: 'Kaelen',
      enemyName: 'Enemy',
      weapon: w,
      totalPower: 8,
    });
    assert.equal(tl.attackStyle, w.attackStyle);
  }
});

// 24.1 Physical Obstacle Jumping Choreography Tests
test('24.1 Obstacle Jumping', 'All jumping obstacles approach, crouch, launch forward+upward, clear farEdge intact, land beyond obstacle, and resume forward', () => {
  assert.equal(classifyObstacleInteraction('barrier', 'moss_rock'), 'jump_over_boulder');
  assert.equal(classifyObstacleInteraction('barrier', 'moss_barrier'), 'jump_over_boulder');
  assert.equal(classifyObstacleInteraction('tree', 'fallen_log'), 'strike_break_log');
  assert.equal(classifyObstacleInteraction('tree', 'moss_tree'), 'strike_break_log');
  assert.equal(classifyObstacleInteraction('tree', 'summit_tree'), 'strike_break_wood_barrier');
  assert.equal(classifyObstacleInteraction('barrier', 'ridge_barrier'), 'smash_stone');
  assert.equal(classifyObstacleInteraction('briar', 'thorn_briar'), 'jump_over_thorn');
  assert.equal(classifyObstacleInteraction('gap', 'stream_gap'), 'long_jump_gap');
  assert.equal(classifyObstacleInteraction('hole', 'burrow_hole'), 'vault_rim_hole');
  assert.equal(classifyObstacleInteraction('barrier', 'summit_barrier'), 'magic_shatter_barrier');

  const jumpKinds: ObstacleInteractionKind[] = [
    'jump_over_boulder',
    'jump_over_thorn',
    'long_jump_gap',
    'vault_rim_hole',
  ];

  for (const kind of jumpKinds) {
    const anchors = OBSTACLE_SPATIAL_ANCHORS[kind];
    assert.ok(anchors.takeoffRatio < anchors.nearEdgeRatio);
    assert.ok(anchors.nearEdgeRatio < anchors.centerRatio);
    assert.ok(anchors.centerRatio < anchors.farEdgeRatio);
    assert.ok(anchors.farEdgeRatio < anchors.landingRatio);
    assert.ok(anchors.landingRatio < anchors.resumeRatio);

    const geo = computeObstacleJumpGeometry({
      kind,
      heroStartX: 40,
      heroStartBottom: 10,
      obstacleX: 60,
      obstacleBottom: 22,
    });
    const distToFarEdge = Math.hypot(
      geo.obstacleFarEdge.xPct - geo.obstacleCenter.xPct,
      geo.obstacleFarEdge.bottomPct - geo.obstacleCenter.bottomPct
    );
    const distToLanding = Math.hypot(
      geo.landingPosition.xPct - geo.obstacleCenter.xPct,
      geo.landingPosition.bottomPct - geo.obstacleCenter.bottomPct
    );
    assert.ok(
      distToLanding > distToFarEdge + 2,
      `${kind} landingPosition must clear farEdge on the opposite side`
    );

    const duration = getObstacleDurationMs(kind);
    const frames = [];
    for (let ms = 0; ms <= duration; ms += 25) {
      frames.push(evaluateObstacleChoreography(kind, ms));
    }

    const prepareFrames = frames.filter((f) => f.phase === 'prepare');
    assert.ok(prepareFrames.length > 0, `${kind} must have crouch prep phase`);
    const deepestPrep = prepareFrames[prepareFrames.length - 1];
    assert.ok(deepestPrep.kneeBend > 0.8, `${kind} must visibly bend knees in crouch prep`);
    assert.ok(deepestPrep.crouchScaleY < 0.88, `${kind} must lower body into crouch`);
    assert.ok(deepestPrep.armSpread < -0.7, `${kind} must pull arms back before takeoff`);

    const takeoffFrames = frames.filter((f) => f.phase === 'takeoff');
    assert.ok(
      takeoffFrames.some((f) => f.jumpPx > 0 && f.heroAdvanceRatio > anchors.takeoffRatio),
      `${kind} takeoff must rise upward AND advance forward`
    );

    const crossingFrames = frames.filter((f) => f.phase === 'crossing');
    assert.ok(
      Math.max(...crossingFrames.map((f) => f.jumpPx)) >= 60,
      `${kind} must arc high over the obstacle`
    );
    assert.ok(
      crossingFrames.some(
        (f) =>
          f.heroAdvanceRatio >= anchors.nearEdgeRatio &&
          f.heroAdvanceRatio <= anchors.farEdgeRatio &&
          f.aboveObstacleZ &&
          f.zLayerMode === 'airborne_above'
      ),
      `${kind} must cross above obstacle footprint`
    );

    const landFrames = frames.filter((f) => f.phase === 'land');
    assert.ok(landFrames.length > 0, `${kind} must have explicit landing phase`);
    assert.ok(
      landFrames.every(
        (f) =>
          f.heroAdvanceRatio === anchors.landingRatio &&
          f.heroAdvanceRatio > anchors.farEdgeRatio &&
          f.jumpPx === 0 &&
          f.zLayerMode === 'beyond_behind'
      ),
      `${kind} must land cleanly beyond farEdge behind the obstacle`
    );
    assert.ok(
      landFrames.some((f) => f.kneeBend > 0.5 && f.dustMoment),
      `${kind} landing must flex knees to absorb impact and kick dust`
    );

    const recoverFrames = frames.filter((f) => f.phase === 'recover');
    assert.ok(recoverFrames.length > 0);
    for (let i = 1; i < recoverFrames.length; i++) {
      assert.ok(
        recoverFrames[i].heroAdvanceRatio >= recoverFrames[i - 1].heroAdvanceRatio,
        `${kind} must continue walking forward after landing without reversing`
      );
    }
    assert.ok(frames.every((f) => f.staysIntactBehind === true));
  }
});

// 24.2 Cinematic Hiding, Enemy Search, Escape & 60s Discovery Tests
test('24.2 Cinematic Hiding & Discovery', 'Hiding finds cover, enemy searches with stepping patrol, escape clears trail, and 60s discovery forces shock & battle', () => {
  assert.equal(getCoverTypeForLocation(0), 'boulder');
  assert.equal(getCoverTypeForLocation(1), 'bush');
  assert.equal(getCoverTypeForLocation(2), 'ruined_wall');
  assert.equal(getCoverTypeForLocation(3), 'ruined_wall');

  // Entry sequence: notice danger -> physically move to cover -> crouch & occlude behind cover
  const notice = evaluateHidingFrame({
    mode: 'active_search',
    locationIndex: 0,
    hidingElapsedMs: 300,
    hidingElapsedSec: 0,
    maxDurationSec: 60,
    outcomeElapsedMs: 0,
  });
  assert.equal(notice.phase, 'notice_danger');
  assert.equal(notice.heroMood, 'alert');
  assert.equal(notice.heroCue, 'alert');

  const dash = evaluateHidingFrame({
    mode: 'active_search',
    locationIndex: 0,
    hidingElapsedMs: 1200,
    hidingElapsedSec: 1,
    maxDurationSec: 60,
    outcomeElapsedMs: 0,
  });
  assert.equal(dash.phase, 'move_to_cover');
  assert.ok(Math.abs(dash.heroStridePhase) > 0, 'Hero must physically move toward cover');
  assert.ok(dash.heroOffsetX < 0, 'Hero must move laterally toward cover spot');

  const crouch = evaluateHidingFrame({
    mode: 'active_search',
    locationIndex: 0,
    hidingElapsedMs: HIDING_ENTRY_DURATION_MS - 40,
    hidingElapsedSec: 2,
    maxDurationSec: 60,
    outcomeElapsedMs: 0,
  });
  assert.equal(crouch.phase, 'enter_cover');
  assert.equal(crouch.heroBehindCoverZ, true);
  assert.ok(crouch.heroKneeBend > 0.8 && crouch.heroCrouchScaleY < 0.9);

  // Enemy actively patrols across 60s window with animated footsteps and pauses
  const patrolWalk = evaluateHidingFrame({
    mode: 'active_search',
    locationIndex: 1,
    hidingElapsedMs: HIDING_ENTRY_DURATION_MS + 1200,
    hidingElapsedSec: 4,
    maxDurationSec: 60,
    outcomeElapsedMs: 0,
  });
  assert.equal(patrolWalk.enemyVisible, true);
  assert.ok(Math.abs(patrolWalk.enemyStridePhase) > 0.1, 'Patrolling enemy must step');

  const patrolScan = evaluateHidingFrame({
    mode: 'active_search',
    locationIndex: 1,
    hidingElapsedMs: HIDING_ENTRY_DURATION_MS + 3200,
    hidingElapsedSec: 6,
    maxDurationSec: 60,
    outcomeElapsedMs: 0,
  });
  assert.equal(patrolScan.enemyStridePhase, 0);
  assert.notEqual(patrolScan.enemyHeadYawDeg, 0, 'Paused enemy must scan left/right');

  const lateSuspicion = evaluateHidingFrame({
    mode: 'active_search',
    locationIndex: 1,
    hidingElapsedMs: 56000,
    hidingElapsedSec: 56,
    maxDurationSec: 60,
    outcomeElapsedMs: 0,
  });
  assert.equal(lateSuspicion.phase, 'suspicious_approach');
  assert.equal(lateSuspicion.enemyAlertState, 'suspicious');
  assert.equal(lateSuspicion.heroPeekRatio, 0, 'Hero must retract peek when enemy approaches');
  assert.ok(lateSuspicion.suspicionLevel > 0.5);

  // Successful escape sequence -> enemy leaves -> peek -> emerge -> resume
  const enemyLeaves = evaluateHidingFrame({
    mode: 'escaping',
    locationIndex: 0,
    hidingElapsedMs: 22000,
    hidingElapsedSec: 22,
    maxDurationSec: 60,
    outcomeElapsedMs: 400,
  });
  assert.equal(enemyLeaves.phase, 'enemy_leaving');
  assert.equal(enemyLeaves.enemyAlertState, 'leaving');
  assert.ok(enemyLeaves.enemyOffsetX > 10);

  const escapeDone = evaluateHidingFrame({
    mode: 'escaping',
    locationIndex: 0,
    hidingElapsedMs: 24000,
    hidingElapsedSec: 22,
    maxDurationSec: 60,
    outcomeElapsedMs: HIDING_ESCAPE_DURATION_MS,
  });
  assert.equal(escapeDone.phase, 'resume_trail');
  assert.equal(escapeDone.heroBehindCoverZ, false);
  assert.equal(escapeDone.heroCoverRatio, 0);
  assert.equal(escapeDone.enemyVisible, false);
  assert.equal(escapeDone.outcomeReadyToTransition, true);

  // 60s expiry discovery -> peek -> eye-to-eye shock freeze -> recoil emerge -> confront -> BATTLE
  const eyeToEye = evaluateHidingFrame({
    mode: 'discovered',
    locationIndex: 2,
    hidingElapsedMs: 60000,
    hidingElapsedSec: 60,
    maxDurationSec: 60,
    outcomeElapsedMs: 950,
  });
  assert.equal(eyeToEye.phase, 'eye_to_eye');
  assert.equal(eyeToEye.confrontationFreeze, true);
  assert.equal(eyeToEye.heroMood, 'shocked');
  assert.equal(eyeToEye.heroCue, 'shock');
  assert.equal(eyeToEye.enemyAlertState, 'discovered');

  const recoil = evaluateHidingFrame({
    mode: 'discovered',
    locationIndex: 2,
    hidingElapsedMs: 61000,
    hidingElapsedSec: 60,
    maxDurationSec: 60,
    outcomeElapsedMs: 2050,
  });
  assert.equal(recoil.phase, 'recoil_emerge');
  assert.equal(recoil.heroMood, 'shocked');
  assert.equal(recoil.heroBehindCoverZ, false, 'Hero must physically scramble out from cover');
  assert.ok(recoil.heroOffsetX > recoil.coverOffsetX + 4);

  const confront = evaluateHidingFrame({
    mode: 'discovered',
    locationIndex: 2,
    hidingElapsedMs: 62000,
    hidingElapsedSec: 60,
    maxDurationSec: 60,
    outcomeElapsedMs: HIDING_DISCOVERY_DURATION_MS,
  });
  assert.equal(confront.phase, 'confront_enemy');
  assert.equal(confront.heroCoverRatio, 0);
  assert.equal(confront.outcomeReadyToTransition, true);
});

// 25.1 Randomized Enemies, Owl Sprite & Asset Icons Tests
test('25.1 Owl & Enemy Randomization', 'Owl asset & Energy/XP icons registered; encounters randomize across seeds while preserving slot 2 chest & balance', () => {
  assert.equal(resolveEnemySpriteKey('owl'), 'owl');
  assert.ok(ENEMY_SPRITE_IMAGES.owl.includes('owl_fe8a5740.png'));
  assert.ok(UI_ICON_IMAGES.energy.includes('Glowing_Forest_Energy_Badge_ed40ad77.png'));
  assert.ok(UI_ICON_IMAGES.xp.includes('Golden_XP_Crystal_Emblem-1_2b95ae1f.png'));

  const seenVisualTypes = new Set<string>();
  const sequences = new Set<string>();

  for (let seed = 1001; seed <= 1020; seed++) {
    const nodes = buildLocationNodes(seed, 0, new Set());
    const enemyNodes = nodes.filter((n) => n.type === 'enemy');
    assert.equal(enemyNodes.length, 3);
    assert.deepEqual(
      enemyNodes.map((n) => n.enemySlot),
      [1, 2, 3]
    );
    enemyNodes.forEach((n) => {
      assert.ok(n.enemyVisualType);
      seenVisualTypes.add(n.enemyVisualType!);
    });
    sequences.add(enemyNodes.map((n) => n.enemyVisualType).join(','));
  }

  assert.ok(seenVisualTypes.has('owl'), 'Owl must appear in randomized enemy spawns');
  assert.ok(seenVisualTypes.has('wolf'), 'Wolf must appear in randomized enemy spawns');
  assert.ok(seenVisualTypes.has('mushroom'), 'Mushroom must appear in randomized enemy spawns');
  assert.ok(seenVisualTypes.has('guardian'), 'Guardian must appear in randomized enemy spawns');
  assert.ok(sequences.size > 1, 'Enemy sequences must vary across runs');

  // Verify encounter resolution preserves exact requiredCells, xpReward, and slot 2 chest drop
  let s = selectCharacter(createInitialState(777), 'lyra');
  s = recordSteps(s, 1000, 'simulation'); // 10 cells
  const firstEnemyNode = s.locationProgress[0].nodes.find((n) => n.type === 'enemy' && n.enemySlot === 1)!;
  const mappedEnemy1 = getEnemyForNode(0, firstEnemyNode, 1)!;
  assert.equal(mappedEnemy1.requiredCells, 2);
  assert.equal(mappedEnemy1.xpReward, 5);
  assert.equal(mappedEnemy1.visualType, firstEnemyNode.enemyVisualType);

  let chestLoopSafety = 0;
  while (s.scene !== 'CHEST_DISCOVERY' && chestLoopSafety < 10) {
    chestLoopSafety += 1;
    s = advanceTrail(s);
    if (s.scene === 'RESTING') {
      s = restWithEnergyCells(s, 2);
      s = advanceTrail(s);
    }
    if (s.scene === 'OBSTACLE') s = clearActiveObstacle(s);
    else if (s.scene === 'ENCOUNTER') {
      const active = getActiveEncounterEnemy(s)!;
      assert.equal(active.visualType, s.locationProgress[0].nodes[s.locationProgress[0].nodeCursor].enemyVisualType);
      s = startBattle(s);
      s = resolveBattle(s);
    }
  }
  assert.equal(s.scene, 'CHEST_DISCOVERY');
  assert.equal(s.chests.length, 1);
});

// 25.2 Automatic Journey Exploration & Pause/Resume State Machine Tests
test('25.2 Auto Journey & Pause/Resume', 'Join Trail activates auto-walk, Pause blocks auto-resume across events, Defeat pauses safely, and zero fake steps/XP are generated', () => {
  let s = selectCharacter(createInitialState(501), 'kaelen');
  assert.equal(s.journeyAutoState, 'not_started');

  const stepsBefore = s.totalSteps;
  const cellsBefore = s.energyCells;
  const xpBefore = s.xp;

  s = joinTrail(s);
  assert.equal(s.journeyAutoState, 'active');
  assert.equal(s.totalSteps, stepsBefore);
  assert.equal(s.energyCells, cellsBefore);
  assert.equal(s.xp, xpBefore);

  // Pause blocks auto-resume across obstacle clear, battle win, chest store, and rest leave
  s = pauseJourney(s);
  assert.equal(s.journeyAutoState, 'paused');

  s = advanceTrail(s); // obs 0
  s = clearActiveObstacle(s);
  assert.equal(s.scene, 'JOURNEY');
  assert.equal(s.journeyAutoState, 'paused');

  s = startResting(s, 500000);
  s = leaveResting(s);
  assert.equal(s.scene, 'JOURNEY');
  assert.equal(s.journeyAutoState, 'paused');

  // Resume activates auto-journey again without mutating steps/energy/xp
  s = resumeJourney(s);
  assert.equal(s.journeyAutoState, 'active');
  assert.equal(s.totalSteps, stepsBefore);

  // Defeat safely pauses active auto-journey so player isn't trapped in a defeat loop
  while (s.scene !== 'ENCOUNTER') {
    s = advanceTrail(s);
    if (s.scene === 'OBSTACLE') s = clearActiveObstacle(s);
  } // enemy 1 (requires 2 cells, player has 0)
  s = startBattle(s);
  s = resolveBattle(s);
  assert.equal(s.lastBattleSummary?.victory, false);
  assert.equal(s.scene, 'JOURNEY');
  assert.equal(s.journeyAutoState, 'paused');
});

// 25.3 Cinematic Campfire Rest & Wake-Up Choreography Tests
test('25.3 Campfire Rest & Wake-Up', 'Hero walks to chair, stows weapon, sits, reclines & sleeps; waking opens eyes, stands, retrieves weapon, and exits cleanly', () => {
  const approach = evaluateCampfireRestFrame({
    mode: 'resting',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: 220,
    wakeElapsedMs: 0,
  });
  assert.equal(approach.phase, 'approach_camp');
  assert.equal(approach.weaponInHand, true);
  assert.equal(approach.weaponStowedAtChair, false);

  const stow = evaluateCampfireRestFrame({
    mode: 'resting',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: CAMPFIRE_ENTRY_TIMINGS.stowEndMs - 80,
    wakeElapsedMs: 0,
  });
  assert.equal(stow.phase, 'stow_weapon');
  assert.equal(stow.weaponInHand, false);
  assert.equal(stow.weaponStowedAtChair, true);

  const sit = evaluateCampfireRestFrame({
    mode: 'resting',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: CAMPFIRE_ENTRY_TIMINGS.sitEndMs - 40,
    wakeElapsedMs: 0,
  });
  assert.equal(sit.phase, 'sit_down');
  assert.ok(sit.seatedRatio > 0.8 && sit.kneeBend > 0.7);
  assert.equal(sit.weaponInHand, false);

  const sleep = evaluateCampfireRestFrame({
    mode: 'resting',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: CAMPFIRE_ENTRY_TIMINGS.reclineEndMs + 1000,
    wakeElapsedMs: 0,
  });
  assert.equal(sleep.phase, 'sleeping');
  assert.equal(sleep.eyesClosed, true);
  assert.equal(sleep.showSleepZzz, true);
  assert.ok(sleep.reclineDeg < -10);
  assert.equal(sleep.weaponInHand, false);
  assert.equal(sleep.weaponStowedAtChair, true);

  // Wake-up sequence: open eyes -> sit upright -> stand up -> retrieve weapon -> ready
  const wakeOpen = evaluateCampfireRestFrame({
    mode: 'waking',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: 4000,
    wakeElapsedMs: CAMPFIRE_WAKE_TIMINGS.openEyesEndMs - 40,
  });
  assert.equal(wakeOpen.phase, 'open_eyes');
  assert.equal(wakeOpen.eyesClosed, false);
  assert.equal(wakeOpen.showSleepZzz, false);

  const wakeStand = evaluateCampfireRestFrame({
    mode: 'waking',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: 4000,
    wakeElapsedMs: CAMPFIRE_WAKE_TIMINGS.standUpEndMs - 40,
  });
  assert.equal(wakeStand.phase, 'stand_up');
  assert.ok(wakeStand.seatedRatio < 0.25);

  const wakeRetrieve = evaluateCampfireRestFrame({
    mode: 'waking',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: 4000,
    wakeElapsedMs: CAMPFIRE_WAKE_TIMINGS.retrieveEndMs - 60,
  });
  assert.equal(wakeRetrieve.phase, 'retrieve_weapon');
  assert.equal(wakeRetrieve.weaponInHand, true);
  assert.equal(wakeRetrieve.weaponStowedAtChair, false);

  const wakeDone = evaluateCampfireRestFrame({
    mode: 'waking',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: 4000,
    wakeElapsedMs: CAMPFIRE_WAKE_DURATION_MS + 10,
  });
  assert.equal(wakeDone.readyToLeaveCamp, true);
  assert.equal(wakeDone.weaponInHand, true);
  assert.equal(wakeDone.seatedRatio, 0);

  // UI restWithEnergyCells(..., false) stays in RESTING until wake animation calls leaveResting
  let s = selectCharacter(createInitialState(601), 'orin');
  s = recordSteps(s, 300, 'simulation');
  s = { ...s, currentStamina: 0 };
  s = startResting(s, 1000);
  s = restWithEnergyCells(s, 2, false);
  assert.equal(s.currentStamina, 100);
  assert.equal(s.scene, 'RESTING');
  s = leaveResting(s);
  assert.equal(s.scene, 'JOURNEY');
});

// 26.1 Obstacle-Specific Strike/Break Choreography & Auto-Walk Separation Tests
test('26.1 Obstacle Strike & Separation', 'Fallen logs, wooden barricades, and smashable stones execute weapon-adapted strike & break without jumping; obstacles never auto-clear', () => {
  const destructibleKinds: ObstacleInteractionKind[] = [
    'strike_break_log',
    'strike_break_wood_barrier',
    'smash_stone',
  ];

  for (const kind of destructibleKinds) {
    for (const style of ['sword', 'bow', 'magic_staff', 'physical_staff', 'knife', 'unarmed'] as const) {
      const duration = getObstacleDurationMs(kind);
      const frames = [];
      for (let ms = 0; ms <= duration; ms += 25) {
        frames.push(evaluateObstacleChoreography(kind, ms, style));
      }

      // Never jumps over fallen logs, barricades, or smashable stones
      assert.ok(
        frames.every((f) => f.jumpPx === 0),
        `${kind} (${style}) must never jump`
      );
      assert.ok(frames.some((f) => f.phase === 'prepare'), `${kind} (${style}) must prepare`);
      assert.ok(frames.some((f) => f.phase === 'crossing'), `${kind} (${style}) must execute strike`);
      assert.ok(frames.some((f) => f.phase === 'land'), `${kind} (${style}) must show impact/break`);
      assert.ok(frames.some((f) => f.phase === 'recover'), `${kind} (${style}) must recover & walk past`);

      const prepareFrames = frames.filter((f) => f.phase === 'prepare');
      const crossing = frames.filter((f) => f.phase === 'crossing');
      if (style === 'bow') {
        assert.ok(
          prepareFrames.some((f) => f.bowDrawProgress > 0.7 && f.bowArrowNocked),
          `${kind} bow strike must draw arrow in wind-up`
        );
        assert.ok(
          crossing.some((f) => f.magicProjectileProgress > 0.2 && !f.bowArrowNocked),
          `${kind} bow strike must release arrow in flight`
        );
      } else if (style === 'magic_staff') {
        assert.ok(
          prepareFrames.some((f) => f.castGatherProgress > 0.6),
          `${kind} magic staff must gather spell energy in wind-up`
        );
        assert.ok(
          crossing.some((f) => f.magicProjectileProgress > 0.2),
          `${kind} magic staff must cast bolt`
        );
      } else {
        assert.ok(
          crossing.some((f) => f.swingArcProgress > 0.3 || f.thrustOffsetPx > 0),
          `${kind} melee (${style}) must swing or thrust`
        );
      }

      const breakFrames = frames.filter((f) => f.phase === 'land');
      assert.ok(
        breakFrames.some((f) => f.crackOpacity > 0.5 && f.splitProgress > 0.5),
        `${kind} (${style}) must visibly crack & split`
      );
      const last = frames[frames.length - 1];
      assert.equal(last.staysIntactBehind, false);
      assert.ok(last.heroAdvanceRatio > OBSTACLE_SPATIAL_ANCHORS[kind].centerRatio);
    }
  }

  // Auto-travel stops at obstacle without clearing; clears only when player clears; respects manual pause
  let s = selectCharacter(createInitialState(881), 'kaelen');
  s = joinTrail(s);
  assert.equal(s.journeyAutoState, 'active');
  s = advanceTrail(s);
  assert.equal(s.scene, 'OBSTACLE');
  assert.equal(s.locationProgress[0].obstaclesCleared, 0);
  const xpBeforeObstacle = s.xp;

  // Clearing once awards +4 XP and returns to JOURNEY while keeping auto state active
  s = clearActiveObstacle(s);
  assert.equal(s.scene, 'JOURNEY');
  assert.equal(s.locationProgress[0].obstaclesCleared, 1);
  assert.equal(s.xp, xpBeforeObstacle + 4);
  assert.equal(s.journeyAutoState, 'active');

  // Calling clearActiveObstacle when not in OBSTACLE is a no-op (prevents duplicate rewards)
  const sNoDup = clearActiveObstacle(s);
  assert.equal(sNoDup.xp, s.xp);
  assert.equal(sNoDup.locationProgress[0].obstaclesCleared, 1);

  // Manual pause before clearing obstacle keeps journey paused after clearing
  s = advanceTrail(s);
  assert.equal(s.scene, 'OBSTACLE');
  s = pauseJourney(s);
  assert.equal(s.journeyAutoState, 'paused');
  s = clearActiveObstacle(s);
  assert.equal(s.scene, 'JOURNEY');
  assert.equal(s.journeyAutoState, 'paused');
});

// 26.2 Weather & Day/Night Region System Tests
test('26.2 Weather & Day/Night Regions', 'Smooth transitions across all 4 regions with distinct profiles, night readability lift, and zero gameplay side-effects', () => {
  for (const locIdx of [0, 1, 2, 3] as const) {
    assert.ok(REGION_ATMOSPHERE_PROFILES[locIdx]);

    // Check smooth gradual evolution over a 3-minute cycle (sampled every 3s)
    const frames = [];
    for (let t = 0; t <= 180_000; t += 3000) {
      frames.push(
        evaluateAtmosphereFrame({
          locationIndex: locIdx,
          nowMs: t,
          runSeed: 48271,
          previewMode: 'auto',
        })
      );
    }

    assert.ok(frames.some((f) => f.weatherCondition === 'clear'), `Loc ${locIdx} must experience clear weather`);
    assert.ok(frames.some((f) => f.weatherCondition === 'rain'), `Loc ${locIdx} must experience rain`);
    assert.ok(frames.some((f) => f.timeOfDay === 'day'), `Loc ${locIdx} must experience day`);
    assert.ok(frames.some((f) => f.timeOfDay === 'night'), `Loc ${locIdx} must experience night`);
    assert.ok(
      frames.every((f) => !f.timeOfDay || f.nightReadabilityLift >= 0.42),
      `Loc ${locIdx} must always preserve readability`
    );

    const nightFrame = evaluateAtmosphereFrame({
      locationIndex: locIdx,
      nowMs: 1000,
      previewMode: 'clear_night',
    });
    assert.equal(nightFrame.timeOfDay, 'night');
    assert.ok(nightFrame.nightReadabilityLift > 0.9, 'Nighttime must keep path & character readable');

    const heavyRainFrame = evaluateAtmosphereFrame({
      locationIndex: locIdx,
      nowMs: 1000,
      previewMode: 'heavy_rain_day',
    });
    assert.equal(heavyRainFrame.weatherCondition, 'rain');
    assert.ok(heavyRainFrame.rainIntensity > 0.5);
  }

  // Regional identity differences
  const wildsRain = evaluateAtmosphereFrame({ locationIndex: 0, nowMs: 1000, previewMode: 'heavy_rain_day' });
  const highlandsRain = evaluateAtmosphereFrame({ locationIndex: 3, nowMs: 1000, previewMode: 'heavy_rain_day' });
  assert.ok(highlandsRain.windAngleDeg > wildsRain.windAngleDeg, 'Moonveil Highlands rain must slant more with wind than sheltered Whispering Wilds');
  assert.ok(highlandsRain.rainIntensity > wildsRain.rainIntensity, 'Canopy in Whispering Wilds softens peak rain intensity');

  const wildsNight = evaluateAtmosphereFrame({ locationIndex: 0, nowMs: 1000, previewMode: 'clear_night' });
  const highlandsNight = evaluateAtmosphereFrame({ locationIndex: 3, nowMs: 1000, previewMode: 'clear_night' });
  assert.ok(wildsNight.fireflyOpacity > highlandsNight.fireflyOpacity, 'Whispering Wilds emphasizes forest fireflies');
  assert.ok(highlandsNight.starOpacity > wildsNight.starOpacity, 'Moonveil Highlands has wider open starfield');

  // Preview mode changes never mutate steps, Energy Cells, XP, or stamina
  assert.equal(getWeatherPreviewLabel('auto'), 'Natural Auto Cycle');
  let s = selectCharacter(createInitialState(999), 'lyra');
  s = recordSteps(s, 150, 'simulation');
  const next = setWeatherPreviewMode(s, 'rainy_night');
  assert.equal(next.weatherPreviewMode, 'rainy_night');
  assert.equal(next.totalSteps, s.totalSteps);
  assert.equal(next.energyCells, s.energyCells);
  assert.equal(next.xp, s.xp);
  assert.equal(next.currentStamina, s.currentStamina);
});

// 27.1 Multi-Section Environment Progression, Path-Following & Camera Bounds Tests
test('27.1 Multi-Section Path & Camera', 'All 4 realms partition into 4 connected sections with grounded path splines, same-section engagements, and zero-bleed camera bounds', () => {
  for (const locIdx of [0, 1, 2, 3] as const) {
    const sections = REGION_SECTIONS[locIdx];
    assert.equal(sections.length, 4, `Loc ${locIdx} must define 4 connected sections`);

    sections.forEach((sec, idx) => {
      assert.equal(sec.sectionIndex, idx);
      assert.ok(sec.waypoints.length >= 4, `Section ${sec.id} needs >= 4 calibrated waypoints`);
      assert.ok(sec.imageSrc.startsWith('/'), `Section ${sec.id} must define an image path`);
      assert.ok(sec.baseCameraZoom >= 1.0, `Section ${sec.id} camera zoom must be >= 1`);
      assert.equal(sec.tStart, idx * 0.25);
      assert.equal(sec.tEnd, (idx + 1) * 0.25);
      assert.equal(getSectionAtGlobalT(locIdx, sec.tStart + 0.01).sectionIndex, idx);
    });

    // Verify nodeCursor 0..8 mapping across sections and same-section engagement safety
    for (let cursor = 0; cursor <= 8; cursor += 1) {
      const heroT = nodeCursorToPathT(cursor);
      const heroSample = sampleRouteAt(locIdx, heroT);
      const expectedSection = getSectionForNodeCursor(locIdx, cursor);
      assert.equal(heroSample.sectionIndex, expectedSection.sectionIndex);
      assert.ok(
        heroSample.xPct >= 8 && heroSample.xPct <= 92,
        `Loc ${locIdx} cursor ${cursor} hero xPct=${heroSample.xPct} out of walkable bounds`
      );
      assert.ok(
        heroSample.bottomPct >= 2 && heroSample.bottomPct <= 58,
        `Loc ${locIdx} cursor ${cursor} hero bottomPct=${heroSample.bottomPct} out of ground bounds`
      );
      assert.ok(heroSample.scale >= 0.54);

      const lookAhead = sampleSectionLookAhead(locIdx, heroT);
      assert.equal(
        lookAhead.sectionIndex,
        heroSample.sectionIndex,
        `Look-ahead must remain in section ${heroSample.sectionIndex} at cursor ${cursor}`
      );

      if (cursor < 8) {
        const aheadT = getAheadTargetT(locIdx, heroT);
        const aheadSample = sampleRouteAt(locIdx, aheadT);
        assert.equal(
          aheadSample.sectionIndex,
          heroSample.sectionIndex,
          `Ahead engagement target must stay in same section at Loc ${locIdx} cursor ${cursor}`
        );
        const nextT = getNextTrailTargetT(cursor);
        assert.ok(nextT > heroT, `Next target T must advance past cursor ${cursor}`);
      }

      // Camera bounds check on both portrait mobile (390x680) and desktop (1280x720)
      for (const [vw, vh] of [
        [390, 680],
        [1280, 720],
      ] as const) {
        const cam = computeTrailCamera(locIdx, heroSample, vw, vh);
        assert.ok(cam.worldWidthPx >= vw - 0.01);
        assert.ok(cam.worldHeightPx >= vh - 0.01);
        assert.ok(cam.offsetX <= 0.01 && cam.offsetX >= vw - cam.worldWidthPx - 0.01);
        assert.ok(cam.offsetY <= 0.01 && cam.offsetY >= vh - cam.worldHeightPx - 0.01);
        assert.ok(cam.panProgressX >= 0 && cam.panProgressX <= 1);
        assert.ok(cam.panProgressY >= 0 && cam.panProgressY <= 1);
      }
    }
  }

  // Cross-section progression preserves exact nodeCursor across pause/resume
  let s = selectCharacter(createInitialState(4242), 'orin');
  s = joinTrail(s);
  s = advanceTrail(s); // nodeCursor 0 -> 1 (Section 0)
  if (s.scene === 'OBSTACLE') s = clearActiveObstacle(s);
  s = advanceTrail(s); // nodeCursor 1 -> 2 (crosses into Section 1)
  if (s.scene === 'OBSTACLE') s = clearActiveObstacle(s);
  const cursorBeforePause = s.locationProgress[0].nodeCursor;
  assert.ok(cursorBeforePause >= 2, 'Character should cross into Section 1');
  s = pauseJourney(s);
  assert.equal(s.locationProgress[0].nodeCursor, cursorBeforePause);
  s = resumeJourney(s);
  assert.equal(s.locationProgress[0].nodeCursor, cursorBeforePause);
});

// 27.2 Geographical Path-Following, Terrain, Width-Bounded Obstacles & Natural Pacing Tests
test('27.2 Path-Following, Spline Landings & Pacing', 'Every section calibrates walkable half-widths & terrain; stop/target/landing share same section; jump landings stay on spline; legs pace smoothly >= 5s', () => {
  const validTerrains = new Set(['trail', 'bridge', 'stairs', 'ledge', 'courtyard']);

  for (const locIdx of [0, 1, 2, 3] as const) {
    // 1. All 4 sections per region have valid terrain, walkable width >= 2.6%, and bounded waypoints
    for (const sec of REGION_SECTIONS[locIdx]) {
      for (const wp of sec.waypoints) {
        assert.ok(wp.xPct >= 5 && wp.xPct <= 95, `${sec.id} waypoint xPct=${wp.xPct} out of bounds`);
        assert.ok(wp.bottomPct >= 2 && wp.bottomPct <= 60, `${sec.id} waypoint bottomPct=${wp.bottomPct} out of bounds`);
        assert.ok((wp.halfWidthPct ?? 0) >= 2.6, `${sec.id} waypoint halfWidthPct too narrow`);
        assert.ok(wp.terrain && validTerrains.has(wp.terrain), `${sec.id} missing valid terrain`);
      }
    }

    // 2. Monotonic progression & same-section alignment for stop -> target -> landing
    for (let cursor = 0; cursor <= 7; cursor += 1) {
      const startT = nodeCursorToPathT(cursor);
      const stopT = getLegStopT(cursor);
      const targetT = getEngagementTargetT(locIdx, cursor);
      const landingT = getObstacleLandingT(cursor);

      assert.ok(startT < stopT, `Loc ${locIdx} cursor ${cursor}: startT (${startT}) < stopT (${stopT})`);
      assert.ok(stopT < targetT, `Loc ${locIdx} cursor ${cursor}: stopT (${stopT}) < targetT (${targetT})`);
      assert.ok(targetT <= landingT, `Loc ${locIdx} cursor ${cursor}: targetT (${targetT}) <= landingT (${landingT})`);

      const stopSample = sampleRouteAt(locIdx, stopT);
      const targetSample = sampleRouteAt(locIdx, targetT);
      const landingSample = sampleRouteAt(locIdx, landingT);

      assert.equal(
        stopSample.sectionIndex,
        targetSample.sectionIndex,
        `Loc ${locIdx} cursor ${cursor}: stop and target must share sectionIndex`
      );
      assert.equal(
        targetSample.sectionIndex,
        landingSample.sectionIndex,
        `Loc ${locIdx} cursor ${cursor}: target and landing must share sectionIndex`
      );

      // 3. Spline-locked obstacle landing stays within <= 0.5% of the continuing path centerline
      const jumpLanding = sampleObstacleTraversalAt(locIdx, cursor, 1.86);
      const distFromPath = Math.hypot(
        jumpLanding.boundedX - landingSample.xPct,
        jumpLanding.bottomPct - landingSample.bottomPct
      );
      assert.ok(
        distFromPath <= 0.5,
        `Loc ${locIdx} cursor ${cursor}: spline landing drifted ${distFromPath.toFixed(2)}% off path`
      );

      // 4. Engagement offsets never leave ±halfWidthPct * 0.45 of the calibrated road centerline
      const layout = computeEngagementPositions(stopSample, targetSample, 1);
      const heroShift = Math.abs(layout.heroX - stopSample.xPct);
      const targetShift = Math.abs(layout.targetX - targetSample.xPct);
      assert.ok(
        heroShift <= stopSample.halfWidthPct * 0.45 + 0.001,
        `Loc ${locIdx} cursor ${cursor}: hero shifted ${heroShift.toFixed(2)}% outside halfWidthPct=${stopSample.halfWidthPct}`
      );
      assert.ok(
        targetShift <= targetSample.halfWidthPct * 0.45 + 0.001,
        `Loc ${locIdx} cursor ${cursor}: target shifted ${targetShift.toFixed(2)}% outside halfWidthPct=${targetSample.halfWidthPct}`
      );

      // 5. Natural exploration pacing: never < 5000ms (no 1.5-2s spam), faster stats walk quicker
      const slowPace = computeLegWalkPacing(locIdx, startT, stopT, 3, cursor);
      const fastPace = computeLegWalkPacing(locIdx, startT, stopT, 20, cursor);
      assert.ok(
        slowPace.walkDurationMs >= 5000 && slowPace.walkDurationMs <= 10800,
        `Loc ${locIdx} cursor ${cursor}: slowPace duration=${slowPace.walkDurationMs}ms out of 5.0-10.8s range`
      );
      assert.ok(
        fastPace.walkDurationMs >= 5000 && fastPace.walkDurationMs <= 10800,
        `Loc ${locIdx} cursor ${cursor}: fastPace duration=${fastPace.walkDurationMs}ms out of 5.0-10.8s range`
      );
      assert.ok(
        fastPace.walkDurationMs <= slowPace.walkDurationMs,
        `Higher speed should never walk slower than base speed`
      );
      assert.ok(slowPace.strideCycles >= 6 && fastPace.strideCycles >= 6);
    }

    // 6. Section transitions begin cleanly at section entry milestones
    assert.equal(nodeCursorToPathT(0), 0.012);
    assert.equal(nodeCursorToPathT(2), 0.254);
    assert.equal(nodeCursorToPathT(4), 0.504);
    assert.equal(nodeCursorToPathT(5), 0.754);
  }
});

// 28.1 Chest Opening Visual Choreography, Enemy Entrances/Dialogue, Weather States & Section Entry Pacing
test('28.1 Immersion: Chest Opening, Enemy Entrances, All Weather States & Section Entries', 'Chest animation phases & atomic unlock; enemy entrances & ambush dialogue skip; all 5 weather conditions & 10 presets; section entry & bridge spans', () => {
  // 1. Chest opening choreography timeline
  const approach = evaluateChestOpeningFrame(150, true);
  assert.equal(approach.phase, 'approach');
  assert.equal(approach.lidAngleDeg, 0);

  const latch = evaluateChestOpeningFrame(600, true);
  assert.equal(latch.phase, 'unlock_latch');
  assert.ok(latch.unlockBurst > 0);

  const lidOpen = evaluateChestOpeningFrame(1200, true);
  assert.equal(lidOpen.phase, 'lid_opening');
  assert.ok(lidOpen.lidAngleDeg < -20);

  const emerge = evaluateChestOpeningFrame(1900, true);
  assert.equal(emerge.phase, 'item_emerge');
  assert.ok(emerge.itemOpacity > 0.5 && emerge.itemRisePx > 20 && emerge.showRewardBanner);

  const hover = evaluateChestOpeningFrame(2400, true);
  assert.equal(hover.phase, 'item_hover');
  assert.equal(hover.itemOpacity, 1);

  const flyBag = evaluateChestOpeningFrame(3050, true);
  assert.equal(flyBag.phase, 'fly_to_bag');
  assert.ok(flyBag.flyToBagX > 10);

  const done = evaluateChestOpeningFrame(CHEST_OPENING_DURATION_MS, true);
  assert.equal(done.phase, 'complete');
  assert.equal(done.done, true);
  assert.ok(done.lidAngleDeg <= -73.9);

  // Atomic chest unlock safety: insufficient cells preserves locked chest; sufficient cells deducts once
  let chestState = selectCharacter(createInitialState(9001), 'kaelen');
  chestState = {
    ...chestState,
    energyCells: 2,
    chests: [
      {
        id: 'chest_test_1',
        locationIndex: 0,
        locationName: 'Whispering Wilds',
        tier: 1,
        unlocked: false,
        unlockedWeaponId: null,
        obtainedAt: 1000,
      },
    ],
  };
  const blockedUnlock = unlockChest(chestState, 'chest_test_1');
  assert.equal(blockedUnlock.energyCells, 2);
  assert.equal(blockedUnlock.chests[0].unlocked, false);

  const fundedUnlock = unlockChest({ ...chestState, energyCells: 6 }, 'chest_test_1');
  assert.equal(fundedUnlock.energyCells, 2);
  assert.equal(fundedUnlock.chests[0].unlocked, true);
  assert.ok(fundedUnlock.chests[0].unlockedWeaponId !== null);
  const doubleUnlockNoop = unlockChest(fundedUnlock, 'chest_test_1');
  assert.equal(doubleUnlockNoop.energyCells, 2);

  // 2. Enemy archetype entrances & short encounter dialogue (+ ambush skip)
  for (const visual of ['owl', 'wolf', 'guardian', 'mushroom'] as const) {
    const dur = getEnemyEntranceDurationMs(visual);
    const startFrame = evaluateEnemyEntranceFrame(visual, 40);
    const midFrame = evaluateEnemyEntranceFrame(visual, Math.round(dur * 0.45));
    const endFrame = evaluateEnemyEntranceFrame(visual, dur + 40);

    assert.equal(startFrame.settled, false);
    assert.ok(startFrame.offsetX > midFrame.offsetX);
    assert.equal(endFrame.settled, true);
    assert.equal(endFrame.offsetX, 0);
    assert.equal(endFrame.opacity, 1);

    const dialogue = getEncounterDialogue({
      locationIndex: 0,
      enemy: {
        id: `test_${visual}`,
        slotIndex: 1,
        name: `Test ${visual}`,
        enemyClass: 'Scout',
        difficultyLabel: 'Scout',
        requiredCells: 3,
        xpReward: 40,
        visualType: visual,
        lore: 'Test lore',
      },
      enemySlot: 1,
    });
    assert.ok(dialogue !== null && dialogue.line.length > 0);

    const ambushDialogue = getEncounterDialogue({
      locationIndex: 0,
      enemy: {
        id: `test_${visual}`,
        slotIndex: 1,
        name: `Test ${visual}`,
        enemyClass: 'Scout',
        difficultyLabel: 'Scout',
        requiredCells: 3,
        xpReward: 40,
        visualType: visual,
        lore: 'Test lore',
      },
      enemySlot: 1,
      ambush: true,
    });
    assert.equal(ambushDialogue, null);
  }

  // 3. Weather engine hits all 5 conditions over auto cycle + all 10 preview presets
  const observedConditions = new Set<string>();
  for (let sec = 0; sec < 180; sec += 2) {
    const f = evaluateAtmosphereFrame({
      locationIndex: 1,
      nowMs: sec * 1000,
      runSeed: 12345,
      previewMode: 'auto',
    });
    observedConditions.add(f.weatherCondition);
  }
  for (const expected of ['clear', 'cloudy', 'overcast', 'windy', 'rain'] as const) {
    assert.ok(
      observedConditions.has(expected),
      `Expected auto cycle to reach weatherCondition=${expected}`
    );
  }

  const presetChecks = [
    ['clear_day', 'clear', 'day'],
    ['cloudy_day', 'cloudy', 'day'],
    ['overcast_day', 'overcast', 'day'],
    ['windy_day', 'windy', 'day'],
    ['drizzle_day', 'rain', 'day'],
    ['heavy_rain_day', 'rain', 'day'],
    ['sunset_dusk', 'clear', 'dusk'],
    ['clear_night', 'clear', 'night'],
    ['rainy_night', 'rain', 'night'],
  ] as const;

  let wxState = selectCharacter(createInitialState(777), 'lyra');
  wxState = recordSteps(wxState, 250, 'simulation');
  const snapSteps = wxState.totalSteps;
  const snapCells = wxState.energyCells;
  const snapXp = wxState.xp;
  const snapStam = wxState.currentStamina;

  for (const [mode, expectedCondition, expectedTod] of presetChecks) {
    assert.ok(getWeatherPreviewLabel(mode).length > 0);
    const frame = evaluateAtmosphereFrame({
      locationIndex: 2,
      nowMs: 50000,
      runSeed: 777,
      previewMode: mode,
    });
    assert.equal(frame.weatherCondition, expectedCondition, `Preset ${mode} condition mismatch`);
    assert.equal(frame.timeOfDay, expectedTod, `Preset ${mode} timeOfDay mismatch`);
    wxState = setWeatherPreviewMode(wxState, mode);
    assert.equal(wxState.totalSteps, snapSteps);
    assert.equal(wxState.energyCells, snapCells);
    assert.equal(wxState.xp, snapXp);
    assert.equal(wxState.currentStamina, snapStam);
  }

  // 4. Section entries & uninterrupted bridge/pass leg pacing
  assert.deepEqual(
    ([0, 1, 2, 3] as const).map((i) => getSectionEntryT(i)),
    [0.012, 0.254, 0.504, 0.754]
  );
  const bridgeStartT = nodeCursorToPathT(4);
  const bridgeStopT = getLegStopT(4);
  assert.ok(bridgeStopT - bridgeStartT >= 0.17, 'Bridge crossing leg should span full bridge before next stop');
  const bridgePacing = computeLegWalkPacing(0, bridgeStartT, bridgeStopT, 3, 4);
  assert.ok(bridgePacing.walkDurationMs >= 6000, 'Full bridge crossing should pace deliberately');
});

// 29.1 Single-Object Hiding, Coherent Campsite Placement, Chair Sitting/Standing & Asset Registry Tests
test('29.1 Hiding Cover, Resting Placement & Painted Assets', 'Enforces single hiding object on calibrated walkable trails, non-bridge campsite shoulders, complete sitting/standing weapon flow, and asset URLs', () => {
  // 1. Verify painted prop assets exist cleanly
  assert.equal(HIDING_COVER_IMAGES.boulder, OBSTACLE_SPRITE_IMAGES.rock);
  assert.ok(HIDING_COVER_IMAGES.cavern_outcrop.startsWith('/src/assets/images/'));
  assert.ok(HIDING_COVER_IMAGES.sandstone_ruin.startsWith('/src/assets/images/'));
  assert.ok(HIDING_COVER_IMAGES.celestial_ruin.startsWith('/src/assets/images/'));
  assert.ok(CAMP_PROP_IMAGES.chair.startsWith('/src/assets/images/'));
  assert.ok(CAMP_PROP_IMAGES.campfire.startsWith('/src/assets/images/'));

  // 2. Verify single-object hiding placement & choreography across all 4 regions and node cursors
  for (const locIdx of [0, 1, 2, 3] as const) {
    for (let cursor = 0; cursor <= 7; cursor += 1) {
      const heroPathT = nodeCursorToPathT(cursor);
      const placement = computeHidingWorldPlacement(locIdx, heroPathT);

      assert.ok(
        placement.coverX >= 12 && placement.coverX <= 82,
        `Loc ${locIdx} cursor ${cursor} coverX=${placement.coverX} out of bounds`
      );
      assert.ok(
        placement.coverBottom >= 3.5 && placement.coverBottom <= 56,
        `Loc ${locIdx} cursor ${cursor} coverBottom=${placement.coverBottom} out of bounds`
      );
      assert.ok(
        placement.behindCoverX >= 9.5 && placement.behindCoverX <= placement.coverX,
        `Loc ${locIdx} cursor ${cursor} behindCoverX must sit behind cover`
      );
      assert.ok(
        placement.enemyNearCoverX >= placement.coverX + 5.4 &&
          placement.enemyMidX >= placement.enemyNearCoverX + 3.8 &&
          placement.enemyFarX >= placement.enemyMidX + 4.0,
        `Loc ${locIdx} cursor ${cursor} enemy patrol must keep clear gap down the trail`
      );
      assert.ok(
        placement.enemyFarX <= 92,
        `Loc ${locIdx} cursor ${cursor} enemyFarX=${placement.enemyFarX} exceeded stage right bound`
      );

      // Campsite placement avoids narrow bridges whenever solid shoulders exist in the section
      const aheadSample = sampleRouteAt(locIdx, getAheadTargetT(locIdx, heroPathT));
      const camp = computeCampfireWorldPlacement(locIdx, heroPathT, aheadSample);
      assert.ok(
        camp.campX >= 18 && camp.campX <= 82,
        `Loc ${locIdx} cursor ${cursor} campX=${camp.campX} out of [18..82]`
      );
      assert.ok(
        camp.campBottom >= 3.5 && camp.campBottom <= 56,
        `Loc ${locIdx} cursor ${cursor} campBottom=${camp.campBottom} out of [3.5..56]`
      );
      const section = getSectionAtGlobalT(locIdx, heroPathT);
      const hasSolidShoulder = section.waypoints.some(
        (wp) => wp.terrain !== 'bridge' && (wp.halfWidthPct ?? 0) >= 4.4
      );
      if (hasSolidShoulder) {
        assert.notEqual(
          camp.terrain,
          'bridge',
          `Loc ${locIdx} cursor ${cursor} campsite must avoid bridge when solid shoulder exists`
        );
      }
    }

    // Hiding choreography strictly outputs coverCount === 1 and no decoy fields
    const activeFrame = evaluateHidingFrame({
      locationIndex: locIdx,
      mode: 'active_search',
      hidingElapsedMs: 12000,
      hidingElapsedSec: 12,
      maxDurationSec: 60,
      outcomeElapsedMs: 0,
    });
    assert.equal(activeFrame.coverCount, 1);
    assert.equal('decoyOffsetX' in activeFrame, false);
    assert.equal(activeFrame.heroBehindCoverZ, true);
    assert.equal(activeFrame.heroCoverRatio, 1);

    const escapeFrame = evaluateHidingFrame({
      locationIndex: locIdx,
      mode: 'escaping',
      hidingElapsedMs: 22000,
      hidingElapsedSec: 22,
      maxDurationSec: 60,
      outcomeElapsedMs: HIDING_ESCAPE_DURATION_MS,
    });
    assert.equal(escapeFrame.coverCount, 1);
    assert.equal(escapeFrame.outcomeReadyToTransition, true);
    assert.equal(escapeFrame.heroBehindCoverZ, false);

    const discoverFrame = evaluateHidingFrame({
      locationIndex: locIdx,
      mode: 'discovered',
      hidingElapsedMs: 60000,
      hidingElapsedSec: 60,
      maxDurationSec: 60,
      outcomeElapsedMs: HIDING_DISCOVERY_DURATION_MS,
    });
    assert.equal(discoverFrame.coverCount, 1);
    assert.equal(discoverFrame.outcomeReadyToTransition, true);
    assert.equal(discoverFrame.heroBehindCoverZ, false);
  }

  // 3. Verify campfire rest full sequence: stow weapon -> sit down -> sleep -> wake -> stand up -> retrieve weapon
  const restStow = evaluateCampfireRestFrame({
    mode: 'resting',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: CAMPFIRE_ENTRY_TIMINGS.approachEndMs + 480,
    wakeElapsedMs: 0,
  });
  assert.equal(restStow.phase, 'stow_weapon');
  assert.equal(restStow.weaponStowedAtChair, true);

  const restSit = evaluateCampfireRestFrame({
    mode: 'resting',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: CAMPFIRE_ENTRY_TIMINGS.stowEndMs + 360,
    wakeElapsedMs: 0,
  });
  assert.equal(restSit.phase, 'sit_down');
  assert.ok(restSit.seatedRatio > 0.2 && restSit.seatedRatio <= 1);
  assert.equal(restSit.heroFacing, 'left');

  const restSleep = evaluateCampfireRestFrame({
    mode: 'resting',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: 6000,
    wakeElapsedMs: 0,
  });
  assert.equal(restSleep.phase, 'sleeping');
  assert.equal(restSleep.seatedRatio, 1);
  assert.equal(restSleep.eyesClosed, true);
  assert.equal(restSleep.weaponInHand, false);
  assert.equal(restSleep.weaponStowedAtChair, true);

  const wakeOpenEyes = evaluateCampfireRestFrame({
    mode: 'waking',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: 6000,
    wakeElapsedMs: 250,
  });
  assert.equal(wakeOpenEyes.phase, 'open_eyes');
  assert.equal(wakeOpenEyes.eyesClosed, false);

  const wakeStand = evaluateCampfireRestFrame({
    mode: 'waking',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: 6000,
    wakeElapsedMs: CAMPFIRE_WAKE_TIMINGS.sitUprightEndMs + 280,
  });
  assert.equal(wakeStand.phase, 'stand_up');
  assert.ok(wakeStand.seatedRatio < 1 && wakeStand.seatedRatio >= 0);

  const wakeDone = evaluateCampfireRestFrame({
    mode: 'waking',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: 6000,
    wakeElapsedMs: CAMPFIRE_WAKE_DURATION_MS,
  });
  assert.equal(wakeDone.phase, 'ready_to_resume');
  assert.equal(wakeDone.seatedRatio, 0);
  assert.equal(wakeDone.weaponInHand, true);
  assert.equal(wakeDone.weaponStowedAtChair, false);
  assert.equal(wakeDone.readyToLeaveCamp, true);
});

// 30.1 Pixel-Calibrated Bridges, Shared Walkable Corridor Truth & Kaelen Alternating-Leg Kinematics
test('30.1 Bridge Deck Geometry, Corridor Truth & Kaelen Leg Rig', 'Bridge decks sit strictly above water/archways, shared corridor clamps contain all gameplay objects, and all 5 Kaelen stages alternate legs cleanly', () => {
  // 1. Loc 1 Section 2: Redesigned Crystal Bridge deck sits cleanly on upper arched stone walkway (above glowing river)
  const cavernBridgeWaypoints = REGION_SECTIONS[1][2].waypoints.filter((w) => w.terrain === 'bridge');
  assert.ok(cavernBridgeWaypoints.length >= 4);
  assert.ok(
    cavernBridgeWaypoints.every((w) => w.bottomPct >= 34.0),
    'Cavern bridge deck must sit on upper walkway above parapet/water'
  );
  assert.ok(
    Math.max(...cavernBridgeWaypoints.map((w) => w.bottomPct)) >= 45.0,
    'Cavern bridge crest must stay cleanly above arch water'
  );

  // 2. Loc 0 Section 2: Wooden Stream Bridge clears lower creekbank & right tree roots
  const streamBridgeWaypoints = REGION_SECTIONS[0][2].waypoints.filter((w) => w.terrain === 'bridge');
  assert.ok(streamBridgeWaypoints.every((w) => w.bottomPct >= 25.0));
  const streamExit = REGION_SECTIONS[0][2].waypoints[REGION_SECTIONS[0][2].waypoints.length - 1];
  assert.ok(streamExit.xPct <= 85.0, 'Wooden bridge exit must stay left of tree trunk roots');

  // 3. Loc 1 Section 1: Redesigned Crystal Hollow stays on dry curb-bordered stone walkway clear of stream
  const crystalBankTop = REGION_SECTIONS[1][1].waypoints.filter((w) => w.bottomPct >= 24.0);
  assert.ok(
    crystalBankTop.every((w) => w.xPct >= 52.0 && w.xPct <= 68.0),
    'Redesigned Crystal Hollow walkway must stay on dry stone path clear of stream and crystal walls'
  );

  // 4. Loc 3 Section 3: Crown Sanctuary plaza clears front balustrade
  const sanctuaryPlazaEntry = REGION_SECTIONS[3][3].waypoints[3];
  assert.ok(sanctuaryPlazaEntry.xPct <= 46.5, 'Crown Sanctuary entry must clear front stone balustrade');

  // 5. Shared corridor helper strictly contains engagements, jump trajectories & cover props across all realms
  for (const locIdx of [0, 1, 2, 3] as const) {
    for (let cursor = 0; cursor <= 7; cursor += 1) {
      const heroSample = sampleRouteAt(locIdx, getLegStopT(cursor));
      const targetSample = sampleRouteAt(locIdx, getEngagementTargetT(locIdx, cursor));
      const layout = computeEngagementPositions(heroSample, targetSample, 1);

      assert.ok(isPointInsideWalkableCorridor(heroSample, layout.heroX, 1.0));
      assert.ok(isPointInsideWalkableCorridor(targetSample, layout.targetX, 1.0));

      const jumpMid = sampleObstacleTraversalAt(locIdx, cursor, 1.0, 99);
      assert.ok(isPointInsideWalkableCorridor(jumpMid, jumpMid.boundedX, 1.0));

      const clampedExtremeLeft = clampToWalkableCorridor(heroSample, 0);
      const clampedExtremeRight = clampToWalkableCorridor(heroSample, 100);
      assert.ok(isPointInsideWalkableCorridor(heroSample, clampedExtremeLeft, 1.0));
      assert.ok(isPointInsideWalkableCorridor(heroSample, clampedExtremeRight, 1.0));
    }
  }

  // 6. Kaelen 5-stage articulated leg rigs alternate forward/back & passing lift without NaN
  for (const stage of [1, 2, 3, 4, 5] as const) {
    const legs = KAELEN_STAGE_RIGS[stage];
    assert.ok(legs.length >= 2, `Kaelen stage ${stage} must define >= 2 articulated legs`);

    for (const leg of legs) {
      assert.ok(leg.pivotX > 0 && leg.pivotX < 1);
      assert.ok(leg.pivotY > 0.5 && leg.pivotY < 1);
      assert.ok(leg.clipPoly.length >= 4 && leg.erasePoly.length >= 4);

      const idlePose = evaluateKaelenLegPose(leg, {
        walkCycleRad: 0,
        amplitude: 0,
        isStairs: false,
      });
      assert.equal(idlePose.rotateDeg, 0);
      assert.equal(idlePose.liftPct, 0);
    }

    const frontLead = legs.find((l) => l.phaseOffsetRad === 0)!;
    const opposingLeg = legs.find((l) => Math.abs(l.phaseOffsetRad - Math.PI) < 0.05)!;
    assert.ok(frontLead && opposingLeg, `Kaelen stage ${stage} must pair opposing stride phases`);

    // Mid-swing (theta = PI/2 -> sin = +1 on frontLead, -1 on opposingLeg)
    const pFrontReach = evaluateKaelenLegPose(frontLead, {
      walkCycleRad: Math.PI / 2,
      amplitude: 1,
      isStairs: false,
    });
    const pOppBack = evaluateKaelenLegPose(opposingLeg, {
      walkCycleRad: Math.PI / 2,
      amplitude: 1,
      isStairs: false,
    });
    assert.ok(
      pFrontReach.rotateDeg < -5 && pOppBack.rotateDeg > 5,
      `Kaelen stage ${stage} legs must swing in opposite directions`
    );

    // Passing vs Stance check (theta = 0 -> cos = +1 passing on frontLead, cos = -1 stance on opposingLeg)
    const pFrontPass = evaluateKaelenLegPose(frontLead, {
      walkCycleRad: 0,
      amplitude: 1,
      isStairs: false,
    });
    const pOppStance = evaluateKaelenLegPose(opposingLeg, {
      walkCycleRad: 0,
      amplitude: 1,
      isStairs: false,
    });
    const pFrontStairPass = evaluateKaelenLegPose(frontLead, {
      walkCycleRad: 0,
      amplitude: 1,
      isStairs: true,
    });
    assert.ok(pFrontPass.isPassing && pFrontPass.liftPct > 2);
    assert.ok(!pOppStance.isPassing && pOppStance.liftPct === 0);
    assert.ok(pFrontStairPass.liftPct > pFrontPass.liftPct, 'Stairs must lift passing foot higher');
    assert.ok(Number.isFinite(pFrontPass.rotateDeg) && Number.isFinite(pFrontPass.liftPct));
  }
});

// 31.1 Walking Validator: Normal/Slow/Brisk Cadence, Pause/Resume, Sample-Rate Invariance & Anti-Shaking
test('31.1 Walking Validator & Anti-Shake', 'Validates normal, slow, and brisk walking across 20Hz/60Hz, survives pauses & wake spikes, and rejects violent/rapid shaking', () => {
  const simulateWalk = (
    steps: number,
    stepIntervalMs: number,
    peakAmp: number,
    sampleDtMs: number,
    startMs = 1000
  ) => {
    const validator = createWalkingValidator();
    let totalConfirmed = 0;
    let firstConfirmMs: number | null = null;
    let t = startMs;
    const totalMs = steps * stepIntervalMs + 200;

    for (let elapsed = 0; elapsed <= totalMs; elapsed += sampleDtMs) {
      t = startMs + elapsed;
      const stridePhase = (elapsed % stepIntervalMs) / stepIntervalMs;
      // Realistic footstrike impulse centered at 25% of stride, quiet swing otherwise
      const impulse =
        stridePhase >= 0.12 && stridePhase <= 0.38
          ? Math.sin(((stridePhase - 0.12) / 0.26) * Math.PI) * peakAmp
          : -0.35 * peakAmp * Math.sin(stridePhase * Math.PI * 2);
      const res = validator.processSample({
        ax: 0.4,
        ay: 9.81 + impulse,
        az: 0.3,
        timestampMs: t,
        rotationDegPerSec: 32,
      });
      if (res.confirmedSteps > 0) {
        totalConfirmed += res.confirmedSteps;
        if (firstConfirmMs === null) firstConfirmMs = elapsed;
      }
    }
    return { validator, totalConfirmed, firstConfirmMs, endMs: t };
  };

  // Normal walk @ 60Hz (105 spm = 571ms interval)
  const normal60 = simulateWalk(12, 571, 2.8, 16.6);
  assert.ok(
    normal60.totalConfirmed >= 10 && normal60.totalConfirmed <= 13,
    `Expected ~12 confirmed steps at 60Hz, got ${normal60.totalConfirmed}`
  );
  assert.ok(
    normal60.firstConfirmMs !== null && normal60.firstConfirmMs < 1300,
    `Initial confirmation latency should be <1300ms, got ${normal60.firstConfirmMs}`
  );

  // Normal walk @ 20Hz (50ms polling) -> rate-independent filter must still work
  const normal20 = simulateWalk(12, 571, 2.8, 50);
  assert.ok(
    normal20.totalConfirmed >= 10 && normal20.totalConfirmed <= 13,
    `Expected ~12 confirmed steps at 20Hz, got ${normal20.totalConfirmed}`
  );

  // Slow gentle walk (~50 spm = 1200ms interval, gentle 1.35 m/s² pocket impulse)
  const slowWalk = simulateWalk(8, 1200, 1.35, 20);
  assert.ok(
    slowWalk.totalConfirmed >= 6 && slowWalk.totalConfirmed <= 9,
    `Slow walk must not be unfairly penalized, got ${slowWalk.totalConfirmed}`
  );

  // Brisk walk (~145 spm = 415ms interval)
  const briskWalk = simulateWalk(10, 415, 4.2, 20);
  assert.ok(
    briskWalk.totalConfirmed >= 8 && briskWalk.totalConfirmed <= 11,
    `Brisk walk must be accepted cleanly, got ${briskWalk.totalConfirmed}`
  );

  // Pause & Resume + Wake-up spike resilience
  const vResume = createWalkingValidator();
  let t = 5000;
  let resumedSteps = 0;
  for (let s = 0; s < 5; s++) {
    for (let k = 0; k < 28; k++) {
      const p = k / 28;
      const imp = p < 0.35 ? Math.sin((p / 0.35) * Math.PI) * 2.9 : -0.4;
      resumedSteps += vResume.processSample({
        ax: 0.2,
        ay: 9.81 + imp,
        az: 0.2,
        timestampMs: t,
      }).confirmedSteps;
      t += 20;
    }
  }
  assert.ok(resumedSteps >= 4);

  // Simulate screen lock / tab hide for 4 seconds + jarring wake-up pocket grab spike
  vResume.resetForResume();
  t += 4000;
  const wakeSpike = vResume.processSample({
    ax: 4.5,
    ay: 24.0,
    az: -3.2,
    timestampMs: t,
    rotationDegPerSec: 220,
  });
  assert.equal(wakeSpike.confirmedSteps, 0, 'Wake-up spike must never count as a phantom step');

  // Resume normal walking cleanly after pause
  let postPauseSteps = 0;
  for (let s = 0; s < 4; s++) {
    for (let k = 0; k < 28; k++) {
      const p = k / 28;
      const imp = p < 0.35 ? Math.sin((p / 0.35) * Math.PI) * 2.9 : -0.4;
      postPauseSteps += vResume.processSample({
        ax: 0.2,
        ay: 9.81 + imp,
        az: 0.2,
        timestampMs: (t += 20),
      }).confirmedSteps;
    }
  }
  assert.ok(postPauseSteps >= 3, `Resume after pause must count new steps cleanly, got ${postPauseSteps}`);

  // Violent rapid hand-shaking (180ms rapid reversals, >18 m/s², high rotation) -> REJECTED
  const shakeValidator = createWalkingValidator();
  let shakeConfirmed = 0;
  let shakeRejectedCount = 0;
  for (let ms = 0; ms < 4000; ms += 16) {
    const osc = Math.sin((ms / 180) * Math.PI * 2) * 19.5;
    const r = shakeValidator.processSample({
      ax: osc * 0.6,
      ay: 9.81 + osc,
      az: -osc * 0.5,
      timestampMs: 10000 + ms,
      rotationDegPerSec: 460,
    });
    shakeConfirmed += r.confirmedSteps;
    if (r.rejectedBurstAdded) shakeRejectedCount += 1;
  }
  assert.equal(shakeConfirmed, 0, 'Violent rapid hand-shaking must award 0 steps');
  assert.ok(shakeRejectedCount > 0, 'Anti-shake must actively flag shake bursts');
});

// 31.2 Step Reconciliation: Pending Recovery, Hardware Counter, Reboot & Zero Duplicate Rewards
test('31.2 Step Reconciliation & Recovery', 'Recovers pending/background steps without duplication, handles device reboots safely, and applies exact 50-step XP / 100-step Cell math', () => {
  let cp = createInitialStepCheckpoint(100000);

  // 1. Pending micro-batch crash/suspend recovery
  cp = queuePendingSteps(cp, 45, 100500);
  assert.equal(cp.pendingUnflushedSteps, 45);
  const firstConsume = consumePendingSteps(cp, 102000);
  assert.equal(firstConsume.stepsToAward, 45);
  assert.equal(firstConsume.checkpoint.pendingUnflushedSteps, 0);
  const secondConsume = consumePendingSteps(firstConsume.checkpoint, 102100);
  assert.equal(secondConsume.stepsToAward, 0, 'Consuming twice must never double-award');

  // 2. Cumulative Android TYPE_STEP_COUNTER baseline, incremental sync, duplicate guard, and reboot safety
  cp = secondConsume.checkpoint;
  const initNative = reconcileCumulativeHardwareSteps(cp, {
    cumulativeSteps: 12000,
    timestampMs: 103000,
    bootToken: 'boot_1',
  });
  assert.equal(initNative.deltaStepsToAward, 0, 'Initial cumulative baseline must not turn historical uptime steps into instant XP');
  assert.equal(initNative.checkpoint.nativeBaselineCounter, 12000);

  // Walk 350 steps while screen locked -> wake & sync
  const afterLockedWalk = reconcileCumulativeHardwareSteps(initNative.checkpoint, {
    cumulativeSteps: 12350,
    timestampMs: 250000,
    bootToken: 'boot_1',
  });
  assert.equal(afterLockedWalk.deltaStepsToAward, 350);
  assert.equal(afterLockedWalk.rebootDetected, false);

  // Re-sync identical counter on tab refocus -> 0 duplicate steps
  const duplicateSync = reconcileCumulativeHardwareSteps(afterLockedWalk.checkpoint, {
    cumulativeSteps: 12350,
    timestampMs: 255000,
    bootToken: 'boot_1',
  });
  assert.equal(duplicateSync.deltaStepsToAward, 0);

  // Device reboot resets hardware counter to 0, then user walks 42 steps before opening app
  const afterReboot = reconcileCumulativeHardwareSteps(duplicateSync.checkpoint, {
    cumulativeSteps: 42,
    timestampMs: 400000,
    bootToken: 'boot_2',
  });
  assert.equal(afterReboot.rebootDetected, true);
  assert.equal(afterReboot.deltaStepsToAward, 42);
  assert.equal(afterReboot.checkpoint.nativeBaselineCounter, 42);

  // Counter drop without explicit bootToken resets baseline cleanly with 0 phantom steps
  const dropNoToken = reconcileCumulativeHardwareSteps(afterReboot.checkpoint, {
    cumulativeSteps: 10,
    timestampMs: 450000,
  });
  assert.equal(dropNoToken.rebootDetected, true);
  assert.equal(dropNoToken.deltaStepsToAward, 0);
  assert.equal(dropNoToken.checkpoint.nativeBaselineCounter, 10);

  // 3. Health Connect / Background batch deduplication + exact GameState XP/Energy conversion
  const batchSync1 = reconcileBackgroundStepBatches(
    dropNoToken.checkpoint,
    [
      { id: 'hc_1', steps: 100, startTimeMs: 500000, endTimeMs: 560000 },
      { id: 'hc_2', steps: 100, startTimeMs: 560000, endTimeMs: 620000 },
    ],
    625000
  );
  assert.equal(batchSync1.deltaStepsToAward, 200);

  // Replaying same IDs + overlapping partial window must skip duplicates and prorate only uncovered tail
  const batchSync2 = reconcileBackgroundStepBatches(
    batchSync1.checkpoint,
    [
      { id: 'hc_1', steps: 100, startTimeMs: 500000, endTimeMs: 560000 },
      { id: 'hc_3_overlap', steps: 100, startTimeMs: 590000, endTimeMs: 650000 }, // 50% overlaps 620000 watermark -> 50 new steps
    ],
    655000
  );
  assert.equal(batchSync2.deltaStepsToAward, 50);

  // Apply recovered steps to GameState and verify 100-step Energy Cell & 50-step XP rules
  let hero = selectCharacter(createInitialState(991), 'kaelen');
  hero = recordSteps(hero, firstConsume.stepsToAward, 'sensor'); // 45 steps
  hero = recordSteps(hero, afterLockedWalk.deltaStepsToAward, 'sensor'); // +350 = 395 steps
  hero = recordSteps(hero, afterReboot.deltaStepsToAward, 'sensor'); // +42 = 437 steps
  hero = recordSteps(hero, batchSync1.deltaStepsToAward + batchSync2.deltaStepsToAward, 'sensor'); // +250 = 687 steps

  assert.equal(hero.totalSteps, 687);
  assert.equal(hero.sensorSteps, 687);
  assert.equal(hero.energyCells, 6);
  assert.equal(hero.energyStepProgress, 87);
  assert.equal(hero.xp, 13);
  assert.equal(hero.xpStepProgress, 37);
});

// 32.1 Redesigned Enemy Encounter Dialogue, Voice Cues, Skip, Repeat Flow & Decision Wiring
test('32.1 Encounter Dialogue & Decision Flow', 'Verifies 2-turn confrontation dialogue across characters/enemies/regions, state machine phases without auto-battle, skip & audio cancel/no-overlap, and repeat-encounter/action wiring', () => {
  // 1. Conversation coverage across all 3 characters, all 4 regions, and all enemy archetypes
  const seenPlayerLines = new Set<string>();
  const seenEnemyLines = new Set<string>();
  for (const charId of ['kaelen', 'lyra', 'orin'] as const) {
    for (const locIdx of [0, 1, 2, 3] as const) {
      const enemy = LOCATIONS[locIdx].enemies[1];
      const conv = getEncounterConversation({
        characterId: charId,
        locationIndex: locIdx,
        enemy,
        enemySlot: 2,
      });
      assert.ok(conv.playerLine.length > 15, `Expected non-empty player line for ${charId} in loc ${locIdx}`);
      assert.ok(conv.enemyLine.length > 15, `Expected non-empty enemy line for ${enemy.name} in loc ${locIdx}`);
      assert.ok(conv.playerReadMs >= 2000 && conv.playerReadMs <= 4500);
      assert.ok(conv.enemyReadMs >= 2000 && conv.enemyReadMs <= 4500);
      seenPlayerLines.add(conv.playerLine);
      seenEnemyLines.add(conv.enemyLine);
    }
  }
  assert.ok(seenPlayerLines.size >= 9, 'Characters must speak distinct region/personality lines');
  assert.ok(seenEnemyLines.size >= 3, 'Enemy responses must vary across regions/types');

  // 2. Encounter flow phases: approaching -> player_speaks -> enemy_speaks -> decision (never auto-battles)
  let flow = getInitialEncounterPhase(false);
  assert.equal(flow, 'approaching');
  flow = advanceEncounterPhase(flow);
  assert.equal(flow, 'player_speaks');
  flow = advanceEncounterPhase(flow);
  assert.equal(flow, 'enemy_speaks');
  flow = advanceEncounterPhase(flow);
  assert.equal(flow, 'decision');
  // Calling advance past decision stays safely in decision (never enters battle automatically)
  assert.equal(advanceEncounterPhase(flow), 'decision');

  // Skip jumps cleanly to decision from any pre-decision phase
  assert.equal(skipEncounterDialogue('approaching'), 'decision');
  assert.equal(skipEncounterDialogue('player_speaks'), 'decision');
  assert.equal(skipEncounterDialogue('enemy_speaks'), 'decision');

  // Repeat encounter starts directly in decision
  assert.equal(getInitialEncounterPhase(true), 'decision');

  // 3. Speech voice identities & strict non-overlap / stop cleanup
  const kaelenVoice = getVoiceProfile('kaelen');
  const lyraVoice = getVoiceProfile('lyra');
  const orinVoice = getVoiceProfile('orin');
  assert.notEqual(kaelenVoice.baseHz, lyraVoice.baseHz);
  assert.notEqual(lyraVoice.baseHz, orinVoice.baseHz);
  const wolfVoice = getVoiceProfile('wolf');
  const owlVoice = getVoiceProfile('owl');
  const guardianVoice = getVoiceProfile('guardian');
  const mushroomVoice = getVoiceProfile('mushroom');
  assert.ok(new Set([wolfVoice.baseHz, owlVoice.baseHz, guardianVoice.baseHz, mushroomVoice.baseHz]).size === 4);

  audioFx.stopSpeech();
  audioFx.playSpeechCue('kaelen', false);
  assert.equal(getSpeechAudioDebugState().activeSpeaker, null, 'Muted sound must not trigger active speech');

  audioFx.playSpeechCue('kaelen', true);
  assert.equal(getSpeechAudioDebugState().activeSpeaker, 'kaelen');
  const sessionA = getSpeechAudioDebugState().sessionId;
  // Triggering enemy cue must immediately replace character speech with zero overlap
  audioFx.playSpeechCue('guardian', true);
  assert.equal(getSpeechAudioDebugState().activeSpeaker, 'guardian');
  assert.ok(getSpeechAudioDebugState().sessionId > sessionA);
  // Skipping / leaving must cleanly stop speech and clear timers
  audioFx.stopSpeech();
  assert.equal(getSpeechAudioDebugState().activeSpeaker, null);
  assert.equal(getSpeechAudioDebugState().pendingTimerCount, 0);

  // 4. Repeat-encounter key memory & Action wiring (Shadow Veil, Retreat, Attack)
  let s = selectCharacter(createInitialState(4242), 'kaelen');
  s = recordSteps(s, 800, 'simulation'); // 8 Energy Cells, 16 XP
  const loc0 = s.locationProgress[0];
  const firstEnemyIdx = loc0.nodes.findIndex((n) => n.type === 'enemy');
  assert.ok(firstEnemyIdx >= 0);

  // Advance to first enemy encounter
  s = {
    ...s,
    locationProgress: [
      { ...loc0, nodeCursor: firstEnemyIdx },
      s.locationProgress[1],
      s.locationProgress[2],
      s.locationProgress[3],
    ],
  };
  s = advanceTrail(s);
  assert.equal(s.scene, 'ENCOUNTER');
  const key = buildEncounterDialogueKey(s);
  assert.ok(key !== null);
  assert.equal((s.seenEncounterKeys ?? []).includes(key!), false);

  // Dialogue finishes -> mark seen without starting battle or mutating resources
  const cellsBefore = s.energyCells;
  const xpBefore = s.xp;
  s = markEncounterDialogueSeen(s, key);
  assert.equal(s.scene, 'ENCOUNTER');
  assert.equal(s.energyCells, cellsBefore);
  assert.equal(s.xp, xpBefore);
  assert.equal((s.seenEncounterKeys ?? []).includes(key!), true);

  // Shadow Veil evades cleanly -> returns to JOURNEY, remembers key
  s = activateSpecialAbility(s, 10000);
  assert.equal(s.scene, 'JOURNEY');
  assert.equal((s.seenEncounterKeys ?? []).includes(key!), true);

  // Re-entering same node preserves repeat-encounter key
  s = advanceTrail(s);
  assert.equal(s.scene, 'ENCOUNTER');
  assert.equal(buildEncounterDialogueKey(s), key);
  assert.equal((s.seenEncounterKeys ?? []).includes(key!), true);

  // Retreat -> Hiding -> Emerge returns to ENCOUNTER as repeat without starting Battle
  s = initiateRetreat(s, 50000);
  assert.equal(s.scene, 'HIDING');
  const after15s = emergeFromHiding({
    ...s,
    hidingState: s.hidingState ? { ...s.hidingState, elapsedSec: 15 } : null,
  });
  assert.equal(after15s.scene, 'ENCOUNTER');
  assert.equal((after15s.seenEncounterKeys ?? []).includes(key!), true);

  // Attack starts BATTLE and resolves exact Energy Cell & XP rules once
  const enemy = getActiveEncounterEnemy(after15s)!;
  const inBattle = startBattle(after15s);
  assert.equal(inBattle.scene, 'BATTLE');
  const postBattle = resolveBattle(inBattle);
  assert.equal(postBattle.energyCells, cellsBefore - enemy.requiredCells);
  assert.equal(postBattle.xp, xpBefore + enemy.xpReward);
});

// 33.1 Pillar 1: Varied Encounter Sequences, Non-Uniform Coordinates & Spatial Separation
test('33.1 Varied Encounters & Trail Coordinates', 'Eliminates repetitive OOEOOEOE pattern, varies spacing/order per region & seed, stays strictly inside walkable sections', () => {
  const signaturesBySeed = new Set<string>();

  for (const seed of [101, 777, 2026]) {
    const regionPatterns: string[] = [];
    for (let locIdx = 0 as 0 | 1 | 2 | 3; locIdx < 4; locIdx = (locIdx + 1) as 0 | 1 | 2 | 3) {
      const nodes = buildLocationNodes(seed, locIdx);
      assert.equal(nodes.length, 8);

      const obsSlots = nodes.filter((n) => n.type === 'obstacle').map((n) => n.obstacleSlot);
      const enemySlots = nodes.filter((n) => n.type === 'enemy').map((n) => n.enemySlot);
      assert.deepEqual(obsSlots, [0, 1, 2, 3, 4], 'Preserves 5 distinct obstacles in order');
      assert.deepEqual(enemySlots, [1, 2, 3], 'Preserves 3 enemy slots (including Slot 3 Guardian)');
      assert.equal(nodes[7].type, 'enemy', 'Final node must remain Region Guardian');
      assert.equal(nodes[7].enemySlot, 3);

      const pattern = nodes.map((n) => (n.type === 'obstacle' ? 'O' : 'E')).join('');
      assert.notEqual(pattern, 'OOEOOEOE', `Region ${locIdx} must not use repetitive OOEOOEOE`);
      regionPatterns.push(pattern);

      // Verify monotonic coordinates, shared leg section, non-overlapping gap, and walkable bounds
      let prevStop = 0;
      const legSpans: number[] = [];
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        assert.ok(n.startT !== undefined && n.stopT !== undefined && n.targetT !== undefined && n.landingT !== undefined);
        assert.ok(n.startT! < n.stopT!, `Node ${i} startT < stopT`);
        assert.ok(n.stopT! < n.targetT!, `Node ${i} stopT < targetT`);
        assert.ok(n.targetT! <= n.landingT!, `Node ${i} targetT <= landingT`);
        if (i > 0) {
          assert.ok(n.stopT! - prevStop >= 0.036, `Node ${i} gap >= 0.036 from prev stopT`);
        }
        prevStop = n.stopT!;
        legSpans.push(Number((n.stopT! - n.startT!).toFixed(3)));

        const stopSample = sampleRouteAt(locIdx, n.stopT!);
        const targetSample = sampleRouteAt(locIdx, n.targetT!);
        const landingSample = sampleRouteAt(locIdx, n.landingT!);
        assert.equal(stopSample.sectionIndex, targetSample.sectionIndex, 'Stop and target stay in same section');
        assert.equal(targetSample.sectionIndex, landingSample.sectionIndex, 'Target and landing stay in same section');
        assert.ok(
          isPointInsideWalkableCorridor(targetSample, targetSample.xPct, 0.25),
          `Node ${i} target sits strictly inside walkable corridor`
        );
      }

      // Non-uniform spacing check: leg lengths genuinely vary across the realm
      const uniqueSpans = new Set(legSpans);
      assert.ok(uniqueSpans.size >= 4, `Expected varied leg spacing, got ${legSpans.join(',')}`);
    }

    assert.ok(new Set(regionPatterns).size >= 3, 'Regions within one run have distinct encounter rhythms');
    signaturesBySeed.add(regionPatterns.join('|'));
  }

  assert.ok(signaturesBySeed.size >= 2, 'Different run seeds produce varied realm sequences');
});

// 33.2 Pillar 2: Natural 3-Stage Obstacle Emergence (No 0.72 Pop-In)
test('33.2 Natural Obstacle Emergence', 'Obstacles are present from leg entry (distant -> approaching -> interaction_ready) with zero pop-in', () => {
  const s = selectCharacter(createInitialState(901), 'kaelen');
  const locProg = s.locationProgress[0];
  const obsIdx = locProg.nodes.findIndex((n) => n.type === 'obstacle');
  assert.ok(obsIdx >= 0);

  const legStartT = nodeCursorToPathT(obsIdx, 8, locProg.nodes);
  const legStopT = getLegStopT(obsIdx, 8, locProg.nodes);
  const targetT = getEngagementTargetT(0, obsIdx, locProg.nodes);
  const startSample = sampleRouteAt(0, legStartT);
  const targetSample = sampleRouteAt(0, targetT);

  // At very start of leg (legProgress = 0): already rendered in distant stage (no pop-in at 0.72!)
  const earlyVis = evaluateObstacleVisibilityStage({
    heroT: legStartT,
    startT: legStartT,
    stopT: legStopT,
    targetT,
    heroSectionIndex: startSample.sectionIndex,
    targetSectionIndex: targetSample.sectionIndex,
    scene: 'JOURNEY',
  });
  assert.equal(earlyVis.shouldRender, true, 'Obstacle renders smoothly at leg entry');
  assert.equal(earlyVis.stage, 'distant');
  assert.ok(earlyVis.atmosphericMistRatio > 0);

  // Mid-leg (legProgress ~ 0.6): transitions cleanly to approaching
  const midT = legStartT + (legStopT - legStartT) * 0.6;
  const midVis = evaluateObstacleVisibilityStage({
    heroT: midT,
    startT: legStartT,
    stopT: legStopT,
    targetT,
    heroSectionIndex: sampleRouteAt(0, midT).sectionIndex,
    targetSectionIndex: targetSample.sectionIndex,
    scene: 'JOURNEY',
  });
  assert.equal(midVis.stage, 'approaching');
  assert.equal(midVis.shouldRender, true);

  // At OBSTACLE engagement: interaction_ready
  const readyVis = evaluateObstacleVisibilityStage({
    heroT: legStopT,
    startT: legStartT,
    stopT: legStopT,
    targetT,
    heroSectionIndex: targetSample.sectionIndex,
    targetSectionIndex: targetSample.sectionIndex,
    scene: 'OBSTACLE',
  });
  assert.equal(readyVis.stage, 'interaction_ready');
  assert.equal(readyVis.atmosphericMistRatio, 0);

  // Different section remains hidden cleanly
  const offSectionVis = evaluateObstacleVisibilityStage({
    heroT: legStartT,
    startT: legStartT,
    stopT: legStopT,
    targetT,
    heroSectionIndex: 0,
    targetSectionIndex: 3,
    scene: 'JOURNEY',
  });
  assert.equal(offSectionVis.stage, 'off_section');
  assert.equal(offSectionVis.shouldRender, false);
});

// 33.3 Pillar 3: Meaningful Tactical Shadow Veil & Progression Integrity
test('33.3 Shadow Veil Stealth', 'Kaelen activates stealth on trail, avoids patrol detection, slips past unseen, and can still re-engage for progression', () => {
  let s = selectCharacter(createInitialState(515), 'kaelen');
  s = recordSteps(s, 2000, 'simulation'); // Plenty of Cells & XP
  const t0 = 5000000;

  // Activate Shadow Veil on JOURNEY
  s = activateSpecialAbility(s, t0);
  assert.equal(isShadowVeilActive(s, t0 + 4000), true);
  assert.equal(isShadowVeilActive(s, t0 + 16000), false);

  // Advance to first patrolling enemy (slot 1) while Shadow Veil is still active -> undetected stealth vantage!
  s = advanceToNextEncounter(s, t0 + 4000);
  assert.equal(s.scene, 'ENCOUNTER');
  assert.equal(s.activeEncounterEnemySlot, 1);
  const slot1Enemy = getActiveEncounterEnemy(s)!;
  assert.equal(canShadowVeilBypassEnemy(slot1Enemy), true);
  assert.equal(s.activeStealthVantage, true);

  const cellsBeforeBypass = s.energyCells;
  const xpBeforeBypass = s.xp;
  const cursorBeforeBypass = s.locationProgress[0].nodeCursor;

  // Slip Past Unseen advances nodeCursor past enemy with 0 XP / 0 Cells spent and marks bypassed node
  s = bypassEncounterWithShadowVeil(s, t0 + 4000);
  assert.equal(s.scene, 'JOURNEY');
  assert.equal(s.energyCells, cellsBeforeBypass);
  assert.equal(s.xp, xpBeforeBypass);
  assert.equal(s.locationProgress[0].nodeCursor, cursorBeforeBypass + 1);
  assert.deepEqual(s.locationProgress[0].bypassedEnemyNodeIndices, [cursorBeforeBypass]);

  // Later: player can Confront Skipped Patrol cleanly and defeat it so enemiesDefeated counts toward Level 2!
  s = engageBypassedEnemy(s);
  assert.equal(s.scene, 'ENCOUNTER');
  assert.equal(s.activeBypassedNodeIndex, cursorBeforeBypass);
  s = startBattle(s);
  s = resolveBattle(s);
  assert.equal(s.lastBattleSummary?.victory, true);
  assert.equal(s.locationProgress[0].nodeCursor, cursorBeforeBypass + 1, 'Did not double-increment nodeCursor');
  assert.equal(s.locationProgress[0].enemiesDefeated, 1);
  assert.deepEqual(s.locationProgress[0].bypassedEnemyNodeIndices, []);

  // Advance to Region Guardian (slot 3) with Shadow Veil active -> Guardian remains vigilant (no stealth bypass!)
  s = { ...s, abilityActiveUntil: t0 + 60000, abilityCooldownUntil: t0 + 60000, currentStamina: 100 };
  while (s.locationProgress[0].nodeCursor < 7) {
    s = advanceTrail(s, t0 + 42000);
    if (s.scene === 'OBSTACLE') s = clearActiveObstacle(s);
    else if (s.scene === 'ENCOUNTER') {
      s = startBattle(s);
      s = resolveBattle(s);
      if (s.scene === 'CHEST_DISCOVERY') s = storeChestForLater(s);
    }
  }
  s = advanceTrail(s, t0 + 43000); // Guardian (node 7, slot 3)
  assert.equal(s.scene, 'ENCOUNTER');
  assert.equal(s.activeEncounterEnemySlot, 3);
  assert.equal(s.activeStealthVantage, false, 'Guardians pierce Shadow Veil');
  const cannotBypassGuardian = bypassEncounterWithShadowVeil(s, t0 + 43000);
  assert.equal(cannotBypassGuardian.scene, 'ENCOUNTER');
});

// 33.4 Pillar 4: Sequential Onboarding, Non-Overlapping Contextual Hints, Skip & Persistence
test('33.4 Onboarding & Hint Queue', 'Runs 2 intro cards -> done, enforces 1-at-a-time hints, preserves skip + first-time hints, persists across reloads', () => {
  let s = selectCharacter(createInitialState(808), 'kaelen');
  const initialSteps = s.totalSteps;
  assert.equal(s.onboarding?.introPhase, 'journey_begins');
  assert.equal(s.onboarding?.activeHintId, null);

  // Advance sequentially: journey_begins -> walking_power -> done
  s = advanceOnboardingIntro(s);
  assert.equal(s.onboarding?.introPhase, 'walking_power');
  // Hints cannot fire while sequential intro is open
  s = showOnboardingHint(s, 'xp');
  assert.equal(s.onboarding?.activeHintId, null);

  s = advanceOnboardingIntro(s);
  assert.equal(s.onboarding?.introPhase, 'done');
  assert.equal(s.totalSteps, initialSteps, 'Onboarding never generates fake steps');

  // Strict 1-at-a-time hint queue & no repeat after dismissal
  s = showOnboardingHint(s, 'obstacle');
  assert.equal(s.onboarding?.activeHintId, 'obstacle');
  s = showOnboardingHint(s, 'battle'); // Must not overwrite active hint!
  assert.equal(s.onboarding?.activeHintId, 'obstacle');
  s = dismissOnboardingHint(s);
  assert.equal(s.onboarding?.activeHintId, null);
  s = showOnboardingHint(s, 'obstacle'); // Must not repeat seen hint!
  assert.equal(s.onboarding?.activeHintId, null);
  s = showOnboardingHint(s, 'battle');
  assert.equal(s.onboarding?.activeHintId, 'battle');

  // Skipping intro completes intro while preserving future first-time mechanic hints
  let skipped = skipOnboardingIntro(selectCharacter(createInitialState(809), 'kaelen'));
  assert.equal(skipped.onboarding?.introPhase, 'done');
  assert.equal(skipped.onboarding?.introSkipped, true);
  skipped = showOnboardingHint(skipped, 'shadow_veil');
  assert.equal(skipped.onboarding?.activeHintId, 'shadow_veil');

  // Replay resets intro and clears seen hints cleanly
  const replayed = replayOnboardingIntro(s);
  assert.equal(replayed.onboarding?.introPhase, 'journey_begins');
  assert.deepEqual(replayed.onboarding?.seenHints, []);

  // Persistence sanitization resets transient activeHintId on reload while retaining seenHints & bypassed nodes
  const reloaded = sanitizeLegacyWeapons(JSON.parse(JSON.stringify(s)));
  assert.equal(reloaded.onboarding?.activeHintId, null);
  assert.deepEqual(reloaded.onboarding?.seenHints, ['obstacle', 'battle']);

  // Experienced legacy save without onboarding field migrates smoothly with introPhase='done'
  const legacyExperienced = { ...selectCharacter(createInitialState(810), 'lyra'), totalSteps: 600 };
  delete (legacyExperienced as Partial<GameState>).onboarding;
  const migrated = sanitizeLegacyWeapons(legacyExperienced as GameState);
  assert.equal(migrated.onboarding?.introPhase, 'done');
  assert.deepEqual(createDefaultOnboardingState().seenHints, []);
});

// 33.5 Path-Blocking Obstacle Footprint & Encounter Coordination
test('33.5 Path-Blocking Obstacles & Coordination', 'Obstacles span walkable path width with path-aware orientation across regions, bridges, and slopes without overlapping enemies', () => {
  for (let locIdx = 0 as 0 | 1 | 2 | 3; locIdx < 4; locIdx = (locIdx + 1) as 0 | 1 | 2 | 3) {
    const nodes = buildLocationNodes(2026, locIdx);
    const angles = new Set<number>();

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (i > 0) {
        const prev = nodes[i - 1];
        assert.ok(n.targetT! - prev.targetT! >= 0.055, `Loc ${locIdx} node ${i} separated from prev`);
      }
      if (n.type === 'obstacle') {
        const sample = sampleRouteAt(locIdx, n.targetT!);
        const treeFp = computeObstacleFootprint(sample, 'tree', 960, 540, locIdx);
        const barrierFp = computeObstacleFootprint(sample, 'barrier', 960, 540, locIdx);
        const briarFp = computeObstacleFootprint(sample, 'briar', 960, 540, locIdx);

        const unscaledPathW = ((sample.halfWidthPct * 2) / 100) * 960 / Math.max(0.55, sample.scale);
        assert.ok(treeFp.widthPx >= Math.min(unscaledPathW * 0.78, 540 * 0.28), 'Log spans walkable path width');
        assert.ok(barrierFp.widthPx >= Math.min(unscaledPathW * 0.78, 540 * 0.28), 'Boulder blocks meaningful path width');
        assert.ok(briarFp.widthPx >= Math.min(unscaledPathW * 0.78, 540 * 0.28), 'Briar spans walkable path width');
        assert.ok(treeFp.angleDeg >= -14 && treeFp.angleDeg <= 14);
        assert.ok(barrierFp.angleDeg >= -8 && barrierFp.angleDeg <= 8);
        angles.add(treeFp.angleDeg);
      }
    }
    assert.ok(angles.size >= 2, `Loc ${locIdx} obstacle orientations adapt to local path direction`);
  }
});

// 33.6 Consistent Arc-Length Pace, Terrain-Aware Path Following & Frame-Rate Independence
test('33.6 Uniform Movement Pace & Path Accuracy', 'Maintains uniform arc-length ground velocity across curves, bridges, stairs, and slopes, independent of frame rate', () => {
  // 1. Arc-length velocity uniformity across all 4 regions and all 4 connected sections
  for (let locIdx = 0 as 0 | 1 | 2 | 3; locIdx < 4; locIdx = (locIdx + 1) as 0 | 1 | 2 | 3) {
    for (let cursor = 0; cursor <= 7; cursor++) {
      const startT = nodeCursorToPathT(cursor);
      const stopT = getLegStopT(cursor);
      const lut = buildArcLengthLut(locIdx, startT, stopT, 64);
      assert.ok(lut.totalArcLengthPct > 0.5, `Loc ${locIdx} cursor ${cursor} has positive arc length`);

      // Verify equal cruise intervals cover near-identical world distance (within 5%)
      const cruiseSamples = [0.1, 0.3, 0.5, 0.7, 0.9];
      const stepDists: number[] = [];
      for (let i = 1; i < cruiseSamples.length; i++) {
        const tA = mapArcFractionToPathT(lut, computeUniformCruiseFraction(cruiseSamples[i - 1]));
        const tB = mapArcFractionToPathT(lut, computeUniformCruiseFraction(cruiseSamples[i]));
        const segLut = buildArcLengthLut(locIdx, tA, tB, 16);
        stepDists.push(segLut.totalArcLengthPct);
      }
      const avgDist = stepDists.reduce((a, b) => a + b, 0) / stepDists.length;
      for (const d of stepDists) {
        assert.ok(
          Math.abs(d - avgDist) <= Math.max(0.35, avgDist * 0.08),
          `Loc ${locIdx} cursor ${cursor} cruise segment distance ${d.toFixed(3)} deviates from avg ${avgDist.toFixed(3)}`
        );
      }

      // Verify every point along the arc stays inside walkable bounds & smooth tilt
      for (let u = 0; u <= 1; u += 0.1) {
        const t = mapArcFractionToPathT(lut, u);
        const s = sampleRouteAt(locIdx, t);
        assert.ok(isPointInsideWalkableCorridor(s, s.xPct, 1.0));
        assert.ok(s.slopeTiltDeg >= -5.5 && s.slopeTiltDeg <= 5.5);
      }
    }
  }

  // 2. Frame-rate independence check (20Hz vs 60Hz vs 120Hz)
  const durationMs = 6000;
  const simulateFps = (fps: number) => {
    const dt = 1000 / fps;
    let elapsed = 0;
    const steps = Math.round(durationMs / dt);
    for (let i = 0; i < steps; i++) {
      elapsed = Math.min(durationMs, elapsed + Math.min(50, dt));
    }
    const raw = Math.min(1, elapsed / durationMs);
    return mapArcFractionToPathT(buildArcLengthLut(1, 0.012, 0.105, 64), computeUniformCruiseFraction(raw));
  };

  const t20 = simulateFps(20);
  const t60 = simulateFps(60);
  const t120 = simulateFps(120);
  assert.ok(Math.abs(t20 - t60) < 1e-6 && Math.abs(t60 - t120) < 1e-6, '20Hz/60Hz/120Hz reach identical endpoint');
});

// 33.7 Character Replacement & 5-Stage Progression Visuals (Flame & Frost)
test('33.7 Character Replacement Visuals', 'Lyra (Flame) and Orin (Frost) map 5 distinct stage sprites on disk while preserving Kaelen and progression rules', () => {
  assert.equal(KAELEN_STAGE_IMAGES[1], '/assets/aistudio/level_1_aee1ad32.png');
  assert.equal(KAELEN_STAGE_IMAGES[5], '/assets/aistudio/level_5_f9d643fe.png');

  for (const [id, map] of [
    ['kaelen', KAELEN_STAGE_IMAGES],
    ['lyra', LYRA_STAGE_IMAGES],
    ['orin', ORIN_STAGE_IMAGES],
  ] as const) {
    const seen = new Set<string>();
    for (const stage of [1, 2, 3, 4, 5] as const) {
      const url = map[stage];
      assert.equal(CHARACTER_STAGE_IMAGES[id][stage], url);
      assert.ok(!seen.has(url), `${id} stage ${stage} must have a distinct sprite`);
      seen.add(url);
      const diskPath = path.join(process.cwd(), 'public', url.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Missing sprite file on disk: ${diskPath}`);
    }
    assert.equal(CHARACTERS[id].growthStages.length, 5);
  }

  assert.ok(LYRA_STAGE_IMAGES[1].includes('/flame/level_1.png'));
  assert.ok(ORIN_STAGE_IMAGES[1].includes('/frost/level_1.png'));

  // Verify selection and initial stage for replaced characters
  const lyraState = selectCharacter(createInitialState(991), 'lyra');
  const orinState = selectCharacter(createInitialState(992), 'orin');
  assert.equal(lyraState.growthStage, 1);
  assert.equal(orinState.growthStage, 1);
  assert.equal(lyraState.selectedCharacterId, 'lyra');
  assert.equal(orinState.selectedCharacterId, 'orin');
});

// 33.8 Unified Articulated Leg Rig & Shared Gameplay Parity Across All 3 Characters
test('33.8 All 3 Characters Locomotion & Gameplay Parity', 'Kaelen, Lyra (Flame), and Orin (Frost) all use articulated alternating leg rigs and shared path/interaction systems', () => {
  for (const id of ['kaelen', 'lyra', 'orin'] as const) {
    for (const stage of [1, 2, 3, 4, 5] as const) {
      const legs = CHARACTER_STAGE_RIGS[id][stage];
      assert.ok(legs.length >= 2, `${id} stage ${stage} has articulated legs`);
      const swings = legs.map((leg) =>
        evaluateKaelenLegPose(leg, {
          walkCycleRad: Math.PI * 0.5,
          amplitude: 1,
          isStairs: false,
          kneeBend: 0,
          seatedRatio: 0,
        })
      );
      const hasForward = swings.some((p) => p.slideXPct > 0);
      const hasBack = swings.some((p) => p.slideXPct < 0);
      assert.ok(hasForward && hasBack, `${id} stage ${stage} legs alternate forward and back`);

      const lifts = legs.map((leg) =>
        evaluateKaelenLegPose(leg, {
          walkCycleRad: 0,
          amplitude: 1,
          isStairs: true,
          kneeBend: 0,
          seatedRatio: 0,
        })
      );
      assert.ok(lifts.some((p) => p.liftPct > 0), `${id} stage ${stage} lifts passing leg`);
      assert.ok(lifts.some((p) => p.liftPct === 0), `${id} stage ${stage} plants stance leg`);
    }

    // Verify shared trail advance, obstacle clearing, and battle flow
    let s = selectCharacter(createInitialState(404), id);
    s = recordSteps(s, 1000, 'simulation');
    s = advanceTrail(s);
    if (s.scene === 'OBSTACLE') {
      s = clearActiveObstacle(s);
      assert.equal(s.scene, 'JOURNEY');
    } else if (s.scene === 'ENCOUNTER') {
      s = startBattle(s);
      s = resolveBattle(s);
      assert.equal(s.scene, 'JOURNEY');
    }
  }
});

// 33.9 Per-Region Obstacle Sizing & Rest-Mode Eye State
test('33.9 Per-Region Obstacle Sizing & Rest Eyes', 'Calibrates obstacle footprints per region/terrain and closes/reopens eyes across rest lifecycle', () => {
  // 1. Per-region footprint calibration (Region 0..3 + bridge vs wide courtyard)
  const bridgeSample = sampleRouteAt(1, 0.68); // Mossbridge bridge deck
  assert.equal(bridgeSample.terrain, 'bridge');
  const bridgeFp = computeObstacleFootprint(bridgeSample, 'tree', 960, 540, 1);
  const bridgePathW = ((bridgeSample.halfWidthPct * 2) / 100) * 960 / Math.max(0.55, bridgeSample.scale);
  assert.ok(bridgeFp.widthPx <= bridgePathW * 0.96 + 1, 'Mossbridge bridge obstacle fits inside bridge deck');

  const courtyardSample = sampleRouteAt(2, 0.05); // Emberfall Ruins wide courtyard
  const courtyardFp = computeObstacleFootprint(courtyardSample, 'barrier', 960, 540, 2);
  assert.ok(courtyardFp.widthPx <= 540 * 0.5 + 1, 'Emberfall courtyard obstacle avoids excessive horizontal stretch');

  // 2. Rest-mode eye-closing lifecycle
  const sitFrame = evaluateCampfireRestFrame({
    mode: 'resting',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: 1500,
    wakeElapsedMs: 0,
  });
  assert.equal(sitFrame.eyesClosed, false, 'Eyes open while sitting down');
  const sleepFrame = evaluateCampfireRestFrame({
    mode: 'resting',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: 4500,
    wakeElapsedMs: 0,
  });
  assert.equal(sleepFrame.eyesClosed, true, 'Eyes close while sleeping at campfire');
  const wakeFrame = evaluateCampfireRestFrame({
    mode: 'waking',
    hasEquippedWeapon: true,
    weaponStyle: 'sword',
    restElapsedMs: 5000,
    wakeElapsedMs: 1200,
  });
  assert.equal(wakeFrame.eyesClosed, false, 'Eyes reopen upon waking');
});

// 33.10 Weather Snow Removal & Sword Strike Animation Sync
test('33.10 Weather & Sword Combat', 'Removes snow weather, preserves rain & other weather presets, and syncs sword strike arc/thrust with contact impact', () => {
  // 1. Weather conditions exclude snow and preserve rain
  const previewModes = [
    'auto',
    'clear_day',
    'cloudy_day',
    'overcast_day',
    'windy_day',
    'drizzle_day',
    'heavy_rain_day',
    'sunset_dusk',
    'clear_night',
    'rainy_night',
  ] as const;
  for (const mode of previewModes) {
    const f = evaluateAtmosphereFrame({
      locationIndex: 1,
      nowMs: 1_700_000_000_000,
      runSeed: 101,
      previewMode: mode,
    });
    assert.ok(!f.atmosphereLabel.toLowerCase().includes('snow'), `Preset ${mode} must not emit snow`);
  }
  const rainFrame = evaluateAtmosphereFrame({
    locationIndex: 1,
    nowMs: 1_700_000_000_000,
    runSeed: 101,
    previewMode: 'heavy_rain_day',
  });
  assert.ok(rainFrame.rainIntensity > 0.4, 'Rain intensity active during heavy_rain_day');

  // 2. Sword strike arc + thrust + contact synchronization (without affecting bow/magic)
  const sword = NORMAL_WEAPONS.find((w) => w.attackStyle === 'sword')!;
  const tl = buildBattleTimeline({
    locationIndex: 1,
    willWin: true,
    charId: 'lyra',
    charName: 'Lyra',
    enemyName: 'Dire Wolf',
    weapon: sword,
    totalPower: 10,
  });
  const beat = tl.beats.find((b) => b.kind === 'hero_attack')!;
  const beatDurMs = beat.endMs - beat.startMs;
  const strikeFrame = evaluateBattleFrame(tl, beat.startMs + beatDurMs * 0.52);
  assert.equal(strikeFrame.hero.showSlashArc, true);
  assert.ok(strikeFrame.hero.swingArcProgress > 0.3, 'Sword swingArcProgress active during strike');
  assert.ok(strikeFrame.hero.thrustOffsetPx > 0, 'Sword lunge thrustOffsetPx active during strike');
  assert.equal(strikeFrame.hero.projectileProgress, 0, 'Sword does not fire ranged projectile');
  const impactFrame = evaluateBattleFrame(tl, beat.contactMs + 20);
  assert.ok(impactFrame.contactVfx !== null && impactFrame.contactVfx.impactEffect === 'sword_cleave');
});

// 33.11 Redesigned Level 2 Crystal Environment
test('33.11 Redesigned Level 2 Crystal Environment', 'Uses redesigned Crystal Cavern & Bridge art on disk and keeps bridges elevated', () => {
  assert.ok(REGION_SECTIONS[1][0].imageSrc.includes('crystal_hollow_path_redesign.jpg'));
  assert.ok(REGION_SECTIONS[1][2].imageSrc.includes('crystal_bridge_sanctuary_redesign.jpg'));

  for (const sec of REGION_SECTIONS[1]) {
    const rel = sec.imageSrc.replace(/^\//, '');
    assert.ok(fs.existsSync(path.join(process.cwd(), rel)), `Missing redesigned Level 2 asset: ${rel}`);
  }

  // Bridge deck in Level 2 Section 2/3 stays strictly elevated above river (bottomPct >= 34)
  const bridgePts = REGION_SECTIONS[1][2].waypoints.filter((w) => w.terrain === 'bridge');
  assert.ok(bridgePts.length >= 3 && bridgePts.every((w) => w.bottomPct >= 34.0));
  assert.ok(REGION_SECTIONS[1].every((s) => s.baseCameraZoom === 1.0));

  for (const rel of ['public/assets/crystal/crystal_fallen_formation.jpg', 'public/assets/crystal/crystal_boulder_cluster.jpg', 'public/assets/crystal/crystal_spire_barrier.jpg']) {
    assert.ok(fs.existsSync(path.join(process.cwd(), rel)), `Missing Level 2 crystal obstacle sprite: ${rel}`);
  }
});

// 33.12 Redesigned Level 1 Forest Environment & Navigation
test('33.12 Redesigned Level 1 Forest Environment', 'Uses redesigned Whispering Wilds art on disk with continuous bridge & trail mapping', () => {
  assert.ok(REGION_SECTIONS[0][0].imageSrc.includes('wilds_entrance_redesign.jpg'));
  assert.ok(REGION_SECTIONS[0][1].imageSrc.includes('wilds_stream_bridge_redesign.jpg'));
  assert.ok(REGION_SECTIONS[0][3].imageSrc.includes('wilds_clearing_shrine_redesign.jpg'));

  for (const sec of REGION_SECTIONS[0]) {
    const rel = sec.imageSrc.replace(/^\//, '');
    assert.ok(fs.existsSync(path.join(process.cwd(), rel)), `Missing redesigned Level 1 asset: ${rel}`);
  }

  const forestBridgePts = REGION_SECTIONS[0][2].waypoints.filter((w) => w.terrain === 'bridge');
  assert.ok(forestBridgePts.length >= 3 && forestBridgePts.every((w) => w.bottomPct >= 25.0));
});

// 33.13 Redesigned Level 3 Abandoned Environment & Cross-Level Arc-Length Pacing Parity
test('33.13 Redesigned Level 3 Abandoned Environment', 'Uses redesigned abandoned ruins art on disk with viaduct bridge & cross-level pacing parity', () => {
  assert.ok(REGION_SECTIONS[2][0].imageSrc.includes('ruins_entrance_redesign.jpg'));
  assert.ok(REGION_SECTIONS[2][1].imageSrc.includes('ruins_courtyard_redesign.jpg'));
  assert.ok(REGION_SECTIONS[2][3].imageSrc.includes('ruins_sanctuary_arch_redesign.jpg'));

  for (const sec of REGION_SECTIONS[2]) {
    const rel = sec.imageSrc.replace(/^\//, '');
    assert.ok(fs.existsSync(path.join(process.cwd(), rel)), `Missing redesigned Level 3 asset: ${rel}`);
  }

  const viaductPts = REGION_SECTIONS[2][2].waypoints.filter((w) => w.terrain === 'bridge');
  assert.ok(viaductPts.length >= 3 && viaductPts.every((w) => w.bottomPct >= 44.0));

  // Verify Level 3 total arc length is comparable to Levels 1 & 2 (not compressed to 100%)
  const l3Arc = buildArcLengthLut(2, 0, 1, 96).totalArcLengthPct;
  assert.ok(l3Arc >= 300, `Level 3 total arc length (${l3Arc.toFixed(1)}) should match full-journey scale`);
});

// 33.14 Redesigned Level 4 Mountain & Waterfall Environment
test('33.14 Redesigned Level 4 Mountain & Waterfall Environment', 'Uses redesigned mountain descent & waterfall viewpoint art on disk with bridge & cross-level parity', () => {
  assert.ok(REGION_SECTIONS[3][0].imageSrc.includes('highlands_ridge_descent_redesign.jpg'));
  assert.ok(REGION_SECTIONS[3][1].imageSrc.includes('highlands_waterfall_pass_redesign.jpg'));
  assert.ok(REGION_SECTIONS[3][3].imageSrc.includes('highlands_waterfall_viewpoint_redesign.jpg'));

  for (const sec of REGION_SECTIONS[3]) {
    const rel = sec.imageSrc.replace(/^\//, '');
    assert.ok(fs.existsSync(path.join(process.cwd(), rel)), `Missing redesigned Level 4 asset: ${rel}`);
  }

  const l4BridgePts = REGION_SECTIONS[3][2].waypoints.filter((w) => w.terrain === 'bridge');
  assert.ok(l4BridgePts.length >= 3 && l4BridgePts.every((w) => w.bottomPct >= 42.0));
  const l4Arc = buildArcLengthLut(3, 0, 1, 96).totalArcLengthPct;
  assert.ok(l4Arc >= 300, `Level 4 total arc length (${l4Arc.toFixed(1)}) should match full-journey scale`);
});

// 33.15 Level 1 Exact 2-2-1 Obstacle Distribution & Jump vs Break Persistence
test('33.15 Level 1 2-2-1 Obstacles & Jump/Break', 'Level 1 places 2, 2, and 1 obstacles across its 3 progressions (total 5); jump keeps obstacle intact, break removes it', () => {
  const visuals = LOCATIONS[0].obstacles.map((o) => o.visualType);

  for (const seed of [101, 777, 2026]) {
    const nodes = buildLocationNodes(seed, 0);
    const p0 = buildLevel1ProgressionObstacles(seed, 0, nodes, visuals);
    const p1 = buildLevel1ProgressionObstacles(seed, 1, nodes, visuals);
    const p2 = buildLevel1ProgressionObstacles(seed, 2, nodes, visuals);

    assert.equal(p0.length, 2, `Seed ${seed} Progression 1 must have exactly 2 obstacles`);
    assert.equal(p1.length, 2, `Seed ${seed} Progression 2 must have exactly 2 obstacles`);
    assert.equal(p2.length, 1, `Seed ${seed} Progression 3 must have exactly 1 obstacle`);
    assert.equal(p0.length + p1.length + p2.length, 5, `Seed ${seed} total Forest obstacles must be 5`);
  }

  // Jumping keeps obstacle intact (`staysIntactBehind: true`), breaking destroys it (`staysIntactBehind: false`)
  const jumpEnd = evaluateObstacleChoreography('jump_over_thorn', getObstacleDurationMs('jump_over_thorn'));
  assert.equal(jumpEnd.staysIntactBehind, true);

  const breakEnd = evaluateObstacleChoreography('strike_break_log', getObstacleDurationMs('strike_break_log'), 'sword');
  assert.equal(breakEnd.staysIntactBehind, false);
  assert.equal(breakEnd.obstacleOpacity, 0);
});

// 33.16 Battle Section Continuity & Sequential Full-Route Traversal
test('33.16 Battle Section & Sequential Continuity', 'BattleArena resolves the exact section of the encountered node and full-route sampling is continuous', () => {
  for (const seed of [101, 501, 901, 2026]) {
    const nodes = buildLocationNodes(seed, 0);
    for (let cursor = 0; cursor < nodes.length; cursor++) {
      const battleSec = getSectionForNodeCursor(0, cursor, nodes.length, nodes);
      const actualSec = sampleRouteAt(0, nodes[cursor].targetT!).sectionIndex;
      assert.equal(
        battleSec.sectionIndex,
        actualSec,
        `Seed ${seed} node ${cursor} battle section (${battleSec.sectionIndex}) must match actual route section (${actualSec})`
      );
    }
  }
});

// 33.19 Dynamic Battle Strike Count Matches Enemy Energy-Cell Requirement
test('33.19 Dynamic Battle Strike Count', 'Automatic battle performs exact hero strike count matching enemy requiredCells and keeps enemy alive until final strike', () => {
  // Verify across explicit requirements (3, 6, 8) and all configured enemies in LOCATIONS
  const cases: Array<{ locationIndex: 0 | 1 | 2 | 3; enemyName: string; requiredCells: number }> = [
    { locationIndex: 0, enemyName: 'Sample 3-Cell Enemy', requiredCells: 3 },
    { locationIndex: 1, enemyName: 'Sample 6-Cell Enemy', requiredCells: 6 },
    { locationIndex: 2, enemyName: 'Sample 8-Cell Enemy', requiredCells: 8 },
    ...LOCATIONS.flatMap((loc) =>
      loc.enemies.map((e) => ({
        locationIndex: loc.index,
        enemyName: e.name,
        requiredCells: e.requiredCells,
      }))
    ),
  ];

  for (const c of cases) {
    const tl = buildBattleTimeline({
      locationIndex: c.locationIndex,
      willWin: true,
      charId: 'kaelen',
      charName: 'Kaelen',
      enemyName: c.enemyName,
      weapon: NORMAL_WEAPONS[0],
      totalPower: 10,
      requiredCells: c.requiredCells,
    });

    const heroBeats = tl.beats.filter((b) => b.kind === 'hero_attack');
    assert.equal(
      heroBeats.length,
      c.requiredCells,
      `${c.enemyName} (${c.requiredCells} cells) must receive exactly ${c.requiredCells} strikes, got ${heroBeats.length}`
    );
    assert.equal(tl.requiredStrikes, c.requiredCells);

    // Every strike must be a distinct, non-overlapping animation window
    for (let i = 0; i < heroBeats.length; i++) {
      const b = heroBeats[i];
      assert.ok(b.endMs - b.startMs >= 600, `Strike ${i + 1} duration too short (${b.endMs - b.startMs}ms)`);
      if (i > 0) {
        assert.ok(b.startMs >= heroBeats[i - 1].endMs, 'Strikes must not overlap');
      }
    }

    // Enemy must remain alive (> 0 HP) right before the final strike's contactMs
    const finalBeat = heroBeats[heroBeats.length - 1];
    assert.equal(finalBeat.isFinisher, true);
    const justBeforeFinal = evaluateBattleFrame(tl, Math.max(0, finalBeat.contactMs - 1));
    assert.ok(
      justBeforeFinal.enemyHp > 0,
      `${c.enemyName} died before final strike #${c.requiredCells} (hp=${justBeforeFinal.enemyHp})`
    );

    // Immediately upon the final strike's contactMs, enemy HP reaches 0
    const atFinal = evaluateBattleFrame(tl, finalBeat.contactMs);
    assert.equal(atFinal.enemyHp, 0, `${c.enemyName} must reach 0 HP on final strike #${c.requiredCells}`);
  }

  // Edge case: losing battle keeps enemy alive and defeats hero
  const loseTl = buildBattleTimeline({
    locationIndex: 1,
    willWin: false,
    charId: 'kaelen',
    charName: 'Kaelen',
    enemyName: 'Crystal Warden',
    weapon: NORMAL_WEAPONS[0],
    totalPower: 5,
    requiredCells: 7,
  });
  const loseEnd = evaluateBattleFrame(loseTl, loseTl.totalDurationMs);
  assert.equal(loseEnd.heroHp, 0);
  assert.ok(loseEnd.enemyHp > 0);
});

// 33.17 Extra Enemies Library Integration
test('33.17 Extra Enemies Library Integration', 'All 14 enemy sprites exist on disk, match location suitability, have species choreography, dialogue, and voice profiles', () => {
  const expectedKeys = [
    'owl',
    'guardian',
    'wolf',
    'mushroom',
    'spider',
    'vine_plant',
    'rune_beast',
    'crystal_scorpion',
    'fiery_boar',
    'flame_drake',
    'hooded_wraith',
    'swamp_horror',
    'lavender_stag',
    'serpent_dragon',
  ] as const;

  // 1. All 14 sprite PNGs exist on disk and resolve cleanly
  for (const key of expectedKeys) {
    const relPath = ENEMY_SPRITE_IMAGES[key];
    assert.ok(relPath, `Missing ENEMY_SPRITE_IMAGES entry for ${key}`);
    const fullPath = path.join(process.cwd(), 'public', relPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(fullPath), `Missing enemy sprite file on disk: ${fullPath}`);
    assert.equal(resolveEnemySpriteKey(key), key);
    const voice = getVoiceProfile(key);
    assert.equal(voice.speaker, key);
    assert.ok(voice.baseHz > 0);
  }

  // 2. Winged Flame-Spined Drake uses swoop_sky aerial descent -> landing -> settled
  assert.equal(getEnemyEntranceStyle('flame_drake'), 'swoop_sky');
  assert.equal(getEnemyEntranceStyle('hooded_wraith'), 'swoop_sky');
  assert.equal(getEnemyEntranceStyle('fiery_boar'), 'stalk_edge');
  assert.equal(getEnemyEntranceStyle('swamp_horror'), 'march_path');
  assert.equal(getEnemyEntranceStyle('vine_plant'), 'spring_brush');

  const drakeDur = getEnemyEntranceDurationMs('flame_drake');
  const drakeMid = evaluateEnemyEntranceFrame('flame_drake', drakeDur * 0.35);
  const drakeEnd = evaluateEnemyEntranceFrame('flame_drake', drakeDur);
  assert.ok(drakeMid.offsetBottom > 4, 'flame_drake should descend from the air during swoop_sky');
  assert.equal(drakeEnd.offsetBottom, 0, 'flame_drake should land on the ground by end of entrance');
  assert.equal(drakeEnd.settled, true);

  // 3. Species-specific dialogue exists for all 14 species
  const seenLines = new Set<string>();
  for (const key of expectedKeys) {
    const conv = getEncounterConversation({
      characterId: 'kaelen',
      locationIndex: 0,
      enemy: {
        id: `test_${key}`,
        slotIndex: 1,
        name: `Test ${key}`,
        enemyClass: 'Scout',
        difficultyLabel: 'Scout',
        visualType: key,
        requiredCells: 3,
        xpReward: 40,
        lore: '',
      },
      enemySlot: 1,
    });
    assert.equal(conv.enemyVoiceKey, key);
    assert.ok(conv.enemyLine.length > 10);
    assert.ok(!seenLines.has(conv.enemyLine), `Duplicate encounter line for ${key}`);
    seenLines.add(conv.enemyLine);
  }

  // 4. Environment suitability: crystal_scorpion only in loc 1, vine_plant only in loc 0
  for (const seed of [101, 202, 303, 404, 505]) {
    const loc0Enemies = buildLocationNodes(seed, 0).map((n) => n.enemyVisualType).filter(Boolean);
    const loc3Enemies = buildLocationNodes(seed, 3).map((n) => n.enemyVisualType).filter(Boolean);
    assert.ok(!loc0Enemies.includes('crystal_scorpion'), 'crystal_scorpion should not spawn in Forest (loc 0)');
    assert.ok(!loc3Enemies.includes('vine_plant'), 'vine_plant should not spawn in Highlands (loc 3)');
  }
});

// 33.18 Flying Enemy Multi-Stage Flight-to-Landing Choreography
test('33.18 Flying Enemy Flight-to-Landing Sequence', 'Owl and Flame-Spined Drake execute flying -> braking -> touchdown -> wing-folding -> idle continuously', () => {
  for (const species of ['owl', 'flame_drake'] as const) {
    const dur = getEnemyEntranceDurationMs(species);
    assert.ok(dur >= 2000, `${species} flight-to-landing duration should be >= 2000ms`);

    const fFlyA = evaluateEnemyEntranceFrame(species, dur * 0.15);
    const fFlyB = evaluateEnemyEntranceFrame(species, dur * 0.42);
    assert.equal(fFlyA.flightStage, 'flying');
    assert.equal(fFlyB.flightStage, 'flying');
    assert.ok(fFlyA.offsetX > fFlyB.offsetX, `${species} must physically move forward during flight`);
    assert.ok(fFlyA.offsetBottom > fFlyB.offsetBottom, `${species} must descend gradually during flight`);
    assert.ok((fFlyA.wingAmplitude ?? 0) > 0.8 && (fFlyB.wingBeatRad ?? 0) > (fFlyA.wingBeatRad ?? 0));

    const fBrake = evaluateEnemyEntranceFrame(species, dur * 0.68);
    assert.equal(fBrake.flightStage, 'braking');
    assert.ok((fBrake.legExtension ?? 0) > 0.4, `${species} must extend legs/talons during braking`);

    const fTouch = evaluateEnemyEntranceFrame(species, dur * 0.82);
    assert.equal(fTouch.flightStage, 'touchdown');
    assert.equal(fTouch.offsetX, 0);
    assert.equal(fTouch.offsetBottom, 0);
    assert.ok((fTouch.settleCompression ?? 0) > 0, `${species} must compress/settle on touchdown`);

    const fFold = evaluateEnemyEntranceFrame(species, dur * 0.93);
    assert.equal(fFold.flightStage, 'folding');
    assert.ok((fFold.wingFoldProgress ?? 0) > 0.5, `${species} wings must fold after touchdown`);
    assert.ok((fFold.spriteBlend ?? 0) > 0, `${species} must blend smoothly into grounded pose`);

    const fIdle = evaluateEnemyEntranceFrame(species, dur);
    assert.equal(fIdle.flightStage, 'idle');
    assert.equal(fIdle.settled, true);
    assert.equal(fIdle.wingFoldProgress, 1);
    assert.equal(fIdle.spriteBlend, 1);
  }
});

console.log(JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.passed);
if (failed.length > 0) {
  console.error(`${failed.length} tests failed!`);
  process.exit(1);
}
console.log(`ALL ${results.length} TESTS PASSED.`);
