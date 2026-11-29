/**
 * Trailbound Cinematic Hiding, Enemy Search & Discovery Engine
 * -------------------------------------------------------------
 * Drives the continuous stealth sequence during HIDING without altering
 * `gameEngine.ts` rules, 60-second timer, 15s concealment lock, or rewards:
 * 1. Entry (0..2.3s): Hero notices danger -> alerts -> moves physically behind cover -> crouches.
 * 2. Active Search (2.3s..60s): Enemy enters trail, walks (animated footsteps), scans left/right,
 *    inspects decoy spot, approaches cover; hero peeks slightly when safe & ducks when enemy looks.
 * 3. Late Suspicion (52s..60s): Enemy turns toward hero's cover, creeps closer, leans to look behind it.
 * 4. Successful Escape (when emerging safely >= 15s): Enemy gives up & walks away -> hero peeks ->
 *    stands up & exits cover -> looks down trail -> resumes journey.
 * 5. Discovery Failure (when timer hits 60s): Enemy peers around cover -> recognition -> eye-to-eye
 *    freeze & hero SHOCK expression -> hero recoils & scrambles out onto trail -> faces enemy -> Battle!
 */

export type HidingCoverType =
  | 'boulder'
  | 'bush'
  | 'tree_trunk'
  | 'ruined_wall'
  | 'cavern_outcrop'
  | 'sandstone_ruin'
  | 'celestial_ruin';

export type HidingSequenceMode = 'active_search' | 'escaping' | 'discovered';

export type HidingPhase =
  | 'notice_danger'
  | 'move_to_cover'
  | 'enter_cover'
  | 'concealed_search'
  | 'enemy_near_cover'
  | 'enemy_suspicious'
  | 'enemy_leaving'
  | 'peek_clear'
  | 'emerge_cover'
  | 'resume_trail'
  | 'suspicious_approach'
  | 'discover_peek'
  | 'eye_to_eye'
  | 'recoil_emerge'
  | 'confront_enemy';

export type EnemyAlertState = 'patrol' | 'searching' | 'suspicious' | 'discovered' | 'leaving';

export type HidingHeroMood = 'idle' | 'focused' | 'alert' | 'determined' | 'shocked';

export interface HidingChoreographyFrame {
  mode: HidingSequenceMode;
  phase: HidingPhase;
  statusLabel: string;
  coverType: HidingCoverType;
  /** Always 1 — character hides behind a single clearly identifiable environmental cover object */
  coverCount: 1;
  /** Cover anchor offsets relative to trail focus */
  coverOffsetX: number;
  coverOffsetBottom: number;

  // Hero physical transforms & occlusion (NEVER opacity=0 disappearance!)
  /** 0 = standing on open trail; 1 = tucked behind cover */
  heroCoverRatio: number;
  /** Offset from trail hero anchor in 16:9 % */
  heroOffsetX: number;
  heroOffsetBottom: number;
  heroFacing: 'right' | 'left';
  heroStridePhase: number;
  heroCrouchScaleY: number;
  heroCrouchDropPx: number;
  heroKneeBend: number;
  heroArmSpread: number;
  heroRotateDeg: number;
  heroJumpPx: number;
  heroMood: HidingHeroMood;
  /** True when hero sits behind cover z-layer; false on open trail */
  heroBehindCoverZ: boolean;
  /** 0..1 subtle peek sideways/upward while concealed (retracts to 0 when enemy looks!) */
  heroPeekRatio: number;
  /** Hero alert or shock icon cue */
  heroCue: 'none' | 'alert' | 'nervous' | 'shock' | 'relieved';

  // Enemy search & reaction
  enemyVisible: boolean;
  enemyOffsetX: number;
  enemyOffsetBottom: number;
  enemyFacing: 'right' | 'left';
  enemyStridePhase: number;
  enemyHeadYawDeg: number;
  enemyLeanDeg: number;
  enemyJumpPx: number;
  enemyScaleBoost: number;
  enemyAlertState: EnemyAlertState;
  enemyCue: 'none' | 'searching' | 'suspicious' | 'discovered';

  // Shared cinematic framing
  confrontationFreeze: boolean;
  suspicionLevel: number; // 0..1
  /** Set true once escape or discovery emergence has completed */
  outcomeReadyToTransition: boolean;
}

export const HIDING_ENTRY_DURATION_MS = 2300;
export const HIDING_ESCAPE_DURATION_MS = 2100;
export const HIDING_DISCOVERY_DURATION_MS = 2850;

export function getCoverTypeForLocation(locationIndex: 0 | 1 | 2 | 3): HidingCoverType {
  if (locationIndex === 0) return 'boulder';
  if (locationIndex === 1) return 'bush';
  if (locationIndex === 2) return 'ruined_wall';
  return 'ruined_wall';
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutQuad(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

/**
 * Evaluates enemy patrol/search waypoints across a continuous time loop (in seconds)
 * so the enemy physically walks along the trail, pauses to look left/right,
 * creeps closer to the single hiding cover object, and intensifies suspicion near 52s..60s.
 */
function evaluateSearchPatrol(
  entryDoneMs: number,
  hidingElapsedSec: number,
  maxDurationSec: number
) {
  const tSec = Math.max(0, entryDoneMs / 1000);
  const lateSuspicion =
    maxDurationSec > 0 ? clamp01((hidingElapsedSec - (maxDurationSec - 9)) / 8) : 0;

  if (lateSuspicion <= 0.05) {
    const cycle = tSec % 13.2;
    // Keyframes along the open trail corridor beside the single hiding cover:
    // 0.0 -> 2.4s: Enter from trail (+21, +5.5) -> walk to trail center (+10, +3)
    // 2.4 -> 4.6s: Pause & scan left/right along the trail at (+10, +3)
    // 4.6 -> 6.8s: Walk partway forward (+4.5, +2.4) checking footprints on path
    // 6.8 -> 8.6s: Pause & peer along trail & shadows
    // 8.6 -> 10.4s: Creep closer toward the single hiding cover (-4.5, +1.4)
    // 10.4 -> 12.0s: Pause suspiciously near the cover, lean slightly, then turn away
    // 12.0 -> 13.2s: Walk back down trail to (+10, +3)
    if (cycle < 2.4) {
      const p = easeInOutQuad(cycle / 2.4);
      return {
        x: lerp(21, 10, p),
        bottom: lerp(5.5, 3, p),
        facing: 'left' as const,
        stride: Math.sin(cycle * 7.5),
        headYaw: Math.sin(cycle * 2.2) * 8,
        lean: -3,
        alertState: 'patrol' as EnemyAlertState,
        cue: 'searching' as const,
        lookingAtHeroCover: false,
      };
    }
    if (cycle < 4.6) {
      const p = (cycle - 2.4) / 2.2;
      const scan = Math.sin(p * Math.PI * 2);
      return {
        x: 10,
        bottom: 3,
        facing: (scan > 0.15 ? 'right' : 'left') as 'left' | 'right',
        stride: 0,
        headYaw: scan * 14,
        lean: -4,
        alertState: 'searching' as EnemyAlertState,
        cue: 'searching' as const,
        lookingAtHeroCover: false,
      };
    }
    if (cycle < 6.8) {
      const p = easeInOutQuad((cycle - 4.6) / 2.2);
      return {
        x: lerp(10, 4.5, p),
        bottom: lerp(3, 2.4, p),
        facing: 'left' as const,
        stride: Math.sin((cycle - 4.6) * 7.2),
        headYaw: -6,
        lean: -5,
        alertState: 'searching' as EnemyAlertState,
        cue: 'searching' as const,
        lookingAtHeroCover: false,
      };
    }
    if (cycle < 8.6) {
      const p = (cycle - 6.8) / 1.8;
      return {
        x: 4.5,
        bottom: 2.4,
        facing: (p > 0.68 ? 'right' : 'left') as 'left' | 'right',
        stride: 0,
        headYaw: Math.sin(p * Math.PI) * 12,
        lean: -8 * Math.sin(p * Math.PI),
        alertState: 'searching' as EnemyAlertState,
        cue: 'searching' as const,
        lookingAtHeroCover: false,
      };
    }
    if (cycle < 10.4) {
      const p = easeInOutQuad((cycle - 8.6) / 1.8);
      return {
        x: lerp(4.5, -4.5, p),
        bottom: lerp(2.4, 1.2, p),
        facing: 'left' as const,
        stride: Math.sin((cycle - 8.6) * 6.8),
        headYaw: -8,
        lean: -6,
        alertState: 'searching' as EnemyAlertState,
        cue: 'searching' as const,
        lookingAtHeroCover: p > 0.6,
      };
    }
    if (cycle < 12.0) {
      const p = (cycle - 10.4) / 1.6;
      const lookBack = p > 0.65;
      return {
        x: -4.5,
        bottom: 1.2,
        facing: (lookBack ? 'right' : 'left') as 'left' | 'right',
        stride: 0,
        headYaw: lookBack ? 12 : -10,
        lean: lookBack ? 3 : -11,
        alertState: (p < 0.65 ? 'suspicious' : 'patrol') as EnemyAlertState,
        cue: (p < 0.65 ? 'suspicious' : 'searching') as 'suspicious' | 'searching',
        lookingAtHeroCover: !lookBack,
      };
    }
    const p = easeInOutQuad((cycle - 12.0) / 1.2);
    return {
      x: lerp(-4.5, 10, p),
      bottom: lerp(1.2, 3, p),
      facing: 'right' as const,
      stride: Math.sin((cycle - 12.0) * 7.2),
      headYaw: 6,
      lean: 2,
      alertState: 'patrol' as EnemyAlertState,
      cue: 'none' as const,
      lookingAtHeroCover: false,
    };
  }

  // Late suspicion (timer ~51s -> 60s): enemy locks attention toward single cover and takes slow steps closer
  const stepWave = Math.sin(tSec * 4.5);
  return {
    x: lerp(2, -6.5, lateSuspicion),
    bottom: lerp(2.5, 0.8, lateSuspicion),
    facing: 'left' as const,
    stride: lateSuspicion < 0.92 ? stepWave * 0.75 : 0,
    headYaw: -10,
    lean: lerp(-6, -14, lateSuspicion),
    alertState: 'suspicious' as EnemyAlertState,
    cue: 'suspicious' as const,
    lookingAtHeroCover: true,
  };
}

export function evaluateHidingFrame(params: {
  mode: HidingSequenceMode;
  locationIndex: 0 | 1 | 2 | 3;
  hidingElapsedMs: number;
  hidingElapsedSec: number;
  maxDurationSec: number;
  outcomeElapsedMs: number;
}): HidingChoreographyFrame {
  const {
    mode,
    locationIndex,
    hidingElapsedMs,
    hidingElapsedSec,
    maxDurationSec,
    outcomeElapsedMs,
  } = params;

  const coverType = getCoverTypeForLocation(locationIndex);
  const coverOffsetX = -13.5;
  const coverOffsetBottom = -0.8;

  const baseFrame = {
    mode,
    coverType,
    coverCount: 1 as const,
    coverOffsetX,
    coverOffsetBottom,
  };

  // =========================================================================
  // OUTCOME 1: TIMER EXPIRED -> DRAMATIC DISCOVERY & FORCED EMERGENCE
  // 0 -> 650ms:    Enemy leans around side of cover & spots hero
  // 650 -> 1550ms: Eye-to-eye confrontation freeze (hero SHOCK face, enemy recognition)
  // 1550 -> 2400ms: Hero recoils & scrambles physically out from behind cover onto trail
  // 2400 -> 2850ms: Hero stands up facing enemy; enemy steps forward to confront -> BATTLE
  // =========================================================================
  if (mode === 'discovered') {
    const t = Math.max(0, Math.min(HIDING_DISCOVERY_DURATION_MS, outcomeElapsedMs));

    if (t < 650) {
      const p = easeOutCubic(t / 650);
      return {
        ...baseFrame,
        phase: 'discover_peek',
        statusLabel: 'The enemy peers directly behind your cover!',
        heroCoverRatio: 1,
        heroOffsetX: coverOffsetX - 0.8,
        heroOffsetBottom: coverOffsetBottom + 0.6,
        heroFacing: 'right',
        heroStridePhase: 0,
        heroCrouchScaleY: 0.84,
        heroCrouchDropPx: 10,
        heroKneeBend: 0.9,
        heroArmSpread: -0.1,
        heroRotateDeg: -2,
        heroJumpPx: 0,
        heroMood: p > 0.55 ? 'alert' : 'focused',
        heroBehindCoverZ: true,
        heroPeekRatio: lerp(0.15, 0.55, p),
        heroCue: p > 0.6 ? 'alert' : 'none',
        enemyVisible: true,
        enemyOffsetX: lerp(-7.2, coverOffsetX + 6.2, p),
        enemyOffsetBottom: lerp(0.8, coverOffsetBottom + 0.3, p),
        enemyFacing: 'left',
        enemyStridePhase: Math.sin(p * Math.PI * 1.5) * 0.5,
        enemyHeadYawDeg: lerp(-10, -18, p),
        enemyLeanDeg: lerp(-12, -20, p),
        enemyJumpPx: 0,
        enemyScaleBoost: 1 + p * 0.04,
        enemyAlertState: p > 0.6 ? 'discovered' : 'suspicious',
        enemyCue: p > 0.6 ? 'discovered' : 'suspicious',
        confrontationFreeze: false,
        suspicionLevel: 1,
        outcomeReadyToTransition: false,
      };
    }

    if (t < 1550) {
      // Phase C: Eye-to-eye freeze + unmistakable SHOCK reaction!
      const p = (t - 650) / 900;
      const startleJolt = p < 0.28 ? Math.sin((p / 0.28) * Math.PI) : 0;
      return {
        ...baseFrame,
        phase: 'eye_to_eye',
        statusLabel: 'Discovered! Eyes lock with the enemy!',
        heroCoverRatio: 0.9,
        heroOffsetX: coverOffsetX - 1.4 - startleJolt * 1.2,
        heroOffsetBottom: coverOffsetBottom + 0.6,
        heroFacing: 'right',
        heroStridePhase: 0,
        heroCrouchScaleY: lerp(0.84, 0.94, clamp01(p * 2)),
        heroCrouchDropPx: lerp(10, 4, clamp01(p * 2)),
        heroKneeBend: lerp(0.9, 0.45, clamp01(p * 2)),
        heroArmSpread: 0.95,
        heroRotateDeg: -12 - startleJolt * 6,
        heroJumpPx: startleJolt * 12,
        heroMood: 'shocked',
        heroBehindCoverZ: true,
        heroPeekRatio: 0.95,
        heroCue: 'shock',
        enemyVisible: true,
        enemyOffsetX: coverOffsetX + 6.2,
        enemyOffsetBottom: coverOffsetBottom + 0.3,
        enemyFacing: 'left',
        enemyStridePhase: 0,
        enemyHeadYawDeg: -16,
        enemyLeanDeg: -16,
        enemyJumpPx: startleJolt * 6,
        enemyScaleBoost: 1.08,
        enemyAlertState: 'discovered',
        enemyCue: 'discovered',
        confrontationFreeze: true,
        suspicionLevel: 1,
        outcomeReadyToTransition: false,
      };
    }

    if (t < 2400) {
      // Phase D1: Recoil & visibly scramble out from behind cover onto the open trail
      const p = easeOutCubic((t - 1550) / 850);
      return {
        ...baseFrame,
        phase: 'recoil_emerge',
        statusLabel: 'Startled out of hiding!',
        heroCoverRatio: 1 - p,
        heroOffsetX: lerp(coverOffsetX - 1.4, -3.5, p),
        heroOffsetBottom: lerp(coverOffsetBottom + 0.6, 0, p),
        heroFacing: 'right',
        heroStridePhase: Math.sin(p * Math.PI * 3),
        heroCrouchScaleY: lerp(0.92, 1.0, p),
        heroCrouchDropPx: lerp(5, 0, p),
        heroKneeBend: lerp(0.45, 0.08, p),
        heroArmSpread: lerp(0.9, 0.35, p),
        heroRotateDeg: lerp(-12, -5, p),
        heroJumpPx: Math.sin(p * Math.PI) * 14,
        heroMood: 'shocked',
        heroBehindCoverZ: p < 0.32,
        heroPeekRatio: 0,
        heroCue: 'shock',
        enemyVisible: true,
        enemyOffsetX: lerp(coverOffsetX + 6.2, 6.5, p),
        enemyOffsetBottom: lerp(coverOffsetBottom + 0.3, 1.8, p),
        enemyFacing: 'left',
        enemyStridePhase: Math.sin(p * Math.PI * 2) * 0.7,
        enemyHeadYawDeg: -10,
        enemyLeanDeg: -12,
        enemyJumpPx: 0,
        enemyScaleBoost: 1.05,
        enemyAlertState: 'discovered',
        enemyCue: 'discovered',
        confrontationFreeze: false,
        suspicionLevel: 1,
        outcomeReadyToTransition: false,
      };
    }

    // Phase D2: Facing enemy on open trail ready for forced battle transition
    const p = easeOutCubic((t - 2400) / (HIDING_DISCOVERY_DURATION_MS - 2400));
    return {
      ...baseFrame,
      phase: 'confront_enemy',
      statusLabel: 'Forced into confrontation!',
      heroCoverRatio: 0,
      heroOffsetX: lerp(-3.5, -1.5, p),
      heroOffsetBottom: 0,
      heroFacing: 'right',
      heroStridePhase: 0,
      heroCrouchScaleY: 1,
      heroCrouchDropPx: 0,
      heroKneeBend: 0.1,
      heroArmSpread: 0.2 * (1 - p),
      heroRotateDeg: lerp(-5, 4, p),
      heroJumpPx: 0,
      heroMood: p > 0.45 ? 'determined' : 'shocked',
      heroBehindCoverZ: false,
      heroPeekRatio: 0,
      heroCue: 'none',
      enemyVisible: true,
      enemyOffsetX: lerp(6.5, 9.5, p),
      enemyOffsetBottom: 1.8,
      enemyFacing: 'left',
      enemyStridePhase: 0,
      enemyHeadYawDeg: -8,
      enemyLeanDeg: -14 * p,
      enemyJumpPx: Math.sin(p * Math.PI) * 5,
      enemyScaleBoost: 1.06,
      enemyAlertState: 'discovered',
      enemyCue: 'discovered',
      confrontationFreeze: false,
      suspicionLevel: 1,
      outcomeReadyToTransition: t >= HIDING_DISCOVERY_DURATION_MS - 20,
    };
  }

  // =========================================================================
  // OUTCOME 2: SUCCESSFUL ESCAPE FROM HIDING (Player emerges >= 15s safely)
  // 0 -> 720ms:    Enemy gives up and walks away along the trail
  // 720 -> 1220ms: Player shoulders relax & cautiously peeks out around cover
  // 1220 -> 1820ms: Player emerges from behind cover & stands up
  // 1820 -> 2100ms: Player looks toward trail where enemy left & resumes
  // =========================================================================
  if (mode === 'escaping') {
    const t = Math.max(0, Math.min(HIDING_ESCAPE_DURATION_MS, outcomeElapsedMs));

    if (t < 720) {
      const p = easeInOutQuad(t / 720);
      return {
        ...baseFrame,
        phase: 'enemy_leaving',
        statusLabel: 'Coast clearing—the enemy gives up and moves away...',
        heroCoverRatio: 1,
        heroOffsetX: coverOffsetX,
        heroOffsetBottom: coverOffsetBottom + 0.5,
        heroFacing: 'right',
        heroStridePhase: 0,
        heroCrouchScaleY: 0.84,
        heroCrouchDropPx: 10,
        heroKneeBend: 0.9,
        heroArmSpread: -0.1,
        heroRotateDeg: -2,
        heroJumpPx: 0,
        heroMood: 'focused',
        heroBehindCoverZ: true,
        heroPeekRatio: p > 0.55 ? (p - 0.55) / 0.45 * 0.45 : 0,
        heroCue: 'none',
        enemyVisible: p < 0.95,
        enemyOffsetX: lerp(2, 24, p),
        enemyOffsetBottom: lerp(3, 8, p),
        enemyFacing: 'right',
        enemyStridePhase: Math.sin(p * Math.PI * 3),
        enemyHeadYawDeg: 8,
        enemyLeanDeg: 4,
        enemyJumpPx: 0,
        enemyScaleBoost: Math.max(0.75, 1 - p * 0.25),
        enemyAlertState: 'leaving',
        enemyCue: 'none',
        confrontationFreeze: false,
        suspicionLevel: 0,
        outcomeReadyToTransition: false,
      };
    }

    if (t < 1220) {
      const p = (t - 720) / 500;
      return {
        ...baseFrame,
        phase: 'peek_clear',
        statusLabel: 'Checking the trail to make sure it is safe...',
        heroCoverRatio: 0.9,
        heroOffsetX: lerp(coverOffsetX, coverOffsetX + 2.2, p),
        heroOffsetBottom: coverOffsetBottom + 0.5,
        heroFacing: 'right',
        heroStridePhase: 0,
        heroCrouchScaleY: lerp(0.84, 0.92, p),
        heroCrouchDropPx: lerp(10, 5, p),
        heroKneeBend: lerp(0.9, 0.55, p),
        heroArmSpread: 0,
        heroRotateDeg: lerp(-2, 4, p),
        heroJumpPx: 0,
        heroMood: 'focused',
        heroBehindCoverZ: true,
        heroPeekRatio: lerp(0.45, 0.95, p),
        heroCue: 'relieved',
        enemyVisible: false,
        enemyOffsetX: 25,
        enemyOffsetBottom: 8,
        enemyFacing: 'right',
        enemyStridePhase: 0,
        enemyHeadYawDeg: 0,
        enemyLeanDeg: 0,
        enemyJumpPx: 0,
        enemyScaleBoost: 0.75,
        enemyAlertState: 'leaving',
        enemyCue: 'none',
        confrontationFreeze: false,
        suspicionLevel: 0,
        outcomeReadyToTransition: false,
      };
    }

    if (t < 1820) {
      const p = easeOutCubic((t - 1220) / 600);
      return {
        ...baseFrame,
        phase: 'emerge_cover',
        statusLabel: 'Emerging safely from cover...',
        heroCoverRatio: 1 - p,
        heroOffsetX: lerp(coverOffsetX + 2.2, 0, p),
        heroOffsetBottom: lerp(coverOffsetBottom + 0.5, 0, p),
        heroFacing: 'right',
        heroStridePhase: Math.sin(p * Math.PI * 2),
        heroCrouchScaleY: lerp(0.92, 1.0, p),
        heroCrouchDropPx: lerp(5, 0, p),
        heroKneeBend: lerp(0.55, 0, p),
        heroArmSpread: 0,
        heroRotateDeg: lerp(4, 0, p),
        heroJumpPx: 0,
        heroMood: 'idle',
        heroBehindCoverZ: p < 0.35,
        heroPeekRatio: 0,
        heroCue: 'none',
        enemyVisible: false,
        enemyOffsetX: 25,
        enemyOffsetBottom: 8,
        enemyFacing: 'right',
        enemyStridePhase: 0,
        enemyHeadYawDeg: 0,
        enemyLeanDeg: 0,
        enemyJumpPx: 0,
        enemyScaleBoost: 0.75,
        enemyAlertState: 'leaving',
        enemyCue: 'none',
        confrontationFreeze: false,
        suspicionLevel: 0,
        outcomeReadyToTransition: false,
      };
    }

    const p = easeOutCubic((t - 1820) / (HIDING_ESCAPE_DURATION_MS - 1820));
    return {
      ...baseFrame,
      phase: 'resume_trail',
      statusLabel: 'Standing clear on the trail!',
      heroCoverRatio: 0,
      heroOffsetX: lerp(0, 1.5, p),
      heroOffsetBottom: 0,
      heroFacing: 'right',
      heroStridePhase: Math.sin(p * Math.PI) * 0.45,
      heroCrouchScaleY: 1,
      heroCrouchDropPx: 0,
      heroKneeBend: 0,
      heroArmSpread: 0,
      heroRotateDeg: 0,
      heroJumpPx: 0,
      heroMood: 'determined',
      heroBehindCoverZ: false,
      heroPeekRatio: 0,
      heroCue: 'none',
      enemyVisible: false,
      enemyOffsetX: 25,
      enemyOffsetBottom: 8,
      enemyFacing: 'right',
      enemyStridePhase: 0,
      enemyHeadYawDeg: 0,
      enemyLeanDeg: 0,
      enemyJumpPx: 0,
      enemyScaleBoost: 0.75,
      enemyAlertState: 'leaving',
      enemyCue: 'none',
      confrontationFreeze: false,
      suspicionLevel: 0,
      outcomeReadyToTransition: t >= HIDING_ESCAPE_DURATION_MS - 20,
    };
  }

  // =========================================================================
  // ACTIVE SEARCH: PHASE A (Notice Danger) -> PHASE B (Move to Cover) -> PHASE C (Enemy Patrol)
  // =========================================================================
  if (hidingElapsedMs < 700) {
    // Phase A: Walking stops, hero notices approaching enemy & scans for cover
    const p = hidingElapsedMs / 700;
    const lookAround = p < 0.5 ? 1 : -1;
    return {
      ...baseFrame,
      phase: 'notice_danger',
      statusLabel: 'Danger spotted! Looking quickly for cover...',
      heroCoverRatio: 0,
      heroOffsetX: 0,
      heroOffsetBottom: 0,
      heroFacing: lookAround > 0 ? 'right' : 'left',
      heroStridePhase: 0,
      heroCrouchScaleY: 0.98,
      heroCrouchDropPx: 1,
      heroKneeBend: 0.12,
      heroArmSpread: 0.15,
      heroRotateDeg: lookAround * -4,
      heroJumpPx: p < 0.25 ? Math.sin((p / 0.25) * Math.PI) * 5 : 0,
      heroMood: 'alert',
      heroBehindCoverZ: false,
      heroPeekRatio: 0,
      heroCue: 'alert',
      enemyVisible: true,
      enemyOffsetX: lerp(24, 19, p),
      enemyOffsetBottom: 5.5,
      enemyFacing: 'left',
      enemyStridePhase: Math.sin(p * Math.PI * 2) * 0.7,
      enemyHeadYawDeg: -5,
      enemyLeanDeg: -4,
      enemyJumpPx: 0,
      enemyScaleBoost: 0.85,
      enemyAlertState: 'patrol',
      enemyCue: 'none',
      confrontationFreeze: false,
      suspicionLevel: 0,
      outcomeReadyToTransition: false,
    };
  }

  if (hidingElapsedMs < 1750) {
    // Phase B1: Character physically moves toward the cover spot on the side of the trail
    const p = easeInOutQuad((hidingElapsedMs - 700) / 1050);
    return {
      ...baseFrame,
      phase: 'move_to_cover',
      statusLabel: 'Dashing toward cover...',
      heroCoverRatio: p * 0.55,
      heroOffsetX: lerp(0, coverOffsetX + 2.8, p),
      heroOffsetBottom: lerp(0, coverOffsetBottom + 0.2, p),
      heroFacing: 'left',
      heroStridePhase: Math.sin(p * Math.PI * 4),
      heroCrouchScaleY: lerp(0.98, 0.9, p),
      heroCrouchDropPx: lerp(1, 5, p),
      heroKneeBend: lerp(0.15, 0.55, p),
      heroArmSpread: -0.25,
      heroRotateDeg: -8 * p,
      heroJumpPx: 0,
      heroMood: 'alert',
      heroBehindCoverZ: p > 0.75,
      heroPeekRatio: 0,
      heroCue: 'alert',
      enemyVisible: true,
      enemyOffsetX: lerp(19, 16, p),
      enemyOffsetBottom: 5.2,
      enemyFacing: 'left',
      enemyStridePhase: Math.sin(p * Math.PI * 2.5) * 0.8,
      enemyHeadYawDeg: -6,
      enemyLeanDeg: -5,
      enemyJumpPx: 0,
      enemyScaleBoost: 0.88,
      enemyAlertState: 'patrol',
      enemyCue: 'none',
      confrontationFreeze: false,
      suspicionLevel: 0,
      outcomeReadyToTransition: false,
    };
  }

  if (hidingElapsedMs < HIDING_ENTRY_DURATION_MS) {
    // Phase B2: Character bends knees, crouches behind the boulder/wall/bush & becomes occluded
    const p = easeOutCubic((hidingElapsedMs - 1750) / (HIDING_ENTRY_DURATION_MS - 1750));
    return {
      ...baseFrame,
      phase: 'enter_cover',
      statusLabel: 'Ducking low behind cover...',
      heroCoverRatio: lerp(0.55, 1.0, p),
      heroOffsetX: lerp(coverOffsetX + 2.8, coverOffsetX, p),
      heroOffsetBottom: lerp(coverOffsetBottom + 0.2, coverOffsetBottom + 0.6, p),
      heroFacing: p > 0.5 ? 'right' : 'left',
      heroStridePhase: 0,
      heroCrouchScaleY: lerp(0.9, 0.84, p),
      heroCrouchDropPx: lerp(5, 10, p),
      heroKneeBend: lerp(0.55, 0.92, p),
      heroArmSpread: -0.1,
      heroRotateDeg: -3,
      heroJumpPx: 0,
      heroMood: 'focused',
      heroBehindCoverZ: true,
      heroPeekRatio: 0.15 * p,
      heroCue: 'nervous',
      enemyVisible: true,
      enemyOffsetX: lerp(16, 14, p),
      enemyOffsetBottom: 4.8,
      enemyFacing: 'left',
      enemyStridePhase: Math.sin(p * Math.PI) * 0.6,
      enemyHeadYawDeg: -8,
      enemyLeanDeg: -4,
      enemyJumpPx: 0,
      enemyScaleBoost: 0.92,
      enemyAlertState: 'searching',
      enemyCue: 'searching',
      confrontationFreeze: false,
      suspicionLevel: 0.1,
      outcomeReadyToTransition: false,
    };
  }

  // Phase C: Continuous Enemy Search & Reactive Hero Peek/Retract
  const searchMs = hidingElapsedMs - HIDING_ENTRY_DURATION_MS;
  const patrol = evaluateSearchPatrol(searchMs, hidingElapsedSec, maxDurationSec);
  const lateSuspicion =
    maxDurationSec > 0 ? clamp01((hidingElapsedSec - (maxDurationSec - 9)) / 8) : 0;

  // Hero briefly peeks slightly when enemy is looking away/distant, and immediately ducks when enemy looks toward cover!
  const safePeekCycle = Math.max(0, Math.sin((searchMs / 1000) * 1.15));
  const heroPeekRatio = patrol.lookingAtHeroCover ? 0 : safePeekCycle * 0.42;

  const phase: HidingPhase =
    lateSuspicion > 0.15
      ? 'suspicious_approach'
      : patrol.alertState === 'suspicious'
      ? 'enemy_near_cover'
      : 'concealed_search';

  const statusLabel =
    lateSuspicion > 0.45
      ? 'Danger! Enemy is closing in on your hiding spot!'
      : patrol.lookingAtHeroCover
      ? 'Hold breath—enemy is scanning near your cover!'
      : 'Staying low while enemy searches the trail...';

  return {
    ...baseFrame,
    phase,
    statusLabel,
    heroCoverRatio: 1,
    heroOffsetX: coverOffsetX + heroPeekRatio * 1.6,
    heroOffsetBottom: coverOffsetBottom + 0.6,
    heroFacing: 'right',
    heroStridePhase: 0,
    heroCrouchScaleY: lerp(0.84, 0.87, heroPeekRatio),
    heroCrouchDropPx: lerp(10.5, 8.5, heroPeekRatio),
    heroKneeBend: 0.92,
    heroArmSpread: -0.1,
    heroRotateDeg: lerp(-3, 2, heroPeekRatio),
    heroJumpPx: 0,
    heroMood: lateSuspicion > 0.35 ? 'alert' : 'focused',
    heroBehindCoverZ: true,
    heroPeekRatio,
    heroCue: 'nervous',
    enemyVisible: true,
    enemyOffsetX: patrol.x,
    enemyOffsetBottom: patrol.bottom,
    enemyFacing: patrol.facing,
    enemyStridePhase: patrol.stride,
    enemyHeadYawDeg: patrol.headYaw,
    enemyLeanDeg: patrol.lean,
    enemyJumpPx: 0,
    enemyScaleBoost: patrol.x < 0 ? 1.02 : 0.94,
    enemyAlertState: patrol.alertState,
    enemyCue: patrol.cue,
    confrontationFreeze: false,
    suspicionLevel: Math.max(lateSuspicion, patrol.lookingAtHeroCover ? 0.55 : 0.2),
    outcomeReadyToTransition: false,
  };
}
