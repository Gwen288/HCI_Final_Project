import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  dialogueOverlayTarget?: HTMLElement | null;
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
  dialogueOverlayTarget,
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

  // Stage 1 ('approaching') -> Stage 2 ('player_speaks') ONLY after enemy has landed & settled
  const landingSoundPlayedRef = useRef(false);
  useEffect(() => {
    landingSoundPlayedRef.current = false;
  }, [encounterKey]);

  useEffect(() => {
    if (phase !== 'approaching') return;

    if (entranceSettled && !landingSoundPlayedRef.current) {
      landingSoundPlayedRef.current = true;
      audioFx.playSpeechCue(conversation.enemyVoiceKey, state.soundEnabled);
    }

    const delayMs = entranceSettled ? 460 : 3600;
    const timer = window.setTimeout(() => {
      setPhase((curr) => (curr === 'approaching' ? advanceEncounterPhase(curr) : curr));
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [phase, entranceSettled, conversation.enemyVoiceKey, state.soundEnabled]);

  // Stage 2 & Stage 3 voice cue playback (manual player-controlled pacing; never auto-advances)
  useEffect(() => {
    if (phase === 'player_speaks') {
      audioFx.playSpeechCue(charId, state.soundEnabled);
      return undefined;
    }

    if (phase === 'enemy_speaks') {
      audioFx.playSpeechCue(conversation.enemyVoiceKey, state.soundEnabled);
      return undefined;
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

  const renderIntoViewportOverlay = (content: React.ReactNode) =>
    dialogueOverlayTarget ? createPortal(content, dialogueOverlayTarget) : content;

  if (phase === 'approaching') {
    return renderIntoViewportOverlay(
      <div className="px-2.5 sm:px-5 pb-2.5 sm:pb-4 pointer-events-none flex justify-center">
        <div
          data-encounter-phase="approaching"
          className="pointer-events-auto w-full max-w-2xl rounded-2xl bg-[#0E1613]/88 backdrop-blur-md border border-[#E7DEC8]/25 shadow-[0_10px_28px_rgba(0,0,0,0.55)] px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-3"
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
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-[#E7DEC8]/15 text-xs font-semibold text-[#E7DEC8] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>Skip</span>
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'player_speaks' || phase === 'enemy_speaks') {
    const isPlayerTurn = phase === 'player_speaks';
    const speakerName = isPlayerTurn ? conversation.playerSpeaker : conversation.enemySpeaker;
    const speakerSubline = isPlayerTurn
      ? conversation.playerSubline
      : `${enemy.enemyClass} · ${enemy.difficultyLabel}`;
    const lineText = isPlayerTurn ? conversation.playerLine : conversation.enemyLine;
    const stepHint = isPlayerTurn
      ? 'Dialogue 1 of 2 · Tap to continue'
      : 'Dialogue 2 of 2 · Tap to decide';
    const continueLabel = isPlayerTurn ? 'Continue' : 'Decide';

    return renderIntoViewportOverlay(
      <div className="px-2.5 sm:px-5 pb-2.5 sm:pb-4 pointer-events-none flex justify-center">
        <div
          data-encounter-phase={phase}
          data-speaker-side={isPlayerTurn ? 'left' : 'right'}
          className="pointer-events-auto relative w-full max-w-2xl pt-4 sm:pt-5"
        >
          {/* Main horizontal RPG dialogue panel with BOTH character profiles framed on opposite sides facing each other */}
          <div
            className={`relative rounded-2xl bg-[#0E1613]/92 backdrop-blur-md border shadow-[0_12px_32px_rgba(0,0,0,0.65)] pt-3 pb-2.5 sm:pt-3.5 sm:pb-3 pl-[96px] sm:pl-[128px] pr-[96px] sm:pr-[128px] space-y-2 ${
              isPlayerTurn ? 'border-amber-400/50' : 'border-rose-400/50'
            }`}
          >
            <div
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                handleContinueDialogue();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  handleContinueDialogue();
                }
              }}
              aria-label={
                isPlayerTurn
                  ? `${speakerName} speaking. Tap to continue.`
                  : `${speakerName} speaking. Tap to continue to choices.`
              }
              className={`cursor-pointer text-left rounded-lg space-y-1 focus-visible:outline-none focus-visible:ring-2 ${
                isPlayerTurn
                  ? 'focus-visible:ring-amber-400/70'
                  : 'focus-visible:ring-rose-400/70'
              }`}
            >
              {/* Speaker nameplate toward upper-left of the dialogue content */}
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span
                  className={`font-display text-sm sm:text-base font-bold tracking-wide ${
                    isPlayerTurn ? 'text-[#F59E0B]' : 'text-rose-300'
                  }`}
                >
                  {speakerName}
                </span>
                <span className="text-[11px] text-[#B8B2A4] truncate">
                  {speakerSubline}
                </span>
              </div>

              {/* Dialogue text positioned opposite the speaker portrait */}
              <p className="text-[13px] sm:text-[15px] text-[#F4EFE4] leading-snug sm:leading-relaxed font-medium">
                “{lineText}”
              </p>
            </div>

            {/* Continue / Skip footer row */}
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#E7DEC8]/10">
              <span className="hidden sm:inline text-[11px] text-[#B8B2A4]">
                {stepHint}
              </span>
              <span className="sm:hidden text-[10px] text-[#B8B2A4]">
                {isPlayerTurn ? '1 of 2 · Tap' : '2 of 2 · Tap'}
              </span>
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSkipDialogue();
                  }}
                  className="min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-[#E7DEC8]/15 text-xs font-medium text-[#C7C0B0] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  <span>Skip</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleContinueDialogue();
                  }}
                  className={`min-h-[34px] sm:min-h-[36px] px-3 sm:px-3.5 py-1 rounded-lg text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    isPlayerTurn
                      ? 'bg-[#D97706] hover:bg-[#B45309]'
                      : 'bg-[#0D8A5F] hover:bg-[#0B7450]'
                  }`}
                >
                  <span>{continueLabel}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Left speaker portrait: Player character facing right toward enemy */}
          <div
            className={`absolute top-0 left-0 sm:-left-1.5 z-10 w-[84px] h-[92px] sm:w-[112px] sm:h-[120px] rounded-2xl border-2 shadow-[0_8px_24px_rgba(0,0,0,0.7)] overflow-hidden flex items-end justify-center p-1 pointer-events-none transition-all duration-200 ${
              isPlayerTurn
                ? 'bg-[#0B120F]/95 border-amber-400/80 scale-100 opacity-100'
                : 'bg-[#0B120F]/80 border-[#E7DEC8]/20 scale-95 opacity-75'
            }`}
          >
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

          {/* Right speaker portrait: Enemy character facing left toward player */}
          <div
            className={`absolute top-0 right-0 sm:-right-1.5 z-10 w-[84px] h-[92px] sm:w-[112px] sm:h-[120px] rounded-2xl border-2 shadow-[0_8px_24px_rgba(0,0,0,0.7)] overflow-hidden flex items-end justify-center p-1 pointer-events-none transition-all duration-200 ${
              !isPlayerTurn
                ? 'bg-[#191113]/95 border-rose-400/80 scale-100 opacity-100'
                : 'bg-[#191113]/80 border-[#E7DEC8]/20 scale-95 opacity-75'
            }`}
          >
            <EnemyArt
              visualType={enemy.visualType}
              pose="idle"
              facing="left"
              disableCssAnim
              className="w-full h-full"
            />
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
