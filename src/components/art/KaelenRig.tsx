import React, { useEffect, useState } from 'react';
import { CharacterId } from '../../types/game';
import { useProcessedSprite } from './TransparentSprite';

export interface KaelenLegDef {
  id: string;
  layer: 'far' | 'near';
  pivotX: number;
  pivotY: number;
  phaseOffsetRad: number;
  maxSwingDeg: number;
  maxLiftPct: number;
  clipPoly: ReadonlyArray<readonly [number, number]>;
  erasePoly: ReadonlyArray<readonly [number, number]>;
}

export const KAELEN_STAGE_RIGS: Record<1 | 2 | 3 | 4 | 5, readonly KaelenLegDef[]> = {
  // Stage 1: Quadruped fawn
  1: [
    {
      id: 'hindFar',
      layer: 'far',
      pivotX: 0.44,
      pivotY: 0.79,
      phaseOffsetRad: 0.25 * Math.PI,
      maxSwingDeg: 17,
      maxLiftPct: 4.4,
      clipPoly: [
        [0.37, 0.77],
        [0.54, 0.77],
        [0.54, 0.985],
        [0.37, 0.985],
      ],
      erasePoly: [
        [0.37, 0.805],
        [0.54, 0.805],
        [0.54, 0.99],
        [0.37, 0.99],
      ],
    },
    {
      id: 'foreFar',
      layer: 'far',
      pivotX: 0.77,
      pivotY: 0.73,
      phaseOffsetRad: Math.PI,
      maxSwingDeg: 18,
      maxLiftPct: 4.8,
      clipPoly: [
        [0.72, 0.7],
        [0.94, 0.7],
        [0.94, 0.995],
        [0.72, 0.995],
      ],
      erasePoly: [
        [0.725, 0.745],
        [0.94, 0.745],
        [0.94, 0.995],
        [0.725, 0.995],
      ],
    },
    {
      id: 'hindNear',
      layer: 'near',
      pivotX: 0.31,
      pivotY: 0.73,
      phaseOffsetRad: 1.25 * Math.PI,
      maxSwingDeg: 18,
      maxLiftPct: 4.8,
      clipPoly: [
        [0.15, 0.78],
        [0.22, 0.71],
        [0.37, 0.71],
        [0.37, 1.0],
        [0.15, 1.0],
      ],
      erasePoly: [
        [0.16, 0.785],
        [0.23, 0.745],
        [0.37, 0.745],
        [0.37, 1.0],
        [0.16, 1.0],
      ],
    },
    {
      id: 'foreNear',
      layer: 'near',
      pivotX: 0.65,
      pivotY: 0.7,
      phaseOffsetRad: 0,
      maxSwingDeg: 19,
      maxLiftPct: 5.0,
      clipPoly: [
        [0.56, 0.68],
        [0.73, 0.68],
        [0.73, 1.0],
        [0.56, 1.0],
      ],
      erasePoly: [
        [0.565, 0.715],
        [0.725, 0.715],
        [0.725, 1.0],
        [0.565, 1.0],
      ],
    },
  ],

  // Stage 2: Satchel quadruped stag
  2: [
    {
      id: 'hindFar',
      layer: 'far',
      pivotX: 0.48,
      pivotY: 0.81,
      phaseOffsetRad: 0.25 * Math.PI,
      maxSwingDeg: 17,
      maxLiftPct: 4.4,
      clipPoly: [
        [0.41, 0.79],
        [0.59, 0.79],
        [0.59, 0.99],
        [0.41, 0.99],
      ],
      erasePoly: [
        [0.415, 0.825],
        [0.585, 0.825],
        [0.585, 0.995],
        [0.415, 0.995],
      ],
    },
    {
      id: 'foreFar',
      layer: 'far',
      pivotX: 0.81,
      pivotY: 0.73,
      phaseOffsetRad: Math.PI,
      maxSwingDeg: 18,
      maxLiftPct: 4.8,
      clipPoly: [
        [0.75, 0.7],
        [0.97, 0.7],
        [0.97, 0.995],
        [0.75, 0.995],
      ],
      erasePoly: [
        [0.755, 0.745],
        [0.97, 0.745],
        [0.97, 0.995],
        [0.755, 0.995],
      ],
    },
    {
      id: 'hindNear',
      layer: 'near',
      pivotX: 0.37,
      pivotY: 0.75,
      phaseOffsetRad: 1.25 * Math.PI,
      maxSwingDeg: 18,
      maxLiftPct: 4.8,
      clipPoly: [
        [0.22, 0.78],
        [0.28, 0.73],
        [0.42, 0.73],
        [0.42, 1.0],
        [0.22, 1.0],
      ],
      erasePoly: [
        [0.225, 0.785],
        [0.28, 0.765],
        [0.415, 0.765],
        [0.415, 1.0],
        [0.225, 1.0],
      ],
    },
    {
      id: 'foreNear',
      layer: 'near',
      pivotX: 0.67,
      pivotY: 0.73,
      phaseOffsetRad: 0,
      maxSwingDeg: 19,
      maxLiftPct: 5.0,
      clipPoly: [
        [0.6, 0.71],
        [0.75, 0.71],
        [0.75, 1.0],
        [0.6, 1.0],
      ],
      erasePoly: [
        [0.6, 0.745],
        [0.75, 0.745],
        [0.75, 1.0],
        [0.6, 1.0],
      ],
    },
  ],

  // Stage 3: Upright woodland ranger (biped)
  3: [
    {
      id: 'legBack',
      layer: 'far',
      pivotX: 0.51,
      pivotY: 0.73,
      phaseOffsetRad: Math.PI,
      maxSwingDeg: 21,
      maxLiftPct: 5.6,
      clipPoly: [
        [0.35, 0.84],
        [0.44, 0.72],
        [0.59, 0.72],
        [0.59, 1.0],
        [0.35, 1.0],
      ],
      erasePoly: [
        [0.35, 0.85],
        [0.44, 0.74],
        [0.59, 0.74],
        [0.59, 1.0],
        [0.35, 1.0],
      ],
    },
    {
      id: 'legFront',
      layer: 'near',
      pivotX: 0.76,
      pivotY: 0.71,
      phaseOffsetRad: 0,
      maxSwingDeg: 21,
      maxLiftPct: 5.6,
      clipPoly: [
        [0.68, 0.69],
        [0.98, 0.69],
        [0.98, 1.0],
        [0.68, 1.0],
      ],
      erasePoly: [
        [0.68, 0.735],
        [0.98, 0.735],
        [0.98, 1.0],
        [0.68, 1.0],
      ],
    },
  ],

  // Stage 4: Sun-crested stag guardian (quadruped)
  4: [
    {
      id: 'hindFar',
      layer: 'far',
      pivotX: 0.46,
      pivotY: 0.75,
      phaseOffsetRad: 0.25 * Math.PI,
      maxSwingDeg: 17,
      maxLiftPct: 4.5,
      clipPoly: [
        [0.38, 0.73],
        [0.54, 0.73],
        [0.54, 0.97],
        [0.38, 0.97],
      ],
      erasePoly: [
        [0.38, 0.765],
        [0.54, 0.765],
        [0.54, 0.975],
        [0.38, 0.975],
      ],
    },
    {
      id: 'foreFar',
      layer: 'far',
      pivotX: 0.74,
      pivotY: 0.7,
      phaseOffsetRad: Math.PI,
      maxSwingDeg: 18,
      maxLiftPct: 4.8,
      clipPoly: [
        [0.69, 0.69],
        [0.9, 0.69],
        [0.9, 0.985],
        [0.69, 0.985],
      ],
      erasePoly: [
        [0.695, 0.72],
        [0.9, 0.72],
        [0.9, 0.985],
        [0.695, 0.985],
      ],
    },
    {
      id: 'hindNear',
      layer: 'near',
      pivotX: 0.32,
      pivotY: 0.72,
      phaseOffsetRad: 1.25 * Math.PI,
      maxSwingDeg: 18,
      maxLiftPct: 4.8,
      clipPoly: [
        [0.15, 0.77],
        [0.24, 0.71],
        [0.38, 0.71],
        [0.38, 0.995],
        [0.15, 0.995],
      ],
      erasePoly: [
        [0.155, 0.78],
        [0.24, 0.74],
        [0.38, 0.74],
        [0.38, 0.995],
        [0.155, 0.995],
      ],
    },
    {
      id: 'foreNear',
      layer: 'near',
      pivotX: 0.58,
      pivotY: 0.68,
      phaseOffsetRad: 0,
      maxSwingDeg: 19,
      maxLiftPct: 5.0,
      clipPoly: [
        [0.51, 0.66],
        [0.64, 0.66],
        [0.64, 1.0],
        [0.51, 1.0],
      ],
      erasePoly: [
        [0.51, 0.7],
        [0.64, 0.7],
        [0.64, 1.0],
        [0.51, 1.0],
      ],
    },
  ],

  // Stage 5: Paragon guardian (3 visible legs; polygons keep claws & left cloak intact)
  5: [
    {
      id: 'legBackLeft',
      layer: 'far',
      pivotX: 0.37,
      pivotY: 0.73,
      phaseOffsetRad: 0.15 * Math.PI,
      maxSwingDeg: 18,
      maxLiftPct: 4.6,
      clipPoly: [
        [0.22, 0.84],
        [0.29, 0.72],
        [0.42, 0.72],
        [0.42, 0.985],
        [0.22, 0.985],
      ],
      erasePoly: [
        [0.22, 0.85],
        [0.29, 0.745],
        [0.42, 0.745],
        [0.42, 0.985],
        [0.22, 0.985],
      ],
    },
    {
      id: 'legMid',
      layer: 'near',
      pivotX: 0.55,
      pivotY: 0.71,
      phaseOffsetRad: Math.PI,
      maxSwingDeg: 20,
      maxLiftPct: 5.2,
      clipPoly: [
        [0.43, 0.76],
        [0.52, 0.72],
        [0.65, 0.72],
        [0.65, 1.0],
        [0.43, 1.0],
      ],
      erasePoly: [
        [0.43, 0.765],
        [0.52, 0.735],
        [0.65, 0.735],
        [0.65, 1.0],
        [0.43, 1.0],
      ],
    },
    {
      id: 'legRight',
      layer: 'near',
      pivotX: 0.74,
      pivotY: 0.7,
      phaseOffsetRad: 0,
      maxSwingDeg: 20,
      maxLiftPct: 5.2,
      clipPoly: [
        [0.67, 0.7],
        [0.85, 0.7],
        [0.94, 0.76],
        [0.94, 0.98],
        [0.67, 0.98],
      ],
      erasePoly: [
        [0.67, 0.725],
        [0.85, 0.725],
        [0.94, 0.77],
        [0.94, 0.98],
        [0.67, 0.98],
      ],
    },
  ],
};

const FLAME_BIPED_LEGS_BASE: readonly KaelenLegDef[] = [
  {
    id: 'legFar',
    layer: 'far',
    pivotX: 0.61,
    pivotY: 0.71,
    phaseOffsetRad: Math.PI,
    maxSwingDeg: 16,
    maxLiftPct: 4.5,
    clipPoly: [
      [0.50, 0.69],
      [0.77, 0.69],
      [0.77, 1.0],
      [0.50, 1.0],
    ],
    erasePoly: [
      [0.51, 0.73],
      [0.76, 0.73],
      [0.76, 1.0],
      [0.51, 1.0],
    ],
  },
  {
    id: 'legNear',
    layer: 'near',
    pivotX: 0.39,
    pivotY: 0.71,
    phaseOffsetRad: 0,
    maxSwingDeg: 17,
    maxLiftPct: 4.8,
    clipPoly: [
      [0.27, 0.69],
      [0.50, 0.69],
      [0.50, 1.0],
      [0.27, 1.0],
    ],
    erasePoly: [
      [0.28, 0.73],
      [0.49, 0.73],
      [0.49, 1.0],
      [0.28, 1.0],
    ],
  },
];

export const LYRA_STAGE_RIGS: Record<1 | 2 | 3 | 4 | 5, readonly KaelenLegDef[]> = {
  1: FLAME_BIPED_LEGS_BASE,
  2: FLAME_BIPED_LEGS_BASE,
  3: FLAME_BIPED_LEGS_BASE,
  4: FLAME_BIPED_LEGS_BASE,
  5: FLAME_BIPED_LEGS_BASE,
};

const FROST_QUADRUPED_LEGS_BASE: readonly KaelenLegDef[] = [
  {
    id: 'hindFar',
    layer: 'far',
    pivotX: 0.44,
    pivotY: 0.75,
    phaseOffsetRad: 0.25 * Math.PI,
    maxSwingDeg: 17,
    maxLiftPct: 4.4,
    clipPoly: [
      [0.36, 0.72],
      [0.53, 0.72],
      [0.53, 0.99],
      [0.36, 0.99],
    ],
    erasePoly: [
      [0.37, 0.76],
      [0.52, 0.76],
      [0.52, 0.99],
      [0.37, 0.99],
    ],
  },
  {
    id: 'foreFar',
    layer: 'far',
    pivotX: 0.76,
    pivotY: 0.73,
    phaseOffsetRad: Math.PI,
    maxSwingDeg: 18,
    maxLiftPct: 4.8,
    clipPoly: [
      [0.67, 0.70],
      [0.89, 0.70],
      [0.89, 0.995],
      [0.67, 0.995],
    ],
    erasePoly: [
      [0.68, 0.74],
      [0.88, 0.74],
      [0.88, 0.995],
      [0.68, 0.995],
    ],
  },
  {
    id: 'hindNear',
    layer: 'near',
    pivotX: 0.29,
    pivotY: 0.72,
    phaseOffsetRad: 1.25 * Math.PI,
    maxSwingDeg: 18,
    maxLiftPct: 4.8,
    clipPoly: [
      [0.19, 0.69],
      [0.37, 0.69],
      [0.37, 1.0],
      [0.19, 1.0],
    ],
    erasePoly: [
      [0.20, 0.74],
      [0.36, 0.74],
      [0.36, 1.0],
      [0.20, 1.0],
    ],
  },
  {
    id: 'foreNear',
    layer: 'near',
    pivotX: 0.59,
    pivotY: 0.71,
    phaseOffsetRad: 0,
    maxSwingDeg: 19,
    maxLiftPct: 5.0,
    clipPoly: [
      [0.50, 0.68],
      [0.68, 0.68],
      [0.68, 1.0],
      [0.50, 1.0],
    ],
    erasePoly: [
      [0.51, 0.73],
      [0.67, 0.73],
      [0.67, 1.0],
      [0.51, 1.0],
    ],
  },
];

export const ORIN_STAGE_RIGS: Record<1 | 2 | 3 | 4 | 5, readonly KaelenLegDef[]> = {
  1: FROST_QUADRUPED_LEGS_BASE,
  2: FROST_QUADRUPED_LEGS_BASE,
  3: FROST_QUADRUPED_LEGS_BASE,
  4: FROST_QUADRUPED_LEGS_BASE,
  5: FROST_QUADRUPED_LEGS_BASE,
};

export const CHARACTER_STAGE_RIGS: Record<
  CharacterId,
  Record<1 | 2 | 3 | 4 | 5, readonly KaelenLegDef[]>
> = {
  kaelen: KAELEN_STAGE_RIGS,
  lyra: LYRA_STAGE_RIGS,
  orin: ORIN_STAGE_RIGS,
};

export interface KaelenLegPose {
  rotateDeg: number;
  liftPct: number;
  slideXPct: number;
  swing: number;
  isPassing: boolean;
}

/**
 * Pure kinematic solver for an individual Kaelen leg:
 *   - Negative rotation around upper hip/shoulder swings the foot FORWARD (+X).
 *   - Passing half of stride (`cos > 0`) visibly lifts the hoof/paw clear of the ground.
 *   - Stance half of stride (`cos <= 0`) keeps the hoof/paw planted on the path surface.
 */
export function evaluateKaelenLegPose(
  leg: KaelenLegDef,
  params: {
    walkCycleRad: number;
    amplitude: number;
    isStairs: boolean;
    kneeBend?: number;
    seatedRatio?: number;
  }
): KaelenLegPose {
  const amp = Math.max(0, Math.min(1, params.amplitude));
  const knee = Math.max(0, Math.min(1, params.kneeBend ?? 0));
  const seat = Math.max(0, Math.min(1, params.seatedRatio ?? 0));

  const theta = params.walkCycleRad + leg.phaseOffsetRad;
  const swing = amp > 0.01 ? Math.sin(theta) * amp : 0;
  const passing = amp > 0.01 ? Math.cos(theta) * amp : 0;
  const isPassing = passing > 0.02;

  const stairBoost = params.isStairs ? 1.42 : 1.0;
  let rotateDeg = -swing * leg.maxSwingDeg;
  let liftPct = isPassing ? Math.pow(passing, 0.75) * leg.maxLiftPct * stairBoost : 0;
  const slideXPct = swing * 1.4;

  // Dynamic jump crouch/tuck
  if (knee > 0.02 && seat <= 0.02) {
    const tuckSign = leg.phaseOffsetRad === 0 ? -1 : 1;
    rotateDeg += tuckSign * knee * 12;
    liftPct += knee * 3.0;
  }

  // Seated onto campfire chair cushion
  if (seat > 0.02) {
    rotateDeg = -seat * 24;
    liftPct = -seat * 1.8;
  }

  return {
    rotateDeg: rotateDeg === 0 ? 0 : rotateDeg,
    liftPct: liftPct === 0 ? 0 : liftPct,
    slideXPct: slideXPct === 0 ? 0 : slideXPct,
    swing: swing === 0 ? 0 : swing,
    isPassing,
  };
}

interface SplitRigAssets {
  torsoUrl: string;
  legs: Array<{ def: KaelenLegDef; url: string }>;
  /** Transparent bottom padding (%) in source sprite so painted feet sit flush on ground. */
  footBottomPadPct: number;
}

const rigCache = new Map<string, SplitRigAssets>();
const rigPending = new Map<string, Promise<SplitRigAssets>>();

function buildPolygonPath(
  ctx: CanvasRenderingContext2D,
  poly: ReadonlyArray<readonly [number, number]>,
  w: number,
  h: number
) {
  ctx.beginPath();
  poly.forEach(([nx, ny], idx) => {
    const px = nx * w;
    const py = ny * h;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
}

function buildSplitRig(
  cacheKey: string,
  objectUrl: string,
  legDefs: readonly KaelenLegDef[]
): Promise<SplitRigAssets> {
  const cached = rigCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  const inFlight = rigPending.get(cacheKey);
  if (inFlight) return inFlight;

  const promise = new Promise<SplitRigAssets>((resolve, reject) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      reject(new Error('No DOM'));
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;

        const torsoCanvas = document.createElement('canvas');
        torsoCanvas.width = w;
        torsoCanvas.height = h;
        const tCtx = torsoCanvas.getContext('2d');
        if (!tCtx) {
          resolve({ torsoUrl: objectUrl, legs: [], footBottomPadPct: 0 });
          return;
        }
        tCtx.drawImage(img, 0, 0);

        // Scan lowest opaque pixel row so characters with transparent bottom margins never float in mid-air
        let footBottomPadPct = 0;
        try {
          const imgData = tCtx.getImageData(0, 0, w, h).data;
          let lastOpaqueRow = h - 1;
          for (let y = h - 1; y >= 0; y--) {
            let found = false;
            const rowStart = y * w * 4;
            for (let x = 0; x < w; x += 2) {
              if (imgData[rowStart + x * 4 + 3] > 20) {
                found = true;
                break;
              }
            }
            if (found) {
              lastOpaqueRow = y;
              break;
            }
          }
          footBottomPadPct = Math.max(0, Math.min(15, ((h - 1 - lastOpaqueRow) / h) * 100));
        } catch {
          footBottomPadPct = 0;
        }

        const legUrls: Array<{ def: KaelenLegDef; url: string }> = [];
        for (const leg of legDefs) {
          const legCanvas = document.createElement('canvas');
          legCanvas.width = w;
          legCanvas.height = h;
          const lCtx = legCanvas.getContext('2d');
          if (!lCtx) continue;

          lCtx.save();
          buildPolygonPath(lCtx, leg.clipPoly, w, h);
          lCtx.clip();
          lCtx.drawImage(img, 0, 0);
          lCtx.restore();

          legUrls.push({
            def: leg,
            url: legCanvas.toDataURL('image/png'),
          });

          // Erase lower leg from torso layer while preserving upper fur/cloak overlap above erasePoly
          tCtx.save();
          tCtx.globalCompositeOperation = 'destination-out';
          buildPolygonPath(tCtx, leg.erasePoly, w, h);
          tCtx.fill();
          tCtx.restore();
        }

        const result: SplitRigAssets = {
          torsoUrl: torsoCanvas.toDataURL('image/png'),
          legs: legUrls,
          footBottomPadPct,
        };
        rigCache.set(cacheKey, result);
        resolve(result);
      } catch {
        resolve({ torsoUrl: objectUrl, legs: [], footBottomPadPct: 0 });
      }
    };
    img.onerror = () => resolve({ torsoUrl: objectUrl, legs: [], footBottomPadPct: 0 });
    img.src = objectUrl;
  });

  rigPending.set(cacheKey, promise);
  return promise;
}

interface KaelenWalkRigProps {
  characterId?: CharacterId;
  src: string;
  stage: 1 | 2 | 3 | 4 | 5;
  alt: string;
  walkCycleRad?: number;
  stridePhase?: number;
  isWalking: boolean;
  isStairs: boolean;
  kneeBend?: number;
  seatedRatio?: number;
  reclineDeg?: number;
  breathOffsetPx?: number;
  children?: React.ReactNode;
}

export const KaelenWalkRig: React.FC<KaelenWalkRigProps> = ({
  characterId = 'kaelen',
  src,
  stage,
  alt,
  walkCycleRad,
  stridePhase = 0,
  isWalking,
  isStairs,
  kneeBend = 0,
  seatedRatio = 0,
  reclineDeg = 0,
  breathOffsetPx = 0,
  children,
}) => {
  const processed = useProcessedSprite(src);
  const [rig, setRig] = useState<SplitRigAssets | null>(null);

  useEffect(() => {
    if (!processed) return;
    let cancelled = false;
    const key = `${characterId}::${src}::stage${stage}`;
    const existing = rigCache.get(key);
    if (existing) {
      setRig(existing);
      return;
    }
    const legDefs = CHARACTER_STAGE_RIGS[characterId][stage];
    buildSplitRig(key, processed.objectUrl, legDefs).then((res) => {
      if (!cancelled) setRig(res);
    });
    return () => {
      cancelled = true;
    };
  }, [processed, characterId, src, stage]);

  // Continuous cycle angle drives alternating swing/passing lift cleanly; falls back cleanly to stridePhase
  const activeWalking = isWalking || Math.abs(stridePhase) > 0.02;
  const theta =
    walkCycleRad !== undefined && activeWalking
      ? walkCycleRad
      : Math.asin(Math.max(-1, Math.min(1, stridePhase)));

  const amplitude = activeWalking
    ? Math.max(0.25, Math.min(1, Math.max(Math.abs(stridePhase), isWalking ? 0.9 : 0)))
    : 0;

  // Double-frequency subtle torso weight drop over planted legs (0% ground lift on container!)
  const torsoWeightY = activeWalking
    ? -Math.abs(Math.sin(theta)) * (isStairs ? 1.8 : 1.2) * amplitude
    : 0;
  const torsoForwardPitchDeg = activeWalking ? amplitude * (isStairs ? 1.8 : 1.2) : 0;
  const seatDropPct = seatedRatio > 0.02 ? seatedRatio * 6.5 : kneeBend * 3.5;
  const seatLeanDeg = seatedRatio > 0.02 ? reclineDeg * 0.58 * seatedRatio : 0;

  const legDefs = rig?.legs ?? [];
  const farLegs = legDefs.filter((l) => l.def.layer === 'far');
  const nearLegs = legDefs.filter((l) => l.def.layer === 'near');

  if (!rig || rig.legs.length === 0) {
    return (
      <div className="relative w-full h-full">
        <img
          src={processed ? processed.objectUrl : src}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={false}
          style={{ opacity: processed ? 1 : 0, transition: 'opacity 120ms ease-out' }}
          className="relative z-10 w-full h-full object-contain object-bottom drop-shadow-[0_3px_6px_rgba(15,23,42,0.28)] select-none"
        />
        {children}
      </div>
    );
  }

  const renderLeg = ({ def, url }: { def: KaelenLegDef; url: string }) => {
    const pose = evaluateKaelenLegPose(def, {
      walkCycleRad: theta,
      amplitude,
      isStairs,
      kneeBend,
      seatedRatio,
    });
    return (
      <img
        key={def.id}
        src={url}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none select-none"
        style={{
          zIndex: def.layer === 'far' ? 8 : 9,
          transformOrigin: `${(def.pivotX * 100).toFixed(1)}% ${(def.pivotY * 100).toFixed(1)}%`,
          transform: `translate3d(${pose.slideXPct.toFixed(2)}%, ${(
            -pose.liftPct + seatDropPct * 0.45
          ).toFixed(2)}%, 0) rotate(${pose.rotateDeg.toFixed(2)}deg)`,
          filter:
            def.layer === 'far'
              ? 'brightness(0.95) drop-shadow(0 2px 3px rgba(15,23,42,0.2))'
              : 'drop-shadow(0 2px 4px rgba(15,23,42,0.24))',
        }}
      />
    );
  };

  return (
    <div
      className="relative w-full h-full"
      style={{
        transform: rig.footBottomPadPct > 0.2 ? `translate3d(0, ${rig.footBottomPadPct.toFixed(2)}%, 0)` : undefined,
      }}
    >
      {/* Far-side alternating legs behind torso */}
      {farLegs.map(renderLeg)}

      {/* Near-side alternating legs behind torso overlap cuff */}
      {nearLegs.map(renderLeg)}

      {/* Upper body, cloak, antlers, head & held weapon moving together cleanly over hip joints */}
      <div
        className="relative z-10 w-full h-full"
        style={{
          transformOrigin: '52% 68%',
          transform: `translate3d(0, ${(
            torsoWeightY +
            seatDropPct -
            breathOffsetPx * 0.25
          ).toFixed(2)}%, 0) rotate(${(torsoForwardPitchDeg + seatLeanDeg).toFixed(2)}deg)`,
        }}
      >
        <img
          src={rig.torsoUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={false}
          className="relative z-10 w-full h-full object-contain object-bottom drop-shadow-[0_3px_6px_rgba(15,23,42,0.28)] select-none"
        />
        {children}
      </div>
    </div>
  );
};
