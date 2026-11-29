export type ValidationActivityState =
  | 'idle'
  | 'confirming'
  | 'walking'
  | 'paused'
  | 'rejected_shake';

export interface AccelerometerSample {
  ax: number;
  ay: number;
  az: number;
  /** Monotonic or wall timestamp in milliseconds */
  timestampMs: number;
  /** Optional angular velocity magnitude (deg/s) from DeviceMotion rotationRate */
  rotationDegPerSec?: number;
}

export interface WalkingValidationStepResult {
  /** Newly confirmed walking steps from this sample (0, 2 on lock-in, or 1 steady-state) */
  confirmedSteps: number;
  /** Number of tentative strides currently buffered waiting for rhythm confirmation */
  pendingBuffer: number;
  /** Current classifier state */
  activityState: ValidationActivityState;
  /** Estimated walking cadence in steps/minute (0 when idle/paused) */
  cadenceSpm: number;
  /** Incremented when an irregular/shake burst is rejected */
  rejectedBurstAdded: boolean;
  /** Human-readable reason if a burst was rejected */
  rejectionReason: string | null;
}

export interface WalkingValidatorConfig {
  /** Minimum peak acceleration above dynamic gravity baseline (m/s²) */
  minPeakDelta: number;
  /** Minimum interval between legitimate steps in ms (~206 spm max) */
  minStepIntervalMs: number;
  /** Maximum interval between consecutive steps in ms (~34 spm slow walk) */
  maxStepIntervalMs: number;
  /** Number of valid strides required to confirm walking rhythm */
  confirmStridesRequired: number;
  /** Peak delta above which high-reversal motion is treated as violent shaking */
  shakePeakThreshold: number;
  /** Max high-amplitude threshold crossings allowed in a 380ms sub-window */
  maxSubWindowReversals: number;
  /** Angular velocity threshold (deg/s) indicative of wrist shaking when paired with high G */
  shakeRotationThresholdDegPerSec: number;
  /** Cooldown in ms after rejecting an obvious shake burst */
  shakeCooldownMs: number;
  /** Inactivity timeout before entering paused state */
  pauseTimeoutMs: number;
}

export const DEFAULT_WALKING_VALIDATOR_CONFIG: WalkingValidatorConfig = {
  minPeakDelta: 0.78,
  minStepIntervalMs: 290,
  maxStepIntervalMs: 1750,
  confirmStridesRequired: 2,
  shakePeakThreshold: 15.8,
  maxSubWindowReversals: 3,
  shakeRotationThresholdDegPerSec: 340,
  shakeCooldownMs: 900,
  pauseTimeoutMs: 2400,
};

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/**
 * Pure, device-rate-independent walking cadence & anti-shake validator.
 * Uses dt-aware exponential baseline tracking so 15Hz, 50Hz, 60Hz, and 100Hz
 * sensors behave consistently, supports slow and fast walkers, handles pauses
 * cleanly, and rejects high-G whips, micro-oscillation shakes, and chaotic bursts.
 */
export function createWalkingValidator(
  partialConfig: Partial<WalkingValidatorConfig> = {}
) {
  const cfg: WalkingValidatorConfig = {
    ...DEFAULT_WALKING_VALIDATOR_CONFIG,
    ...partialConfig,
  };

  let gravityMag = 9.81;
  let hasBaseline = false;
  let lastSampleMs = 0;
  let prevDelta = 0;
  let lastCrossingAtMs = 0;
  let lastConfirmedStepAtMs = 0;
  let shakeBlockedUntilMs = 0;

  let pendingBuffer = 0;
  let activityState: ValidationActivityState = 'idle';
  let recentIntervals: number[] = [];
  let recentPeaks: number[] = [];
  let highGReversalTimes: number[] = [];
  let peakTracker = 0;
  let valleyTracker = 0;
  let peakRotDegPerSec = 0;
  let lastRejectionReason: string | null = null;

  const resetStreamContinuity = (reseedGravityFromNextSample: boolean) => {
    if (reseedGravityFromNextSample) {
      hasBaseline = false;
    }
    prevDelta = 0;
    peakTracker = 0;
    valleyTracker = 0;
    peakRotDegPerSec = 0;
    highGReversalTimes = [];
    pendingBuffer = 0;
    recentIntervals = [];
    recentPeaks = [];
  };

  const getCadenceSpm = (): number => {
    if (recentIntervals.length === 0) return 0;
    const med = computeMedian(recentIntervals);
    if (med <= 0) return 0;
    return Math.round(60000 / med);
  };

  return {
    /**
     * Call whenever tracking resumes from screen lock, app switch, or sensor gap
     * so stale gravity baseline and wake-up spikes do not produce phantom steps.
     */
    resetForResume() {
      resetStreamContinuity(true);
      lastCrossingAtMs = 0;
      activityState = lastConfirmedStepAtMs > 0 ? 'paused' : 'idle';
      lastRejectionReason = null;
    },

    resetAll() {
      resetStreamContinuity(true);
      lastSampleMs = 0;
      lastCrossingAtMs = 0;
      lastConfirmedStepAtMs = 0;
      shakeBlockedUntilMs = 0;
      activityState = 'idle';
      lastRejectionReason = null;
    },

    getState() {
      return {
        activityState,
        pendingBuffer,
        cadenceSpm: getCadenceSpm(),
        lastRejectionReason,
      };
    },

    processSample(sample: AccelerometerSample): WalkingValidationStepResult {
      const { ax, ay, az, timestampMs, rotationDegPerSec = 0 } = sample;
      const rawMag = Math.sqrt(ax * ax + ay * ay + az * az);

      if (!Number.isFinite(rawMag) || !Number.isFinite(timestampMs)) {
        return {
          confirmedSteps: 0,
          pendingBuffer,
          activityState,
          cadenceSpm: getCadenceSpm(),
          rejectedBurstAdded: false,
          rejectionReason: null,
        };
      }

      // If a long gap occurred (sleep, app switch, sensor stall), reseed gravity cleanly
      if (!hasBaseline || (lastSampleMs > 0 && timestampMs - lastSampleMs > 1500)) {
        // Avoid seeding baseline to an outlier pocket-grab spike on wake-up
        const isOutlierWakeSpike = Math.abs(rawMag - 9.81) > 1.8;
        gravityMag = isOutlierWakeSpike ? 9.81 : rawMag;
        hasBaseline = true;
        lastSampleMs = timestampMs;
        prevDelta = 0;
        pendingBuffer = 0;
        recentIntervals = [];
        recentPeaks = [];
        highGReversalTimes = [];
        peakTracker = 0;
        valleyTracker = 0;
        peakRotDegPerSec = 0;
        if (isOutlierWakeSpike) {
          shakeBlockedUntilMs = Math.max(shakeBlockedUntilMs, timestampMs + 180);
        }
        if (
          lastConfirmedStepAtMs > 0 &&
          timestampMs - lastConfirmedStepAtMs > cfg.pauseTimeoutMs
        ) {
          activityState = 'paused';
        }
        return {
          confirmedSteps: 0,
          pendingBuffer,
          activityState,
          cadenceSpm: getCadenceSpm(),
          rejectedBurstAdded: false,
          rejectionReason: null,
        };
      }

      const sampleDtMs = Math.max(4, Math.min(250, timestampMs - lastSampleMs));
      lastSampleMs = timestampMs;

      // Time-constant (~380ms) exponential low-pass gravity tracker (rate-independent)
      const alpha = 1 - Math.exp(-sampleDtMs / 380);
      gravityMag = gravityMag * (1 - alpha) + rawMag * alpha;
      const delta = rawMag - gravityMag;

      // Track swing envelope & peak rotation inside current stride window
      if (delta > peakTracker) peakTracker = delta;
      if (delta < valleyTracker) valleyTracker = delta;
      if (rotationDegPerSec > peakRotDegPerSec) {
        peakRotDegPerSec = rotationDegPerSec;
      }

      // Track high-amplitude reversal oscillations within a 380ms sliding window
      if (
        (prevDelta <= 2.3 && delta > 2.3) ||
        (prevDelta >= -2.3 && delta < -2.3)
      ) {
        highGReversalTimes.push(timestampMs);
      }
      highGReversalTimes = highGReversalTimes.filter((t) => timestampMs - t <= 380);

      // Pause transition if idle for > pauseTimeoutMs
      if (
        activityState === 'walking' &&
        lastConfirmedStepAtMs > 0 &&
        timestampMs - lastConfirmedStepAtMs > cfg.pauseTimeoutMs
      ) {
        activityState = 'paused';
        pendingBuffer = 0;
        recentIntervals = [];
        recentPeaks = [];
      }

      let confirmedSteps = 0;
      let rejectedBurstAdded = false;
      let rejectionReason: string | null = null;

      // Upward crossing detection above adaptive walking threshold
      const upwardCrossed = prevDelta <= cfg.minPeakDelta && delta > cfg.minPeakDelta;

      if (upwardCrossed) {
        const dtSinceLastCross =
          lastCrossingAtMs > 0 ? timestampMs - lastCrossingAtMs : 0;

        // 1. Sub-290ms rapid oscillation check (obvious rapid hand shake)
        if (lastCrossingAtMs > 0 && dtSinceLastCross < cfg.minStepIntervalMs) {
          if (
            highGReversalTimes.length >= cfg.maxSubWindowReversals ||
            peakTracker > 5.5
          ) {
            shakeBlockedUntilMs = timestampMs + cfg.shakeCooldownMs;
            pendingBuffer = 0;
            recentIntervals = [];
            recentPeaks = [];
            activityState = 'rejected_shake';
            rejectedBurstAdded = true;
            rejectionReason = 'Rapid non-walking oscillation burst filtered';
            lastRejectionReason = rejectionReason;
            lastCrossingAtMs = timestampMs;
            prevDelta = delta;
            return {
              confirmedSteps: 0,
              pendingBuffer,
              activityState,
              cadenceSpm: 0,
              rejectedBurstAdded,
              rejectionReason,
            };
          }
          // Otherwise ignore double-peak bounce inside footstrike refractory window
          prevDelta = delta;
          return {
            confirmedSteps: 0,
            pendingBuffer,
            activityState,
            cadenceSpm: getCadenceSpm(),
            rejectedBurstAdded: false,
            rejectionReason: null,
          };
        }

        // Still inside shake cooldown window
        if (timestampMs < shakeBlockedUntilMs) {
          lastCrossingAtMs = timestampMs;
          peakTracker = delta;
          valleyTracker = delta;
          peakRotDegPerSec = rotationDegPerSec;
          prevDelta = delta;
          return {
            confirmedSteps: 0,
            pendingBuffer: 0,
            activityState: 'rejected_shake',
            cadenceSpm: 0,
            rejectedBurstAdded: false,
            rejectionReason: lastRejectionReason,
          };
        }

        // 2. Check completed interval against violent shake / whip / chaotic cadence signatures
        const isHighGViolentWhip =
          peakTracker > cfg.shakePeakThreshold &&
          (highGReversalTimes.length >= cfg.maxSubWindowReversals ||
            peakRotDegPerSec > cfg.shakeRotationThresholdDegPerSec);

        const isDenseMultiReversalShake =
          highGReversalTimes.length >= cfg.maxSubWindowReversals + 1 &&
          peakTracker - valleyTracker > 10.5;

        if (isHighGViolentWhip || isDenseMultiReversalShake) {
          shakeBlockedUntilMs = timestampMs + cfg.shakeCooldownMs;
          pendingBuffer = 0;
          recentIntervals = [];
          recentPeaks = [];
          activityState = 'rejected_shake';
          rejectedBurstAdded = true;
          rejectionReason = isHighGViolentWhip
            ? 'High-G shake impulse filtered'
            : 'Erratic multi-reversal motion filtered';
          lastRejectionReason = rejectionReason;
          lastCrossingAtMs = timestampMs;
          peakTracker = 0;
          valleyTracker = 0;
          peakRotDegPerSec = 0;
          prevDelta = delta;
          return {
            confirmedSteps: 0,
            pendingBuffer: 0,
            activityState,
            cadenceSpm: 0,
            rejectedBurstAdded,
            rejectionReason,
          };
        }

        // 3. Cadence continuity & jitter validation
        const withinWalkingCadence =
          lastCrossingAtMs > 0 &&
          dtSinceLastCross >= cfg.minStepIntervalMs &&
          dtSinceLastCross <= cfg.maxStepIntervalMs;

        if (withinWalkingCadence) {
          // Reject wildly erratic interval jumps when strong erratic peaks are mixed in
          if (recentIntervals.length >= 2) {
            const med = computeMedian(recentIntervals);
            const ratio = Math.max(dtSinceLastCross / med, med / dtSinceLastCross);
            // Allow natural pace transitions (~2.2x), reject chaotic shaking with >2.5x erratic flips + high peaks
            if (ratio > 2.55 && peakTracker > 6.5) {
              shakeBlockedUntilMs = timestampMs + cfg.shakeCooldownMs;
              pendingBuffer = 0;
              recentIntervals = [];
              recentPeaks = [];
              activityState = 'rejected_shake';
              rejectedBurstAdded = true;
              rejectionReason = 'Irregular erratic rhythm filtered';
              lastRejectionReason = rejectionReason;
              lastCrossingAtMs = timestampMs;
              peakTracker = 0;
              valleyTracker = 0;
              peakRotDegPerSec = 0;
              prevDelta = delta;
              return {
                confirmedSteps: 0,
                pendingBuffer: 0,
                activityState,
                cadenceSpm: 0,
                rejectedBurstAdded,
                rejectionReason,
              };
            }
          }

          recentIntervals = [...recentIntervals.slice(-5), dtSinceLastCross];
          recentPeaks = [...recentPeaks.slice(-5), Math.max(delta, peakTracker)];
          pendingBuffer += 1;

          if (pendingBuffer >= cfg.confirmStridesRequired) {
            if (pendingBuffer === cfg.confirmStridesRequired && activityState !== 'walking') {
              confirmedSteps = cfg.confirmStridesRequired;
            } else {
              confirmedSteps = 1;
            }
            activityState = 'walking';
            lastConfirmedStepAtMs = timestampMs;
            lastRejectionReason = null;
          } else {
            activityState = 'confirming';
          }
        } else {
          // First stride of a new walk or resuming after a pause (> maxStepIntervalMs)
          pendingBuffer = 1;
          recentIntervals = [];
          recentPeaks = [Math.max(delta, peakTracker)];
          activityState = 'confirming';
          lastRejectionReason = null;
        }

        lastCrossingAtMs = timestampMs;
        peakTracker = delta;
        valleyTracker = delta;
        peakRotDegPerSec = rotationDegPerSec;
      }

      prevDelta = delta;
      return {
        confirmedSteps,
        pendingBuffer,
        activityState,
        cadenceSpm: activityState === 'walking' ? getCadenceSpm() : 0,
        rejectedBurstAdded,
        rejectionReason,
      };
    },
  };
}
