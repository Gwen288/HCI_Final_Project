import React, { useEffect, useState } from 'react';
import { Check, Lock, ShieldCheck, Unlock } from 'lucide-react';
import {
  ALL_WEAPONS,
  GAME_CONSTANTS,
  getWeaponById,
} from '../../data/gameData';
import {
  CHEST_OPENING_DURATION_MS,
  ChestOpeningFrame,
  evaluateChestOpeningFrame,
} from '../../systems/chestChoreography';
import { GameState, WeaponDef } from '../../types/game';
import { EnergyIcon } from '../art/ResourceIcons';
import { WeaponIcon } from '../art/WeaponIcon';
import { AnimatedOpeningChestArt, SpecialChestArt } from '../art/WorldArt';

interface InventoryViewProps {
  state: GameState;
  onEquipWeapon: (weaponId: string | null) => void;
  onUnlockChest: (chestId: string) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  state,
  onEquipWeapon,
  onUnlockChest,
}) => {
  const [filter, setFilter] = useState<'all' | 'normal' | 'special'>('all');
  const [inspectedWeapon, setInspectedWeapon] = useState<WeaponDef | null>(
    getWeaponById(state.equippedWeaponId)
  );
  const [openingChest, setOpeningChest] = useState<{
    chestId: string;
    startedAtMs: number;
  } | null>(null);
  const [openingFrame, setOpeningFrame] = useState<ChestOpeningFrame | null>(null);

  useEffect(() => {
    if (!openingChest) {
      setOpeningFrame(null);
      return;
    }

    let frameId = 0;
    const tick = (frameNow: number) => {
      const elapsed = frameNow - openingChest.startedAtMs;
      const frame = evaluateChestOpeningFrame(elapsed, true);
      setOpeningFrame(frame);
      if (elapsed < CHEST_OPENING_DURATION_MS + 180) {
        frameId = requestAnimationFrame(tick);
      } else {
        setOpeningChest(null);
        setOpeningFrame(null);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [openingChest]);

  const ownedWeapons = state.ownedWeaponIds
    .map((id) => getWeaponById(id))
    .filter((w): w is WeaponDef => Boolean(w));

  const filteredWeapons = ownedWeapons.filter((w) =>
    filter === 'all' ? true : w.category === filter
  );

  const lockedChests = state.chests.filter((c) => !c.unlocked);
  const unlockedChests = state.chests.filter((c) => c.unlocked);
  const activeOpeningRecord = openingChest
    ? state.chests.find((c) => c.id === openingChest.chestId) ?? null
    : null;
  const activeOpeningWeapon = getWeaponById(activeOpeningRecord?.unlockedWeaponId);

  return (
    <div className="space-y-6">
      {/* Relic Chest Vault */}
      <div className="rpg-vellum-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#141C19]">
              Special Relic Chests
            </h2>
            <p className="text-xs text-[#4A5552]">
              Dropped after defeating the second enemy in each realm · Costs 4 Energy Cells
              to unlock
            </p>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#0D8A5F] tabular-nums shrink-0">
            <EnergyIcon className="w-4 h-4" />
            <span>{state.energyCells}/20</span>
          </span>
        </div>

        {/* Live Animated Chest Opening Showcase inside Bag */}
        {openingChest && openingFrame && (
          <div className="rounded-xl bg-[#111916] text-[#F4EFE4] border border-amber-500/40 p-4 flex flex-col sm:flex-row items-center gap-4">
            <div className="w-28 h-28 flex items-end justify-center shrink-0">
              <AnimatedOpeningChestArt
                choreo={openingFrame}
                rewardWeapon={activeOpeningWeapon}
                className="w-24 h-24"
              />
            </div>
            <div className="flex-1 text-center sm:text-left space-y-1 min-w-0">
              <p className="text-[11px] font-semibold text-amber-300">
                {openingFrame.statusLabel}
              </p>
              <h3 className="font-display text-base sm:text-lg font-bold text-[#F4EFE4] truncate">
                {activeOpeningWeapon
                  ? activeOpeningWeapon.name
                  : `${activeOpeningRecord?.locationName ?? 'Relic'} Chest`}
              </h3>
              {activeOpeningWeapon && openingFrame.chestUnlockedVisual && (
                <p className="text-xs text-[#C7C0B0]">
                  {activeOpeningWeapon.rarity} Permanent Relic · +
                  {activeOpeningWeapon.power} Power · Added to your Armory
                </p>
              )}
            </div>
          </div>
        )}

        {state.chests.length === 0 ? (
          <p className="pt-3 border-t border-[#141C19]/10 text-xs sm:text-sm text-[#4A5552]">
            No Special Chests collected yet. Defeat the second enemy in Whispering
            Mossvale to claim your first sealed chest.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {lockedChests.map((chest) => {
              const canUnlock =
                state.energyCells >= GAME_CONSTANTS.CHEST_UNLOCK_COST &&
                openingChest === null;
              return (
                <div
                  key={chest.id}
                  className="p-4 rounded-xl bg-amber-100/60 border border-amber-700/25 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SpecialChestArt className="w-12 h-12 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-amber-900 flex items-center gap-1">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Locked · Tier {chest.tier}</span>
                      </div>
                      <div className="font-semibold text-sm text-[#141C19] truncate">
                        {chest.locationName} Chest
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      if (!canUnlock) return;
                      setOpeningChest({
                        chestId: chest.id,
                        startedAtMs: performance.now(),
                      });
                      onUnlockChest(chest.id);
                    }}
                    disabled={!canUnlock}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:bg-[#E5DEC9] disabled:text-[#4A5552] text-white text-xs font-semibold shrink-0 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap inline-flex items-center gap-1"
                  >
                    <EnergyIcon className="w-3.5 h-3.5" />
                    <span>
                      {openingChest?.chestId === chest.id
                        ? 'Opening...'
                        : state.energyCells >= GAME_CONSTANTS.CHEST_UNLOCK_COST
                        ? 'Unlock (-4)'
                        : 'Need 4'}
                    </span>
                  </button>
                </div>
              );
            })}

            {unlockedChests.map((chest) => {
              const revealed = getWeaponById(chest.unlockedWeaponId);
              return (
                <div
                  key={chest.id}
                  className="p-4 rounded-xl bg-[#F3EDE0] border border-[#141C19]/10 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SpecialChestArt unlocked className="w-12 h-12 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0D8A5F] flex items-center gap-1">
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Opened · Tier {chest.tier}</span>
                      </div>
                      <div className="font-semibold text-sm text-[#141C19] truncate">
                        {chest.locationName} Chest
                      </div>
                      <div className="text-xs text-[#4A5552] truncate">
                        Granted: {revealed?.name ?? 'Special Relic'}
                      </div>
                    </div>
                  </div>
                  {revealed && (
                    <WeaponIcon visualType={revealed.visualType} className="w-9 h-9 shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Weapon & Relic Armory */}
      <div className="rpg-vellum-surface rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#141C19]">
              Weapon &amp; Tool Armory ({ownedWeapons.length}/{ALL_WEAPONS.length})
            </h2>
            <p className="text-xs text-[#4A5552]">
              Normal weapons (Power 4–9) · Permanent Special relics (Power 16–32) · 1
              equipped at a time
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#EAE2CF]">
            {(['all', 'normal', 'special'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors ${
                  filter === tab
                    ? 'bg-[#101815] text-[#F4EFE4] shadow-sm'
                    : 'text-[#4A5552] hover:text-[#141C19]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Active Inspector Bench */}
        {inspectedWeapon && (
          <div className="py-4 border-y border-[#141C19]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-xl bg-[#EAE2CF] border border-[#141C19]/10 flex items-center justify-center shrink-0">
                <WeaponIcon
                  visualType={inspectedWeapon.visualType}
                  className="w-11 h-11"
                />
              </div>
              <div>
                <div className="text-xs text-[#4A5552]">
                  {inspectedWeapon.rarity} ·{' '}
                  {inspectedWeapon.category === 'special'
                    ? 'Permanent Special Relic'
                    : 'Normal Weapon'}{' '}
                  · Move: {inspectedWeapon.cinematicName}
                </div>
                <div className="font-display text-lg font-bold text-[#141C19]">
                  {inspectedWeapon.name} (+{inspectedWeapon.power} Power)
                </div>
                <p className="text-xs text-[#4A5552] mt-0.5">
                  {inspectedWeapon.description}
                </p>
              </div>
            </div>

            {state.equippedWeaponId === inspectedWeapon.id ? (
              <button
                onClick={() => onEquipWeapon(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#EAE2CF] border border-[#141C19]/15 text-xs font-semibold text-[#141C19] hover:bg-[#DFD5BE] shrink-0 cursor-pointer"
              >
                Unequip
              </button>
            ) : (
              <button
                onClick={() => onEquipWeapon(inspectedWeapon.id)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0D8A5F] hover:bg-[#0B7450] text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Equip Weapon
              </button>
            )}
          </div>
        )}

        {filteredWeapons.length === 0 ? (
          <p className="text-xs sm:text-sm text-[#4A5552]">
            No weapons in this category yet. Explore trail obstacles and defeat enemies to
            discover randomized gear, or unlock Special Chests!
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredWeapons.map((w) => {
              const isEquipped = state.equippedWeaponId === w.id;
              return (
                <div
                  key={w.id}
                  onClick={() => setInspectedWeapon(w)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setInspectedWeapon(w);
                  }}
                  className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                    isEquipped
                      ? 'bg-[#0D8A5F]/10 border-[#0D8A5F]'
                      : 'bg-[#F3EDE0]/65 border-[#141C19]/10 hover:bg-[#F3EDE0]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-[#EAE2CF] flex items-center justify-center shrink-0">
                      <WeaponIcon visualType={w.visualType} className="w-9 h-9" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#141C19] truncate flex items-center gap-1.5">
                        <span>{w.name}</span>
                        {w.category === 'special' && (
                          <ShieldCheck className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-[#4A5552] font-mono tabular-nums">
                        Power +{w.power} · {w.rarity}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onEquipWeapon(isEquipped ? null : w.id);
                    }}
                    className={`min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                      isEquipped
                        ? 'bg-[#0D8A5F] text-white'
                        : 'bg-[#FAF6EC] border border-[#141C19]/15 text-[#141C19] hover:bg-[#EAE2CF]'
                    }`}
                  >
                    {isEquipped && <Check className="w-3.5 h-3.5" />}
                    <span>{isEquipped ? 'Equipped' : 'Equip'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
