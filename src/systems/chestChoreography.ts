export type ChestOpeningPhase =
  | 'approach'
  | 'unlock_latch'
  | 'lid_opening'
  | 'item_emerge'
  | 'item_hover'
  | 'fly_to_bag'
  | 'complete';

export interface ChestOpeningFrame {
  phase: ChestOpeningPhase;
  elapsedMs: number;
  progress: number;
  /** Hinged lid rotation angle in degrees (0 = closed, -74 = wide open). */
  lidAngleDeg: number;
  /** Radiant inner chest glow (0..1). */
  cavityGlow: number;
  /** Lock snap burst intensity (0..1). */
  unlockBurst: number;
  /** Revealed weapon visibility (0..1). */
  itemOpacity: number;
  /** Vertical rise above chest center in px during emerge/hover. */
  itemRisePx: number;
  /** Scale multiplier for revealed weapon (0.35 -> 1.08 -> 0.55 into Bag). */
  itemScale: number;
  /** Arc displacement toward Bag icon during fly_to_bag phase in px. */
  flyToBagX: number;
  flyToBagY: number;
  /** True once lid has visibly opened beyond 40%. */
  chestUnlockedVisual: boolean;
  /** True while item name/rarity banner should be shown cleanly. */
  showRewardBanner: boolean;
  /** True when full sequence completes and world/dialog can resume. */
  done: boolean;
  statusLabel: string;
}

export const CHEST_OPENING_DURATION_MS = 3400;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutQuad(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

export function evaluateChestOpeningFrame(
  elapsedMs: number,
  hasWeaponReward = true
): ChestOpeningFrame {
  const clampedMs = Math.max(0, elapsedMs);
  const progress = clamp01(clampedMs / CHEST_OPENING_DURATION_MS);

  let phase: ChestOpeningPhase = 'approach';
  let statusLabel = 'Unsealing Relic Lock...';

  if (clampedMs < 420) {
    phase = 'approach';
    statusLabel = 'Channeling Energy Cells...';
  } else if (clampedMs < 820) {
    phase = 'unlock_latch';
    statusLabel = 'Relic Seal Broken!';
  } else if (clampedMs < 1450) {
    phase = 'lid_opening';
    statusLabel = 'Opening Relic Chest...';
  } else if (clampedMs < 2150) {
    phase = 'item_emerge';
    statusLabel = 'Relic Emerging...';
  } else if (clampedMs < 2750) {
    phase = 'item_hover';
    statusLabel = 'Relic Discovered!';
  } else if (clampedMs < CHEST_OPENING_DURATION_MS) {
    phase = 'fly_to_bag';
    statusLabel = 'Storing Relic in Bag...';
  } else {
    phase = 'complete';
    statusLabel = 'Added to Bag!';
  }

  // Unlock snap bell around 420..920ms
  const unlockBurst =
    clampedMs >= 400 && clampedMs <= 960
      ? Math.sin(clamp01((clampedMs - 400) / 560) * Math.PI)
      : 0;

  // Lid smoothly hinges open between 800..1500ms
  const lidOpenT = easeOutCubic((clampedMs - 800) / 700);
  const lidAngleDeg = lidOpenT <= 0 ? 0 : -74 * lidOpenT;

  // Interior golden/emerald cavity glow peaks during lid open & item emergence
  const cavityGlow =
    clampedMs < 750
      ? clamp01(clampedMs / 750) * 0.25
      : clampedMs < 2850
      ? Math.min(1, 0.25 + easeOutCubic((clampedMs - 750) / 700) * 0.75)
      : Math.max(0.25, 1 - clamp01((clampedMs - 2850) / 550) * 0.75);

  // Item emergence (1450..2150), hover (2150..2750), fly-to-bag (2750..3400)
  let itemOpacity = 0;
  let itemRisePx = 0;
  let itemScale = 0.4;
  let flyToBagX = 0;
  let flyToBagY = 0;

  if (hasWeaponReward && clampedMs >= 1400) {
    if (clampedMs < 2150) {
      const u = easeOutCubic((clampedMs - 1400) / 750);
      itemOpacity = clamp01(u * 1.35);
      itemRisePx = 8 + u * 44;
      itemScale = 0.42 + u * 0.66;
    } else if (clampedMs < 2750) {
      const hoverU = clamp01((clampedMs - 2150) / 600);
      itemOpacity = 1;
      itemRisePx = 52 + Math.sin(hoverU * Math.PI * 2) * 5;
      itemScale = 1.08 + Math.sin(hoverU * Math.PI) * 0.05;
    } else if (clampedMs < CHEST_OPENING_DURATION_MS) {
      const bagU = easeInOutQuad((clampedMs - 2750) / (CHEST_OPENING_DURATION_MS - 2750));
      itemOpacity = Math.max(0.15, 1 - Math.max(0, bagU - 0.68) / 0.32);
      itemRisePx = 52 * (1 - bagU);
      itemScale = 1.08 - bagU * 0.56;
      // Smooth arc toward bottom-right Bag destination
      flyToBagX = bagU * 88;
      flyToBagY = bagU * 76 - Math.sin(bagU * Math.PI) * 28;
    } else {
      itemOpacity = 0;
      itemRisePx = 0;
      itemScale = 0.52;
      flyToBagX = 88;
      flyToBagY = 76;
    }
  }

  return {
    phase,
    elapsedMs: clampedMs,
    progress,
    lidAngleDeg,
    cavityGlow,
    unlockBurst,
    itemOpacity,
    itemRisePx,
    itemScale,
    flyToBagX,
    flyToBagY,
    chestUnlockedVisual: lidOpenT > 0.42,
    showRewardBanner: hasWeaponReward && clampedMs >= 1650 && clampedMs < CHEST_OPENING_DURATION_MS,
    done: clampedMs >= CHEST_OPENING_DURATION_MS,
    statusLabel,
  };
}
