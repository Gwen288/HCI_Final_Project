import {
  NORMAL_WEAPONS,
  RANDOMIZED_ENEMY_VARIANTS,
  SPECIAL_WEAPONS,
  assertWeaponHierarchy,
} from '../data/gameData';
import { TrailNode, TrailNodeType, WeaponDef } from '../types/game';
import {
  computeVariedLocationTrailCoordinates,
  getRegionSectionCounts,
} from './trailPathSystem';

type NodeSlotTag = 'O' | 'E1' | 'E2' | 'E3';

/**
 * Curated varied 8-node encounter templates (5 obstacles + 3 enemies ending at E3 Shrine Guardian).
 * Intentionally excludes the repetitive fixed O-O-E-O-O-E-O-E sequence so every realm/seed varies rhythmically.
 */
const ENCOUNTER_SEQUENCE_PATTERNS: ReadonlyArray<readonly NodeSlotTag[]> = [
  ['O', 'E1', 'O', 'O', 'O', 'E2', 'O', 'E3'],
  ['O', 'O', 'O', 'E1', 'O', 'E2', 'O', 'E3'],
  ['O', 'E1', 'O', 'E2', 'O', 'O', 'O', 'E3'],
  ['O', 'O', 'E1', 'O', 'E2', 'O', 'O', 'E3'],
  ['O', 'O', 'O', 'E1', 'O', 'O', 'E2', 'E3'],
  ['E1', 'O', 'O', 'O', 'E2', 'O', 'O', 'E3'],
  ['O', 'E1', 'E2', 'O', 'O', 'O', 'O', 'E3'],
  ['O', 'O', 'E1', 'E2', 'O', 'O', 'O', 'E3'],
];

/**
 * Deterministic 32-bit PRNG (Mulberry32) seeded per playthrough (`runSeed`).
 */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds the 8 trail nodes (5 obstacles + 3 enemies) for a location,
 * varying encounter rhythm/sequence across regions and seeds,
 * assigning calibrated non-overlapping geographical path coordinates,
 * randomizing enemy variants across available archetypes, and placing 2 Normal Weapons.
 */
export function buildLocationNodes(
  runSeed: number,
  locationIndex: 0 | 1 | 2 | 3,
  alreadyPlacedIds: Set<string> = new Set()
): TrailNode[] {
  assertWeaponHierarchy();
  const rng = createRng(runSeed ^ ((locationIndex + 1) * 2654435761));
  const tier = (locationIndex + 1) as 1 | 2 | 3 | 4;

  // Select a distinct encounter pattern per location for this runSeed
  const patternPermRng = createRng((runSeed ^ 0x517cc1b7) >>> 0);
  const patternPoolIndices = ENCOUNTER_SEQUENCE_PATTERNS.map((_, i) => i);
  for (let i = patternPoolIndices.length - 1; i > 0; i--) {
    const j = Math.floor(patternPermRng() * (i + 1));
    [patternPoolIndices[i], patternPoolIndices[j]] = [
      patternPoolIndices[j],
      patternPoolIndices[i],
    ];
  }
  let chosenPattern: readonly NodeSlotTag[];
  if (locationIndex === 0) {
    // Enforce exact 2-2-1 obstacle distribution across Level 1's 3 progressions (total = 5 obstacles)
    const [c0, c1, c2] = getRegionSectionCounts(runSeed, 0);
    const prog1Len = c0;
    const prog2Len = c1 + c2;
    const prog3Len = 8 - prog1Len - prog2Len;
    const markEnemies = (len: number, obsCount: number, isLastChunk: boolean): ('O' | 'E')[] => {
      const chunk: ('O' | 'E')[] = Array(len).fill('O');
      let enemiesNeeded = Math.max(0, len - obsCount);
      if (isLastChunk && enemiesNeeded > 0) {
        chunk[len - 1] = 'E';
        enemiesNeeded--;
      }
      while (enemiesNeeded > 0) {
        const idx = Math.floor(rng() * (isLastChunk ? Math.max(1, len - 1) : len));
        if (chunk[idx] === 'O') {
          chunk[idx] = 'E';
          enemiesNeeded--;
        }
      }
      return chunk;
    };
    const raw = [
      ...markEnemies(prog1Len, 2, false),
      ...markEnemies(prog2Len, 2, false),
      ...markEnemies(prog3Len, 1, true),
    ];
    // Guard against repetitive OOEOOEOE while keeping exact 2-2-1 counts & E3 last
    if (raw.join('') === 'OOEOOEOE') {
      const swapIdx = prog1Len + prog2Len - 1;
      if (swapIdx > prog1Len && raw[swapIdx] === 'E' && raw[swapIdx - 1] === 'O') {
        raw[swapIdx] = 'O';
        raw[swapIdx - 1] = 'E';
      }
    }
    let eNum = 1;
    chosenPattern = raw.map((ch) => (ch === 'O' ? 'O' : (`E${eNum++}` as NodeSlotTag)));
  } else {
    chosenPattern =
      ENCOUNTER_SEQUENCE_PATTERNS[patternPoolIndices[locationIndex % patternPoolIndices.length]];
  }

  // Shuffle the environment-appropriate enemy archetype pool
  const enemyRng = createRng((runSeed ^ ((locationIndex + 1) * 1597334677)) >>> 0);
  const suitedPool = RANDOMIZED_ENEMY_VARIANTS.filter((v) =>
    v.suitedLocations.includes(locationIndex)
  );
  const variantPool = [...(suitedPool.length > 0 ? suitedPool : RANDOMIZED_ENEMY_VARIANTS)];
  for (let i = variantPool.length - 1; i > 0; i--) {
    const j = Math.floor(enemyRng() * (i + 1));
    [variantPool[i], variantPool[j]] = [variantPool[j], variantPool[i]];
  }

  let nextObstacleSlot = 0;
  const enemyNodeIndices: number[] = [];
  const rawMeta: Array<{ type: TrailNodeType; enemySlot?: 1 | 2 | 3 }> = [];

  const baseNodes: TrailNode[] = chosenPattern.map((tag, nodeIndex) => {
    if (tag === 'O') {
      const obstacleSlot = nextObstacleSlot++;
      rawMeta.push({ type: 'obstacle' });
      return {
        nodeIndex,
        type: 'obstacle',
        obstacleSlot,
        droppedWeaponId: null,
      };
    }
    const enemySlot = (tag === 'E1' ? 1 : tag === 'E2' ? 2 : 3) as 1 | 2 | 3;
    enemyNodeIndices.push(nodeIndex);
    rawMeta.push({ type: 'enemy', enemySlot });
    return {
      nodeIndex,
      type: 'enemy',
      enemySlot,
      droppedWeaponId: null,
    };
  });

  // Compute varied, non-overlapping geographical path coordinates for this realm's sequence
  const placements = computeVariedLocationTrailCoordinates(
    runSeed,
    locationIndex,
    rawMeta
  );
  for (let i = 0; i < baseNodes.length; i++) {
    const p = placements[i];
    if (p) {
      baseNodes[i].startT = p.startT;
      baseNodes[i].stopT = p.stopT;
      baseNodes[i].targetT = p.targetT;
      baseNodes[i].landingT = p.landingT;
      baseNodes[i].rhythmKind = p.rhythmKind;
    }
  }

  enemyNodeIndices.forEach((nodeIdx, idx) => {
    const variant = variantPool[idx % variantPool.length];
    baseNodes[nodeIdx] = {
      ...baseNodes[nodeIdx],
      enemyVisualType: variant.visualType,
      enemyVariantName: variant.namesByLocation[locationIndex],
      enemyVariantClass: variant.enemyClass,
      enemyVariantLore: variant.lore,
    };
  });

  // Choose 2 distinct eligible drop slots excluding final nodeIndex 7 (climax Guardian)
  const eligibleSlots = baseNodes
    .filter((n) => n.nodeIndex < 7)
    .map((n) => n.nodeIndex);
  for (let i = eligibleSlots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [eligibleSlots[i], eligibleSlots[j]] = [eligibleSlots[j], eligibleSlots[i]];
  }
  const chosenNodeIndices = [eligibleSlots[0], eligibleSlots[1]];

  const unplacedAll = NORMAL_WEAPONS.filter((w) => !alreadyPlacedIds.has(w.id));
  const tierMatches = NORMAL_WEAPONS.filter(
    (w) => w.tier >= Math.max(1, tier - 1) && w.tier <= Math.min(4, tier + 1)
  );
  const pool =
    unplacedAll.length >= 2
      ? unplacedAll
      : tierMatches.length >= 2
      ? tierMatches
      : NORMAL_WEAPONS;

  const poolCopy = [...pool];
  for (let i = poolCopy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [poolCopy[i], poolCopy[j]] = [poolCopy[j], poolCopy[i]];
  }

  chosenNodeIndices.forEach((nodeIdx, pickIdx) => {
    const picked = poolCopy[pickIdx % poolCopy.length];
    if (picked) {
      baseNodes[nodeIdx].droppedWeaponId = picked.id;
      alreadyPlacedIds.add(picked.id);
    }
  });

  return baseNodes;
}

/**
 * Selects a Special Weapon from the 3-item special pool according to chest tier
 * and unowned priority, ensuring early chests yield lower Power than late chests.
 */
export function rollSpecialWeaponForChest(
  runSeed: number,
  tier: 1 | 2 | 3 | 4,
  ownedWeaponIds: string[]
): WeaponDef {
  assertWeaponHierarchy();
  const rng = createRng(runSeed ^ (tier * 97531) ^ (ownedWeaponIds.length * 1337));

  const maxTierAllowed = tier === 1 ? 2 : tier === 2 ? 3 : 4;
  const eligible = SPECIAL_WEAPONS.filter((w) => w.tier <= maxTierAllowed);
  const unownedEligible = eligible.filter((w) => !ownedWeaponIds.includes(w.id));
  const unownedAny = SPECIAL_WEAPONS.filter((w) => !ownedWeaponIds.includes(w.id));

  const pool =
    unownedEligible.length > 0
      ? unownedEligible
      : unownedAny.length > 0
      ? unownedAny
      : eligible;

  // For Tier 1, weight toward the lowest-Power unowned special weapon
  if (tier === 1) {
    const sorted = [...pool].sort((a, b) => a.power - b.power);
    return sorted[0];
  }

  const index = Math.floor(rng() * pool.length);
  return pool[index];
}
