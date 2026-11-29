import { WeaponAttackStyle } from '../types/game';

export type CampfireMode = 'resting' | 'waking';

export type CampfirePhase =
  | 'approach_camp'
  | 'stow_weapon'
  | 'sit_down'
  | 'recline_sleep'
  | 'sleeping'
  | 'open_eyes'
  | 'sit_upright'
  | 'stand_up'
  | 'retrieve_weapon'
  | 'turn_to_trail'
  | 'ready_to_resume';

export interface CampfireChoreographyFrame {
  mode: CampfireMode;
  phase: CampfirePhase;
  statusLabel: string;
  /** Progress ratio 0..1 from trail spot to chair beside campfire (0 = trail spot, 1 = seated at chair) */
  heroAdvanceRatio: number;
  /** Seated leg bend ratio 0..1 */
  seatedRatio: number;
  /** Knee bend ratio 0..1 */
  kneeBend: number;
  /** Torso backward recline angle in degrees (positive tilts back toward chair backrest) */
  reclineDeg: number;
  /** Vertical drop in px to lower hero onto chair seat */
  seatDropPx: number;
  /** Subtle chest breathing rise/fall in px while sleeping */
  breathOffsetPx: number;
  /** Continuous stride phase during approach/return walk */
  stridePhase: number;
  /** Hero facing direction */
  heroFacing: 'right' | 'left';
  /** Closed eyes state (true during sleep, false once awake) */
  eyesClosed: boolean;
  /** Show floating gentle z Z sleep cues */
  showSleepZzz: boolean;
  /** Whether the equipped weapon is currently held in the hero's hand */
  weaponInHand: boolean;
  /** Whether the stowed weapon prop is visibly resting beside the chair */
  weaponStowedAtChair: boolean;
  /** Weapon stow/retrieve hand transition angle & reach ratio 0..1 */
  weaponAngleDelta: number;
  armReachRatio: number;
  /** When waking completes, true signals ready to call onLeaveRest */
  readyToLeaveCamp: boolean;
}

export const CAMPFIRE_ENTRY_TIMINGS = {
  approachEndMs: 520,
  stowEndMs: 1220,
  sitEndMs: 1840,
  reclineEndMs: 2480,
} as const;

export const CAMPFIRE_WAKE_TIMINGS = {
  openEyesEndMs: 420,
  sitUprightEndMs: 880,
  standUpEndMs: 1440,
  retrieveEndMs: 2040,
  turnEndMs: 2300,
} as const;

export const CAMPFIRE_WAKE_DURATION_MS = CAMPFIRE_WAKE_TIMINGS.turnEndMs;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOut(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function easeOut(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 2);
}

export function getStowAngleForWeapon(style: WeaponAttackStyle): number {
  switch (style) {
    case 'knife':
    case 'sword':
      return 74; // downward sheath / lean against rest post
    case 'bow':
      return -38; // unbrace and lean bow upright
    case 'magic_wand':
    case 'magic_staff':
    case 'physical_staff':
      return 38; // tilt staff down onto wooden rest
    default:
      return 0;
  }
}

export function evaluateCampfireRestFrame(params: {
  mode: CampfireMode;
  hasEquippedWeapon: boolean;
  weaponStyle: WeaponAttackStyle;
  restElapsedMs: number;
  wakeElapsedMs: number;
}): CampfireChoreographyFrame {
  const { mode, hasEquippedWeapon, weaponStyle, restElapsedMs, wakeElapsedMs } = params;
  const stowAngle = getStowAngleForWeapon(weaponStyle);

  if (mode === 'resting') {
    const ms = Math.max(0, restElapsedMs);

    // Phase 1: Walk to the resting chair beside the campfire
    if (ms < CAMPFIRE_ENTRY_TIMINGS.approachEndMs) {
      const u = easeInOut(ms / CAMPFIRE_ENTRY_TIMINGS.approachEndMs);
      return {
        mode,
        phase: 'approach_camp',
        statusLabel: 'Approaching Campfire Chair...',
        heroAdvanceRatio: u * 0.85,
        seatedRatio: 0,
        kneeBend: 0,
        reclineDeg: 0,
        seatDropPx: 0,
        breathOffsetPx: 0,
        stridePhase: Math.sin((ms / 1000) * 3.0 * Math.PI * 2) * (1 - u * 0.4),
        heroFacing: 'right',
        eyesClosed: false,
        showSleepZzz: false,
        weaponInHand: hasEquippedWeapon,
        weaponStowedAtChair: false,
        weaponAngleDelta: 0,
        armReachRatio: 0,
        readyToLeaveCamp: false,
      };
    }

    // Phase 2: Stow / lean equipped weapon beside the resting chair
    if (ms < CAMPFIRE_ENTRY_TIMINGS.stowEndMs) {
      const dur = CAMPFIRE_ENTRY_TIMINGS.stowEndMs - CAMPFIRE_ENTRY_TIMINGS.approachEndMs;
      const u = clamp01((ms - CAMPFIRE_ENTRY_TIMINGS.approachEndMs) / dur);
      const putDown = u >= 0.56;
      const reachBell = Math.sin(u * Math.PI);
      return {
        mode,
        phase: 'stow_weapon',
        statusLabel: hasEquippedWeapon ? 'Putting Away Weapon...' : 'Settling by Campfire...',
        heroAdvanceRatio: 0.85 + u * 0.1,
        seatedRatio: 0,
        kneeBend: reachBell * 0.14,
        reclineDeg: reachBell * 6,
        seatDropPx: 0,
        breathOffsetPx: 0,
        stridePhase: 0,
        heroFacing: 'right',
        eyesClosed: false,
        showSleepZzz: false,
        weaponInHand: hasEquippedWeapon && !putDown,
        weaponStowedAtChair: hasEquippedWeapon && putDown,
        weaponAngleDelta: stowAngle * Math.min(1, u * 1.6),
        armReachRatio: hasEquippedWeapon ? reachBell : 0,
        readyToLeaveCamp: false,
      };
    }

    // Phase 3: Bend knees and sit down onto the resting chair
    if (ms < CAMPFIRE_ENTRY_TIMINGS.sitEndMs) {
      const dur = CAMPFIRE_ENTRY_TIMINGS.sitEndMs - CAMPFIRE_ENTRY_TIMINGS.stowEndMs;
      const u = easeInOut((ms - CAMPFIRE_ENTRY_TIMINGS.stowEndMs) / dur);
      return {
        mode,
        phase: 'sit_down',
        statusLabel: 'Sitting in Camp Chair...',
        heroAdvanceRatio: 0.95 + u * 0.05,
        seatedRatio: u,
        kneeBend: u * 0.85,
        reclineDeg: -u * 3,
        seatDropPx: u * 14,
        breathOffsetPx: 0,
        stridePhase: 0,
        heroFacing: 'left', // Face warmly toward the campfire on the left/right
        eyesClosed: false,
        showSleepZzz: false,
        weaponInHand: false,
        weaponStowedAtChair: hasEquippedWeapon,
        weaponAngleDelta: 0,
        armReachRatio: 0,
        readyToLeaveCamp: false,
      };
    }

    // Phase 4: Recline against backrest and close eyes
    if (ms < CAMPFIRE_ENTRY_TIMINGS.reclineEndMs) {
      const dur = CAMPFIRE_ENTRY_TIMINGS.reclineEndMs - CAMPFIRE_ENTRY_TIMINGS.sitEndMs;
      const u = easeOut((ms - CAMPFIRE_ENTRY_TIMINGS.sitEndMs) / dur);
      return {
        mode,
        phase: 'recline_sleep',
        statusLabel: 'Reclining to Sleep...',
        heroAdvanceRatio: 1,
        seatedRatio: 1,
        kneeBend: 0.85,
        reclineDeg: -3 - u * 13,
        seatDropPx: 14 + u * 2,
        breathOffsetPx: 0,
        stridePhase: 0,
        heroFacing: 'left',
        eyesClosed: u >= 0.45,
        showSleepZzz: u >= 0.72,
        weaponInHand: false,
        weaponStowedAtChair: hasEquippedWeapon,
        weaponAngleDelta: 0,
        armReachRatio: 0,
        readyToLeaveCamp: false,
      };
    }

    // Phase 5: Continuous deep calm breathing & sleeping loop
    const sleepSec = (ms - CAMPFIRE_ENTRY_TIMINGS.reclineEndMs) / 1000;
    const breathWave = Math.sin(sleepSec * 1.45);
    return {
      mode,
      phase: 'sleeping',
      statusLabel: 'Sleeping Peacefully by Fire...',
      heroAdvanceRatio: 1,
      seatedRatio: 1,
      kneeBend: 0.85,
      reclineDeg: -16 + breathWave * 1.1,
      seatDropPx: 16,
      breathOffsetPx: breathWave * 1.6,
      stridePhase: 0,
      heroFacing: 'left',
      eyesClosed: true,
      showSleepZzz: true,
      weaponInHand: false,
      weaponStowedAtChair: hasEquippedWeapon,
      weaponAngleDelta: 0,
      armReachRatio: 0,
      readyToLeaveCamp: false,
    };
  }

  // WAKE-UP SEQUENCE
  const wMs = Math.max(0, wakeElapsedMs);

  // Wake 1: Open eyes while reclined
  if (wMs < CAMPFIRE_WAKE_TIMINGS.openEyesEndMs) {
    const u = clamp01(wMs / CAMPFIRE_WAKE_TIMINGS.openEyesEndMs);
    return {
      mode,
      phase: 'open_eyes',
      statusLabel: 'Waking Up...',
      heroAdvanceRatio: 1,
      seatedRatio: 1,
      kneeBend: 0.85,
      reclineDeg: -16 + u * 3,
      seatDropPx: 16,
      breathOffsetPx: 0,
      stridePhase: 0,
      heroFacing: 'left',
      eyesClosed: u < 0.35,
      showSleepZzz: false,
      weaponInHand: false,
      weaponStowedAtChair: hasEquippedWeapon,
      weaponAngleDelta: 0,
      armReachRatio: 0,
      readyToLeaveCamp: false,
    };
  }

  // Wake 2: Sit upright from backrest
  if (wMs < CAMPFIRE_WAKE_TIMINGS.sitUprightEndMs) {
    const dur = CAMPFIRE_WAKE_TIMINGS.sitUprightEndMs - CAMPFIRE_WAKE_TIMINGS.openEyesEndMs;
    const u = easeInOut((wMs - CAMPFIRE_WAKE_TIMINGS.openEyesEndMs) / dur);
    return {
      mode,
      phase: 'sit_upright',
      statusLabel: 'Sitting Upright...',
      heroAdvanceRatio: 1,
      seatedRatio: 1 - u * 0.15,
      kneeBend: 0.85,
      reclineDeg: -13 * (1 - u) + u * 4,
      seatDropPx: 16 - u * 2,
      breathOffsetPx: 0,
      stridePhase: 0,
      heroFacing: 'left',
      eyesClosed: false,
      showSleepZzz: false,
      weaponInHand: false,
      weaponStowedAtChair: hasEquippedWeapon,
      weaponAngleDelta: 0,
      armReachRatio: 0,
      readyToLeaveCamp: false,
    };
  }

  // Wake 3: Lean forward and stand up cleanly from chair
  if (wMs < CAMPFIRE_WAKE_TIMINGS.standUpEndMs) {
    const dur = CAMPFIRE_WAKE_TIMINGS.standUpEndMs - CAMPFIRE_WAKE_TIMINGS.sitUprightEndMs;
    const u = easeOut((wMs - CAMPFIRE_WAKE_TIMINGS.sitUprightEndMs) / dur);
    return {
      mode,
      phase: 'stand_up',
      statusLabel: 'Standing Up...',
      heroAdvanceRatio: 1 - u * 0.12,
      seatedRatio: 0.85 * (1 - u),
      kneeBend: 0.85 * (1 - u),
      reclineDeg: 4 * (1 - u),
      seatDropPx: 14 * (1 - u),
      breathOffsetPx: 0,
      stridePhase: 0,
      heroFacing: 'right',
      eyesClosed: false,
      showSleepZzz: false,
      weaponInHand: false,
      weaponStowedAtChair: hasEquippedWeapon,
      weaponAngleDelta: 0,
      armReachRatio: 0,
      readyToLeaveCamp: false,
    };
  }

  // Wake 4: Reach and retrieve equipped weapon from beside chair back into hand
  if (wMs < CAMPFIRE_WAKE_TIMINGS.retrieveEndMs) {
    const dur = CAMPFIRE_WAKE_TIMINGS.retrieveEndMs - CAMPFIRE_WAKE_TIMINGS.standUpEndMs;
    const u = clamp01((wMs - CAMPFIRE_WAKE_TIMINGS.standUpEndMs) / dur);
    const pickedUp = u >= 0.45;
    const reachBell = Math.sin(u * Math.PI);
    return {
      mode,
      phase: 'retrieve_weapon',
      statusLabel: hasEquippedWeapon ? 'Retrieving Weapon...' : 'Preparing to Depart...',
      heroAdvanceRatio: 0.88 - u * 0.35,
      seatedRatio: 0,
      kneeBend: reachBell * 0.12,
      reclineDeg: reachBell * 5,
      seatDropPx: 0,
      breathOffsetPx: 0,
      stridePhase: 0,
      heroFacing: 'right',
      eyesClosed: false,
      showSleepZzz: false,
      weaponInHand: hasEquippedWeapon && pickedUp,
      weaponStowedAtChair: hasEquippedWeapon && !pickedUp,
      weaponAngleDelta: pickedUp ? stowAngle * (1 - clamp01((u - 0.45) / 0.55)) : stowAngle,
      armReachRatio: hasEquippedWeapon ? reachBell : 0,
      readyToLeaveCamp: false,
    };
  }

  // Wake 5: Step back toward trail & transition out of rest
  const dur = CAMPFIRE_WAKE_TIMINGS.turnEndMs - CAMPFIRE_WAKE_TIMINGS.retrieveEndMs;
  const u = clamp01((wMs - CAMPFIRE_WAKE_TIMINGS.retrieveEndMs) / dur);
  return {
    mode,
    phase: u >= 0.99 ? 'ready_to_resume' : 'turn_to_trail',
    statusLabel: 'Ready for the Trail!',
    heroAdvanceRatio: 0.53 * (1 - u),
    seatedRatio: 0,
    kneeBend: 0,
    reclineDeg: 0,
    seatDropPx: 0,
    breathOffsetPx: 0,
    stridePhase: Math.sin(u * Math.PI * 2) * 0.6,
    heroFacing: 'right',
    eyesClosed: false,
    showSleepZzz: false,
    weaponInHand: hasEquippedWeapon,
    weaponStowedAtChair: false,
    weaponAngleDelta: 0,
    armReachRatio: 0,
    readyToLeaveCamp: wMs >= CAMPFIRE_WAKE_TIMINGS.turnEndMs,
  };
}
