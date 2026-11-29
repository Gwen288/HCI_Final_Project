import React from 'react';
import { UI_ICON_IMAGES } from '../../data/gameData';
import { TransparentSprite } from './TransparentSprite';

interface ResourceIconProps {
  className?: string;
  alt?: string;
}

export const EnergyIcon: React.FC<ResourceIconProps> = ({
  className = 'w-5 h-5',
  alt = 'Energy',
}) => (
  <span
    className={`relative inline-flex items-center justify-center shrink-0 align-middle ${className}`}
  >
    <TransparentSprite
      src={UI_ICON_IMAGES.energy}
      alt={alt}
      className="w-full h-full object-contain drop-shadow-[0_1px_2px_rgba(15,23,42,0.28)]"
    />
  </span>
);

export const XpIcon: React.FC<ResourceIconProps> = ({
  className = 'w-5 h-5',
  alt = 'XP',
}) => (
  <span
    className={`relative inline-flex items-center justify-center shrink-0 align-middle ${className}`}
  >
    <TransparentSprite
      src={UI_ICON_IMAGES.xp}
      alt={alt}
      className="w-full h-full object-contain drop-shadow-[0_1px_2px_rgba(15,23,42,0.28)]"
    />
  </span>
);
