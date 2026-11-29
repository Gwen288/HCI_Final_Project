import React, { useEffect, useState } from 'react';

export interface SpriteBounds {
  width: number;
  height: number;
  origWidth: number;
  origHeight: number;
  minX: number;
  minY: number;
}

export interface ProcessedSprite {
  objectUrl: string;
  bounds: SpriteBounds;
}

const spriteCache = new Map<string, ProcessedSprite>();
const pendingCache = new Map<string, Promise<ProcessedSprite>>();

function isNearWhiteBackground(r: number, g: number, b: number, a: number): boolean {
  if (a <= 12) return true;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const sat = maxC - minC;
  const lum = (r + g + b) / 3;
  // Connected outer background is bright neutral white/off-white
  return lum >= 234 && sat <= 28;
}

function processSpriteImage(
  src: string,
  clearInnerWhite = false
): Promise<ProcessedSprite> {
  const cacheKey = clearInnerWhite ? `${src}::inner` : src;
  const existing = spriteCache.get(cacheKey);
  if (existing) return Promise.resolve(existing);

  const inFlight = pendingCache.get(cacheKey);
  if (inFlight) return inFlight;

  const promise = new Promise<ProcessedSprite>((resolve, reject) => {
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
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve({
            objectUrl: src,
            bounds: { width: w, height: h, origWidth: w, origHeight: h, minX: 0, minY: 0 },
          });
          return;
        }

        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;
        const total = w * h;
        const bgMask = new Uint8Array(total);
        const visited = new Uint8Array(total);

        // Queue for 4-connected BFS starting from all 4 outer borders
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const trySeed = (idx: number) => {
          if (visited[idx]) return;
          visited[idx] = 1;
          const p = idx * 4;
          if (isNearWhiteBackground(data[p], data[p + 1], data[p + 2], data[p + 3])) {
            bgMask[idx] = 1;
            queue[tail++] = idx;
          }
        };

        for (let x = 0; x < w; x++) {
          trySeed(x);
          trySeed((h - 1) * w + x);
        }
        for (let y = 1; y < h - 1; y++) {
          trySeed(y * w);
          trySeed(y * w + (w - 1));
        }

        while (head < tail) {
          const idx = queue[head++];
          const x = idx % w;
          const y = (idx - x) / w;

          if (x > 0) {
            const n = idx - 1;
            if (!visited[n]) {
              visited[n] = 1;
              const p = n * 4;
              if (isNearWhiteBackground(data[p], data[p + 1], data[p + 2], data[p + 3])) {
                bgMask[n] = 1;
                queue[tail++] = n;
              }
            }
          }
          if (x + 1 < w) {
            const n = idx + 1;
            if (!visited[n]) {
              visited[n] = 1;
              const p = n * 4;
              if (isNearWhiteBackground(data[p], data[p + 1], data[p + 2], data[p + 3])) {
                bgMask[n] = 1;
                queue[tail++] = n;
              }
            }
          }
          if (y > 0) {
            const n = idx - w;
            if (!visited[n]) {
              visited[n] = 1;
              const p = n * 4;
              if (isNearWhiteBackground(data[p], data[p + 1], data[p + 2], data[p + 3])) {
                bgMask[n] = 1;
                queue[tail++] = n;
              }
            }
          }
          if (y + 1 < h) {
            const n = idx + w;
            if (!visited[n]) {
              visited[n] = 1;
              const p = n * 4;
              if (isNearWhiteBackground(data[p], data[p + 1], data[p + 2], data[p + 3])) {
                bgMask[n] = 1;
                queue[tail++] = n;
              }
            }
          }
        }

        // Optional inner white hole clearing (for tangled vine arches)
        if (clearInnerWhite) {
          for (let i = 0; i < total; i++) {
            if (bgMask[i]) continue;
            const p = i * 4;
            const r = data[p];
            const g = data[p + 1];
            const b = data[p + 2];
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const lum = (r + g + b) / 3;
            if (lum >= 240 && maxC - minC <= 20) {
              bgMask[i] = 1;
            }
          }
        }

        // Apply transparency to background pixels and soften/decontaminate 2px fringe
        for (let i = 0; i < total; i++) {
          if (bgMask[i]) {
            data[i * 4 + 3] = 0;
          }
        }

        // Smooth edge anti-aliasing & white spill removal for pixels touching cleared background
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const idx = y * w + x;
            if (bgMask[idx]) continue;
            const touchesBg =
              bgMask[idx - 1] ||
              bgMask[idx + 1] ||
              bgMask[idx - w] ||
              bgMask[idx + w] ||
              bgMask[idx - w - 1] ||
              bgMask[idx - w + 1] ||
              bgMask[idx + w - 1] ||
              bgMask[idx + w + 1];

            if (!touchesBg) continue;

            const p = idx * 4;
            const r = data[p];
            const g = data[p + 1];
            const b = data[p + 2];
            const a = data[p + 3];
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const sat = maxC - minC;
            const lum = (r + g + b) / 3;

            // If edge pixel is desaturated bright matte spill, fade alpha & un-premultiply white
            if (lum > 185 && sat < 55) {
              const factor = Math.max(0, Math.min(1, (240 - lum) / 55));
              const newAlpha = Math.round(a * factor);
              data[p + 3] = newAlpha;
              if (newAlpha > 8) {
                const aNorm = Math.max(0.2, newAlpha / 255);
                data[p] = Math.max(0, Math.min(255, Math.round((r - 255 * (1 - aNorm)) / aNorm)));
                data[p + 1] = Math.max(0, Math.min(255, Math.round((g - 255 * (1 - aNorm)) / aNorm)));
                data[p + 2] = Math.max(0, Math.min(255, Math.round((b - 255 * (1 - aNorm)) / aNorm)));
              }
            }
          }
        }

        // Compute tight bounding box of remaining visible pixels
        let minX = w;
        let minY = h;
        let maxX = -1;
        let maxY = -1;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const a = data[(y * w + x) * 4 + 3];
            if (a > 12) {
              if (x < minX) minX = x;
              if (y < minY) minY = y;
              if (x > maxX) maxX = x;
              if (y > maxY) maxY = y;
            }
          }
        }

        if (maxX < minX || maxY < minY) {
          minX = 0;
          minY = 0;
          maxX = w - 1;
          maxY = h - 1;
        }

        ctx.putImageData(imgData, 0, 0);

        const boxW = maxX - minX + 1;
        const boxH = maxY - minY + 1;
        const outCanvas = document.createElement('canvas');
        outCanvas.width = boxW;
        outCanvas.height = boxH;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          resolve({
            objectUrl: src,
            bounds: { width: w, height: h, origWidth: w, origHeight: h, minX: 0, minY: 0 },
          });
          return;
        }
        outCtx.drawImage(canvas, minX, minY, boxW, boxH, 0, 0, boxW, boxH);

        const bounds: SpriteBounds = {
          width: boxW,
          height: boxH,
          origWidth: w,
          origHeight: h,
          minX,
          minY,
        };

        outCanvas.toBlob((blob) => {
          const objectUrl = blob ? URL.createObjectURL(blob) : outCanvas.toDataURL('image/png');
          const result: ProcessedSprite = { objectUrl, bounds };
          spriteCache.set(cacheKey, result);
          resolve(result);
        }, 'image/png');
      } catch {
        resolve({
          objectUrl: src,
          bounds: {
            width: img.naturalWidth || 1,
            height: img.naturalHeight || 1,
            origWidth: img.naturalWidth || 1,
            origHeight: img.naturalHeight || 1,
            minX: 0,
            minY: 0,
          },
        });
      }
    };
    img.onerror = () => {
      resolve({
        objectUrl: src,
        bounds: { width: 1, height: 1, origWidth: 1, origHeight: 1, minX: 0, minY: 0 },
      });
    };
    img.src = src;
  });

  pendingCache.set(cacheKey, promise);
  return promise;
}

export function preloadSprites(
  items: Array<string | { src: string; clearInnerWhite?: boolean }>
): void {
  items.forEach((item) => {
    if (typeof item === 'string') {
      void processSpriteImage(item, false);
    } else {
      void processSpriteImage(item.src, Boolean(item.clearInnerWhite));
    }
  });
}

export function useProcessedSprite(
  src: string,
  clearInnerWhite = false
): ProcessedSprite | null {
  const cacheKey = clearInnerWhite ? `${src}::inner` : src;
  const [processed, setProcessed] = useState<ProcessedSprite | null>(
    () => spriteCache.get(cacheKey) ?? null
  );

  useEffect(() => {
    let cancelled = false;
    const cached = spriteCache.get(cacheKey);
    if (cached) {
      setProcessed(cached);
      return;
    }
    processSpriteImage(src, clearInnerWhite).then((res) => {
      if (!cancelled) setProcessed(res);
    });
    return () => {
      cancelled = true;
    };
  }, [src, clearInnerWhite, cacheKey]);

  return processed;
}

interface TransparentSpriteProps {
  src: string;
  alt: string;
  clearInnerWhite?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onBounds?: (bounds: SpriteBounds) => void;
}

export const TransparentSprite: React.FC<TransparentSpriteProps> = ({
  src,
  alt,
  clearInnerWhite = false,
  className = 'w-full h-full object-contain',
  style,
  onBounds,
}) => {
  const processed = useProcessedSprite(src, clearInnerWhite);

  useEffect(() => {
    if (processed && onBounds) {
      onBounds(processed.bounds);
    }
  }, [processed, onBounds]);

  return (
    <img
      src={processed ? processed.objectUrl : src}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={false}
      style={{
        opacity: processed ? 1 : 0,
        transition: 'opacity 120ms ease-out',
        ...style,
      }}
      className={`select-none ${className}`}
    />
  );
};
