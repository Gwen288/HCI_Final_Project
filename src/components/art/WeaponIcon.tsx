import React from 'react';
import { ALL_WEAPONS } from '../../data/gameData';
import { WeaponDef } from '../../types/game';
import { SpriteBounds, TransparentSprite } from './TransparentSprite';

interface WeaponIconProps {
  visualType: WeaponDef['visualType'];
  className?: string;
  onBounds?: (bounds: SpriteBounds) => void;
}

export const WeaponIcon: React.FC<WeaponIconProps> = ({
  visualType,
  className = 'w-10 h-10',
  onBounds,
}) => {
  const weapon = ALL_WEAPONS.find((w) => w.visualType === visualType);
  if (!weapon) return null;

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <TransparentSprite
        src={weapon.imageSrc}
        alt={weapon.name}
        onBounds={onBounds}
        className="w-full h-full object-contain drop-shadow-[0_2px_4px_rgba(15,23,42,0.22)]"
      />
    </div>
  );
};
