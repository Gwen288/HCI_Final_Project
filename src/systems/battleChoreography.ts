import { CharacterId, WeaponAttackStyle, WeaponDef } from '../types/game';

export type { WeaponAttackStyle } from '../types/game';

export type AttackWeight = 'light' | 'medium' | 'heavy';

export type ActorMood =
  | 'idle'
  | 'focused'
  | 'determined'
  | 'pain'
  | 'exhausted'
  | 'triumphant'
  | 'defeated';

export type BattlePhase =
  | 'intro'
  | 'fighting'
  | 'victory_pose'
  | 'defeat_pose'
  | 'resolved';

export type WeaponStyle = 'sword' | 'staff' | 'bow' | 'unarmed';

export type WeaponProjectileType = 'none' | 'arrow' | 'magic_bolt' | 'magic_wave';

export type WeaponImpactEffect =
  | 'knife_slash'
  | 'sword_cleave'
  | 'arrow_pierce'
  | 'wand_burst'
  | 'staff_blunt'
  | 'staff_arcane'
  | 'unarmed_strike';

export interface WeaponAnimationProfile {
  style: WeaponAttackStyle;
  category: 'melee' | 'ranged' | 'magic' | 'unarmed';
  rangeMode: 'close' | 'melee' | 'ranged';
  /** Target offset left of enemyBaseX for melee; 0 for ranged (stays at heroBaseX) */
  meleeStopGapPct: number;
  projectileType: WeaponProjectileType;
  impactEffect: WeaponImpactEffect;
  durationMultiplier: number;
  contactU: number;
  showSlashArc: boolean;
  recoveryLabel: string;
}

export const WEAPON_ANIMATION_PROFILES: Record<WeaponAttackStyle, WeaponAnimationProfile> = {
  knife: {
    style: 'knife',
    category: 'melee',
    rangeMode: 'close',
    meleeStopGapPct: 14,
    projectileType: 'none',
    impactEffect: 'knife_slash',
    durationMultiplier: 0.84,
    contactU: 0.48,
    showSlashArc: true,
    recoveryLabel: 'Quick withdraw to guard',
  },
  sword: {
    style: 'sword',
    category: 'melee',
    rangeMode: 'melee',
    meleeStopGapPct: 16,
    projectileType: 'none',
    impactEffect: 'sword_cleave',
    durationMultiplier: 1.0,
    contactU: 0.53,
    showSlashArc: true,
    recoveryLabel: 'Blade follow-through to defensive stance',
  },
  bow: {
    style: 'bow',
    category: 'ranged',
    rangeMode: 'ranged',
    meleeStopGapPct: 0,
    projectileType: 'arrow',
    impactEffect: 'arrow_pierce',
    durationMultiplier: 1.08,
    contactU: 0.62,
    showSlashArc: false,
    recoveryLabel: 'Lower bow to ready stance',
  },
  magic_wand: {
    style: 'magic_wand',
    category: 'magic',
    rangeMode: 'ranged',
    meleeStopGapPct: 0,
    projectileType: 'magic_bolt',
    impactEffect: 'wand_burst',
    durationMultiplier: 1.02,
    contactU: 0.60,
    showSlashArc: false,
    recoveryLabel: 'Lower wand to casting stance',
  },
  physical_staff: {
    style: 'physical_staff',
    category: 'melee',
    rangeMode: 'melee',
    meleeStopGapPct: 17.5,
    projectileType: 'none',
    impactEffect: 'staff_blunt',
    durationMultiplier: 1.0,
    contactU: 0.53,
    showSlashArc: false,
    recoveryLabel: 'Withdraw staff to two-handed guard',
  },
  magic_staff: {
    style: 'magic_staff',
    category: 'magic',
    rangeMode: 'ranged',
    meleeStopGapPct: 0,
    projectileType: 'magic_wave',
    impactEffect: 'staff_arcane',
    durationMultiplier: 1.06,
    contactU: 0.60,
    showSlashArc: false,
    recoveryLabel: 'Dissipate channel into ready stance',
  },
  unarmed: {
    style: 'unarmed',
    category: 'unarmed',
    rangeMode: 'close',
    meleeStopGapPct: 14.5,
    projectileType: 'none',
    impactEffect: 'unarmed_strike',
    durationMultiplier: 0.94,
    contactU: 0.51,
    showSlashArc: false,
    recoveryLabel: 'Pull back to fighting guard',
  },
};

export interface ActiveContactVfx {
  id: number;
  actor: 'hero' | 'enemy';
  xPct: number;
  bottomPct: number;
  weight: AttackWeight;
  color: string;
  damageLabel: string;
  weaponStyle: WeaponStyle;
  attackStyle: WeaponAttackStyle;
  impactEffect: WeaponImpactEffect;
  ageMs: number;
  durationMs: number;
}

export interface BattleBeat {
  id: number;
  kind: 'intro' | 'hero_attack' | 'enemy_attack' | 'finale';
  weight: AttackWeight;
  startMs: number;
  endMs: number;
  contactMs: number;
  damage: number;
  label: string;
  damageLabel: string;
  vfxColor: string;
  isFinisher: boolean;
}

export interface BattleTimeline {
  beats: BattleBeat[];
  totalDurationMs: number;
  willWin: boolean;
  requiredStrikes: number;
  weaponStyle: WeaponStyle;
  attackStyle: WeaponAttackStyle;
  profile: WeaponAnimationProfile;
  heroBaseX: number;
  enemyBaseX: number;
  floorBottomPct: number;
}

export interface BattleFrameState {
  phase: BattlePhase;
  statusText: string;
  activeWeight: AttackWeight | null;
  heroHp: number;
  enemyHp: number;
  hero: {
    xPct: number;
    yOffsetPx: number;
    rotateDeg: number;
    scaleX: number;
    scaleY: number;
    weaponAngleDelta: number;
    chargeGlow: number;
    swingArcProgress: number; // 0 when not swinging, 0..1 during melee slash
    projectileProgress: number; // 0 when inactive, 0..1 when arrow/spell flying
    stridePhase: number;
    mood: ActorMood;
    blink: boolean;
    hitFlash: number; // 0..1
    dustActive: boolean;
    attackStyle: WeaponAttackStyle;
    weaponPoseMode: 'ready' | 'prep' | 'execute' | 'recover';
    bowDrawProgress: number; // 0..1 string stretch
    bowArrowNocked: boolean;
    thrustOffsetPx: number;
    twoHandGrip: boolean;
    castGatherProgress: number; // 0..1 spell particle gather at tip
    freeHandCastProgress: number; // 0..1 free hand arcane channel
    showSlashArc: boolean;
  };
  enemy: {
    xPct: number;
    yOffsetPx: number;
    rotateDeg: number;
    scaleX: number;
    scaleY: number;
    stridePhase: number;
    mood: ActorMood;
    blink: boolean;
    hitFlash: number; // 0..1
    dustActive: boolean;
    growling: boolean;
  };
  camera: {
    scale: number;
    xPct: number;
    shakeX: number;
    shakeY: number;
  };
  contactVfx: ActiveContactVfx | null;
  triggeredEvents: Array<{
    key: string;
    type:
      | 'whoosh'
      | 'impact'
      | 'growl'
      | 'playerHit'
      | 'victory'
      | 'defeat'
      | 'bow_draw'
      | 'bow_release'
      | 'magic_cast'
      | 'magic_impact'
      | 'knife_slash'
      | 'staff_blunt';
    weight?: AttackWeight;
  }>;
}

export function getWeaponAttackStyle(weapon: WeaponDef | null | undefined): WeaponAttackStyle {
  if (!weapon) return 'unarmed';
  if (weapon.attackStyle && weapon.attackStyle in WEAPON_ANIMATION_PROFILES) {
    return weapon.attackStyle;
  }

  const hint = `${weapon.visualType ?? ''} ${weapon.id ?? ''} ${weapon.name ?? ''}`.toLowerCase();
  if (hint.includes('knife') || hint.includes('dagger')) return 'knife';
  if (hint.includes('wand')) return 'magic_wand';
  if (hint.includes('bow')) return 'bow';
  if (hint.includes('elder_staff') || hint.includes('crystal')) return 'magic_staff';
  if (hint.includes('staff')) return 'physical_staff';
  if (hint.includes('blade') || hint.includes('sword')) return 'sword';
  return 'unarmed';
}

export function getWeaponAnimationProfile(
  weapon: WeaponDef | null | undefined
): WeaponAnimationProfile {
  const style = getWeaponAttackStyle(weapon);
  return WEAPON_ANIMATION_PROFILES[style];
}

export function getWeaponStyle(weapon: WeaponDef | null): WeaponStyle {
  const style = getWeaponAttackStyle(weapon);
  if (style === 'bow') return 'bow';
  if (style === 'physical_staff' || style === 'magic_staff' || style === 'magic_wand') {
    return 'staff';
  }
  if (style === 'sword' || style === 'knife') return 'sword';
  return 'unarmed';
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

function getHeroActionVerb(attackStyle: WeaponAttackStyle, weight: AttackWeight): string {
  switch (attackStyle) {
    case 'knife':
      return weight === 'heavy' ? 'darts in with a lethal cut against' : 'lunges with a quick slash at';
    case 'sword':
      return weight === 'heavy' ? 'cleaves deeply into' : 'delivers a sweeping blade strike to';
    case 'bow':
      return weight === 'heavy' ? 'draws and looses a piercing arrow at' : 'aims and fires an arrow into';
    case 'magic_wand':
      return weight === 'heavy' ? 'channels an arcane burst at' : 'casts a glowing bolt toward';
    case 'physical_staff':
      return weight === 'heavy' ? 'drives a heavy two-handed staff blow into' : 'sweeps the hardwood staff against';
    case 'magic_staff':
      return weight === 'heavy' ? 'unleashes a surging crystal wave at' : 'channels an arcane pulse toward';
    case 'unarmed':
    default:
      return weight === 'heavy' ? 'charges in with a heavy strike on' : 'lands a clean punch on';
  }
}

export function buildBattleTimeline(params: {
  locationIndex: 0 | 1 | 2 | 3;
  willWin: boolean;
  charId: CharacterId;
  charName: string;
  enemyName: string;
  weapon: WeaponDef | null;
  totalPower: number;
  requiredCells?: number;
}): BattleTimeline {
  const { locationIndex, willWin, charName, enemyName, weapon, totalPower, requiredCells } = params;
  const strikeCount = Math.max(
    1,
    Math.round(typeof requiredCells === 'number' && Number.isFinite(requiredCells) ? requiredCells : 3)
  );
  const profile = getWeaponAnimationProfile(weapon);
  const attackStyle = profile.style;
  const weaponStyle = getWeaponStyle(weapon);
  const vfxColor = weapon?.cinematicColor ?? '#FBBF24';

  // Location-calibrated arena ground coordinates (keep Location 3 on the cobblestone cliff)
  const heroBaseX = locationIndex === 3 ? 20 : 25;
  const enemyBaseX = locationIndex === 3 ? 58 : 73;
  const floorBottomPct = locationIndex === 3 ? 6 : 7;

  const beats: BattleBeat[] = [];
  let cursor = 0;
  let idCounter = 1;

  // 1. Battle Opening Sequence (~1150ms)
  beats.push({
    id: idCounter++,
    kind: 'intro',
    weight: 'light',
    startMs: cursor,
    endMs: cursor + 1150,
    contactMs: cursor + 650,
    damage: 0,
    label: `${charName} steps onto the trail to face ${enemyName}!`,
    damageLabel: '',
    vfxColor,
    isFinisher: false,
  });
  cursor += 1150;

  // Pace scaling: crisper with higher speed/power while keeping full visual readability
  const tempoFactor = Math.max(0.86, 1 - Math.min(0.14, totalPower * 0.004));
  const multiStrikeScale =
    willWin && strikeCount > 5 ? Math.max(0.68, 1 - (strikeCount - 5) * 0.025) : 1;

  const addHeroBeat = (weight: AttackWeight, dmg: number, isFinisher: boolean) => {
    const baseDur = weight === 'light' ? 1050 : weight === 'medium' ? 1280 : 1500;
    const scale = isFinisher ? 1 : multiStrikeScale;
    const dur = Math.round(baseDur * tempoFactor * profile.durationMultiplier * scale);
    const contactMs = cursor + Math.round(dur * profile.contactU);
    const actionVerb = getHeroActionVerb(attackStyle, weight);
    const weightTag =
      weight === 'heavy' ? 'Heavy Strike' : weight === 'medium' ? 'Strike' : 'Quick Strike';

    beats.push({
      id: idCounter++,
      kind: 'hero_attack',
      weight,
      startMs: cursor,
      endMs: cursor + dur,
      contactMs,
      damage: dmg,
      label: `${charName} ${actionVerb} ${enemyName}!`,
      damageLabel: weapon ? `${weapon.cinematicName} -${dmg}` : `${weightTag} -${dmg}`,
      vfxColor,
      isFinisher,
    });
    cursor += dur;
  };

  const addEnemyBeat = (weight: AttackWeight, dmg: number, isFinisher: boolean) => {
    const baseDur = weight === 'light' ? 1080 : weight === 'medium' ? 1240 : 1480;
    const dur = Math.round(baseDur * tempoFactor);
    const contactMs = cursor + Math.round(dur * 0.54);
    beats.push({
      id: idCounter++,
      kind: 'enemy_attack',
      weight,
      startMs: cursor,
      endMs: cursor + dur,
      contactMs,
      damage: dmg,
      label: isFinisher
        ? `${enemyName} delivers a crushing final blow!`
        : `${enemyName} lunges forward to strike ${charName}!`,
      damageLabel: `Hit -${dmg}`,
      vfxColor: '#FB7185',
      isFinisher,
    });
    cursor += dur;
  };

  if (willWin) {
    const baseDmg = Math.max(1, Math.floor(100 / strikeCount));
    const finalDmg = Math.max(1, 100 - baseDmg * (strikeCount - 1));
    const midIndex = Math.floor((strikeCount - 1) / 2);

    for (let i = 0; i < strikeCount; i++) {
      const isLast = i === strikeCount - 1;
      const weight: AttackWeight = isLast
        ? 'heavy'
        : i === 0 && strikeCount >= 3
        ? 'light'
        : i % 2 === 1
        ? 'medium'
        : 'light';
      const dmg = isLast ? finalDmg : baseDmg;
      addHeroBeat(weight, dmg, isLast);

      // Interleave enemy counter-attacks naturally without crowding strikes or defeating the hero
      if (!isLast) {
        if (strikeCount >= 3 && i === 0) {
          addEnemyBeat('medium', 16, false);
        } else if (strikeCount >= 4 && i === midIndex && midIndex !== 0) {
          addEnemyBeat('light', 14, false);
        } else if (strikeCount >= 9 && i === strikeCount - 3) {
          addEnemyBeat('light', 12, false);
        }
      }
    }
  } else {
    addHeroBeat('light', 14, false);
    addEnemyBeat('medium', 32, false);
    addHeroBeat('medium', 16, false);
    addEnemyBeat('heavy', 68, true);
  }

  const finaleDur = 1150;
  beats.push({
    id: idCounter++,
    kind: 'finale',
    weight: 'heavy',
    startMs: cursor,
    endMs: cursor + finaleDur,
    contactMs: cursor,
    damage: 0,
    label: willWin
      ? `${enemyName} is defeated! ${charName} claims the trail!`
      : `${charName} collapses under ${enemyName}'s assault!`,
    damageLabel: '',
    vfxColor,
    isFinisher: true,
  });
  cursor += finaleDur;

  return {
    beats,
    totalDurationMs: cursor,
    willWin,
    requiredStrikes: willWin ? strikeCount : 2,
    weaponStyle,
    attackStyle,
    profile,
    heroBaseX,
    enemyBaseX,
    floorBottomPct,
  };
}

export function evaluateBattleFrame(
  timeline: BattleTimeline,
  elapsedMs: number,
  abilityOverride?: {
    triggeredAtMs: number;
    kind: 'thousand_strikes' | 'aegis_pulse';
  } | null
): BattleFrameState {
  const {
    beats,
    totalDurationMs,
    willWin,
    weaponStyle,
    attackStyle,
    profile,
    heroBaseX,
    enemyBaseX,
  } = timeline;
  const clampedMs = Math.max(0, Math.min(totalDurationMs, elapsedMs));

  // Compute current HP strictly at each beat's exact contactMs
  let heroHp = 100;
  let enemyHp = 100;
  for (const b of beats) {
    if (clampedMs >= b.contactMs) {
      if (b.kind === 'hero_attack') {
        enemyHp = b.isFinisher && willWin ? 0 : Math.max(willWin ? 1 : 42, enemyHp - b.damage);
      } else if (b.kind === 'enemy_attack') {
        heroHp = b.isFinisher && !willWin ? 0 : Math.max(willWin ? 35 : 20, heroHp - b.damage);
      }
    }
  }

  // Natural continuous idle breathing, weight shift, and periodic blinks
  const tSec = clampedMs / 1000;
  const heroBreath = Math.sin(tSec * 2.6);
  const heroWeight = Math.sin(tSec * 1.4);
  const heroBlink = clampedMs % 3400 > 3240;

  // Enemy idle speeds up & hunches when HP drops
  const enemyLowHp = enemyHp <= 45;
  const enemyBreathRate = enemyLowHp ? 4.4 : 2.9;
  const enemyBreath = Math.sin(tSec * enemyBreathRate + 1.1);
  const enemySway = Math.sin(tSec * 1.7 + 0.5);
  const enemyBlink = clampedMs % 2900 > 2760;

  // Baseline idle state
  const hero: BattleFrameState['hero'] = {
    xPct: heroBaseX + heroWeight * 0.45,
    yOffsetPx: heroBreath * 1.5,
    rotateDeg: heroWeight * 1.3,
    scaleX: 1,
    scaleY: 1 + heroBreath * 0.018,
    weaponAngleDelta: heroBreath * 2.2,
    chargeGlow: 0,
    swingArcProgress: 0,
    projectileProgress: 0,
    stridePhase: 0,
    mood: (heroHp <= 35 ? 'exhausted' : 'idle') as ActorMood,
    blink: heroBlink,
    hitFlash: 0,
    dustActive: false,
    attackStyle,
    weaponPoseMode: 'ready',
    bowDrawProgress: 0,
    bowArrowNocked: false,
    thrustOffsetPx: 0,
    twoHandGrip: attackStyle === 'physical_staff',
    castGatherProgress: 0,
    freeHandCastProgress: 0,
    showSlashArc: profile.showSlashArc,
  };

  const enemy: BattleFrameState['enemy'] = {
    xPct: enemyBaseX - enemySway * 0.5,
    yOffsetPx: enemyBreath * (enemyLowHp ? 2.1 : 1.6),
    rotateDeg: enemyLowHp ? 5 + enemySway * 2.2 : enemySway * 1.6,
    scaleX: 1,
    scaleY: (enemyLowHp ? 0.94 : 1) + enemyBreath * 0.02,
    stridePhase: 0,
    mood: (enemyLowHp ? 'exhausted' : 'idle') as ActorMood,
    blink: enemyBlink,
    hitFlash: 0,
    dustActive: false,
    growling: false,
  };

  const camera = {
    scale: 1.03,
    xPct: 0,
    shakeX: 0,
    shakeY: 0,
  };

  let phase: BattlePhase = clampedMs >= totalDurationMs ? 'resolved' : 'fighting';
  let statusText = 'Engaging on the trail...';
  let activeWeight: AttackWeight | null = null;
  let contactVfx: ActiveContactVfx | null = null;
  const triggeredEvents: BattleFrameState['triggeredEvents'] = [];

  const activeBeat =
    beats.find((b) => clampedMs >= b.startMs && clampedMs < b.endMs) ??
    beats[beats.length - 1];

  const beatDur = Math.max(1, activeBeat.endMs - activeBeat.startMs);
  const u = clamp01((clampedMs - activeBeat.startMs) / beatDur);
  statusText = activeBeat.label;

  const applyEnemyHitReaction = (
    beat: BattleBeat,
    recProgress: number,
    isHeavy: boolean,
    isLight: boolean
  ) => {
    const enemyRecoilPct = isLight ? 6.2 : isHeavy ? 14 : 9.8;
    if (beat.isFinisher && willWin) {
      const fallP = easeOutCubic(clamp01(recProgress * 1.35));
      enemy.xPct = lerp(enemyBaseX + 6, enemyBaseX + 15, fallP);
      enemy.rotateDeg = lerp(14, 24, fallP);
      enemy.yOffsetPx = lerp(0, 18, fallP);
      enemy.scaleY = lerp(0.9, 0.82, fallP);
      enemy.mood = 'defeated';
      enemy.hitFlash = recProgress < 0.25 ? 1 - recProgress / 0.25 : 0;
      enemy.dustActive = recProgress < 0.55;
    } else {
      const recoilWave = Math.sin(Math.pow(clamp01(recProgress * 1.2), 0.72) * Math.PI);
      enemy.xPct = enemyBaseX + enemyRecoilPct * recoilWave;
      enemy.rotateDeg = (isHeavy ? 20 : isLight ? 11 : 15) * recoilWave;
      enemy.scaleY = 1 - (isHeavy ? 0.12 : 0.09) * recoilWave;
      enemy.yOffsetPx = recoilWave * (isHeavy ? 6 : 3.5);
      enemy.hitFlash = recProgress < 0.3 ? 1 - recProgress / 0.3 : 0;
      enemy.mood = recProgress < 0.65 ? 'pain' : enemyLowHp ? 'exhausted' : 'idle';
      enemy.dustActive = recProgress < 0.45;
    }
  };

  if (activeBeat.kind === 'intro') {
    phase = 'intro';
    const enterHero = easeOutCubic(clamp01(u / 0.48));
    const enterEnemy = easeOutCubic(clamp01(u / 0.45));
    hero.xPct = lerp(heroBaseX - 18, heroBaseX, enterHero);
    hero.stridePhase = u < 0.48 ? Math.sin(u * Math.PI * 10) : 0;
    hero.yOffsetPx = u < 0.48 ? Math.abs(Math.sin(u * Math.PI * 5)) * -6 : hero.yOffsetPx;
    hero.mood = u > 0.5 ? 'focused' : 'idle';
    hero.dustActive = u > 0.08 && u < 0.45;

    enemy.xPct = lerp(enemyBaseX + 16, enemyBaseX, enterEnemy);
    enemy.stridePhase = u < 0.45 ? Math.sin(u * Math.PI * 8) : 0;

    if (u >= 0.52 && u <= 0.9) {
      const snarlU = Math.sin(((u - 0.52) / 0.38) * Math.PI);
      enemy.scaleY = 1 - snarlU * 0.08;
      enemy.scaleX = 1 + snarlU * 0.05;
      enemy.rotateDeg = -snarlU * 7;
      enemy.mood = 'determined';
      enemy.growling = true;
      triggeredEvents.push({ key: `intro_growl_${activeBeat.id}`, type: 'growl' });
    }

    camera.scale = lerp(1.0, 1.045, easeInOutQuad(u));
  } else if (activeBeat.kind === 'hero_attack') {
    activeWeight = activeBeat.weight;
    const isLight = activeBeat.weight === 'light';
    const isHeavy = activeBeat.weight === 'heavy';

    if (attackStyle === 'bow') {
      // =========================================================================
      // BOW: Ranged Arrow Attack (NEVER runs into melee, NO melee slash!)
      // 0.00 -> 0.14: Raise bow into aiming stance & nock arrow
      // 0.14 -> 0.36: Draw bowstring backward with visible tension
      // 0.36 -> 0.44: Aim hold at enemy
      // 0.44 -> 0.62: Release bowstring snap + arrow travels across arena to hit
      // 0.62 -> 1.00: Enemy physical stagger + bow lowers back to ready stance
      // =========================================================================
      if (u < 0.14) {
        const p = easeOutCubic(u / 0.14);
        hero.weaponPoseMode = 'prep';
        hero.xPct = lerp(heroBaseX, heroBaseX - 1.2, p);
        hero.scaleY = lerp(1, 0.96, p);
        hero.rotateDeg = lerp(0, -3, p);
        hero.weaponAngleDelta = lerp(0, 10, p);
        hero.bowArrowNocked = true;
        hero.bowDrawProgress = lerp(0, 0.18, p);
        hero.twoHandGrip = true;
        hero.mood = 'focused';
        enemy.mood = 'focused';
        camera.scale = lerp(1.03, 1.045, p);
      } else if (u < 0.36) {
        const p = easeInOutQuad((u - 0.14) / 0.22);
        hero.weaponPoseMode = 'prep';
        hero.xPct = heroBaseX - 1.2 - p * 0.8;
        hero.scaleY = 0.96;
        hero.rotateDeg = lerp(-3, -6, p);
        hero.weaponAngleDelta = 10;
        hero.bowArrowNocked = true;
        hero.bowDrawProgress = lerp(0.18, 1.0, p);
        hero.twoHandGrip = true;
        hero.chargeGlow = isHeavy ? p * 0.85 : p * 0.35;
        hero.mood = 'determined';
        enemy.mood = 'focused';
        camera.scale = lerp(1.045, 1.06, p);
        if (u >= 0.18) {
          triggeredEvents.push({ key: `bow_draw_${activeBeat.id}`, type: 'bow_draw' });
        }
      } else if (u < 0.44) {
        // Aiming tension hold
        const tremor = Math.sin(tSec * 45) * 0.018;
        hero.weaponPoseMode = 'prep';
        hero.xPct = heroBaseX - 2.0;
        hero.scaleY = 0.96;
        hero.rotateDeg = -6;
        hero.weaponAngleDelta = 10;
        hero.bowArrowNocked = true;
        hero.bowDrawProgress = 1.0 + tremor;
        hero.twoHandGrip = true;
        hero.chargeGlow = isHeavy ? 0.9 : 0.4;
        hero.mood = 'determined';
        enemy.mood = 'focused';
        camera.scale = 1.06;
      } else if (u < 0.62) {
        const releaseU = (u - 0.44) / 0.18;
        hero.weaponPoseMode = 'execute';
        // Bowstring snaps forward in the opening fraction of release
        hero.bowDrawProgress = releaseU < 0.22 ? 1 - releaseU / 0.22 : 0;
        hero.bowArrowNocked = false;
        hero.twoHandGrip = releaseU < 0.35;
        hero.xPct = lerp(heroBaseX - 2.0, heroBaseX - 0.8, easeOutCubic(clamp01(releaseU * 1.5)));
        hero.rotateDeg = lerp(-6, -1.5, easeOutCubic(clamp01(releaseU * 1.4)));
        hero.weaponAngleDelta = lerp(10, 6, releaseU);
        hero.projectileProgress = clamp01(releaseU);
        hero.swingArcProgress = 0; // Never draw melee slash arc for bow!
        hero.mood = 'determined';
        camera.scale = lerp(1.06, 1.03, easeOutCubic(releaseU));
        camera.xPct = lerp(-1.5, 2.5, releaseU);

        triggeredEvents.push({ key: `bow_release_${activeBeat.id}`, type: 'bow_release' });
      } else {
        // Exact impact at u = 0.62 -> enemy physical recoil & bow recovery
        const recP = (u - 0.62) / 0.38;
        triggeredEvents.push({
          key: `impact_${activeBeat.id}`,
          type: 'impact',
          weight: activeBeat.weight,
        });

        hero.weaponPoseMode = 'recover';
        const lowerP = easeInOutQuad(clamp01(recP / 0.75));
        hero.xPct = lerp(heroBaseX - 0.8, heroBaseX, lowerP);
        hero.rotateDeg = lerp(-1.5, 0, lowerP);
        hero.weaponAngleDelta = lerp(6, 0, lowerP);
        hero.bowDrawProgress = 0;
        hero.bowArrowNocked = false;
        hero.twoHandGrip = false;
        hero.swingArcProgress = 0;
        hero.mood = activeBeat.isFinisher && willWin ? 'triumphant' : 'focused';

        applyEnemyHitReaction(activeBeat, recP, isHeavy, isLight);
        const shakeDecay = recP < 0.4 ? (1 - recP / 0.4) * (isHeavy ? 6.5 : isLight ? 2.8 : 4.5) : 0;
        camera.shakeX = Math.sin(tSec * 72) * shakeDecay;
        camera.shakeY = Math.cos(tSec * 58) * shakeDecay * 0.6;
        camera.scale = lerp(1.04, 1.03, lowerP);
        camera.xPct = lerp(2.5, 0, lowerP);
      }
    } else if (attackStyle === 'magic_wand' || attackStyle === 'magic_staff') {
      // =========================================================================
      // MAGIC WAND / MAGIC STAFF: Ranged Arcane Casting (NO melee run-in!)
      // 0.00 -> 0.40: Raise weapon, extend free hand, gather glowing energy particles
      // 0.40 -> 0.60: Casting thrust + tip flash + visible magic projectile travels to enemy
      // 0.60 -> 1.00: Magical impact burst + enemy physical recoil + recovery
      // =========================================================================
      const isWand = attackStyle === 'magic_wand';
      if (u < 0.40) {
        const p = easeInOutQuad(u / 0.40);
        hero.weaponPoseMode = 'prep';
        hero.xPct = lerp(heroBaseX, heroBaseX - 1.5, p);
        hero.scaleY = lerp(1, 0.96, p);
        hero.rotateDeg = lerp(0, -6, p);
        hero.weaponAngleDelta = lerp(0, isWand ? -24 : -28, p);
        hero.castGatherProgress = p;
        hero.freeHandCastProgress = p;
        hero.chargeGlow = p;
        hero.mood = 'determined';
        enemy.mood = 'focused';
        camera.scale = lerp(1.03, isHeavy ? 1.065 : 1.05, p);
      } else if (u < 0.60) {
        const castU = (u - 0.40) / 0.20;
        const thrustP = easeOutCubic(clamp01(castU / 0.35));
        hero.weaponPoseMode = 'execute';
        hero.xPct = lerp(heroBaseX - 1.5, heroBaseX + 1.8, thrustP);
        hero.rotateDeg = lerp(-6, 6, thrustP);
        hero.weaponAngleDelta = lerp(isWand ? -24 : -28, isWand ? 22 : 16, thrustP);
        hero.thrustOffsetPx = thrustP * 8;
        hero.castGatherProgress = Math.max(0, 1 - castU * 2.2);
        hero.freeHandCastProgress = Math.max(0.25, 1 - castU * 0.8);
        hero.chargeGlow = castU < 0.3 ? 1 : Math.max(0.2, 1 - (castU - 0.3) * 1.1);
        hero.projectileProgress = clamp01((castU - 0.08) / 0.92);
        hero.swingArcProgress = 0; // Never draw melee sword slash!
        hero.mood = 'determined';
        camera.scale = lerp(1.05, 1.035, castU);
        camera.xPct = lerp(-1.5, 2.5, castU);

        triggeredEvents.push({ key: `magic_cast_${activeBeat.id}`, type: 'magic_cast' });
      } else {
        const recP = (u - 0.60) / 0.40;
        triggeredEvents.push({
          key: `magic_impact_${activeBeat.id}`,
          type: 'magic_impact',
          weight: activeBeat.weight,
        });

        hero.weaponPoseMode = 'recover';
        const lowerP = easeInOutQuad(clamp01(recP / 0.78));
        hero.xPct = lerp(heroBaseX + 1.8, heroBaseX, lowerP);
        hero.rotateDeg = lerp(6, 0, lowerP);
        hero.weaponAngleDelta = lerp(isWand ? 22 : 16, 0, lowerP);
        hero.thrustOffsetPx = lerp(8, 0, lowerP);
        hero.chargeGlow = lerp(0.25, 0, lowerP);
        hero.castGatherProgress = 0;
        hero.freeHandCastProgress = lerp(0.3, 0, lowerP);
        hero.swingArcProgress = 0;
        hero.mood = activeBeat.isFinisher && willWin ? 'triumphant' : 'focused';

        applyEnemyHitReaction(activeBeat, recP, isHeavy, isLight);
        const shakeDecay = recP < 0.42 ? (1 - recP / 0.42) * (isHeavy ? 6.5 : isLight ? 2.5 : 4.5) : 0;
        camera.shakeX = Math.sin(tSec * 72) * shakeDecay;
        camera.shakeY = Math.cos(tSec * 58) * shakeDecay * 0.6;
        camera.scale = lerp(1.045, 1.03, lowerP);
        camera.xPct = lerp(2.5, 0, lowerP);
      }
    } else if (attackStyle === 'knife') {
      // =========================================================================
      // KNIFE: Quick, Controlled Close-Range Stab / Slash
      // 0.00 -> 0.20: Tight stance crouch, bent elbow, forward lean
      // 0.20 -> 0.38: Rapid darting step into close range
      // 0.38 -> 0.54: Quick forward stab / tight slash across target (contactU=0.48)
      // 0.54 -> 1.00: Rapid knife withdrawal & enemy upper-body jerk
      // =========================================================================
      const strikeReachX = enemyBaseX - profile.meleeStopGapPct;
      if (u < 0.20) {
        const p = easeInOutQuad(u / 0.20);
        hero.weaponPoseMode = 'prep';
        hero.xPct = lerp(heroBaseX, heroBaseX - 1.5, p);
        hero.scaleY = lerp(1, 0.94, p);
        hero.rotateDeg = lerp(0, 6, p);
        hero.weaponAngleDelta = lerp(0, -18, p);
        hero.mood = 'determined';
        enemy.mood = 'focused';
      } else if (u < 0.38) {
        const p = easeOutCubic((u - 0.20) / 0.18);
        hero.weaponPoseMode = 'prep';
        hero.xPct = lerp(heroBaseX - 1.5, strikeReachX, p);
        hero.stridePhase = Math.sin(p * Math.PI * 2.5);
        hero.yOffsetPx = -Math.abs(Math.sin(p * Math.PI)) * 4;
        hero.rotateDeg = lerp(6, 11, p);
        hero.scaleY = 0.97;
        hero.weaponAngleDelta = -18;
        hero.dustActive = true;
        hero.mood = 'determined';
        camera.scale = 1.05;
        camera.xPct = lerp(0, -3.0, p);
        if (u >= 0.32) {
          triggeredEvents.push({ key: `knife_slash_${activeBeat.id}`, type: 'knife_slash' });
        }
      } else if (u < 0.54) {
        const stabP = easeOutCubic((u - 0.38) / 0.16);
        hero.weaponPoseMode = 'execute';
        hero.xPct = strikeReachX;
        hero.rotateDeg = lerp(11, 15, stabP);
        hero.weaponAngleDelta = lerp(-18, 22, stabP);
        hero.thrustOffsetPx = Math.sin(stabP * Math.PI * 0.75) * 14;
        hero.swingArcProgress = clamp01(stabP);
        hero.mood = 'determined';
        camera.scale = 1.06;
        camera.xPct = -3.0;

        if (u >= 0.48) {
          triggeredEvents.push({
            key: `impact_${activeBeat.id}`,
            type: 'impact',
            weight: 'light',
          });
          const hitP = clamp01((u - 0.48) / 0.06);
          enemy.xPct = enemyBaseX + 5.5 * hitP;
          enemy.rotateDeg = 12 * hitP;
          enemy.scaleY = 1 - 0.08 * hitP;
          enemy.hitFlash = 1;
          enemy.mood = 'pain';
        }
      } else {
        const recP = (u - 0.54) / 0.46;
        const stepBackP = easeInOutQuad(clamp01((recP - 0.18) / 0.82));
        hero.weaponPoseMode = 'recover';
        hero.xPct = lerp(strikeReachX, heroBaseX, stepBackP);
        hero.stridePhase = recP > 0.18 ? Math.sin(stepBackP * Math.PI * 2.5) : 0;
        hero.rotateDeg = lerp(15, 0, stepBackP);
        hero.weaponAngleDelta = lerp(22, 0, stepBackP);
        hero.thrustOffsetPx = lerp(10, 0, clamp01(recP * 2.5));
        hero.mood = activeBeat.isFinisher && willWin ? 'triumphant' : 'focused';

        applyEnemyHitReaction(activeBeat, recP, isHeavy, true);
        const shakeDecay = recP < 0.32 ? (1 - recP / 0.32) * (isHeavy ? 4.5 : 2.5) : 0;
        camera.shakeX = Math.sin(tSec * 78) * shakeDecay;
        camera.shakeY = Math.cos(tSec * 62) * shakeDecay * 0.5;
        camera.scale = lerp(1.06, 1.03, stepBackP);
        camera.xPct = lerp(-3.0, 0, stepBackP);
      }
    } else if (attackStyle === 'physical_staff') {
      // =========================================================================
      // PHYSICAL STAFF: Two-Handed Hardwood Strike / Thrust
      // 0.00 -> 0.24: Two-handed grip, torso rotation & staff raised back
      // 0.24 -> 0.44: Advancing melee lunge
      // 0.44 -> 0.58: Two-handed staff sweep/thrust contact (no magic projectile!)
      // 0.58 -> 1.00: Blunt stagger & follow-through recovery
      // =========================================================================
      const backShift = isLight ? 3 : isHeavy ? 6 : 4.5;
      const strikeReachX = enemyBaseX - profile.meleeStopGapPct;
      const windupAngle = isHeavy ? -52 : -38;
      const followAngle = isHeavy ? 62 : 48;

      if (u < 0.24) {
        const p = easeInOutQuad(u / 0.24);
        hero.weaponPoseMode = 'prep';
        hero.twoHandGrip = true;
        hero.xPct = lerp(heroBaseX, heroBaseX - backShift, p);
        hero.scaleY = lerp(1, 0.91, p);
        hero.yOffsetPx = lerp(0, 5, p);
        hero.rotateDeg = lerp(0, -11, p);
        hero.weaponAngleDelta = lerp(0, windupAngle, p);
        hero.mood = 'determined';
        enemy.mood = 'focused';
        camera.scale = lerp(1.03, 1.055, p);
      } else if (u < 0.44) {
        const p = easeOutCubic((u - 0.24) / 0.20);
        hero.weaponPoseMode = 'prep';
        hero.twoHandGrip = true;
        hero.xPct = lerp(heroBaseX - backShift, strikeReachX, p);
        hero.stridePhase = Math.sin(p * Math.PI * 3);
        hero.yOffsetPx = -Math.abs(Math.sin(p * Math.PI * 2)) * (isHeavy ? 7 : 5);
        hero.rotateDeg = lerp(-11, 10, p);
        hero.scaleY = 1.02;
        hero.weaponAngleDelta = windupAngle;
        hero.dustActive = true;
        hero.mood = 'determined';
        camera.scale = 1.06;
        camera.xPct = lerp(0, -3.5, p);
        if (u >= 0.36) {
          triggeredEvents.push({
            key: `whoosh_${activeBeat.id}`,
            type: 'whoosh',
            weight: activeBeat.weight,
          });
        }
      } else if (u < 0.58) {
        const rawSwing = (u - 0.44) / 0.14;
        const swingP = easeOutCubic(rawSwing);
        hero.weaponPoseMode = 'execute';
        hero.twoHandGrip = true;
        hero.xPct = strikeReachX;
        hero.rotateDeg = lerp(10, isHeavy ? 18 : 13, swingP);
        hero.scaleX = 1.04;
        hero.weaponAngleDelta = lerp(windupAngle, followAngle, swingP);
        hero.thrustOffsetPx = Math.sin(swingP * Math.PI * 0.8) * 10;
        hero.swingArcProgress = 0;
        hero.projectileProgress = 0; // Physical staff does NOT cast ranged bolts!
        hero.mood = 'determined';
        camera.scale = isHeavy ? 1.08 : 1.06;
        camera.xPct = -3.5;

        if (u >= 0.53) {
          triggeredEvents.push({
            key: `staff_blunt_${activeBeat.id}`,
            type: 'staff_blunt',
            weight: activeBeat.weight,
          });
          const hitP = clamp01((u - 0.53) / 0.05);
          enemy.xPct = enemyBaseX + (isHeavy ? 12 : 8) * hitP * 0.65;
          enemy.rotateDeg = (isHeavy ? 18 : 12) * hitP;
          enemy.scaleY = 1 - (isHeavy ? 0.13 : 0.08) * hitP;
          enemy.hitFlash = 1;
          enemy.mood = 'pain';
        }
      } else {
        const recP = (u - 0.58) / 0.42;
        const stepBackP = easeInOutQuad(clamp01((recP - 0.25) / 0.75));
        hero.weaponPoseMode = 'recover';
        hero.twoHandGrip = true;
        hero.xPct = lerp(strikeReachX, heroBaseX, stepBackP);
        hero.stridePhase = recP > 0.25 ? Math.sin(stepBackP * Math.PI * 2.5) : 0;
        hero.rotateDeg = lerp(isHeavy ? 16 : 12, 0, stepBackP);
        hero.weaponAngleDelta = lerp(followAngle, 0, stepBackP);
        hero.thrustOffsetPx = lerp(8, 0, stepBackP);
        hero.mood = activeBeat.isFinisher && willWin ? 'triumphant' : 'focused';

        applyEnemyHitReaction(activeBeat, recP, isHeavy, isLight);
        const shakeDecay = recP < 0.42 ? (1 - recP / 0.42) * (isHeavy ? 7 : 4.5) : 0;
        camera.shakeX = Math.sin(tSec * 72) * shakeDecay;
        camera.shakeY = Math.cos(tSec * 58) * shakeDecay * 0.6;
        camera.scale = lerp(isHeavy ? 1.075 : 1.055, 1.03, stepBackP);
        camera.xPct = lerp(-3.5, 0, stepBackP);
      }
    } else if (attackStyle === 'unarmed') {
      // =========================================================================
      // UNARMED: Default Martial Guard & Close-Range Punch Strike
      // 0.00 -> 0.22: Raise fists, shift weight onto back leg
      // 0.22 -> 0.42: Advance toward enemy
      // 0.42 -> 0.57: Snap punch forward into contact (contactU=0.51)
      // 0.57 -> 1.00: Enemy recoil & guard recovery
      // =========================================================================
      const strikeReachX = enemyBaseX - profile.meleeStopGapPct;
      if (u < 0.22) {
        const p = easeInOutQuad(u / 0.22);
        hero.weaponPoseMode = 'prep';
        hero.xPct = lerp(heroBaseX, heroBaseX - 3, p);
        hero.scaleY = lerp(1, 0.93, p);
        hero.rotateDeg = lerp(0, -6, p);
        hero.mood = 'determined';
        enemy.mood = 'focused';
        camera.scale = lerp(1.03, 1.05, p);
      } else if (u < 0.42) {
        const p = easeOutCubic((u - 0.22) / 0.20);
        hero.weaponPoseMode = 'prep';
        hero.xPct = lerp(heroBaseX - 3, strikeReachX, p);
        hero.stridePhase = Math.sin(p * Math.PI * 3);
        hero.yOffsetPx = -Math.abs(Math.sin(p * Math.PI * 2)) * 5;
        hero.rotateDeg = lerp(-6, 10, p);
        hero.dustActive = true;
        hero.mood = 'determined';
        camera.scale = 1.055;
        camera.xPct = lerp(0, -3.5, p);
        if (u >= 0.35) {
          triggeredEvents.push({
            key: `whoosh_${activeBeat.id}`,
            type: 'whoosh',
            weight: activeBeat.weight,
          });
        }
      } else if (u < 0.57) {
        const punchP = easeOutCubic((u - 0.42) / 0.15);
        hero.weaponPoseMode = 'execute';
        hero.xPct = strikeReachX;
        hero.rotateDeg = lerp(10, isHeavy ? 18 : 14, punchP);
        hero.scaleX = 1.04;
        hero.thrustOffsetPx = Math.sin(punchP * Math.PI * 0.75) * (isHeavy ? 18 : 14);
        hero.mood = 'determined';
        camera.scale = isHeavy ? 1.075 : 1.06;
        camera.xPct = -3.5;

        if (u >= 0.51) {
          triggeredEvents.push({
            key: `impact_${activeBeat.id}`,
            type: 'impact',
            weight: activeBeat.weight,
          });
          const hitP = clamp01((u - 0.51) / 0.06);
          enemy.xPct = enemyBaseX + (isHeavy ? 12 : 7) * hitP * 0.6;
          enemy.rotateDeg = (isHeavy ? 18 : 11) * hitP;
          enemy.scaleY = 1 - (isHeavy ? 0.13 : 0.08) * hitP;
          enemy.hitFlash = 1;
          enemy.mood = 'pain';
        }
      } else {
        const recP = (u - 0.57) / 0.43;
        const stepBackP = easeInOutQuad(clamp01((recP - 0.22) / 0.78));
        hero.weaponPoseMode = 'recover';
        hero.xPct = lerp(strikeReachX, heroBaseX, stepBackP);
        hero.stridePhase = recP > 0.22 ? Math.sin(stepBackP * Math.PI * 2.5) : 0;
        hero.rotateDeg = lerp(14, 0, stepBackP);
        hero.thrustOffsetPx = lerp(12, 0, clamp01(recP * 2.2));
        hero.mood = activeBeat.isFinisher && willWin ? 'triumphant' : 'focused';

        applyEnemyHitReaction(activeBeat, recP, isHeavy, isLight);
        const shakeDecay = recP < 0.4 ? (1 - recP / 0.4) * (isHeavy ? 6.5 : 3.8) : 0;
        camera.shakeX = Math.sin(tSec * 72) * shakeDecay;
        camera.shakeY = Math.cos(tSec * 58) * shakeDecay * 0.6;
        camera.scale = lerp(1.06, 1.03, stepBackP);
        camera.xPct = lerp(-3.5, 0, stepBackP);
      }
    } else {
      // =========================================================================
      // SWORD: Deliberate Blade Swing & Cleave (default melee blade choreography)
      // 0.00 -> 0.24: Back-leg weight shift, torso rotate back, sword raised
      // 0.24 -> 0.44: Advance into blade reach
      // 0.44 -> 0.58: Sweeping blade arc with slash trail & contact hit-stop
      // 0.58 -> 1.00: Follow-through recovery & enemy recoil
      // =========================================================================
      const backShift = isLight ? 3 : isHeavy ? 6.5 : 4.5;
      const strikeReachX = enemyBaseX - (isHeavy ? 15 : profile.meleeStopGapPct);
      const windupAngle = isLight ? -32 : isHeavy ? -62 : -46;
      const followAngle = isLight ? 48 : isHeavy ? 82 : 64;
      const enemyRecoilPct = isLight ? 5 : isHeavy ? 14 : 9.5;

      if (u < 0.24) {
        const p = easeInOutQuad(u / 0.24);
        hero.weaponPoseMode = 'prep';
        hero.xPct = lerp(heroBaseX, heroBaseX - backShift, p);
        hero.scaleY = lerp(1, isHeavy ? 0.89 : isLight ? 0.95 : 0.92, p);
        hero.yOffsetPx = lerp(0, isHeavy ? 7 : 4, p);
        hero.rotateDeg = lerp(0, isHeavy ? -13 : -8, p);
        hero.weaponAngleDelta = lerp(0, windupAngle, p);
        hero.chargeGlow = isHeavy ? p : 0;
        hero.mood = 'determined';
        enemy.mood = 'focused';
        camera.scale = lerp(1.03, isHeavy ? 1.07 : 1.045, p);
      } else if (u < 0.40) {
        const p = easeOutCubic((u - 0.24) / 0.16);
        hero.weaponPoseMode = 'prep';
        hero.xPct = lerp(heroBaseX - backShift, strikeReachX, p);
        hero.stridePhase = Math.sin(p * Math.PI * 3);
        hero.yOffsetPx = -Math.abs(Math.sin(p * Math.PI * 2)) * (isHeavy ? 8 : 5);
        hero.rotateDeg = lerp(isHeavy ? -11 : -7, isHeavy ? 12 : 8, p);
        hero.scaleY = 1.03;
        hero.weaponAngleDelta = windupAngle;
        hero.chargeGlow = isHeavy ? 1 : 0;
        hero.mood = 'determined';
        hero.dustActive = true;
        camera.scale = isHeavy ? 1.075 : 1.05;
        camera.xPct = lerp(0, -3.5, p);

        if (u >= 0.34) {
          triggeredEvents.push({
            key: `whoosh_${activeBeat.id}`,
            type: 'whoosh',
            weight: activeBeat.weight,
          });
        }
      } else if (u < 0.60) {
        const rawSwing = (u - 0.40) / 0.20;
        const swingP = isLight
          ? easeOutCubic(rawSwing)
          : rawSwing > 0.68
          ? lerp(0.92, 1, (rawSwing - 0.68) / 0.32)
          : easeOutCubic(rawSwing / 0.68) * 0.92;

        hero.weaponPoseMode = 'execute';
        hero.xPct = strikeReachX;
        hero.rotateDeg = lerp(8, isHeavy ? 20 : 14, swingP);
        hero.scaleX = isHeavy ? 1.05 : 1.03;
        hero.weaponAngleDelta = lerp(windupAngle, followAngle, swingP);
        hero.thrustOffsetPx = Math.sin(swingP * Math.PI * 0.82) * (isHeavy ? 14 : 10);
        hero.swingArcProgress = clamp01(rawSwing);
        hero.mood = 'determined';
        camera.scale = isHeavy ? 1.09 : 1.06;
        camera.xPct = -3.5;

        if (u >= 0.53) {
          triggeredEvents.push({
            key: `impact_${activeBeat.id}`,
            type: 'impact',
            weight: activeBeat.weight,
          });
          const hitP = clamp01((u - 0.53) / 0.07);
          enemy.xPct = enemyBaseX + enemyRecoilPct * hitP * 0.6;
          enemy.rotateDeg = (isHeavy ? 20 : 12) * hitP;
          enemy.scaleY = 1 - (isHeavy ? 0.14 : 0.08) * hitP;
          enemy.hitFlash = 1;
          enemy.mood = 'pain';
        }
      } else {
        const p = (u - 0.60) / 0.40;
        const stepBackP = easeInOutQuad(clamp01((p - 0.25) / 0.75));
        hero.weaponPoseMode = 'recover';
        hero.xPct = lerp(strikeReachX, heroBaseX, stepBackP);
        hero.stridePhase = p > 0.25 ? Math.sin(stepBackP * Math.PI * 2.5) : 0;
        hero.rotateDeg = lerp(isHeavy ? 18 : 12, 0, stepBackP);
        hero.weaponAngleDelta = lerp(followAngle, 0, stepBackP);
        hero.thrustOffsetPx = lerp(8, 0, clamp01(p * 2.5));
        hero.mood = activeBeat.isFinisher && willWin ? 'triumphant' : 'focused';

        applyEnemyHitReaction(activeBeat, p, isHeavy, isLight);
        const shakeDecay = p < 0.42 ? (1 - p / 0.42) * (isHeavy ? 7 : isLight ? 2 : 4.5) : 0;
        camera.shakeX = Math.sin(tSec * 72) * shakeDecay;
        camera.shakeY = Math.cos(tSec * 58) * shakeDecay * 0.6;
        camera.scale = lerp(isHeavy ? 1.08 : 1.055, 1.03, stepBackP);
        camera.xPct = lerp(-3.5, 0, stepBackP);
      }
    }

    const vfxElapsed = clampedMs - activeBeat.contactMs;
    const vfxDur = isHeavy ? 440 : isLight ? 310 : 370;
    if (vfxElapsed >= 0 && vfxElapsed <= vfxDur) {
      contactVfx = {
        id: activeBeat.id,
        actor: 'hero',
        xPct: enemyBaseX - 2,
        bottomPct: timeline.floorBottomPct + 14,
        weight: activeBeat.weight,
        color: activeBeat.vfxColor,
        damageLabel: activeBeat.damageLabel,
        weaponStyle,
        attackStyle,
        impactEffect: profile.impactEffect,
        ageMs: vfxElapsed,
        durationMs: vfxDur,
      };
    }
  } else if (activeBeat.kind === 'enemy_attack') {
    activeWeight = activeBeat.weight;
    const isHeavy = activeBeat.weight === 'heavy';
    const isLight = activeBeat.weight === 'light';
    const windupShift = isHeavy ? 5 : 3;
    const pounceReachX = isHeavy ? heroBaseX + 15 : heroBaseX + 17;
    const heroRecoilPct = isHeavy ? 13 : isLight ? 5 : 9;

    if (u < 0.26) {
      const p = easeInOutQuad(u / 0.26);
      enemy.xPct = lerp(enemyBaseX, enemyBaseX + windupShift, p);
      enemy.scaleY = lerp(1, isHeavy ? 0.87 : 0.92, p);
      enemy.rotateDeg = lerp(0, 8, p);
      enemy.mood = 'determined';
      enemy.growling = true;
      hero.mood = 'focused';
      if (u >= 0.08) {
        triggeredEvents.push({ key: `enemy_growl_${activeBeat.id}`, type: 'growl' });
      }
    } else if (u < 0.48) {
      const p = easeOutCubic((u - 0.26) / 0.22);
      enemy.xPct = lerp(enemyBaseX + windupShift, pounceReachX, p);
      enemy.stridePhase = Math.sin(p * Math.PI * 3);
      enemy.yOffsetPx = -Math.abs(Math.sin(p * Math.PI * 2)) * (isHeavy ? 10 : 6);
      enemy.rotateDeg = lerp(8, -14, p);
      enemy.scaleX = 1.05;
      enemy.mood = 'determined';
      enemy.dustActive = true;
      camera.scale = isHeavy ? 1.075 : 1.05;
      camera.xPct = lerp(0, 3.5, p);

      if (u >= 0.38) {
        triggeredEvents.push({
          key: `enemy_whoosh_${activeBeat.id}`,
          type: 'whoosh',
          weight: activeBeat.weight,
        });
      }
    } else if (u < 0.58) {
      const p = easeOutCubic((u - 0.48) / 0.1);
      enemy.xPct = pounceReachX;
      enemy.rotateDeg = lerp(-14, -20, p);
      enemy.scaleX = 1.08;
      enemy.mood = 'determined';
      if (u >= 0.53) {
        triggeredEvents.push({
          key: `player_hit_${activeBeat.id}`,
          type: 'playerHit',
          weight: activeBeat.weight,
        });
        const hitP = clamp01((u - 0.53) / 0.05);
        hero.xPct = heroBaseX - heroRecoilPct * hitP * 0.6;
        hero.rotateDeg = -(isHeavy ? 18 : 11) * hitP;
        hero.scaleY = 1 - (isHeavy ? 0.14 : 0.08) * hitP;
        hero.weaponAngleDelta = -32 * hitP;
        hero.hitFlash = 1;
        hero.mood = 'pain';
      }
    } else {
      const p = (u - 0.58) / 0.42;
      const stepBackP = easeInOutQuad(clamp01((p - 0.25) / 0.75));
      enemy.xPct = lerp(pounceReachX, enemyBaseX, stepBackP);
      enemy.stridePhase = p > 0.25 ? Math.sin(stepBackP * Math.PI * 2.5) : 0;
      enemy.rotateDeg = lerp(-18, 0, stepBackP);
      enemy.mood =
        activeBeat.isFinisher && !willWin ? 'triumphant' : enemyLowHp ? 'exhausted' : 'idle';

      if (activeBeat.isFinisher && !willWin) {
        const collapseP = easeOutCubic(clamp01(p * 1.35));
        hero.xPct = lerp(heroBaseX - 6, heroBaseX - 13, collapseP);
        hero.rotateDeg = lerp(-12, -20, collapseP);
        hero.yOffsetPx = lerp(0, 16, collapseP);
        hero.scaleY = lerp(0.9, 0.8, collapseP);
        hero.weaponAngleDelta = lerp(-30, 58, collapseP);
        hero.mood = 'defeated';
        hero.hitFlash = p < 0.28 ? 1 - p / 0.28 : 0;
        hero.dustActive = p < 0.55;
      } else {
        const recoilWave = Math.sin(clamp01(p * 1.15) * Math.PI);
        hero.xPct = heroBaseX - heroRecoilPct * recoilWave;
        hero.rotateDeg = -(isHeavy ? 16 : 11) * recoilWave;
        hero.scaleY = 1 - (isHeavy ? 0.11 : 0.07) * recoilWave;
        hero.weaponAngleDelta = -30 * recoilWave;
        hero.hitFlash = p < 0.28 ? 1 - p / 0.28 : 0;
        hero.mood = p < 0.65 ? 'pain' : heroHp <= 35 ? 'exhausted' : 'focused';
        hero.dustActive = p < 0.45;
      }

      const shakeDecay = p < 0.42 ? (1 - p / 0.42) * (isHeavy ? 7 : 4.5) : 0;
      camera.shakeX = Math.sin(tSec * 70) * shakeDecay;
      camera.shakeY = Math.cos(tSec * 56) * shakeDecay * 0.6;
      camera.scale = lerp(isHeavy ? 1.08 : 1.05, 1.03, stepBackP);
      camera.xPct = lerp(3.5, 0, stepBackP);
    }

    const vfxElapsed = clampedMs - activeBeat.contactMs;
    const vfxDur = isHeavy ? 440 : 340;
    if (vfxElapsed >= 0 && vfxElapsed <= vfxDur) {
      contactVfx = {
        id: activeBeat.id,
        actor: 'enemy',
        xPct: heroBaseX + 2,
        bottomPct: timeline.floorBottomPct + 14,
        weight: activeBeat.weight,
        color: '#FB7185',
        damageLabel: activeBeat.damageLabel,
        weaponStyle: 'unarmed',
        attackStyle: 'unarmed',
        impactEffect: 'unarmed_strike',
        ageMs: vfxElapsed,
        durationMs: vfxDur,
      };
    }
  } else if (activeBeat.kind === 'finale') {
    phase =
      clampedMs >= totalDurationMs ? 'resolved' : willWin ? 'victory_pose' : 'defeat_pose';
    if (willWin) {
      const raiseP = easeOutCubic(clamp01(u / 0.45));
      hero.xPct = heroBaseX;
      hero.mood = 'triumphant';
      hero.weaponAngleDelta = lerp(0, attackStyle === 'bow' ? -18 : -44, raiseP);
      hero.yOffsetPx = Math.sin(clamp01(u / 0.5) * Math.PI) * -6;
      hero.chargeGlow = 0.75 * raiseP;

      enemy.xPct = enemyBaseX + 15;
      enemy.rotateDeg = 24;
      enemy.yOffsetPx = 18;
      enemy.scaleY = 0.82;
      enemy.mood = 'defeated';

      camera.scale = lerp(1.03, 1.0, easeOutCubic(u));
      if (u < 0.2) {
        triggeredEvents.push({ key: 'battle_victory', type: 'victory' });
      }
    } else {
      hero.xPct = heroBaseX - 13;
      hero.rotateDeg = -20;
      hero.yOffsetPx = 16;
      hero.scaleY = 0.8;
      hero.weaponAngleDelta = 58;
      hero.mood = 'defeated';

      enemy.xPct = enemyBaseX;
      enemy.mood = 'triumphant';
      camera.scale = lerp(1.03, 1.0, easeOutCubic(u));
      if (u < 0.2) {
        triggeredEvents.push({ key: 'battle_defeat', type: 'defeat' });
      }
    }
  }

  // Optional live Battle Ability burst visual (Lyra's Thousand Strikes / Orin's Aegis Pulse)
  if (abilityOverride) {
    const abAge = clampedMs - abilityOverride.triggeredAtMs;
    if (abAge >= 0 && abAge <= 520) {
      const abP = abAge / 520;
      if (abilityOverride.kind === 'thousand_strikes') {
        hero.chargeGlow = 1;
        hero.mood = 'determined';
        if (attackStyle === 'bow') {
          hero.bowArrowNocked = abP < 0.35;
          hero.bowDrawProgress = abP < 0.35 ? 1 - abP / 0.35 : 0;
          hero.projectileProgress = abP >= 0.2 ? clamp01((abP - 0.2) / 0.65) : 0;
          hero.swingArcProgress = 0;
        } else if (attackStyle === 'magic_wand' || attackStyle === 'magic_staff') {
          hero.castGatherProgress = abP < 0.35 ? 1 - abP / 0.35 : 0;
          hero.freeHandCastProgress = 1;
          hero.projectileProgress = abP >= 0.2 ? clamp01((abP - 0.2) / 0.65) : 0;
          hero.swingArcProgress = 0;
        } else {
          hero.weaponAngleDelta = -40 + abP * 100;
          hero.swingArcProgress = profile.showSlashArc ? abP : 0;
          hero.thrustOffsetPx = Math.sin(abP * Math.PI) * 14;
        }
        enemy.hitFlash = abP < 0.5 ? 1 : 0;
        enemy.mood = 'pain';
        contactVfx = {
          id: 999,
          actor: 'hero',
          xPct: enemyBaseX - 2,
          bottomPct: timeline.floorBottomPct + 15,
          weight: 'heavy',
          color: '#F59E0B',
          damageLabel: 'THOUSAND STRIKES!',
          weaponStyle,
          attackStyle,
          impactEffect: profile.impactEffect,
          ageMs: abAge,
          durationMs: 520,
        };
      } else {
        hero.chargeGlow = 1;
        hero.freeHandCastProgress = 1;
        hero.mood = 'determined';
        enemy.hitFlash = abP < 0.45 ? 1 : 0;
        enemy.mood = 'pain';
        contactVfx = {
          id: 998,
          actor: 'hero',
          xPct: enemyBaseX - 2,
          bottomPct: timeline.floorBottomPct + 15,
          weight: 'heavy',
          color: '#818CF8',
          damageLabel: 'AEGIS PULSE!',
          weaponStyle: 'staff',
          attackStyle: 'magic_staff',
          impactEffect: 'staff_arcane',
          ageMs: abAge,
          durationMs: 520,
        };
      }
    }
  }

  return {
    phase,
    statusText,
    activeWeight,
    heroHp,
    enemyHp,
    hero,
    enemy,
    camera,
    contactVfx,
    triggeredEvents,
  };
}
