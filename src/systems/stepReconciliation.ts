export const STEP_CHECKPOINT_STORAGE_KEY = 'trailbound_step_checkpoint_v1';

export interface StepTrackingCheckpoint {
  version: 1;
  /** Whether the user wants live tracking active automatically when supported */
  trackerAutoEnabled: boolean;
  /** Validated steps queued before clean commit to GameState */
  pendingUnflushedSteps: number;
  /** Last timestamp (ms) when a step or lifecycle checkpoint was written */
  lastUpdatedAtMs: number;
  /** Last timestamp (ms) when app went hidden/suspended or resumed */
  lastLifecycleAtMs: number;
  /** Last cumulative hardware counter baseline (Android TYPE_STEP_COUNTER) */
  nativeBaselineCounter: number | null;
  /** Optional native boot counter / boot UUID token for reboot detection */
  nativeBootToken: string | null;
  /** Last native or Health Connect reconciliation wall timestamp */
  nativeLastSyncAtMs: number | null;
  /** Bounded list of already-applied background/Health Connect batch IDs */
  appliedBatchIds: string[];
  /** Highest reconciled Health Connect window endMs per source */
  reconciledWatermarkMs: number;
  /** Cumulative count of filtered shake/erratic bursts across sessions */
  rejectedShakeBursts: number;
}

export interface CumulativeHardwareReading {
  cumulativeSteps: number;
  timestampMs: number;
  bootToken?: string | null;
}

export interface BackgroundStepBatch {
  id: string;
  steps: number;
  startTimeMs: number;
  endTimeMs: number;
}

export interface ReconciliationResult {
  checkpoint: StepTrackingCheckpoint;
  deltaStepsToAward: number;
  rebootDetected: boolean;
  duplicateOrSkippedBatches: number;
}

const MAX_APPLIED_BATCH_IDS = 120;
const MAX_PLAUSIBLE_SINGLE_SYNC_STEPS = 100000;

export function createInitialStepCheckpoint(
  nowMs: number = Date.now()
): StepTrackingCheckpoint {
  return {
    version: 1,
    trackerAutoEnabled: true,
    pendingUnflushedSteps: 0,
    lastUpdatedAtMs: nowMs,
    lastLifecycleAtMs: nowMs,
    nativeBaselineCounter: null,
    nativeBootToken: null,
    nativeLastSyncAtMs: null,
    appliedBatchIds: [],
    reconciledWatermarkMs: 0,
    rejectedShakeBursts: 0,
  };
}

export function loadStepCheckpoint(): StepTrackingCheckpoint {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialStepCheckpoint();
    }
    const raw = window.localStorage.getItem(STEP_CHECKPOINT_STORAGE_KEY);
    if (!raw) return createInitialStepCheckpoint();
    const parsed = JSON.parse(raw) as Partial<StepTrackingCheckpoint>;
    if (!parsed || parsed.version !== 1) {
      return createInitialStepCheckpoint();
    }
    return {
      version: 1,
      trackerAutoEnabled:
        typeof parsed.trackerAutoEnabled === 'boolean'
          ? parsed.trackerAutoEnabled
          : true,
      pendingUnflushedSteps: Math.max(
        0,
        Math.floor(parsed.pendingUnflushedSteps ?? 0)
      ),
      lastUpdatedAtMs: Number(parsed.lastUpdatedAtMs ?? Date.now()),
      lastLifecycleAtMs: Number(parsed.lastLifecycleAtMs ?? Date.now()),
      nativeBaselineCounter:
        typeof parsed.nativeBaselineCounter === 'number' &&
        Number.isFinite(parsed.nativeBaselineCounter) &&
        parsed.nativeBaselineCounter >= 0
          ? Math.floor(parsed.nativeBaselineCounter)
          : null,
      nativeBootToken:
        typeof parsed.nativeBootToken === 'string' ? parsed.nativeBootToken : null,
      nativeLastSyncAtMs:
        typeof parsed.nativeLastSyncAtMs === 'number'
          ? parsed.nativeLastSyncAtMs
          : null,
      appliedBatchIds: Array.isArray(parsed.appliedBatchIds)
        ? parsed.appliedBatchIds.slice(-MAX_APPLIED_BATCH_IDS)
        : [],
      reconciledWatermarkMs: Math.max(0, Number(parsed.reconciledWatermarkMs ?? 0)),
      rejectedShakeBursts: Math.max(0, Math.floor(parsed.rejectedShakeBursts ?? 0)),
    };
  } catch {
    return createInitialStepCheckpoint();
  }
}

export function saveStepCheckpoint(checkpoint: StepTrackingCheckpoint): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      STEP_CHECKPOINT_STORAGE_KEY,
      JSON.stringify(checkpoint)
    );
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function clearStepCheckpoint(
  nowMs: number = Date.now()
): StepTrackingCheckpoint {
  const fresh = createInitialStepCheckpoint(nowMs);
  saveStepCheckpoint(fresh);
  return fresh;
}

export function queuePendingSteps(
  checkpoint: StepTrackingCheckpoint,
  stepsToAdd: number,
  nowMs: number = Date.now()
): StepTrackingCheckpoint {
  const clean = Math.max(0, Math.floor(stepsToAdd));
  if (clean <= 0) return checkpoint;
  return {
    ...checkpoint,
    pendingUnflushedSteps: checkpoint.pendingUnflushedSteps + clean,
    lastUpdatedAtMs: nowMs,
  };
}

export function consumePendingSteps(
  checkpoint: StepTrackingCheckpoint,
  nowMs: number = Date.now()
): { checkpoint: StepTrackingCheckpoint; stepsToAward: number } {
  const stepsToAward = Math.max(0, Math.floor(checkpoint.pendingUnflushedSteps));
  if (stepsToAward === 0) {
    return { checkpoint, stepsToAward: 0 };
  }
  return {
    stepsToAward,
    checkpoint: {
      ...checkpoint,
      pendingUnflushedSteps: 0,
      lastUpdatedAtMs: nowMs,
    },
  };
}

/**
 * Reconciles a cumulative hardware sensor reading (such as Android TYPE_STEP_COUNTER,
 * which counts steps since last device reboot).
 * - First reading establishes the baseline without awarding old pre-install/pre-session steps.
 * - Device reboot (detected via bootToken change OR counter < previous baseline) resets
 *   the baseline safely: if bootToken explicitly changed and counter >= 0, awards the
 *   fresh post-reboot steps up to a plausibility bound; if only counter dropped with no
 *   bootToken, resets baseline to current reading cleanly to prevent negative/phantom awards.
 * - Identical repeated readings yield 0 delta steps (idempotent).
 */
export function reconcileCumulativeHardwareSteps(
  checkpoint: StepTrackingCheckpoint,
  reading: CumulativeHardwareReading
): ReconciliationResult {
  const counter = Math.floor(reading.cumulativeSteps);
  if (!Number.isFinite(counter) || counter < 0) {
    return {
      checkpoint,
      deltaStepsToAward: 0,
      rebootDetected: false,
      duplicateOrSkippedBatches: 0,
    };
  }

  const prevBaseline = checkpoint.nativeBaselineCounter;
  const incomingBootToken = reading.bootToken ?? null;
  const hasExplicitBootChange =
    incomingBootToken !== null &&
    checkpoint.nativeBootToken !== null &&
    incomingBootToken !== checkpoint.nativeBootToken;

  // Initial anchor reading: record baseline without turning historical OS uptime steps into instant XP
  if (prevBaseline === null) {
    return {
      checkpoint: {
        ...checkpoint,
        nativeBaselineCounter: counter,
        nativeBootToken: incomingBootToken ?? checkpoint.nativeBootToken,
        nativeLastSyncAtMs: reading.timestampMs,
        lastUpdatedAtMs: reading.timestampMs,
      },
      deltaStepsToAward: 0,
      rebootDetected: false,
      duplicateOrSkippedBatches: 0,
    };
  }

  // Device reboot handling
  if (hasExplicitBootChange || counter < prevBaseline) {
    // On Android, TYPE_STEP_COUNTER resets to 0 on reboot. If bootToken confirms a fresh boot,
    // steps accumulated between reboot and app launch (counter) are genuine new steps.
    const postBootDelta =
      hasExplicitBootChange && counter <= MAX_PLAUSIBLE_SINGLE_SYNC_STEPS
        ? counter
        : 0;
    return {
      checkpoint: {
        ...checkpoint,
        nativeBaselineCounter: counter,
        nativeBootToken: incomingBootToken ?? checkpoint.nativeBootToken,
        nativeLastSyncAtMs: reading.timestampMs,
        lastUpdatedAtMs: reading.timestampMs,
      },
      deltaStepsToAward: postBootDelta,
      rebootDetected: true,
      duplicateOrSkippedBatches: 0,
    };
  }

  const rawDelta = counter - prevBaseline;
  if (rawDelta <= 0) {
    return {
      checkpoint: {
        ...checkpoint,
        nativeLastSyncAtMs: reading.timestampMs,
      },
      deltaStepsToAward: 0,
      rebootDetected: false,
      duplicateOrSkippedBatches: 0,
    };
  }

  const boundedDelta = Math.min(rawDelta, MAX_PLAUSIBLE_SINGLE_SYNC_STEPS);
  return {
    checkpoint: {
      ...checkpoint,
      nativeBaselineCounter: counter,
      nativeBootToken: incomingBootToken ?? checkpoint.nativeBootToken,
      nativeLastSyncAtMs: reading.timestampMs,
      lastUpdatedAtMs: reading.timestampMs,
    },
    deltaStepsToAward: boundedDelta,
    rebootDetected: false,
    duplicateOrSkippedBatches: 0,
  };
}

/**
 * Reconciles time-windowed background step records (e.g. Health Connect / foreground service
 * batches) idempotently using both batch ID deduplication and watermark time pruning.
 */
export function reconcileBackgroundStepBatches(
  checkpoint: StepTrackingCheckpoint,
  batches: readonly BackgroundStepBatch[],
  nowMs: number = Date.now()
): ReconciliationResult {
  if (batches.length === 0) {
    return {
      checkpoint,
      deltaStepsToAward: 0,
      rebootDetected: false,
      duplicateOrSkippedBatches: 0,
    };
  }

  const seenIds = new Set(checkpoint.appliedBatchIds);
  let nextWatermark = checkpoint.reconciledWatermarkMs;
  let awarded = 0;
  let skipped = 0;
  const newlyAppliedIds: string[] = [];

  const sorted = [...batches].sort((a, b) => a.startTimeMs - b.startTimeMs);

  for (const batch of sorted) {
    const cleanSteps = Math.floor(batch.steps);
    if (!batch.id || cleanSteps <= 0) {
      skipped += 1;
      continue;
    }
    if (seenIds.has(batch.id)) {
      skipped += 1;
      continue;
    }
    // Skip windows completely covered by an earlier reconciled watermark
    if (batch.endTimeMs <= nextWatermark && batch.endTimeMs > 0) {
      skipped += 1;
      continue;
    }

    let eligibleSteps = cleanSteps;
    // If partially overlapping an already-reconciled window, prorate only the uncovered tail
    if (
      nextWatermark > 0 &&
      batch.startTimeMs < nextWatermark &&
      batch.endTimeMs > nextWatermark
    ) {
      const totalSpan = Math.max(1, batch.endTimeMs - batch.startTimeMs);
      const uncoveredSpan = batch.endTimeMs - nextWatermark;
      eligibleSteps = Math.max(
        0,
        Math.round(cleanSteps * (uncoveredSpan / totalSpan))
      );
    }

    seenIds.add(batch.id);
    newlyAppliedIds.push(batch.id);
    awarded += eligibleSteps;
    if (batch.endTimeMs > nextWatermark) {
      nextWatermark = batch.endTimeMs;
    }
  }

  const combinedIds = [...checkpoint.appliedBatchIds, ...newlyAppliedIds].slice(
    -MAX_APPLIED_BATCH_IDS
  );

  return {
    checkpoint: {
      ...checkpoint,
      appliedBatchIds: combinedIds,
      reconciledWatermarkMs: nextWatermark,
      nativeLastSyncAtMs: nowMs,
      lastUpdatedAtMs: nowMs,
    },
    deltaStepsToAward: awarded,
    rebootDetected: false,
    duplicateOrSkippedBatches: skipped,
  };
}
