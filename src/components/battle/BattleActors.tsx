import React from 'react';
import { ENEMY_SPRITE_IMAGES, resolveEnemySpriteKey } from '../../data/gameData';
import { BattleFrameState } from '../../systems/battleChoreography';
import { CharacterId } from '../../types/game';
import { CharacterArt } from '../art/CharacterArt';
import { TransparentSprite } from '../art/TransparentSprite';

interface BattleHeroActorProps {
  characterId: CharacterId;
  stage: 1 | 2 | 3 | 4 | 5;
  equippedWeaponId: string | null;
  warded: boolean;
  heroFrame: BattleFrameState['hero'];
  floorBottomPct: number;
  isAttacking: boolean;
}

export const BattleHeroActor: React.FC<BattleHeroActorProps> = ({
  characterId,
  stage,
  equippedWeaponId,
  warded,
  heroFrame,
  floorBottomPct,
  isAttacking,
}) => {
  const strideHop = Math.abs(heroFrame.stridePhase) * -3.5;

  return (
    <div
      className={`absolute bottom-0 -translate-x-1/2 pointer-events-none ${
        isAttacking ? 'z-30' : 'z-20'
      }`}
      style={{
        left: `${heroFrame.xPct}%`,
        bottom: `${floorBottomPct}%`,
      }}
    >
      {/* Grounded contact shadow fixed to the trail surface */}
      <div
        aria-hidden="true"
        className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[78%] h-3.5 rounded-full bg-black/50 blur-[3px]"
        style={{
          transform: `scaleX(${Math.max(0.7, 1 - Math.abs(heroFrame.yOffsetPx) * 0.015)})`,
        }}
      />

      {/* Footstep / Recoil dust cloud on ground */}
      {heroFrame.dustActive && (
        <div
          aria-hidden="true"
          className="absolute -left-4 bottom-0 flex items-center gap-1 opacity-80"
        >
          <span className="w-3.5 h-2 rounded-full bg-amber-100/75 blur-[1px] animate-ping" />
          <span className="w-4 h-2.5 rounded-full bg-white/70 blur-[1px]" />
        </div>
      )}

      {/* Smoothly transformed character body & weapon */}
      <div
        style={{
          transformOrigin: 'bottom center',
          transform: `translateY(${heroFrame.yOffsetPx + strideHop}px) rotate(${heroFrame.rotateDeg}deg) scale(${heroFrame.scaleX}, ${heroFrame.scaleY})`,
        }}
      >
        <CharacterArt
          characterId={characterId}
          stage={stage}
          equippedWeaponId={equippedWeaponId}
          warded={warded}
          mood={heroFrame.mood}
          weaponAngleDelta={heroFrame.weaponAngleDelta}
          chargeGlow={heroFrame.chargeGlow}
          swingArcProgress={heroFrame.swingArcProgress}
          stridePhase={heroFrame.stridePhase}
          blink={heroFrame.blink}
          hitFlash={heroFrame.hitFlash}
          attackStyle={heroFrame.attackStyle}
          bowDrawProgress={heroFrame.bowDrawProgress}
          bowArrowNocked={heroFrame.bowArrowNocked}
          thrustOffsetPx={heroFrame.thrustOffsetPx}
          twoHandGrip={heroFrame.twoHandGrip}
          castGatherProgress={heroFrame.castGatherProgress}
          freeHandCastProgress={heroFrame.freeHandCastProgress}
          showSlashArc={heroFrame.showSlashArc}
          disablePoseCss
          className="w-32 h-32 sm:w-40 sm:h-40"
        />
      </div>
    </div>
  );
};

interface BattleEnemyActorProps {
  visualType: string;
  enemyName: string;
  enemyFrame: BattleFrameState['enemy'];
  floorBottomPct: number;
  isAttacking: boolean;
}

export const BattleEnemyActor: React.FC<BattleEnemyActorProps> = ({
  visualType,
  enemyName,
  enemyFrame,
  floorBottomPct,
  isAttacking,
}) => {
  const spriteKey = resolveEnemySpriteKey(visualType);
  const src = ENEMY_SPRITE_IMAGES[spriteKey];
  const isOwl = spriteKey === 'owl' || spriteKey === 'flame_drake';
  // Mushroom and Guardian face left natively; Wolf, Owl, and all 10 Extra_Enemies PNGs face right -> flip horizontally to face hero on left
  const shouldFlipLeft = spriteKey !== 'mushroom' && spriteKey !== 'guardian';

  const strideHop = Math.abs(enemyFrame.stridePhase) * -4;

  return (
    <div
      className={`absolute bottom-0 -translate-x-1/2 pointer-events-none ${
        isAttacking ? 'z-30' : 'z-10'
      }`}
      style={{
        left: `${enemyFrame.xPct}%`,
        bottom: `${floorBottomPct}%`,
      }}
    >
      {/* Grounded contact shadow fixed on trail surface */}
      <div
        aria-hidden="true"
        className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[82%] h-3.5 rounded-full bg-black/50 blur-[3px]"
        style={{
          transform: `scaleX(${enemyFrame.mood === 'defeated' ? 1.15 : 1})`,
        }}
      />

      {/* Footstep / Knockback dust puff */}
      {enemyFrame.dustActive && (
        <div
          aria-hidden="true"
          className="absolute -right-3 bottom-0 flex items-center gap-1 opacity-80"
        >
          <span className="w-4 h-2.5 rounded-full bg-amber-100/75 blur-[1px]" />
          <span className="w-3 h-2 rounded-full bg-white/70 blur-[1px] animate-ping" />
        </div>
      )}

      <div
        className="relative w-32 h-32 sm:w-40 sm:h-40"
        style={{
          transformOrigin: 'bottom center',
          transform: `translateY(${enemyFrame.yOffsetPx + strideHop}px) rotate(${enemyFrame.rotateDeg}deg) scale(${enemyFrame.scaleX}, ${enemyFrame.scaleY})`,
          filter:
            enemyFrame.hitFlash > 0.05
              ? `brightness(${1 + enemyFrame.hitFlash * 0.9}) drop-shadow(0 0 12px rgba(251,191,36,0.9))`
              : enemyFrame.mood === 'defeated'
              ? 'brightness(0.68) saturate(0.6)'
              : undefined,
        }}
      >
        {/* Enemy visual expression & reaction cues without distorting original artwork */}
        {enemyFrame.mood === 'pain' && (
          <svg
            viewBox="0 0 40 40"
            aria-hidden="true"
            className="absolute -top-2 right-2 w-9 h-9 z-30 pointer-events-none"
          >
            <path
              d="M32 14 L22 10 M30 22 L21 19 M22 5 L19 13"
              stroke="#FBBF24"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        )}
        {/* Extra fluttering leaf-feather shockwave when Owl takes impact or attacks */}
        {isOwl && enemyFrame.hitFlash > 0.12 && (
          <svg
            viewBox="0 0 60 60"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full z-30 pointer-events-none overflow-visible"
          >
            <ellipse cx="10" cy="18" rx="4.5" ry="2" transform="rotate(-35 10 18)" fill="#84CC16" opacity="0.9" />
            <ellipse cx="52" cy="14" rx="4.5" ry="2" transform="rotate(28 52 14)" fill="#FDE047" opacity="0.9" />
            <ellipse cx="48" cy="36" rx="4" ry="1.8" transform="rotate(-18 48 36)" fill="#4D7C0F" opacity="0.85" />
          </svg>
        )}
        {isOwl && isAttacking && (
          <svg
            viewBox="0 0 60 60"
            aria-hidden="true"
            className="absolute top-4 -left-5 w-12 h-12 z-30 pointer-events-none"
          >
            <path
              d="M46 14 Q26 22 12 18 M48 28 Q26 32 8 30 M44 42 Q26 42 14 44"
              stroke="#BEF264"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        )}
        {(enemyFrame.mood === 'exhausted' || enemyFrame.mood === 'defeated') && (
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="absolute top-1 left-2 w-5 h-5 z-30 pointer-events-none"
          >
            <path
              d="M12 3 C15 8, 17 11, 17 14 A5 5 0 1 1 7 14 C7 11, 9 8, 12 3 Z"
              fill="#38BDF8"
              stroke="#0F172A"
              strokeWidth="1.4"
            />
          </svg>
        )}
        {enemyFrame.growling && (
          <svg
            viewBox="0 0 48 32"
            aria-hidden="true"
            className="absolute top-2 -left-4 w-9 h-7 z-30 pointer-events-none"
          >
            <path
              d="M36 8 L22 4 M34 16 L18 16 M36 24 L22 28"
              stroke="#FB7185"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </svg>
        )}

        <TransparentSprite
          src={src}
          alt={enemyName}
          className={`w-full h-full object-contain object-bottom drop-shadow-[0_4px_8px_rgba(15,23,42,0.34)] ${
            shouldFlipLeft ? '-scale-x-100' : ''
          }`}
        />
      </div>
    </div>
  );
};
