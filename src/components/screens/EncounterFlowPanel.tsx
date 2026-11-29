import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  EyeOff,
  FastForward,
  Search,
  ShieldAlert,
  Swords,
  Wind,
} from 'lucide-react';
import { CHARACTERS } from '../../data/gameData';
import { audioFx } from '../../systems/audioFx';
import {
  EncounterFlowPhase,
  advanceEncounterPhase,
  getEncounterConversation,
  getInitialEncounterPhase,
  skipEncounterDialogue,
} from '../../systems/enemyEncounterChoreography';
import { EnemyDef, GameState } from '../../types/game';
import { CharacterArt } from '../art/CharacterArt';
import { EnergyIcon, XpIcon } from '../art/ResourceIcons';
import { EnemyArt } from '../art/WorldArt';

interface EncounterFlowPanelProps {
  state: GameState;
  now: number;
  enemy: EnemyDef;
  enemySlot: 1 | 2 | 3;
  entranceSettled: boolean;
  isRepeatEncounter: boolean;
  encounterKey: string | null;
  onMarkDialogueSeen: (key?: string | null) => void;
  onStartBattle: () => void;
  onRetreat: () => void;
  onActivateAbility: () => void;
  onBypassWithShadowVeil?: () => void;
  onDecisionPhaseChange?: (isDecision: boolean) => void;
}

export const EncounterFlowPanel: React.FC<EncounterFlowPanelProps> = ({
  state,
  now,
  enemy,
  enemySlot,
  entranceSettled,
  isRepeatEncounter,
  encounterKey,
  onMarkDialogueSeen,
  onStartBattle,
  onRetreat,
  onActivateAbility,
  onBypassWithShadowVeil,
  onDecisionPhaseChange,
}) => {
  const charId = state.selectedCharacterId ?? 'kaelen';
  const charDef = CHARACTERS[charId];
  const hasEnough = state.energyCells >= enemy.requiredCells;
  const abilityOnCooldown =
    state.abilityCooldownUntil !== null && now < state.abilityCooldownUntil;
  const cooldownLeft = state.abilityCooldownUntil
    ? Math.max(0, Math.ceil((state.abilityCooldownUntil - now) / 1000))
    : 0;
  const isJourneyAbilityHero = charDef.ability.category === 'journey';
  const canShadowVeil = isJourneyAbilityHero && !abilityOnCooldown;

  const conversation = useMemo(
    () =>
      getEncounterConversation({
        characterId: charId,
        locationIndex: state.currentLocationIndex,
        enemy,
        enemySlot,
      }),
    [charId, state.currentLocationIndex, enemy, enemySlot]
  );

  const isShadowVeilVantage = Boolean(
    state.activeStealthVantage && enemySlot < 3 && enemy.visualType !== 'guardian'
  );
  const veilActiveButDetected = Boolean(
    charId === 'kaelen' &&
      state.abilityActiveUntil !== null &&
      now < state.abilityActiveUntil &&
      !isShadowVeilVantage &&
      (enemySlot === 3 || enemy.visualType === 'guardian')
  );

  const [phase, setPhase] = useState<EncounterFlowPhase>(() =>
    getInitialEncounterPhase(isRepeatEncounter || isShadowVeilVantage)
  );
  const [actionLocked, setActionLocked] = useState(false);

  const actionLockedRef = useRef(false);
  const markedSeenRef = useRef(false);
  const onMarkSeenRef = useRef(onMarkDialogueSeen);
  onMarkSeenRef.current = onMarkDialogueSeen;

  // Reset phase & submission guard cleanly if encounter node changes
  useEffect(() => {
    actionLockedRef.current = false;
    setActionLocked(false);
    markedSeenRef.current = isRepeatEncounter;
    setPhase(getInitialEncounterPhase(isRepeatEncounter || isShadowVeilVantage));
    return () => {
      audioFx.stopSpeech();
    };
  }, [encounterKey, isRepeatEncounter, isShadowVeilVantage]);

  useEffect(() => {
    onDecisionPhaseChange?.(phase === 'decision');
    return () => {
      onDecisionPhaseChange?.(false);
    };
  }, [phase, onDecisionPhaseChange]);

  // Stop any speech cleanly on unmount
  useEffect(() => {
    return () => {
      audioFx.stopSpeech();
    };
  }, []);

  // Stage 1 ('approaching') -> Stage 2 ('player_speaks') once enemy settles on trail
  useEffect(() => {
    if (phase !== 'approaching') return;

    const delayMs = entranceSettled ? 220 : 1450;
    const timer = window.setTimeout(() => {
      setPhase((curr) => (curr === 'approaching' ? advanceEncounterPhase(curr) : curr));
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [phase, entranceSettled]);

  // Stage 2 & Stage 3 voice cue playback + auto-advance timers, and clean audio stop on Decision
  useEffect(() => {
    if (phase === 'player_speaks') {
      audioFx.playSpeechCue(charId, state.soundEnabled);
      const timer = window.setTimeout(() => {
        setPhase((curr) => (curr === 'player_speaks' ? advanceEncounterPhase(curr) : curr));
      }, conversation.playerReadMs);
      return () => {
        window.clearTimeout(timer);
      };
    }

    if (phase === 'enemy_speaks') {
      audioFx.playSpeechCue(conversation.enemyVoiceKey, state.soundEnabled);
      const timer = window.setTimeout(() => {
        setPhase((curr) => (curr === 'enemy_speaks' ? advanceEncounterPhase(curr) : curr));
      }, conversation.enemyReadMs);
      return () => {
        window.clearTimeout(timer);
      };
    }

    if (phase === 'decision' || phase === 'inspect') {
      audioFx.stopSpeech();
      if (!markedSeenRef.current) {
        markedSeenRef.current = true;
        onMarkSeenRef.current(encounterKey);
      }
    }

    return undefined;
  }, [
    phase,
    charId,
    state.soundEnabled,
    conversation.enemyVoiceKey,
    conversation.playerReadMs,
    conversation.enemyReadMs,
    encounterKey,
  ]);

  const handleContinueDialogue = () => {
    setPhase((curr) => advanceEncounterPhase(curr));
  };

  const handleSkipDialogue = () => {
    audioFx.stopSpeech();
    if (!markedSeenRef.current) {
      markedSeenRef.current = true;
      onMarkSeenRef.current(encounterKey);
    }
    setPhase((curr) => skipEncounterDialogue(curr));
  };

  const runGuardedAction = (fn: () => void) => {
    if (actionLockedRef.current) return;
    actionLockedRef.current = true;
    setActionLocked(true);
    audioFx.stopSpeech();
    fn();
  };

  if (phase === 'approaching') {
    return (
      <div
        data-encounter-phase="approaching"
        className="rounded-xl bg-[#101815]/95 border border-[#E7DEC8]/20 px-4 py-3 flex items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-amber-300">
            Trail Encounter · Incoming Threat
          </p>
          <p className="font-display text-sm sm:text-base font-bold text-[#F4EFE4] truncate">
            {enemy.name} — {conversation.enemySubline}...
          </p>
        </div>
        <button
          type="button"
          onClick={handleSkipDialogue}
          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-[#E7DEC8]/15 text-xs font-semibold text-[#E7DEC8] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <FastForward className="w-3.5 h-3.5" />
          <span>Skip</span>
        </button>
      </div>
    );
  }

  if (phase === 'player_speaks') {
    return (
      <div
        data-encounter-phase="player_speaks"
        className="rounded-xl bg-[#101815]/95 border border-amber-400/45 p-3.5 sm:p-4 space-y-3 shadow-lg"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={handleContinueDialogue}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleContinueDialogue();
            }
          }}
          aria-label={`${conversation.playerSpeaker} speaking. Tap to continue.`}
          className="flex items-start gap-3.5 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 rounded-lg"
        >
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-[#0B120F] border border-amber-400/40 overflow-hidden flex items-end justify-center p-1 shrink-0">
            <CharacterArt
              characterId={charId}
              stage={state.growthStage}
              equippedWeaponId={state.equippedWeaponId}
              pose="idle"
              facing="right"
              disablePoseCss
              className="w-full h-full"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-display text-base sm:text-lg font-bold text-[#F59E0B]">
                {conversation.playerSpeaker}
              </span>
              <span className="text-[11px] text-[#B8B2A4]">
                {conversation.playerSubline}
              </span>
            </div>
            <p className="text-sm sm:text-[15px] text-[#F4EFE4] leading-relaxed font-medium">
              “{conversation.playerLine}”
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E7DEC8]/10">
          <span className="text-[11px] text-[#B8B2A4]">
            Dialogue 1 of 2 · Tap line to continue
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSkipDialogue}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-[#E7DEC8]/15 text-xs font-medium text-[#C7C0B0] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>Skip</span>
            </button>
            <button
              type="button"
              onClick={handleContinueDialogue}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Continue</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'enemy_speaks') {
    return (
      <div
        data-encounter-phase="enemy_speaks"
        className="rounded-xl bg-[#101815]/95 border border-rose-400/45 p-3.5 sm:p-4 space-y-3 shadow-lg"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={handleContinueDialogue}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleContinueDialogue();
            }
          }}
          aria-label={`${conversation.enemySpeaker} speaking. Tap to continue to choices.`}
          className="flex items-start gap-3.5 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 rounded-lg"
        >
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-[#191113] border border-rose-400/40 overflow-hidden flex items-end justify-center p-1 shrink-0">
            <EnemyArt
              visualType={enemy.visualType}
              pose="idle"
              facing="left"
              disableCssAnim
              className="w-full h-full"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-display text-base sm:text-lg font-bold text-rose-300">
                {conversation.enemySpeaker}
              </span>
              <span className="text-[11px] text-[#B8B2A4]">
                {enemy.enemyClass} · {enemy.difficultyLabel}
              </span>
            </div>
            <p className="text-sm sm:text-[15px] text-[#F4EFE4] leading-relaxed font-medium">
              “{conversation.enemyLine}”
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E7DEC8]/10">
          <span className="text-[11px] text-[#B8B2A4]">
            Dialogue 2 of 2 · Tap line to decide
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSkipDialogue}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-[#E7DEC8]/15 text-xs font-medium text-[#C7C0B0] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>Skip</span>
            </button>
            <button
              type="button"
              onClick={handleContinueDialogue}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#0D8A5F] hover:bg-[#0B7450] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Decide</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'inspect') {
    const shortfall = Math.max(0, enemy.requiredCells - state.energyCells);
    return (
      <div
        data-encounter-phase="inspect"
        className="rounded-xl bg-[#101815]/95 border border-[#E7DEC8]/20 p-3.5 sm:p-4 space-y-3 shadow-lg"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-[#191113] border border-[#E7DEC8]/20 overflow-hidden flex items-end justify-center p-1 shrink-0">
            <EnemyArt
              visualType={enemy.visualType}
              pose="idle"
              facing="left"
              disableCssAnim
              className="w-full h-full"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base sm:text-lg font-bold text-[#F4EFE4]">
                {enemy.name}
              </h3>
              <span className="text-[11px] font-medium text-amber-300">
                {enemy.enemyClass} · {enemy.difficultyLabel}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#D8D2C5] leading-relaxed">
              {enemy.lore}
            </p>
            <p className="text-[11px] text-[#B8B2A4]">{conversation.enemySubline}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-[#E7DEC8]/10 font-mono tabular-nums text-xs">
          <div className="rounded-lg bg-white/5 px-2.5 py-2 border border-[#E7DEC8]/10">
            <div className="text-[10px] font-sans text-[#B8B2A4]">Required</div>
            <div className="text-sm font-bold text-[#F4EFE4] inline-flex items-center gap-1 mt-0.5">
              <EnergyIcon className="w-3.5 h-3.5" />
              <span>{enemy.requiredCells} Cells</span>
            </div>
          </div>
          <div className="rounded-lg bg-white/5 px-2.5 py-2 border border-[#E7DEC8]/10">
            <div className="text-[10px] font-sans text-[#B8B2A4]">Your Energy</div>
            <div
              className={`text-sm font-bold mt-0.5 ${
                hasEnough ? 'text-[#34D399]' : 'text-rose-300'
              }`}
            >
              {state.energyCells}/20 Cells
            </div>
          </div>
          <div className="rounded-lg bg-white/5 px-2.5 py-2 border border-[#E7DEC8]/10">
            <div className="text-[10px] font-sans text-[#B8B2A4]">Victory XP</div>
            <div className="text-sm font-bold text-amber-300 inline-flex items-center gap-1 mt-0.5">
              <XpIcon className="w-3.5 h-3.5" />
              <span>+{enemy.xpReward} XP</span>
            </div>
          </div>
        </div>

        <p
          className={`text-xs font-medium ${
            hasEnough ? 'text-[#34D399]' : 'text-rose-300'
          }`}
        >
          {hasEnough
            ? `Readiness: You carry enough Energy Cells (${state.energyCells}/${enemy.requiredCells}) to win cleanly.`
            : `Readiness: Short by ${shortfall} Energy Cell(s). Retreat to recover or use Shadow Veil before engaging.`}
        </p>

        <button
          type="button"
          onClick={() => setPhase('decision')}
          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-[#E7DEC8]/20 text-sm font-semibold text-[#F4EFE4] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Choices</span>
        </button>
      </div>
    );
  }

  const highlightBattleCells =
    state.onboarding?.introPhase === 'done' &&
    state.onboarding?.activeHintId === 'battle';

  // Stage 4 ('decision'): Explicit Player Decision Screen ("WHAT WILL YOU DO?")
  return (
    <div
      data-encounter-phase="decision"
      className="rounded-xl bg-[#101815]/95 border border-[#E7DEC8]/20 p-3.5 sm:p-4 space-y-3 shadow-lg"
    >
      {isShadowVeilVantage && (
        <div
          data-shadow-vantage="true"
          className="px-3.5 py-2.5 rounded-xl bg-indigo-950/75 border border-indigo-400/45 text-xs text-indigo-100 flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="min-w-0">
            <p className="font-semibold text-indigo-200">
              Unseen · Shadow Veil Active
            </p>
            <p className="text-[11px] text-indigo-100/85">
              {enemy.name} has not detected you. Slip past without spending Energy Cells, or strike from stealth.
            </p>
          </div>
          {onBypassWithShadowVeil && (
            <button
              type="button"
              disabled={actionLocked}
              onClick={() => runGuardedAction(onBypassWithShadowVeil)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <Wind className="w-3.5 h-3.5" />
              <span>Slip Past Unseen</span>
            </button>
          )}
        </div>
      )}

      {veilActiveButDetected && (
        <div className="px-3 py-2 rounded-xl bg-amber-950/60 border border-amber-400/35 text-xs text-amber-200">
          Guardian vigilance pierces Shadow Veil — direct confrontation ahead.
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h3 className="font-display text-base sm:text-lg font-bold tracking-wide text-[#F59E0B]">
            WHAT WILL YOU DO?
          </h3>
          <p className="text-xs text-[#D8D2C5] mt-0.5">
            {isShadowVeilVantage
              ? `Hidden beside ${enemy.name} (${enemy.difficultyLabel})`
              : isRepeatEncounter
              ? conversation.repeatSummary
              : `${enemy.name} · ${enemy.enemyClass} (${enemy.difficultyLabel})`}
          </p>
        </div>

        <div
          data-onboard-target="battle_cells"
          className={`text-right font-mono tabular-nums shrink-0 text-xs transition-all ${
            highlightBattleCells
              ? 'ring-2 ring-[#F59E0B] bg-amber-950/55 px-2.5 py-1 rounded-lg shadow-[0_0_16px_rgba(245,158,11,0.35)]'
              : ''
          }`}
        >
          <div
            className={`font-bold inline-flex items-center gap-1 ${
              hasEnough ? 'text-[#34D399]' : 'text-rose-400'
            }`}
          >
            <EnergyIcon className="w-3.5 h-3.5" />
            <span>
              Req {enemy.requiredCells} · Yours {state.energyCells}
            </span>
          </div>
          <div className="text-[11px] text-amber-300 inline-flex items-center justify-end gap-1 w-full">
            <XpIcon className="w-3.5 h-3.5" />
            <span>+{enemy.xpReward} XP</span>
          </div>
        </div>
      </div>

      {!hasEnough && !isShadowVeilVantage && (
        <div className="px-3 py-2 rounded-xl bg-rose-950/65 border border-rose-500/35 text-xs text-rose-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
          <span>
            You have {state.energyCells} Energy Cells, below the {enemy.requiredCells}{' '}
            required. Retreat or evade cleanly if you are not ready to fight.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={actionLocked}
          onClick={() => runGuardedAction(onStartBattle)}
          className={`min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap ${
            hasEnough
              ? 'bg-[#0D8A5F] hover:bg-[#0B7450] text-white'
              : 'bg-rose-700 hover:bg-rose-800 text-white'
          }`}
        >
          <Swords className="w-4 h-4 shrink-0" />
          <span>Attack ({enemy.requiredCells} Cells)</span>
        </button>

        <button
          type="button"
          disabled={actionLocked}
          onClick={() => runGuardedAction(onRetreat)}
          className="min-h-[48px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-[#E7DEC8]/15 text-[#F4EFE4] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <EyeOff className="w-4 h-4 shrink-0" />
          <span>Retreat (Hide 60s)</span>
        </button>

        <button
          type="button"
          disabled={actionLocked || !canShadowVeil}
          title={
            !isJourneyAbilityHero
              ? `${charDef.name} uses ${charDef.ability.name} inside Battle`
              : abilityOnCooldown
              ? `Shadow Veil cooling down (${cooldownLeft}s remaining)`
              : 'Evade encounter cleanly without hiding risk'
          }
          onClick={() => {
            if (!canShadowVeil) return;
            runGuardedAction(onActivateAbility);
          }}
          className={`min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            canShadowVeil
              ? 'bg-teal-800 hover:bg-teal-700 text-white cursor-pointer'
              : 'bg-white/5 border border-[#E7DEC8]/10 text-[#8E897E] cursor-not-allowed'
          }`}
        >
          <Wind className="w-4 h-4 shrink-0" />
          <span className="truncate">
            {!isJourneyAbilityHero
              ? 'Shadow Veil (Kaelen Only)'
              : abilityOnCooldown
              ? `Shadow Veil (${cooldownLeft}s Cooldown)`
              : 'Shadow Veil · Evade'}
          </span>
        </button>

        <button
          type="button"
          disabled={actionLocked}
          onClick={() => setPhase('inspect')}
          className="min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-950/50 hover:bg-amber-950/75 border border-amber-400/30 text-amber-200 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <Search className="w-4 h-4 shrink-0" />
          <span>Inspect Enemy</span>
        </button>
      </div>
    </div>
  );
};
