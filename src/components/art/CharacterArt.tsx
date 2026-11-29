import React from 'react';
import { KAELEN_STAGE_IMAGES, getWeaponById } from '../../data/gameData';
import { ActorMood, WeaponAttackStyle } from '../../systems/battleChoreography';
import { TrailTerrainType } from '../../systems/trailPathSystem';
import { CharacterId, TravelPace, WeaponDef } from '../../types/game';
import { SpriteBounds, TransparentSprite, useProcessedSprite } from './TransparentSprite';
import { KaelenWalkRig } from './KaelenRig';

interface CharacterArtProps {
  characterId: CharacterId;
  stage: 1 | 2 | 3 | 4 | 5;
  equippedWeaponId?: string | null;
  pace?: TravelPace;
  paceOverride?: TravelPace;
  pose?: 'idle' | 'travel' | 'attack' | 'hit' | 'hiding' | 'sleeping';
  invisible?: boolean;
  warded?: boolean;
  scenic?: boolean;
  facing?: 'right' | 'left';
  mood?: ActorMood | 'alert' | 'shocked';
  weaponAngleDelta?: number;
  chargeGlow?: number;
  swingArcProgress?: number;
  stridePhase?: number;
  walkCycleRad?: number;
  walkAmplitude?: number;
  kneeBend?: number;
  armSpread?: number;
  blink?: boolean;
  hitFlash?: number;
  disablePoseCss?: boolean;
  attackStyle?: WeaponAttackStyle;
  bowDrawProgress?: number;
  bowArrowNocked?: boolean;
  thrustOffsetPx?: number;
  twoHandGrip?: boolean;
  castGatherProgress?: number;
  freeHandCastProgress?: number;
  showSlashArc?: boolean;
  hideEquippedWeapon?: boolean;
  eyesClosed?: boolean;
  showSleepZzz?: boolean;
  seatedRatio?: number;
  reclineDeg?: number;
  breathOffsetPx?: number;
  armReachRatio?: number;
  terrain?: TrailTerrainType;
  className?: string;
}

interface KaelenAnchorSpec {
  mountOrigX: number;
  mountOrigY: number;
  strapOrigX: number;
  strapOrigY: number;
  mountStyle: 'hand' | 'harness';
  furColor: string;
  cuffColor: string;
  clawed?: boolean;
}

const KAELEN_ANCHORS: Record<1 | 2 | 3 | 4 | 5, KaelenAnchorSpec> = {
  1: {
    mountOrigX: 0.58,
    mountOrigY: 0.57,
    strapOrigX: 0.71,
    strapOrigY: 0.56,
    mountStyle: 'harness',
    furColor: '#F3D2B3',
    cuffColor: '#3F7D20',
  },
  2: {
    mountOrigX: 0.62,
    mountOrigY: 0.57,
    strapOrigX: 0.72,
    strapOrigY: 0.50,
    mountStyle: 'harness',
    furColor: '#F3D2B3',
    cuffColor: '#92400E',
  },
  3: {
    mountOrigX: 0.742,
    mountOrigY: 0.622,
    strapOrigX: 0.73,
    strapOrigY: 0.55,
    mountStyle: 'hand',
    furColor: '#F2C9A5',
    cuffColor: '#6B4423',
  },
  4: {
    mountOrigX: 0.65,
    mountOrigY: 0.53,
    strapOrigX: 0.78,
    strapOrigY: 0.48,
    mountStyle: 'harness',
    furColor: '#F6D9B8',
    cuffColor: '#D97706',
  },
  5: {
    mountOrigX: 0.822,
    mountOrigY: 0.652,
    strapOrigX: 0.80,
    strapOrigY: 0.56,
    mountStyle: 'hand',
    furColor: '#E9C5A3',
    cuffColor: '#8B5A2B',
    clawed: true,
  },
};

function mapOrigToTrimmed(origX: number, origY: number, bounds?: SpriteBounds | null) {
  if (!bounds || bounds.width <= 0 || bounds.height <= 0) {
    return { x: origX, y: origY };
  }
  const px = origX * bounds.origWidth;
  const py = origY * bounds.origHeight;
  return {
    x: Math.max(0.05, Math.min(0.95, (px - bounds.minX) / bounds.width)),
    y: Math.max(0.05, Math.min(0.95, (py - bounds.minY) / bounds.height)),
  };
}

interface HeldWeaponOverlayProps {
  weapon: WeaponDef;
  mountX: number;
  mountY: number;
  strapX?: number;
  strapY?: number;
  mountStyle: 'hand' | 'harness';
  furColor: string;
  cuffColor: string;
  clawed?: boolean;
  pose: CharacterArtProps['pose'];
  weaponAngleDelta?: number;
  chargeGlow?: number;
  swingArcProgress?: number;
  bowDrawProgress?: number;
  bowArrowNocked?: boolean;
  thrustOffsetPx?: number;
  castGatherProgress?: number;
  showSlashArc?: boolean;
  smooth?: boolean;
}

const HeldWeaponOverlay: React.FC<HeldWeaponOverlayProps> = ({
  weapon,
  mountX,
  mountY,
  strapX,
  strapY,
  mountStyle,
  furColor,
  cuffColor,
  clawed = false,
  pose = 'idle',
  weaponAngleDelta = 0,
  chargeGlow = 0,
  swingArcProgress = 0,
  bowDrawProgress = 0,
  bowArrowNocked = false,
  thrustOffsetPx = 0,
  castGatherProgress = 0,
  showSlashArc,
  smooth = false,
}) => {
  const weaponSprite = useProcessedSprite(weapon.imageSrc);
  const wAspect =
    weaponSprite && weaponSprite.bounds.height > 0
      ? weaponSprite.bounds.width / weaponSprite.bounds.height
      : 0.85;

  const isBow = weapon.attackStyle === 'bow';
  const isMagic =
    weapon.attackStyle === 'magic_wand' || weapon.attackStyle === 'magic_staff';
  const isKnife = weapon.attackStyle === 'knife';
  const allowSlash =
    showSlashArc !== undefined
      ? showSlashArc
      : weapon.attackStyle === 'sword' || weapon.attackStyle === 'knife';

  const baseAngle = pose === 'attack' ? weapon.attackAngle : weapon.restAngle;
  const angle = baseAngle + weaponAngleDelta;

  // Bow sprites curve on the left in source PNG; flip horizontally so limbs face the enemy on the right
  const effectiveGripX = isBow ? 1 - weapon.gripX : weapon.gripX;
  const effectiveGripY = weapon.gripY;

  // Local bowstring nock coordinates in mirrored space
  const drawPull = Math.max(0, Math.min(1.05, bowDrawProgress)) * 34;
  const nockX = 47 - drawPull * 0.906;
  const nockY = 49.5 + drawPull * 0.423;
  const arrowTipX = nockX + 74 * 0.906;
  const arrowTipY = nockY - 74 * 0.423;

  return (
    <>
      {/* Harness leather/vine strap behind the weapon for quadruped stages */}
      {mountStyle === 'harness' && strapX !== undefined && strapY !== undefined && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full z-15 pointer-events-none overflow-visible"
        >
          <path
            d={`M ${strapX * 100} ${strapY * 100} Q ${(strapX * 0.4 + mountX * 0.6) * 100} ${
              (strapY * 0.5 + mountY * 0.5 - 0.06) * 100
            } ${mountX * 100} ${mountY * 100}`}
            stroke="#5C3A21"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={`M ${strapX * 100} ${strapY * 100} Q ${(strapX * 0.4 + mountX * 0.6) * 100} ${
              (strapY * 0.5 + mountY * 0.5 + 0.04) * 100
            } ${mountX * 100} ${mountY * 100}`}
            stroke="#3F7D20"
            strokeWidth="2.1"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      )}

      {/* Equipped Weapon anchored by its exact grip coordinate to mountX, mountY */}
      <div
        className={`absolute z-20 pointer-events-none ${smooth ? '' : 'transition-transform duration-200'}`}
        style={{
          left: `${mountX * 100}%`,
          top: `${mountY * 100}%`,
          height: `${weapon.holdScale * 100}%`,
          aspectRatio: `${wAspect}`,
          transformOrigin: `${effectiveGripX * 100}% ${effectiveGripY * 100}%`,
          transform: `translate(calc(-${effectiveGripX * 100}% + ${thrustOffsetPx}px), -${
            effectiveGripY * 100
          }%) rotate(${angle}deg)`,
        }}
      >
        {/* Weapon energy charge glow & orbiting mana particles at tip for magic casting / heavy strikes */}
        {(chargeGlow > 0.05 || castGatherProgress > 0.05) && (
          <div
            aria-hidden="true"
            className="absolute pointer-events-none"
            style={{
              left: isBow ? '64%' : '76%',
              top: isBow ? '42%' : '16%',
              transform: 'translate(-50%, -50%)',
            }}
          >
            <div
              className="w-8 h-8 rounded-full blur-[5px]"
              style={{
                backgroundColor: weapon.cinematicColor,
                opacity: Math.min(0.9, Math.max(chargeGlow, castGatherProgress) * 0.88),
                transform: `scale(${0.7 + Math.max(chargeGlow, castGatherProgress) * 0.7})`,
              }}
            />
            {isMagic && castGatherProgress > 0.08 && (
              <svg
                viewBox="0 0 60 60"
                className="absolute inset-0 -translate-x-1/4 -translate-y-1/4 w-12 h-12 overflow-visible"
                style={{
                  transform: `rotate(${castGatherProgress * 220}deg) scale(${
                    1.25 - castGatherProgress * 0.45
                  })`,
                  opacity: Math.min(1, castGatherProgress * 1.15),
                }}
              >
                <circle cx="30" cy="30" r="8" fill="#FFFFFF" opacity="0.88" />
                <circle cx="10" cy="22" r="3" fill={weapon.cinematicColor} />
                <circle cx="48" cy="18" r="2.6" fill="#FFFFFF" />
                <circle cx="44" cy="48" r="3.2" fill={weapon.cinematicColor} />
                <circle cx="14" cy="44" r="2.4" fill="#E0F2FE" />
              </svg>
            )}
          </div>
        )}

        {/* Attached motion slash ribbon ONLY for slashing weapons (sword / compact knife) */}
        {allowSlash && swingArcProgress > 0.02 && swingArcProgress < 0.98 && (
          <svg
            viewBox="0 0 80 80"
            aria-hidden="true"
            className={`absolute pointer-events-none overflow-visible ${
              isKnife ? '-top-1 -right-4 w-12 h-12' : '-top-4 -right-6 w-20 h-20'
            }`}
            style={{
              opacity: Math.sin(swingArcProgress * Math.PI) * 0.92,
            }}
          >
            {isKnife ? (
              <path
                d="M14 48 L72 28"
                stroke="#FFFFFF"
                strokeWidth="3.5"
                strokeLinecap="round"
                fill="none"
              />
            ) : (
              <>
                <path
                  d="M8 62 Q42 8 74 22 Q48 28 16 68 Z"
                  fill={weapon.cinematicColor}
                />
                <path
                  d="M12 54 Q42 14 70 28"
                  stroke="#FFFFFF"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  fill="none"
                />
              </>
            )}
          </svg>
        )}

        <TransparentSprite
          src={weapon.imageSrc}
          alt={weapon.name}
          className={`w-full h-full object-contain drop-shadow-[0_2px_4px_rgba(15,23,42,0.28)] ${
            isBow ? '-scale-x-100' : ''
          }`}
        />

        {/* Dynamic Stretched Bowstring & Nocked Arrow during Bow Draw */}
        {isBow && (bowDrawProgress > 0.03 || bowArrowNocked) && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full z-30 pointer-events-none overflow-visible"
          >
            {/* Pulled bowstring V-shape from top & bottom bow nocks to draw hand */}
            <polyline
              points={`30,14 ${nockX.toFixed(1)},${nockY.toFixed(1)} 64,85`}
              fill="none"
              stroke={weapon.visualType === 'moonleaf_bow' ? '#A5F3FC' : '#FEF3C7'}
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Nocked arrow resting across bow shelf, pulled back with the string */}
            {bowArrowNocked && (
              <g>
                <line
                  x1={nockX}
                  y1={nockY}
                  x2={arrowTipX}
                  y2={arrowTipY}
                  stroke="#FDE68A"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                {/* Fletching feathers at nock */}
                <line
                  x1={nockX}
                  y1={nockY}
                  x2={nockX - 5}
                  y2={nockY - 4}
                  stroke={weapon.cinematicColor}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <line
                  x1={nockX}
                  y1={nockY}
                  x2={nockX - 1}
                  y2={nockY + 6}
                  stroke={weapon.cinematicColor}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                {/* Gleaming arrowhead */}
                <polygon
                  points={`${arrowTipX + 8 * 0.906},${arrowTipY - 8 * 0.423} ${
                    arrowTipX - 3 * 0.423
                  },${arrowTipY - 4 * 0.906} ${arrowTipX + 3 * 0.423},${
                    arrowTipY + 4 * 0.906
                  }`}
                  fill={weapon.cinematicColor}
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                />
              </g>
            )}
          </svg>
        )}
      </div>

      {/* Foreground Clenched Hand / Vine Clasp OVER the weapon handle so it never floats */}
      <div
        aria-hidden="true"
        className="absolute z-30 pointer-events-none -translate-x-1/2 -translate-y-1/2 w-[17%] h-[17%]"
        style={{
          left: `${mountX * 100}%`,
          top: `${mountY * 100}%`,
        }}
      >
        {mountStyle === 'hand' ? (
          <svg viewBox="0 0 32 32" className="w-full h-full overflow-visible drop-shadow-sm">
            {/* Wrist bracer cuff */}
            <rect
              x="6"
              y="3"
              width="14"
              height="6"
              rx="2.5"
              fill={cuffColor}
              stroke="#1E293B"
              strokeWidth="1.6"
              transform="rotate(-12 13 6)"
            />
            {/* Clenched fingers gripping across the weapon hilt/shaft */}
            <rect
              x="9"
              y="9"
              width="14"
              height="13"
              rx="5"
              fill={furColor}
              stroke="#1E293B"
              strokeWidth="1.8"
            />
            {/* Finger creases & curled thumb */}
            <path
              d="M11 13 H22 M11 17 H22"
              stroke="#7C5338"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <ellipse
              cx="11"
              cy="12"
              rx="3.4"
              ry="4.2"
              fill={furColor}
              stroke="#1E293B"
              strokeWidth="1.5"
            />
            {clawed && (
              <>
                <polygon points="21,10 25,11 21,13" fill="#292524" />
                <polygon points="21,15 25,16 21,18" fill="#292524" />
              </>
            )}
          </svg>
        ) : (
          <svg viewBox="0 0 32 32" className="w-full h-full overflow-visible drop-shadow-sm">
            {/* Buckled leather & living emerald-vine clasp wrapped around weapon grip */}
            <rect
              x="7"
              y="9"
              width="18"
              height="14"
              rx="5"
              fill="#6B4423"
              stroke="#1E293B"
              strokeWidth="1.7"
              transform="rotate(-18 16 16)"
            />
            <path
              d="M7 14 C12 9, 20 10, 25 16 M8 20 C13 15, 20 16, 24 21"
              stroke="#4D9E2A"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
            <circle
              cx="16"
              cy="16"
              r="3.2"
              fill="#84CC16"
              stroke="#14532D"
              strokeWidth="1.4"
            />
          </svg>
        )}
      </div>
    </>
  );
};

export const CharacterArt: React.FC<CharacterArtProps> = ({
  characterId,
  stage,
  equippedWeaponId,
  pace = 'walking',
  pose = 'idle',
  invisible = false,
  warded = false,
  scenic = false,
  facing = 'right',
  mood = 'idle',
  weaponAngleDelta = 0,
  chargeGlow = 0,
  swingArcProgress = 0,
  stridePhase = 0,
  walkCycleRad,
  walkAmplitude,
  kneeBend = 0,
  armSpread = 0,
  blink = false,
  hitFlash = 0,
  disablePoseCss = false,
  attackStyle,
  bowDrawProgress = 0,
  bowArrowNocked = false,
  thrustOffsetPx = 0,
  twoHandGrip = false,
  castGatherProgress = 0,
  freeHandCastProgress = 0,
  showSlashArc,
  hideEquippedWeapon = false,
  eyesClosed,
  showSleepZzz,
  seatedRatio = 0,
  reclineDeg = 0,
  breathOffsetPx = 0,
  armReachRatio = 0,
  terrain = 'trail',
  className = 'w-28 h-28',
}) => {
  const effectiveEyesClosed = eyesClosed ?? pose === 'sleeping';
  const effectiveShowZzz = showSleepZzz ?? pose === 'sleeping';
  const weapon = getWeaponById(equippedWeaponId);
  const kaelenSrc = KAELEN_STAGE_IMAGES[stage];
  const kaelenProcessed = useProcessedSprite(kaelenSrc);
  const isStairs = terrain === 'stairs';

  const animClass = disablePoseCss
    ? ''
    : pose === 'attack'
    ? 'animate-[attackLungeRight_0.46s_ease-out]'
    : pose === 'hit'
    ? 'animate-[hitRecoilLeft_0.36s_ease-out]'
    : pose === 'travel'
    ? pace === 'sprinting'
      ? 'animate-[trailSprint_0.38s_ease-in-out_infinite]'
      : pace === 'jogging'
      ? 'animate-[trailJog_0.55s_ease-in-out_infinite]'
      : pace === 'brisk'
      ? 'animate-[trailBob_0.7s_ease-in-out_infinite]'
      : 'animate-[trailBob_1s_ease-in-out_infinite]'
    : '';

  if (characterId === 'kaelen') {
    const bounds = kaelenProcessed?.bounds;
    const kaelenAspect = bounds && bounds.height > 0 ? bounds.width / bounds.height : 0.9;
    const anchorSpec = KAELEN_ANCHORS[stage];
    const mappedMount = mapOrigToTrimmed(anchorSpec.mountOrigX, anchorSpec.mountOrigY, bounds);
    const mappedStrap = mapOrigToTrimmed(anchorSpec.strapOrigX, anchorSpec.strapOrigY, bounds);
    const isKaelenWalking =
      disablePoseCss && (pose === 'travel' || Math.abs(stridePhase) > 0.02);
    const kaelenSeated = disablePoseCss ? Math.max(0, Math.min(1, seatedRatio)) : 0;
    const isKaelenSeated = kaelenSeated > 0.02;
    const kaelenCycleTheta =
      walkCycleRad !== undefined && isKaelenWalking
        ? walkCycleRad
        : Math.asin(Math.max(-1, Math.min(1, stridePhase)));
    const kaelenStepLeftSin = isKaelenWalking ? Math.sin(kaelenCycleTheta) : 0;
    const kaelenStepLeftCos = isKaelenWalking ? Math.cos(kaelenCycleTheta) : 0;
    const kaelenStepLeftY = isKaelenWalking ? Math.max(0, kaelenStepLeftCos) * (isStairs ? 4.5 : 3) : 0;
    const kaelenStepRightY = isKaelenWalking ? Math.max(0, -kaelenStepLeftCos) * (isStairs ? 4.5 : 3) : 0;
    const kaelenSeatScaleX = isKaelenSeated ? 1 + kaelenSeated * 0.06 : 1;
    const kaelenSeatScaleY = isKaelenSeated ? 1 - kaelenSeated * 0.12 : 1;

    return (
      <div
        data-shadow-veil={invisible ? 'active' : 'off'}
        className={`relative inline-flex items-end justify-center transition-all duration-300 ${animClass} ${
          invisible ? 'opacity-65' : 'opacity-100'
        } ${className}`}
        style={
          invisible
            ? {
                filter:
                  'drop-shadow(0 0 10px rgba(30, 27, 75, 0.85)) brightness(0.86) contrast(1.06)',
              }
            : undefined
        }
      >
        {/* Subtle Shadow Veil shroud & drifting shadow particles (Pillar 3) */}
        {invisible && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none z-25 overflow-visible"
          >
            <div className="absolute inset-[10%] rounded-full bg-indigo-950/45 blur-md animate-[auraPulse_2.1s_ease-in-out_infinite]" />
            <span className="absolute left-[14%] bottom-[28%] w-2 h-2 rounded-full bg-indigo-300/60 blur-[1px] animate-[floatGentle_1.9s_ease-in-out_infinite]" />
            <span className="absolute right-[16%] bottom-[44%] w-1.5 h-1.5 rounded-full bg-slate-900/80 ring-1 ring-indigo-300/45 animate-[floatGentle_2.4s_ease-in-out_infinite]" />
            <span className="absolute left-[46%] top-[14%] w-2 h-2 rounded-full bg-indigo-900/75 ring-1 ring-indigo-200/40 animate-[floatGentle_2.7s_ease-in-out_infinite]" />
          </div>
        )}

        {/* Ground Contact Shadow so character rests firmly on the trail (hidden when BattleHeroActor or chair supports Kaelen) */}
        {scenic && !disablePoseCss && (
          <div
            aria-hidden="true"
            className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[78%] h-3 rounded-full bg-black/45 blur-[3px] pointer-events-none"
          />
        )}

        {/* Alternating footfall contact shadows synced to Kaelen's real leg swing */}
        {isKaelenWalking && !isKaelenSeated && (
          <div
            aria-hidden="true"
            className="absolute -bottom-0.5 inset-x-[18%] h-2.5 flex items-center justify-between pointer-events-none z-0"
          >
            <span
              className="w-4 h-1.5 rounded-full bg-black/45 blur-[1.5px]"
              style={{
                transform: `translate(${(-kaelenStepLeftSin * 4).toFixed(1)}px, ${(-kaelenStepLeftY * 0.35).toFixed(1)}px) scale(${
                  kaelenStepLeftCos <= 0 ? 1.15 : 0.72
                })`,
                opacity: kaelenStepLeftCos <= 0 ? 0.65 : 0.25,
              }}
            />
            <span
              className="w-4 h-1.5 rounded-full bg-black/45 blur-[1.5px]"
              style={{
                transform: `translate(${(kaelenStepLeftSin * 4).toFixed(1)}px, ${(-kaelenStepRightY * 0.35).toFixed(1)}px) scale(${
                  kaelenStepLeftCos >= 0 ? 1.15 : 0.72
                })`,
                opacity: kaelenStepLeftCos >= 0 ? 0.65 : 0.25,
              }}
            />
          </div>
        )}

        {/* Outer facing flip wrapper kept separate so inline transforms never override -scale-x-100 */}
        <div
          className={`relative h-full max-w-full ${facing === 'left' ? '-scale-x-100' : ''}`}
          style={{ aspectRatio: `${kaelenAspect}` }}
        >
          {/* Aspect-matched sprite box so hooves touch bottom-0 and weapon coordinates are exact */}
          <div
            className={`relative w-full h-full ${disablePoseCss ? '' : 'transition-transform duration-300'} ${
              !disablePoseCss && pose === 'hiding'
                ? 'translate-y-4 scale-y-90'
                : !disablePoseCss && pose === 'sleeping'
                ? 'translate-y-5 scale-y-78 -rotate-6 origin-bottom'
                : ''
            }`}
            style={{
              transformOrigin: 'bottom center',
              transform: isKaelenSeated
                ? `scale(${kaelenSeatScaleX.toFixed(3)}, ${kaelenSeatScaleY.toFixed(3)})`
                : undefined,
              filter:
                hitFlash > 0.05
                  ? `brightness(${1 + hitFlash * 0.85}) drop-shadow(0 0 10px rgba(244,63,94,0.8))`
                  : mood === 'defeated'
                  ? 'brightness(0.75) saturate(0.7)'
                  : undefined,
            }}
          >
          {warded && (
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-full border-2 border-amber-400 bg-amber-400/15 pointer-events-none"
            />
          )}

          {/* Non-distorting RPG expression & mood cues beside Kaelen's brow */}
          {mood === 'shocked' && pose !== 'sleeping' && (
            <svg viewBox="0 0 44 44" aria-hidden="true" className="absolute -top-4 -right-2 w-10 h-10 z-30 pointer-events-none overflow-visible">
              <path d="M6 18 L14 14 M8 8 L17 12 M18 2 L21 10" stroke="#FDE047" strokeWidth="3" strokeLinecap="round" />
              <circle cx="29" cy="14" r="9.5" fill="#FFFBEB" stroke="#DC2626" strokeWidth="2.2" />
              <path d="M26.5 8.5 V15 M31.5 8.5 V15" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="26.5" cy="18.2" r="1.3" fill="#DC2626" />
              <circle cx="31.5" cy="18.2" r="1.3" fill="#DC2626" />
              <path d="M12 26 C14 29, 15 31, 15 33 A2.6 2.6 0 1 1 9.8 33 C9.8 31, 10.8 29, 12 26 Z" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.2" />
            </svg>
          )}
          {mood === 'alert' && pose !== 'sleeping' && (
            <svg viewBox="0 0 36 36" aria-hidden="true" className="absolute -top-3 right-0 w-8 h-8 z-30 pointer-events-none">
              <circle cx="20" cy="15" r="9" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
              <path d="M20 9.5 V16" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="20" cy="19.5" r="1.5" fill="#B45309" />
            </svg>
          )}
          {pose === 'hiding' && mood !== 'shocked' && mood !== 'alert' && (
            <svg viewBox="0 0 36 36" aria-hidden="true" className="absolute -top-1 right-0 w-7 h-7 z-30 pointer-events-none">
              <path d="M18 6 C20.5 10, 22 12.5, 22 14.5 A4 4 0 1 1 14 14.5 C14 12.5, 15.5 10, 18 6 Z" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.3" />
            </svg>
          )}
          {effectiveShowZzz && (
            <div
              aria-hidden="true"
              className="absolute -top-4 right-0 z-30 pointer-events-none font-display font-bold text-amber-300 drop-shadow-[0_1px_3px_rgba(15,23,42,0.75)] flex items-end gap-0.5 animate-[floatGentle_2.2s_ease-in-out_infinite]"
            >
              <span className="text-xs">z</span>
              <span className="text-sm -translate-y-1">Z</span>
              <span className="text-base -translate-y-2">Z</span>
            </div>
          )}
          {effectiveEyesClosed && (
            <svg viewBox="0 0 36 24" aria-hidden="true" className="absolute top-[22%] right-[14%] w-7 h-5 z-30 pointer-events-none">
              <path d="M4 12 Q10 17 16 12" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
              <path d="M20 12 Q26 17 32 12" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            </svg>
          )}
          {mood === 'pain' && (
            <svg viewBox="0 0 36 36" aria-hidden="true" className="absolute -top-2 left-2 w-8 h-8 z-30 pointer-events-none">
              <path d="M6 16 L14 12 M8 22 L15 20 M14 7 L18 14" stroke="#F43F5E" strokeWidth="2.8" strokeLinecap="round" />
            </svg>
          )}
          {(mood === 'exhausted' || mood === 'defeated') && !effectiveEyesClosed && (
            <svg viewBox="0 0 24 24" aria-hidden="true" className="absolute top-2 right-1 w-5 h-5 z-30 pointer-events-none">
              <path d="M12 3 C15 8, 17 11, 17 14 A5 5 0 1 1 7 14 C7 11, 9 8, 12 3 Z" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.4" />
            </svg>
          )}
          {mood === 'determined' && !effectiveEyesClosed && pose !== 'hiding' && (
            <svg viewBox="0 0 28 28" aria-hidden="true" className="absolute top-1 right-0 w-6 h-6 z-30 pointer-events-none">
              <polygon points="14,2 17,11 26,14 17,17 14,26 11,17 2,14 11,11" fill="#FDE047" opacity="0.9" />
            </svg>
          )}

          <KaelenWalkRig
            src={kaelenSrc}
            stage={stage}
            alt={`Kaelen Stage ${stage}`}
            walkCycleRad={walkCycleRad}
            stridePhase={
              walkAmplitude !== undefined && isKaelenWalking
                ? Math.sin(kaelenCycleTheta) * walkAmplitude
                : stridePhase
            }
            isWalking={isKaelenWalking}
            isStairs={isStairs}
            kneeBend={disablePoseCss ? kneeBend : 0}
            seatedRatio={kaelenSeated}
            reclineDeg={reclineDeg}
            breathOffsetPx={breathOffsetPx}
          >
            {weapon && !hideEquippedWeapon && (
              <HeldWeaponOverlay
                weapon={weapon}
                mountX={mappedMount.x}
                mountY={mappedMount.y}
                strapX={mappedStrap.x}
                strapY={mappedStrap.y}
                mountStyle={anchorSpec.mountStyle}
                furColor={anchorSpec.furColor}
                cuffColor={anchorSpec.cuffColor}
                clawed={anchorSpec.clawed}
                pose={pose}
                weaponAngleDelta={weaponAngleDelta}
                chargeGlow={chargeGlow}
                swingArcProgress={swingArcProgress}
                bowDrawProgress={bowDrawProgress}
                bowArrowNocked={bowArrowNocked}
                thrustOffsetPx={thrustOffsetPx}
                castGatherProgress={castGatherProgress}
                showSlashArc={showSlashArc}
                smooth={disablePoseCss}
              />
            )}

            {/* Kaelen unarmed strike fist/paw flash when no weapon is equipped */}
            {!weapon && thrustOffsetPx > 2 && (
              <div
                aria-hidden="true"
                className="absolute z-30 pointer-events-none w-5 h-5 rounded-full bg-amber-200/80 border-2 border-amber-500 shadow-md"
                style={{
                  left: `calc(${mappedMount.x * 100}% + ${thrustOffsetPx}px)`,
                  top: `${mappedMount.y * 100}%`,
                  transform: 'translate(-50%, -50%)',
                }}
              />
            )}
          </KaelenWalkRig>
          </div>
        </div>
      </div>
    );
  }

  const palette =
    characterId === 'lyra'
      ? {
          cloak: stage >= 4 ? '#9A3412' : stage >= 2 ? '#C2410C' : '#B91C1C',
          trim: stage >= 3 ? '#FDE047' : '#F59E0B',
          skin: '#FCD5B5',
          hair: '#7C2D12',
          aura: '#FB923C',
        }
      : {
          cloak: stage >= 4 ? '#312E81' : stage >= 2 ? '#4338CA' : '#334155',
          trim: stage >= 3 ? '#FBBF24' : '#94A3B8',
          skin: '#EED2B5',
          hair: '#475569',
          aura: '#818CF8',
        };

  const clampedKnee = Math.max(0, Math.min(1, kneeBend));
  const clampedSeat = Math.max(0, Math.min(1, seatedRatio));
  const clampedArm = Math.max(-1, Math.min(1, armSpread));
  // When seated in camp chair, keep hips elevated right on the quilted cushion (-4px vs standing) while thighs bend forward onto seat edge
  const bendHipDrop = clampedSeat > 0.02 ? -clampedSeat * 4.5 : clampedKnee * 9.5;
  const seatBackShiftX = clampedSeat > 0.02 ? -clampedSeat * 4.5 : 0;

  const isTravel = pose === 'travel' || (disablePoseCss && Math.abs(stridePhase) > 0.02);
  const stepLiftPeak = isStairs ? 12.5 : 8.8;
  const strideSpan = isStairs ? 10.0 : 12.0;
  const bipedTheta =
    walkCycleRad !== undefined && isTravel
      ? walkCycleRad
      : Math.asin(Math.max(-1, Math.min(1, stridePhase)));
  const gaitAmp = isTravel
    ? walkAmplitude !== undefined
      ? Math.max(0, Math.min(1, walkAmplitude))
      : Math.min(1, Math.max(Math.abs(stridePhase), pose === 'travel' ? 1 : 0))
    : 0;

  const leftSwing = Math.sin(bipedTheta) * gaitAmp; // +1 = forward reach, -1 = stance back
  const rightSwing = Math.sin(bipedTheta + Math.PI) * gaitAmp;
  const leftPassing = Math.cos(bipedTheta) * gaitAmp; // >0 = swinging forward through air; <=0 = planted stance
  const rightPassing = Math.cos(bipedTheta + Math.PI) * gaitAmp;
  const strideOffset = leftSwing * strideSpan;

  const leftLift = leftPassing > 0 ? Math.pow(leftPassing, 0.72) * stepLiftPeak : 0;
  const rightLift = rightPassing > 0 ? Math.pow(rightPassing, 0.72) * stepLiftPeak : 0;

  // When seated facing left (-scale-x-100), +X in SVG points toward the chair front edge & campfire
  const leftFootX = clampedSeat > 0.02
    ? 52 + clampedSeat * 20
    : 52 + leftSwing * strideSpan - clampedKnee * 2.5;
  const leftFootY = clampedSeat > 0.02
    ? 104
    : 104 - leftLift - clampedKnee * 1.5;
  const leftKneeX = clampedSeat > 0.02
    ? 51 + clampedSeat * 24
    : 51 + leftSwing * (strideSpan * 0.65) + (leftPassing > 0 ? leftPassing * 5.2 : -1.2) - clampedKnee * 7.5;
  const leftKneeY = clampedSeat > 0.02
    ? 92 - clampedSeat * 14
    : 92 - leftLift * 0.85 + clampedKnee * 3;

  const rightFootX = clampedSeat > 0.02
    ? 68 + clampedSeat * 16
    : 68 + rightSwing * strideSpan + clampedKnee * 2.5;
  const rightFootY = clampedSeat > 0.02
    ? 104
    : 104 - rightLift - clampedKnee * 1.5;
  const rightKneeX = clampedSeat > 0.02
    ? 69 + clampedSeat * 19
    : 69 + rightSwing * (strideSpan * 0.65) + (rightPassing > 0 ? rightPassing * 5.2 : -1.2) + clampedKnee * 7.5;
  const rightKneeY = clampedSeat > 0.02
    ? 92 - clampedSeat * 14
    : 92 - rightLift * 0.85 + clampedKnee * 3;

  const leftFootTiltDeg = isTravel
    ? leftPassing > 0
      ? -leftPassing * 16
      : 0
    : 0;
  const rightFootTiltDeg = isTravel
    ? rightPassing > 0
      ? -rightPassing * 16
      : 0
    : 0;

  // Counter-rotating arms during walking (left arm forward when right leg is forward)
  const walkArmSwingX = isTravel ? -leftSwing * 8.5 : 0;
  const walkArmSwingY = isTravel ? -Math.abs(leftSwing) * 3.0 : 0;
  const walkTorsoWeightBob = isTravel ? Math.abs(leftSwing) * 2.4 : 0;
  const scarfFlutter = isTravel ? leftSwing * 4.5 : 0;

  const effectiveStyle: WeaponAttackStyle =
    attackStyle ?? (weapon ? weapon.attackStyle : 'unarmed');
  const armPivotY = Math.max(-10, Math.min(10, weaponAngleDelta * 0.14 + walkArmSwingY));
  const armPivotX =
    (weaponAngleDelta > 15 ? 3 : weaponAngleDelta < -15 ? -3 : 0) +
    (isTravel ? stridePhase * 6.5 : 0) +
    thrustOffsetPx * 0.72;

  const isBowDraw = effectiveStyle === 'bow' && (bowDrawProgress > 0.03 || bowArrowNocked);
  const isFreeCast =
    (effectiveStyle === 'magic_wand' || effectiveStyle === 'magic_staff') &&
    freeHandCastProgress > 0.05;
  const isUnarmedBattle = effectiveStyle === 'unarmed' && disablePoseCss;
  const isShockedPose = mood === 'shocked' && !disablePoseCss ? false : mood === 'shocked';
  const hasJumpArmPose = Math.abs(clampedArm) > 0.06 && !isBowDraw && !isFreeCast && !twoHandGrip && !isUnarmedBattle;

  const leftHandX = isBowDraw
    ? 66 - bowDrawProgress * 16
    : isFreeCast
    ? 34 + freeHandCastProgress * 46
    : twoHandGrip
    ? 78 + armPivotX * 0.4
    : isUnarmedBattle
    ? 82 + thrustOffsetPx * 0.3
    : isShockedPose
    ? 26
    : clampedSeat > 0.25
    ? 60 + armReachRatio * 18
    : hasJumpArmPose
    ? clampedArm < 0
      ? 24 + clampedArm * 6
      : 30 - clampedArm * 10
    : 32 + strideOffset * 0.7 + armReachRatio * 14;

  const leftHandY = isBowDraw
    ? 57
    : isFreeCast
    ? 64 - freeHandCastProgress * 14
    : twoHandGrip
    ? 67 + armPivotY * 0.5
    : isUnarmedBattle
    ? 56
    : isShockedPose
    ? 39 + bendHipDrop * 0.4
    : clampedSeat > 0.25
    ? 69 + bendHipDrop - breathOffsetPx * 0.5
    : hasJumpArmPose
    ? (clampedArm < 0 ? 64 + clampedArm * 6 : 66 - clampedArm * 15) + bendHipDrop
    : 68 - armPivotY * 0.3 + walkArmSwingY + bendHipDrop;

  const rightHandX = isBowDraw
    ? 93
    : isUnarmedBattle
    ? 88 + thrustOffsetPx * 0.95
    : isShockedPose
    ? 91
    : clampedSeat > 0.25
    ? 74 + armReachRatio * 16
    : hasJumpArmPose
    ? clampedArm < 0
      ? 36 + clampedArm * 10
      : 90 + clampedArm * 6
    : 90 + armPivotX + armReachRatio * 12;

  const rightHandY = isBowDraw
    ? 57
    : isUnarmedBattle
    ? 59
    : isShockedPose
    ? 38 + bendHipDrop * 0.4
    : clampedSeat > 0.25
    ? 70 + bendHipDrop - breathOffsetPx * 0.5
    : hasJumpArmPose
    ? (clampedArm < 0 ? 62 + clampedArm * 5 : 62 - clampedArm * 16) + bendHipDrop
    : 62 + armPivotY + bendHipDrop + armReachRatio * 6;

  return (
    <div
      data-shadow-veil={invisible ? 'active' : 'off'}
      className={`relative inline-flex items-end justify-center transition-all duration-300 ${animClass} ${
        invisible ? 'opacity-60' : 'opacity-100'
      } ${className}`}
      style={
        invisible
          ? {
              filter: 'drop-shadow(0 0 10px rgba(30, 27, 75, 0.85)) brightness(0.86)',
            }
          : undefined
      }
    >
      {invisible && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none z-25 overflow-visible"
        >
          <div className="absolute inset-[12%] rounded-full bg-indigo-950/40 blur-md animate-[auraPulse_2.1s_ease-in-out_infinite]" />
          <span className="absolute left-[18%] bottom-[32%] w-1.5 h-1.5 rounded-full bg-indigo-300/60 animate-[floatGentle_2s_ease-in-out_infinite]" />
          <span className="absolute right-[18%] top-[24%] w-2 h-2 rounded-full bg-indigo-900/75 ring-1 ring-indigo-300/40 animate-[floatGentle_2.5s_ease-in-out_infinite]" />
        </div>
      )}
      {scenic && !disablePoseCss && (
        <div
          aria-hidden="true"
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[72%] h-3 rounded-full bg-black/45 blur-[3px] pointer-events-none"
        />
      )}

      <div
        className={`relative h-full aspect-square max-w-full ${disablePoseCss ? '' : 'transition-transform duration-200'} ${
          facing === 'left' ? '-scale-x-100' : ''
        }`}
        style={{
          filter:
            hitFlash > 0.05
              ? `brightness(${1 + hitFlash * 0.85}) drop-shadow(0 0 10px rgba(244,63,94,0.8))`
              : mood === 'defeated'
              ? 'brightness(0.75) saturate(0.7)'
              : undefined,
        }}
      >
        <svg
          viewBox="0 0 120 112"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="relative z-10 w-full h-full overflow-visible"
          aria-label={`${characterId} stage ${stage}`}
        >
          {/* Stage 4-5 Halo / Orbiting Runes */}
          {stage >= 4 && (
            <g className="animate-[auraPulse_2.4s_ease-in-out_infinite]">
              <circle
                cx="60"
                cy="56"
                r={stage >= 5 ? 49 : 45}
                stroke={palette.aura}
                strokeWidth={stage >= 5 ? '2.5' : '2'}
                strokeDasharray="8 6"
                opacity={stage >= 5 ? '0.9' : '0.65'}
              />
              <circle cx="22" cy="36" r="3.5" fill={palette.trim} />
              <circle cx="98" cy="36" r="3.5" fill={palette.trim} />
              <circle cx="60" cy="10" r={stage >= 5 ? 5 : 4} fill={palette.trim} />
              {stage >= 5 && (
                <>
                  <circle cx="18" cy="72" r="3" fill={palette.trim} />
                  <circle cx="102" cy="72" r="3" fill={palette.trim} />
                </>
              )}
            </g>
          )}

          {/* Stage 3 Floating Ward / Crest Sparkles */}
          {stage === 3 && (
            <g opacity="0.85">
              <polygon points="24,42 28,36 32,42 28,48" fill={palette.trim} />
              <polygon points="88,42 92,36 96,42 92,48" fill={palette.trim} />
            </g>
          )}

          {/* Warded Hex Shield */}
          {warded && (
            <polygon
              points="60,12 98,34 98,82 60,104 22,82 22,34"
              fill="#F59E0B"
              fillOpacity="0.16"
              stroke="#FBBF24"
              strokeWidth="3"
            />
          )}

          {/* Subtle SVG shadow when not scenic */}
          {!scenic && (
            <ellipse cx="60" cy="107" rx={20 + stage * 2} ry="4.5" fill="#0F172A" opacity="0.22" />
          )}

          {/* Hiding / Sleeping crouch shift (only when external choreography is not driving crouch directly) */}
          <g
            transform={
              !disablePoseCss && pose === 'hiding'
                ? 'translate(0, 18) scale(1, 0.86)'
                : !disablePoseCss && pose === 'sleeping'
                ? 'translate(0, 22) scale(1, 0.80)'
                : undefined
            }
          >
            {/* Articulated Legs / Knee Bend & Foot Lift with continuous stance-and-swing gait */}
            <path
              d={`M${51 + seatBackShiftX} ${82 + bendHipDrop} Q${leftKneeX} ${leftKneeY} ${leftFootX} ${leftFootY}`}
              stroke="#1E293B"
              strokeWidth={stage >= 3 ? 8 : 7}
              strokeLinecap="round"
              fill="none"
            />
            <path
              d={`M${69 + seatBackShiftX} ${82 + bendHipDrop} Q${rightKneeX} ${rightKneeY} ${rightFootX} ${rightFootY}`}
              stroke="#1E293B"
              strokeWidth={stage >= 3 ? 8 : 7}
              strokeLinecap="round"
              fill="none"
            />
            <ellipse
              cx={leftFootX}
              cy={leftFootY + 1}
              rx="6.2"
              ry="3.6"
              fill={palette.trim}
              transform={`rotate(${leftFootTiltDeg.toFixed(1)} ${leftFootX} ${leftFootY + 1})`}
            />
            <ellipse
              cx={rightFootX}
              cy={rightFootY + 1}
              rx="6.2"
              ry="3.6"
              fill={palette.trim}
              transform={`rotate(${rightFootTiltDeg.toFixed(1)} ${rightFootX} ${rightFootY + 1})`}
            />

            {/* Upper Body / Torso / Head shifts cleanly with kneeBend / seated hip anchor, walk weight bob, recline & breathing */}
            <g
              transform={`translate(${seatBackShiftX.toFixed(2)}, ${(bendHipDrop - breathOffsetPx - walkTorsoWeightBob).toFixed(2)}) rotate(${reclineDeg.toFixed(
                2
              )} 60 78)`}
            >
              {/* Flowing Scarf / Mantle for Stage 2+ */}
              {stage >= 2 && (
                <path
                  d={`M42 48 C${24 - scarfFlutter} 52, ${16 - scarfFlutter * 1.2} 68, ${22 - scarfFlutter} ${82 - Math.abs(scarfFlutter) * 0.5} C30 78, 38 72, 46 64 Z`}
                  fill={palette.cloak}
                  opacity="0.9"
                />
              )}

              {/* Torso / Tunic / Armor scaling by Stage */}
              <path
                d={
                  stage >= 3
                    ? 'M38 48 L82 48 L86 86 L34 86 Z'
                    : 'M42 50 L78 50 L81 84 L39 84 Z'
                }
                fill={palette.cloak}
                stroke="#0F172A"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />

              {/* Stage 2+ Shoulder Pauldrons */}
              {stage >= 2 && (
                <g>
                  <path
                    d="M34 50 C34 42, 46 42, 48 52 Z"
                    fill={palette.trim}
                    stroke="#0F172A"
                    strokeWidth="2"
                  />
                  <path
                    d="M86 50 C86 42, 74 42, 72 52 Z"
                    fill={palette.trim}
                    stroke="#0F172A"
                    strokeWidth="2"
                  />
                </g>
              )}

              {/* Center Belt & Chest Sigil */}
              <rect x="40" y="70" width="40" height="6" rx="2" fill="#1E293B" />
              <circle cx="60" cy="73" r="4" fill={palette.trim} />
              {stage >= 3 && (
                <polygon
                  points="60,54 66,61 60,68 54,61"
                  fill={palette.trim}
                  stroke="#0F172A"
                  strokeWidth="1.5"
                />
              )}

              {/* Head */}
              <circle
                cx="60"
                cy="34"
                r="15"
                fill={palette.skin}
                stroke="#0F172A"
                strokeWidth="2.5"
              />

              {characterId === 'lyra' && (
                <g>
                  <path
                    d="M45 32 C46 18, 74 18, 75 32 C70 24, 52 24, 45 32 Z"
                    fill={palette.hair}
                    stroke="#0F172A"
                    strokeWidth="2"
                  />
                  {stage >= 2 && (
                    <path
                      d="M47 26 L60 18 L73 26"
                      stroke={palette.trim}
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  )}
                  {stage >= 4 && (
                    <polygon
                      points="60,10 64,18 56,18"
                      fill="#FDE047"
                      stroke="#9A3412"
                      strokeWidth="1.5"
                    />
                  )}
                </g>
              )}
              {characterId === 'orin' && (
                <g>
                  <path
                    d="M43 34 C42 16, 78 16, 77 34 C72 22, 48 22, 43 34 Z"
                    fill={palette.cloak}
                    stroke="#0F172A"
                    strokeWidth="2"
                  />
                  {stage >= 2 && (
                    <circle
                      cx="60"
                      cy="23"
                      r="3.5"
                      fill={palette.trim}
                      stroke="#0F172A"
                      strokeWidth="1.5"
                    />
                  )}
                </g>
              )}

              {/* Expressive Eyes, Brows & Mouth driven by pose + mood + blink */}
              {effectiveEyesClosed ? (
                <>
                  <path d="M50 35 Q55 39 59 35" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" fill="none" />
                  <path d="M61 35 Q65 39 70 35" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" fill="none" />
                  <path d="M56 42 Q60 44.5 64 42" stroke="#0F172A" strokeWidth="1.7" strokeLinecap="round" fill="none" />
                  {effectiveShowZzz && (
                    <>
                      <text x="77" y="21" fill="#FDE047" stroke="#78350F" strokeWidth="0.6" fontSize="9" fontWeight="700">z</text>
                      <text x="84" y="15" fill="#FDE047" stroke="#78350F" strokeWidth="0.6" fontSize="11" fontWeight="700">Z</text>
                    </>
                  )}
                </>
              ) : blink ? (
                <>
                  <path d="M51 35 Q55 37 58 35" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M62 35 Q65 37 69 35" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
                </>
              ) : mood === 'shocked' ? (
                <>
                  {/* Wide startled eyes + contracted pupils + arched brows + gasping mouth + shock burst */}
                  <path d="M49 27.5 Q54.5 23 59 27.5" stroke="#0F172A" strokeWidth="2.1" strokeLinecap="round" fill="none" />
                  <path d="M61 27.5 Q65.5 23 71 27.5" stroke="#0F172A" strokeWidth="2.1" strokeLinecap="round" fill="none" />
                  <circle cx="54.5" cy="34.5" r="4.1" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.3" />
                  <circle cx="65.5" cy="34.5" r="4.1" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.3" />
                  <circle cx="55.3" cy="34.5" r="1.4" fill="#0F172A" />
                  <circle cx="66.3" cy="34.5" r="1.4" fill="#0F172A" />
                  <ellipse cx="60" cy="43" rx="3.4" ry="4.2" fill="#7F1D1D" stroke="#0F172A" strokeWidth="1.5" />
                  <path d="M80 18 L88 12 M82 24 L91 23 M76 12 L81 5" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M36 22 C34 26, 33 28, 33 30 A3 3 0 1 0 39 30 C39 28, 38 26, 36 22 Z" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.1" />
                </>
              ) : mood === 'alert' ? (
                <>
                  {/* Widened alert eyes + raised tense brows + crisp ! cue */}
                  <path d="M49.5 28.5 Q54.5 26 58.5 29" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" fill="none" />
                  <path d="M61.5 29 Q65.5 26 70.5 28.5" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" fill="none" />
                  <circle cx="54.5" cy="34.5" r="3.4" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.2" />
                  <circle cx="65.5" cy="34.5" r="3.4" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.2" />
                  <circle cx="55.2" cy="34.5" r="1.7" fill="#0F172A" />
                  <circle cx="66.2" cy="34.5" r="1.7" fill="#0F172A" />
                  <ellipse cx="60" cy="42.5" rx="2.3" ry="1.7" fill="#7F1D1D" stroke="#0F172A" strokeWidth="1.1" />
                  <path d="M82 10 V18" stroke="#F59E0B" strokeWidth="2.8" strokeLinecap="round" />
                  <circle cx="82" cy="22" r="1.6" fill="#F59E0B" />
                </>
              ) : pose === 'hiding' ? (
                <>
                  <path d="M50 31 L58 33" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
                  <path d="M70 31 L62 33" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
                  <circle cx="55" cy="35.5" r="2.3" fill="#0F172A" />
                  <circle cx="65" cy="35.5" r="2.3" fill="#0F172A" />
                  <circle cx="56" cy="34.8" r="0.9" fill="#FFFFFF" />
                  <circle cx="66" cy="34.8" r="0.9" fill="#FFFFFF" />
                  <path d="M80 20 C82 24, 83 26, 83 28 A2.8 2.8 0 1 1 77.4 28 C77.4 26, 78.4 24, 80 20 Z" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.1" />
                </>
              ) : mood === 'pain' || mood === 'defeated' ? (
                <>
                  <path d="M51 32 L57 35 L51 38" stroke="#0F172A" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M69 32 L63 35 L69 38" stroke="#0F172A" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
                  <ellipse cx="60" cy="43" rx="3.4" ry="2.6" fill="#7F1D1D" stroke="#0F172A" strokeWidth="1.4" />
                  <path d="M80 20 C82 24, 83 26, 83 28 A3 3 0 1 1 77 28 C77 26, 78 24, 80 20 Z" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.1" />
                </>
              ) : mood === 'determined' || mood === 'focused' ? (
                <>
                  <path d="M50 30 L58 33" stroke="#0F172A" strokeWidth="2.1" strokeLinecap="round" />
                  <path d="M70 30 L62 33" stroke="#0F172A" strokeWidth="2.1" strokeLinecap="round" />
                  <circle cx="55" cy="35.5" r="2.3" fill="#0F172A" />
                  <circle cx="65" cy="35.5" r="2.3" fill="#0F172A" />
                  <circle cx="56" cy="34.8" r="0.9" fill="#FFFFFF" />
                  <circle cx="66" cy="34.8" r="0.9" fill="#FFFFFF" />
                  <path d={mood === 'determined' ? 'M56 42.5 Q60 40 64 42.5' : 'M56 42 H64'} stroke="#0F172A" strokeWidth="1.8" strokeLinecap="round" />
                </>
              ) : mood === 'triumphant' ? (
                <>
                  <circle cx="55" cy="34.5" r="2.3" fill="#0F172A" />
                  <circle cx="65" cy="34.5" r="2.3" fill="#0F172A" />
                  <circle cx="55.8" cy="33.8" r="0.9" fill="#FFFFFF" />
                  <circle cx="65.8" cy="33.8" r="0.9" fill="#FFFFFF" />
                  <path d="M55 41.5 Q60 45.5 65 41.5" stroke="#0F172A" strokeWidth="1.9" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <circle cx="55" cy="35" r="2.2" fill="#0F172A" />
                  <circle cx="65" cy="35" r="2.2" fill="#0F172A" />
                  <circle cx="55.7" cy="34.3" r="0.8" fill="#FFFFFF" />
                  <circle cx="65.7" cy="34.3" r="0.8" fill="#FFFFFF" />
                  {mood === 'exhausted' && (
                    <>
                      <ellipse cx="60" cy="42.5" rx="2.5" ry="1.8" fill="#7F1D1D" />
                      <path d="M80 22 C82 25, 83 27, 83 29 A2.5 2.5 0 1 1 78 29 C78 27, 79 25, 80 22 Z" fill="#38BDF8" />
                    </>
                  )}
                </>
              )}
            </g>

            {/* Left Arm: bow draw pull / two-hand staff grip / arcane casting hand / jump swing / shock raise */}
            <path
              d={`M${42 + seatBackShiftX} ${54 + bendHipDrop} L${leftHandX} ${leftHandY}`}
              stroke={palette.skin}
              strokeWidth="6"
              strokeLinecap="round"
            />
            {isFreeCast && (
              <circle
                cx={leftHandX}
                cy={leftHandY}
                r={3.5 + freeHandCastProgress * 2.5}
                fill={weapon?.cinematicColor ?? palette.aura}
                opacity={0.7}
              />
            )}
            {isUnarmedBattle && (
              <circle
                cx={leftHandX}
                cy={leftHandY}
                r="4.5"
                fill={palette.skin}
                stroke="#0F172A"
                strokeWidth="1.5"
              />
            )}

            {/* Right Weapon / Punch / Balance Arm */}
            <path
              d={`M${78 + seatBackShiftX} ${54 + bendHipDrop} L${rightHandX} ${rightHandY}`}
              stroke={palette.skin}
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            {isUnarmedBattle && (
              <circle
                cx={rightHandX}
                cy={rightHandY}
                r="5"
                fill={palette.skin}
                stroke="#0F172A"
                strokeWidth="1.6"
              />
            )}
          </g>
        </svg>

        {/* Equipped Weapon gripped visibly inside Hero's right fist (hidden when stowed beside campfire chair) */}
        {weapon && !hideEquippedWeapon && (
          <HeldWeaponOverlay
            weapon={weapon}
            mountX={rightHandX / 120}
            mountY={!disablePoseCss && pose === 'hiding' ? 0.60 : rightHandY / 112}
            mountStyle="hand"
            furColor={palette.skin}
            cuffColor={palette.trim}
            pose={pose}
            weaponAngleDelta={weaponAngleDelta}
            chargeGlow={chargeGlow}
            swingArcProgress={swingArcProgress}
            bowDrawProgress={bowDrawProgress}
            bowArrowNocked={bowArrowNocked}
            thrustOffsetPx={isBowDraw ? 0 : thrustOffsetPx * 0.28}
            castGatherProgress={castGatherProgress}
            showSlashArc={showSlashArc}
            smooth={disablePoseCss}
          />
        )}
      </div>
    </div>
  );
};
