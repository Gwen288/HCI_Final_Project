import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LOCATIONS } from '../../data/gameData';
import { CampfireChoreographyFrame } from '../../systems/campfireChoreography';
import { ChestOpeningFrame } from '../../systems/chestChoreography';
import { EnemyEntranceFrame } from '../../systems/enemyEncounterChoreography';
import { HidingChoreographyFrame } from '../../systems/hidingChoreography';
import { ObstacleChoreographyFrame } from '../../systems/obstacleChoreography';
import {
  ForegroundParallaxTheme,
  REGION_SECTIONS,
  TrailMovementState,
  computeCampfireWorldPlacement,
  computeEngagementPositions,
  computeHidingWorldPlacement,
  buildLevel1ProgressionObstacles,
  clampToWalkableCorridor,
  computeObstacleFootprint,
  computeTrailCamera,
  evaluateObstacleVisibilityStage,
  getEngagementTargetT,
  getLegStopT,
  getSectionAtGlobalT,
  nodeCursorToPathT,
  sampleObstacleTraversalAt,
  sampleRouteAt,
  sampleSectionLookAhead,
} from '../../systems/trailPathSystem';
import { AtmosphereFrame } from '../../systems/weatherSystem';
import {
  CharacterId,
  GameScene,
  ObstacleDef,
  TrailNode,
  TravelPace,
  WeaponDef,
} from '../../types/game';
import { CharacterArt } from '../art/CharacterArt';
import {
  AnimatedOpeningChestArt,
  CAMPFIRE_CHAIR_ANCHOR,
  CampfireCampsiteArt,
  EnemyArt,
  HidingCoverArt,
} from '../art/WorldArt';
import { InteractiveObstacleActor } from './InteractiveObstacleActor';
import { RainParticles } from './RainParticles';
import { WeatherAtmosphereLayer } from './WeatherAtmosphereLayer';

export interface TrailDustPuff {
  id: number;
  xPct: number;
  bottomPct: number;
  scale: number;
}

export type UpcomingTrailNode =
  | { type: 'obstacle'; visualType: ObstacleDef['visualType']; obstacleId: string }
  | { type: 'enemy'; visualType: string }
  | null;

interface TrailStageViewportProps {
  locationIndex: 0 | 1 | 2 | 3;
  characterId: CharacterId;
  stage: 1 | 2 | 3 | 4 | 5;
  equippedWeaponId: string | null;
  scene: GameScene;
  movementState: TrailMovementState;
  heroPathT: number;
  stridePhase: number;
  walkCycleRad?: number;
  walkAmplitude?: number;
  pace: TravelPace;
  nodeCursor: number;
  nodes?: TrailNode[];
  runSeed?: number;
  jumpedObstacleNodes?: number[];
  brokenObstacleNodes?: number[];
  invisible?: boolean;
  activeObstacleVisual?: ObstacleDef['visualType'] | null;
  obstacleChoreo?: ObstacleChoreographyFrame | null;
  hidingChoreo?: HidingChoreographyFrame | null;
  campfireChoreo?: CampfireChoreographyFrame | null;
  restingWeapon?: WeaponDef | null;
  clearedObstacleBehind?: { visualType: ObstacleDef['visualType']; obstacleId?: string } | null;
  activeEnemyVisual?: string | null;
  enemyEntranceChoreo?: EnemyEntranceFrame | null;
  chestOpeningChoreo?: ChestOpeningFrame | null;
  chestRewardWeapon?: WeaponDef | null;
  upcomingNode?: UpcomingTrailNode;
  dustPuffs?: TrailDustPuff[];
  isOutOfStamina?: boolean;
  showUpcomingPreview?: boolean;
  atmosphere?: AtmosphereFrame | null;
  heightClassName?: string;
  children?: React.ReactNode;
}

const ForegroundDepthLayer: React.FC<{
  theme: ForegroundParallaxTheme;
  panProgressX: number;
  panProgressY: number;
  windStrength?: number;
}> = ({ theme, panProgressX, panProgressY, windStrength = 0.25 }) => {
  const shiftX = (0.5 - panProgressX) * 24;
  const shiftY = (0.5 - panProgressY) * 10;
  const swayDurSec = Math.max(1.15, 2.7 - windStrength * 1.45).toFixed(2);
  const foliageSwayStyle: React.CSSProperties | undefined =
    windStrength > 0.28
      ? {
          animation: `weatherFoliageSway ${swayDurSec}s ease-in-out infinite`,
          transformOrigin: 'bottom center',
        }
      : undefined;

  const cornerTint =
    theme === 'forest'
      ? '#0A2217'
      : theme === 'cavern'
      ? '#0F0E2E'
      : theme === 'ruins'
      ? '#26140B'
      : '#0E172E';

  return (
    <div
      aria-hidden="true"
      className="absolute -inset-x-8 -inset-y-3 z-25 pointer-events-none select-none"
      style={{
        transform: `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)`,
        transition: 'transform 220ms ease-out',
      }}
    >
      {/* Subtle bottom-left and bottom-right corner depth silhouettes (keep center trail 100% open) */}
      <svg
        viewBox="0 0 120 120"
        className="absolute bottom-0 left-0 w-24 h-24 sm:w-32 sm:h-32 opacity-45"
        style={foliageSwayStyle}
      >
        {theme === 'cavern' ? (
          <path d="M0 120 L0 68 L28 84 L48 104 L74 120 Z" fill={cornerTint} />
        ) : theme === 'ruins' ? (
          <path d="M0 120 L0 66 L18 76 L26 96 L52 104 L68 120 Z" fill={cornerTint} />
        ) : theme === 'highlands' ? (
          <path d="M0 120 C14 98, 22 86, 26 70 C30 92, 42 96, 56 120 Z" fill={cornerTint} />
        ) : (
          <path d="M0 120 C8 88, 24 72, 44 82 C36 96, 54 102, 72 120 Z" fill={cornerTint} />
        )}
      </svg>

      <svg
        viewBox="0 0 120 120"
        className="absolute bottom-0 right-0 w-24 h-24 sm:w-32 sm:h-32 opacity-45"
        style={foliageSwayStyle}
      >
        {theme === 'cavern' ? (
          <path d="M120 120 L120 64 L90 82 L72 104 L46 120 Z" fill={cornerTint} />
        ) : theme === 'ruins' ? (
          <path d="M120 120 L120 70 L98 78 L88 96 L64 108 L50 120 Z" fill={cornerTint} />
        ) : theme === 'highlands' ? (
          <path d="M120 120 C106 96, 98 84, 92 70 C88 94, 76 98, 62 120 Z" fill={cornerTint} />
        ) : (
          <path d="M120 120 C110 88, 92 72, 74 84 C82 98, 66 102, 48 120 Z" fill={cornerTint} />
        )}
      </svg>
    </div>
  );
};

export const TrailStageViewport: React.FC<TrailStageViewportProps> = ({
  locationIndex,
  characterId,
  stage,
  equippedWeaponId,
  scene,
  movementState,
  heroPathT,
  stridePhase,
  walkCycleRad,
  walkAmplitude,
  pace,
  nodeCursor,
  nodes,
  runSeed = 2026,
  jumpedObstacleNodes = [],
  brokenObstacleNodes = [],
  invisible = false,
  activeObstacleVisual = null,
  obstacleChoreo = null,
  hidingChoreo = null,
  campfireChoreo = null,
  restingWeapon = null,
  clearedObstacleBehind = null,
  activeEnemyVisual = null,
  enemyEntranceChoreo = null,
  chestOpeningChoreo = null,
  chestRewardWeapon = null,
  upcomingNode = null,
  dustPuffs = [],
  isOutOfStamina = false,
  showUpcomingPreview = false,
  atmosphere = null,
  heightClassName = 'h-60 sm:h-72',
  children,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewport, setViewport] = useState({ width: 640, height: 272 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewport({ width: rect.width, height: rect.height });
      }
    };

    update();
    if (typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const loc = LOCATIONS[locationIndex];
  const heroSample = sampleRouteAt(locationIndex, heroPathT);
  const activeSection = getSectionAtGlobalT(locationIndex, heroPathT);

  // Synchronous section artwork & camera snap: never render the hero on the previous section's sky/artwork
  const prevSectionIndexRef = useRef(activeSection.sectionIndex);
  const prevSectionArtRef = useRef(activeSection.imageSrc);
  const sectionChangedThisRender =
    prevSectionIndexRef.current !== activeSection.sectionIndex ||
    prevSectionArtRef.current !== activeSection.imageSrc;
  const [sectionVeilActive, setSectionVeilActive] = useState(false);

  useEffect(() => {
    const changed =
      prevSectionIndexRef.current !== activeSection.sectionIndex ||
      prevSectionArtRef.current !== activeSection.imageSrc;
    prevSectionIndexRef.current = activeSection.sectionIndex;
    prevSectionArtRef.current = activeSection.imageSrc;
    if (!changed) return;

    setSectionVeilActive(true);
    const rafId = requestAnimationFrame(() => {
      setSectionVeilActive(false);
    });
    return () => cancelAnimationFrame(rafId);
  }, [activeSection.sectionIndex, activeSection.imageSrc]);

  // Memory-conscious preloading: warm ONLY the current & immediately next section artwork
  useEffect(() => {
    const sections = REGION_SECTIONS[locationIndex];
    const nextSection = sections[Math.min(sections.length - 1, activeSection.sectionIndex + 1)];
    const srcs = Array.from(new Set([activeSection.imageSrc, nextSection.imageSrc]));
    srcs.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
  }, [locationIndex, activeSection.sectionIndex, activeSection.imageSrc]);

  const hasActiveEngagement =
    (scene === 'OBSTACLE' && activeObstacleVisual !== null) ||
    ((scene === 'ENCOUNTER' || scene === 'HIDING') && activeEnemyVisual !== null) ||
    scene === 'RESTING' ||
    scene === 'CHEST_DISCOVERY' ||
    chestOpeningChoreo !== null;

  const clampedCursor = Math.min(7, nodeCursor);
  const legStartT = nodeCursorToPathT(clampedCursor, 8, nodes);
  const legStopT = getLegStopT(clampedCursor, 8, nodes);
  const engagementTargetT = getEngagementTargetT(locationIndex, clampedCursor, nodes);
  const aheadSampleCandidate = sampleRouteAt(locationIndex, engagementTargetT);

  const obstacleVis =
    upcomingNode?.type === 'obstacle' || scene === 'OBSTACLE'
      ? evaluateObstacleVisibilityStage({
          heroT: heroPathT,
          startT: legStartT,
          stopT: legStopT,
          targetT: engagementTargetT,
          heroSectionIndex: heroSample.sectionIndex,
          targetSectionIndex: aheadSampleCandidate.sectionIndex,
          scene,
        })
      : {
          stage: 'off_section' as const,
          legProgress: 0,
          atmosphericMistRatio: 0,
          foregroundScrimRatio: 0,
          shouldRender: false,
        };

  const isNaturalObstacleVisible =
    scene === 'JOURNEY' &&
    nodeCursor < 8 &&
    upcomingNode?.type === 'obstacle' &&
    obstacleVis.shouldRender;

  const isJourneyUpcoming =
    isNaturalObstacleVisible ||
    (scene === 'JOURNEY' && upcomingNode !== null && showUpcomingPreview);

  // Authoritative spline position for the obstacle/enemy/prop ahead of the hero
  const aheadT =
    hasActiveEngagement || isJourneyUpcoming ? engagementTargetT : heroPathT;
  const aheadSample =
    hasActiveEngagement || isJourneyUpcoming ? aheadSampleCandidate : heroSample;

  // Only show upcoming preview once hero is inside the same connected section
  const isAheadInSameSection =
    aheadSample.sectionIndex === heroSample.sectionIndex;

  // Keep distant/approaching and blocking obstacles centered squarely on the walkable path;
  // engage inner-curb side clearance only for enemy/camp/hiding engagements.
  const layout = computeEngagementPositions(
    heroSample,
    aheadSample,
    hasActiveEngagement && scene !== 'OBSTACLE' ? 1 : 0
  );

  const isCinematicHiding = scene === 'HIDING' && hidingChoreo !== null;
  const isCinematicRest = scene === 'RESTING' && campfireChoreo !== null;

  const clampWorldX = (x: number) => Math.max(5.5, Math.min(94.5, x));
  const clampWorldBottom = (b: number) => Math.max(2.5, Math.min(58, b));

  // Shared calibrated world placement for single hiding cover & enemy patrol corridor
  const hidingPlacement = isCinematicHiding
    ? computeHidingWorldPlacement(locationIndex, heroPathT)
    : null;

  // Shared calibrated world placement for campfire + chair resting area
  const campPlacement = isCinematicRest
    ? computeCampfireWorldPlacement(locationIndex, heroPathT, aheadSample)
    : null;

  const adv = obstacleChoreo?.heroAdvanceRatio ?? 0;
  const restAdv = campfireChoreo?.heroAdvanceRatio ?? 1;

  // Compute exact synchronized chair seat center X in 16:9 world %
  const preCampW = Math.round(viewport.height * 0.25 * 1.62);
  const preWorldW =
    viewport.width / Math.max(180, viewport.height) >= 16 / 9
      ? viewport.width
      : Math.max(180, viewport.height) * (16 / 9);
  const campChairSeatX = campPlacement
    ? campPlacement.campX +
      (((CAMPFIRE_CHAIR_ANCHOR.seatCenterXRatio - 0.5) * preCampW * campPlacement.campScale) /
        (preWorldW * Math.max(1, activeSection.baseCameraZoom * 0.96))) *
        100
    : layout.targetX + 2.8;
  const campChairSeatBottom = campPlacement ? campPlacement.campBottom : layout.targetBottom;

  // During obstacle approach/jump/break/landing, sample directly along the curved path spline!
  const obstacleTraversalSample =
    obstacleChoreo !== null
      ? sampleObstacleTraversalAt(
          locationIndex,
          Math.min(7, nodeCursor),
          adv,
          obstacleChoreo.lateralArcPct,
          nodes
        )
      : null;

  // Blend smoothly from inner-curb idle separation (adv=0) onto exact path centerline for jump/landing
  const curbAlign = obstacleChoreo ? Math.max(0, 1 - Math.min(1, adv / 0.45)) : 0;
  const curbDeltaX = (layout.heroX - heroSample.xPct) * curbAlign;

  // Map hidingChoreo lateral progress cleanly onto calibrated path coordinates
  const rawHeroX = isCinematicHiding && hidingPlacement
    ? hidingPlacement.heroStartX +
      (hidingPlacement.behindCoverX - hidingPlacement.heroStartX) *
        hidingChoreo!.heroCoverRatio +
      hidingChoreo!.heroPeekRatio * 1.5 +
      (hidingChoreo!.phase === 'confront_enemy'
        ? (hidingPlacement.heroStartX - hidingPlacement.behindCoverX) * 0.15
        : 0)
    : isCinematicRest
    ? layout.heroX + (campChairSeatX - layout.heroX) * restAdv
    : obstacleTraversalSample
    ? obstacleTraversalSample.boundedX + curbDeltaX
    : layout.heroX;
  const rawHeroBottom = isCinematicHiding && hidingPlacement
    ? hidingPlacement.heroStartBottom +
      (hidingPlacement.behindCoverBottom - hidingPlacement.heroStartBottom) *
        hidingChoreo!.heroCoverRatio
    : isCinematicRest
    ? layout.heroBottom + (campChairSeatBottom - layout.heroBottom) * restAdv
    : obstacleTraversalSample
    ? obstacleTraversalSample.bottomPct
    : layout.heroBottom;

  const heroCurX =
    isCinematicHiding || obstacleChoreo || isCinematicRest ? clampWorldX(rawHeroX) : rawHeroX;
  const heroCurBottom =
    isCinematicHiding || obstacleChoreo || isCinematicRest
      ? clampWorldBottom(rawHeroBottom)
      : rawHeroBottom;
  const heroCurScale = isCinematicHiding && hidingPlacement
    ? Math.max(
        0.54,
        hidingPlacement.heroStartScale +
          (hidingPlacement.coverScale - hidingPlacement.heroStartScale) *
            hidingChoreo!.heroCoverRatio
      )
    : isCinematicRest && campPlacement
    ? Math.max(0.54, layout.heroScale + (campPlacement.campScale - layout.heroScale) * restAdv)
    : obstacleTraversalSample
    ? obstacleTraversalSample.scale
    : layout.heroScale;

  // Single cover object coordinates strictly on calibrated trail shoulder
  const coverX = isCinematicHiding && hidingPlacement ? hidingPlacement.coverX : 0;
  const coverBottom = isCinematicHiding && hidingPlacement ? hidingPlacement.coverBottom : 0;

  // Map enemy patrol coordinates cleanly along calibrated trail corridor between enemyNearCover and enemyFar
  const mapHidingEnemyPos = () => {
    if (!hidingPlacement || !hidingChoreo) {
      return { x: layout.targetX, bottom: layout.targetBottom };
    }
    const rawOff = hidingChoreo.enemyOffsetX;
    // Normalize choreography offset (-7.3..24) onto [0=nearCover .. 1=farTrail]
    const norm = Math.max(0, Math.min(1, (rawOff + 7.3) / (21 + 7.3)));
    const ex =
      norm <= 0.45
        ? hidingPlacement.enemyNearCoverX +
          (hidingPlacement.enemyMidX - hidingPlacement.enemyNearCoverX) * (norm / 0.45)
        : hidingPlacement.enemyMidX +
          (hidingPlacement.enemyFarX - hidingPlacement.enemyMidX) * ((norm - 0.45) / 0.55);
    const eb =
      norm <= 0.45
        ? hidingPlacement.enemyNearCoverBottom +
          (hidingPlacement.enemyMidBottom - hidingPlacement.enemyNearCoverBottom) * (norm / 0.45)
        : hidingPlacement.enemyMidBottom +
          (hidingPlacement.enemyFarBottom - hidingPlacement.enemyMidBottom) * ((norm - 0.45) / 0.55);
    return { x: clampWorldX(ex), bottom: clampWorldBottom(eb) };
  };
  const hidingEnemyPos = mapHidingEnemyPos();
  const hidingEnemyX = hidingEnemyPos.x;
  const hidingEnemyBottom = hidingEnemyPos.bottom;

  const isActiveWalk =
    movementState === 'walking' ||
    movementState === 'turning' ||
    movementState === 'approaching_obstacle' ||
    movementState === 'retreating';

  const activeTerrain = obstacleTraversalSample
    ? obstacleTraversalSample.terrain
    : heroSample.terrain;

  // Forward look-ahead camera lead during active walking inside the current section
  const lookAhead = sampleSectionLookAhead(locationIndex, heroPathT, 0.045);

  // Smoothly blend look-ahead camera toward an approaching obstacle without jumping at leg start
  const obstacleApproachBlend =
    isNaturalObstacleVisible && isAheadInSameSection
      ? Math.max(0, Math.min(1, (obstacleVis.legProgress - 0.35) / 0.55)) * 0.28
      : 0;

  const cameraFocus = isCinematicHiding && hidingPlacement
    ? {
        xPct: hidingPlacement.coverX * 0.55 + hidingEnemyX * 0.45,
        bottomPct: hidingPlacement.coverBottom * 0.55 + hidingEnemyBottom * 0.45,
        sectionIndex: heroSample.sectionIndex,
      }
    : isCinematicRest && campPlacement
    ? {
        xPct: heroCurX * 0.48 + campPlacement.campX * 0.52,
        bottomPct: heroCurBottom * 0.48 + campPlacement.campBottom * 0.52,
        sectionIndex: heroSample.sectionIndex,
      }
    : hasActiveEngagement
    ? {
        xPct: heroCurX * 0.55 + layout.targetX * 0.45,
        bottomPct: heroCurBottom * 0.55 + layout.targetBottom * 0.45,
        sectionIndex: heroSample.sectionIndex,
      }
    : isNaturalObstacleVisible && isAheadInSameSection && obstacleApproachBlend > 0.02
    ? {
        xPct:
          (heroSample.xPct * 0.72 + lookAhead.xPct * 0.28) * (1 - obstacleApproachBlend) +
          layout.targetX * obstacleApproachBlend,
        bottomPct:
          (heroSample.bottomPct * 0.72 + lookAhead.bottomPct * 0.28) *
            (1 - obstacleApproachBlend) +
          layout.targetBottom * obstacleApproachBlend,
        sectionIndex: heroSample.sectionIndex,
      }
    : isActiveWalk
    ? {
        xPct: heroSample.xPct * 0.72 + lookAhead.xPct * 0.28,
        bottomPct: heroSample.bottomPct * 0.72 + lookAhead.bottomPct * 0.28,
        sectionIndex: heroSample.sectionIndex,
      }
    : heroSample;

  const extraZoom = isCinematicHiding
    ? hidingChoreo?.confrontationFreeze
      ? 1.04
      : 0.96
    : hasActiveEngagement
    ? 0.96
    : movementState === 'encounter_transition'
    ? 1.03
    : 1;

  const cam = computeTrailCamera(
    locationIndex,
    cameraFocus,
    viewport.width,
    viewport.height,
    extraZoom
  );

  const effectiveStridePhase = isCinematicHiding
    ? hidingChoreo!.heroStridePhase
    : isCinematicRest
    ? campfireChoreo!.stridePhase
    : obstacleChoreo !== null
    ? obstacleChoreo.stridePhase
    : isActiveWalk
    ? stridePhase
    : 0;

  // Keep planted stance feet anchored flush to the trail surface (0px container hop);
  // foot lift and torso weight bob are driven biomechanically inside CharacterArt/KaelenWalkRig.
  const walkBouncePx = 0;
  const jumpPx = isCinematicHiding
    ? hidingChoreo!.heroJumpPx
    : obstacleChoreo?.jumpPx ?? 0;
  const crouchDropPx = isCinematicHiding
    ? hidingChoreo!.heroCrouchDropPx
    : obstacleChoreo?.crouchDropPx ?? 0;
  const crouchScaleY = isCinematicHiding
    ? hidingChoreo!.heroCrouchScaleY
    : obstacleChoreo?.crouchScaleY ?? 1;
  const kneeBend = isCinematicHiding
    ? hidingChoreo!.heroKneeBend
    : isCinematicRest
    ? campfireChoreo!.kneeBend
    : obstacleChoreo?.kneeBend ?? 0;
  const armSpread = isCinematicHiding
    ? hidingChoreo!.heroArmSpread
    : obstacleChoreo?.armSpread ?? 0;

  const propBoxPx = Math.round(cam.worldHeightPx * 0.25);
  const campWidthPx = Math.round(propBoxPx * 1.62);
  const campHeightPx = Math.round(propBoxPx * 1.24);
  const kaelenSeatLiftPx =
    isCinematicRest && characterId === 'kaelen'
      ? campfireChoreo!.seatedRatio * (campHeightPx * 0.21) + campfireChoreo!.breathOffsetPx
      : 0;

  // Heroes sit directly ON the chair seat surface (zero underground sinking)
  const totalLiftPx = walkBouncePx + jumpPx - crouchDropPx + kaelenSeatLiftPx;
  const shadowScale = Math.max(0.45, 1 - Math.max(0, totalLiftPx) / 68);

  const heroFacing: 'right' | 'left' = isCinematicHiding
    ? hidingChoreo!.heroFacing
    : isCinematicRest
    ? campfireChoreo!.heroFacing
    : hasActiveEngagement
    ? layout.targetX < heroCurX - 0.5 && adv < 0.95
      ? 'left'
      : 'right'
    : obstacleTraversalSample
    ? obstacleTraversalSample.facing
    : heroSample.facing;

  const weatherTilt =
    !isCinematicHiding && !isCinematicRest && !obstacleChoreo && atmosphere
      ? atmosphere.heroWindSwayDeg + atmosphere.heroRainBraceDeg
      : 0;

  const activeSlopeTilt = obstacleTraversalSample
    ? obstacleTraversalSample.slopeTiltDeg
    : heroSample.slopeTiltDeg;

  const heroBodyTilt = isCinematicHiding
    ? hidingChoreo!.heroRotateDeg + effectiveStridePhase * 1.1
    : isCinematicRest
    ? 0
    : (heroFacing === 'left' ? -1 : 1) *
      (activeSlopeTilt * 0.55 +
        (isActiveWalk ? effectiveStridePhase * 0.55 : 0) +
        (obstacleChoreo?.rotateDeg ?? 0) +
        weatherTilt);

  const heroBoxPx = Math.round(cam.worldHeightPx * 0.3);
  const currentObstacleVisual =
    scene === 'OBSTACLE' && activeObstacleVisual
      ? activeObstacleVisual
      : upcomingNode?.type === 'obstacle'
      ? upcomingNode.visualType
      : 'tree';
  const obstacleFootprint = computeObstacleFootprint(
    aheadSample,
    currentObstacleVisual,
    cam.worldWidthPx,
    cam.worldHeightPx,
    locationIndex
  );
  const coverBoxW = Math.round(cam.worldHeightPx * 0.30);
  const coverBoxH = Math.round(cam.worldHeightPx * 0.22);

  const moteColor =
    locationIndex === 0
      ? '#FEF08A'
      : locationIndex === 1
      ? '#67E8F9'
      : locationIndex === 2
      ? '#FDBA74'
      : '#E0E7FF';

  const isObstacleStrikeAttack =
    obstacleChoreo !== null &&
    (obstacleChoreo.kind === 'magic_shatter_barrier' ||
      obstacleChoreo.kind === 'strike_break_log' ||
      obstacleChoreo.kind === 'strike_break_wood_barrier' ||
      obstacleChoreo.kind === 'smash_stone') &&
    (obstacleChoreo.phase === 'crossing' ||
      obstacleChoreo.phase === 'prepare' ||
      obstacleChoreo.phase === 'recognize');

  const effectiveCharacterPose = isCinematicHiding
    ? hidingChoreo!.heroCoverRatio > 0.65 && hidingChoreo!.heroBehindCoverZ
      ? 'hiding'
      : Math.abs(hidingChoreo!.heroStridePhase) > 0.12
      ? 'travel'
      : 'idle'
    : isCinematicRest
    ? campfireChoreo!.phase === 'approach_camp' || campfireChoreo!.phase === 'turn_to_trail'
      ? 'travel'
      : campfireChoreo!.phase === 'recline_sleep' || campfireChoreo!.phase === 'sleeping'
      ? 'sleeping'
      : 'idle'
    : scene === 'HIDING'
    ? 'hiding'
    : scene === 'RESTING' || (scene === 'JOURNEY' && isOutOfStamina && !isActiveWalk)
    ? 'sleeping'
    : isObstacleStrikeAttack
    ? 'attack'
    : isActiveWalk ||
      obstacleChoreo?.phase === 'approach' ||
      obstacleChoreo?.phase === 'recover'
    ? 'travel'
    : 'idle';

  const showObstacleProjectile =
    obstacleChoreo !== null &&
    obstacleChoreo.magicProjectileProgress > 0.04 &&
    obstacleChoreo.magicProjectileProgress < 0.98;

  const isArrowProjectile =
    obstacleChoreo?.attackStyle === 'bow' &&
    obstacleChoreo?.kind !== 'magic_shatter_barrier';
  const boltP = obstacleChoreo?.magicProjectileProgress ?? 0;
  const boltX = heroCurX + (layout.targetX - heroCurX) * boltP;
  const boltBottom =
    heroCurBottom +
    9 +
    (layout.targetBottom + 6 - (heroCurBottom + 9)) * boltP +
    (isArrowProjectile ? Math.sin(boltP * Math.PI) * 3.5 : 0);

  const heroZIndex = isCinematicHiding
    ? hidingChoreo!.heroBehindCoverZ
      ? 18
      : 26
    : isCinematicRest
    ? 18
    : obstacleChoreo
    ? obstacleChoreo.zLayerMode === 'airborne_above'
      ? 28
      : obstacleChoreo.zLayerMode === 'beyond_behind'
      ? 14
      : 22
    : 20;

  // Obstacle recently crossed in JOURNEY mode stays visible directly ON the path spline behind hero
  const behindT = Math.max(activeSection.tStart + 0.006, heroPathT - 0.042);
  const behindRaw = sampleRouteAt(locationIndex, behindT);
  const behindX = behindRaw.xPct;

  // Active-section waymarkers along the visible path curve
  const sectionWaymarkers = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const markerT =
        activeSection.tStart +
        (idx / 6) * (activeSection.tEnd - activeSection.tStart - 0.015) +
        0.006;
      return {
        idx,
        markerT,
        pt: sampleRouteAt(locationIndex, markerT),
      };
    });
  }, [locationIndex, activeSection.tStart, activeSection.tEnd]);

  const midgroundParallaxX = (0.5 - cam.panProgressX) * -14;

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden select-none ${heightClassName}`}
      style={{ backgroundColor: loc.groundColor }}
    >
      {/* Locked 16:9 World Plane — section artwork, path markers, hero & obstacles share 1:1 coordinates */}
      <div
        className="absolute top-0 left-0 will-change-transform"
        style={{
          width: `${cam.worldWidthPx}px`,
          height: `${cam.worldHeightPx}px`,
          transform: `translate3d(${cam.offsetX}px, ${cam.offsetY}px, 0)`,
          transition:
            sectionChangedThisRender ||
            isActiveWalk ||
            obstacleChoreo !== null ||
            isCinematicHiding ||
            isCinematicRest
              ? 'none'
              : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* Active connected section artwork rendered synchronously so hero feet always match the visible path */}
        <img
          src={activeSection.imageSrc}
          alt={`${loc.name} — ${activeSection.name}`}
          referrerPolicy="no-referrer"
          draggable={false}
          className="absolute inset-0 w-full h-full object-fill pointer-events-none"
        />

        {/* Brief atmospheric mist veil during section switches (never exposes hero over old section sky) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none transition-opacity duration-300 ease-out"
          style={{
            backgroundColor: loc.groundColor,
            opacity: sectionVeilActive ? 0.32 : 0,
            zIndex: 35,
          }}
        />

        {/* Midground drifting atmospheric particles/light shafts (subtle parallax separation) */}
        {(!atmosphere || atmosphere.rainIntensity < 0.35) && (
          <svg
            viewBox="0 0 400 225"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full opacity-70 pointer-events-none"
            style={{
              transform: `translate3d(${midgroundParallaxX.toFixed(1)}px, 0, 0)`,
              transition: 'transform 250ms ease-out',
            }}
            aria-hidden="true"
          >
            <circle cx="72" cy="92" r="2" fill={moteColor} className="animate-[floatGentle_3.2s_ease-in-out_infinite]" />
            <circle cx="164" cy="64" r="1.8" fill={moteColor} className="animate-[floatGentle_4.1s_ease-in-out_infinite]" />
            <circle cx="252" cy="108" r="2.2" fill={moteColor} className="animate-[floatGentle_3.6s_ease-in-out_infinite]" />
            <circle cx="334" cy="76" r="1.7" fill={moteColor} className="animate-[floatGentle_4.5s_ease-in-out_infinite]" />
          </svg>
        )}

        {/* Regional Weather & Day/Night Atmospheric Layers */}
        {atmosphere && (
          <WeatherAtmosphereLayer
            atmosphere={atmosphere}
            heroX={heroCurX}
            heroBottom={heroCurBottom}
          />
        )}

        {/* Grounding gradient scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(10,16,14,0.22) 0%, rgba(10,16,14,0.0) 34%, rgba(10,16,14,0.04) 74%, rgba(10,16,14,0.34) 100%)',
          }}
        />

        {/* Curved Route Waymarkers strictly inside the active connected section */}
        {sectionWaymarkers.map(({ idx, markerT, pt }) => {
          const passed = heroPathT >= markerT - 0.015;
          const isCurrent = Math.abs(heroPathT - markerT) < 0.025;
          return (
            <div
              key={`${activeSection.id}-${idx}`}
              aria-hidden="true"
              className={`absolute rounded-full pointer-events-none transition-opacity duration-200 ${
                isCurrent
                  ? 'w-2.5 h-1.5 bg-amber-300 shadow-[0_0_8px_rgba(253,224,71,0.9)]'
                  : passed
                  ? 'w-2 h-1 bg-amber-200/70'
                  : 'w-1.5 h-1 bg-white/55'
              }`}
              style={{
                left: `${pt.xPct}%`,
                bottom: `${pt.bottomPct}%`,
                transform: `translate(-50%, 50%) scale(${pt.scale})`,
                zIndex: 8,
              }}
            />
          );
        })}

        {/* Footstep / landing dust puffs anchored to exact trail points */}
        {dustPuffs.map((puff) => (
          <div
            key={puff.id}
            aria-hidden="true"
            className="absolute pointer-events-none"
            style={{
              left: `${puff.xPct}%`,
              bottom: `${puff.bottomPct}%`,
              transform: `translate(-50%, 25%) scale(${puff.scale})`,
              zIndex: 14,
            }}
          >
            <div className="w-5 h-2.5 rounded-full bg-amber-100/80 blur-[1.5px] animate-[impactRing_0.48s_ease-out_forwards]" />
          </div>
        ))}

        {/* Level 1: All 5 obstacles in the active progression are seated on the ground from load; jumped obstacles stay intact, broken ones are removed */}
        {locationIndex === 0 && (() => {
          const progIdx = (activeSection.sectionIndex === 0
            ? 0
            : activeSection.sectionIndex === 3
            ? 2
            : 1) as 0 | 1 | 2;
          const progObstacles = buildLevel1ProgressionObstacles(
            runSeed,
            progIdx,
            nodes ?? [],
            loc.obstacles.map((o) => o.visualType)
          );
          return progObstacles.map((item) => {
            if (item.nodeIndex !== null && brokenObstacleNodes.includes(item.nodeIndex)) {
              return null;
            }
            if (scene === 'OBSTACLE' && item.nodeIndex === nodeCursor) {
              return null;
            }
            const obsSample = sampleRouteAt(0, item.targetT);
            if (obsSample.sectionIndex !== activeSection.sectionIndex) {
              return null;
            }
            const obsX = clampToWalkableCorridor(
              obsSample,
              obsSample.xPct + obsSample.halfWidthPct * item.lateralOffsetFactor,
              0.85
            );
            const fp = computeObstacleFootprint(
              obsSample,
              item.visualType,
              cam.worldWidthPx,
              cam.worldHeightPx,
              0
            );
            const isJumped = item.nodeIndex !== null && jumpedObstacleNodes.includes(item.nodeIndex);
            return (
              <div
                key={item.id}
                data-l1-obstacle={item.id}
                data-obstacle-jumped={isJumped ? 'true' : 'false'}
                className="absolute pointer-events-none"
                style={{
                  left: `${obsX}%`,
                  bottom: `${obsSample.bottomPct}%`,
                  transform: `translateX(-50%) scale(${obsSample.scale}) rotate(${fp.angleDeg}deg)`,
                  transformOrigin: 'bottom center',
                  zIndex: obsSample.bottomPct <= heroCurBottom ? 23 : 15,
                }}
              >
                <InteractiveObstacleActor
                  visualType={item.visualType}
                  choreo={null}
                  widthPx={fp.widthPx}
                  heightPx={fp.heightPx}
                  locationIndex={0}
                />
              </div>
            );
          });
        })()}

        {/* Previously crossed obstacle left intact behind hero upon resuming JOURNEY (Levels 2-4) */}
        {locationIndex !== 0 && scene === 'JOURNEY' && clearedObstacleBehind && behindRaw.sectionIndex === activeSection.sectionIndex && (() => {
          const behindFootprint = computeObstacleFootprint(
            behindRaw,
            clearedObstacleBehind.visualType,
            cam.worldWidthPx,
            cam.worldHeightPx,
            locationIndex
          );
          return (
          <div
            className="absolute pointer-events-none"
            style={{
              left: `${behindX}%`,
              bottom: `${behindRaw.bottomPct}%`,
              transform: `translateX(-50%) scale(${behindRaw.scale}) rotate(${behindFootprint.angleDeg}deg)`,
              transformOrigin: 'bottom center',
              zIndex: behindRaw.bottomPct <= heroCurBottom ? 23 : 14,
            }}
          >
            <InteractiveObstacleActor
              visualType={clearedObstacleBehind.visualType}
              choreo={null}
              widthPx={behindFootprint.widthPx}
              heightPx={behindFootprint.heightPx}
              locationIndex={locationIndex}
            />
          </div>
          );
        })()}

        {/* Obstacle on path (Levels 2-4, or active OBSTACLE choreography in Level 1) */}
        {(scene === 'OBSTACLE' && activeObstacleVisual) ||
        (locationIndex !== 0 && isNaturalObstacleVisible && isAheadInSameSection && upcomingNode?.type === 'obstacle') ? (
          <div
            data-obstacle-stage={obstacleVis.stage}
            className="absolute pointer-events-none"
            style={{
              left: `${layout.targetX}%`,
              bottom: `${layout.targetBottom}%`,
              transform: `translateX(-50%) scale(${layout.targetScale}) rotate(${obstacleFootprint.angleDeg}deg)`,
              transformOrigin: 'bottom center',
              filter:
                obstacleVis.atmosphericMistRatio > 0.02
                  ? `brightness(${(1 - obstacleVis.atmosphericMistRatio * 0.35).toFixed(2)}) saturate(${(
                      1 -
                      obstacleVis.atmosphericMistRatio * 0.45
                    ).toFixed(2)})`
                  : undefined,
              zIndex: obstacleVis.stage === 'distant' ? 12 : 16,
            }}
          >
            <InteractiveObstacleActor
              visualType={currentObstacleVisual}
              choreo={scene === 'OBSTACLE' ? obstacleChoreo : null}
              widthPx={obstacleFootprint.widthPx}
              heightPx={obstacleFootprint.heightPx}
              locationIndex={locationIndex}
            />
          </div>
        ) : null}

        {/* Single Clearly Identifiable Hiding Cover Object Anchored on Trail Shoulder */}
        {isCinematicHiding && hidingChoreo && hidingPlacement && (
          <div
            data-hiding-cover="single"
            className="absolute pointer-events-none"
            style={{
              left: `${coverX}%`,
              bottom: `${coverBottom}%`,
              width: `${coverBoxW}px`,
              height: `${coverBoxH}px`,
              transform: `translateX(-50%) scale(${Math.max(0.72, hidingPlacement.coverScale * 1.06)})`,
              transformOrigin: 'bottom center',
              zIndex: 22,
            }}
          >
            <HidingCoverArt
              coverType={hidingChoreo.coverType}
              locationIndex={locationIndex}
              className="w-full h-full"
            />
          </div>
        )}

        {/* Upcoming, Encounter, or Actively Searching Enemy */}
        {isCinematicHiding && hidingChoreo ? (
          hidingChoreo.enemyVisible ? (
            <div
              className="absolute pointer-events-none"
              style={{
                left: `${hidingEnemyX}%`,
                bottom: `${hidingEnemyBottom}%`,
                transform: `translate3d(0, ${-hidingChoreo.enemyJumpPx}px, 0) translateX(-50%) scale(${
                  Math.max(0.65, layout.heroScale * hidingChoreo.enemyScaleBoost)
                })`,
                transformOrigin: 'bottom center',
                zIndex: 24,
              }}
            >
              <div style={{ width: `${heroBoxPx}px`, height: `${heroBoxPx}px` }}>
                <EnemyArt
                  visualType={activeEnemyVisual ?? 'stalker'}
                  facing={hidingChoreo.enemyFacing}
                  stridePhase={hidingChoreo.enemyStridePhase}
                  leanDeg={hidingChoreo.enemyLeanDeg}
                  headYawDeg={hidingChoreo.enemyHeadYawDeg}
                  alertState={hidingChoreo.enemyAlertState}
                  disableCssAnim={true}
                  className="w-full h-full"
                />
              </div>
            </div>
          ) : null
        ) : scene === 'ENCOUNTER' && activeEnemyVisual ? (
          (() => {
            const ent = enemyEntranceChoreo;
            const ex = ent ? clampWorldX(layout.targetX + ent.offsetX) : layout.targetX;
            const eb = ent
              ? clampWorldBottom(layout.targetBottom + ent.offsetBottom)
              : layout.targetBottom;
            const eScale = ent ? layout.targetScale * ent.scale : layout.targetScale;
            const eJump = ent ? ent.jumpPx : 0;
            const eOpacity = ent ? ent.opacity : 1;
            const isAirborne = Boolean(ent && ent.offsetBottom > 0.5);
            const groundShadowScale = ent
              ? Math.max(0.35, 1 - ent.offsetBottom / 40) * layout.targetScale
              : layout.targetScale;
            const groundShadowOpacity = ent
              ? Math.max(0.18, 0.55 - ent.offsetBottom / 65) * eOpacity
              : 0.45;

            return (
              <>
                {isAirborne && (
                  <div
                    aria-hidden="true"
                    className="absolute pointer-events-none rounded-full bg-black/55 blur-[4px]"
                    style={{
                      left: `${ex}%`,
                      bottom: `${layout.targetBottom}%`,
                      width: `${Math.round(heroBoxPx * 0.72)}px`,
                      height: '12px',
                      opacity: groundShadowOpacity,
                      transform: `translateX(-50%) scale(${groundShadowScale.toFixed(3)})`,
                      transformOrigin: 'center',
                      zIndex: 15,
                    }}
                  />
                )}
                <div
                  className="absolute pointer-events-none"
                  style={{
                    left: `${ex}%`,
                    bottom: `${eb}%`,
                    opacity: eOpacity,
                    transform: `translate3d(0, ${-eJump}px, 0) translateX(-50%) scale(${eScale})`,
                    transformOrigin: 'bottom center',
                    zIndex: 16,
                  }}
                >
                  <div style={{ width: `${heroBoxPx}px`, height: `${heroBoxPx}px` }}>
                    <EnemyArt
                      visualType={activeEnemyVisual}
                      facing={ent?.facing ?? 'left'}
                      stridePhase={ent?.stridePhase ?? 0}
                      leanDeg={ent?.leanDeg ?? 0}
                      disableCssAnim={Boolean(ent && !ent.settled)}
                      entranceFrame={ent ?? undefined}
                      hideShadow={isAirborne}
                      className="w-full h-full"
                    />
                  </div>
                </div>
              </>
            );
          })()
        ) : null}

        {scene === 'RESTING' && (
          <div
            className="absolute pointer-events-none"
            style={{
              left: `${campPlacement ? campPlacement.campX : layout.targetX}%`,
              bottom: `${campPlacement ? campPlacement.campBottom : layout.targetBottom}%`,
              transform: `translateX(-50%) scale(${
                campPlacement ? campPlacement.campScale : layout.targetScale
              })`,
              transformOrigin: 'bottom center',
              zIndex: 15,
            }}
          >
            <div
              style={{
                width: `${campWidthPx}px`,
                height: `${campHeightPx}px`,
              }}
            >
              <CampfireCampsiteArt
                stowedWeapon={restingWeapon}
                weaponStowedAtChair={campfireChoreo?.weaponStowedAtChair ?? false}
                windAngleDeg={atmosphere?.windAngleDeg ?? 6}
                nightRatio={atmosphere?.nightRatio ?? 0.2}
                rainIntensity={atmosphere?.rainIntensity ?? 0}
                className="w-full h-full"
              />
            </div>
          </div>
        )}

        {(scene === 'CHEST_DISCOVERY' || chestOpeningChoreo !== null) && (
          <div
            className="absolute pointer-events-none"
            style={{
              left: `${layout.targetX}%`,
              bottom: `${layout.targetBottom}%`,
              transform: `translateX(-50%) scale(${layout.targetScale})`,
              transformOrigin: 'bottom center',
              zIndex: 23,
            }}
          >
            <div style={{ width: `${propBoxPx}px`, height: `${propBoxPx}px` }}>
              <AnimatedOpeningChestArt
                choreo={chestOpeningChoreo}
                rewardWeapon={chestRewardWeapon}
                className="w-full h-full"
              />
            </div>

            {chestOpeningChoreo?.showRewardBanner && chestRewardWeapon && (
              <div className="mt-1 text-center whitespace-nowrap">
                <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#101815]/90 border border-amber-400/50 text-[11px] font-display font-bold text-amber-200 shadow-md">
                  {chestRewardWeapon.name} · +{chestRewardWeapon.power} Power
                </span>
              </div>
            )}
          </div>
        )}

        {/* Arrow or Magic Bolt Projectile when striking an obstacle from range */}
        {showObstacleProjectile && (
          <div
            aria-hidden="true"
            className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${boltX}%`,
              bottom: `${boltBottom}%`,
              zIndex: 29,
            }}
          >
            {isArrowProjectile ? (
              <svg viewBox="0 0 56 18" className="w-12 h-4 drop-shadow-md">
                <line x1="2" y1="9" x2="44" y2="9" stroke="#FEF3C7" strokeWidth="2.8" strokeLinecap="round" />
                <polygon points="54,9 40,3 43,9 40,15" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1" />
              </svg>
            ) : (
              <div className="w-6 h-6 rounded-full bg-cyan-300 shadow-[0_0_16px_rgba(56,189,248,0.95)] border-2 border-white" />
            )}
          </div>
        )}

        {/* Hero Character anchored strictly on the path surface */}
        <div
          className="absolute pointer-events-none"
          style={{
            left: `${heroCurX}%`,
            bottom: `${heroCurBottom}%`,
            width: `${heroBoxPx}px`,
            height: `${heroBoxPx}px`,
            transform: `translateX(-50%) scale(${heroCurScale})`,
            transformOrigin: 'bottom center',
            zIndex: heroZIndex,
          }}
        >
          <div
            aria-hidden="true"
            className="absolute -bottom-1 left-1/2 w-[72%] h-3 rounded-full bg-black/50 blur-[3px] pointer-events-none"
            style={{
              transform: `translateX(-50%) scale(${shadowScale})`,
            }}
          />

          <div
            className="w-full h-full"
            style={{
              transform: `translate3d(0, ${-totalLiftPx}px, 0) scaleY(${crouchScaleY}) rotate(${heroBodyTilt.toFixed(
                2
              )}deg)`,
              transformOrigin: 'bottom center',
            }}
          >
            <CharacterArt
              characterId={characterId}
              stage={scene === 'JOURNEY_COMPLETE' ? 5 : stage}
              equippedWeaponId={equippedWeaponId}
              pose={effectiveCharacterPose}
              pace={pace}
              facing={heroFacing}
              mood={
                isCinematicHiding
                  ? hidingChoreo!.heroMood
                  : obstacleChoreo?.mood ??
                    (isOutOfStamina && scene === 'JOURNEY' ? 'exhausted' : 'idle')
              }
              invisible={invisible}
              stridePhase={effectiveStridePhase}
              walkCycleRad={isActiveWalk ? walkCycleRad : undefined}
              walkAmplitude={isActiveWalk ? walkAmplitude : undefined}
              kneeBend={kneeBend}
              armSpread={armSpread}
              weaponAngleDelta={
                isCinematicRest
                  ? campfireChoreo!.weaponAngleDelta
                  : obstacleChoreo?.weaponAngleDelta ?? 0
              }
              swingArcProgress={obstacleChoreo?.swingArcProgress ?? 0}
              chargeGlow={obstacleChoreo?.chargeGlow ?? 0}
              attackStyle={obstacleChoreo?.attackStyle}
              bowDrawProgress={obstacleChoreo?.bowDrawProgress ?? 0}
              bowArrowNocked={obstacleChoreo?.bowArrowNocked ?? false}
              thrustOffsetPx={obstacleChoreo?.thrustOffsetPx ?? 0}
              twoHandGrip={obstacleChoreo?.twoHandGrip ?? false}
              castGatherProgress={obstacleChoreo?.castGatherProgress ?? 0}
              freeHandCastProgress={obstacleChoreo?.freeHandCastProgress ?? 0}
              showSlashArc={obstacleChoreo?.showSlashArc}
              hideEquippedWeapon={isCinematicRest ? !campfireChoreo!.weaponInHand : false}
              eyesClosed={isCinematicRest ? campfireChoreo!.eyesClosed : undefined}
              showSleepZzz={isCinematicRest ? campfireChoreo!.showSleepZzz : undefined}
              seatedRatio={isCinematicRest ? campfireChoreo!.seatedRatio : 0}
              reclineDeg={isCinematicRest ? campfireChoreo!.reclineDeg : 0}
              breathOffsetPx={isCinematicRest ? campfireChoreo!.breathOffsetPx : 0}
              armReachRatio={isCinematicRest ? campfireChoreo!.armReachRatio : 0}
              terrain={activeTerrain}
              disablePoseCss={
                isActiveWalk || obstacleChoreo !== null || isCinematicHiding || isCinematicRest
              }
              scenic={false}
              className="w-full h-full"
            />
          </div>
        </div>
      </div>

      {/* Screen-Space Falling Rain Curtain (consistent drop coverage across mobile & desktop) */}
      {atmosphere && atmosphere.rainIntensity > 0.03 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[26] pointer-events-none overflow-hidden"
        >
          <RainParticles
            intensity={atmosphere.rainIntensity}
            windAngleDeg={atmosphere.windAngleDeg}
            layer="foreground"
            rainColor={atmosphere.profile.rainColor}
            showCanopyDrips={locationIndex === 0}
          />
        </div>
      )}

      {/* Subtle foreground depth framing silhouette (1.12x parallax, edges only, sways with wind) */}
      <ForegroundDepthLayer
        theme={activeSection.foregroundTheme}
        panProgressX={cam.panProgressX}
        panProgressY={cam.panProgressY}
        windStrength={atmosphere?.windStrength ?? 0.25}
      />

      {/* Soft atmospheric veil pulse during section transition */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-25 pointer-events-none bg-gradient-to-b from-white/10 via-white/5 to-transparent transition-opacity duration-300"
        style={{ opacity: sectionVeilActive ? 0.45 : 0 }}
      />

      {/* Screen-pinned HUD overlay slot */}
      {children}
    </div>
  );
};
