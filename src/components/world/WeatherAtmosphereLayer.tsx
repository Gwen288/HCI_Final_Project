import React from 'react';
import { AtmosphereFrame } from '../../systems/weatherSystem';
import { RainParticles } from './RainParticles';
import { SnowParticles } from './SnowParticles';

interface WeatherAtmosphereLayerProps {
  atmosphere: AtmosphereFrame;
  /** Optional world coordinates for hero warm lantern rim glow at night */
  heroX?: number;
  heroBottom?: number;
  /** Optional snow particle intensity 0..1 toggled dynamically in JourneyStage */
  snowIntensity?: number;
}

const STAR_NODES = [
  { x: 18, y: 12, r: 1.4, d: '2.8s' },
  { x: 42, y: 20, r: 1.1, d: '3.6s' },
  { x: 68, y: 9, r: 1.6, d: '3.1s' },
  { x: 96, y: 24, r: 1.2, d: '4.2s' },
  { x: 128, y: 14, r: 1.5, d: '2.9s' },
  { x: 158, y: 26, r: 1.0, d: '3.9s' },
  { x: 188, y: 11, r: 1.6, d: '3.4s' },
  { x: 218, y: 22, r: 1.2, d: '4.4s' },
  { x: 248, y: 15, r: 1.5, d: '2.7s' },
  { x: 278, y: 28, r: 1.1, d: '3.8s' },
  { x: 306, y: 12, r: 1.7, d: '3.2s' },
  { x: 336, y: 21, r: 1.2, d: '4.1s' },
  { x: 364, y: 10, r: 1.5, d: '3.5s' },
  { x: 386, y: 26, r: 1.1, d: '2.9s' },
  { x: 84, y: 36, r: 1.0, d: '4.5s' },
  { x: 172, y: 38, r: 1.2, d: '3.7s' },
  { x: 264, y: 39, r: 1.1, d: '4.0s' },
  { x: 348, y: 37, r: 1.3, d: '3.3s' },
];

const FIREFLY_NODES = [
  { x: 48, y: 132, d: '3.4s', delay: '0s' },
  { x: 94, y: 156, d: '4.1s', delay: '0.6s' },
  { x: 142, y: 118, d: '3.7s', delay: '1.2s' },
  { x: 196, y: 148, d: '4.4s', delay: '0.3s' },
  { x: 244, y: 124, d: '3.9s', delay: '1.5s' },
  { x: 288, y: 158, d: '4.6s', delay: '0.8s' },
  { x: 332, y: 136, d: '3.5s', delay: '1.1s' },
  { x: 370, y: 152, d: '4.2s', delay: '0.4s' },
];

const CLOUD_PUFFS = [
  { leftPct: -8, topPct: 4, wPct: 44, hPct: 18, dur: '26s', delay: '0s' },
  { leftPct: 24, topPct: 1, wPct: 50, hPct: 22, dur: '34s', delay: '-11s' },
  { leftPct: 58, topPct: 6, wPct: 46, hPct: 19, dur: '29s', delay: '-6s' },
];

const WIND_STREAKS = [
  { topPct: 24, widthPx: 74, dur: '1.85s', delay: '0s' },
  { topPct: 40, widthPx: 96, dur: '2.25s', delay: '0.45s' },
  { topPct: 56, widthPx: 68, dur: '1.72s', delay: '0.92s' },
  { topPct: 71, widthPx: 88, dur: '2.1s', delay: '0.28s' },
  { topPct: 32, widthPx: 82, dur: '2.4s', delay: '1.2s' },
  { topPct: 63, widthPx: 64, dur: '1.9s', delay: '1.5s' },
];

const WIND_LEAVES = [
  { topPct: 22, dur: '3.1s', delay: '0s', size: 8 },
  { topPct: 38, dur: '3.6s', delay: '0.7s', size: 7 },
  { topPct: 52, dur: '2.9s', delay: '1.3s', size: 9 },
  { topPct: 67, dur: '3.4s', delay: '0.35s', size: 7 },
  { topPct: 44, dur: '3.8s', delay: '1.9s', size: 8 },
  { topPct: 74, dur: '3.2s', delay: '2.4s', size: 6 },
];

const PUDDLE_RIPPLES = [
  { leftPct: 18, bottomPct: 14, w: 28, delay: '0s' },
  { leftPct: 37, bottomPct: 9, w: 34, delay: '0.35s' },
  { leftPct: 54, bottomPct: 16, w: 26, delay: '0.72s' },
  { leftPct: 71, bottomPct: 11, w: 32, delay: '0.18s' },
  { leftPct: 86, bottomPct: 15, w: 24, delay: '0.55s' },
];

export const WeatherAtmosphereLayer: React.FC<WeatherAtmosphereLayerProps> = ({
  atmosphere,
  heroX,
  heroBottom,
  snowIntensity = 0,
}) => {
  const {
    locationIndex,
    profile,
    nightRatio,
    duskRatio,
    sunlightStrength,
    cloudDensity,
    overcastRatio,
    windGustIntensity,
    leafParticleDensity,
    rainIntensity,
    wetnessRatio,
    mistOpacity,
    windAngleDeg,
    starOpacity,
    fireflyOpacity,
    moonlightStrength,
    heroLanternGlow,
  } = atmosphere;

  const isRainActive = rainIntensity > 0.03;
  const isSnowActive = snowIntensity > 0.03;
  const activeFgRain = rainIntensity > 0.2;

  const activeWindCount =
    windGustIntensity > 0.36 ? Math.max(2, Math.round(WIND_STREAKS.length * windGustIntensity)) : 0;
  const activeLeafCount =
    leafParticleDensity > 0.36 ? Math.max(2, Math.round(WIND_LEAVES.length * leafParticleDensity)) : 0;

  const leafColor =
    locationIndex === 0
      ? '#BEF264'
      : locationIndex === 1
      ? '#67E8F9'
      : locationIndex === 2
      ? '#FDBA74'
      : '#E0E7FF';

  return (
    <>
      {/* 1. Sky, Clouds, Dusk, Night & Background/Midground Rain Layer */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none transition-opacity duration-700"
        style={{ zIndex: 5 }}
      >
        {/* Drifting Sky Clouds (Cloudy & Overcast states) */}
        {cloudDensity > 0.2 && (
          <div
            className="absolute inset-x-0 top-0 h-[42%] overflow-hidden transition-opacity duration-700"
            style={{ opacity: Math.min(0.9, (cloudDensity - 0.16) * 1.05) }}
          >
            {CLOUD_PUFFS.map((c, idx) => (
              <div
                key={idx}
                className="absolute rounded-full blur-xl"
                style={{
                  left: `${c.leftPct}%`,
                  top: `${c.topPct}%`,
                  width: `${c.wPct}%`,
                  height: `${c.hPct}%`,
                  background:
                    nightRatio > 0.5
                      ? 'radial-gradient(ellipse at center, rgba(148,163,184,0.34) 0%, rgba(71,85,105,0.16) 58%, transparent 100%)'
                      : overcastRatio > 0.55
                      ? 'radial-gradient(ellipse at center, rgba(100,116,139,0.52) 0%, rgba(148,163,184,0.28) 58%, transparent 100%)'
                      : 'radial-gradient(ellipse at center, rgba(248,250,252,0.48) 0%, rgba(226,232,240,0.2) 58%, transparent 100%)',
                  animation: `weatherCloudDrift ${c.dur} ease-in-out ${c.delay} infinite`,
                }}
              />
            ))}
          </div>
        )}

        {/* Overcast Slate Veil (cooler diffuse atmosphere without darkening the trail) */}
        {overcastRatio > 0.04 && (
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              background:
                locationIndex === 1
                  ? 'linear-gradient(180deg, rgba(30,49,54,0.46) 0%, rgba(20,38,42,0.2) 58%, rgba(15,23,42,0.24) 100%)'
                  : 'linear-gradient(180deg, rgba(51,65,85,0.48) 0%, rgba(30,41,59,0.2) 56%, rgba(15,23,42,0.22) 100%)',
              opacity: overcastRatio * 0.85,
            }}
          />
        )}

        {/* Golden Dusk / Sunset Horizon Glow */}
        {duskRatio > 0.02 && (
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              background: `linear-gradient(180deg, rgba(88,28,135,${(duskRatio * 0.24).toFixed(
                3
              )}) 0%, ${profile.duskHorizonColor} 46%, rgba(124,45,18,${(
                duskRatio * 0.16
              ).toFixed(3)}) 100%)`,
              opacity: Math.min(1, duskRatio * 1.1),
            }}
          />
        )}

        {/* Cool Deep Nighttime Sky Gradient */}
        {nightRatio > 0.02 && (
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              background: `linear-gradient(180deg, ${profile.nightSkyTop} 0%, ${profile.nightSkyBottom} 68%, rgba(15,23,42,0.22) 100%)`,
              opacity: nightRatio,
            }}
          />
        )}

        {/* Clear Daylight Sunbeams / Warm Golden Highlights */}
        {sunlightStrength > 0.14 && (
          <svg
            viewBox="0 0 400 225"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full transition-opacity duration-700"
            style={{ opacity: sunlightStrength * (locationIndex === 3 ? 0.72 : 0.92) }}
          >
            <polygon points="55,0 112,0 175,225 102,225" fill={profile.sunBeamColor} />
            <polygon points="195,0 245,0 322,225 256,225" fill={profile.sunBeamColor} />
            {locationIndex === 2 && (
              <polygon points="305,0 355,0 400,190 365,225" fill={profile.sunBeamColor} />
            )}
          </svg>
        )}

        {/* Moonlight Beam / Trail Readability Floor Lift at Night */}
        {moonlightStrength > 0.05 && (
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              background:
                'radial-gradient(ellipse 68% 42% at 52% 82%, rgba(226, 232, 240, 0.24) 0%, rgba(148, 163, 184, 0.09) 56%, transparent 100%)',
              opacity: moonlightStrength,
            }}
          />
        )}

        {/* Starfield in Night Sky */}
        {starOpacity > 0.04 && (
          <svg
            viewBox="0 0 400 225"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full transition-opacity duration-700"
            style={{ opacity: starOpacity }}
          >
            {STAR_NODES.map((s, idx) => (
              <circle
                key={idx}
                cx={s.x}
                cy={s.y}
                r={s.r}
                fill="#F8FAFC"
                style={{ animation: `floatGentle ${s.d} ease-in-out infinite` }}
              />
            ))}
          </svg>
        )}

        {/* Regional Mist / Highland Clouds */}
        {mistOpacity > 0.04 && (
          <div
            className="absolute inset-x-[-10%] bottom-[10%] h-[42%] rounded-full blur-xl transition-opacity duration-700"
            style={{
              background:
                locationIndex === 1
                  ? 'linear-gradient(90deg, transparent, rgba(167,243,208,0.28), rgba(103,232,249,0.22), transparent)'
                  : locationIndex === 3
                  ? 'linear-gradient(90deg, transparent, rgba(226,232,240,0.30), rgba(199,210,254,0.24), transparent)'
                  : 'linear-gradient(90deg, transparent, rgba(226,232,240,0.24), transparent)',
              opacity: mistOpacity,
              animation: 'weatherMistDrift 11s ease-in-out infinite',
            }}
          />
        )}

        {/* Wet Ground Sheen & Puddle Ripples during Rain */}
        {wetnessRatio > 0.08 && (
          <div
            className="absolute inset-x-0 bottom-0 h-[36%] transition-opacity duration-700"
            style={{
              background:
                'linear-gradient(180deg, transparent 0%, rgba(15, 23, 42, 0.14) 55%, rgba(15, 23, 42, 0.24) 100%)',
              opacity: Math.min(1, wetnessRatio),
            }}
          >
            {rainIntensity > 0.12 &&
              PUDDLE_RIPPLES.map((p, idx) => (
                <div
                  key={idx}
                  className="absolute rounded-full border border-sky-200/55 bg-sky-100/10"
                  style={{
                    left: `${p.leftPct}%`,
                    bottom: `${p.bottomPct}%`,
                    width: `${p.w}px`,
                    height: `${Math.round(p.w * 0.34)}px`,
                    animation: `weatherPuddleRipple ${
                      rainIntensity > 0.65 ? '0.95s' : '1.45s'
                    } ease-out ${p.delay} infinite`,
                  }}
                />
              ))}
          </div>
        )}

        {/* Warm Hero Lantern Rim Light at Night/Dusk */}
        {heroLanternGlow > 0.06 && heroX !== undefined && heroBottom !== undefined && (
          <div
            className="absolute rounded-full blur-md transition-opacity duration-700"
            style={{
              left: `${heroX}%`,
              bottom: `${Math.max(0, heroBottom - 2)}%`,
              width: '16%',
              height: '28%',
              transform: 'translate(-50%, 10%)',
              background: `radial-gradient(circle, ${profile.lanternWarmthColor} 0%, transparent 72%)`,
              opacity: heroLanternGlow * 0.9,
            }}
          />
        )}

        {/* Background & Midground Rain Drops */}
        {isRainActive && (
          <RainParticles
            intensity={rainIntensity}
            windAngleDeg={windAngleDeg}
            layer="background"
            rainColor={profile.rainColor}
          />
        )}

        {/* Background Snowflakes */}
        {isSnowActive && (
          <SnowParticles
            intensity={snowIntensity}
            windAngleDeg={windAngleDeg}
            layer="background"
          />
        )}
      </div>

      {/* 2. Foreground Fireflies, Wind Currents, Drifting Leaves, Rain & Snow */}
      {(fireflyOpacity > 0.04 ||
        activeFgRain ||
        isSnowActive ||
        activeWindCount > 0 ||
        (locationIndex === 0 && rainIntensity > 0.2)) && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none overflow-hidden"
          style={{ zIndex: 27 }}
        >
          {/* Wind Current Ribbons & Region Leaves/Spores */}
          {activeWindCount > 0 && (
            <div
              className="absolute inset-0"
              style={{ opacity: Math.min(0.85, (windGustIntensity - 0.3) * 1.1) }}
            >
              {WIND_STREAKS.slice(0, activeWindCount).map((w, idx) => (
                <div
                  key={`ws_${idx}`}
                  className="absolute inset-x-0"
                  style={{ top: `${w.topPct}%`, height: '2px' }}
                >
                  <div
                    className="h-[1.5px] rounded-full"
                    style={{
                      width: `${w.widthPx}px`,
                      background:
                        'linear-gradient(90deg, transparent, rgba(248,250,252,0.58), transparent)',
                      animation: `weatherWindStreak ${w.dur} linear ${w.delay} infinite`,
                    }}
                  />
                </div>
              ))}
            </div>
          )}

          {activeLeafCount > 0 && (
            <div className="absolute inset-0">
              {WIND_LEAVES.slice(0, activeLeafCount).map((l, idx) => (
                <div
                  key={`leaf_${idx}`}
                  className="absolute inset-x-0"
                  style={{ top: `${l.topPct}%`, height: `${l.size + 4}px` }}
                >
                  <div
                    className="rounded-tl-full rounded-br-full shadow-sm"
                    style={{
                      width: `${l.size}px`,
                      height: `${Math.max(4, Math.round(l.size * 0.58))}px`,
                      backgroundColor: leafColor,
                      opacity: 0.85,
                      animation: `weatherLeafDrift ${l.dur} linear ${l.delay} infinite`,
                    }}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Nighttime Fireflies / Marsh Wisps / Ember Motes */}
          {fireflyOpacity > 0.04 && (
            <svg
              viewBox="0 0 400 225"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full"
              style={{ opacity: fireflyOpacity }}
            >
              {FIREFLY_NODES.map((f, idx) => (
                <g
                  key={idx}
                  style={{
                    animation: `weatherFirefly ${f.d} ease-in-out ${f.delay} infinite`,
                  }}
                >
                  <circle cx={f.x} cy={f.y} r="4.5" fill={profile.fireflyColor} opacity="0.28" />
                  <circle cx={f.x} cy={f.y} r="1.8" fill="#FFFFFF" />
                </g>
              ))}
            </svg>
          )}

          {/* Foreground Motion Rain Streaks & Canopy Drips */}
          {(activeFgRain || (locationIndex === 0 && rainIntensity > 0.18)) && (
            <RainParticles
              intensity={rainIntensity}
              windAngleDeg={windAngleDeg}
              layer="foreground"
              rainColor={profile.rainColor}
              showCanopyDrips={locationIndex === 0}
            />
          )}

          {/* Foreground Soft Bokeh Snowflakes */}
          {isSnowActive && (
            <SnowParticles
              intensity={snowIntensity}
              windAngleDeg={windAngleDeg}
              layer="foreground"
            />
          )}
        </div>
      )}
    </>
  );
};
