import React from 'react';
import {
  CAMP_PROP_IMAGES,
  CHEST_SPRITE_IMAGES,
  ENEMY_SPRITE_IMAGES,
  HIDING_COVER_IMAGES,
  LOCATIONS,
  OBSTACLE_SPRITE_IMAGES,
  STATUS_ICON_IMAGES,
  resolveEnemySpriteKey,
} from '../../data/gameData';
import { ChestOpeningFrame } from '../../systems/chestChoreography';
import type { EnemyEntranceFrame } from '../../systems/enemyEncounterChoreography';
import { EnemyAlertState, HidingCoverType } from '../../systems/hidingChoreography';
import { ObstacleDef, TravelPace, WeaponDef } from '../../types/game';
import { TransparentSprite } from './TransparentSprite';

interface EnvironmentBackdropProps {
  locationIndex: 0 | 1 | 2 | 3;
  imageSrc?: string;
  traveling?: boolean;
  pace?: TravelPace;
}

export const EnvironmentBackdrop: React.FC<EnvironmentBackdropProps> = ({
  locationIndex,
  imageSrc,
  traveling = false,
  pace = 'walking',
}) => {
  const loc = LOCATIONS[locationIndex];
  const driftDuration =
    pace === 'sprinting'
      ? '4.5s'
      : pace === 'jogging'
      ? '7s'
      : pace === 'brisk'
      ? '10s'
      : '14s';

  const objectPosition =
    locationIndex === 0
      ? 'center 84%'
      : locationIndex === 1
      ? '62% 88%'
      : locationIndex === 2
      ? 'center 84%'
      : '14% 90%';

  const moteColor =
    locationIndex === 0
      ? '#FEF08A'
      : locationIndex === 1
      ? '#67E8F9'
      : locationIndex === 2
      ? '#FDBA74'
      : '#E0E7FF';

  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none select-none"
      style={{ backgroundColor: loc.groundColor }}
    >
      <div
        className="w-full h-full"
        style={{
          transform:
            locationIndex === 3
              ? 'scale(1.36)'
              : locationIndex === 1
              ? 'scale(1.1)'
              : 'scale(1.02)',
          transformOrigin:
            locationIndex === 3
              ? '6% 92%'
              : locationIndex === 1
              ? '65% 90%'
              : 'center center',
        }}
      >
        <img
          src={imageSrc ?? loc.imageSrc}
          alt={loc.name}
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full object-cover"
          style={{
            objectPosition,
            animation: traveling
              ? `scenicDrift ${driftDuration} ease-in-out infinite alternate`
              : undefined,
          }}
        />
      </div>

      {/* Subtle ambient trail particles */}
      <svg
        viewBox="0 0 400 220"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full opacity-75"
        aria-hidden="true"
      >
        <circle cx="65" cy="95" r="2" fill={moteColor} className="animate-[floatGentle_3.2s_ease-in-out_infinite]" />
        <circle cx="155" cy="65" r="1.8" fill={moteColor} className="animate-[floatGentle_4.1s_ease-in-out_infinite]" />
        <circle cx="245" cy="110" r="2.2" fill={moteColor} className="animate-[floatGentle_3.6s_ease-in-out_infinite]" />
        <circle cx="330" cy="78" r="1.7" fill={moteColor} className="animate-[floatGentle_4.5s_ease-in-out_infinite]" />
      </svg>

      {/* Soft top & bottom grounding scrim so HUD text and feet sit crisply */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(10,16,14,0.22) 0%, rgba(10,16,14,0.0) 36%, rgba(10,16,14,0.04) 72%, rgba(10,16,14,0.36) 100%)',
        }}
      />
    </div>
  );
};

interface EnemyArtProps {
  visualType: string;
  pose?: 'idle' | 'attack' | 'hit';
  facing?: 'right' | 'left';
  stridePhase?: number;
  leanDeg?: number;
  headYawDeg?: number;
  alertState?: EnemyAlertState;
  disableCssAnim?: boolean;
  entranceFrame?: EnemyEntranceFrame;
  hideShadow?: boolean;
  className?: string;
}

/**
 * Articulated flying-to-landing rig for winged enemies (`owl`, `flame_drake`):
 * drives real upstroke/downstroke wingbeats, braking flare, leg/talon extension,
 * touchdown compression, and smooth wing folding into the grounded sprite.
 */
const FlyingCreatureRig: React.FC<{
  species: 'owl' | 'flame_drake';
  facing: 'left' | 'right';
  frame: EnemyEntranceFrame;
  opacity: number;
}> = ({ species, facing, frame, opacity }) => {
  const beatRad = frame.wingBeatRad ?? 0;
  const amp = frame.wingAmplitude ?? 0.9;
  const fold = frame.wingFoldProgress ?? 0;
  const legExt = frame.legExtension ?? 0.2;
  const headTurn = frame.headTurnDeg ?? 0;
  const isDrake = species === 'flame_drake';

  // Sinusoidal wing flap (-1 = full downstroke, +1 = full upstroke) attenuated as wings fold
  const flapSin = Math.sin(beatRad) * amp * (1 - fold * 0.85);
  const spread = 1 - fold * 0.78;
  const wingTipY = 44 - flapSin * 30 * spread + fold * 22;
  const wingMidY = 42 - flapSin * 18 * spread + fold * 12;
  const backWingTipY = 42 - flapSin * 26 * spread + fold * 20;
  const wingTipX = 96 - fold * 28;
  const backWingTipX = 88 - fold * 26;

  // Legs tuck backward in flight and extend down toward the trail surface on approach
  const legAngleDeg = (1 - legExt) * -42;
  const legReach = 10 + legExt * 14;

  const palette = isDrake
    ? {
        bodyMain: '#7F1D1D',
        bodyBelly: '#DC2626',
        spine: '#F59E0B',
        wingOuter: '#450A0A',
        wingMembrane: '#B91C1C',
        wingTrim: '#F97316',
        eye: '#FDE047',
        beakOrSnout: '#F59E0B',
        talon: '#FCD34D',
      }
    : {
        bodyMain: '#6B4C35',
        bodyBelly: '#E7D8C3',
        spine: '#475569',
        wingOuter: '#4B3626',
        wingMembrane: '#8C6849',
        wingTrim: '#C7B299',
        eye: '#FBBF24',
        beakOrSnout: '#D97706',
        talon: '#D97706',
      };

  return (
    <svg
      viewBox="0 0 120 120"
      className={`w-full h-full overflow-visible ${facing === 'right' ? '-scale-x-100' : ''}`}
      style={{ opacity }}
      aria-hidden="true"
    >
      {/* Far wing (behind torso) */}
      <g style={{ transformOrigin: '58px 54px' }}>
        <path
          d={`M 58 54 Q ${(58 + backWingTipX) * 0.5} ${wingMidY - 4} ${backWingTipX} ${backWingTipY} L ${
            backWingTipX - 10
          } ${backWingTipY + 12} Q 68 62 56 64 Z`}
          fill={palette.wingOuter}
          stroke={palette.wingTrim}
          strokeWidth="1.2"
          opacity="0.92"
        />
      </g>

      {/* Tail feathers / drake tail */}
      {isDrake ? (
        <path
          d="M 66 72 Q 92 78 104 68 Q 92 84 68 80 Z"
          fill={palette.bodyMain}
          stroke={palette.spine}
          strokeWidth="1.2"
        />
      ) : (
        <path
          d="M 68 74 L 92 84 L 86 90 L 64 80 Z"
          fill={palette.wingOuter}
          stroke={palette.wingTrim}
          strokeWidth="1"
        />
      )}

      {/* Articulated Legs & Talons extending for touchdown */}
      <g
        transform={`translate(52, 76) rotate(${legAngleDeg.toFixed(1)})`}
        stroke={palette.talon}
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      >
        <line x1="-4" y1="0" x2="-6" y2={legReach} />
        <path d={`M -6 ${legReach} L -12 ${legReach + 4} M -6 ${legReach} L -6 ${legReach + 5} M -6 ${legReach} L -1 ${legReach + 4}`} />
        <line x1="6" y1="0" x2="5" y2={legReach} />
        <path d={`M 5 ${legReach} L -1 ${legReach + 4} M 5 ${legReach} L 5 ${legReach + 5} M 5 ${legReach} L 10 ${legReach + 4}`} />
      </g>

      {/* Torso */}
      <ellipse cx="54" cy="64" rx="19" ry="16" fill={palette.bodyMain} />
      <ellipse cx="48" cy="67" rx="12" ry="12" fill={palette.bodyBelly} opacity="0.9" />
      {isDrake && (
        <path
          d="M 50 48 L 56 42 L 60 49 L 67 45 L 69 53"
          fill={palette.spine}
          opacity="0.9"
        />
      )}

      {/* Head with subtle post-landing look */}
      <g
        style={{
          transform: `rotate(${headTurn.toFixed(1)}deg)`,
          transformOrigin: '42px 46px',
        }}
      >
        <circle cx="40" cy="44" r={isDrake ? 11 : 12.5} fill={palette.bodyMain} />
        {!isDrake && (
          <>
            <path d="M 32 34 L 28 27 L 36 33 Z" fill={palette.wingOuter} />
            <path d="M 46 33 L 51 27 L 48 35 Z" fill={palette.wingOuter} />
            <circle cx="36" cy="43" r="4.5" fill="#FFFBEB" />
            <circle cx="35.5" cy="43" r="2.6" fill={palette.eye} />
            <circle cx="35" cy="43" r="1.2" fill="#0F172A" />
            <polygon points="27,45 33,43 32,48" fill={palette.beakOrSnout} />
          </>
        )}
        {isDrake && (
          <>
            <path d="M 42 35 L 52 26 L 47 38 Z" fill={palette.spine} />
            <path d="M 24 44 L 34 40 L 35 49 L 25 48 Z" fill={palette.bodyMain} />
            <circle cx="35" cy="42" r="2.5" fill={palette.eye} />
            <circle cx="34.5" cy="42" r="1.1" fill="#0F172A" />
          </>
        )}
      </g>

      {/* Near wing (in front of torso) */}
      <g style={{ transformOrigin: '54px 56px' }}>
        <path
          d={`M 52 56 Q ${(52 + wingTipX) * 0.5} ${wingMidY} ${wingTipX} ${wingTipY} Q ${
            wingTipX - 12
          } ${wingTipY + 18} 64 68 Q 56 66 52 56 Z`}
          fill={palette.wingMembrane}
          stroke={palette.wingTrim}
          strokeWidth="1.5"
        />
        <path
          d={`M 54 58 Q ${(54 + wingTipX) * 0.48} ${wingMidY + 5} ${wingTipX - 6} ${wingTipY + 6}`}
          fill="none"
          stroke={palette.wingTrim}
          strokeWidth="1.2"
          opacity="0.7"
        />
      </g>
    </svg>
  );
};

export const EnemyArt: React.FC<EnemyArtProps> = ({
  visualType,
  pose = 'idle',
  facing = 'left',
  stridePhase = 0,
  leanDeg = 0,
  headYawDeg = 0,
  alertState,
  disableCssAnim = false,
  entranceFrame,
  hideShadow = false,
  className = 'w-28 h-28',
}) => {
  const animClass = disableCssAnim
    ? ''
    : pose === 'attack'
    ? 'animate-[attackLungeLeft_0.46s_ease-out]'
    : pose === 'hit'
    ? 'animate-[hitRecoilRight_0.36s_ease-out]'
    : 'animate-[trailBob_2.4s_ease-in-out_infinite]';

  const spriteKey = resolveEnemySpriteKey(visualType);
  const src = ENEMY_SPRITE_IMAGES[spriteKey];

  const ENEMY_ALT_LABELS: Record<string, string> = {
    owl: 'Forest Sentinel Owl',
    guardian: 'Vine-Covered Stone Guardian',
    wolf: 'Shadow Dire Wolf',
    mushroom: 'Mushroom Fiend',
    spider: 'Rune-Marked Spider',
    vine_plant: 'Carnivorous Vine Plant',
    rune_beast: 'Crimson Rune Beast',
    crystal_scorpion: 'Crystal-Backed Scorpion',
    fiery_boar: 'Fiery-Mane Boar',
    flame_drake: 'Flame-Spined Drake',
    hooded_wraith: 'Hooded Mist Wraith',
    swamp_horror: 'Swampwood Horror',
    lavender_stag: 'Lavender Stag Spirit',
    serpent_dragon: 'Wingless Serpent Dragon',
  };
  const alt = ENEMY_ALT_LABELS[spriteKey] ?? 'Trail Guardian';

  // Mushroom and Guardian face left natively; Wolf, Owl, and all 10 Extra_Enemies PNGs face right in source artwork
  const facesRightNatively = spriteKey !== 'mushroom' && spriteKey !== 'guardian';
  const shouldFlipX = facing === 'right' ? !facesRightNatively : facesRightNatively;
  const isWingedRigActive =
    (spriteKey === 'owl' || spriteKey === 'flame_drake') &&
    Boolean(entranceFrame?.flightStage) &&
    (entranceFrame?.spriteBlend ?? 1) < 1;
  const rigOpacity = isWingedRigActive ? Math.max(0, 1 - (entranceFrame?.spriteBlend ?? 0)) : 0;
  const spriteOpacity = isWingedRigActive ? entranceFrame?.spriteBlend ?? 1 : 1;
  const stepLiftPx = isWingedRigActive ? 0 : Math.abs(stridePhase) * 4.5;
  const crouchScaleY = entranceFrame?.settleCompression
    ? 1 - entranceFrame.settleCompression * 0.1
    : 1;
  const stepTiltDeg =
    (isWingedRigActive ? 0 : stridePhase * 3.8) +
    leanDeg +
    (headYawDeg + (entranceFrame?.headTurnDeg ?? 0)) * 0.18;

  return (
    <div className={`relative inline-flex items-end justify-center ${animClass} ${className}`}>
      {/* Ground shadow & animated stepping paw/foot cues so enemy physically walks */}
      {!hideShadow && (
        <div
          aria-hidden="true"
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[78%] h-3 rounded-full bg-black/45 blur-[3px] pointer-events-none"
        />
      )}
      {!isWingedRigActive && Math.abs(stridePhase) > 0.08 && (
        <div
          aria-hidden="true"
          className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 flex items-center gap-3 pointer-events-none z-0"
        >
          <span
            className="w-3 h-1.5 rounded-full bg-slate-900/65"
            style={{ transform: `translate3d(${stridePhase * 6}px, ${-Math.max(0, stridePhase) * 2}px, 0)` }}
          />
          <span
            className="w-3 h-1.5 rounded-full bg-slate-900/65"
            style={{ transform: `translate3d(${-stridePhase * 6}px, ${-Math.max(0, -stridePhase) * 2}px, 0)` }}
          />
        </div>
      )}

      {/* Search / Suspicion / Discovery RPG Alert Cue */}
      {alertState && alertState !== 'leaving' && alertState !== 'patrol' && (
        <div
          aria-hidden="true"
          className={`absolute -top-5 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-1.5 py-0.5 rounded-full text-xs font-display font-extrabold shadow-md border ${
            alertState === 'discovered'
              ? 'bg-rose-600 text-amber-200 border-amber-200 scale-110'
              : alertState === 'suspicious'
              ? 'bg-amber-500 text-slate-950 border-amber-200'
              : 'bg-slate-900/85 text-amber-300 border-amber-400/50'
          }`}
        >
          {alertState === 'discovered' ? '!!' : alertState === 'suspicious' ? '?!' : '?'}
        </div>
      )}

      <div
        className="relative z-10 w-full h-full"
        style={{
          transform: `translate3d(0, ${-stepLiftPx}px, 0) scaleY(${crouchScaleY.toFixed(
            3
          )}) rotate(${stepTiltDeg.toFixed(2)}deg)`,
          transformOrigin: 'bottom center',
        }}
      >
        {isWingedRigActive && (spriteKey === 'owl' || spriteKey === 'flame_drake') && entranceFrame && (
          <div className="absolute inset-0 w-full h-full pointer-events-none">
            <FlyingCreatureRig
              species={spriteKey}
              facing={facing}
              frame={entranceFrame}
              opacity={rigOpacity}
            />
          </div>
        )}
        <div className="w-full h-full" style={{ opacity: spriteOpacity }}>
          <TransparentSprite
            src={src}
            alt={alt}
            className={`w-full h-full object-contain object-bottom drop-shadow-[0_3px_6px_rgba(15,23,42,0.3)] ${
              shouldFlipX ? '-scale-x-100' : ''
            }`}
          />
        </div>
      </div>
    </div>
  );
};

export const ObstacleArt: React.FC<{
  visualType: ObstacleDef['visualType'];
  cleared?: boolean;
  className?: string;
}> = ({ visualType, cleared = false, className = 'w-36 h-24 sm:w-44 sm:h-28' }) => {
  const isVine = visualType === 'briar';
  const isRock = visualType === 'barrier' || visualType === 'hole';

  const src = isVine
    ? OBSTACLE_SPRITE_IMAGES.vine
    : isRock
    ? OBSTACLE_SPRITE_IMAGES.rock
    : OBSTACLE_SPRITE_IMAGES.log;

  const alt = isVine
    ? 'Thorny Crystal Vine Barrier'
    : isRock
    ? 'Mossy Rock Barrier'
    : 'Fallen Mossy Tree Log';

  return (
    <div
      className={`relative inline-flex items-end justify-center transition-all duration-300 ${
        cleared ? 'opacity-20 scale-90 translate-y-2' : 'opacity-100'
      } ${className}`}
    >
      <div
        aria-hidden="true"
        className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[88%] h-3 rounded-full bg-black/45 blur-[3px] pointer-events-none"
      />
      <TransparentSprite
        src={src}
        alt={alt}
        clearInnerWhite={isVine}
        className="relative z-10 w-full h-full object-contain object-bottom drop-shadow-[0_4px_6px_rgba(15,23,42,0.32)]"
      />
    </div>
  );
};

export const SpecialChestArt: React.FC<{
  unlocked?: boolean;
  className?: string;
}> = ({ unlocked = false, className = 'w-24 h-24' }) => (
  <div className={`relative inline-flex items-end justify-center ${className}`}>
    <div
      aria-hidden="true"
      className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[82%] h-3 rounded-full bg-black/40 blur-[3px] pointer-events-none"
    />
    <TransparentSprite
      src={unlocked ? CHEST_SPRITE_IMAGES.unlocked : CHEST_SPRITE_IMAGES.locked}
      alt={unlocked ? 'Golden-Banded Forest Chest (Unlocked)' : 'Moss-Covered Locked Treasure Chest'}
      className="relative z-10 w-full h-full object-contain object-bottom drop-shadow-[0_3px_6px_rgba(15,23,42,0.28)]"
    />
  </div>
);

/**
 * Interactive articulated chest opening animation:
 * - Closed/locked chest unlocks with a golden seal burst
 * - Hinged wooden & brass lid visibly swings open upward
 * - Warm treasure light radiates from inside the open chest
 * - Actual WeaponDef sprite emerges, hovers, and arcs cleanly into Bag
 * - Open unlocked golden-banded chest remains intact on the trail/vault
 */
export const AnimatedOpeningChestArt: React.FC<{
  choreo: ChestOpeningFrame | null;
  rewardWeapon?: WeaponDef | null;
  className?: string;
}> = ({ choreo, rewardWeapon = null, className = 'w-24 h-24' }) => {
  if (!choreo) {
    return (
      <SpecialChestArt
        className={`${className} animate-[floatGentle_2.2s_ease-in-out_infinite]`}
      />
    );
  }

  const lidRatio = Math.min(1, Math.max(0, Math.abs(choreo.lidAngleDeg) / 74));

  return (
    <div className={`relative inline-flex items-end justify-center ${className}`}>
      {/* Grounded contact shadow */}
      <div
        aria-hidden="true"
        className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[86%] h-3 rounded-full bg-black/45 blur-[3px] pointer-events-none"
      />

      {/* Base chest (transitions smoothly into golden-banded open chest once unsealed) */}
      <div className="relative z-10 w-full h-full flex items-end justify-center">
        <TransparentSprite
          src={
            choreo.chestUnlockedVisual
              ? CHEST_SPRITE_IMAGES.unlocked
              : CHEST_SPRITE_IMAGES.locked
          }
          alt={
            choreo.chestUnlockedVisual
              ? 'Opening Relic Treasure Chest'
              : 'Unlocking Relic Treasure Chest'
          }
          className="w-full h-full object-contain object-bottom drop-shadow-[0_4px_10px_rgba(15,23,42,0.38)]"
        />

        {/* Interior Treasure Cavity Glow (visible while lid lifts open) */}
        {choreo.cavityGlow > 0.04 && (
          <div
            aria-hidden="true"
            className="absolute left-1/2 bottom-[38%] -translate-x-1/2 w-[78%] h-[46%] rounded-full blur-md pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(254,240,138,0.95) 0%, rgba(245,158,11,0.58) 52%, transparent 80%)',
              opacity: choreo.cavityGlow,
              zIndex: 15,
            }}
          />
        )}

        {/* Articulated Hinged Chest Lid lifting upward around back hinge */}
        {lidRatio > 0.02 && lidRatio < 0.98 && (
          <svg
            viewBox="0 0 100 44"
            aria-hidden="true"
            className="absolute left-1/2 bottom-[48%] w-[76%] h-[34%] pointer-events-none"
            style={{
              transform: `translateX(-50%) perspective(220px) rotateX(${Math.abs(
                choreo.lidAngleDeg
              ).toFixed(1)}deg) translateY(${(-lidRatio * 10).toFixed(1)}px)`,
              transformOrigin: '50% 85%',
              opacity: 1 - Math.max(0, lidRatio - 0.8) * 3.2,
              zIndex: 16,
            }}
          >
            <path
              d="M10 38 C10 14, 24 8, 50 8 C76 8, 90 14, 90 38 Z"
              fill="#78350F"
              stroke="#F59E0B"
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path d="M28 11 V38 M72 11 V38" stroke="#FBBF24" strokeWidth="4" />
            <rect x="44" y="25" width="12" height="11" rx="2.5" fill="#FDE047" stroke="#92400E" strokeWidth="1.6" />
          </svg>
        )}

        {/* Lock-Snap Burst Ring */}
        {choreo.unlockBurst > 0.05 && (
          <div
            aria-hidden="true"
            className="absolute left-1/2 bottom-[42%] -translate-x-1/2 rounded-full border-2 border-amber-200 pointer-events-none"
            style={{
              width: `${Math.round(28 + choreo.unlockBurst * 44)}px`,
              height: `${Math.round(28 + choreo.unlockBurst * 44)}px`,
              opacity: choreo.unlockBurst,
              boxShadow: '0 0 18px rgba(251, 191, 36, 0.9)',
              zIndex: 25,
            }}
          />
        )}

        {/* Actual Revealed Weapon Sprite Emerging -> Hovering -> Arcing to Bag */}
        {rewardWeapon && choreo.itemOpacity > 0.02 && (
          <div
            className="absolute left-1/2 bottom-[42%] pointer-events-none flex items-center justify-center"
            style={{
              width: '74%',
              height: '74%',
              opacity: choreo.itemOpacity,
              transform: `translate(calc(-50% + ${choreo.flyToBagX.toFixed(
                1
              )}px), ${(-choreo.itemRisePx + choreo.flyToBagY).toFixed(1)}px) scale(${choreo.itemScale.toFixed(
                2
              )})`,
              zIndex: 30,
            }}
          >
            <div
              aria-hidden="true"
              className="absolute inset-[-14%] rounded-full blur-md"
              style={{
                background: `radial-gradient(circle, ${rewardWeapon.cinematicColor}77 0%, rgba(254,240,138,0.45) 45%, transparent 75%)`,
              }}
            />
            <TransparentSprite
              src={rewardWeapon.imageSrc}
              alt={rewardWeapon.name}
              className="relative z-10 w-full h-full object-contain drop-shadow-[0_4px_12px_rgba(251,191,36,0.72)]"
            />
          </div>
        )}
      </div>
    </div>
  );
};

export const CharacterStateIcon: React.FC<{
  status: 'hiding' | 'sleeping';
  className?: string;
}> = ({ status, className = 'w-12 h-12' }) => (
  <div
    className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
    title={status === 'hiding' ? 'Concealed in Cover' : 'Resting / Out of Stamina'}
  >
    <TransparentSprite
      src={STATUS_ICON_IMAGES[status]}
      alt={status === 'hiding' ? 'Hiding State Icon' : 'Resting State Icon'}
      className="w-full h-full object-contain drop-shadow-[0_2px_6px_rgba(15,23,42,0.35)]"
    />
  </div>
);

export const FoliageCoverArt: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => (
  <svg viewBox="0 0 120 64" fill="none" className={className} aria-hidden="true">
    <ellipse cx="60" cy="56" rx="54" ry="8" fill="#0F172A" opacity="0.35" />
    {/* Deep forest foliage base */}
    <path
      d="M10 56 C10 34, 26 24, 42 32 C48 20, 72 20, 78 32 C94 24, 110 34, 110 56 Z"
      fill="#166534"
      stroke="#0F172A"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    {/* Layered leaf tufts matching hiding bush icon */}
    <path
      d="M22 44 C18 32, 32 24, 40 36 C46 22, 64 24, 66 36 C74 24, 92 28, 96 42 C104 42, 108 50, 102 56 L18 56 C12 50, 16 44, 22 44 Z"
      fill="#4D7C0F"
      stroke="#14532D"
      strokeWidth="2"
    />
    <path
      d="M28 48 C34 36, 46 38, 52 46 C58 34, 72 36, 76 46 C84 38, 96 40, 98 52 L24 54 Z"
      fill="#84CC16"
      opacity="0.9"
    />
    {/* Highlight leaf tips */}
    <ellipse cx="38" cy="40" rx="7" ry="3.5" transform="rotate(-18 38 40)" fill="#BEF264" opacity="0.7" />
    <ellipse cx="82" cy="41" rx="7" ry="3.5" transform="rotate(18 82 41)" fill="#BEF264" opacity="0.7" />
  </svg>
);

export const CampfireArt: React.FC<{
  className?: string;
  windAngleDeg?: number;
  nightRatio?: number;
  rainIntensity?: number;
}> = ({
  className = 'w-24 h-24',
  windAngleDeg = 6,
  nightRatio = 0.2,
  rainIntensity = 0,
}) => {
  const windShiftPx = Math.max(-8, Math.min(8, windAngleDeg * 0.45));
  const flameScale = rainIntensity > 0.4 ? 0.85 : 1;
  const glowOpacity = Math.min(0.95, 0.45 + nightRatio * 0.42);

  return (
    <div className={`relative inline-flex items-end justify-center ${className}`}>
      {/* Ground contact shadow beneath stone fire ring */}
      <div
        aria-hidden="true"
        className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-[88%] h-3 rounded-full bg-black/48 blur-[3px] pointer-events-none"
      />

      {/* Warm hearth ambient light halo (brighter at dusk/night) */}
      <div
        aria-hidden="true"
        className="absolute inset-[-18%] rounded-full blur-md pointer-events-none animate-pulse"
        style={{
          opacity: glowOpacity,
          background:
            'radial-gradient(circle at 50% 60%, rgba(251,146,60,0.44) 0%, rgba(245,158,11,0.18) 46%, transparent 74%)',
        }}
      />

      {/* Painted stone ring & split-log ember bed */}
      <TransparentSprite
        src={CAMP_PROP_IMAGES.campfire}
        alt="Stone Campfire Hearth"
        className="relative z-10 w-full h-full object-contain object-bottom drop-shadow-[0_3px_8px_rgba(15,23,42,0.4)]"
      />

      {/* Organic animated flame tongues, sparks & wind-bent smoke wisps over the ember logs */}
      <svg
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
        className="absolute inset-0 z-20 w-full h-full pointer-events-none overflow-visible"
      >
        <g
          style={{
            transform: `translate(${(windShiftPx * 0.25).toFixed(1)}px, 0) scale(${flameScale})`,
            transformOrigin: '50% 56%',
          }}
        >
          <path
            d="M50 18 C59 31, 64 41, 60 52 C57 57, 43 57, 40 52 C36 41, 41 31, 50 18 Z"
            fill="#F97316"
            opacity="0.48"
            style={{
              transformOrigin: '50px 52px',
              animation: 'campfireFlameFlicker 1.15s ease-in-out infinite',
            }}
          />
          <path
            d="M50 26 C55 35, 58 43, 55 51 C53 54, 47 54, 45 51 C42 43, 45 35, 50 26 Z"
            fill="#FDE047"
            opacity="0.62"
            style={{
              transformOrigin: '50px 51px',
              animation: 'campfireFlameFlicker 0.85s ease-in-out -0.3s infinite',
            }}
          />
          <circle
            cx={44 + windShiftPx * 0.25}
            cy="19"
            r="1.9"
            fill="#FDE047"
            className="animate-[floatGentle_1.9s_ease-in-out_infinite]"
          />
          <circle
            cx={56 + windShiftPx * 0.35}
            cy="14"
            r="1.5"
            fill="#FDBA74"
            className="animate-[floatGentle_2.4s_ease-in-out_-0.7s_infinite]"
          />
          <path
            d={`M50 16 Q${50 + windShiftPx * 0.9} 6, ${50 + windShiftPx * 1.4} -4`}
            stroke="rgba(226,232,240,0.34)"
            strokeWidth="3"
            strokeLinecap="round"
            className="animate-[floatGentle_2.8s_ease-in-out_infinite]"
          />
        </g>
      </svg>
    </div>
  );
};

/**
 * Shared exact seat anchor coordinates relative to CampfireCampsiteArt's container
 * so hero characters (Kaelen, Lyra, Orin) sit precisely ON the quilted seat cushion facing left.
 */
export const CAMPFIRE_CHAIR_ANCHOR = {
  seatCenterXRatio: 0.65,
  seatSurfaceHeightRatio: 0.31,
} as const;

/**
 * Handcrafted carved oak woodland lounge chair with quilted forest-green cushion & weapon-rest peg.
 */
export const RestingChairArt: React.FC<{ className?: string }> = ({
  className = 'w-28 h-28',
}) => (
  <div className={`relative inline-flex items-end justify-center ${className}`}>
    <div
      aria-hidden="true"
      className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-[82%] h-3 rounded-full bg-black/45 blur-[3px] pointer-events-none"
    />
    <TransparentSprite
      src={CAMP_PROP_IMAGES.chair}
      alt="Woodland Camp Chair"
      clearInnerWhite={true}
      className="relative z-10 w-full h-full object-contain object-bottom drop-shadow-[0_4px_8px_rgba(15,23,42,0.38)]"
    />
  </div>
);

export const CampfireCampsiteArt: React.FC<{
  stowedWeapon?: WeaponDef | null;
  weaponStowedAtChair?: boolean;
  windAngleDeg?: number;
  nightRatio?: number;
  rainIntensity?: number;
  className?: string;
}> = ({
  stowedWeapon = null,
  weaponStowedAtChair = false,
  windAngleDeg = 6,
  nightRatio = 0.2,
  rainIntensity = 0,
  className = 'w-full h-full',
}) => (
  <div className={`relative w-full h-full ${className}`}>
    {/* Stone-ring campfire positioned forward-left to cast warm light onto resting hero */}
    <div className="absolute left-[2%] bottom-[2%] w-[45%] h-[76%] z-10">
      <CampfireArt
        windAngleDeg={windAngleDeg}
        nightRatio={nightRatio}
        rainIntensity={rainIntensity}
        className="w-full h-full"
      />
    </div>

    {/* Handcrafted oak camp armchair positioned at right facing left toward campfire */}
    <div className="absolute right-[5%] bottom-0 w-[55%] h-[92%] z-10">
      <RestingChairArt className="w-full h-full" />
    </div>

    {/* Stowed equipped weapon visibly leaned onto the chair's side wooden weapon-rest peg */}
    {stowedWeapon && weaponStowedAtChair && (
      <div
        className="absolute right-[0%] bottom-[14%] w-[24%] h-[62%] z-20 pointer-events-none transition-all duration-300"
        style={{
          transform: 'rotate(13deg)',
          transformOrigin: 'bottom center',
        }}
      >
        <TransparentSprite
          src={stowedWeapon.imageSrc}
          alt={`${stowedWeapon.name} resting by camp chair`}
          className="w-full h-full object-contain drop-shadow-[0_2px_5px_rgba(15,23,42,0.45)]"
        />
      </div>
    )}
  </div>
);

export const HidingCoverArt: React.FC<{
  coverType: HidingCoverType;
  locationIndex?: 0 | 1 | 2 | 3;
  className?: string;
}> = ({ coverType, locationIndex, className = 'w-full h-full' }) => {
  const spriteSrc =
    coverType === 'cavern_outcrop' || (coverType === 'bush' && locationIndex === 1) || locationIndex === 1
      ? HIDING_COVER_IMAGES.cavern_outcrop
      : coverType === 'sandstone_ruin' || (coverType === 'ruined_wall' && locationIndex === 2) || locationIndex === 2
      ? HIDING_COVER_IMAGES.sandstone_ruin
      : coverType === 'celestial_ruin' || (coverType === 'ruined_wall' && locationIndex === 3) || locationIndex === 3
      ? HIDING_COVER_IMAGES.celestial_ruin
      : coverType === 'ruined_wall'
      ? HIDING_COVER_IMAGES.sandstone_ruin
      : coverType === 'bush'
      ? HIDING_COVER_IMAGES.cavern_outcrop
      : HIDING_COVER_IMAGES.boulder;

  const altText =
    spriteSrc === HIDING_COVER_IMAGES.cavern_outcrop
      ? 'Crystal Cavern Outcrop Cover'
      : spriteSrc === HIDING_COVER_IMAGES.sandstone_ruin
      ? 'Weathered Sandstone Ruin Cover'
      : spriteSrc === HIDING_COVER_IMAGES.celestial_ruin
      ? 'Celestial Stone Parapet Cover'
      : 'Mossy Boulder Cover';

  return (
    <div className={`relative inline-flex items-end justify-center ${className}`}>
      <div
        aria-hidden="true"
        className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[90%] h-3 rounded-full bg-black/48 blur-[3px] pointer-events-none"
      />
      <TransparentSprite
        src={spriteSrc}
        alt={altText}
        className="relative z-10 w-full h-full object-contain object-bottom drop-shadow-[0_4px_8px_rgba(15,23,42,0.42)]"
      />
    </div>
  );
};
