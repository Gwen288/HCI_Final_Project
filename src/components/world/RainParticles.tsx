import React from 'react';

export interface RainParticlesProps {
  /** Normalized intensity 0..1; <= 0.03 disables rendering */
  intensity: number;
  /** Slant angle in degrees driven by wind */
  windAngleDeg?: number;
  /** Depth plane: 'background' covers far/mid streaks; 'foreground' adds close motion streaks */
  layer?: 'background' | 'foreground';
  /** Base raindrop color for background streaks */
  rainColor?: string;
  /** Optional canopy drip overlays (e.g., forest canopy) */
  showCanopyDrips?: boolean;
}

// Negative delays guarantee every streak is already mid-fall from top-to-bottom on frame 1
const BG_RAIN_DROPS = Array.from({ length: 28 }, (_, i) => {
  const dur = 0.64 + (i % 4) * 0.08;
  return {
    leftPct: ((i * 17 + 5) % 106) - 3,
    delaySec: (-((i * 0.13) % dur)).toFixed(2),
    durSec: dur.toFixed(2),
    lenPx: 15 + (i % 3) * 5,
  };
});

const MID_RAIN_DROPS = Array.from({ length: 24 }, (_, i) => {
  const dur = 0.5 + (i % 3) * 0.06;
  return {
    leftPct: ((i * 21 + 9) % 108) - 4,
    delaySec: (-((i * 0.11) % dur)).toFixed(2),
    durSec: dur.toFixed(2),
    lenPx: 22 + (i % 3) * 6,
  };
});

const FG_RAIN_DROPS = Array.from({ length: 28 }, (_, i) => {
  const dur = 0.42 + (i % 4) * 0.05;
  return {
    leftPct: ((i * 19 + 5) % 106) - 3,
    delaySec: (-((i * 0.08) % dur)).toFixed(2),
    durSec: dur.toFixed(2),
    lenPx: 28 + (i % 4) * 6,
  };
});

export const RainParticles: React.FC<RainParticlesProps> = ({
  intensity,
  windAngleDeg = 8,
  layer = 'background',
  rainColor = '#CBD5E1',
  showCanopyDrips = false,
}) => {
  const clamped = Math.max(0, Math.min(1, intensity));
  if (clamped <= 0.03) return null;

  if (layer === 'foreground') {
    const activeFgCount = Math.max(8, Math.round(FG_RAIN_DROPS.length * clamped));

    return (
      <>
        {showCanopyDrips && clamped > 0.18 && (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[38%] opacity-80 pointer-events-none"
          >
            {[14, 34, 66, 86].map((x, idx) => {
              const dur = 0.96 + idx * 0.16;
              return (
                <div
                  key={idx}
                  className="absolute inset-y-0"
                  style={{
                    left: `${x}%`,
                    width: '2px',
                    willChange: 'transform',
                    animation: `weatherRainFall ${dur.toFixed(2)}s linear ${(-(
                      (idx * 0.27) %
                      dur
                    )).toFixed(2)}s infinite`,
                  }}
                >
                  <span className="block w-full h-3.5 rounded-full bg-emerald-100/90" />
                </div>
              );
            })}
          </div>
        )}

        {activeFgCount > 0 && (
          <div
            data-rain-layer="foreground"
            aria-hidden="true"
            className="absolute inset-[-14%] overflow-hidden pointer-events-none"
            style={{
              transform: `rotate(${(windAngleDeg + 2).toFixed(1)}deg)`,
              opacity: Math.min(0.88, Math.max(0.45, clamped * 0.9)),
            }}
          >
            {FG_RAIN_DROPS.slice(0, activeFgCount).map((d, i) => (
              <div
                key={`fg_${i}`}
                className="absolute inset-y-0"
                style={{
                  left: `${d.leftPct}%`,
                  width: '2.5px',
                  willChange: 'transform',
                  animation: `weatherRainFall ${d.durSec}s linear ${d.delaySec}s infinite`,
                }}
              >
                <span
                  className="block w-full rounded-full"
                  style={{
                    height: `${d.lenPx}px`,
                    background:
                      'linear-gradient(to bottom, transparent 0%, rgba(186,230,253,0.78) 40%, rgba(255,255,255,0.98) 100%)',
                    boxShadow: '0 0 4px rgba(186,230,253,0.65)',
                  }}
                />
              </div>
            ))}
          </div>
        )}
      </>
    );
  }

  const activeBgCount = Math.max(10, Math.round(BG_RAIN_DROPS.length * clamped));
  const activeMidCount = Math.max(
    8,
    Math.round(MID_RAIN_DROPS.length * Math.min(1, clamped * 1.15))
  );

  return (
    <div
      aria-hidden="true"
      className="absolute inset-[-14%] overflow-hidden pointer-events-none"
      style={{
        transform: `rotate(${windAngleDeg.toFixed(1)}deg)`,
        opacity: Math.min(0.84, 0.4 + clamped * 0.45),
      }}
    >
      {BG_RAIN_DROPS.slice(0, activeBgCount).map((d, i) => (
        <div
          key={`bg_${i}`}
          className="absolute inset-y-0"
          style={{
            left: `${d.leftPct}%`,
            width: '1.5px',
            willChange: 'transform',
            animation: `weatherRainFall ${d.durSec}s linear ${d.delaySec}s infinite`,
          }}
        >
          <span
            className="block w-full rounded-full"
            style={{
              height: `${d.lenPx}px`,
              background: `linear-gradient(to bottom, transparent 0%, ${rainColor} 55%, #FFFFFF 100%)`,
              opacity: 0.72,
            }}
          />
        </div>
      ))}
      {MID_RAIN_DROPS.slice(0, activeMidCount).map((d, i) => (
        <div
          key={`mid_${i}`}
          className="absolute inset-y-0"
          style={{
            left: `${d.leftPct}%`,
            width: '2px',
            willChange: 'transform',
            animation: `weatherRainFall ${d.durSec}s linear ${d.delaySec}s infinite`,
          }}
        >
          <span
            className="block w-full rounded-full"
            style={{
              height: `${d.lenPx}px`,
              background:
                'linear-gradient(to bottom, transparent 0%, rgba(224,242,254,0.75) 50%, #FFFFFF 100%)',
              opacity: 0.85,
            }}
          />
        </div>
      ))}
    </div>
  );
};
