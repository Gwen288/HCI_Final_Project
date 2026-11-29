import React from 'react';
import { ArrowRight, Crown } from 'lucide-react';
import { CHARACTERS, LOCATIONS } from '../../data/gameData';
import { GameState } from '../../types/game';
import { CharacterArt } from '../art/CharacterArt';
import { XpIcon } from '../art/ResourceIcons';
import { EnvironmentBackdrop } from '../art/WorldArt';

interface EvolutionModalProps {
  state: GameState;
  onContinue: () => void;
}

export const EvolutionModal: React.FC<EvolutionModalProps> = ({
  state,
  onContinue,
}) => {
  const summary = state.pendingLevelUp;
  if (!summary || !state.selectedCharacterId) return null;

  const char = CHARACTERS[state.selectedCharacterId];
  const newStageInfo = char.growthStages[summary.toStage - 1];
  const loc = LOCATIONS[state.currentLocationIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Character Evolution and Level Up"
      className="fixed inset-0 z-50 bg-[#0C1310]/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="max-w-lg w-full rpg-vellum-surface rounded-3xl overflow-hidden shadow-2xl border border-[#E7DEC8]/40">
        <div className="relative h-56 overflow-hidden">
          <EnvironmentBackdrop locationIndex={state.currentLocationIndex} />
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 rpg-glass-hud flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[#F4EFE4] text-xs font-semibold whitespace-nowrap">
            {summary.isFinalMilestone ? (
              <Crown className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <XpIcon className="w-4 h-4" />
            )}
            <span>
              Level {summary.fromLevel} → Level {summary.toLevel} · Stage{' '}
              {summary.toStage}
            </span>
          </div>

          <div
            className={`absolute inset-0 z-10 flex items-end gap-4 pb-3 ${
              state.currentLocationIndex === 3
                ? 'justify-start pl-[12%]'
                : 'justify-center'
            }`}
          >
            <div className="opacity-60 scale-75 origin-bottom">
              <CharacterArt
                characterId={char.id}
                stage={summary.fromStage as 1 | 2 | 3 | 4 | 5}
                scenic
                className="w-20 h-20"
              />
            </div>
            <ArrowRight className="w-5 h-5 text-[#F4EFE4] mb-10 drop-shadow" />
            <div className="scale-105 origin-bottom">
              <CharacterArt
                characterId={char.id}
                stage={summary.toStage as 1 | 2 | 3 | 4 | 5}
                equippedWeaponId={state.equippedWeaponId}
                scenic
                className="w-28 h-28"
              />
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#0D8A5F]">
              Quest Complete: {summary.questCompletedTitle}
            </p>
            <h2 className="font-display text-2xl font-bold text-[#141C19]">
              {char.name} evolved into {newStageInfo.title}!
            </h2>
            <p className="text-sm text-[#4A5552] leading-relaxed">
              {newStageInfo.description}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 py-3 border-y border-[#141C19]/10 text-center">
            <div>
              <div className="text-xs text-[#4A5552]">Power</div>
              <div className="font-mono text-base font-bold text-[#0D8A5F] tabular-nums">
                {summary.powerGain > 0 ? `+${summary.powerGain}` : 'Restored'}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#4A5552]">Speed</div>
              <div className="font-mono text-base font-bold text-[#0D8A5F] tabular-nums">
                {summary.speedGain > 0 ? `+${summary.speedGain}` : 'Intact'}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#4A5552]">Stamina Drain</div>
              <div className="font-mono text-base font-bold text-[#141C19] tabular-nums">
                Slower
              </div>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-[#4A5552] leading-relaxed">
            {summary.isFinalMilestone ? (
              <span>
                All four Waystone Lanterns shine across Aethelgard! You have reached
                Level 5 and unlocked your hero’s Paragon form.
              </span>
            ) : (
              <span>
                Next Destination:{' '}
                <strong className="text-[#141C19]">{loc.name}</strong> — {loc.storyBeat}
              </span>
            )}
          </p>

          <button
            onClick={onContinue}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0D8A5F] hover:bg-[#0B7450] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>
              {summary.isFinalMilestone ? 'Celebrate Victory' : `Enter ${loc.name}`}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
