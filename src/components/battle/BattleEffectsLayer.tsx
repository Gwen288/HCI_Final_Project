import React from 'react';
import {
  ActiveContactVfx,
  WeaponAttackStyle,
  WeaponImpactEffect,
  WeaponProjectileType,
  WeaponStyle,
} from '../../systems/battleChoreography';

interface BattleEffectsLayerProps {
  contactVfx: ActiveContactVfx | null;
  projectileProgress: number;
  weaponStyle: WeaponStyle;
  attackStyle: WeaponAttackStyle;
  projectileType: WeaponProjectileType;
  heroX: number;
  enemyX: number;
  floorBottomPct: number;
  weaponColor: string;
  swingArcProgress?: number;
  showSlashArc?: boolean;
}

function renderHeroImpactGraphic(
  impactEffect: WeaponImpactEffect,
  color: string,
  p: number
): React.ReactNode {
  switch (impactEffect) {
    case 'knife_slash':
      return (
        <>
          <svg viewBox="0 0 100 100" className="w-20 h-20">
            <path
              d="M22 76 L78 24"
              stroke={color}
              strokeWidth="6"
              strokeLinecap="round"
              opacity="0.95"
            />
            <path
              d="M28 70 L72 30"
              stroke="#FFFFFF"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <polygon points="78,24 64,29 70,36" fill="#FFFFFF" />
          </svg>
          <svg viewBox="0 0 80 80" className="absolute w-16 h-16">
            <circle cx="40" cy="40" r="6" fill="#FFFFFF" opacity="0.9" />
            <polygon points="18,18 32,29 28,33" fill={color} />
            <polygon points="62,62 48,51 52,47" fill="#FEF08A" />
          </svg>
        </>
      );

    case 'arrow_pierce':
      return (
        <>
          <div
            className="absolute w-14 h-14 rounded-full border-[2.5px]"
            style={{
              borderColor: color,
              transform: `scale(${0.35 + p * 1.15})`,
              opacity: Math.max(0, 1 - p),
            }}
          />
          <svg viewBox="0 0 90 90" className="w-22 h-22">
            {/* Brief lodged/piercing arrow flash at impact point (no sword slash!) */}
            <line
              x1="10"
              y1="45"
              x2="48"
              y2="45"
              stroke="#FEF3C7"
              strokeWidth="3.2"
              strokeLinecap="round"
              opacity={Math.max(0, 1 - p * 1.4)}
            />
            <polygon
              points="54,45 42,39 45,45 42,51"
              fill={color}
              opacity={Math.max(0, 1 - p * 1.2)}
            />
            <circle cx="52" cy="45" r="7" fill="#FFFFFF" opacity="0.92" />
            <polygon points="52,16 55,34 52,39 49,34" fill={color} />
            <polygon points="52,74 55,56 52,51 49,56" fill={color} />
            <polygon points="78,30 62,40 60,36" fill="#FEF08A" />
            <polygon points="78,60 62,50 60,54" fill="#FEF08A" />
          </svg>
        </>
      );

    case 'wand_burst':
    case 'staff_arcane': {
      const isStaffArcane = impactEffect === 'staff_arcane';
      return (
        <>
          <div
            className={`absolute ${isStaffArcane ? 'w-20 h-20' : 'w-16 h-16'} rounded-full border-[3px]`}
            style={{
              borderColor: color,
              transform: `scale(${0.35 + p * 1.35})`,
              opacity: Math.max(0, 1 - p),
            }}
          />
          <div
            className={`absolute ${isStaffArcane ? 'w-12 h-12' : 'w-10 h-10'} rounded-full border-2`}
            style={{
              borderColor: '#FFFFFF',
              transform: `scale(${0.25 + p * 1.05})`,
              opacity: Math.max(0, 0.9 - p),
            }}
          />
          <svg viewBox="0 0 96 96" className={isStaffArcane ? 'w-26 h-26' : 'w-22 h-22'}>
            <circle cx="48" cy="48" r={isStaffArcane ? 15 : 11} fill={color} opacity="0.45" />
            <circle cx="48" cy="48" r={isStaffArcane ? 8 : 6} fill="#FFFFFF" opacity="0.95" />
            <polygon points="48,8 52,34 48,40 44,34" fill={color} />
            <polygon points="48,88 52,62 48,56 44,62" fill={color} />
            <polygon points="8,48 34,44 40,48 34,52" fill="#E0F2FE" />
            <polygon points="88,48 62,44 56,48 62,52" fill="#E0F2FE" />
            <circle cx="22" cy="24" r="3" fill="#FFFFFF" />
            <circle cx="74" cy="22" r="2.8" fill={color} />
            <circle cx="24" cy="72" r="2.8" fill={color} />
            <circle cx="72" cy="74" r="3.2" fill="#FFFFFF" />
          </svg>
        </>
      );
    }

    case 'staff_blunt':
    case 'unarmed_strike': {
      const isStaff = impactEffect === 'staff_blunt';
      return (
        <>
          <div
            className={`absolute ${isStaff ? 'w-20 h-20' : 'w-14 h-14'} rounded-full border-[3.5px]`}
            style={{
              borderColor: isStaff ? color : '#FDE68A',
              transform: `scale(${0.35 + p * 1.25})`,
              opacity: Math.max(0, 1 - p),
            }}
          />
          <svg viewBox="0 0 90 90" className={isStaff ? 'w-24 h-24' : 'w-20 h-20'}>
            <circle cx="45" cy="45" r={isStaff ? 12 : 9} fill="#FFFFFF" opacity="0.88" />
            <path
              d="M22 45 L10 40 M24 30 L14 20 M68 45 L80 40 M66 30 L76 20 M45 20 L45 8 M45 70 L45 82"
              stroke={isStaff ? color : '#FEF08A'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
        </>
      );
    }

    case 'sword_cleave':
    default:
      return (
        <>
          <div
            className="absolute w-16 h-16 rounded-full border-[3px]"
            style={{
              borderColor: color,
              transform: `scale(${0.4 + p * 1.2})`,
              opacity: Math.max(0, 1 - p),
            }}
          />
          <svg viewBox="0 0 120 120" className="w-28 h-28">
            <path
              d="M16 96 Q62 14 106 28 Q72 44 24 102 Z"
              fill={color}
              opacity="0.92"
            />
            <path
              d="M14 78 Q58 24 98 54"
              stroke="#FFFFFF"
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
          <svg viewBox="0 0 80 80" className="absolute w-24 h-24">
            <circle cx="40" cy="40" r="9" fill="#FFFFFF" opacity="0.9" />
            <polygon points="40,4 44,27 40,34 36,27" fill={color} />
            <polygon points="40,76 44,53 40,46 36,53" fill={color} />
            <polygon points="4,40 27,36 34,40 27,44" fill="#FEF08A" />
            <polygon points="76,40 53,36 46,40 53,44" fill="#FEF08A" />
            <polygon points="13,13 31,26 27,31" fill="#FFFFFF" />
            <polygon points="67,67 49,54 53,49" fill="#FFFFFF" />
          </svg>
        </>
      );
  }
}

export const BattleEffectsLayer: React.FC<BattleEffectsLayerProps> = ({
  contactVfx,
  projectileProgress,
  weaponStyle,
  attackStyle,
  projectileType,
  heroX,
  enemyX,
  floorBottomPct,
  weaponColor,
  swingArcProgress = 0,
  showSlashArc = false,
}) => {
  const effectiveProjectileType: WeaponProjectileType =
    projectileType !== 'none'
      ? projectileType
      : attackStyle === 'bow' || weaponStyle === 'bow'
      ? 'arrow'
      : attackStyle === 'magic_wand'
      ? 'magic_bolt'
      : attackStyle === 'magic_staff'
      ? 'magic_wave'
      : 'none';

  const showProjectile =
    effectiveProjectileType !== 'none' &&
    projectileProgress > 0.02 &&
    projectileProgress < 0.99;

  const projStartX = heroX + 7;
  const projEndX = enemyX - 4;
  const projX = projStartX + (projEndX - projStartX) * projectileProgress;
  const arcLift =
    effectiveProjectileType === 'arrow'
      ? Math.sin(projectileProgress * Math.PI) * 3.8
      : Math.sin(projectileProgress * Math.PI) * 1.4;
  const projBottom = floorBottomPct + 16 + arcLift;
  const arrowPitchDeg =
    effectiveProjectileType === 'arrow' ? -9 + projectileProgress * 18 : 0;

  let vfxNode: React.ReactNode = null;
  if (contactVfx) {
    const p = Math.min(1, contactVfx.ageMs / Math.max(1, contactVfx.durationMs));
    const scaleMult =
      contactVfx.weight === 'heavy' ? 1.32 : contactVfx.weight === 'light' ? 0.78 : 1.05;
    const burstOpacity = p < 0.25 ? p / 0.25 : Math.max(0, 1 - (p - 0.25) / 0.75);
    const dmgY = -12 - p * 30;
    const dmgOpacity = p < 0.18 ? p / 0.18 : p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;

    vfxNode = (
      <div
        className="absolute -translate-x-1/2 z-40 pointer-events-none"
        style={{
          left: `${contactVfx.xPct}%`,
          bottom: `${contactVfx.bottomPct}%`,
        }}
      >
        {/* Impact burst originating strictly at physical contact point */}
        <div
          className="relative flex items-center justify-center"
          style={{
            opacity: burstOpacity,
            transform: `scale(${scaleMult * (0.75 + p * 0.55)})`,
          }}
        >
          {contactVfx.actor === 'enemy' ? (
            <>
              <div
                className="absolute w-16 h-16 rounded-full border-[3px]"
                style={{
                  borderColor: contactVfx.color,
                  transform: `scale(${0.4 + p * 1.2})`,
                  opacity: Math.max(0, 1 - p),
                }}
              />
              <svg viewBox="0 0 120 120" className="w-28 h-28 -scale-x-100">
                <path
                  d="M16 96 Q62 14 106 28 Q72 44 24 102 Z"
                  fill={contactVfx.color}
                  opacity="0.92"
                />
                <path
                  d="M14 78 Q58 24 98 54"
                  stroke="#FFFFFF"
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M28 100 Q68 42 104 74"
                  stroke={contactVfx.color}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
            </>
          ) : (
            renderHeroImpactGraphic(contactVfx.impactEffect, contactVfx.color, p)
          )}
        </div>

        {/* Rising damage callout right at the struck target */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-md text-xs font-mono font-bold whitespace-nowrap shadow-md ${
            contactVfx.actor === 'hero'
              ? 'bg-amber-400 text-[#141C1A]'
              : 'bg-rose-600 text-white'
          }`}
          style={{
            top: `${dmgY}px`,
            opacity: dmgOpacity,
          }}
        >
          {contactVfx.damageLabel}
        </div>
      </div>
    );
  }

  return (
    <>
      {showProjectile && (
        <div
          className="absolute -translate-x-1/2 z-30 pointer-events-none"
          style={{
            left: `${projX}%`,
            bottom: `${projBottom}%`,
            transform: `rotate(${arrowPitchDeg}deg)`,
          }}
        >
          {effectiveProjectileType === 'arrow' ? (
            <svg viewBox="0 0 72 24" className="w-16 h-6 drop-shadow-[0_2px_4px_rgba(15,23,42,0.5)]">
              {/* Motion streak behind feathered arrow */}
              <line
                x1="0"
                y1="12"
                x2="20"
                y2="12"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.6"
              />
              {/* Fletching feathers */}
              <polygon points="10,12 2,6 9,6 16,12" fill={weaponColor} />
              <polygon points="10,12 2,18 9,18 16,12" fill={weaponColor} />
              {/* Wooden/arcane shaft */}
              <line
                x1="10"
                y1="12"
                x2="56"
                y2="12"
                stroke="#FEF3C7"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {/* Razor arrowhead */}
              <polygon
                points="70,12 52,5 56,12 52,19"
                fill={weaponColor}
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
            </svg>
          ) : effectiveProjectileType === 'magic_bolt' ? (
            <div className="relative w-12 h-8 flex items-center justify-end">
              <div
                className="w-10 h-2.5 rounded-full blur-[2px] opacity-80"
                style={{
                  background: `linear-gradient(90deg, transparent, ${weaponColor})`,
                }}
              />
              <svg viewBox="0 0 36 36" className="w-8 h-8 -ml-3">
                <circle cx="18" cy="18" r="10" fill={weaponColor} opacity="0.65" />
                <polygon points="18,4 21,15 32,18 21,21 18,32 15,21 4,18 15,15" fill="#FFFFFF" />
              </svg>
            </div>
          ) : (
            <div className="relative w-14 h-10 flex items-center justify-end">
              <div
                className="w-12 h-4 rounded-full blur-[3px] opacity-75"
                style={{
                  background: `linear-gradient(90deg, transparent, ${weaponColor})`,
                }}
              />
              <div
                className="relative w-8 h-8 rounded-full flex items-center justify-center shadow-lg -ml-3"
                style={{
                  backgroundColor: weaponColor,
                  boxShadow: `0 0 14px ${weaponColor}`,
                }}
              >
                <div className="w-4 h-4 rounded-full bg-white" />
              </div>
            </div>
          )}
        </div>
      )}

      {vfxNode}

      {/* World-space sweeping sword strike arc & blade motion trail connecting hero swing to enemy */}
      {effectiveProjectileType === 'none' &&
        showSlashArc &&
        attackStyle === 'sword' &&
        swingArcProgress > 0.02 &&
        swingArcProgress < 0.98 && (
          <div
            data-sword-slash-arc="active"
            aria-hidden="true"
            className="absolute -translate-x-1/2 -translate-y-1/2 z-40 pointer-events-none"
            style={{
              left: `${(heroX + 8 + (enemyX - 2)) / 2}%`,
              bottom: `${floorBottomPct + 14}%`,
              opacity: Math.sin(swingArcProgress * Math.PI) * 0.96,
              transform: `translate(-50%, 0) rotate(${(-24 + swingArcProgress * 46).toFixed(1)}deg) scale(${(
                0.85 +
                Math.sin(swingArcProgress * Math.PI) * 0.25
              ).toFixed(2)})`,
            }}
          >
            <svg viewBox="0 0 140 120" className="w-28 h-24 sm:w-36 sm:h-28 overflow-visible">
              <path
                d="M16 14 Q96 20 124 94 Q80 42 12 30 Z"
                fill={weaponColor}
                opacity="0.72"
              />
              <path
                d="M18 18 Q92 26 122 92"
                stroke="#FFFFFF"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray="150"
                strokeDashoffset={Math.max(0, 150 * (1 - Math.min(1, swingArcProgress * 1.35)))}
                fill="none"
              />
              <circle
                cx={18 + swingArcProgress * 102}
                cy={18 + swingArcProgress * swingArcProgress * 72}
                r="4"
                fill="#FEF08A"
              />
            </svg>
          </div>
        )}
    </>
  );
};
