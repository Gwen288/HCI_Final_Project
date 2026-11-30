import React, { useEffect } from 'react';
import { ChevronRight, Sparkles, X } from 'lucide-react';
import { GameState, OnboardingHintId } from '../../types/game';

interface OnboardingOverlayProps {
  state: GameState;
  onAdvanceIntro: () => void;
  onSkipIntro: () => void;
  onDismissHint: () => void;
}

interface HintContent {
  badge: string;
  title: string;
  body: React.ReactNode;
}

function getHintContent(hintId: OnboardingHintId): HintContent {
  switch (hintId) {
    case 'xp':
      return {
        badge: 'Hero Progression',
        title: 'XP AND CHARACTER GROWTH',
        body: (
          <>
            Earn <strong className="text-amber-300 font-semibold">XP</strong> from real walking (
            <strong className="text-amber-300 font-semibold">50 valid steps = 1 XP</strong>), clearing
            obstacles, and defeating enemies. Advancing to the next{' '}
            <strong className="text-[#F59E0B] font-semibold">Level</strong> unlocks stronger realms
            once you also clear this region&apos;s obstacles and guardians.
          </>
        ),
      };
    case 'energy_cells':
      return {
        badge: 'Core Resource',
        title: 'ENERGY CELLS',
        body: (
          <>
            <strong className="text-[#34D399] font-semibold">Energy Cells</strong> power enemy battles,
            unseal relic chests, and speed up{' '}
            <strong className="text-sky-300 font-semibold">Stamina</strong> recovery. You earn{' '}
            <strong className="text-[#34D399] font-semibold">1 Energy Cell</strong> every{' '}
            <strong className="text-[#34D399] font-semibold">100 valid steps</strong> (or by hiding
            in cover), up to <strong className="text-[#34D399] font-semibold">20 Cells</strong> max.
          </>
        ),
      };
    case 'obstacle':
      return {
        badge: 'Trail Exploration',
        title: 'OBSTACLES AND EXPLORATION',
        body: (
          <>
            Obstacles block the path ahead. Clear them with your hero&apos;s skill to open the
            trail, progress toward the next{' '}
            <strong className="text-[#F59E0B] font-semibold">Level</strong>, and earn{' '}
            <strong className="text-amber-300 font-semibold">+4 XP</strong>.
          </>
        ),
      };
    case 'battle':
      return {
        badge: 'Combat Rules',
        title: 'ENEMIES AND BATTLES',
        body: (
          <>
            Victory depends on carrying enough{' '}
            <strong className="text-[#34D399] font-semibold">Energy Cells</strong> to meet the
            enemy&apos;s Required Cells. If you are short,{' '}
            <strong className="text-sky-300 font-semibold">Retreat</strong> into cover to recover
            cells before attacking.
          </>
        ),
      };
    case 'stamina':
      return {
        badge: 'Camp & Endurance',
        title: 'STAMINA AND RESTING',
        body: (
          <>
            Each leg along the trail costs{' '}
            <strong className="text-sky-300 font-semibold">Stamina</strong>. When tired,{' '}
            <strong className="text-sky-300 font-semibold">Rest</strong> by the campfire to recover
            automatically over time or spend{' '}
            <strong className="text-[#34D399] font-semibold">Energy Cells</strong> — your real-world
            step tracking continues uninterrupted.
          </>
        ),
      };
    case 'shadow_veil':
      return {
        badge: 'Kaelen Stealth Ability',
        title: 'SHADOW VEIL',
        body: (
          <>
            Not every enemy needs to be confronted.{' '}
            <strong className="text-[#F59E0B] font-semibold">Shadow Veil</strong> conceals your
            presence, giving you a chance to move unseen past patrolling foes while saving{' '}
            <strong className="text-[#34D399] font-semibold">Energy Cells</strong>.
          </>
        ),
      };
  }
}

export const OnboardingOverlay: React.FC<OnboardingOverlayProps> = ({
  state,
  onAdvanceIntro,
  onSkipIntro,
  onDismissHint,
}) => {
  const onboarding = state.onboarding;
  const introPhase = onboarding?.introPhase ?? 'done';
  const activeHintId = onboarding?.activeHintId ?? null;

  // Auto-dismiss contextual hints smoothly after ~5.5s so players are never stuck clicking away
  useEffect(() => {
    if (introPhase !== 'done' || !activeHintId) return;
    const timer = window.setTimeout(() => {
      onDismissHint();
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [introPhase, activeHintId, onDismissHint]);

  // Never overlap with Evolution / Level-Up modal or pre-game screens
  if (!state.started || !state.selectedCharacterId || state.pendingLevelUp) {
    return null;
  }

  // Only show during active adventure scenes on the Trail tab (keeps Bag/Journal uncluttered)
  if (state.activeTab !== 'trail') {
    return null;
  }

  const isSequentialIntro =
    introPhase === 'journey_begins' || introPhase === 'walking_power';
  if (!isSequentialIntro && !activeHintId) {
    return null;
  }

  // Strict single-card guarantee: sequential intro takes precedence, then single activeHintId
  if (isSequentialIntro) {
    const isStepTwo = introPhase === 'walking_power';
    return (
      <div
        role="dialog"
        aria-live="polite"
        aria-label={
          isStepTwo ? 'Walking powers your adventure' : 'Your journey begins'
        }
        data-onboarding-phase={introPhase}
        className="fixed inset-x-0 bottom-16 lg:bottom-5 z-40 px-3 sm:px-6 pointer-events-none flex justify-center"
      >
        <div className="pointer-events-auto w-full max-w-xl rounded-2xl bg-[#101815]/95 backdrop-blur-md border border-[#F59E0B]/45 shadow-2xl p-4 sm:p-5 space-y-3 text-[#F4EFE4] animate-[onboardPanelIn_0.5s_ease-out]">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#F59E0B]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isStepTwo ? 'Adventure Guide · 2 of 2' : 'Adventure Guide · 1 of 2'}
                </span>
              </div>
              <h2 className="font-display text-[26px] sm:text-[30px] leading-tight font-bold text-[#F4EFE4]">
                {isStepTwo ? 'WALKING POWERS YOUR ADVENTURE' : 'YOUR JOURNEY BEGINS'}
              </h2>
            </div>

            <button
              type="button"
              onClick={onSkipIntro}
              aria-label="Skip introduction"
              className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium text-[#B8B2A4] hover:text-[#F4EFE4] hover:bg-white/10 cursor-pointer shrink-0 transition-colors"
            >
              Skip
            </button>
          </div>

          <p className="text-[15px] sm:text-base leading-relaxed text-[#F4EFE4]/95">
            {isStepTwo ? (
              <>
                Your steps in the real world fuel your journey here. As you walk, you gather
                experience and energy to help you face the challenges ahead.
              </>
            ) : (
              <>
                Beyond these paths lies a world waiting to be explored. Your journey will shape the
                strength of the one who walks beside you — growing your{' '}
                <strong className="text-[#F59E0B] font-semibold">Level</strong> as you awaken the
                Waystone Lanterns.
              </>
            )}
          </p>

          {isStepTwo && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl bg-white/5 border border-[#E7DEC8]/15 p-2.5 text-xs">
              <div className="flex items-center gap-1.5 text-[#34D399] font-semibold">
                <span className="inline-block w-2 h-2 rounded-full bg-[#34D399] shrink-0" />
                <span>100 valid steps = 1 Energy Cell</span>
              </div>
              <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
                <span className="inline-block w-2 h-2 rounded-full bg-amber-300 shrink-0" />
                <span>50 valid steps = 1 XP</span>
              </div>
              <div className="flex items-center gap-1.5 text-[#E7DEC8]/90 font-medium">
                <span className="inline-block w-2 h-2 rounded-full bg-[#F59E0B] shrink-0" />
                <span>Partial progress is retained</span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#B8B2A4]">
              {isStepTwo
                ? 'Look for the live step readout below.'
                : 'Contextual tips will appear briefly when you reach new mechanics.'}
            </span>

            <button
              type="button"
              onClick={onAdvanceIntro}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors shadow-sm"
            >
              <span>{isStepTwo ? 'Begin Exploring' : 'Continue'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hint = getHintContent(activeHintId!);

  return (
    <div
      role="status"
      aria-live="polite"
      data-onboarding-hint={activeHintId}
      className="fixed inset-x-0 bottom-16 lg:bottom-5 z-40 px-3 sm:px-6 pointer-events-none flex justify-center"
    >
      <div className="pointer-events-auto w-full max-w-xl rounded-2xl bg-[#101815]/94 backdrop-blur-md border border-[#E7DEC8]/30 shadow-2xl p-4 sm:p-4.5 space-y-2 text-[#F4EFE4] animate-[onboardPanelIn_0.5s_ease-out]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#F59E0B]">
              {hint.badge}
            </span>
            <h3 className="font-display text-lg sm:text-xl leading-snug font-bold text-[#F4EFE4]">
              {hint.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onDismissHint}
            aria-label="Dismiss hint"
            className="min-h-[36px] min-w-[36px] rounded-lg bg-white/5 hover:bg-white/15 border border-[#E7DEC8]/15 text-[#D8D2C5] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[15px] leading-relaxed text-[#F4EFE4]/92">{hint.body}</p>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[11px] text-[#B8B2A4]">
            Auto-closes shortly · Open Guide anytime from the top bar
          </span>
          <button
            type="button"
            onClick={onDismissHint}
            className="min-h-[36px] px-3 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#F4EFE4] cursor-pointer shrink-0 transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
