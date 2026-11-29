import React from 'react';
import { CheckCircle2, Circle, Shield, Swords, Wind } from 'lucide-react';
import { CHARACTERS, XP_MATRIX, getWeaponById } from '../../data/gameData';
import {
  getEffectivePower,
  getLevelUpStatus,
  getStaminaCostForLevel,
  getTravelSpeedLabel,
} from '../../systems/gameEngine';
import { GameState } from '../../types/game';
import { CharacterArt } from '../art/CharacterArt';
import { EnergyIcon, XpIcon } from '../art/ResourceIcons';
import { WeaponIcon } from '../art/WeaponIcon';

interface HeroProfileViewProps {
  state: GameState;
  now: number;
}

export const HeroProfileView: React.FC<HeroProfileViewProps> = ({ state, now }) => {
  const charId = state.selectedCharacterId ?? 'kaelen';
  const charDef = CHARACTERS[charId];
  const stageInfo = charDef.growthStages[state.growthStage - 1];
  const weapon = getWeaponById(state.equippedWeaponId);
  const effectivePower = getEffectivePower(state);
  const levelStatus = getLevelUpStatus(state);
  const staminaCost = getStaminaCostForLevel(state.level);

  const cooldownLeft = state.abilityCooldownUntil
    ? Math.max(0, Math.ceil((state.abilityCooldownUntil - now) / 1000))
    : 0;
  const activeLeft = state.abilityActiveUntil
    ? Math.max(0, Math.ceil((state.abilityActiveUntil - now) / 1000))
    : 0;

  return (
    <div className="space-y-6">
      {/* Hero Chronicle & Core Stats */}
      <div className="rpg-vellum-surface rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="w-28 h-28 rounded-2xl bg-[#EAE2CF] border border-[#141C19]/10 flex items-center justify-center shrink-0 mx-auto sm:mx-0">
            <CharacterArt
              characterId={charId}
              stage={state.growthStage}
              equippedWeaponId={state.equippedWeaponId}
              className="w-24 h-24"
            />
          </div>
          <div className="space-y-1.5 text-center sm:text-left">
            <div className="text-xs font-semibold text-[#0D8A5F]">
              Stage {state.growthStage} · {stageInfo.title}
            </div>
            <h2 className="font-display text-2xl font-bold text-[#141C19]">
              {charDef.name}, {charDef.epithet}
            </h2>
            <p className="text-xs sm:text-sm text-[#4A5552] leading-relaxed">
              {stageInfo.description}
            </p>
          </div>
        </div>

        {/* Unboxed Core Stat Ledger */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-[#141C19]/10 font-mono tabular-nums">
          <div>
            <div className="text-xs font-sans text-[#4A5552]">Level</div>
            <div className="text-xl font-bold text-[#141C19]">{state.level} / 5</div>
          </div>
          <div>
            <div className="text-xs font-sans text-[#4A5552]">Total Power</div>
            <div className="text-xl font-bold text-[#141C19]">
              {effectivePower.toFixed(1)}
            </div>
            <div className="text-[11px] font-sans text-[#4A5552]">
              Base {state.power.toFixed(2)} + Gear {weapon ? weapon.power : 0}
            </div>
          </div>
          <div>
            <div className="text-xs font-sans text-[#4A5552]">Speed &amp; Pace</div>
            <div className="text-xl font-bold text-[#141C19]">{state.speed}</div>
            <div className="text-[11px] font-sans text-[#4A5552]">
              {getTravelSpeedLabel(state.speed)}
            </div>
          </div>
          <div>
            <div className="text-xs font-sans text-[#4A5552]">Stamina</div>
            <div className="text-xl font-bold text-[#141C19]">
              {Math.round(state.currentStamina)}%
            </div>
            <div className="text-[11px] font-sans text-[#4A5552]">
              {staminaCost}/leg drain
            </div>
          </div>
        </div>

        {/* Equipped Gear & Signature Ability */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="flex items-center gap-3.5">
            {weapon ? (
              <>
                <div className="w-12 h-12 rounded-xl bg-[#EAE2CF] flex items-center justify-center shrink-0">
                  <WeaponIcon visualType={weapon.visualType} className="w-10 h-10" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-[#4A5552]">Equipped Weapon</div>
                  <div className="font-semibold text-sm text-[#141C19] truncate">
                    {weapon.name}
                  </div>
                  <div className="text-xs font-mono text-[#0D8A5F] tabular-nums">
                    +{weapon.power} Power · {weapon.rarity}
                  </div>
                </div>
              </>
            ) : (
              <div className="text-xs text-[#4A5552]">
                No weapon equipped. Visit your Bag to equip discovered weapons.
              </div>
            )}
          </div>

          <div className="space-y-1 md:border-l md:border-[#141C19]/10 md:pl-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#141C19]">
                {charDef.ability.category === 'journey' ? (
                  <Wind className="w-4 h-4 text-[#0D8A5F]" />
                ) : charId === 'lyra' ? (
                  <Swords className="w-4 h-4 text-[#C2410C]" />
                ) : (
                  <Shield className="w-4 h-4 text-[#4338CA]" />
                )}
                <span>{charDef.ability.name}</span>
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-[#0D8A5F]">
                {activeLeft > 0
                  ? `Active ${activeLeft}s`
                  : cooldownLeft > 0
                  ? `Cooldown ${cooldownLeft}s`
                  : 'Ready'}
              </span>
            </div>
            <p className="text-xs text-[#4A5552] leading-relaxed">
              {charDef.ability.description}
            </p>
          </div>
        </div>
      </div>

      {/* Level-Up Gating Checklist & XP Ledger */}
      <div className="rpg-vellum-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-[#141C19]">
            {state.level >= 5
              ? 'Level 5 Maximum Growth Reached'
              : `Level ${state.level} → Level ${state.level + 1} Requirements`}
          </h3>
          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-[#0D8A5F]">
            <EnergyIcon className="w-4 h-4" />
            <span>{state.energyCells}/20</span>
          </span>
        </div>

        <div className="divide-y divide-[#141C19]/10 border-y border-[#141C19]/10">
          {[
            {
              label: `XP Threshold (${levelStatus.xpCurrent}/${levelStatus.xpRequired} XP)`,
              met: levelStatus.xpMet,
              icon: <XpIcon className="w-4 h-4" />,
            },
            {
              label: `Non-Combat Obstacles Cleared (${levelStatus.obstaclesCurrent}/${levelStatus.obstaclesRequired})`,
              met: levelStatus.obstaclesMet,
              icon: null,
            },
            {
              label: `Enemies Defeated (${levelStatus.enemiesCurrent}/${levelStatus.enemiesRequired})`,
              met: levelStatus.enemiesMet,
              icon: null,
            },
          ].map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between py-3 gap-3"
            >
              <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#141C19]">
                {row.icon}
                <span>{row.label}</span>
              </span>
              {row.met ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D8A5F] shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Complete</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4A5552] shrink-0">
                  <Circle className="w-4 h-4" />
                  <span>In Progress</span>
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Transparent XP Matrix Reference */}
        <div className="pt-1 overflow-x-auto">
          <table className="w-full text-left text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-[#141C19]/15 text-[#4A5552]">
                <th className="py-2 pr-3 font-sans">Milestone</th>
                <th className="py-2 pr-3">Total XP</th>
                <th className="py-2 pr-3">Steps (50=1XP)</th>
                <th className="py-2 pr-3">Obstacles (5×4)</th>
                <th className="py-2">Enemies (5+10+25)</th>
              </tr>
            </thead>
            <tbody>
              {XP_MATRIX.map((row) => (
                <tr
                  key={row.fromLevel}
                  className={`border-b border-[#141C19]/8 ${
                    row.fromLevel === state.level
                      ? 'bg-[#0D8A5F]/10 font-semibold text-[#141C19]'
                      : 'text-[#4A5552]'
                  }`}
                >
                  <td className="py-2 pr-3 font-sans text-[#141C19]">
                    Lv {row.fromLevel} → {row.toLevel}
                  </td>
                  <td className="py-2 pr-3">{row.totalXpRequired}</td>
                  <td className="py-2 pr-3">
                    {row.requiredSteps.toLocaleString()} ({row.stepXpTarget} XP)
                  </td>
                  <td className="py-2 pr-3">{row.obstacleXpTarget} XP</td>
                  <td className="py-2">{row.enemyXpTarget} XP</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5-Stage Evolution Gallery */}
      <div className="rpg-vellum-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="font-display text-lg font-bold text-[#141C19]">
          {charDef.name}’s 5-Level Evolution Path
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {charDef.growthStages.map((gs) => {
            const unlocked = state.growthStage >= gs.stage;
            return (
              <div
                key={gs.stage}
                className={`p-3 rounded-xl border text-center space-y-2 ${
                  unlocked
                    ? 'bg-[#F3EDE0] border-[#0D8A5F]/45'
                    : 'bg-[#F3EDE0]/45 border-[#141C19]/10 opacity-55'
                }`}
              >
                <div className="flex justify-center">
                  <CharacterArt
                    characterId={charId}
                    stage={gs.stage}
                    className="w-20 h-20"
                  />
                </div>
                <div>
                  <div className="text-[11px] font-mono text-[#4A5552]">
                    Lv {gs.stage} {unlocked ? '· Unlocked' : '· Locked'}
                  </div>
                  <div className="font-semibold text-xs text-[#141C19]">{gs.title}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
