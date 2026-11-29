import { ObstacleDef, WeaponAttackStyle } from '../types/game';

/**
 * Trailbound Obstacle Traversal & Choreography Engine
 * --------------------------------------------------
 * Separates obstacle interactions strictly by physical obstacle category:
 *  - Jumpable obstacles (boulders, thorn patches, gaps, burrow rims):
 *    Approach -> Stop -> Assess -> Crouch Prep -> Diagonal Leap -> Clear Far Edge -> Land -> Resume.
 *  - Destructible obstacles (fallen wooden logs, wooden barricades, smashable stone rockslides):
 *    Approach -> Stop -> Weapon Prep -> Wind-Up -> Weapon-Adapted Strike -> Fracture & Split -> Step Past.
 *  - Arcane crystal barrier:
 *    Approach -> Sense Ward -> Channel -> Bolt Release -> Shatter Shards -> Resume.
 */

export type ObstacleInteractionKind =
  | 'jump_over_boulder'
  | 'jump_over_thorn'
  | 'long_jump_gap'
  | 'vault_rim_hole'
  | 'strike_break_log'
  | 'strike_break_wood_barrier'
  | 'smash_stone'
  | 'magic_shatter_barrier';

export type ObstaclePhase =
  | 'approach'
  | 'recognize'
  | 'prepare'
  | 'takeoff'
  | 'crossing'
  | 'land'
  | 'recover';

export type HeroMood = 'idle' | 'focused' | 'determined' | 'triumphant';

export type ObstacleZLayerMode = 'in_front' | 'airborne_above' | 'beyond_behind';

export type ObstacleSoundCue =
  | 'jump_takeoff'
  | 'land_thud'
  | 'leaves_rustle'
  | 'magic_release'
  | 'barrier_shatter'
  | 'weapon_whoosh'
  | 'bow_release'
  | 'wood_crack'
  | 'wood_break'
  | 'stone_impact'
  | 'stone_break';

export interface ObstacleSpatialAnchors {
  /** Normalized progress along hero->obstacle vector where character stops for action */
  takeoffRatio: number;
  /** Normalized progress of the obstacle's near collision edge */
  nearEdgeRatio: number;
  /** Normalized progress of the obstacle's center */
  centerRatio: number;
  /** Normalized progress of the obstacle's far collision edge */
  farEdgeRatio: number;
  /** Normalized progress where character touches down or lands strike recovery */
  landingRatio: number;
  /** Normalized progress after brief forward walk resume */
  resumeRatio: number;
}

export interface ObstacleJumpGeometry {
  takeoffPosition: { xPct: number; bottomPct: number };
  obstacleNearEdge: { xPct: number; bottomPct: number };
  obstacleCenter: { xPct: number; bottomPct: number };
  obstacleFarEdge: { xPct: number; bottomPct: number };
  landingPosition: { xPct: number; bottomPct: number };
}

export const OBSTACLE_SPATIAL_ANCHORS: Record<
  ObstacleInteractionKind,
  ObstacleSpatialAnchors
> = {
  jump_over_boulder: {
    takeoffRatio: 0.28,
    nearEdgeRatio: 0.56,
    centerRatio: 1.0,
    farEdgeRatio: 1.44,
    landingRatio: 1.78,
    resumeRatio: 1.94,
  },
  jump_over_thorn: {
    takeoffRatio: 0.24,
    nearEdgeRatio: 0.54,
    centerRatio: 1.0,
    farEdgeRatio: 1.46,
    landingRatio: 1.84,
    resumeRatio: 1.98,
  },
  long_jump_gap: {
    takeoffRatio: 0.26,
    nearEdgeRatio: 0.54,
    centerRatio: 1.0,
    farEdgeRatio: 1.46,
    landingRatio: 1.92,
    resumeRatio: 2.06,
  },
  vault_rim_hole: {
    takeoffRatio: 0.28,
    nearEdgeRatio: 0.58,
    centerRatio: 1.0,
    farEdgeRatio: 1.42,
    landingRatio: 1.78,
    resumeRatio: 1.94,
  },
  strike_break_log: {
    takeoffRatio: 0.42,
    nearEdgeRatio: 0.58,
    centerRatio: 1.0,
    farEdgeRatio: 1.42,
    landingRatio: 0.54,
    resumeRatio: 1.56,
  },
  strike_break_wood_barrier: {
    takeoffRatio: 0.40,
    nearEdgeRatio: 0.58,
    centerRatio: 1.0,
    farEdgeRatio: 1.42,
    landingRatio: 0.52,
    resumeRatio: 1.56,
  },
  smash_stone: {
    takeoffRatio: 0.42,
    nearEdgeRatio: 0.58,
    centerRatio: 1.0,
    farEdgeRatio: 1.42,
    landingRatio: 0.54,
    resumeRatio: 1.56,
  },
  magic_shatter_barrier: {
    takeoffRatio: 0.2,
    nearEdgeRatio: 0.56,
    centerRatio: 1.0,
    farEdgeRatio: 1.44,
    landingRatio: 0.42,
    resumeRatio: 0.56,
  },
};

export function isDestructibleObstacleKind(kind: ObstacleInteractionKind): boolean {
  return (
    kind === 'strike_break_log' ||
    kind === 'strike_break_wood_barrier' ||
    kind === 'smash_stone' ||
    kind === 'magic_shatter_barrier'
  );
}

export function computeObstacleJumpGeometry(params: {
  kind: ObstacleInteractionKind;
  heroStartX: number;
  heroStartBottom: number;
  obstacleX: number;
  obstacleBottom: number;
}): ObstacleJumpGeometry {
  const { kind, heroStartX, heroStartBottom, obstacleX, obstacleBottom } = params;
  const anchors = OBSTACLE_SPATIAL_ANCHORS[kind];
  const dx = obstacleX - heroStartX;
  const dy = obstacleBottom - heroStartBottom;
  const pointAt = (ratio: number) => ({
    xPct: Math.max(6, Math.min(94, heroStartX + dx * ratio)),
    bottomPct: Math.max(3, Math.min(54, heroStartBottom + dy * ratio)),
  });

  return {
    takeoffPosition: pointAt(anchors.takeoffRatio),
    obstacleNearEdge: pointAt(anchors.nearEdgeRatio),
    obstacleCenter: pointAt(anchors.centerRatio),
    obstacleFarEdge: pointAt(anchors.farEdgeRatio),
    landingPosition: pointAt(anchors.landingRatio),
  };
}

export interface ObstacleChoreographyFrame {
  kind: ObstacleInteractionKind;
  phase: ObstaclePhase;
  phaseLabel: string;
  progress: number;
  /** 0 = initial stopped position before obstacle; 1.0 = obstacle center; >1.44 = beyond far edge */
  heroAdvanceRatio: number;
  /** Subtle lateral arc offset in 16:9 % (used by hole rim-sidestep leap) */
  lateralArcPct: number;
  jumpPx: number;
  crouchScaleY: number;
  crouchDropPx: number;
  /** 0..1 explicit knee flexion for crouch prep and landing impact absorption */
  kneeBend: number;
  /** -1..1 arm swing/spread (-1 = pulled back for takeoff, +1 = raised/forward for balance) */
  armSpread: number;
  rotateDeg: number;
  weaponAngleDelta: number;
  swingArcProgress: number;
  chargeGlow: number;
  stridePhase: number;
  mood: HeroMood;
  /** Depth sorting mode relative to the obstacle sprite */
  zLayerMode: ObstacleZLayerMode;
  /** True when hero is physically airborne above an intact hazard */
  aboveObstacleZ: boolean;
  /** Trigger landing or takeoff dust burst */
  dustMoment: boolean;

  // Weapon-driven strike details (for log/barricade/stone breaking)
  attackStyle: WeaponAttackStyle;
  bowDrawProgress: number;
  bowArrowNocked: boolean;
  thrustOffsetPx: number;
  twoHandGrip: boolean;
  castGatherProgress: number;
  freeHandCastProgress: number;
  showSlashArc: boolean;

  // Obstacle visual reaction state
  shakePx: number;
  crackOpacity: number;
  /** 0 = whole, 0..1 = splitting/tumbling apart into sides */
  splitProgress: number;
  /** 0..1 = remaining opacity of obstacle after breaking/shattering */
  obstacleOpacity: number;
  /** Sway angle for intact vines/foliage when vaulted over */
  swayDeg: number;
  /** Magic ripple/glow intensity on barrier */
  barrierGlow: number;
  /** 0..1 projectile travel from hero weapon toward obstacle */
  magicProjectileProgress: number;
  /** Active contact/break burst particles */
  impactActive: boolean;
  /** Whether the obstacle physically stays intact behind the character after clearing */
  staysIntactBehind: boolean;
}

export function classifyObstacleInteraction(
  visualType: ObstacleDef['visualType'],
  obstacleId?: string
): ObstacleInteractionKind {
  const id = (obstacleId ?? '').toLowerCase();
  if (id === 'summit_barrier') return 'magic_shatter_barrier';
  if (
    id === 'summit_tree' ||
    id.includes('wood_barrier') ||
    id.includes('wooden_barricade') ||
    id.includes('barricade')
  ) {
    return 'strike_break_wood_barrier';
  }
  if (
    id === 'ridge_barrier' ||
    id.includes('small_rock') ||
    id.includes('crumbly') ||
    id.includes('stone')
  ) {
    return 'smash_stone';
  }
  // Fallen wooden logs & snags are STRUCK & BROKEN, never jumped!
  if (visualType === 'tree') return 'strike_break_log';
  if (visualType === 'briar') return 'jump_over_thorn';
  if (visualType === 'gap') return 'long_jump_gap';
  if (visualType === 'hole') return 'vault_rim_hole';
  return 'jump_over_boulder';
}

export function getObstacleDurationMs(kind: ObstacleInteractionKind): number {
  switch (kind) {
    case 'jump_over_boulder':
      return 2080;
    case 'jump_over_thorn':
      return 2060;
    case 'long_jump_gap':
      return 2140;
    case 'vault_rim_hole':
      return 2020;
    case 'strike_break_log':
      return 2120;
    case 'strike_break_wood_barrier':
      return 2160;
    case 'smash_stone':
      return 2180;
    case 'magic_shatter_barrier':
      return 2360;
  }
}

export function getObstacleSoundMilestones(
  kind: ObstacleInteractionKind,
  attackStyle: WeaponAttackStyle = 'sword'
): Array<{ atMs: number; cue: ObstacleSoundCue }> {
  switch (kind) {
    case 'magic_shatter_barrier':
      return [
        { atMs: 1080, cue: 'magic_release' },
        { atMs: 1380, cue: 'barrier_shatter' },
      ];
    case 'strike_break_log':
    case 'strike_break_wood_barrier':
      return [
        {
          atMs: 960,
          cue:
            attackStyle === 'bow'
              ? 'bow_release'
              : attackStyle === 'magic_wand' || attackStyle === 'magic_staff'
              ? 'magic_release'
              : 'weapon_whoosh',
        },
        { atMs: 1180, cue: 'wood_crack' },
        { atMs: 1340, cue: 'wood_break' },
      ];
    case 'smash_stone':
      return [
        {
          atMs: 960,
          cue:
            attackStyle === 'bow'
              ? 'bow_release'
              : attackStyle === 'magic_wand' || attackStyle === 'magic_staff'
              ? 'magic_release'
              : 'weapon_whoosh',
        },
        { atMs: 1180, cue: 'stone_impact' },
        { atMs: 1340, cue: 'stone_break' },
      ];
    case 'jump_over_thorn':
      return [
        { atMs: 820, cue: 'jump_takeoff' },
        { atMs: 1180, cue: 'leaves_rustle' },
        { atMs: 1580, cue: 'land_thud' },
      ];
    case 'long_jump_gap':
      return [
        { atMs: 850, cue: 'jump_takeoff' },
        { atMs: 1640, cue: 'land_thud' },
      ];
    case 'jump_over_boulder':
    case 'vault_rim_hole':
    default:
      return [
        { atMs: 820, cue: 'jump_takeoff' },
        { atMs: 1560, cue: 'land_thud' },
      ];
  }
}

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

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

export function evaluateObstacleChoreography(
  kind: ObstacleInteractionKind,
  elapsedMs: number,
  attackStyle: WeaponAttackStyle = 'sword'
): ObstacleChoreographyFrame {
  const totalMs = getObstacleDurationMs(kind);
  const t = Math.max(0, Math.min(totalMs, elapsedMs));
  const progress = t / totalMs;
  const anchors = OBSTACLE_SPATIAL_ANCHORS[kind];

  const baseWeaponMeta = {
    attackStyle,
    bowDrawProgress: 0,
    bowArrowNocked: false,
    thrustOffsetPx: 0,
    twoHandGrip: attackStyle === 'physical_staff',
    castGatherProgress: 0,
    freeHandCastProgress: 0,
    showSlashArc: attackStyle === 'sword' || attackStyle === 'knife',
  };

  // =========================================================================
  // 1. CRYSTAL BARRIER: Magic Shatter Choreography
  // =========================================================================
  if (kind === 'magic_shatter_barrier') {
    if (t < 340) {
      const p = easeOutCubic(t / 340);
      return {
        ...baseWeaponMeta,
        kind,
        phase: 'approach',
        phaseLabel: 'Approaching crystal barrier...',
        progress,
        heroAdvanceRatio: p * anchors.takeoffRatio,
        lateralArcPct: 0,
        jumpPx: 0,
        crouchScaleY: 1,
        crouchDropPx: 0,
        kneeBend: 0,
        armSpread: 0,
        rotateDeg: 0,
        weaponAngleDelta: 0,
        swingArcProgress: 0,
        chargeGlow: 0,
        stridePhase: Math.sin(p * Math.PI * 2) * (1 - p * 0.5),
        mood: 'focused',
        zLayerMode: 'in_front',
        aboveObstacleZ: false,
        dustMoment: false,
        shakePx: 0,
        crackOpacity: 0,
        splitProgress: 0,
        obstacleOpacity: 1,
        swayDeg: 0,
        barrierGlow: 0.25,
        magicProjectileProgress: 0,
        impactActive: false,
        staysIntactBehind: false,
      };
    }

    if (t < 640) {
      return {
        ...baseWeaponMeta,
        kind,
        phase: 'recognize',
        phaseLabel: 'Sensing arcane ward...',
        progress,
        heroAdvanceRatio: anchors.takeoffRatio,
        lateralArcPct: 0,
        jumpPx: 0,
        crouchScaleY: 1,
        crouchDropPx: 0,
        kneeBend: 0.1,
        armSpread: 0.2,
        rotateDeg: -2,
        weaponAngleDelta: -14,
        swingArcProgress: 0,
        chargeGlow: 0.3,
        stridePhase: 0,
        mood: 'determined',
        zLayerMode: 'in_front',
        aboveObstacleZ: false,
        dustMoment: false,
        shakePx: 0,
        crackOpacity: 0,
        splitProgress: 0,
        obstacleOpacity: 1,
        swayDeg: 0,
        barrierGlow: 0.4,
        magicProjectileProgress: 0,
        impactActive: false,
        staysIntactBehind: false,
      };
    }

    if (t < 1080) {
      const p = easeInOutQuad((t - 640) / 440);
      return {
        ...baseWeaponMeta,
        kind,
        phase: 'prepare',
        phaseLabel: 'Channeling resonant pulse...',
        progress,
        heroAdvanceRatio: anchors.takeoffRatio - p * 0.04,
        lateralArcPct: 0,
        jumpPx: p * 4,
        crouchScaleY: 1,
        crouchDropPx: 0,
        kneeBend: 0.15,
        armSpread: 0.4 * p,
        rotateDeg: -4,
        weaponAngleDelta: -14 - p * 26,
        swingArcProgress: 0,
        chargeGlow: 0.3 + p * 0.7,
        castGatherProgress: p,
        freeHandCastProgress: p,
        stridePhase: 0,
        mood: 'determined',
        zLayerMode: 'in_front',
        aboveObstacleZ: false,
        dustMoment: false,
        shakePx: 0,
        crackOpacity: 0,
        splitProgress: 0,
        obstacleOpacity: 1,
        swayDeg: 0,
        barrierGlow: 0.45 + p * 0.25,
        magicProjectileProgress: 0,
        impactActive: false,
        staysIntactBehind: false,
      };
    }

    if (t < 1400) {
      const p = easeOutCubic((t - 1080) / 320);
      return {
        ...baseWeaponMeta,
        kind,
        phase: 'crossing',
        phaseLabel: 'Releasing energy bolt!',
        progress,
        heroAdvanceRatio: anchors.takeoffRatio - 0.04 + p * 0.22,
        lateralArcPct: 0,
        jumpPx: 0,
        crouchScaleY: 1,
        crouchDropPx: 0,
        kneeBend: 0,
        armSpread: 0.8,
        rotateDeg: 6,
        weaponAngleDelta: -40 + p * 76,
        swingArcProgress: p,
        chargeGlow: 1 - p * 0.4,
        freeHandCastProgress: 1 - p * 0.5,
        stridePhase: 0,
        mood: 'determined',
        zLayerMode: 'in_front',
        aboveObstacleZ: false,
        dustMoment: false,
        shakePx: p > 0.8 ? 4 : 0,
        crackOpacity: p > 0.8 ? 0.4 : 0,
        splitProgress: 0,
        obstacleOpacity: 1,
        swayDeg: 0,
        barrierGlow: 1,
        magicProjectileProgress: p,
        impactActive: p > 0.8,
        staysIntactBehind: false,
      };
    }

    if (t < 2080) {
      const p = (t - 1400) / 680;
      const splitP = p < 0.2 ? 0 : easeOutCubic((p - 0.2) / 0.8);
      return {
        ...baseWeaponMeta,
        kind,
        phase: 'land',
        phaseLabel: 'Barrier shattering into shards!',
        progress,
        heroAdvanceRatio: 0.38,
        lateralArcPct: 0,
        jumpPx: 0,
        crouchScaleY: 1,
        crouchDropPx: 0,
        kneeBend: 0,
        armSpread: 0.3 * (1 - p),
        rotateDeg: 4 * (1 - p),
        weaponAngleDelta: 36 * (1 - p),
        swingArcProgress: 0,
        chargeGlow: Math.max(0, 0.5 - p),
        stridePhase: 0,
        mood: 'triumphant',
        zLayerMode: 'in_front',
        aboveObstacleZ: false,
        dustMoment: false,
        shakePx: p < 0.25 ? Math.sin(p * 65) * 6 : 0,
        crackOpacity: 1,
        splitProgress: splitP,
        obstacleOpacity: Math.max(0, 1 - splitP * 1.15),
        swayDeg: 0,
        barrierGlow: Math.max(0, 1 - p * 1.2),
        magicProjectileProgress: 1,
        impactActive: p < 0.55,
        staysIntactBehind: false,
      };
    }

    const p = easeOutCubic((t - 2080) / (totalMs - 2080));
    return {
      ...baseWeaponMeta,
      kind,
      phase: 'recover',
      phaseLabel: 'Ward dissolved! Moving onward...',
      progress,
      heroAdvanceRatio: lerp(0.38, anchors.resumeRatio, p),
      lateralArcPct: 0,
      jumpPx: 0,
      crouchScaleY: 1,
      crouchDropPx: 0,
      kneeBend: 0,
      armSpread: 0,
      rotateDeg: 0,
      weaponAngleDelta: 0,
      swingArcProgress: 0,
      chargeGlow: 0,
      stridePhase: Math.sin(p * Math.PI * 2) * 0.6,
      mood: 'idle',
      zLayerMode: 'in_front',
      aboveObstacleZ: false,
      dustMoment: false,
      shakePx: 0,
      crackOpacity: 1,
      splitProgress: 1,
      obstacleOpacity: 0,
      swayDeg: 0,
      barrierGlow: 0,
      magicProjectileProgress: 0,
      impactActive: false,
      staysIntactBehind: false,
    };
  }

  // =========================================================================
  // 2. DESTRUCTIBLE OBSTACLES: Fallen Log, Wooden Barricade, Smashable Stone
  //    (NEVER jumped over! Weapon-adapted strike & break choreography)
  //    0 -> 320ms   : Approach & stop cleanly in front of obstacle
  //    320 -> 560ms : Preparation (stance, grip/raise weapon)
  //    560 -> 960ms : Wind-Up (draw weapon back, torso rotation, bow draw/mana gather)
  //    960 -> 1240ms: Swing / Thrust / Loose Arrow / Cast Bolt -> synchronized impact!
  //    1240 -> 1780ms: Cracks spread, obstacle shakes, splits into debris + splinters
  //    1780 -> totalMs: Return weapon to neutral & walk smoothly through cleared gap
  // =========================================================================
  if (
    kind === 'strike_break_log' ||
    kind === 'strike_break_wood_barrier' ||
    kind === 'smash_stone'
  ) {
    const isLog = kind === 'strike_break_log';
    const isStone = kind === 'smash_stone';
    const isBow = attackStyle === 'bow';
    const isMagic = attackStyle === 'magic_wand' || attackStyle === 'magic_staff';
    const isKnife = attackStyle === 'knife';
    const isUnarmed = attackStyle === 'unarmed';
    const isPhysicalStaff = attackStyle === 'physical_staff';

    // Ranged weapons stand slightly further back than melee blows
    const strikeRatio = isBow || isMagic ? 0.28 : anchors.takeoffRatio;
    const windupAngle = isBow
      ? 10
      : isMagic
      ? -28
      : isKnife
      ? -26
      : isPhysicalStaff
      ? -54
      : -58;
    const strikeFollowAngle = isBow
      ? 6
      : isMagic
      ? 24
      : isKnife
      ? 28
      : isPhysicalStaff
      ? 62
      : 72;

    if (t < 320) {
      const raw = t / 320;
      const p = easeOutCubic(raw);
      return {
        ...baseWeaponMeta,
        kind,
        phase: 'approach',
        phaseLabel: isStone
          ? 'Approaching rockslide...'
          : isLog
          ? 'Approaching fallen log...'
          : 'Approaching wooden barricade...',
        progress,
        heroAdvanceRatio: p * strikeRatio,
        lateralArcPct: 0,
        jumpPx: 0,
        crouchScaleY: 1,
        crouchDropPx: 0,
        kneeBend: 0,
        armSpread: 0,
        rotateDeg: p * 2,
        weaponAngleDelta: 0,
        swingArcProgress: 0,
        chargeGlow: 0,
        stridePhase: Math.sin(raw * Math.PI * 2) * (1 - raw * 0.7),
        mood: 'focused',
        zLayerMode: 'in_front',
        aboveObstacleZ: false,
        dustMoment: false,
        shakePx: 0,
        crackOpacity: 0,
        splitProgress: 0,
        obstacleOpacity: 1,
        swayDeg: 0,
        barrierGlow: 0,
        magicProjectileProgress: 0,
        impactActive: false,
        staysIntactBehind: false,
      };
    }

    if (t < 560) {
      const p = easeOutCubic((t - 320) / 240);
      return {
        ...baseWeaponMeta,
        kind,
        phase: 'recognize',
        phaseLabel: isStone
          ? 'Planting stance to smash stone...'
          : isLog
          ? 'Setting grip to cleave the trunk...'
          : 'Lining up strike on barricade...',
        progress,
        heroAdvanceRatio: strikeRatio,
        lateralArcPct: 0,
        jumpPx: 0,
        crouchScaleY: lerp(1, 0.96, p),
        crouchDropPx: p * 3,
        kneeBend: p * 0.28,
        armSpread: 0,
        rotateDeg: lerp(2, -4, p),
        weaponAngleDelta: lerp(0, windupAngle * 0.3, p),
        swingArcProgress: 0,
        chargeGlow: isMagic ? p * 0.25 : 0,
        bowArrowNocked: isBow,
        bowDrawProgress: isBow ? p * 0.2 : 0,
        castGatherProgress: isMagic ? p * 0.25 : 0,
        freeHandCastProgress: isMagic ? p * 0.35 : 0,
        stridePhase: 0,
        mood: 'focused',
        zLayerMode: 'in_front',
        aboveObstacleZ: false,
        dustMoment: false,
        shakePx: 0,
        crackOpacity: 0,
        splitProgress: 0,
        obstacleOpacity: 1,
        swayDeg: 0,
        barrierGlow: 0,
        magicProjectileProgress: 0,
        impactActive: false,
        staysIntactBehind: false,
      };
    }

    if (t < 960) {
      const p = easeInOutQuad((t - 560) / 400);
      return {
        ...baseWeaponMeta,
        kind,
        phase: 'prepare',
        phaseLabel: isBow
          ? 'Drawing bowstring taut...'
          : isMagic
          ? 'Gathering breaking arcane force...'
          : 'Winding up heavy strike...',
        progress,
        heroAdvanceRatio: strikeRatio - (isBow || isMagic ? 0.02 : 0.05) * p,
        lateralArcPct: 0,
        jumpPx: 0,
        crouchScaleY: lerp(0.96, 0.9, p),
        crouchDropPx: lerp(3, 6.5, p),
        kneeBend: lerp(0.28, 0.45, p),
        armSpread: 0,
        rotateDeg: lerp(-4, isBow ? -6 : -13, p),
        weaponAngleDelta: lerp(windupAngle * 0.3, windupAngle, p),
        swingArcProgress: 0,
        chargeGlow: isMagic ? 0.25 + p * 0.75 : p * 0.45,
        bowArrowNocked: isBow,
        bowDrawProgress: isBow ? lerp(0.2, 1.0, p) : 0,
        castGatherProgress: isMagic ? lerp(0.25, 1.0, p) : 0,
        freeHandCastProgress: isMagic ? lerp(0.35, 1.0, p) : 0,
        stridePhase: 0,
        mood: 'determined',
        zLayerMode: 'in_front',
        aboveObstacleZ: false,
        dustMoment: false,
        shakePx: 0,
        crackOpacity: 0,
        splitProgress: 0,
        obstacleOpacity: 1,
        swayDeg: 0,
        barrierGlow: 0,
        magicProjectileProgress: 0,
        impactActive: false,
        staysIntactBehind: false,
      };
    }

    if (t < 1240) {
      const raw = (t - 960) / 280;
      const p = easeOutCubic(raw);
      const impactJustHit = raw >= 0.78;
      const stepLunge = isBow || isMagic ? 0.04 * p : 0.14 * p;
      return {
        ...baseWeaponMeta,
        kind,
        phase: 'crossing',
        phaseLabel: isStone
          ? 'Smashing through the stone!'
          : isLog
          ? 'Cleaving the fallen trunk!'
          : 'Smashing the wooden barricade!',
        progress,
        heroAdvanceRatio: strikeRatio - 0.04 + stepLunge,
        lateralArcPct: 0,
        jumpPx: 0,
        crouchScaleY: lerp(0.9, 1.03, p),
        crouchDropPx: lerp(6.5, 0, p),
        kneeBend: lerp(0.45, 0.15, p),
        armSpread: 0,
        rotateDeg: lerp(-12, isBow ? 2 : 16, p),
        weaponAngleDelta: lerp(windupAngle, strikeFollowAngle, p),
        swingArcProgress: !isBow && !isMagic && !isPhysicalStaff && !isUnarmed ? raw : 0,
        thrustOffsetPx:
          isKnife || isUnarmed || isPhysicalStaff
            ? Math.sin(p * Math.PI * 0.85) * (isKnife ? 14 : 12)
            : isMagic
            ? p * 7
            : 0,
        chargeGlow: isMagic ? 1 - raw * 0.4 : 0.6 * (1 - raw),
        bowArrowNocked: false,
        bowDrawProgress: isBow && raw < 0.25 ? 1 - raw / 0.25 : 0,
        castGatherProgress: isMagic ? Math.max(0, 1 - raw * 2.2) : 0,
        freeHandCastProgress: isMagic ? Math.max(0.25, 1 - raw * 0.6) : 0,
        stridePhase: 0,
        mood: 'determined',
        zLayerMode: 'in_front',
        aboveObstacleZ: false,
        dustMoment: impactJustHit,
        shakePx: impactJustHit ? Math.sin(raw * 90) * 6 : 0,
        crackOpacity: impactJustHit ? clamp01((raw - 0.75) / 0.25) * 0.85 : 0,
        splitProgress: 0,
        obstacleOpacity: 1,
        swayDeg: 0,
        barrierGlow: 0,
        magicProjectileProgress: isBow || isMagic ? clamp01(raw / 0.88) : 0,
        impactActive: impactJustHit,
        staysIntactBehind: false,
      };
    }

    if (t < 1780) {
      const p = (t - 1240) / 540;
      const splitP = easeOutCubic(clamp01((p - 0.12) / 0.88));
      const settleWeaponP = easeInOutQuad(clamp01(p / 0.85));
      return {
        ...baseWeaponMeta,
        kind,
        phase: 'land',
        phaseLabel: isStone
          ? 'Rockslide shattered apart!'
          : isLog
          ? 'Log split wide open!'
          : 'Barricade broken apart!',
        progress,
        heroAdvanceRatio: lerp(strikeRatio + (isBow || isMagic ? 0.01 : 0.1), anchors.landingRatio, p),
        lateralArcPct: 0,
        jumpPx: 0,
        crouchScaleY: 1,
        crouchDropPx: 0,
        kneeBend: 0.1 * (1 - p),
        armSpread: 0,
        rotateDeg: lerp(isBow ? 2 : 14, 0, settleWeaponP),
        weaponAngleDelta: lerp(strikeFollowAngle, 0, settleWeaponP),
        swingArcProgress: 0,
        thrustOffsetPx: lerp(isKnife || isUnarmed || isPhysicalStaff ? 8 : 0, 0, settleWeaponP),
        chargeGlow: 0,
        stridePhase: 0,
        mood: 'triumphant',
        zLayerMode: 'in_front',
        aboveObstacleZ: false,
        dustMoment: p < 0.35,
        shakePx: p < 0.25 ? Math.sin(p * 75) * 7 * (1 - p * 4) : 0,
        crackOpacity: 1,
        splitProgress: splitP,
        obstacleOpacity: lerp(1, 0.72, splitP),
        swayDeg: 0,
        barrierGlow: 0,
        magicProjectileProgress: 0,
        impactActive: p < 0.45,
        staysIntactBehind: false,
      };
    }

    const p = easeOutCubic((t - 1780) / (totalMs - 1780));
    const startRatio = anchors.landingRatio;
    return {
      ...baseWeaponMeta,
      kind,
      phase: 'recover',
      phaseLabel: 'Path cleared — walking forward!',
      progress,
      heroAdvanceRatio: lerp(startRatio, anchors.resumeRatio, p),
      lateralArcPct: 0,
      jumpPx: 0,
      crouchScaleY: 1,
      crouchDropPx: 0,
      kneeBend: 0,
      armSpread: 0,
      rotateDeg: 0,
      weaponAngleDelta: 0,
      swingArcProgress: 0,
      chargeGlow: 0,
      stridePhase: Math.sin(p * Math.PI * 2.5) * 0.7,
      mood: 'idle',
      zLayerMode: 'beyond_behind',
      aboveObstacleZ: false,
      dustMoment: false,
      shakePx: 0,
      crackOpacity: 1,
      splitProgress: 1,
      obstacleOpacity: lerp(0.72, 0, clamp01((p - 0.35) / 0.65)),
      swayDeg: 0,
      barrierGlow: 0,
      magicProjectileProgress: 0,
      impactActive: false,
      staysIntactBehind: false,
    };
  }

  // =========================================================================
  // 3. PHYSICAL OBSTACLE JUMPING (Boulder, Thorn Patch, Gap, Hole)
  // =========================================================================
  const isBoulder = kind === 'jump_over_boulder';
  const isThorn = kind === 'jump_over_thorn';
  const isGap = kind === 'long_jump_gap';
  const isHole = kind === 'vault_rim_hole';

  const peakHeight = isBoulder ? 86 : isThorn ? 88 : isGap ? 78 : 64;
  const approachEnd = 340;
  const recognizeEnd = isGap ? 600 : isThorn ? 580 : 540;
  const prepareEnd = isGap ? 850 : 820;
  const takeoffEnd = 1000;
  const crossingEnd = isGap ? 1640 : 1560;
  const landEnd = crossingEnd + 240;

  if (t < approachEnd) {
    const raw = t / approachEnd;
    const p = easeOutCubic(raw);
    const decel = Math.max(0, 1 - raw * 0.78);
    return {
      ...baseWeaponMeta,
      kind,
      phase: 'approach',
      phaseLabel: isBoulder
        ? 'Approaching boulder barrier...'
        : isThorn
        ? 'Approaching thorn patch cautiously...'
        : isHole
        ? 'Approaching burrow rim...'
        : 'Approaching trail gap...',
      progress,
      heroAdvanceRatio: p * anchors.takeoffRatio,
      lateralArcPct: 0,
      jumpPx: 0,
      crouchScaleY: 1,
      crouchDropPx: 0,
      kneeBend: 0,
      armSpread: 0,
      rotateDeg: p * 2.5,
      weaponAngleDelta: 0,
      swingArcProgress: 0,
      chargeGlow: 0,
      stridePhase: Math.sin(raw * Math.PI * 2.5) * decel,
      mood: 'focused',
      zLayerMode: 'in_front',
      aboveObstacleZ: false,
      dustMoment: false,
      shakePx: 0,
      crackOpacity: 0,
      splitProgress: 0,
      obstacleOpacity: 1,
      swayDeg: 0,
      barrierGlow: 0,
      magicProjectileProgress: 0,
      impactActive: false,
      staysIntactBehind: true,
    };
  }

  if (t < recognizeEnd) {
    const p = (t - approachEnd) / (recognizeEnd - approachEnd);
    return {
      ...baseWeaponMeta,
      kind,
      phase: 'recognize',
      phaseLabel: isBoulder
        ? 'Sizing up the boulder...'
        : isThorn
        ? 'Spotting sharp thorns ahead...'
        : isHole
        ? 'Checking rim footing...'
        : 'Assessing gap width...',
      progress,
      heroAdvanceRatio: anchors.takeoffRatio,
      lateralArcPct: 0,
      jumpPx: 0,
      crouchScaleY: 1 - p * 0.03,
      crouchDropPx: p * 1.5,
      kneeBend: p * 0.2,
      armSpread: -p * 0.2,
      rotateDeg: lerp(2.5, 6, p),
      weaponAngleDelta: -8 * p,
      swingArcProgress: 0,
      chargeGlow: 0,
      stridePhase: 0,
      mood: 'focused',
      zLayerMode: 'in_front',
      aboveObstacleZ: false,
      dustMoment: false,
      shakePx: 0,
      crackOpacity: 0,
      splitProgress: 0,
      obstacleOpacity: 1,
      swayDeg: 0,
      barrierGlow: 0,
      magicProjectileProgress: 0,
      impactActive: false,
      staysIntactBehind: true,
    };
  }

  if (t < prepareEnd) {
    const p = easeInOutQuad((t - recognizeEnd) / (prepareEnd - recognizeEnd));
    return {
      ...baseWeaponMeta,
      kind,
      phase: 'prepare',
      phaseLabel: isGap
        ? 'Crouching deep for a long leap...'
        : isThorn
        ? 'Bending knees to clear thorns...'
        : 'Crouching for takeoff...',
      progress,
      heroAdvanceRatio: anchors.takeoffRatio,
      lateralArcPct: 0,
      jumpPx: 0,
      crouchScaleY: lerp(0.97, isGap || isBoulder ? 0.83 : 0.86, p),
      crouchDropPx: lerp(1.5, isGap || isBoulder ? 11 : 9, p),
      kneeBend: lerp(0.2, 0.95, p),
      armSpread: lerp(-0.2, -0.95, p),
      rotateDeg: lerp(6, 13, p),
      weaponAngleDelta: lerp(-8, -26, p),
      swingArcProgress: 0,
      chargeGlow: 0,
      stridePhase: 0,
      mood: 'determined',
      zLayerMode: 'in_front',
      aboveObstacleZ: false,
      dustMoment: false,
      shakePx: 0,
      crackOpacity: 0,
      splitProgress: 0,
      obstacleOpacity: 1,
      swayDeg: 0,
      barrierGlow: 0,
      magicProjectileProgress: 0,
      impactActive: false,
      staysIntactBehind: true,
    };
  }

  if (t < crossingEnd) {
    const airSpan = crossingEnd - prepareEnd;
    const airU = clamp01((t - prepareEnd) / airSpan);
    const isTakeoff = t < takeoffEnd;

    const verticalArc = Math.sin(airU * Math.PI);
    const forwardCurve =
      airU < 0.25
        ? (airU / 0.25) * 0.22
        : 0.22 + easeOutCubic((airU - 0.25) / 0.75) * 0.78;
    const advance = lerp(anchors.takeoffRatio, anchors.landingRatio, forwardCurve);
    const lateral = isHole ? Math.sin(airU * Math.PI) * 6.2 : 0;

    const kneeTuck = isTakeoff
      ? lerp(0.85, 0.05, (t - prepareEnd) / (takeoffEnd - prepareEnd))
      : Math.sin(airU * Math.PI) * 0.48;

    return {
      ...baseWeaponMeta,
      kind,
      phase: isTakeoff ? 'takeoff' : 'crossing',
      phaseLabel: isTakeoff
        ? 'Springing diagonally off the trail!'
        : isBoulder
        ? 'Clearing the boulder in mid-air!'
        : isThorn
        ? 'Soaring clear above the thorns!'
        : isHole
        ? 'Vaulting past the burrow rim!'
        : 'Leaping cleanly across the gap!',
      progress,
      heroAdvanceRatio: advance,
      lateralArcPct: lateral,
      jumpPx: verticalArc * peakHeight,
      crouchScaleY: isTakeoff
        ? lerp(0.86, 1.05, (t - prepareEnd) / (takeoffEnd - prepareEnd))
        : 1.02 - verticalArc * 0.04,
      crouchDropPx: 0,
      kneeBend: kneeTuck,
      armSpread: isTakeoff
        ? lerp(-0.9, 0.85, (t - prepareEnd) / (takeoffEnd - prepareEnd))
        : lerp(0.85, 0.25, airU),
      rotateDeg: isTakeoff
        ? lerp(13, -10, (t - prepareEnd) / (takeoffEnd - prepareEnd))
        : lerp(-10, 11, airU),
      weaponAngleDelta: -24 + verticalArc * 38,
      swingArcProgress: 0,
      chargeGlow: 0,
      stridePhase: isTakeoff ? 0.85 : Math.cos(airU * Math.PI) * 0.8,
      mood: 'determined',
      zLayerMode: 'airborne_above',
      aboveObstacleZ: true,
      dustMoment: airU < 0.09,
      shakePx: 0,
      crackOpacity: 0,
      splitProgress: 0,
      obstacleOpacity: 1,
      swayDeg: isThorn && airU > 0.32 ? Math.sin((airU - 0.32) * Math.PI * 3) * 4.5 : 0,
      barrierGlow: 0,
      magicProjectileProgress: 0,
      impactActive: false,
      staysIntactBehind: true,
    };
  }

  if (t < landEnd) {
    const p = (t - crossingEnd) / (landEnd - crossingEnd);
    const absorb = Math.sin(p * Math.PI);
    return {
      ...baseWeaponMeta,
      kind,
      phase: 'land',
      phaseLabel: isGap
        ? 'Touching down on the opposite ledge!'
        : 'Landing cleanly beyond the obstacle!',
      progress,
      heroAdvanceRatio: anchors.landingRatio,
      lateralArcPct: 0,
      jumpPx: 0,
      crouchScaleY: 1 - absorb * (isGap ? 0.15 : 0.12),
      crouchDropPx: absorb * (isGap ? 10 : 8),
      kneeBend: absorb * 0.85,
      armSpread: absorb * 0.65,
      rotateDeg: absorb * 7,
      weaponAngleDelta: -12 * absorb,
      swingArcProgress: 0,
      chargeGlow: 0,
      stridePhase: 0,
      mood: 'triumphant',
      zLayerMode: 'beyond_behind',
      aboveObstacleZ: false,
      dustMoment: p < 0.35,
      shakePx: 0,
      crackOpacity: 0,
      splitProgress: 0,
      obstacleOpacity: 1,
      swayDeg: isThorn ? Math.sin(p * Math.PI * 2) * 2 * (1 - p) : 0,
      barrierGlow: 0,
      magicProjectileProgress: 0,
      impactActive: false,
      staysIntactBehind: true,
    };
  }

  const p = easeOutCubic((t - landEnd) / (totalMs - landEnd));
  return {
    ...baseWeaponMeta,
    kind,
    phase: 'recover',
    phaseLabel: 'Stabilized — resuming the trail!',
    progress,
    heroAdvanceRatio: lerp(anchors.landingRatio, anchors.resumeRatio, p),
    lateralArcPct: 0,
    jumpPx: 0,
    crouchScaleY: 1,
    crouchDropPx: 0,
    kneeBend: 0,
    armSpread: 0,
    rotateDeg: 0,
    weaponAngleDelta: 0,
    swingArcProgress: 0,
    chargeGlow: 0,
    stridePhase: Math.sin(p * Math.PI * 2) * 0.65,
    mood: 'idle',
    zLayerMode: 'beyond_behind',
    aboveObstacleZ: false,
    dustMoment: false,
    shakePx: 0,
    crackOpacity: 0,
    splitProgress: 0,
    obstacleOpacity: 1,
    swayDeg: 0,
    barrierGlow: 0,
    magicProjectileProgress: 0,
    impactActive: false,
    staysIntactBehind: true,
  };
}
