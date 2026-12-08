import {
  CharacterDef,
  CharacterId,
  LocationDef,
  WeaponDef,
  XpMatrixRow,
} from '../types/game';

export const GAME_CONSTANTS = {
  STATE_VERSION: 1,
  STORAGE_KEY: 'trailbound_save_v1',
  STEPS_PER_ENERGY_CELL: 100,
  STEPS_PER_XP: 50,
  MAX_ENERGY_CELLS: 20,
  STARTING_LEVEL: 1 as const,
  STARTING_POWER: 3,
  STARTING_SPEED: 3,
  STAMINA_CAPACITY: 100,
  STARTING_ENERGY_CELLS: 0,
  STARTING_XP: 0,
  POWER_PER_LEVEL_UP: 3,
  SPEED_PER_LEVEL_UP: 3,
  DEFEAT_POWER_LOSS_RATIO: 0.01, // 1% of current Power
  OBSTACLES_PER_LEVEL: 5,
  OBSTACLE_XP: 4,
  ENEMIES_PER_LEVEL: 3,
  ENEMY_XP_BY_SLOT: { 1: 5, 2: 10, 3: 25 } as const,
  CHEST_UNLOCK_COST: 4,
  STAMINA_PER_CELL: 50,
  BASE_TRAIL_STAMINA_COST: 18,
  STAMINA_LEVEL_REDUCTION_PER_LEVEL: 0.12, // Lv1:100%, Lv2:88%, Lv3:76%, Lv4:64%, Lv5:52%
  TIME_REST_STAMINA_PER_SEC: 5, // +5 stamina/sec (20s full 0->100)
  SAFE_HIDING_DURATION_SEC: 60,
  MIN_HIDING_CONCEALMENT_SEC: 15,
  HIDING_ENERGY_INTERVAL_SEC: 20, // +1 Energy Cell every 20s (max 3 Cells in 60s)
} as const;

export const XP_MATRIX: readonly XpMatrixRow[] = [
  {
    fromLevel: 1,
    toLevel: 2,
    totalXpRequired: 100,
    stepXpTarget: 40,
    requiredSteps: 2000,
    obstacleXpTarget: 20,
    obstaclesRequired: 5,
    enemyXpTarget: 40,
    enemiesRequired: 3,
  },
  {
    fromLevel: 2,
    toLevel: 3,
    totalXpRequired: 200,
    stepXpTarget: 140,
    requiredSteps: 7000,
    obstacleXpTarget: 20,
    obstaclesRequired: 5,
    enemyXpTarget: 40,
    enemiesRequired: 3,
  },
  {
    fromLevel: 3,
    toLevel: 4,
    totalXpRequired: 300,
    stepXpTarget: 240,
    requiredSteps: 12000,
    obstacleXpTarget: 20,
    obstaclesRequired: 5,
    enemyXpTarget: 40,
    enemiesRequired: 3,
  },
  {
    fromLevel: 4,
    toLevel: 5,
    totalXpRequired: 400,
    stepXpTarget: 340,
    requiredSteps: 17000,
    obstacleXpTarget: 20,
    obstaclesRequired: 5,
    enemyXpTarget: 40,
    enemiesRequired: 3,
  },
];

export function getXpRequirementForLevel(level: number): number {
  const row = XP_MATRIX.find((r) => r.fromLevel === level);
  return row ? row.totalXpRequired : 400;
}

export const STORY_INTRO_BEATS = [
  {
    title: 'The Fracture of the Four Lanterns',
    body: 'For centuries, the Waystone Network linked the four wild realms of Aethelgard in unbroken light. When the Great Stillness fell, the lanterns darkened and ancient beasts reclaimed the roads.',
  },
  {
    title: 'Footsteps as Living Resonance',
    body: 'You are a Trailbound Walker. Every real-world step you take charges kinetic Energy Cells inside your Waystone belt—fuel for combat, resting fires, and sealed relic chests.',
  },
  {
    title: 'Four Realms, Four Evolutions',
    body: 'Journey from Whispering Mossvale to Starfall Summit. Overcome natural barriers, best the realm guardians, unlock mythic arms, and awaken all four stages of your hero.',
  },
];

export const KAELEN_STAGE_IMAGES: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: '/assets/aistudio/level_1_aee1ad32.png',
  2: '/assets/aistudio/level_2_08a04f6d.png',
  3: '/assets/aistudio/level_3_766f7c80.png',
  4: '/assets/aistudio/level_4_c7eb267a.png',
  5: '/assets/aistudio/level_5_f9d643fe.png',
};

export const LYRA_STAGE_IMAGES: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: '/assets/characters/flame/level_1.png',
  2: '/assets/characters/flame/level_2.png',
  3: '/assets/characters/flame/level_3.png',
  4: '/assets/characters/flame/level_4.png',
  5: '/assets/characters/flame/level_5.png',
};

export const ORIN_STAGE_IMAGES: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: '/assets/characters/frost/level_1.png',
  2: '/assets/characters/frost/level_2.png',
  3: '/assets/characters/frost/level_3.png',
  4: '/assets/characters/frost/level_4.png',
  5: '/assets/characters/frost/level_5.png',
};

export const CHARACTER_STAGE_IMAGES: Record<CharacterId, Record<1 | 2 | 3 | 4 | 5, string>> = {
  kaelen: KAELEN_STAGE_IMAGES,
  lyra: LYRA_STAGE_IMAGES,
  orin: ORIN_STAGE_IMAGES,
};

export const ENEMY_SPRITE_IMAGES = {
  mushroom: '/assets/aistudio/Angry_Chibi_Mushroom_Creature_57b41b0e.png',
  wolf: '/assets/aistudio/Magenta_Shadow_Dire_Wolf_cb39920f.png',
  guardian: '/assets/aistudio/Vine-Covered_Stone_Guardian_e8f9546f.png',
  owl: '/assets/aistudio/owl_fe8a5740.png',
  spider: '/assets/enemies/rune_spider.png',
  vine_plant: '/assets/enemies/carnivorous_vine_plant.png',
  rune_beast: '/assets/enemies/crimson_rune_beast.png',
  crystal_scorpion: '/assets/enemies/crystal_scorpion.png',
  fiery_boar: '/assets/enemies/fiery_mane_boar.png',
  flame_drake: '/assets/enemies/flame_spined_drake.png',
  hooded_wraith: '/assets/enemies/hooded_wraith.png',
  swamp_horror: '/assets/enemies/swampwood_horror.png',
  lavender_stag: '/assets/enemies/lavender_stag_spirit.png',
  serpent_dragon: '/assets/enemies/serpent_dragon.png',
} as const;

export type EnemySpriteKey = keyof typeof ENEMY_SPRITE_IMAGES;

export interface RandomizedEnemyVariant {
  spriteKey: EnemySpriteKey;
  visualType: string;
  namesByLocation: [string, string, string, string];
  enemyClass: string;
  lore: string;
  suitedLocations: readonly (0 | 1 | 2 | 3)[];
}

export const RANDOMIZED_ENEMY_VARIANTS: readonly RandomizedEnemyVariant[] = [
  {
    spriteKey: 'owl',
    visualType: 'owl',
    namesByLocation: ['Canopy Owlin', 'Hollow Starowl', 'Sunwing Owl', 'Celestial Owlbear'],
    enemyClass: 'Leaf-Plumed Sentinel',
    lore: 'Sharp-eyed woodland owl armored in vibrant forest plumage and a glowing amber crest.',
    suitedLocations: [0, 1, 2, 3],
  },
  {
    spriteKey: 'mushroom',
    visualType: 'mushroom',
    namesByLocation: ['Sporecap Prowler', 'Gloomcap Wisp', 'Dune Myconid', 'Frostcap Fiend'],
    enemyClass: 'Spore Stalker',
    lore: 'Fierce fungal fiend surging forward with volatile spore bursts.',
    suitedLocations: [0, 1, 2, 3],
  },
  {
    spriteKey: 'wolf',
    visualType: 'wolf',
    namesByLocation: ['Bramble Dire Wolf', 'Mire Shadow Wolf', 'Ridge Fang Hound', 'Astral Void Hound'],
    enemyClass: 'Shadow Prowler',
    lore: 'Swift crimson-eyed wolf hunting travelers across broken Waystone trails.',
    suitedLocations: [0, 1, 2, 3],
  },
  {
    spriteKey: 'guardian',
    visualType: 'guardian',
    namesByLocation: ['Elder Barkback', 'Mossstone Warden', 'Obsidian Sentinel', 'Aether Sovereign'],
    enemyClass: 'Stone Colossus',
    lore: 'Ancient rune-carved monolith sentinel that tests every Walker before the shrine.',
    suitedLocations: [0, 1, 2, 3],
  },
  {
    spriteKey: 'vine_plant',
    visualType: 'vine_plant',
    namesByLocation: ['Briar Maw Trap', 'Cavern Snapvine', 'Sunbaked Mawroot', 'Frostvine Devourer'],
    enemyClass: 'Carnivorous Flora',
    lore: 'Coiled predatory vine-bloom snapping its thorny jaws across overgrown forest trails.',
    suitedLocations: [0],
  },
  {
    spriteKey: 'fiery_boar',
    visualType: 'fiery_boar',
    namesByLocation: ['Ember-Crest Boar', 'Mire Tusk Charger', 'Cinderback Tusker', 'Highland Flameboar'],
    enemyClass: 'Tusked Charger',
    lore: 'Rune-branded wild boar with a blazing crimson mane and heavy bone tusks.',
    suitedLocations: [0, 2],
  },
  {
    spriteKey: 'swamp_horror',
    visualType: 'swamp_horror',
    namesByLocation: ['Mossbark Stalker', 'Gloomroot Horror', 'Blightwood Fiend', 'Mistwood Lurker'],
    enemyClass: 'Luminescent Treant',
    lore: 'Timber-limbed woodland horror glowing with eerie chartreuse moss and fungal spores.',
    suitedLocations: [0, 1],
  },
  {
    spriteKey: 'lavender_stag',
    visualType: 'lavender_stag',
    namesByLocation: ['Mistveil Stag', 'Crystalhart Spirit', 'Duskglade Stag', 'Starlit Aether Stag'],
    enemyClass: 'Spectral Cervid',
    lore: 'Graceful spirit stag crowned in luminous lavender antlers and flowing mist.',
    suitedLocations: [0, 3],
  },
  {
    spriteKey: 'spider',
    visualType: 'spider',
    namesByLocation: ['Thicket Rune Spider', 'Cavern Rune Weaver', 'Obsidian Rune Arachnid', 'Summit Fang Weaver'],
    enemyClass: 'Armored Arachnid',
    lore: 'Chitin-plated arachnid etched with glowing crimson runes and razor mandibles.',
    suitedLocations: [1, 2],
  },
  {
    spriteKey: 'crystal_scorpion',
    visualType: 'crystal_scorpion',
    namesByLocation: ['Moss Crystal Crawler', 'Amethyst Shard Scorpion', 'Sandstone Crystal Tail', 'Glacier Shard Stinger'],
    enemyClass: 'Crystal Carapace',
    lore: 'Cavern scorpion armored in dark mineral plates and glowing violet crystal claws.',
    suitedLocations: [1],
  },
  {
    spriteKey: 'hooded_wraith',
    visualType: 'hooded_wraith',
    namesByLocation: ['Hollow Shade', 'Gloomwater Wraith', 'Ashen Veil Specter', 'Starfall Phantom'],
    enemyClass: 'Spectral Haunt',
    lore: 'Tattered violet-cloaked phantom drifting silently above mist-shrouded trails.',
    suitedLocations: [1, 3],
  },
  {
    spriteKey: 'flame_drake',
    visualType: 'flame_drake',
    namesByLocation: ['Canopy Wyvern', 'Hollow Ashdrake', 'Ember-Spined Drake', 'Skycrest Flamewing'],
    enemyClass: 'Winged Drake',
    lore: 'Horned winged drake descending from high cliffs with blazing amber spines.',
    suitedLocations: [2, 3],
  },
  {
    spriteKey: 'serpent_dragon',
    visualType: 'serpent_dragon',
    namesByLocation: ['Moss Coil Wyrm', 'Gloomscale Serpent', 'Sunset Ridge Wyrm', 'Astral Scale Serpent'],
    enemyClass: 'Crested Wyrm',
    lore: 'Gold-crested violet serpent dragon coiling fiercely across ancient stoneways.',
    suitedLocations: [2, 3],
  },
  {
    spriteKey: 'rune_beast',
    visualType: 'rune_beast',
    namesByLocation: ['Bramblehorn Beast', 'Cavern Fanghorn', 'Crimson Rune Stalker', 'Peak Antlered Fiend'],
    enemyClass: 'Horned Predator',
    lore: 'Armored crimson-antlered predator marked with blazing sigils and jagged claws.',
    suitedLocations: [2, 3],
  },
];

export function resolveEnemySpriteKey(visualType: string): EnemySpriteKey {
  if (visualType in ENEMY_SPRITE_IMAGES) {
    return visualType as EnemySpriteKey;
  }
  if (
    visualType === 'owl' ||
    visualType === 'owlin' ||
    visualType === 'starowl' ||
    visualType === 'roc'
  ) {
    return 'owl';
  }
  if (
    visualType === 'treant' ||
    visualType === 'hydra' ||
    visualType === 'golem' ||
    visualType === 'sovereign' ||
    visualType === 'guardian'
  ) {
    return 'guardian';
  }
  if (
    visualType === 'boar' ||
    visualType === 'crab' ||
    visualType === 'hound' ||
    visualType === 'wolf'
  ) {
    return 'wolf';
  }
  return 'mushroom';
}

export const UI_ICON_IMAGES = {
  energy: '/assets/aistudio/Glowing_Forest_Energy_Badge_ed40ad77.png',
  xp: '/assets/aistudio/Golden_XP_Crystal_Emblem-1_2b95ae1f.png',
} as const;

export const OBSTACLE_SPRITE_IMAGES = {
  log: '/assets/aistudio/Mossy_Fallen_Log_with_Lush_Greenery_1b4f0ac9.png',
  rock: '/assets/aistudio/Mossy_Rock_Barrier_with_Wildflowers_8a7322f1.png',
  vine: '/assets/aistudio/Thorny_Crystal_Vine_Barrier_fe7abe47.png',
} as const;

export const CRYSTAL_OBSTACLE_SPRITE_IMAGES = {
  log: '/assets/crystal/crystal_fallen_formation.jpg',
  rock: '/assets/crystal/crystal_boulder_cluster.jpg',
  vine: '/assets/crystal/crystal_spire_barrier.jpg',
} as const;

export const CHEST_SPRITE_IMAGES = {
  locked: '/assets/aistudio/Enchanted_Moss-Covered_Treasure_Chest_15a1844e.png',
  unlocked: '/assets/aistudio/Golden-Banded_Forest_Treasure_Chest_2ebc09bf.png',
} as const;

export const STATUS_ICON_IMAGES = {
  hiding: '/assets/aistudio/Pixel-Art_Forest_Spirit_Icon-3_c494b1c0.png',
  sleeping: '/assets/aistudio/Sleeping_Woodland_Deer_Campfire_Icon_20a271a3.png',
} as const;

export const HIDING_COVER_IMAGES = {
  boulder: OBSTACLE_SPRITE_IMAGES.rock,
  cavern_outcrop: '/src/assets/images/hiding_cavern_crystal_outcrop_1795952518312.jpg',
  sandstone_ruin: '/src/assets/images/hiding_sandstone_ruin_wall_1795952518270.jpg',
  celestial_ruin: '/src/assets/images/hiding_celestial_stone_wall_1795952518692.jpg',
} as const;

export const CAMP_PROP_IMAGES = {
  chair: '/src/assets/images/resting_woodland_chair_1795952519745.jpg',
  campfire: '/src/assets/images/resting_stone_campfire_1795952519674.jpg',
} as const;

export interface TrailWaypoint {
  xPct: number;
  bottomPct: number;
  scale: number;
}

export interface LocationTrailGeometry {
  waypoints: TrailWaypoint[];
  battleCenterPct: number;
  encounterHero: TrailWaypoint;
  encounterTarget: TrailWaypoint;
}

export const TRAIL_PATHS: Record<0 | 1 | 2 | 3, LocationTrailGeometry> = {
  // 0: Enchanted Forest Crystal Path — winds from bottom-right-center curving up-left into woods
  0: {
    waypoints: [
      { xPct: 58, bottomPct: 3, scale: 1.0 },
      { xPct: 56, bottomPct: 11, scale: 0.91 },
      { xPct: 48, bottomPct: 20, scale: 0.82 },
      { xPct: 40, bottomPct: 28, scale: 0.72 },
    ],
    battleCenterPct: 52,
    encounterHero: { xPct: 36, bottomPct: 5, scale: 0.96 },
    encounterTarget: { xPct: 65, bottomPct: 11, scale: 0.9 },
  },
  // 1: Crystal Hollow Stream — stone walkway along right bank curving left then right around bend
  1: {
    waypoints: [
      { xPct: 65, bottomPct: 3, scale: 1.0 },
      { xPct: 62, bottomPct: 11, scale: 0.92 },
      { xPct: 55, bottomPct: 19, scale: 0.83 },
      { xPct: 60, bottomPct: 26, scale: 0.74 },
    ],
    battleCenterPct: 58,
    encounterHero: { xPct: 42, bottomPct: 5, scale: 0.96 },
    encounterTarget: { xPct: 70, bottomPct: 11, scale: 0.9 },
  },
  // 2: Sunset Ruins — broad foreground plaza curving up-right past steps toward stone aqueduct
  2: {
    waypoints: [
      { xPct: 44, bottomPct: 3, scale: 1.0 },
      { xPct: 51, bottomPct: 10, scale: 0.92 },
      { xPct: 58, bottomPct: 18, scale: 0.84 },
      { xPct: 64, bottomPct: 24, scale: 0.75 },
    ],
    battleCenterPct: 52,
    encounterHero: { xPct: 36, bottomPct: 5, scale: 0.96 },
    encounterTarget: { xPct: 65, bottomPct: 11, scale: 0.9 },
  },
  // 3: Celestial Ruins — lower-left cobblestone cliff path curving up-right to the overlook
  3: {
    waypoints: [
      { xPct: 15, bottomPct: 3, scale: 1.0 },
      { xPct: 26, bottomPct: 10, scale: 0.92 },
      { xPct: 37, bottomPct: 17, scale: 0.84 },
      { xPct: 46, bottomPct: 22, scale: 0.76 },
    ],
    battleCenterPct: 36,
    encounterHero: { xPct: 20, bottomPct: 4, scale: 0.97 },
    encounterTarget: { xPct: 46, bottomPct: 13, scale: 0.88 },
  },
};

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

export function sampleTrailPath(
  locationIndex: 0 | 1 | 2 | 3,
  progress: number
): TrailWaypoint & { facing: 'right' | 'left' } {
  const pts = TRAIL_PATHS[locationIndex].waypoints;
  const clamped = Math.max(0, Math.min(1, progress));
  const segCount = pts.length - 1;
  const scaled = clamped * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;

  const p0 = pts[Math.max(0, idx - 1)];
  const p1 = pts[idx];
  const p2 = pts[Math.min(segCount, idx + 1)];
  const p3 = pts[Math.min(segCount, idx + 2)];

  const xPct = catmullRom(p0.xPct, p1.xPct, p2.xPct, p3.xPct, localT);
  const bottomPct = catmullRom(p0.bottomPct, p1.bottomPct, p2.bottomPct, p3.bottomPct, localT);
  const scale = catmullRom(p0.scale, p1.scale, p2.scale, p3.scale, localT);

  const lookT = Math.min(1, clamped + 0.04);
  const lookScaled = lookT * segCount;
  const lookIdx = Math.min(segCount - 1, Math.floor(lookScaled));
  const lookLocal = lookScaled - lookIdx;
  const nextX = catmullRom(
    pts[Math.max(0, lookIdx - 1)].xPct,
    pts[lookIdx].xPct,
    pts[Math.min(segCount, lookIdx + 1)].xPct,
    pts[Math.min(segCount, lookIdx + 2)].xPct,
    lookLocal
  );

  const dx = nextX - xPct;
  const facing: 'right' | 'left' = dx < -0.18 ? 'left' : 'right';

  return { xPct, bottomPct, scale, facing };
}

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  kaelen: {
    id: 'kaelen',
    name: 'Kaelen',
    epithet: 'Sylvan Strider',
    personality: 'Observant, nimble, and nature-bound—channels forest resonance with every stride.',
    accentColor: '#0D8A5F',
    secondaryColor: '#134E4A',
    ability: {
      id: 'shadow_veil',
      name: 'Shadow Veil',
      category: 'journey',
      shortLabel: 'Evade & Cloak (15s)',
      description:
        'Cloaks Kaelen in mist during an enemy encounter, escaping cleanly without triggering defeat or hiding risk, and shrouding the trail for 15 seconds.',
      activeDurationSec: 15,
      cooldownSec: 45,
      battleImpactNote:
        'Journey-only evasion: skips the active ambush safely without spending battle Energy Cells or awarding Enemy XP.',
    },
    growthStages: [
      {
        stage: 1,
        title: 'Mossvale Fawn',
        description: 'A young woodland stag spirit wearing an emerald-clasped leaf mantle.',
        visualChanges: 'Sprout antlers, leaf cloak with emerald clasp, nimble hooves.',
      },
      {
        stage: 2,
        title: 'Wayfarer Hart',
        description: 'Budding branches crown Kaelen’s brow alongside a leather trail satchel and gold-trimmed cape.',
        visualChanges: 'Leaf-sprouting antlers, traveler satchel, wrapped forelegs.',
      },
      {
        stage: 3,
        title: 'Sylvan Ranger',
        description: 'Rising upright into an agile forest scout with woven leaf bracers and ranger belt.',
        visualChanges: 'Bipedal ranger stance, full leaf cape, leather bracers and belt.',
      },
      {
        stage: 4,
        title: 'Gilded Gale Stag',
        description: 'Radiant golden antlers and swirling emerald wind-wisps mark a realm guardian.',
        visualChanges: 'Luminous golden antlers, gilded greaves, swirling wind aura.',
      },
      {
        stage: 5,
        title: 'Verdant Sovereign',
        description: 'An ancient towering forest sovereign clad in blossom-woven mantle and bark-gold armor.',
        visualChanges: 'Full sovereign guardian stance, bark-gold armor, floating leaves.',
      },
    ],
  },
  lyra: {
    id: 'lyra',
    name: 'Lyra',
    epithet: 'Ember Vanguard',
    personality: 'Fierce, decisive, and unwavering—meets every guardian head-on with blazing tempo.',
    accentColor: '#C2410C',
    secondaryColor: '#7C2D12',
    ability: {
      id: 'thousand_strikes',
      name: 'Thousand Strikes',
      category: 'battle',
      shortLabel: '7-Hit Flurry (Battle)',
      description:
        'Unleashes a rapid 7-strike cinematic barrage using Lyra’s equipped weapon, immediately slicing 35% of the enemy’s temporary battle health.',
      activeDurationSec: 2,
      cooldownSec: 30,
      battleImpactNote:
        'Battle-only cinematic strike: accelerates temporary battle HP depletion with the equipped weapon; Energy Cell win/loss rules remain decisive.',
    },
    growthStages: [
      {
        stage: 1,
        title: 'Ember Wanderer',
        description: 'Nimble flame-bound traveler wearing a weathered tunic, cloth wraps, and leather satchel.',
        visualChanges: 'Tattered traveler cloak, hand wraps, leather belt pouch.',
      },
      {
        stage: 2,
        title: 'Crimson Strider',
        description: 'Hardened by the trail with a crimson-gold shoulder mantle and gilded gauntlets.',
        visualChanges: 'Crimson-gold mantle, ember-trimmed tunic, armored bracers.',
      },
      {
        stage: 3,
        title: 'Flame Vanguard',
        description: 'Bears the blazing flame crest across crimson armor and amber knee crystals.',
        visualChanges: 'Flame chest emblem, gilded pauldrons, amber knee gems.',
      },
      {
        stage: 4,
        title: 'Pyre Champion',
        description: 'Tied-back locs and glowing flame markings mark a battle-tested champion.',
        visualChanges: 'Glowing flame arm mark, flowing crimson cape, ember belt gem.',
      },
      {
        stage: 5,
        title: 'Inferno Sovereign',
        description: 'Crowned in a fur-trimmed ember mantle, dual flame gems, and a radiant golden cape.',
        visualChanges: 'Fur-trimmed high collar, dual ember gems, flame-etched cape.',
      },
    ],
  },
  orin: {
    id: 'orin',
    name: 'Orin',
    epithet: 'Stonewarden',
    personality: 'Steadfast, scholarly, and resilient—guards the ancient Waystone lore.',
    accentColor: '#4338CA',
    secondaryColor: '#1E1B4B',
    ability: {
      id: 'aegis_pulse',
      name: 'Aegis Pulse',
      category: 'battle',
      shortLabel: 'Ward + Shockwave (4s)',
      description:
        'Raises an amber hexagonal Waystone ward that halves incoming temporary battle damage for 4 seconds and unleashes a 25% HP shockwave.',
      activeDurationSec: 4,
      cooldownSec: 35,
      battleImpactNote:
        'Battle-only defensive ward: stabilizes Orin’s temporary battle bar and triggers a weapon-channeled shockwave without overriding Energy Cell victory rules.',
    },
    growthStages: [
      {
        stage: 1,
        title: 'Frost Cub',
        description: 'Keen-eyed snow leopard guardian clad in a teal leaf-cape and glacial gem.',
        visualChanges: 'Teal leaf-mantle, ice chest gem, silver paw-bands.',
      },
      {
        stage: 2,
        title: 'Glacier Scout',
        description: 'Awakens crystal shoulder shards and carries a leather trail satchel.',
        visualChanges: 'Shoulder ice crystals, leather satchel, frost-gem bracers.',
      },
      {
        stage: 3,
        title: 'Rime Sentinel',
        description: 'Crowned with an icy blue mane and a snowflake-etched guardian cloak.',
        visualChanges: 'Frosty blue mane, snowflake cape, crystal foreleg guards.',
      },
      {
        stage: 4,
        title: 'Blizzard Warden',
        description: 'Armored in sculpted ice pauldrons and surrounded by swirling frost wisps.',
        visualChanges: 'Ice-forged pauldrons, swirling frost wisps, satchel.',
      },
      {
        stage: 5,
        title: 'Sovereign of Frost',
        description: 'Bears a glacial crown, ornate crystal barding, and a living blizzard aura.',
        visualChanges: 'Glacial crown, full ice-crystal armor, snowflake aura.',
      },
    ],
  },
};

export const NORMAL_WEAPONS: WeaponDef[] = [
  {
    id: 'forest_blade',
    name: 'Forest Trailblade',
    category: 'normal',
    attackStyle: 'sword',
    rarity: 'Common',
    power: 4,
    tier: 1,
    cinematicName: 'Timber Cleave',
    cinematicColor: '#D97706',
    description: 'Broad-edged trail blade with a gilded crossguard and leather grip.',
    imageSrc: '/assets/aistudio/Forest_Blade_Sword_Illustration_604eb095.png',
    gripX: 0.17,
    gripY: 0.81,
    restAngle: -8,
    attackAngle: 32,
    holdScale: 0.56,
    visualType: 'forest_blade',
  },
  {
    id: 'vined_bark_staff',
    name: 'Vined Bark Staff',
    category: 'normal',
    attackStyle: 'physical_staff',
    rarity: 'Uncommon',
    power: 6,
    tier: 2,
    cinematicName: 'Verdant Strike',
    cinematicColor: '#65A30D',
    description: 'Living hardwood quarterstaff swung with two hands to deliver crushing blows.',
    imageSrc: '/assets/aistudio/Glowing_Vined_Bark_Staff_eccf0170.png',
    gripX: 0.31,
    gripY: 0.61,
    restAngle: -14,
    attackAngle: 26,
    holdScale: 0.72,
    visualType: 'vined_staff',
  },
  {
    id: 'vine_wrapped_bow',
    name: 'Vine-Wrapped Bow',
    category: 'normal',
    attackStyle: 'bow',
    rarity: 'Rare',
    power: 9,
    tier: 3,
    cinematicName: 'Briar Volley',
    cinematicColor: '#16A34A',
    description: 'Supple curved warbow twined in living woodland vines for ranged arrow strikes.',
    imageSrc: '/assets/aistudio/Vine-Wrapped_Fantasy_Bow_e5a53334.png',
    gripX: 0.34,
    gripY: 0.42,
    restAngle: 14,
    attackAngle: 24,
    holdScale: 0.64,
    visualType: 'vine_bow',
  },
];

export const SPECIAL_WEAPONS: WeaponDef[] = [
  {
    id: 'elder_crystal_staff',
    name: 'Elder Crystal Staff',
    category: 'special',
    attackStyle: 'magic_staff',
    rarity: 'Epic',
    power: 16,
    tier: 1,
    cinematicName: 'Azure Tide Surge',
    cinematicColor: '#0EA5E9',
    description: 'Gold-bound elderwood staff channeling cerulean crystal waves from afar.',
    imageSrc: '/assets/aistudio/Elder_Staff_with_Glowing_Blue_Crystal_3f09a573.png',
    gripX: 0.33,
    gripY: 0.61,
    restAngle: -14,
    attackAngle: 8,
    holdScale: 0.76,
    visualType: 'elder_staff',
  },
  {
    id: 'moonleaf_radiance_bow',
    name: 'Moonleaf Bow of Radiance',
    category: 'special',
    attackStyle: 'bow',
    rarity: 'Mythic',
    power: 24,
    tier: 2,
    cinematicName: 'Crescent Starfall',
    cinematicColor: '#06B6D4',
    description: 'Gilded crescent bow firing luminous moonleaf arrows across the battlefield.',
    imageSrc: '/assets/aistudio/Moonleaf_Bow_of_Enchanted_Radiance_160bb27b.png',
    gripX: 0.36,
    gripY: 0.43,
    restAngle: 14,
    attackAngle: 24,
    holdScale: 0.68,
    visualType: 'moonleaf_bow',
  },
  {
    id: 'verdant_leafblade',
    name: 'Verdant Leafblade',
    category: 'special',
    attackStyle: 'sword',
    rarity: 'Mythic',
    power: 32,
    tier: 4,
    cinematicName: 'Emerald Sovereign Arc',
    cinematicColor: '#10B981',
    description: 'Living emerald-forged blade pulsing with ancient Aethelgard energy.',
    imageSrc: '/assets/aistudio/Verdant_Leafblade_Sword_e39249c5.png',
    gripX: 0.16,
    gripY: 0.81,
    restAngle: -8,
    attackAngle: 32,
    holdScale: 0.6,
    visualType: 'leafblade',
  },
];

export const ALL_WEAPONS: WeaponDef[] = [...NORMAL_WEAPONS, ...SPECIAL_WEAPONS];

export function getWeaponById(id: string | null | undefined): WeaponDef | null {
  if (!id) return null;
  return ALL_WEAPONS.find((w) => w.id === id) ?? null;
}

/**
 * Programmatic enforcement of Part 13.4:
 * The highest Power assigned to any normal weapon must be strictly lower
 * than the lowest Power assigned to any special weapon.
 */
export function assertWeaponHierarchy(): { maxNormal: number; minSpecial: number; valid: boolean } {
  const maxNormal = Math.max(...NORMAL_WEAPONS.map((w) => w.power));
  const minSpecial = Math.min(...SPECIAL_WEAPONS.map((w) => w.power));
  if (maxNormal >= minSpecial) {
    throw new Error(
      `Weapon Power hierarchy violated: maxNormal (${maxNormal}) >= minSpecial (${minSpecial})`
    );
  }
  return { maxNormal, minSpecial, valid: true };
}

assertWeaponHierarchy();

export const LOCATIONS: [LocationDef, LocationDef, LocationDef, LocationDef] = [
  {
    index: 0,
    levelNumber: 1,
    name: 'Whispering Mossvale',
    subtitle: 'Realm I · Enchanted Crystal Path',
    atmosphere: 'Sunlit forest canopy, mossy stone archways, and crystal-lined trail.',
    imageSrc: '/assets/aistudio/Enchanted_Forest_Crystal_Path-1_696edf27.png',
    skyTop: '#D1FAE5',
    skyBottom: '#ECFDF5',
    horizonColor: '#34D399',
    groundColor: '#1E3A2F',
    accentColor: '#0D8A5F',
    storyBeat:
      'Your journey begins at the edge of Whispering Mossvale. Restoring the First Lantern will awaken your stride and clear the woodland path.',
    questTitle: 'Clear the Overgrown Gate',
    questDescription:
      'Traverse five woodland hazards, defeat the three thicket beasts, and channel 2,000 steps to relight the Mossvale Waystone.',
    questCompletionText:
      'The Mossvale Lantern flares emerald! Ancient vines part, revealing the marsh causeway ahead.',
    obstacles: [
      {
        id: 'moss_tree',
        name: 'Fallen Ironwood Trunk',
        actionLabel: 'Strike & Break',
        visualType: 'tree',
        description: 'A moss-draped giant oak log blocking the forest track.',
        xpReward: 4,
      },
      {
        id: 'moss_hole',
        name: 'Sunken Badger Burrow',
        actionLabel: 'Leap Across',
        visualType: 'hole',
        description: 'A sudden sinkhole beneath tangled fern roots.',
        xpReward: 4,
      },
      {
        id: 'moss_briar',
        name: 'Thorn-Vein Thicket',
        actionLabel: 'Leap Over Thorns',
        visualType: 'briar',
        description: 'Razor-spined vines woven tightly across the trail.',
        xpReward: 4,
      },
      {
        id: 'moss_gap',
        name: 'Brook Stepping Stones',
        actionLabel: 'Bound Across',
        visualType: 'gap',
        description: 'Fast-running woodland creek with slick mossy boulders.',
        xpReward: 4,
      },
      {
        id: 'moss_barrier',
        name: 'Toppled Gate Pillar',
        actionLabel: 'Leap Over',
        visualType: 'barrier',
        description: 'Ruined Waystone boulder leaning over the narrow pass.',
        xpReward: 4,
      },
    ],
    enemies: [
      {
        id: 'bramble_stalker',
        slotIndex: 1,
        name: 'Bramble Stalker',
        enemyClass: 'Thorn Beast',
        difficultyLabel: 'Scout',
        requiredCells: 2,
        xpReward: 5,
        visualType: 'stalker',
        lore: 'A prowling lynx clad in bark scales that ambushes careless wanderers.',
      },
      {
        id: 'mire_tusk',
        slotIndex: 2,
        name: 'Mire Tusk',
        enemyClass: 'Bog Charger',
        difficultyLabel: 'Elite',
        requiredCells: 4,
        xpReward: 10,
        visualType: 'boar',
        lore: 'Heavy moss-horned boar guarding a forgotten traveler relic chest.',
      },
      {
        id: 'elder_barkback',
        slotIndex: 3,
        name: 'Elder Barkback',
        enemyClass: 'Vale Guardian',
        difficultyLabel: 'Guardian',
        requiredCells: 6,
        xpReward: 25,
        visualType: 'treant',
        lore: 'A towering timber sentinel standing before the First Waystone Shrine.',
      },
    ],
  },
  {
    index: 1,
    levelNumber: 2,
    name: 'Sunken Lantern Marsh',
    subtitle: 'Realm II · Crystal Hollow Stream',
    atmosphere: 'Luminous azure-violet crystal caverns beside a tranquil glowing stream.',
    imageSrc: '/assets/aistudio/Crystal_Hollow__Glowing_Cavern_Stream-2_533242c9.png',
    skyTop: '#FEF3C7',
    skyBottom: '#D1FAE5',
    horizonColor: '#0F766E',
    groundColor: '#132A2E',
    accentColor: '#0F766E',
    storyBeat:
      'Beyond the moss gate lies Sunken Lantern Marsh. Relight the reed beacons and claim the sunken fire guarded by marsh horrors.',
    questTitle: 'Relight the Reed Beacons',
    questDescription:
      'Cross five flooded causeways, best the marsh denizens, and walk 7,000 steps worth of resonance to kindle the Second Lantern.',
    questCompletionText:
      'Amber beacons ignite across the water! The stone stair toward the Sandstone Ridge rises dry from the mire.',
    obstacles: [
      {
        id: 'marsh_gap',
        name: 'Flooded Causeway Break',
        actionLabel: 'Pole-Vault',
        visualType: 'gap',
        description: 'Submerged flagstone gap over murky tidal reeds.',
        xpReward: 4,
      },
      {
        id: 'marsh_tree',
        name: 'Driftwood Cypress Snag',
        actionLabel: 'Break Snag',
        visualType: 'tree',
        description: 'Gnarled cypress log blocking the plank walk.',
        xpReward: 4,
      },
      {
        id: 'marsh_hole',
        name: 'Bubbling Peat Pit',
        actionLabel: 'Sidestep Pit',
        visualType: 'hole',
        description: 'Treacherous mire pocket concealed by duckweed.',
        xpReward: 4,
      },
      {
        id: 'marsh_briar',
        name: 'Razor-Reed Wall',
        actionLabel: 'Leap Over Reeds',
        visualType: 'briar',
        description: 'Dense tangle of serrated marsh vines.',
        xpReward: 4,
      },
      {
        id: 'marsh_barrier',
        name: 'Sunken Lantern Shrine',
        actionLabel: 'Vault Over',
        visualType: 'barrier',
        description: 'Half-collapsed stone boulder coated in river silt.',
        xpReward: 4,
      },
    ],
    enemies: [
      {
        id: 'gloom_wisp',
        slotIndex: 1,
        name: 'Gloom Wisp',
        enemyClass: 'Marsh Specter',
        difficultyLabel: 'Scout',
        requiredCells: 5,
        xpReward: 5,
        visualType: 'wisp',
        lore: 'Drifting lantern spirit that siphons warmth from stray travelers.',
      },
      {
        id: 'dredge_crab',
        slotIndex: 2,
        name: 'Dredge Crab',
        enemyClass: 'Armored Carapace',
        difficultyLabel: 'Elite',
        requiredCells: 7,
        xpReward: 10,
        visualType: 'crab',
        lore: 'Iron-shelled crustacean hoarding a sealed chest beneath its claws.',
      },
      {
        id: 'vesper_hydra',
        slotIndex: 3,
        name: 'Vesper Hydra',
        enemyClass: 'Marsh Warden',
        difficultyLabel: 'Guardian',
        requiredCells: 10,
        xpReward: 25,
        visualType: 'hydra',
        lore: 'Twin-crested serpent ruling the flooded Second Waystone.',
      },
    ],
  },
  {
    index: 2,
    levelNumber: 3,
    name: 'Windcarved Sandstone Ridge',
    subtitle: 'Realm III · Sunset Crystal Ruins',
    atmosphere: 'Vine-draped stone aqueducts, warm sunset plazas, and azure shard outcrops.',
    imageSrc: '/assets/aistudio/Sunset_Ruins_with_Crystal_Shards-3_539ee674.png',
    skyTop: '#FFEDD5',
    skyBottom: '#FDE68A',
    horizonColor: '#C2410C',
    groundColor: '#431407',
    accentColor: '#C2410C',
    storyBeat:
      'High above the marsh rise the ochre arches of Sandstone Ridge. Break the ridge raiders’ blockade to awaken the Third Lantern.',
    questTitle: 'Cross the Canyon Spires',
    questDescription:
      'Overcome five cliffside hazards, defeat the three ridge predators, and reach 12,000 steps of resonance.',
    questCompletionText:
      'Wind chimes sing across the canyon! The Third Lantern blazes orange, opening the alpine trail to Starfall Summit.',
    obstacles: [
      {
        id: 'ridge_gap',
        name: 'Shattered Mesa Chasm',
        actionLabel: 'Dash Jump',
        visualType: 'gap',
        description: 'A wind-whipped drop between two sandstone ledges.',
        xpReward: 4,
      },
      {
        id: 'ridge_barrier',
        name: 'Redstone Rockslide',
        actionLabel: 'Smash Rocks',
        visualType: 'barrier',
        description: 'Crumbly sandstone boulders spilled across the narrow ledge.',
        xpReward: 4,
      },
      {
        id: 'ridge_hole',
        name: 'Antlion Sand Funnel',
        actionLabel: 'Dodge Rim',
        visualType: 'hole',
        description: 'Shifting scree crater swirling down into darkness.',
        xpReward: 4,
      },
      {
        id: 'ridge_tree',
        name: 'Petrified Cedar Trunk',
        actionLabel: 'Strike & Split',
        visualType: 'tree',
        description: 'Fallen petrified timber blocking the canyon ledge.',
        xpReward: 4,
      },
      {
        id: 'ridge_briar',
        name: 'Cactus Spine Barricade',
        actionLabel: 'Leap Over Spines',
        visualType: 'briar',
        description: 'Desert thornbush wedged inside a cliff corridor.',
        xpReward: 4,
      },
    ],
    enemies: [
      {
        id: 'dune_skitterer',
        slotIndex: 1,
        name: 'Dune Skitterer',
        enemyClass: 'Sand Stalker',
        difficultyLabel: 'Scout',
        requiredCells: 8,
        xpReward: 5,
        visualType: 'scorpion',
        lore: 'Chitinous canyon predator with razor-tipped pincers.',
      },
      {
        id: 'canyon_roc',
        slotIndex: 2,
        name: 'Canyon Roc',
        enemyClass: 'Sky Predator',
        difficultyLabel: 'Elite',
        requiredCells: 11,
        xpReward: 10,
        visualType: 'roc',
        lore: 'Crested sky-hawk guarding a relic chest in its cliff aerie.',
      },
      {
        id: 'obsidian_sentinel',
        slotIndex: 3,
        name: 'Obsidian Sentinel',
        enemyClass: 'Ridge Colossus',
        difficultyLabel: 'Guardian',
        requiredCells: 14,
        xpReward: 25,
        visualType: 'golem',
        lore: 'Volcanic stone colossus sealing the Third Waystone Shrine.',
      },
    ],
  },
  {
    index: 3,
    levelNumber: 4,
    name: 'Starfall Summit',
    subtitle: 'Realm IV · Celestial Ruins Above the Clouds',
    atmosphere: 'Star-crowned stone arches, floating monoliths, and sunlit cloud-top trails.',
    imageSrc: '/assets/aistudio/Celestial_Ruins_Above_the_Clouds-4_0f92e606.png',
    skyTop: '#1E1B4B',
    skyBottom: '#312E81',
    horizonColor: '#4F46E5',
    groundColor: '#0F172A',
    accentColor: '#4338CA',
    storyBeat:
      'At the roof of Aethelgard stands Starfall Summit. Confront the Void Harbingers and kindle the Crown Waystone to achieve final evolution.',
    questTitle: 'Awaken the Crown Waystone',
    questDescription:
      'Endure five alpine trials, vanquish the three Void Harbingers, and channel 17,000 steps to reach Level 5.',
    questCompletionText:
      'All four Waystone Lanterns shine as one! Aethelgard is whole, and your hero stands at their Paragon zenith.',
    obstacles: [
      {
        id: 'summit_gap',
        name: 'Glacial Crevasse',
        actionLabel: 'Leap Crevasse',
        visualType: 'gap',
        description: 'Bottomless blue-ice fissure cutting across the ridge.',
        xpReward: 4,
      },
      {
        id: 'summit_barrier',
        name: 'Crystal Frost Gate',
        actionLabel: 'Shatter Ice',
        visualType: 'barrier',
        description: 'Jagged spire of star-charged glacier ice.',
        xpReward: 4,
      },
      {
        id: 'summit_hole',
        name: 'Starfall Crater',
        actionLabel: 'Skirt Rim',
        visualType: 'hole',
        description: 'Smoking astral depression pulsing with cold gravity.',
        xpReward: 4,
      },
      {
        id: 'summit_tree',
        name: 'Rime-Locked Timber Gate',
        actionLabel: 'Smash Barricade',
        visualType: 'tree',
        description: 'Frost-bound wooden barricade fallen across the summit stair.',
        xpReward: 4,
      },
      {
        id: 'summit_briar',
        name: 'Astral Shard Drift',
        actionLabel: 'Leap Over Shards',
        visualType: 'briar',
        description: 'Spiked cluster of briar-like meteorite splinters.',
        xpReward: 4,
      },
    ],
    enemies: [
      {
        id: 'frost_shade',
        slotIndex: 1,
        name: 'Frost Shade',
        enemyClass: 'Glacier Wraith',
        difficultyLabel: 'Scout',
        requiredCells: 12,
        xpReward: 5,
        visualType: 'wraith',
        lore: 'Silent alpine phantom drifting along starlit snowdrifts.',
      },
      {
        id: 'astral_hound',
        slotIndex: 2,
        name: 'Astral Hound',
        enemyClass: 'Rift Prowler',
        difficultyLabel: 'Elite',
        requiredCells: 15,
        xpReward: 10,
        visualType: 'hound',
        lore: 'Star-maned stalker guarding the final Special Relic Chest.',
      },
      {
        id: 'aether_sovereign',
        slotIndex: 3,
        name: 'Aether Sovereign',
        enemyClass: 'Summit Guardian',
        difficultyLabel: 'Guardian',
        requiredCells: 18,
        xpReward: 25,
        visualType: 'sovereign',
        lore: 'Ancient keeper of the Crown Waystone testing only the most prepared Walkers.',
      },
    ],
  },
];
