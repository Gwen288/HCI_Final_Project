import React from 'react';
import { CRYSTAL_OBSTACLE_SPRITE_IMAGES, OBSTACLE_SPRITE_IMAGES } from '../../data/gameData';
import { ObstacleChoreographyFrame } from '../../systems/obstacleChoreography';
import { ObstacleDef } from '../../types/game';
import { TransparentSprite } from '../art/TransparentSprite';

interface InteractiveObstacleActorProps {
  visualType: ObstacleDef['visualType'];
  choreo: ObstacleChoreographyFrame | null;
  widthPx: number;
  heightPx: number;
  locationIndex?: 0 | 1 | 2 | 3;
}

const DEBRIS_VECTORS = [
  { vx: -34, vy: -26, rot: -140, size: 7 },
  { vx: -20, vy: -38, rot: -95, size: 5 },
  { vx: -42, vy: -12, rot: -175, size: 6 },
  { vx: 22, vy: -36, rot: 110, size: 6 },
  { vx: 38, vy: -24, rot: 155, size: 7 },
  { vx: 44, vy: -10, rot: 190, size: 5 },
  { vx: -8, vy: -42, rot: -60, size: 5 },
  { vx: 12, vy: -30, rot: 85, size: 4 },
];

export const InteractiveObstacleActor: React.FC<InteractiveObstacleActorProps> = ({
  visualType,
  choreo,
  widthPx,
  heightPx,
  locationIndex = 0,
}) => {
  const isCrystalRealm = locationIndex === 1;
  const isVine = visualType === 'briar';
  const isRock = visualType === 'barrier' || visualType === 'hole';

  const spriteSet = isCrystalRealm ? CRYSTAL_OBSTACLE_SPRITE_IMAGES : OBSTACLE_SPRITE_IMAGES;
  const src = isVine
    ? spriteSet.vine
    : isRock
    ? spriteSet.rock
    : spriteSet.log;

  const alt = isCrystalRealm
    ? isVine
      ? 'Icy Crystal Spire Barrier'
      : isRock
      ? 'Crystal Boulder Cluster'
      : 'Crystal-Covered Fallen Formation'
    : isVine
    ? 'Thorny Crystal Vine Barrier'
    : isRock
    ? 'Mossy Rock Barrier'
    : 'Fallen Mossy Tree Log';

  const shakePx = choreo?.shakePx ?? 0;
  const swayDeg = choreo?.swayDeg ?? 0;
  const crackOpacity = choreo?.crackOpacity ?? 0;
  const splitProgress = choreo?.splitProgress ?? 0;
  const obstacleOpacity = choreo?.obstacleOpacity ?? 1;
  const barrierGlow = choreo?.barrierGlow ?? 0;
  const impactActive = choreo?.impactActive ?? false;
  const kind = choreo?.kind;

  const debrisColor = isCrystalRealm
    ? '#38BDF8'
    : kind === 'magic_shatter_barrier'
    ? '#38BDF8'
    : kind === 'smash_stone' || kind === 'jump_over_boulder'
    ? '#78716C'
    : '#92400E';
  const debrisStroke = isCrystalRealm
    ? '#E0F2FE'
    : kind === 'magic_shatter_barrier'
    ? '#E0F2FE'
    : kind === 'smash_stone'
    ? '#D6D3D1'
    : '#451A03';

  const isSplitting = splitProgress > 0.01 && !choreo?.staysIntactBehind;
  const leftTx = -splitProgress * widthPx * 0.36;
  const rightTx = splitProgress * widthPx * 0.38;
  const dropY = splitProgress * splitProgress * heightPx * 0.24;
  const showThornLeaves = kind === 'jump_over_thorn' && Math.abs(swayDeg) > 0.4;

  return (
    <div
      className="relative flex items-end justify-center pointer-events-none"
      style={{
        width: `${widthPx}px`,
        height: `${heightPx}px`,
      }}
    >
      {/* Ground Contact Shadow */}
      <div
        aria-hidden="true"
        className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[88%] h-3 rounded-full bg-black/45 blur-[3px]"
        style={{ opacity: Math.max(0.12, obstacleOpacity * (1 - splitProgress * 0.55)) }}
      />

      {/* Arcane Barrier Aura & Ripples (for magical crystal barriers) */}
      {barrierGlow > 0.05 && obstacleOpacity > 0.05 && (
        <div
          aria-hidden="true"
          className="absolute inset-1 rounded-2xl border-2 border-cyan-300/80 shadow-[0_0_20px_rgba(56,189,248,0.65)] pointer-events-none"
          style={{
            opacity: barrierGlow * obstacleOpacity,
            transform: `scale(${1 + (1 - obstacleOpacity) * 0.14})`,
          }}
        />
      )}

      {/* Intact or Pre-Split Obstacle */}
      {!isSplitting ? (
        <div
          className="relative w-full h-full"
          style={{
            opacity: obstacleOpacity,
            transform: `translate3d(${shakePx}px, 0, 0) rotate(${swayDeg}deg)`,
            transformOrigin: 'bottom center',
          }}
        >
          <TransparentSprite
            src={src}
            alt={alt}
            clearInnerWhite={isVine}
            className="relative z-10 w-full h-full object-contain object-bottom drop-shadow-[0_4px_6px_rgba(15,23,42,0.32)]"
          />

          {/* Spreading Fracture Cracks Overlay */}
          {crackOpacity > 0.02 && (
            <svg
              viewBox="0 0 120 80"
              className="absolute inset-0 z-20 w-full h-full pointer-events-none"
              style={{ opacity: crackOpacity }}
              aria-hidden="true"
            >
              <path
                d="M60 12 L55 30 L64 44 L54 60 L61 74"
                stroke={kind === 'magic_shatter_barrier' ? '#E0F2FE' : '#1C1917'}
                strokeWidth="3.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <path
                d="M55 30 L40 36 M64 44 L81 39 M54 60 L41 66"
                stroke={kind === 'magic_shatter_barrier' ? '#38BDF8' : '#292524'}
                strokeWidth="2.4"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          )}

          {/* Swaying Thorn Leaf Particles when hero vaults overhead */}
          {showThornLeaves && (
            <svg
              viewBox="0 0 120 80"
              className="absolute inset-0 z-20 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <ellipse cx="28" cy="24" rx="4" ry="2" fill="#4ADE80" transform="rotate(-24 28 24)" />
              <ellipse cx="92" cy="20" rx="3.8" ry="1.8" fill="#86EFAC" transform="rotate(28 92 20)" />
              <ellipse cx="64" cy="14" rx="3.2" ry="1.6" fill="#22C55E" transform="rotate(14 64 14)" />
            </svg>
          )}
        </div>
      ) : (
        /* Physically Split Left & Right Halves Separating Aside */
        <div className="relative w-full h-full" style={{ opacity: obstacleOpacity }}>
          <div
            className="absolute inset-0"
            style={{
              clipPath: 'polygon(0 0, 52% 0, 46% 100%, 0 100%)',
              transform: `translate3d(${leftTx}px, ${dropY}px, 0) rotate(${-splitProgress * 30}deg)`,
              transformOrigin: '45% 80%',
            }}
          >
            <TransparentSprite
              src={src}
              alt=""
              clearInnerWhite={isVine}
              className="w-full h-full object-contain object-bottom"
            />
          </div>
          <div
            className="absolute inset-0"
            style={{
              clipPath: 'polygon(52% 0, 100% 0, 100% 100%, 46% 100%)',
              transform: `translate3d(${rightTx}px, ${dropY * 1.05}px, 0) rotate(${splitProgress * 32}deg)`,
              transformOrigin: '55% 80%',
            }}
          >
            <TransparentSprite
              src={src}
              alt=""
              clearInnerWhite={isVine}
              className="w-full h-full object-contain object-bottom"
            />
          </div>
        </div>
      )}

      {/* Contact Impact Spark Ring */}
      {impactActive && (
        <div
          aria-hidden="true"
          className="absolute left-[46%] top-[44%] -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none"
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-200/35 animate-[impactRing_0.34s_ease-out]" />
          <svg
            viewBox="0 0 40 40"
            className="absolute inset-0 w-12 h-12 animate-[sparkBurst_0.36s_ease-out]"
          >
            <polygon
              points="20,2 24,15 38,20 24,25 20,38 16,25 2,20 16,15"
              fill={kind === 'magic_shatter_barrier' ? '#7DD3FC' : '#FDE047'}
            />
          </svg>
        </div>
      )}

      {/* Flying Wood Splinters / Stone Chips / Crystal Shards */}
      {splitProgress > 0.02 && !choreo?.staysIntactBehind && (
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-[52%] z-30 pointer-events-none"
          style={{ opacity: Math.max(0, 1 - splitProgress * 0.82) }}
        >
          {DEBRIS_VECTORS.map((d, idx) => {
            const x = d.vx * splitProgress;
            const y = d.vy * splitProgress + splitProgress * splitProgress * 34;
            const isWood = kind === 'strike_break_log' || kind === 'strike_break_wood_barrier';
            return (
              <div
                key={idx}
                className="absolute rounded-[2px]"
                style={{
                  width: `${isWood ? d.size + 3 : d.size}px`,
                  height: `${isWood ? Math.max(2, d.size - 3) : Math.max(3, d.size - 1)}px`,
                  backgroundColor: debrisColor,
                  border: `1px solid ${debrisStroke}`,
                  transform: `translate3d(${x}px, ${y}px, 0) rotate(${d.rot * splitProgress}deg)`,
                }}
              />
            );
          })}
          {/* Rising Ground Dust Cloud */}
          <div
            className="absolute -left-5 top-2 w-10 h-4 rounded-full bg-amber-100/70 blur-[2px]"
            style={{
              transform: `scale(${0.7 + splitProgress * 1.1})`,
              opacity: Math.max(0, 0.85 - splitProgress),
            }}
          />
        </div>
      )}
    </div>
  );
};
