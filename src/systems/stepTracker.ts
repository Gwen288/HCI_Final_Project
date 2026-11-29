import { StepSource } from '../types/game';
import {
  BackgroundStepBatch,
  CumulativeHardwareReading,
  StepTrackingCheckpoint,
  clearStepCheckpoint,
  consumePendingSteps,
  loadStepCheckpoint,
  queuePendingSteps,
  reconcileBackgroundStepBatches,
  reconcileCumulativeHardwareSteps,
  saveStepCheckpoint,
} from './stepReconciliation';
import {
  ValidationActivityState,
  createWalkingValidator,
} from './walkingValidator';

export interface TrailboundAndroidStepsBridge {
  isAvailable?: () => boolean;
  hasPermissions?: () => Promise<boolean> | boolean;
  requestPermissions?: () => Promise<boolean>;
  startForegroundService?: () => Promise<boolean> | boolean;
  stopForegroundService?: () => Promise<void> | void;
  readCumulativeSteps?: () =>
    | Promise<CumulativeHardwareReading | null>
    | CumulativeHardwareReading
    | null;
  readBackgroundStepRecords?: (
    sinceMs: number
  ) => Promise<BackgroundStepBatch[]> | BackgroundStepBatch[];
}

declare global {
  interface Window {
    TrailboundAndroidSteps?: TrailboundAndroidStepsBridge;
  }
}

export interface PlatformStepCapabilities {
  hasDeviceMotion: boolean;
  requiresExplicitPermission: boolean;
  supportsWakeLock: boolean;
  hasNativeAndroidBridge: boolean;
  isLikelyDesktop: boolean;
  limitationSummary: string;
}

export const STEP_TRACKING_GUIDANCE = {
  recommendedPlacement:
    'Carry your phone securely in a front or side trouser pocket (or a snug waist/hip pouch) while walking for the steadiest stride rhythm.',
  alternatePlacements:
    'Holding the phone in your hand, a loose jacket pocket, or a swinging backpack may reduce or alter detection consistency depending on your phone model.',
  accuracyDisclaimer:
    'Step counts are motion-based estimates and may not exactly match your true step count.',
  androidBackgroundNote:
    'In a mobile web browser, Android pauses web motion sensors when you manually lock the screen or switch apps. Use Walking Mode to keep the screen awake in your pocket, or wrap Trailbound in a native Android Foreground Service (ACTIVITY_RECOGNITION + TYPE_STEP_COUNTER / Health Connect) for true screen-off tracking.',
} as const;

export function getPlatformStepCapabilities(): PlatformStepCapabilities {
  if (typeof window === 'undefined') {
    return {
      hasDeviceMotion: false,
      requiresExplicitPermission: false,
      supportsWakeLock: false,
      hasNativeAndroidBridge: false,
      isLikelyDesktop: true,
      limitationSummary:
        'Server or headless context detected; motion sensors are unavailable.',
    };
  }

  const hasDeviceMotion = 'DeviceMotionEvent' in window;
  const dm = window.DeviceMotionEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  const requiresExplicitPermission = typeof dm?.requestPermission === 'function';
  const supportsWakeLock =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const hasNativeAndroidBridge = Boolean(window.TrailboundAndroidSteps);
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const isLikelyDesktop = !isTouch && !hasNativeAndroidBridge;

  let limitationSummary: string;
  if (hasNativeAndroidBridge) {
    limitationSummary =
      'Native Android step bridge detected: hardware TYPE_STEP_COUNTER and background checkpoint reconciliation are active.';
  } else if (isLikelyDesktop) {
    limitationSummary =
      'Desktop web browser detected: hardware pedometers (Android Step Counter / Health Connect) are not exposed to browser tabs. Open on a mobile browser for live motion tracking or use the QA Simulator below.';
  } else {
    limitationSummary =
      'Mobile browser mode: live motion tracking starts automatically while the tab is active and screen is awake. Enable Walking Mode to keep the screen awake in your pocket; locking the power button or switching apps suspends browser motion events until you return.';
  }

  return {
    hasDeviceMotion,
    requiresExplicitPermission,
    supportsWakeLock,
    hasNativeAndroidBridge,
    isLikelyDesktop,
    limitationSummary,
  };
}

export type PedometerStatus =
  | 'idle'
  | 'listening'
  | 'paused_background'
  | 'permission_required'
  | 'permission_denied'
  | 'unsupported';

export type TrackerSourceMode =
  | 'native_android_bridge'
  | 'browser_motion'
  | 'unavailable';

export interface StepTrackerSnapshot {
  status: PedometerStatus;
  sourceMode: TrackerSourceMode;
  activityState: ValidationActivityState;
  pendingConfirmSteps: number;
  cadenceSpm: number;
  rejectedShakeBursts: number;
  lastRejectionReason: string | null;
  wakeLockActive: boolean;
  lastRecoveredSteps: number;
  lastSyncAtMs: number | null;
  autoEnabled: boolean;
  rebootDetectedOnLastSync: boolean;
}

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (event: string, cb: () => void) => void;
}

export interface StepTrackerControllerOptions {
  onCommitSteps: (deltaSteps: number, source: StepSource) => void;
  onSnapshot?: (snapshot: StepTrackerSnapshot) => void;
}

/**
 * Decoupled singleton-safe step tracking pipeline:
 * 1. Ingests motion / native cumulative bridge samples without blocking React.
 * 2. Validates rhythmic walking vs shaking bursts via dt-normalized walkingValidator.
 * 3. Emits immediate UI snapshots and flushes confirmed steps on a 120ms micro-batch.
 * 4. Persists checkpoints and reconciles background/reboot deltas safely without duplication.
 */
export function createStepTrackerController(
  options: StepTrackerControllerOptions
) {
  const validator = createWalkingValidator();
  let checkpoint: StepTrackingCheckpoint = loadStepCheckpoint();
  let status: PedometerStatus = 'idle';
  let sourceMode: TrackerSourceMode =
    typeof window !== 'undefined' && window.TrailboundAndroidSteps
      ? 'native_android_bridge'
      : typeof window !== 'undefined' && 'DeviceMotionEvent' in window
      ? 'browser_motion'
      : 'unavailable';

  let listenersAttached = false;
  let motionListenerAttached = false;
  let flushTimerId: number | null = null;
  let nativePollTimerId: number | null = null;
  let pendingMicroBatch = 0;
  let wakeLockDesired = false;
  let wakeLockSentinel: WakeLockSentinelLike | null = null;
  let lastRecoveredSteps = 0;
  let rebootDetectedOnLastSync = false;
  let disposed = false;

  const emitSnapshot = () => {
    if (disposed || !options.onSnapshot) return;
    const val = validator.getState();
    options.onSnapshot({
      status,
      sourceMode,
      activityState: val.activityState,
      pendingConfirmSteps: val.pendingBuffer,
      cadenceSpm: val.cadenceSpm,
      rejectedShakeBursts: checkpoint.rejectedShakeBursts,
      lastRejectionReason: val.lastRejectionReason,
      wakeLockActive: Boolean(wakeLockSentinel && !wakeLockSentinel.released),
      lastRecoveredSteps,
      lastSyncAtMs: checkpoint.nativeLastSyncAtMs,
      autoEnabled: checkpoint.trackerAutoEnabled,
      rebootDetectedOnLastSync,
    });
  };

  const flushMicroBatch = (persistToCheckpointFirst = false) => {
    if (flushTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(flushTimerId);
      flushTimerId = null;
    }

    if (pendingMicroBatch > 0) {
      const batch = pendingMicroBatch;
      pendingMicroBatch = 0;

      if (persistToCheckpointFirst) {
        checkpoint = queuePendingSteps(checkpoint, batch, Date.now());
        saveStepCheckpoint(checkpoint);
      } else {
        options.onCommitSteps(batch, 'sensor');
      }
    }

    // Also recover any previously queued un-flushed steps from prior unexpected suspension
    if (!persistToCheckpointFirst && checkpoint.pendingUnflushedSteps > 0) {
      const consumed = consumePendingSteps(checkpoint, Date.now());
      checkpoint = consumed.checkpoint;
      saveStepCheckpoint(checkpoint);
      if (consumed.stepsToAward > 0) {
        lastRecoveredSteps += consumed.stepsToAward;
        options.onCommitSteps(consumed.stepsToAward, 'sensor');
      }
    }
  };

  const scheduleMicroBatchFlush = () => {
    if (typeof window === 'undefined' || flushTimerId !== null) return;
    flushTimerId = window.setTimeout(() => {
      flushTimerId = null;
      flushMicroBatch(false);
      emitSnapshot();
    }, 120);
  };

  const syncNativeBridge = async () => {
    if (typeof window === 'undefined' || !window.TrailboundAndroidSteps) return;
    const bridge = window.TrailboundAndroidSteps;
    const nowMs = Date.now();
    let recoveredThisSync = 0;

    try {
      if (bridge.readCumulativeSteps) {
        const reading = await bridge.readCumulativeSteps();
        if (reading) {
          const res = reconcileCumulativeHardwareSteps(checkpoint, reading);
          checkpoint = res.checkpoint;
          rebootDetectedOnLastSync = res.rebootDetected;
          if (res.deltaStepsToAward > 0) {
            recoveredThisSync += res.deltaStepsToAward;
          }
        }
      }

      if (bridge.readBackgroundStepRecords) {
        const sinceMs =
          checkpoint.reconciledWatermarkMs || checkpoint.lastLifecycleAtMs || nowMs;
        const batches = await bridge.readBackgroundStepRecords(sinceMs);
        if (Array.isArray(batches) && batches.length > 0) {
          const res = reconcileBackgroundStepBatches(checkpoint, batches, nowMs);
          checkpoint = res.checkpoint;
          if (res.deltaStepsToAward > 0) {
            recoveredThisSync += res.deltaStepsToAward;
          }
        }
      }

      saveStepCheckpoint(checkpoint);
      if (recoveredThisSync > 0) {
        lastRecoveredSteps += recoveredThisSync;
        options.onCommitSteps(recoveredThisSync, 'sensor');
      }
      emitSnapshot();
    } catch {
      // Keep existing checkpoint intact if bridge fails temporarily
    }
  };

  const acquireWakeLockIfNeeded = async () => {
    if (
      !wakeLockDesired ||
      typeof document === 'undefined' ||
      document.visibilityState !== 'visible' ||
      typeof navigator === 'undefined' ||
      !('wakeLock' in navigator)
    ) {
      return;
    }
    if (wakeLockSentinel && !wakeLockSentinel.released) return;
    try {
      const wl = await (
        navigator as unknown as {
          wakeLock: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
        }
      ).wakeLock.request('screen');
      wakeLockSentinel = wl;
      wl.addEventListener?.('release', () => {
        wakeLockSentinel = null;
        emitSnapshot();
      });
      emitSnapshot();
    } catch {
      wakeLockSentinel = null;
    }
  };

  const releaseWakeLock = async () => {
    if (!wakeLockSentinel) return;
    try {
      await wakeLockSentinel.release();
    } catch {
      // ignore
    } finally {
      wakeLockSentinel = null;
      emitSnapshot();
    }
  };

  const handleMotion = (event: DeviceMotionEvent) => {
    if (disposed || status !== 'listening') return;
    const acc = event.accelerationIncludingGravity;
    if (!acc || acc.x === null || acc.y === null || acc.z === null) return;

    const rot = event.rotationRate;
    const rotMag =
      rot && rot.alpha !== null && rot.beta !== null && rot.gamma !== null
        ? Math.sqrt(
            rot.alpha * rot.alpha + rot.beta * rot.beta + rot.gamma * rot.gamma
          )
        : 0;

    const result = validator.processSample({
      ax: acc.x,
      ay: acc.y,
      az: acc.z,
      timestampMs: performance.now(),
      rotationDegPerSec: rotMag,
    });

    if (result.rejectedBurstAdded) {
      checkpoint = {
        ...checkpoint,
        rejectedShakeBursts: checkpoint.rejectedShakeBursts + 1,
        lastUpdatedAtMs: Date.now(),
      };
      saveStepCheckpoint(checkpoint);
    }

    if (result.confirmedSteps > 0) {
      pendingMicroBatch += result.confirmedSteps;
      scheduleMicroBatchFlush();
    }

    // Emit immediate snapshot on stride state transitions or confirmed steps
    if (
      result.confirmedSteps > 0 ||
      result.rejectedBurstAdded ||
      result.pendingBuffer > 0
    ) {
      emitSnapshot();
    }
  };

  const attachMotionListener = () => {
    if (typeof window === 'undefined' || motionListenerAttached) return;
    if ('DeviceMotionEvent' in window) {
      window.addEventListener('devicemotion', handleMotion);
      motionListenerAttached = true;
    }
  };

  const detachMotionListener = () => {
    if (typeof window === 'undefined' || !motionListenerAttached) return;
    window.removeEventListener('devicemotion', handleMotion);
    motionListenerAttached = false;
  };

  const handleVisibilityOrPageChange = () => {
    if (disposed || typeof document === 'undefined') return;
    const nowMs = Date.now();
    if (document.visibilityState === 'hidden') {
      // Flush any buffered steps safely into checkpoint before browser suspends
      flushMicroBatch(true);
      checkpoint = {
        ...checkpoint,
        lastLifecycleAtMs: nowMs,
        lastUpdatedAtMs: nowMs,
      };
      saveStepCheckpoint(checkpoint);

      if (status === 'listening' && sourceMode === 'browser_motion') {
        status = 'paused_background';
        emitSnapshot();
      }
      void releaseWakeLock();
    } else if (document.visibilityState === 'visible') {
      // Re-seed accelerometer baseline so wake-up shake isn't mistaken for walking
      validator.resetForResume();
      checkpoint = {
        ...checkpoint,
        lastLifecycleAtMs: nowMs,
      };
      saveStepCheckpoint(checkpoint);

      // Recover any steps queued before suspension & sync native bridge if present
      flushMicroBatch(false);
      void syncNativeBridge();

      if (
        checkpoint.trackerAutoEnabled &&
        (status === 'paused_background' || status === 'idle')
      ) {
        const caps = getPlatformStepCapabilities();
        if (caps.hasNativeAndroidBridge || (caps.hasDeviceMotion && !caps.requiresExplicitPermission)) {
          attachMotionListener();
          status = 'listening';
        }
      }
      void acquireWakeLockIfNeeded();
      emitSnapshot();
    }
  };

  const handlePageHide = () => {
    if (disposed) return;
    flushMicroBatch(true);
    checkpoint = {
      ...checkpoint,
      lastLifecycleAtMs: Date.now(),
      lastUpdatedAtMs: Date.now(),
    };
    saveStepCheckpoint(checkpoint);
    void releaseWakeLock();
  };

  const handlePageShowOrFocus = () => {
    if (disposed) return;
    validator.resetForResume();
    flushMicroBatch(false);
    void syncNativeBridge();
    void acquireWakeLockIfNeeded();
    if (status === 'paused_background' && checkpoint.trackerAutoEnabled) {
      attachMotionListener();
      status = 'listening';
      emitSnapshot();
    }
  };

  const attachLifecycleListeners = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined' || listenersAttached) {
      return;
    }
    listenersAttached = true;
    document.addEventListener('visibilitychange', handleVisibilityOrPageChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShowOrFocus);
    window.addEventListener('focus', handlePageShowOrFocus);
  };

  const detachLifecycleListeners = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined' || !listenersAttached) {
      return;
    }
    listenersAttached = false;
    document.removeEventListener('visibilitychange', handleVisibilityOrPageChange);
    window.removeEventListener('pagehide', handlePageHide);
    window.removeEventListener('pageshow', handlePageShowOrFocus);
    window.removeEventListener('focus', handlePageShowOrFocus);
  };

  return {
    getSnapshot(): StepTrackerSnapshot {
      const val = validator.getState();
      return {
        status,
        sourceMode,
        activityState: val.activityState,
        pendingConfirmSteps: val.pendingBuffer,
        cadenceSpm: val.cadenceSpm,
        rejectedShakeBursts: checkpoint.rejectedShakeBursts,
        lastRejectionReason: val.lastRejectionReason,
        wakeLockActive: Boolean(wakeLockSentinel && !wakeLockSentinel.released),
        lastRecoveredSteps,
        lastSyncAtMs: checkpoint.nativeLastSyncAtMs,
        autoEnabled: checkpoint.trackerAutoEnabled,
        rebootDetectedOnLastSync,
      };
    },

    /**
     * Automatically initializes tracking on app load / hero start without requiring
     * the player to visit a separate settings/journal screen, while respecting
     * iOS explicit user-gesture permission gates and user pause preferences.
     */
    async autoInitialize(): Promise<PedometerStatus> {
      if (disposed) return status;
      attachLifecycleListeners();

      // Always flush any leftover un-committed steps from prior crash/close
      flushMicroBatch(false);

      const caps = getPlatformStepCapabilities();
      if (caps.hasNativeAndroidBridge) {
        sourceMode = 'native_android_bridge';
        const bridge = window.TrailboundAndroidSteps!;
        const alreadyGranted = bridge.hasPermissions
          ? await bridge.hasPermissions()
          : true;
        if (!alreadyGranted) {
          status = 'permission_required';
          emitSnapshot();
          return status;
        }
        await syncNativeBridge();
        if (checkpoint.trackerAutoEnabled) {
          await bridge.startForegroundService?.();
          status = 'listening';
          if (nativePollTimerId === null && typeof window !== 'undefined') {
            nativePollTimerId = window.setInterval(() => {
              void syncNativeBridge();
            }, 3000);
          }
        } else {
          status = 'idle';
        }
        emitSnapshot();
        return status;
      }

      if (!caps.hasDeviceMotion) {
        sourceMode = 'unavailable';
        status = 'unsupported';
        emitSnapshot();
        return status;
      }

      sourceMode = 'browser_motion';
      if (!checkpoint.trackerAutoEnabled) {
        status = 'idle';
        emitSnapshot();
        return status;
      }

      if (caps.requiresExplicitPermission) {
        // iOS Safari requires a direct tap gesture to invoke DeviceMotionEvent.requestPermission()
        status = 'permission_required';
        emitSnapshot();
        return status;
      }

      validator.resetForResume();
      attachMotionListener();
      status = 'listening';
      emitSnapshot();
      return status;
    },

    /**
     * Explicit user-initiated start (handles iOS DeviceMotionEvent.requestPermission()
     * or native Android permission request + starts listening).
     */
    async start(): Promise<PedometerStatus> {
      if (disposed) return status;
      attachLifecycleListeners();

      checkpoint = {
        ...checkpoint,
        trackerAutoEnabled: true,
        lastUpdatedAtMs: Date.now(),
      };
      saveStepCheckpoint(checkpoint);

      const caps = getPlatformStepCapabilities();

      if (caps.hasNativeAndroidBridge) {
        sourceMode = 'native_android_bridge';
        const bridge = window.TrailboundAndroidSteps!;
        const granted = bridge.requestPermissions
          ? await bridge.requestPermissions()
          : true;
        if (!granted) {
          status = 'permission_denied';
          emitSnapshot();
          return status;
        }
        await bridge.startForegroundService?.();
        await syncNativeBridge();
        status = 'listening';
        if (nativePollTimerId === null && typeof window !== 'undefined') {
          nativePollTimerId = window.setInterval(() => {
            void syncNativeBridge();
          }, 3000);
        }
        emitSnapshot();
        return status;
      }

      if (!caps.hasDeviceMotion) {
        sourceMode = 'unavailable';
        status = 'unsupported';
        emitSnapshot();
        return status;
      }

      sourceMode = 'browser_motion';
      const dm = window.DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof dm?.requestPermission === 'function') {
        try {
          const perm = await dm.requestPermission();
          if (perm !== 'granted') {
            status = 'permission_denied';
            emitSnapshot();
            return status;
          }
        } catch {
          status = 'permission_denied';
          emitSnapshot();
          return status;
        }
      }

      validator.resetForResume();
      attachMotionListener();
      status = 'listening';
      await acquireWakeLockIfNeeded();
      emitSnapshot();
      return status;
    },

    stop(userRequestedPause = true) {
      flushMicroBatch(false);
      detachMotionListener();
      validator.resetAll();
      if (nativePollTimerId !== null && typeof window !== 'undefined') {
        window.clearInterval(nativePollTimerId);
        nativePollTimerId = null;
      }
      if (userRequestedPause) {
        checkpoint = {
          ...checkpoint,
          trackerAutoEnabled: false,
          lastUpdatedAtMs: Date.now(),
        };
        saveStepCheckpoint(checkpoint);
        if (typeof window !== 'undefined') {
          void window.TrailboundAndroidSteps?.stopForegroundService?.();
        }
      }
      status = 'idle';
      void releaseWakeLock();
      emitSnapshot();
    },

    setWakeLockEnabled(enabled: boolean) {
      wakeLockDesired = enabled;
      if (enabled) {
        void acquireWakeLockIfNeeded();
      } else {
        void releaseWakeLock();
      }
    },

    resetCheckpoint() {
      flushMicroBatch(false);
      pendingMicroBatch = 0;
      lastRecoveredSteps = 0;
      rebootDetectedOnLastSync = false;
      validator.resetAll();
      checkpoint = clearStepCheckpoint(Date.now());
      emitSnapshot();
    },

    dispose() {
      if (disposed) return;
      flushMicroBatch(true);
      disposed = true;
      detachMotionListener();
      detachLifecycleListeners();
      if (nativePollTimerId !== null && typeof window !== 'undefined') {
        window.clearInterval(nativePollTimerId);
        nativePollTimerId = null;
      }
      void releaseWakeLock();
    },
  };
}

/**
 * Legacy-compatible thin helper wrapping createStepTrackerController for callers
 * that only pass an onStep callback.
 */
export function createAccelerometerStepMonitor(onStep: (count: number) => void) {
  const controller = createStepTrackerController({
    onCommitSteps: (delta) => onStep(delta),
  });
  return {
    start: () => controller.start(),
    stop: () => controller.stop(true),
    dispose: () => controller.dispose(),
  };
}
