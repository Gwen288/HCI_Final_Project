import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Shield, Sparkles, Swords } from 'lucide-react';
import { CHARACTERS, LOCATIONS, getWeaponById } from '../../data/gameData';
import { audioFx } from '../../systems/audioFx';
import {
  buildBattleTimeline,
  evaluateBattleFrame,
} from '../../systems/battleChoreography';
import { getActiveEncounterEnemy, getEffectivePower } from '../../systems/gameEngine';
import { getSectionForNodeCursor } from '../../systems/trailPathSystem';
import { evaluateAtmosphereFrame } from '../../systems/weatherSystem';
import { GameState } from '../../types/game';
import { EnergyIcon, XpIcon } from '../art/ResourceIcons';
import { WeaponIcon } from '../art/WeaponIcon';
import { EnvironmentBackdrop } from '../art/WorldArt';
import { BattleEnemyActor, BattleHeroActor } from '../battle/BattleActors';
import { BattleEffectsLayer } from '../battle/BattleEffectsLayer';
import { WeatherAtmosphereLayer } from '../world/WeatherAtmosphereLayer';

interface BattleArenaProps {
  state: GameState;
  now: number;
  onActivateBattleAbility: () => void;
  onFinishBattle: () => void;
}

function getConditionLabel(hp: number): string {
  if (hp <= 0) return 'Defeated';
  if (hp <= 25) return 'Critical';
  if (hp <= 55) return 'Staggered';
  if (hp <= 85) return 'Pressured';
  return 'Ready';
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  state,
  now,
  onActivateBattleAbility,
  onFinishBattle,
}) => {
  const charId = state.selectedCharacterId ?? 'kaelen';
  const charDef = CHARACTERS[charId];
  const loc = LOCATIONS[state.currentLocationIndex];
  const locProg = state.locationProgress[state.currentLocationIndex];
  const activeSection = getSectionForNodeCursor(
    state.currentLocationIndex,
    locProg.nodeCursor,
    locProg.nodes.length || 8,
    locProg.nodes
  );
  const enemySlot = state.activeEncounterEnemySlot ?? 1;
  const enemy = getActiveEncounterEnemy(state) ?? loc.enemies[enemySlot - 1];
  const weapon = getWeaponById(state.equippedWeaponId);
  const totalPower = getEffectivePower(state);

  // Authoritative Energy Cell comparison evaluated transparently without mutation
  const willWin = state.energyCells >= enemy.requiredCells;
  const atmosphere = evaluateAtmosphereFrame({
    locationIndex: state.currentLocationIndex,
    nowMs: now,
    runSeed: state.runSeed,
    previewMode: state.weatherPreviewMode,
  });

  const timeline = useMemo(
    () =>
      buildBattleTimeline({
        locationIndex: state.currentLocationIndex,
        willWin,
        charId,
        charName: charDef.name,
        enemyName: enemy.name,
        weapon,
        totalPower,
        requiredCells: enemy.requiredCells,
      }),
    [
      state.currentLocationIndex,
      willWin,
      charId,
      charDef.name,
      enemy.name,
      enemy.requiredCells,
      weapon,
      totalPower,
    ]
  );

  const [elapsedMs, setElapsedMs] = useState(0);
  const [abilityFiredThisBattle, setAbilityFiredThisBattle] = useState(false);
  const [wardActive, setWardActive] = useState(false);
  const [abilityBurst, setAbilityBurst] = useState<{
    triggeredAtMs: number;
    kind: 'thousand_strikes' | 'aegis_pulse';
  } | null>(null);

  const elapsedRef = useRef(0);
  const skippedRef = useRef(false);
  const finishedRef = useRef(false);
  const firedEventsRef = useRef<Set<string>>(new Set());

  const abilityOnCooldown =
    state.abilityCooldownUntil !== null && now < state.abilityCooldownUntil;
  const cooldownSecLeft = state.abilityCooldownUntil
    ? Math.max(0, Math.ceil((state.abilityCooldownUntil - now) / 1000))
    : 0;
  const isBattleAbility = charDef.ability.category === 'battle';

  useEffect(() => {
    elapsedRef.current = 0;
    skippedRef.current = false;
    finishedRef.current = false;
    firedEventsRef.current = new Set();
    setElapsedMs(0);
    setAbilityFiredThisBattle(false);
    setWardActive(false);
    setAbilityBurst(null);

    let rafId = 0;
    let startTime: number | null = null;

    const tick = (frameNow: number) => {
      if (skippedRef.current) return;
      if (startTime === null) startTime = frameNow;
      const nextElapsed = Math.min(timeline.totalDurationMs, frameNow - startTime);
      elapsedRef.current = nextElapsed;
      setElapsedMs(nextElapsed);

      if (nextElapsed < timeline.totalDurationMs) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [timeline]);

  const frame = useMemo(
    () => evaluateBattleFrame(timeline, elapsedMs, abilityBurst),
    [timeline, elapsedMs, abilityBurst]
  );

  // Fire Web Audio hooks once per beat event
  useEffect(() => {
    if (skippedRef.current) return;
    frame.triggeredEvents.forEach((ev) => {
      if (firedEventsRef.current.has(ev.key)) return;
      firedEventsRef.current.add(ev.key);

      if (ev.type === 'whoosh') {
        audioFx.whoosh(state.soundEnabled, ev.weight === 'heavy');
      } else if (ev.type === 'impact') {
        audioFx.impact(state.soundEnabled, ev.weight ?? 'medium');
      } else if (ev.type === 'knife_slash') {
        audioFx.knifeSlash(state.soundEnabled);
      } else if (ev.type === 'bow_draw') {
        audioFx.bowDraw(state.soundEnabled);
      } else if (ev.type === 'bow_release') {
        audioFx.bowRelease(state.soundEnabled);
      } else if (ev.type === 'magic_cast') {
        audioFx.magicCast(state.soundEnabled);
      } else if (ev.type === 'magic_impact') {
        audioFx.magicImpact(state.soundEnabled, ev.weight ?? 'medium');
      } else if (ev.type === 'staff_blunt') {
        audioFx.staffBlunt(state.soundEnabled, ev.weight ?? 'medium');
      } else if (ev.type === 'growl') {
        audioFx.growl(state.soundEnabled);
      } else if (ev.type === 'playerHit') {
        audioFx.playerHit(state.soundEnabled);
      } else if (ev.type === 'victory') {
        audioFx.victory(state.soundEnabled);
      } else if (ev.type === 'defeat') {
        audioFx.defeat(state.soundEnabled);
      }
    });
  }, [frame.triggeredEvents, state.soundEnabled]);

  const handleSkipAnimation = () => {
    if (frame.phase === 'resolved') return;
    skippedRef.current = true;
    elapsedRef.current = timeline.totalDurationMs;
    setElapsedMs(timeline.totalDurationMs);
  };

  const handleTriggerBattleAbility = () => {
    if (
      !isBattleAbility ||
      abilityOnCooldown ||
      abilityFiredThisBattle ||
      frame.phase === 'resolved'
    ) {
      return;
    }
    onActivateBattleAbility();
    setAbilityFiredThisBattle(true);
    audioFx.cellEarned(state.soundEnabled);

    if (charId === 'lyra') {
      setAbilityBurst({ triggeredAtMs: elapsedRef.current, kind: 'thousand_strikes' });
    } else if (charId === 'orin') {
      setWardActive(true);
      setAbilityBurst({ triggeredAtMs: elapsedRef.current, kind: 'aegis_pulse' });
    }
  };

  const handleSafeFinish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinishBattle();
  };

  const isHeroAttacking =
    frame.hero.weaponPoseMode === 'execute' ||
    frame.hero.projectileProgress > 0 ||
    frame.hero.swingArcProgress > 0 ||
    frame.hero.xPct > timeline.heroBaseX + 6;
  const isEnemyAttacking = frame.enemy.xPct < timeline.enemyBaseX - 6;

  return (
    <div className="bg-[#111916] text-[#F4EFE4] lg:rounded-2xl lg:border lg:border-[#E7DEC8]/15 overflow-hidden flex flex-col min-h-[calc(100dvh-6.5rem)] lg:min-h-[600px]">
      {/* LAYER 1 + LAYER 2: Full-Stage Combat Arena with Floating RPG Combat HUD */}
      <div className="relative flex-1 min-h-[340px] sm:min-h-[400px] overflow-hidden select-none">
        {/* Camera layer (controlled zoom, approach pan & heavy-hit shake) */}
        <div
          className="absolute inset-0 will-change-transform"
          style={{
            transform: `translate(${frame.camera.xPct}%, 0) translate(${frame.camera.shakeX}px, ${frame.camera.shakeY}px) scale(${frame.camera.scale})`,
            transformOrigin: 'center 70%',
          }}
        >
          <EnvironmentBackdrop
            locationIndex={state.currentLocationIndex}
            imageSrc={activeSection.imageSrc}
          />

          <WeatherAtmosphereLayer
            atmosphere={atmosphere}
            heroX={frame.hero.xPct}
            heroBottom={timeline.floorBottomPct}
          />

          {/* Grounded Combatants */}
          <BattleHeroActor
            characterId={charId}
            stage={state.growthStage}
            equippedWeaponId={state.equippedWeaponId}
            warded={wardActive}
            heroFrame={frame.hero}
            floorBottomPct={timeline.floorBottomPct}
            isAttacking={isHeroAttacking}
          />

          <BattleEnemyActor
            visualType={enemy.visualType}
            enemyName={enemy.name}
            enemyFrame={frame.enemy}
            floorBottomPct={timeline.floorBottomPct}
            isAttacking={isEnemyAttacking}
          />

          {/* Physical Contact Point Effects & Weapon Projectiles */}
          <BattleEffectsLayer
            contactVfx={frame.contactVfx}
            projectileProgress={frame.hero.projectileProgress}
            weaponStyle={timeline.weaponStyle}
            attackStyle={timeline.attackStyle}
            projectileType={timeline.profile.projectileType}
            heroX={frame.hero.xPct}
            enemyX={frame.enemy.xPct}
            floorBottomPct={timeline.floorBottomPct}
            weaponColor={weapon?.cinematicColor ?? '#FBBF24'}
            swingArcProgress={frame.hero.swingArcProgress}
            showSlashArc={frame.hero.showSlashArc}
          />
        </div>

        {/* Floating RPG Combat HUD layered over upper sky */}
        <div className="relative z-20 px-3.5 pt-3 pb-6 bg-gradient-to-b from-[#0C1310]/88 via-[#0C1310]/50 to-transparent pointer-events-none space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Swords className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-display font-bold tracking-wide text-[#F4EFE4] truncate">
                {loc.name} · {activeSection.name}
              </span>
              <span className="text-[#C7C0B0] hidden sm:inline">·</span>
              <span className="text-[#C7C0B0] text-[11px] hidden sm:inline">
                {frame.activeWeight && frame.phase === 'fighting'
                  ? frame.activeWeight === 'heavy'
                    ? 'Heavy Exchange'
                    : frame.activeWeight === 'medium'
                    ? 'Medium Strike'
                    : 'Quick Strike'
                  : 'Combat Encounter'}
              </span>
            </div>
            <div className="inline-flex items-center gap-2 font-mono text-[11px] tabular-nums text-[#F4EFE4] shrink-0">
              <span className="inline-flex items-center gap-1 text-[#34D399]">
                <EnergyIcon className="w-3.5 h-3.5" />
                <span>{state.energyCells}</span>
              </span>
              <span className="text-[#8E897E]">vs</span>
              <span className="text-amber-300">
                Req {enemy.requiredCells}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 max-w-2xl mx-auto">
            {/* Hero Condition */}
            <div className="rpg-glass-hud rounded-xl px-3 py-2">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-display font-semibold text-[#F4EFE4] truncate">
                  {charDef.name}
                </span>
                <span className="font-mono tabular-nums text-[#D8D2C5]">
                  {frame.heroHp}% · {getConditionLabel(frame.heroHp)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    frame.heroHp <= 25 ? 'bg-rose-400' : 'bg-[#34D399]'
                  }`}
                  style={{ width: `${frame.heroHp}%` }}
                />
              </div>
            </div>

            {/* Enemy Condition */}
            <div className="rpg-glass-hud rounded-xl px-3 py-2">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-display font-semibold text-[#F4EFE4] truncate">
                  {enemy.name}
                </span>
                <span className="font-mono tabular-nums text-[#D8D2C5]">
                  {frame.enemyHp}% · {getConditionLabel(frame.enemyHp)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-all duration-200"
                  style={{ width: `${frame.enemyHp}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* LAYER 3: Contextual Battle Action Dock */}
      <div className="shrink-0 px-4 py-4 sm:px-6 bg-[#111916] border-t border-[#E7DEC8]/15 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-[#F4EFE4]">
              {frame.statusText}
            </p>
            <p className="text-[11px] text-[#B8B2A4] mt-0.5 font-mono tabular-nums">
              Power {totalPower.toFixed(1)}
              {weapon ? ` · ${weapon.name}` : ' · Unarmed'}
            </p>
          </div>
          {weapon && (
            <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
              <WeaponIcon visualType={weapon.visualType} className="w-7 h-7" />
            </div>
          )}
        </div>

        {frame.phase !== 'resolved' ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {isBattleAbility ? (
              <button
                onClick={handleTriggerBattleAbility}
                disabled={abilityOnCooldown || abilityFiredThisBattle}
                className={`min-h-[44px] px-4 py-2 rounded-xl font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer ${
                  abilityOnCooldown || abilityFiredThisBattle
                    ? 'bg-white/10 text-[#8E897E] cursor-not-allowed'
                    : 'bg-[#D97706] hover:bg-[#B45309] text-white'
                }`}
              >
                {charId === 'lyra' ? (
                  <Sparkles className="w-4 h-4" />
                ) : (
                  <Shield className="w-4 h-4" />
                )}
                <span>
                  {abilityFiredThisBattle
                    ? `${charDef.ability.name} Active`
                    : abilityOnCooldown
                    ? `Cooldown (${cooldownSecLeft}s)`
                    : charDef.ability.name}
                </span>
              </button>
            ) : (
              <span className="text-xs text-[#A8A295]">
                {charDef.ability.name}: Journey evasion ability
              </span>
            )}

            <button
              onClick={handleSkipAnimation}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#F4EFE4] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ml-auto"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>Skip Animation</span>
            </button>
          </div>
        ) : (
          <div className="pt-2 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3
                className={`font-display text-lg font-bold ${
                  willWin ? 'text-[#34D399]' : 'text-rose-400'
                }`}
              >
                {willWin ? 'Victory!' : 'Defeated in Battle'}
              </h3>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums text-[#E7DEC8]">
                {willWin ? (
                  <>
                    <EnergyIcon className="w-3.5 h-3.5" />
                    <span>-{enemy.requiredCells} ·</span>
                    <XpIcon className="w-3.5 h-3.5" />
                    <span>+{enemy.xpReward} XP</span>
                  </>
                ) : (
                  `-1% Power · Half Cells · ${
                    state.level > 1 ? 'Level -1' : 'Level 1 Floor'
                  }`
                )}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#C7C0B0]">
              {willWin
                ? `Your ${state.energyCells} Energy Cells overcame ${enemy.name}'s ${enemy.requiredCells}-cell requirement.`
                : `You entered with ${state.energyCells} Energy Cells against ${enemy.requiredCells} required. Walk or rest to recharge before challenging again.`}
            </p>
            <button
              onClick={handleSafeFinish}
              className={`w-full min-h-[48px] px-5 py-3 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                willWin
                  ? 'bg-[#0D8A5F] hover:bg-[#0B7450]'
                  : 'bg-rose-700 hover:bg-rose-800'
              }`}
            >
              <EnergyIcon className="w-4 h-4" />
              <span>{willWin ? 'Claim Rewards & Continue' : 'Return to Trail'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
