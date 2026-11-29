import React from 'react';

export interface SnowParticlesProps {
  /** Normalized intensity 0..1; <= 0.03 disables rendering */
  intensity: number;
  /** Optional horizontal slant in degrees from active wind */
  windAngleDeg?: number;
  /** Depth plane: 'background' for distant crisp flakes; 'foreground' for larger drifting flakes */
  layer?: 'background' | 'foreground';
}

const BG_SNOWFLAKES = Array.from({ length: 28 }, (_, i) => {
  const fallDur = 3.8 + (i % 5) * 0.55;
  return {
    leftPct: ((i * 17 + 5) % 104) - 2,
    fallDurSec: fallDur.toFixed(2),
    swayDurSec: (2.2 + (i % 4) * 0.4).toFixed(2),
    delaySec: (-((i * 0.43) % fallDur)).toFixed(2),
    sizePx: 3.5 + (i % 3) * 1.1,
    opacity: 0.68 + (i % 3) * 0.11,
  };
});

const FG_SNOWFLAKES = Array.from({ length: 22 }, (_, i) => {
  const fallDur = 2.5 + (i % 4) * 0.45;
  return {
    leftPct: ((i * 19 + 7) % 106) - 3,
    fallDurSec: fallDur.toFixed(2),
    swayDurSec: (1.9 + (i % 3) * 0.35).toFixed(2),
    delaySec: (-((i * 0.37) % fallDur)).toFixed(2),
    sizePx: 5 + (i % 4) * 1.3,
    opacity: 0.82 + (i % 3) * 0.06,
  };
});

export const SnowParticles: React.FC<SnowParticlesProps> = ({
  intensity,
  windAngleDeg = 6,
  layer = 'background',
}) => {
  const clamped = Math.max(0, Math.min(1, intensity));
  if (clamped <= 0.03) return null;

  const slantDeg = Math.max(-18, Math.min(18, windAngleDeg * 0.45));

  if (layer === 'foreground') {
    const activeFgCount = Math.max(8, Math.round(FG_SNOWFLAKES.length * clamped));
    return (
      <div
        aria-hidden="true"
        className="absolute inset-[-12%] overflow-hidden pointer-events-none"
        style={{
          transform: `rotate(${slantDeg.toFixed(1)}deg)`,
          opacity: Math.min(0.96, 0.58 + clamped * 0.38),
        }}
      >
        {FG_SNOWFLAKES.slice(0, activeFgCount).map((flake, i) => (
          <div
            key={`snow_fg_${i}`}
            className="absolute inset-y-0"
            style={{
              left: `${flake.leftPct}%`,
              width: `${flake.sizePx + 4}px`,
              willChange: 'transform',
              animation: `weatherSnowFall ${flake.fallDurSec}s linear ${flake.delaySec}s infinite`,
            }}
          >
            <span
              className="block rounded-full"
              style={{
                width: `${flake.sizePx}px`,
                height: `${flake.sizePx}px`,
                opacity: flake.opacity,
                background:
                  'radial-gradient(circle, #FFFFFF 0%, rgba(241,245,249,0.92) 60%, rgba(226,232,240,0.18) 100%)',
                boxShadow:
                  '0 0 6px rgba(255,255,255,0.85), 0 1px 3px rgba(30,41,59,0.35)',
                willChange: 'transform',
                animation: `weatherSnowSway ${flake.swayDurSec}s ease-in-out ${flake.delaySec}s infinite`,
              }}
            />
          </div>
        ))}
      </div>
    );
  }

  const activeBgCount = Math.max(12, Math.round(BG_SNOWFLAKES.length * clamped));
  return (
    <div
      aria-hidden="true"
      className="absolute inset-[-12%] overflow-hidden pointer-events-none"
      style={{
        transform: `rotate(${(slantDeg * 0.75).toFixed(1)}deg)`,
        opacity: Math.min(0.9, 0.45 + clamped * 0.45),
      }}
    >
      {BG_SNOWFLAKES.slice(0, activeBgCount).map((flake, i) => (
        <div
          key={`snow_bg_${i}`}
          className="absolute inset-y-0"
          style={{
            left: `${flake.leftPct}%`,
            width: `${flake.sizePx + 2}px`,
            willChange: 'transform',
            animation: `weatherSnowFall ${flake.fallDurSec}s linear ${flake.delaySec}s infinite`,
          }}
        >
          <span
            className="block rounded-full bg-white"
            style={{
              width: `${flake.sizePx}px`,
              height: `${flake.sizePx}px`,
              opacity: flake.opacity,
              boxShadow: '0 0 4px rgba(255,255,255,0.7), 0 1px 2px rgba(51,65,85,0.28)',
              willChange: 'transform',
              animation: `weatherSnowSway ${flake.swayDurSec}s ease-in-out ${flake.delaySec}s infinite`,
            }}
          />
        </div>
      ))}
    </div>
  );
};
