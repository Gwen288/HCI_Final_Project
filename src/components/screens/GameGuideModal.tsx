import React from 'react';
import { BookOpen, EyeOff, Flame, Footprints, RotateCcw, X } from 'lucide-react';
import { EnergyIcon, XpIcon } from '../art/ResourceIcons';

interface GameGuideModalProps {
  open: boolean;
  onClose: () => void;
  onReplayIntro: () => void;
}

export const GameGuideModal: React.FC<GameGuideModalProps> = ({
  open,
  onClose,
  onReplayIntro,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Trailbound Adventure Guide"
      className="fixed inset-0 z-50 bg-[#0B120F]/80 backdrop-blur-sm flex items-center justify-center p-3.5 sm:p-6"
    >
      <div className="w-full max-w-xl max-h-[86dvh] rounded-2xl bg-[#101815] border border-[#F59E0B]/40 text-[#F4EFE4] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7DEC8]/15 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-5 h-5 text-[#F59E0B] shrink-0" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#F4EFE4] truncate">
              TRAILBOUND CODEX &amp; GUIDE
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/15 border border-[#E7DEC8]/15 flex items-center justify-center text-[#D8D2C5] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-[15px] leading-relaxed text-[#E7DEC8]">
          <section className="rounded-xl bg-white/5 border border-[#E7DEC8]/10 p-4 space-y-1.5">
            <h3 className="font-display text-base font-bold text-[#F59E0B] flex items-center gap-2">
              <Footprints className="w-4 h-4 text-[#34D399]" />
              <span>Real-World Walking</span>
            </h3>
            <p className="text-sm text-[#E7DEC8]/90">
              Every <strong className="text-[#34D399]">100 valid steps</strong> earns{' '}
              <strong className="text-[#34D399]">1 Energy Cell</strong> (capped at 20), and every{' '}
              <strong className="text-amber-300">50 valid steps</strong> awards{' '}
              <strong className="text-amber-300">+1 XP</strong>. Your motion tracker filters out
              burst shakes so only real walking counts.
            </p>
          </section>

          <section className="rounded-xl bg-white/5 border border-[#E7DEC8]/10 p-4 space-y-1.5">
            <h3 className="font-display text-base font-bold text-[#F59E0B] flex items-center gap-2">
              <XpIcon className="w-4 h-4" />
              <span>XP, Obstacles &amp; Level Progression</span>
            </h3>
            <p className="text-sm text-[#E7DEC8]/90">
              Clearing obstacles opens the path ahead and awards{' '}
              <strong className="text-amber-300">+4 XP</strong>. Advancing to the next{' '}
              <strong className="text-[#F59E0B]">Level</strong> requires meeting the{' '}
              <strong className="text-amber-300">XP</strong> threshold AND clearing all 5 obstacles
              and 3 realm enemies in your current region.
            </p>
          </section>

          <section className="rounded-xl bg-white/5 border border-[#E7DEC8]/10 p-4 space-y-1.5">
            <h3 className="font-display text-base font-bold text-[#F59E0B] flex items-center gap-2">
              <EnergyIcon className="w-4 h-4" />
              <span>Energy Cells, Battles &amp; Hiding</span>
            </h3>
            <p className="text-sm text-[#E7DEC8]/90">
              <strong className="text-[#34D399]">Energy Cells</strong> decide combat outcomes: bring
              at least the enemy&apos;s Required Cells to claim victory and{' '}
              <strong className="text-amber-300">XP</strong>. If short,{' '}
              <strong className="text-sky-300">Retreat</strong> into cover to recover{' '}
              <strong className="text-[#34D399]">+1 Cell every 20s</strong> (60s window before
              detection).
            </p>
          </section>

          <section className="rounded-xl bg-white/5 border border-[#E7DEC8]/10 p-4 space-y-1.5">
            <h3 className="font-display text-base font-bold text-[#F59E0B] flex items-center gap-2">
              <Flame className="w-4 h-4 text-sky-300" />
              <span>Stamina &amp; Campfire Resting</span>
            </h3>
            <p className="text-sm text-[#E7DEC8]/90">
              Moving along each trail leg spends{' '}
              <strong className="text-sky-300">Stamina</strong>. Campfire resting restores{' '}
              <strong className="text-sky-300">+5 Stamina/sec</strong> automatically or lets you
              spend <strong className="text-[#34D399]">Energy Cells</strong> to recover immediately,
              all while real steps continue recording.
            </p>
          </section>

          <section className="rounded-xl bg-white/5 border border-[#E7DEC8]/10 p-4 space-y-1.5">
            <h3 className="font-display text-base font-bold text-[#F59E0B] flex items-center gap-2">
              <EyeOff className="w-4 h-4 text-[#F59E0B]" />
              <span>Shadow Veil &amp; Hero Abilities</span>
            </h3>
            <p className="text-sm text-[#E7DEC8]/90">
              <strong className="text-[#F59E0B]">Kaelen&apos;s Shadow Veil</strong> shrouds him on
              the trail for 15s so patrolling beasts fail to detect him—allowing him to slip past
              unseen without spending <strong className="text-[#34D399]">Energy Cells</strong> (Guardians
              and final bosses remain vigilant). <strong className="text-[#F59E0B]">Lyra</strong> and{' '}
              <strong className="text-[#F59E0B]">Orin</strong> unleash their signature abilities
              directly inside battle.
            </p>
          </section>
        </div>

        <div className="px-5 py-4 border-t border-[#E7DEC8]/15 bg-[#0C1310] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onReplayIntro();
              onClose();
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-[#E7DEC8]/20 text-xs sm:text-sm font-semibold text-[#F4EFE4] inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4 text-[#F59E0B]" />
            <span>Replay First-Time Guide</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0D8A5F] hover:bg-[#0B7450] text-sm font-semibold text-white cursor-pointer transition-colors"
          >
            Back to Trail
          </button>
        </div>
      </div>
    </div>
  );
};
