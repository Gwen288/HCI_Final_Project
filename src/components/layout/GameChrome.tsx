import React from 'react';
import { Backpack, Compass, HelpCircle, ScrollText, User, Volume2, VolumeX } from 'lucide-react';
import { CHARACTERS, getXpRequirementForLevel } from '../../data/gameData';
import { getStaminaCostForLevel } from '../../systems/gameEngine';
import { GameState, NavTab } from '../../types/game';
import { EnergyIcon, XpIcon } from '../art/ResourceIcons';
import { CharacterStateIcon } from '../art/WorldArt';

interface TopHudProps {
  state: GameState;
  onToggleSound: () => void;
  onOpenGuide: () => void;
  onSelectTab: (tab: NavTab) => void;
}

export const TopHud: React.FC<TopHudProps> = ({
  state,
  onToggleSound,
  onOpenGuide,
  onSelectTab,
}) => {
  const char = state.selectedCharacterId ? CHARACTERS[state.selectedCharacterId] : null;
  const xpReq = getXpRequirementForLevel(state.level);
  const lockedChestsCount = state.chests.filter((c) => !c.unlocked).length;
  const staminaCost = getStaminaCostForLevel(state.level);
  const stateIconStatus: 'hiding' | 'sleeping' | null =
    state.scene === 'HIDING'
      ? 'hiding'
      : state.scene === 'RESTING' || state.currentStamina < staminaCost
      ? 'sleeping'
      : null;

  return (
    <header className="sticky top-0 z-30 bg-[#101815]/95 text-[#F4EFE4] backdrop-blur-md border-b border-[#E7DEC8]/15">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-12 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <span className="font-display text-base sm:text-lg font-bold tracking-wide text-[#F4EFE4] whitespace-nowrap">
            Trailbound
          </span>
          {stateIconStatus && state.activeTab !== 'trail' && (
            <CharacterStateIcon status={stateIconStatus} className="w-7 h-7" />
          )}
        </div>

        {/* Zone 2: Desktop Single-Line Navigation */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium">
          {(
            [
              ['trail', 'Trail'],
              ['hero', 'Hero'],
              ['bag', lockedChestsCount > 0 ? `Bag (${lockedChestsCount})` : 'Bag'],
              ['quests', 'Journal'],
            ] as [NavTab, string][]
          ).map(([tab, label]) => (
            <button
              key={tab}
              onClick={() => onSelectTab(tab)}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                state.activeTab === tab
                  ? 'border-[#34D399] text-[#F4EFE4] font-semibold'
                  : 'border-transparent text-[#B8B2A4] hover:text-[#F4EFE4]'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Compact RPG Status + Sound */}
        <div className="flex items-center gap-3 sm:gap-4 shrink-0 font-mono text-xs tabular-nums">
          {char && (
            <span className="hidden sm:inline font-sans text-xs text-[#C7C0B0] whitespace-nowrap">
              {char.name} · Lv.{state.level}
            </span>
          )}
          <div
            data-onboard-target="energy_cells"
            className={`flex items-center gap-1 text-[#34D399] font-semibold whitespace-nowrap transition-all ${
              state.onboarding?.introPhase === 'done' &&
              state.onboarding?.activeHintId === 'energy_cells'
                ? 'ring-2 ring-[#34D399] bg-emerald-950/70 px-2 py-0.5 rounded-lg shadow-[0_0_16px_rgba(52,211,153,0.45)]'
                : ''
            }`}
          >
            <EnergyIcon className="w-4 h-4" />
            <span>{state.energyCells}/20</span>
          </div>
          {state.activeTab !== 'trail' && (
            <div className="hidden sm:flex items-center gap-1 text-[#F4EFE4] whitespace-nowrap">
              <XpIcon className="w-4 h-4" />
              <span className="font-semibold">
                {state.level >= 5 ? 'MAX' : `${state.xp}/${xpReq}`}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={onOpenGuide}
            aria-label="Open Adventure Guide"
            title="Adventure Guide"
            className="min-h-[36px] px-2 py-1 flex items-center justify-center gap-1 rounded-lg text-[#C7C0B0] hover:text-[#F4EFE4] hover:bg-white/10 cursor-pointer transition-colors font-sans text-xs"
          >
            <HelpCircle className="w-4 h-4 text-[#F59E0B]" />
            <span className="hidden sm:inline">Guide</span>
          </button>
          <button
            onClick={onToggleSound}
            aria-label={state.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#C7C0B0] hover:text-[#F4EFE4] hover:bg-white/10 cursor-pointer transition-colors"
          >
            {state.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};

interface BottomNavProps {
  activeTab: NavTab;
  lockedChestsCount: number;
  onSelectTab: (tab: NavTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  lockedChestsCount,
  onSelectTab,
}) => {
  const items: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'trail', label: 'Trail', icon: <Compass className="w-5 h-5" /> },
    { id: 'hero', label: 'Hero', icon: <User className="w-5 h-5" /> },
    {
      id: 'bag',
      label: 'Bag',
      icon: <Backpack className="w-5 h-5" />,
      badge: lockedChestsCount,
    },
    { id: 'quests', label: 'Journal', icon: <ScrollText className="w-5 h-5" /> },
  ];

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#101815]/95 text-[#F4EFE4] backdrop-blur-md border-t border-[#E7DEC8]/15"
    >
      <div className="grid grid-cols-4 h-14">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer transition-colors ${
                active ? 'text-[#34D399] font-semibold' : 'text-[#A8A295] hover:text-[#F4EFE4]'
              }`}
            >
              {item.icon}
              <span className="text-[11px] leading-none whitespace-nowrap">
                {item.label}
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="absolute top-1.5 right-4 px-1.5 py-0.2 rounded-full bg-[#D97706] text-white text-[10px] font-mono leading-tight">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
