import React, { useState } from 'react';
import { ArrowRight, BookOpen, Compass, Shield, Swords, Wind } from 'lucide-react';
import { CHARACTERS, GAME_CONSTANTS, STORY_INTRO_BEATS } from '../../data/gameData';
import { CharacterId, GameState } from '../../types/game';
import { CharacterArt } from '../art/CharacterArt';
import { EnergyIcon, XpIcon } from '../art/ResourceIcons';
import { EnvironmentBackdrop } from '../art/WorldArt';

interface TitleScreenProps {
  hasSavedRun: boolean;
  savedState: GameState;
  onContinue: () => void;
  onNewExpedition: () => void;
  onSkipToSelect: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedRun,
  savedState,
  onContinue,
  onNewExpedition,
  onSkipToSelect,
}) => {
  const savedChar = savedState.selectedCharacterId
    ? CHARACTERS[savedState.selectedCharacterId]
    : null;

  return (
    <div className="min-h-dvh flex flex-col lg:grid lg:grid-cols-12 bg-[#101815] text-[#F4EFE4]">
      {/* Visual 2D Fantasy Realm Showcase */}
      <div className="relative lg:col-span-7 min-h-[300px] sm:min-h-[360px] lg:min-h-dvh overflow-hidden flex flex-col justify-between p-6 lg:p-12">
        <EnvironmentBackdrop locationIndex={0} traveling pace="brisk" />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#0C1310]/70 via-transparent to-[#0C1310]/85 pointer-events-none"
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <span className="font-display text-xl lg:text-2xl font-bold tracking-wide text-[#F4EFE4] drop-shadow-sm">
            Trailbound
          </span>
          <span className="text-xs font-medium text-[#E7DEC8]/85 drop-shadow-sm">
            Walking Adventure RPG
          </span>
        </div>

        <div className="relative z-10 mt-auto pt-10 pb-3 lg:pb-8 flex items-end justify-center gap-5 sm:gap-8">
          <CharacterArt
            characterId="kaelen"
            stage={1}
            pose="travel"
            pace="brisk"
            scenic
            className="w-24 h-24 sm:w-28 sm:h-28 lg:w-32 lg:h-32"
          />
          <CharacterArt
            characterId="lyra"
            stage={3}
            equippedWeaponId="verdant_leafblade"
            scenic
            pose="idle"
            className="w-28 h-28 sm:w-32 sm:h-32 lg:w-40 lg:h-40"
          />
          <CharacterArt
            characterId="orin"
            stage={2}
            scenic
            pose="idle"
            className="w-24 h-24 sm:w-28 sm:h-28 lg:w-32 lg:h-32"
          />
        </div>

        <div className="relative z-10 text-xs text-[#E7DEC8]/90 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
          <span>100 Steps = 1 Energy Cell</span>
          <span aria-hidden="true">·</span>
          <span>50 Steps = 1 XP</span>
          <span aria-hidden="true">·</span>
          <span className="font-sans">4 Realms &amp; Evolutions</span>
        </div>
      </div>

      {/* Expedition Launch Column */}
      <div className="lg:col-span-5 flex flex-col justify-center p-6 sm:p-10 lg:p-14 bg-[#F3EDE0] text-[#141C19] border-t lg:border-t-0 lg:border-l border-[#141C19]/15">
        <div className="max-w-md w-full mx-auto space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#0D8A5F]">
              The Four Lanterns of Aethelgard
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#141C19] text-balance leading-tight">
              Every real-world step powers your journey.
            </h1>
            <p className="text-sm sm:text-base text-[#4A5552] leading-relaxed">
              Walk to charge kinetic Energy Cells and earn XP. Outsmart marsh beasts,
              unlock sealed relic chests, and evolve your hero from Level 1 to Level 5.
            </p>
          </div>

          {hasSavedRun && savedChar && (
            <div className="rpg-vellum-surface rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-[#4A5552]">Active Expedition</p>
                  <p className="font-display text-lg font-bold text-[#141C19] truncate">
                    {savedChar.name} · Level {savedState.level}
                  </p>
                </div>
                <div className="text-right font-mono text-xs tabular-nums text-[#141C19] shrink-0">
                  <div className="inline-flex items-center justify-end gap-1 font-semibold text-[#0D8A5F]">
                    <EnergyIcon className="w-3.5 h-3.5" />
                    <span>{savedState.energyCells}/20 Cells</span>
                  </div>
                  <div className="text-[#4A5552]">
                    {savedState.totalSteps.toLocaleString()} steps
                  </div>
                </div>
              </div>
              <button
                onClick={onContinue}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0D8A5F] hover:bg-[#0B7450] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Resume Expedition</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="space-y-3 pt-1">
            <button
              onClick={onNewExpedition}
              className={`w-full min-h-[48px] px-5 py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                hasSavedRun
                  ? 'rpg-vellum-surface hover:bg-[#EFE7D4] text-[#141C19]'
                  : 'bg-[#0D8A5F] hover:bg-[#0B7450] text-white'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>
                {hasSavedRun
                  ? 'Start Fresh Expedition (Story Intro)'
                  : 'Begin Expedition'}
              </span>
            </button>

            <button
              onClick={onSkipToSelect}
              className="w-full min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium text-[#4A5552] hover:text-[#141C19] hover:bg-[#EAE2CF] transition-colors cursor-pointer"
            >
              Skip Story &amp; Choose Hero
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface StoryIntroProps {
  onComplete: () => void;
  onSkip: () => void;
}

export const StoryIntroScreen: React.FC<StoryIntroProps> = ({ onComplete, onSkip }) => {
  const [beatIdx, setBeatIdx] = useState(0);
  const beat = STORY_INTRO_BEATS[beatIdx];
  const isLast = beatIdx === STORY_INTRO_BEATS.length - 1;

  return (
    <div className="min-h-dvh flex flex-col bg-[#101815] text-[#F4EFE4]">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E7DEC8]/15">
        <span className="font-display text-lg font-bold tracking-wide text-[#F4EFE4]">
          Trailbound · Prologue
        </span>
        <button
          onClick={onSkip}
          className="min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium text-[#C7C0B0] hover:text-[#F4EFE4] hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
        >
          Skip Intro
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-5 sm:p-10">
        <div className="max-w-xl w-full space-y-7">
          <div className="relative h-56 sm:h-68 rounded-2xl overflow-hidden border border-[#E7DEC8]/20 shadow-lg">
            <EnvironmentBackdrop
              locationIndex={beatIdx === 0 ? 0 : beatIdx === 1 ? 1 : 3}
              traveling
              pace="walking"
            />
            <div
              className={`absolute inset-0 z-10 flex items-end pb-3 sm:pb-4 ${
                beatIdx === 2
                  ? 'justify-start pl-[18%]'
                  : beatIdx === 1
                  ? 'justify-center pl-[14%]'
                  : 'justify-center'
              }`}
            >
              <CharacterArt
                characterId={beatIdx === 0 ? 'kaelen' : beatIdx === 1 ? 'lyra' : 'orin'}
                stage={beatIdx === 2 ? 5 : 1}
                pose="travel"
                pace="walking"
                scenic
                className="w-28 h-28 sm:w-32 sm:h-32"
              />
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-mono tabular-nums text-[#34D399]">
              Chapter {beatIdx + 1} of {STORY_INTRO_BEATS.length}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4EFE4] text-balance">
              {beat.title}
            </h2>
            <p className="text-sm sm:text-base text-[#D8D2C5] leading-relaxed">
              {beat.body}
            </p>
          </div>

          <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#E7DEC8]/10">
            <div className="flex items-center gap-2">
              {STORY_INTRO_BEATS.map((b, i) => (
                <button
                  key={b.title}
                  onClick={() => setBeatIdx(i)}
                  aria-label={`Story chapter ${i + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    i === beatIdx ? 'w-8 bg-[#0D8A5F]' : 'w-2.5 bg-white/25 hover:bg-white/45'
                  }`}
                />
              ))}
            </div>

            <button
              onClick={() => {
                if (isLast) onComplete();
                else setBeatIdx(beatIdx + 1);
              }}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0D8A5F] hover:bg-[#0B7450] text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{isLast ? 'Choose Your Hero' : 'Next'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface CharacterSelectProps {
  onSelect: (id: CharacterId) => void;
  onBack: () => void;
}

export const CharacterSelectScreen: React.FC<CharacterSelectProps> = ({
  onSelect,
  onBack,
}) => {
  const [focusedId, setFocusedId] = useState<CharacterId>('kaelen');
  const [previewStage, setPreviewStage] = useState<1 | 2 | 3 | 4 | 5>(1);
  const char = CHARACTERS[focusedId];
  const stageInfo = char.growthStages[previewStage - 1];

  return (
    <div className="min-h-dvh bg-[#F3EDE0] flex flex-col">
      <header className="px-4 sm:px-6 py-3.5 bg-[#101815] text-[#F4EFE4] border-b border-[#E7DEC8]/15 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-lg sm:text-2xl font-bold text-[#F4EFE4] truncate">
            Choose Your Trailbound Hero
          </h1>
          <p className="text-xs text-[#C7C0B0] font-mono tabular-nums truncate">
            Level 1 Start · Power {GAME_CONSTANTS.STARTING_POWER} · Speed{' '}
            {GAME_CONSTANTS.STARTING_SPEED} · Stamina {GAME_CONSTANTS.STAMINA_CAPACITY}
          </p>
        </div>
        <button
          onClick={onBack}
          className="min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium text-[#E7DEC8] hover:text-white hover:bg-white/10 cursor-pointer whitespace-nowrap"
        >
          Back
        </button>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Hero Picker Roster */}
        <div className="lg:col-span-5 space-y-3">
          {(Object.keys(CHARACTERS) as CharacterId[]).map((id) => {
            const c = CHARACTERS[id];
            const selected = id === focusedId;
            return (
              <button
                key={id}
                onClick={() => setFocusedId(id)}
                className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-center gap-4 ${
                  selected
                    ? 'rpg-vellum-surface border-[#0D8A5F] ring-1 ring-[#0D8A5F]'
                    : 'bg-[#FAF6EC]/70 border-[#141C19]/10 hover:bg-[#FAF6EC]'
                }`}
              >
                <div className="w-16 h-16 rounded-xl bg-[#EAE2CF] flex items-center justify-center shrink-0">
                  <CharacterArt characterId={id} stage={1} className="w-14 h-14" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-lg font-bold text-[#141C19]">
                      {c.name}
                    </span>
                    <span className="text-xs font-medium text-[#4A5552]">
                      {c.ability.category === 'journey'
                        ? 'Journey Ability'
                        : 'Battle Ability'}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#0D8A5F]">{c.epithet}</p>
                  <p className="text-xs text-[#4A5552] mt-1 line-clamp-2">
                    {c.personality}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Hero Detailed Preview & 5-Stage Evolution Inspector */}
        <div className="lg:col-span-7 rpg-vellum-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="relative rounded-xl overflow-hidden h-52 sm:h-60 border border-[#141C19]/15">
            <EnvironmentBackdrop
              locationIndex={Math.min(3, previewStage - 1) as 0 | 1 | 2 | 3}
            />
            <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between pointer-events-none gap-2">
              <span className="rpg-glass-hud px-2.5 py-1 rounded-lg text-xs font-semibold text-[#F4EFE4] truncate">
                Level {previewStage}: {stageInfo.title}
              </span>
              <span className="rpg-glass-hud px-2.5 py-1 rounded-lg text-[#E7DEC8] text-xs font-mono tabular-nums shrink-0">
                {previewStage === 1 ? 'Lv 1 Start' : `Lv ${previewStage} Evolution`}
              </span>
            </div>
            <div
              className={`absolute inset-0 z-10 flex items-end pb-3 sm:pb-4 ${
                previewStage >= 4
                  ? 'justify-start pl-[18%] sm:pl-[22%]'
                  : previewStage === 2
                  ? 'justify-center pl-[14%]'
                  : 'justify-center'
              }`}
            >
              <CharacterArt
                characterId={focusedId}
                stage={previewStage}
                pose="idle"
                scenic
                className="w-32 h-32 sm:w-36 sm:h-36"
              />
            </div>
          </div>

          {/* Stage Selector Segmented Control */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#4A5552]">
                Preview Evolution Stages (Levels 1–5)
              </span>
              <span className="text-xs text-[#4A5552]">{stageInfo.visualChanges}</span>
            </div>
            <div className="grid grid-cols-5 gap-1 p-1 bg-[#EAE2CF] rounded-xl">
              {([1, 2, 3, 4, 5] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setPreviewStage(st)}
                  className={`min-h-[44px] py-2 px-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    previewStage === st
                      ? 'bg-[#101815] text-[#F4EFE4] shadow-sm'
                      : 'text-[#4A5552] hover:text-[#141C19]'
                  }`}
                >
                  Lv {st}
                </button>
              ))}
            </div>
          </div>

          {/* Unboxed Baseline Stat Strip */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-y-3 py-3 border-y border-[#141C19]/10 text-center">
            {[
              { label: 'Level', val: `${GAME_CONSTANTS.STARTING_LEVEL}`, icon: null },
              { label: 'Power', val: `${GAME_CONSTANTS.STARTING_POWER}`, icon: null },
              { label: 'Speed', val: `${GAME_CONSTANTS.STARTING_SPEED}`, icon: null },
              {
                label: 'Stamina',
                val: `${GAME_CONSTANTS.STAMINA_CAPACITY}`,
                icon: null,
              },
              {
                label: 'Energy',
                val: `${GAME_CONSTANTS.STARTING_ENERGY_CELLS}/20`,
                icon: <EnergyIcon className="w-3.5 h-3.5" />,
              },
              {
                label: 'XP',
                val: `${GAME_CONSTANTS.STARTING_XP}`,
                icon: <XpIcon className="w-3.5 h-3.5" />,
              },
            ].map((item) => (
              <div key={item.label} className="px-2">
                <div className="text-[11px] text-[#4A5552] inline-flex items-center justify-center gap-1">
                  {item.icon}
                  <span>{item.label}</span>
                </div>
                <div className="font-mono text-sm font-bold tabular-nums text-[#141C19]">
                  {item.val}
                </div>
              </div>
            ))}
          </div>

          {/* Unique Ability Chronicle */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-sm text-[#141C19]">
                {char.ability.category === 'journey' ? (
                  <Wind className="w-4 h-4 text-[#0D8A5F]" />
                ) : focusedId === 'lyra' ? (
                  <Swords className="w-4 h-4 text-[#C2410C]" />
                ) : (
                  <Shield className="w-4 h-4 text-[#4338CA]" />
                )}
                <span>Unique Ability: {char.ability.name}</span>
              </div>
              <span className="text-xs font-mono text-[#4A5552] tabular-nums">
                {char.ability.category === 'journey' ? 'Journey' : 'Battle'} ·{' '}
                {char.ability.cooldownSec}s CD
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#4A5552] leading-relaxed">
              {char.ability.description}
            </p>
          </div>

          <button
            onClick={() => onSelect(focusedId)}
            className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#0D8A5F] hover:bg-[#0B7450] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            <span>Start Journey as {char.name}</span>
          </button>
        </div>
      </main>
    </div>
  );
};
