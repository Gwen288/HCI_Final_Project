import React, { useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudRain,
  FlaskConical,
  Footprints,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import { LOCATIONS, STORY_INTRO_BEATS } from '../../data/gameData';
import {
  STEP_TRACKING_GUIDANCE,
  StepTrackerSnapshot,
  getPlatformStepCapabilities,
} from '../../systems/stepTracker';
import {
  evaluateAtmosphereFrame,
  getWeatherPreviewLabel,
} from '../../systems/weatherSystem';
import { GameState, WeatherPreviewMode } from '../../types/game';

interface QuestsAndTestingViewProps {
  state: GameState;
  now: number;
  trackerSnapshot: StepTrackerSnapshot;
  autoSimRunning: boolean;
  onTogglePedometer: () => void;
  onSimulateSteps: (steps: number) => void;
  onToggleAutoSim: () => void;
  onSetWeatherPreviewMode: (mode: WeatherPreviewMode) => void;
  onOpenGuide: () => void;
  onReplayIntro: () => void;
  onResetGame: () => void;
}

const WEATHER_PREVIEW_MODES: WeatherPreviewMode[] = [
  'auto',
  'clear_day',
  'cloudy_day',
  'overcast_day',
  'windy_day',
  'drizzle_day',
  'heavy_rain_day',
  'sunset_dusk',
  'clear_night',
  'rainy_night',
];

export const QuestsAndTestingView: React.FC<QuestsAndTestingViewProps> = ({
  state,
  now,
  trackerSnapshot,
  autoSimRunning,
  onTogglePedometer,
  onSimulateSteps,
  onToggleAutoSim,
  onSetWeatherPreviewMode,
  onOpenGuide,
  onReplayIntro,
  onResetGame,
}) => {
  const [showDevTools, setShowDevTools] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const capabilities = getPlatformStepCapabilities();
  const activePreviewMode: WeatherPreviewMode = state.weatherPreviewMode ?? 'auto';
  const liveAtmosphere = evaluateAtmosphereFrame({
    locationIndex: state.currentLocationIndex,
    nowMs: now,
    runSeed: state.runSeed,
    previewMode: activePreviewMode,
  });

  return (
    <div className="space-y-6">
      {/* Adventure Guide & Onboarding Replay */}
      <div className="rpg-vellum-surface rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h2 className="font-display text-base sm:text-lg font-bold text-[#141C19]">
            Trailbound Codex &amp; First-Time Guide
          </h2>
          <p className="text-xs text-[#4A5552]">
            Review walking rules, Energy Cells, Stamina, and Shadow Veil stealth anytime.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenGuide}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0D8A5F] hover:bg-[#0B7450] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Open Guide</span>
          </button>
          <button
            type="button"
            onClick={onReplayIntro}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#EAE2CF] hover:bg-[#DFD5BE] text-[#141C19] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay Intro</span>
          </button>
        </div>
      </div>

      {/* Realm Exploration Journal & Storyline */}
      <div className="rpg-vellum-surface rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#0D8A5F]" />
          <h2 className="font-display text-lg font-bold text-[#141C19]">
            Main Storyline &amp; Realm Quests
          </h2>
        </div>

        <div className="space-y-2 text-xs sm:text-sm text-[#4A5552] pb-4 border-b border-[#141C19]/10 leading-relaxed">
          {STORY_INTRO_BEATS.map((b) => (
            <p key={b.title}>
              <strong className="text-[#141C19]">{b.title}:</strong> {b.body}
            </p>
          ))}
        </div>

        <div className="space-y-3">
          {LOCATIONS.map((loc, idx) => {
            const prog = state.locationProgress[idx];
            const isCurrent = state.currentLocationIndex === idx && state.level < 5;
            return (
              <div
                key={loc.index}
                className={`p-4 rounded-xl border space-y-2 ${
                  prog.questCompleted
                    ? 'bg-[#0D8A5F]/10 border-[#0D8A5F]/35'
                    : isCurrent
                    ? 'bg-[#F3EDE0] border-[#0D8A5F]'
                    : 'bg-[#F3EDE0]/50 border-[#141C19]/10 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-[#4A5552]">
                      Realm {idx + 1} · {loc.name}
                    </div>
                    <h3 className="font-display text-base font-bold text-[#141C19]">
                      {loc.questTitle}
                    </h3>
                  </div>
                  {prog.questCompleted ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D8A5F] shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Completed</span>
                    </span>
                  ) : (
                    <span className="font-mono text-xs text-[#4A5552] tabular-nums shrink-0">
                      {prog.obstaclesCleared}/5 Obstacles · {prog.enemiesDefeated}/3
                      Enemies
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-[#4A5552]">
                  {prog.questCompleted
                    ? loc.questCompletionText
                    : loc.questDescription}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Motion Step Tracking (Primary Real-World Walking System) */}
      <div className="rpg-vellum-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#0D8A5F]" />
            <h2 className="font-display text-lg font-bold text-[#141C19]">
              Live Motion Step Tracking
            </h2>
          </div>
          <span className="font-mono text-xs font-semibold text-[#141C19] tabular-nums">
            Sensor Steps: {state.sensorSteps.toLocaleString()}
          </span>
        </div>

        <p className="text-xs sm:text-sm text-[#4A5552] leading-relaxed">
          {capabilities.limitationSummary}
        </p>

        <div className="rounded-xl bg-[#EAE2CF]/65 border border-[#141C19]/10 p-3.5 space-y-1.5 text-xs text-[#4A5552] leading-relaxed">
          <div className="font-semibold text-[#141C19]">
            Carrying Position &amp; Step Accuracy
          </div>
          <p>{STEP_TRACKING_GUIDANCE.recommendedPlacement}</p>
          <p>{STEP_TRACKING_GUIDANCE.alternatePlacements}</p>
          <p className="text-[11px] opacity-90">
            {STEP_TRACKING_GUIDANCE.accuracyDisclaimer}
          </p>
        </div>

        <div className="pt-3 border-t border-[#141C19]/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs space-y-0.5">
            <div className="font-semibold text-[#141C19]">
              Tracker Status:{' '}
              {trackerSnapshot.status === 'listening'
                ? trackerSnapshot.activityState === 'walking'
                  ? `Active · Walking${
                      trackerSnapshot.cadenceSpm > 0
                        ? ` (${trackerSnapshot.cadenceSpm} spm)`
                        : ''
                    }`
                  : trackerSnapshot.activityState === 'confirming'
                  ? `Active · Confirming Stride (${trackerSnapshot.pendingConfirmSteps}/2)`
                  : trackerSnapshot.activityState === 'rejected_shake'
                  ? 'Active · Irregular Burst Filtered'
                  : 'Active (Listening automatically)'
                : trackerSnapshot.status === 'paused_background'
                ? 'Paused while app/tab was hidden (auto-resumes on return)'
                : trackerSnapshot.status === 'permission_required'
                ? 'Permission Required to Read Motion Sensor'
                : trackerSnapshot.status === 'permission_denied'
                ? 'Permission Denied by Browser'
                : trackerSnapshot.status === 'unsupported'
                ? 'Motion Sensor Not Exposed'
                : 'Paused by Player'}
            </div>
            <div className="text-[#4A5552] font-mono text-[11px] tabular-nums">
              Mode:{' '}
              {trackerSnapshot.sourceMode === 'native_android_bridge'
                ? 'Native Android Counter'
                : trackerSnapshot.sourceMode === 'browser_motion'
                ? 'Mobile Web Motion'
                : 'Unavailable'}{' '}
              · Filtered Shakes: {trackerSnapshot.rejectedShakeBursts}
              {trackerSnapshot.lastRecoveredSteps > 0
                ? ` · Recovered: ${trackerSnapshot.lastRecoveredSteps}`
                : ''}
            </div>
          </div>

          <button
            onClick={onTogglePedometer}
            disabled={
              !capabilities.hasDeviceMotion && !capabilities.hasNativeAndroidBridge
            }
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              trackerSnapshot.status === 'listening'
                ? 'bg-rose-700 hover:bg-rose-800 text-white'
                : 'bg-[#0D8A5F] hover:bg-[#0B7450] text-white'
            }`}
          >
            {trackerSnapshot.status === 'listening'
              ? 'Pause Live Pedometer'
              : trackerSnapshot.status === 'permission_required' ||
                trackerSnapshot.status === 'permission_denied'
              ? 'Grant Motion Permission'
              : 'Enable Live Pedometer'}
          </button>
        </div>
      </div>

      {/* Discreet Collapsible Developer & QA Testing Drawer */}
      <div className="rpg-vellum-surface rounded-2xl overflow-hidden">
        <button
          onClick={() => setShowDevTools((v) => !v)}
          aria-expanded={showDevTools}
          className="w-full min-h-[48px] px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#EFE7D4]/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <FlaskConical className="w-4 h-4 text-[#4A5552] shrink-0" />
            <span className="text-xs sm:text-sm font-semibold text-[#4A5552] truncate">
              Developer &amp; QA Testing Tools
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-[#4A5552] shrink-0">
            <span>{showDevTools ? 'Hide' : 'Expand'}</span>
            {showDevTools ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </div>
        </button>

        {showDevTools && (
          <div className="px-5 pb-5 pt-4 border-t border-[#141C19]/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#4A5552] max-w-lg">
                Desktop verification tools separated from live step tracking. Simulated
                steps apply the same 100-step Energy Cell and 50-step XP progression.
              </p>
              <span className="font-mono text-xs font-semibold text-[#B45309] tabular-nums">
                Simulated: {state.simulatedSteps.toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[50, 100, 500, 2000].map((amt) => (
                <button
                  key={amt}
                  onClick={() => onSimulateSteps(amt)}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#EAE2CF] hover:bg-[#DFD5BE] font-mono text-xs font-semibold text-[#141C19] flex items-center justify-center gap-1.5 cursor-pointer tabular-nums"
                >
                  <Footprints className="w-3.5 h-3.5 text-[#B45309]" />
                  <span>+{amt} Steps</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#141C19]/10">
              <button
                onClick={onToggleAutoSim}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                  autoSimRunning
                    ? 'bg-[#D97706] text-white'
                    : 'bg-[#EAE2CF] hover:bg-[#DFD5BE] text-[#141C19]'
                }`}
              >
                {autoSimRunning ? (
                  <>
                    <Square className="w-3.5 h-3.5" />
                    <span>Stop Auto-Walk Simulator (+25 steps/sec)</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Start Auto-Walk Simulator (+25 steps/sec)</span>
                  </>
                )}
              </button>

              {!confirmReset ? (
                <button
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-900 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Expedition</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setConfirmReset(false);
                      onResetGame();
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Full Reset
                  </button>
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-[#EAE2CF] text-xs font-medium text-[#4A5552] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#141C19]/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#141C19]">
                  <CloudRain className="w-4 h-4 text-[#0D8A5F]" />
                  <span>Region Atmosphere &amp; Day/Night Preview</span>
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#0D8A5F] tabular-nums">
                  {liveAtmosphere.profile.regionLabel} ·{' '}
                  {liveAtmosphere.atmosphereLabel}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {WEATHER_PREVIEW_MODES.map((mode) => {
                  const selected = activePreviewMode === mode;
                  return (
                    <button
                      key={mode}
                      onClick={() => onSetWeatherPreviewMode(mode)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0D8A5F] text-white'
                          : 'bg-[#EAE2CF] hover:bg-[#DFD5BE] text-[#141C19]'
                      }`}
                    >
                      {getWeatherPreviewLabel(mode)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
