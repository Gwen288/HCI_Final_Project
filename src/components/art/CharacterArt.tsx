import React from 'react';
import {
  CHARACTER_STAGE_IMAGES,
  KAELEN_STAGE_IMAGES,
  getWeaponById,
} from '../../data/gameData';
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
  const companionSrc =
    characterId === 'lyra' || characterId === 'orin'
      ? CHARACTER_STAGE_IMAGES[characterId][stage]
      : '';
  const companionProcessed = useProcessedSprite(companionSrc);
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
        data-eyes-closed={effectiveEyesClosed ? 'true' : 'false'}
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
          {/* Visible closed-eye overlay during rest/sleep (smoothly fades in/out) */}
          <svg
            viewBox="0 0 36 24"
            aria-hidden="true"
            className={`absolute top-[22%] right-[14%] w-7 h-5 z-30 pointer-events-none transition-opacity duration-300 ${
              effectiveEyesClosed ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <ellipse cx="10" cy="12" rx="5.8" ry="4" fill="#E7D8C3" opacity="0.88" />
            <ellipse cx="26" cy="12" rx="5.8" ry="4" fill="#E7D8C3" opacity="0.88" />
            <path d="M4 12 Q10 17 16 12" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <path d="M20 12 Q26 17 32 12" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </svg>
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

  const cBounds = companionProcessed?.bounds;
  const isFlame = characterId === 'lyra';
  const defaultAspect = isFlame ? 0.62 : 0.94;
  const companionAspect =
    cBounds && cBounds.height > 0 ? cBounds.width / cBounds.height : defaultAspect;
  const isCompanionWalking =
    disablePoseCss && (pose === 'travel' || Math.abs(stridePhase) > 0.02);
  const companionSeated = disablePoseCss ? Math.max(0, Math.min(1, seatedRatio)) : 0;
  const isCompanionSeated = companionSeated > 0.02;
  const compCycleTheta =
    walkCycleRad !== undefined && isCompanionWalking
      ? walkCycleRad
      : Math.asin(Math.max(-1, Math.min(1, stridePhase)));
  const compAmp = isCompanionWalking
    ? walkAmplitude !== undefined
      ? Math.max(0, Math.min(1, walkAmplitude))
      : Math.min(1, Math.max(Math.abs(stridePhase), pose === 'travel' ? 1 : 0))
    : 0;
  const compLeftSin = isCompanionWalking ? Math.sin(compCycleTheta) * compAmp : 0;
  const compLeftCos = isCompanionWalking ? Math.cos(compCycleTheta) * compAmp : 0;
  const compStepLeftY = isCompanionWalking ? Math.max(0, compLeftCos) * (isStairs ? 4.5 : 3) : 0;
  const compStepRightY = isCompanionWalking ? Math.max(0, -compLeftCos) * (isStairs ? 4.5 : 3) : 0;
  const compBobPx = 0; // Grounded at bottom-0: legs alternate via KaelenWalkRig with 0% container hopping
  const compSeatScaleX = isCompanionSeated ? 1 + companionSeated * 0.05 : 1;
  const compSeatScaleY = isCompanionSeated ? 1 - companionSeated * 0.12 : 1;

  const compMountX = isFlame ? 0.72 : 0.56;
  const compMountY = isFlame ? 0.56 : 0.52;
  const compStrapX = isFlame ? 0.44 : 0.48;
  const compStrapY = isFlame ? 0.42 : 0.44;
  const compMountStyle = isFlame ? 'hand' : 'harness';
  const compFurColor = isFlame ? '#7C2D12' : '#E2E8F0';
  const compCuffColor = isFlame ? '#D97706' : '#38BDF8';

  return (
    <div
      data-character-sprite={characterId}
      data-character-stage={stage}
      data-eyes-closed={effectiveEyesClosed ? 'true' : 'false'}
      className={`relative inline-flex items-end justify-center transition-all duration-300 ${animClass} ${
        invisible ? 'opacity-65' : 'opacity-100'
      } ${className}`}
    >
      {/* Ground Contact Shadow */}
      {scenic && !disablePoseCss && (
        <div
          aria-hidden="true"
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[78%] h-3 rounded-full bg-black/45 blur-[3px] pointer-events-none"
        />
      )}

      {/* Alternating footfall contact shadows synced to stride */}
      {isCompanionWalking && !isCompanionSeated && (
        <div
          aria-hidden="true"
          className="absolute -bottom-0.5 inset-x-[18%] h-2.5 flex items-center justify-between pointer-events-none z-0"
        >
          <span
            className="w-4 h-1.5 rounded-full bg-black/45 blur-[1.5px]"
            style={{
              transform: `translate(${(-compLeftSin * 4).toFixed(1)}px, ${(-compStepLeftY * 0.35).toFixed(1)}px) scale(${
                compLeftCos <= 0 ? 1.15 : 0.72
              })`,
              opacity: compLeftCos <= 0 ? 0.65 : 0.25,
            }}
          />
          <span
            className="w-4 h-1.5 rounded-full bg-black/45 blur-[1.5px]"
            style={{
              transform: `translate(${(compLeftSin * 4).toFixed(1)}px, ${(-compStepRightY * 0.35).toFixed(1)}px) scale(${
                compLeftCos >= 0 ? 1.15 : 0.72
              })`,
              opacity: compLeftCos >= 0 ? 0.65 : 0.25,
            }}
          />
        </div>
      )}

      {/* Outer facing flip wrapper */}
      <div
        className={`relative h-full max-w-full ${facing === 'left' ? '-scale-x-100' : ''}`}
        style={{ aspectRatio: `${companionAspect}` }}
      >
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
            transform: isCompanionSeated
              ? `scale(${compSeatScaleX.toFixed(3)}, ${compSeatScaleY.toFixed(3)})`
              : compBobPx !== 0
              ? `translateY(${-compBobPx}px)`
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

          {mood === 'shocked' && pose !== 'sleeping' && (
            <svg viewBox="0 0 44 44" aria-hidden="true" className="absolute -top-4 -right-2 w-10 h-10 z-30 pointer-events-none overflow-visible">
              <path d="M6 18 L14 14 M8 8 L17 12 M18 2 L21 10" stroke="#FDE047" strokeWidth="3" strokeLinecap="round" />
              <circle cx="29" cy="14" r="9.5" fill="#FFFBEB" stroke="#DC2626" strokeWidth="2.2" />
              <path d="M26.5 8.5 V15 M31.5 8.5 V15" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="26.5" cy="18.2" r="1.3" fill="#DC2626" />
              <circle cx="31.5" cy="18.2" r="1.3" fill="#DC2626" />
            </svg>
          )}
          {mood === 'alert' && pose !== 'sleeping' && (
            <svg viewBox="0 0 36 36" aria-hidden="true" className="absolute -top-3 right-0 w-8 h-8 z-30 pointer-events-none">
              <circle cx="20" cy="15" r="9" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
              <path d="M20 9.5 V16" stroke="#B45309" strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="20" cy="19.5" r="1.5" fill="#B45309" />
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
          {/* Visible closed-eye overlay during rest/sleep (smoothly fades in/out) */}
          <svg
            viewBox="0 0 36 20"
            aria-hidden="true"
            className={`absolute z-30 pointer-events-none transition-opacity duration-300 ${
              isFlame
                ? 'top-[11%] left-[44%] w-6 h-3.5'
                : 'top-[21%] right-[12%] w-7 h-4'
            } ${effectiveEyesClosed ? 'opacity-100' : 'opacity-0'}`}
          >
            <ellipse
              cx="10"
              cy="10"
              rx="6.5"
              ry="4.2"
              fill={isFlame ? '#C68652' : '#F1F5F9'}
              opacity="0.92"
            />
            <ellipse
              cx="26"
              cy="10"
              rx="6.5"
              ry="4.2"
              fill={isFlame ? '#C68652' : '#F1F5F9'}
              opacity="0.92"
            />
            <path d="M4.5 10 Q10 15 15.5 10" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <path d="M20.5 10 Q26 15 31.5 10" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </svg>

          <KaelenWalkRig
            characterId={characterId}
            src={companionSrc}
            stage={stage}
            alt={`${isFlame ? 'Flame Guardian' : 'Frost Guardian'} Stage ${stage}`}
            walkCycleRad={walkCycleRad}
            stridePhase={
              walkAmplitude !== undefined && isCompanionWalking
                ? Math.sin(compCycleTheta) * walkAmplitude
                : stridePhase
            }
            isWalking={isCompanionWalking}
            isStairs={isStairs}
            kneeBend={disablePoseCss ? kneeBend : 0}
            seatedRatio={companionSeated}
            reclineDeg={reclineDeg}
            breathOffsetPx={breathOffsetPx}
          >
            {weapon && !hideEquippedWeapon && (
              <HeldWeaponOverlay
                weapon={weapon}
                mountX={compMountX}
                mountY={compMountY}
                strapX={compStrapX}
                strapY={compStrapY}
                mountStyle={compMountStyle}
                furColor={compFurColor}
                cuffColor={compCuffColor}
                clawed={!isFlame}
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
          </KaelenWalkRig>
        </div>
      </div>
    </div>
  );
};
