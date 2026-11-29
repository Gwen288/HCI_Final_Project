import {
  RainSeverity,
  TimeOfDayPhase,
  WeatherCondition,
  WeatherPreviewMode,
} from '../types/game';

/**
 * Trailbound Atmosphere, Weather & Day/Night Engine
 * -------------------------------------------------
 * Evaluates gradual, natural weather and time-of-day transitions across
 * all four Trailbound regions without affecting steps, Energy Cells, XP,
 * stamina, or automatic journey pause/resume state.
 */

export interface RegionAtmosphereProfile {
  locationIndex: 0 | 1 | 2 | 3;
  regionLabel: string;
  canopyShelter: number; // 0..1 (higher = softer rain & dappled canopy rays)
  windStrengthBase: number;
  windAngleDeg: number;
  mistBase: number;
  rainMistBoost: number;
  wetnessBoost: number;
  fireflyColor: string;
  fireflyDensity: number; // 0..1
  starDensity: number; // 0..1
  pollenColor: string;
  pollenDensity: number;
  sunBeamColor: string;
  nightSkyTop: string;
  nightSkyBottom: string;
  duskHorizonColor: string;
  lanternWarmthColor: string;
  rainColor: string;
}

export const REGION_ATMOSPHERE_PROFILES: Record<0 | 1 | 2 | 3, RegionAtmosphereProfile> = {
  // Region 1: Whispering Mossvale (Whispering Wilds)
  0: {
    locationIndex: 0,
    regionLabel: 'Whispering Wilds',
    canopyShelter: 0.65,
    windStrengthBase: 0.25,
    windAngleDeg: 5,
    mistBase: 0.08,
    rainMistBoost: 0.22,
    wetnessBoost: 1.0,
    fireflyColor: '#FEF08A',
    fireflyDensity: 1.0,
    starDensity: 0.35,
    pollenColor: '#FEF08A',
    pollenDensity: 0.85,
    sunBeamColor: 'rgba(254, 240, 138, 0.28)',
    nightSkyTop: 'rgba(8, 28, 24, 0.62)',
    nightSkyBottom: 'rgba(13, 44, 34, 0.26)',
    duskHorizonColor: 'rgba(251, 146, 60, 0.34)',
    lanternWarmthColor: 'rgba(253, 224, 71, 0.34)',
    rainColor: '#CBD5E1',
  },
  // Region 2: Sunken Lantern Marsh (Mossbridge)
  1: {
    locationIndex: 1,
    regionLabel: 'Mossbridge Crossing',
    canopyShelter: 0.22,
    windStrengthBase: 0.38,
    windAngleDeg: 10,
    mistBase: 0.28,
    rainMistBoost: 0.36,
    wetnessBoost: 1.3,
    fireflyColor: '#67E8F9',
    fireflyDensity: 0.72,
    starDensity: 0.52,
    pollenColor: '#A7F3D0',
    pollenDensity: 0.55,
    sunBeamColor: 'rgba(167, 243, 208, 0.24)',
    nightSkyTop: 'rgba(9, 32, 46, 0.64)',
    nightSkyBottom: 'rgba(15, 58, 66, 0.28)',
    duskHorizonColor: 'rgba(245, 158, 11, 0.30)',
    lanternWarmthColor: 'rgba(103, 232, 249, 0.34)',
    rainColor: '#A5F3FC',
  },
  // Region 3: Windcarved Sandstone Ridge (Emberfall Ruins)
  2: {
    locationIndex: 2,
    regionLabel: 'Emberfall Ruins',
    canopyShelter: 0.1,
    windStrengthBase: 0.56,
    windAngleDeg: 16,
    mistBase: 0.06,
    rainMistBoost: 0.24,
    wetnessBoost: 0.92,
    fireflyColor: '#FDBA74',
    fireflyDensity: 0.55,
    starDensity: 0.78,
    pollenColor: '#FED7AA',
    pollenDensity: 0.72,
    sunBeamColor: 'rgba(253, 186, 116, 0.30)',
    nightSkyTop: 'rgba(24, 18, 48, 0.66)',
    nightSkyBottom: 'rgba(49, 28, 56, 0.24)',
    duskHorizonColor: 'rgba(249, 115, 22, 0.38)',
    lanternWarmthColor: 'rgba(251, 146, 60, 0.36)',
    rainColor: '#E2E8F0',
  },
  // Region 4: Starfall Summit (Moonveil Highlands)
  3: {
    locationIndex: 3,
    regionLabel: 'Moonveil Highlands',
    canopyShelter: 0,
    windStrengthBase: 0.85,
    windAngleDeg: 24,
    mistBase: 0.24,
    rainMistBoost: 0.32,
    wetnessBoost: 1.05,
    fireflyColor: '#C7D2FE',
    fireflyDensity: 0.48,
    starDensity: 1.0,
    pollenColor: '#E0E7FF',
    pollenDensity: 0.65,
    sunBeamColor: 'rgba(224, 231, 255, 0.26)',
    nightSkyTop: 'rgba(15, 23, 54, 0.68)',
    nightSkyBottom: 'rgba(30, 41, 82, 0.24)',
    duskHorizonColor: 'rgba(217, 119, 6, 0.32)',
    lanternWarmthColor: 'rgba(165, 243, 252, 0.34)',
    rainColor: '#E0F2FE',
  },
};

export interface AtmosphereFrame {
  locationIndex: 0 | 1 | 2 | 3;
  profile: RegionAtmosphereProfile;
  weatherCondition: WeatherCondition;
  rainSeverity: RainSeverity;
  timeOfDay: TimeOfDayPhase;
  /** 0 = crisp daylight, 1 = full night */
  nightRatio: number;
  /** 0..1 warm golden sunset / twilight transition */
  duskRatio: number;
  /** 0..1 warm clear sunbeams & highlights */
  sunlightStrength: number;
  /** 0..1 cloud cover density for drifting sky clouds */
  cloudDensity: number;
  /** 0..1 gradual cloud / overcast shift preceding & during rain */
  overcastRatio: number;
  /** 0..1 active wind gusts driving streaks, foliage sway & leaves */
  windGustIntensity: number;
  /** 0..1 wind-blown leaf / spore / petal density */
  leafParticleDensity: number;
  /** 0..1 smooth rain intensity (0 = dry, ~0.2 = drizzle, ~0.55 = moderate, ~0.9 = heavy) */
  rainIntensity: number;
  /** 0..1 damp sheen & puddle visibility on ground */
  wetnessRatio: number;
  /** 0..1 ambient fog / mist drift */
  mistOpacity: number;
  /** Wind strength 0..1 & rain slant angle in degrees */
  windStrength: number;
  windAngleDeg: number;
  /** Night sky stars, fireflies, moonbeams & readability floor */
  starOpacity: number;
  fireflyOpacity: number;
  moonlightStrength: number;
  /** Guaranteed readability lift near ground & trail so night never blacks out path/character */
  nightReadabilityLift: number;
  /** Subtle hero posture / sway reaction */
  heroWindSwayDeg: number;
  heroRainBraceDeg: number;
  heroLanternGlow: number;
  atmosphereLabel: string;
}

const DAY_NIGHT_CYCLE_MS = 180_000; // 3 minutes smooth continuous day -> dusk -> night -> dawn
const WEATHER_CYCLE_MS = 108_000; // ~1m48s smooth clear -> windy -> cloudy -> overcast -> rain -> clear

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function getWeatherPreviewLabel(mode: WeatherPreviewMode): string {
  switch (mode) {
    case 'clear_day':
      return 'Sunny / Clear';
    case 'cloudy_day':
      return 'Cloudy Skies';
    case 'overcast_day':
      return 'Overcast';
    case 'windy_day':
      return 'Windy Gusts';
    case 'drizzle_day':
      return 'Light Rain';
    case 'heavy_rain_day':
      return 'Heavy Rain';
    case 'sunset_dusk':
      return 'Sunset / Dusk';
    case 'clear_night':
      return 'Starlit Night';
    case 'rainy_night':
      return 'Rainy Night';
    case 'auto':
    default:
      return 'Natural Auto Cycle';
  }
}

export function evaluateAtmosphereFrame(params: {
  locationIndex: 0 | 1 | 2 | 3;
  nowMs: number;
  runSeed?: number;
  previewMode?: WeatherPreviewMode;
}): AtmosphereFrame {
  const { locationIndex, nowMs, runSeed = 48271, previewMode = 'auto' } = params;
  const profile = REGION_ATMOSPHERE_PROFILES[locationIndex];

  // Phase offsets seeded gently so each realm & expedition starts organically in clear/warm light
  const seedShiftMs = (runSeed % 17) * 1400 + locationIndex * 23_000;
  const cycleU =
    (((nowMs + seedShiftMs) % DAY_NIGHT_CYCLE_MS) + DAY_NIGHT_CYCLE_MS) %
    DAY_NIGHT_CYCLE_MS /
    DAY_NIGHT_CYCLE_MS;
  const weatherU =
    (((nowMs + seedShiftMs * 0.7) % WEATHER_CYCLE_MS) + WEATHER_CYCLE_MS) %
    WEATHER_CYCLE_MS /
    WEATHER_CYCLE_MS;

  let nightRatio = 0;
  let duskRatio = 0;
  let rainRaw = 0;
  let overcastBase = 0;
  let cloudBase = 0.14;
  let windGustBase = profile.windStrengthBase * 0.38;

  if (previewMode === 'auto') {
    // Day (0.00..0.44) -> Dusk (0.44..0.58) -> Night (0.58..0.86) -> Dawn (0.86..1.00)
    if (cycleU < 0.44) {
      nightRatio = 0;
      duskRatio = 0;
    } else if (cycleU < 0.58) {
      const u = (cycleU - 0.44) / 0.14;
      duskRatio = Math.sin(u * Math.PI);
      nightRatio = smoothstep(0.45, 0.98, u);
    } else if (cycleU < 0.86) {
      nightRatio = 1;
      duskRatio = 0;
    } else {
      const u = (cycleU - 0.86) / 0.14;
      nightRatio = 1 - smoothstep(0.02, 0.75, u);
      duskRatio = Math.sin(u * Math.PI) * 0.65;
    }

    // Gradual weather envelope hitting all 5 states smoothly:
    // 0.00..0.24 clear -> 0.24..0.38 windy gusts -> 0.38..0.50 cloudy ->
    // 0.50..0.58 overcast buildup -> 0.58..0.70 drizzle -> 0.70..0.84 heavy rain ->
    // 0.84..0.94 tapering -> 0.94..1.00 clear
    if (weatherU < 0.24) {
      cloudBase = 0.12 + smoothstep(0.16, 0.24, weatherU) * 0.16;
      overcastBase = 0;
      windGustBase = profile.windStrengthBase * 0.32 + smoothstep(0.18, 0.24, weatherU) * 0.22;
      rainRaw = 0;
    } else if (weatherU < 0.38) {
      const gustCurve = Math.sin(((weatherU - 0.24) / 0.14) * Math.PI);
      windGustBase = 0.52 + gustCurve * 0.42;
      cloudBase = 0.32 + gustCurve * 0.18;
      overcastBase = 0.14 + gustCurve * 0.14;
      rainRaw = 0;
    } else if (weatherU < 0.50) {
      const u = (weatherU - 0.38) / 0.12;
      cloudBase = 0.48 + smoothstep(0, 1, u) * 0.34;
      overcastBase = 0.32 + smoothstep(0, 1, u) * 0.26;
      windGustBase = 0.34;
      rainRaw = 0;
    } else if (weatherU < 0.58) {
      const u = (weatherU - 0.50) / 0.08;
      cloudBase = 0.84 + u * 0.14;
      overcastBase = 0.68 + u * 0.18;
      windGustBase = 0.46;
      rainRaw = smoothstep(0.7, 1.0, u) * 0.04;
    } else if (weatherU < 0.70) {
      const u = (weatherU - 0.58) / 0.12;
      cloudBase = 0.96;
      overcastBase = 0.82 + u * 0.1;
      windGustBase = 0.48 + u * 0.16;
      rainRaw = 0.16 + smoothstep(0, 1, u) * 0.42;
    } else if (weatherU < 0.84) {
      const peakCurve = Math.sin(((weatherU - 0.70) / 0.14) * Math.PI);
      cloudBase = 1;
      overcastBase = 0.9 + peakCurve * 0.1;
      windGustBase = 0.62 + peakCurve * 0.22;
      const regionalCap = locationIndex === 0 ? 0.62 : locationIndex === 2 ? 0.74 : 0.92;
      rainRaw = 0.56 + peakCurve * (regionalCap - 0.56);
    } else if (weatherU < 0.94) {
      const u = (weatherU - 0.84) / 0.10;
      rainRaw = (1 - smoothstep(0, 0.85, u)) * 0.52;
      overcastBase = (1 - smoothstep(0.15, 1, u)) * 0.86;
      cloudBase = 0.95 - smoothstep(0.2, 1, u) * 0.76;
      windGustBase = 0.42 - smoothstep(0.2, 1, u) * 0.22;
    } else {
      cloudBase = 0.14;
      overcastBase = 0;
      windGustBase = profile.windStrengthBase * 0.3;
      rainRaw = 0;
    }
  } else {
    switch (previewMode) {
      case 'clear_day':
        nightRatio = 0;
        duskRatio = 0;
        rainRaw = 0;
        overcastBase = 0;
        cloudBase = 0.16;
        windGustBase = profile.windStrengthBase * 0.3;
        break;
      case 'cloudy_day':
        nightRatio = 0;
        duskRatio = 0;
        rainRaw = 0;
        overcastBase = 0.42;
        cloudBase = 0.74;
        windGustBase = 0.32;
        break;
      case 'overcast_day':
        nightRatio = 0;
        duskRatio = 0;
        rainRaw = 0;
        overcastBase = 0.82;
        cloudBase = 0.96;
        windGustBase = 0.42;
        break;
      case 'windy_day':
        nightRatio = 0;
        duskRatio = 0;
        rainRaw = 0;
        overcastBase = 0.2;
        cloudBase = 0.36;
        windGustBase = 0.92;
        break;
      case 'drizzle_day':
        nightRatio = 0;
        duskRatio = 0;
        rainRaw = 0.3;
        overcastBase = 0.62;
        cloudBase = 0.86;
        windGustBase = 0.44;
        break;
      case 'heavy_rain_day':
        nightRatio = 0;
        duskRatio = 0;
        rainRaw = locationIndex === 0 ? 0.68 : 0.92;
        overcastBase = 0.94;
        cloudBase = 1;
        windGustBase = 0.76;
        break;
      case 'sunset_dusk':
        nightRatio = 0.28;
        duskRatio = 0.94;
        rainRaw = 0;
        overcastBase = 0.08;
        cloudBase = 0.28;
        windGustBase = 0.28;
        break;
      case 'clear_night':
        nightRatio = 1;
        duskRatio = 0;
        rainRaw = 0;
        overcastBase = 0;
        cloudBase = 0.1;
        windGustBase = profile.windStrengthBase * 0.32;
        break;
      case 'rainy_night':
        nightRatio = 1;
        duskRatio = 0;
        rainRaw = locationIndex === 0 ? 0.6 : 0.86;
        overcastBase = 0.88;
        cloudBase = 0.98;
        windGustBase = 0.68;
        break;
    }
  }

  const rainIntensity = clamp01(rainRaw);
  const overcastRatio = clamp01(Math.max(overcastBase, rainIntensity * 0.92));
  const cloudDensity = clamp01(Math.max(cloudBase, overcastRatio));
  const windGustIntensity = clamp01(Math.max(windGustBase, rainIntensity * 0.55));
  const weatherCondition: WeatherCondition =
    rainIntensity > 0.04
      ? 'rain'
      : overcastRatio >= 0.65
      ? 'overcast'
      : windGustIntensity >= 0.52
      ? 'windy'
      : cloudDensity >= 0.42 || overcastRatio >= 0.28
      ? 'cloudy'
      : 'clear';
  const rainSeverity: RainSeverity =
    rainIntensity <= 0.04
      ? 'none'
      : rainIntensity < 0.34
      ? 'drizzle'
      : rainIntensity < 0.68
      ? 'moderate'
      : 'heavy';

  const timeOfDay: TimeOfDayPhase =
    nightRatio >= 0.72
      ? 'night'
      : previewMode === 'sunset_dusk' || (duskRatio >= 0.25 && cycleU < 0.65)
      ? 'dusk'
      : duskRatio >= 0.2 && cycleU >= 0.85
      ? 'dawn'
      : 'day';

  const sunlightStrength = clamp01(
    (1 - nightRatio) * (1 - overcastRatio * 0.88) * (1 - duskRatio * 0.35)
  );
  const wetnessRatio = clamp01(
    rainIntensity * profile.wetnessBoost + (locationIndex === 1 ? 0.14 : 0)
  );
  const mistOpacity = clamp01(
    profile.mistBase +
      rainIntensity * profile.rainMistBoost +
      overcastRatio * 0.16 +
      nightRatio * (locationIndex === 1 ? 0.16 : 0.06)
  );
  const windStrength = clamp01(
    Math.max(profile.windStrengthBase, windGustIntensity) + rainIntensity * 0.22
  );
  const windAngleDeg =
    profile.windAngleDeg + windGustIntensity * 12 + rainIntensity * (locationIndex === 3 ? 8 : 4);
  const leafParticleDensity = clamp01(
    windGustIntensity * (1 - rainIntensity * 0.35)
  );
  const starOpacity = clamp01(nightRatio * (1 - overcastRatio * 0.88) * profile.starDensity);
  const fireflyOpacity = clamp01(
    (nightRatio * 0.9 + duskRatio * 0.45) *
      (1 - rainIntensity * 0.75) *
      (1 - windGustIntensity * 0.35) *
      profile.fireflyDensity
  );
  const moonlightStrength = clamp01(nightRatio * (1 - overcastRatio * 0.45));
  // Keep path & character silhouette crisp even at deepest night or storm
  const nightReadabilityLift = clamp01(0.42 + nightRatio * 0.58);

  const gustWave = Math.sin((nowMs / 1000) * (1.2 + windStrength * 2.1));
  const heroWindSwayDeg = gustWave * windStrength * 3.1;
  const heroRainBraceDeg = rainIntensity > 0.45 ? 2.6 * rainIntensity : 0;
  const heroLanternGlow = clamp01(nightRatio * 0.85 + duskRatio * 0.35);

  const todText =
    timeOfDay === 'night'
      ? 'Night'
      : timeOfDay === 'dusk'
      ? 'Sunset'
      : timeOfDay === 'dawn'
      ? 'Dawn'
      : 'Day';
  const wxText =
    rainSeverity === 'heavy'
      ? 'Heavy Rain'
      : rainSeverity === 'moderate'
      ? 'Rain'
      : rainSeverity === 'drizzle'
      ? 'Light Rain'
      : weatherCondition === 'overcast'
      ? 'Overcast'
      : weatherCondition === 'windy'
      ? 'Windy'
      : weatherCondition === 'cloudy'
      ? 'Cloudy'
      : 'Sunny';

  return {
    locationIndex,
    profile,
    weatherCondition,
    rainSeverity,
    timeOfDay,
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
    windStrength,
    windAngleDeg,
    starOpacity,
    fireflyOpacity,
    moonlightStrength,
    nightReadabilityLift,
    heroWindSwayDeg,
    heroRainBraceDeg,
    heroLanternGlow,
    atmosphereLabel: `${wxText} · ${todText}`,
  };
}
