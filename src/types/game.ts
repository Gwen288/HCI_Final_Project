export type CharacterId = 'kaelen' | 'lyra' | 'orin';

export type AbilityCategory = 'journey' | 'battle';

export type WeaponCategory = 'normal' | 'special';

export type WeaponRarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Mythic';

export type GameScene =
  | 'TITLE'
  | 'STORY_INTRO'
  | 'CHARACTER_SELECT'
  | 'JOURNEY'
  | 'OBSTACLE'
  | 'ENCOUNTER'
  | 'BATTLE'
  | 'HIDING'
  | 'RESTING'
  | 'CHEST_DISCOVERY'
  | 'LEVEL_UP_EVOLUTION'
  | 'JOURNEY_COMPLETE';

export type NavTab = 'trail' | 'hero' | 'bag' | 'quests';

export type JourneyAutoState = 'not_started' | 'active' | 'paused';

export type StepSource = 'sensor' | 'simulation';

export type TravelPace = 'walking' | 'brisk' | 'jogging' | 'sprinting';

export type WeatherCondition = 'clear' | 'cloudy' | 'overcast' | 'windy' | 'rain';
export type RainSeverity = 'none' | 'drizzle' | 'moderate' | 'heavy';
export type TimeOfDayPhase = 'day' | 'dusk' | 'night' | 'dawn';
export type WeatherPreviewMode =
  | 'auto'
  | 'clear_day'
  | 'cloudy_day'
  | 'overcast_day'
  | 'windy_day'
  | 'drizzle_day'
  | 'heavy_rain_day'
  | 'sunset_dusk'
  | 'clear_night'
  | 'rainy_night';

export interface GrowthStageInfo {
  stage: 1 | 2 | 3 | 4 | 5;
  title: string;
  description: string;
  visualChanges: string;
}

export interface SpecialAbilityDef {
  id: string;
  name: string;
  category: AbilityCategory;
  shortLabel: string;
  description: string;
  activeDurationSec: number;
  cooldownSec: number;
  battleImpactNote: string;
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  epithet: string;
  personality: string;
  accentColor: string;
  secondaryColor: string;
  ability: SpecialAbilityDef;
  growthStages: [
    GrowthStageInfo,
    GrowthStageInfo,
    GrowthStageInfo,
    GrowthStageInfo,
    GrowthStageInfo
  ];
}

export type WeaponAttackStyle =
  | 'knife'
  | 'sword'
  | 'bow'
  | 'magic_wand'
  | 'physical_staff'
  | 'magic_staff'
  | 'unarmed';

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  attackStyle: Exclude<WeaponAttackStyle, 'unarmed'>;
  rarity: WeaponRarity;
  power: number;
  tier: 1 | 2 | 3 | 4;
  cinematicName: string;
  cinematicColor: string;
  description: string;
  imageSrc: string;
  /** Normalized [0..1] grip handle coordinate in trimmed weapon sprite space */
  gripX: number;
  gripY: number;
  /** Natural ready/attack tilt in degrees around the grip point */
  restAngle: number;
  attackAngle: number;
  /** Visual height ratio relative to character container height when held */
  holdScale: number;
  visualType:
    | 'forest_blade'
    | 'vined_staff'
    | 'vine_bow'
    | 'elder_staff'
    | 'moonleaf_bow'
    | 'leafblade';
}

export interface ObstacleDef {
  id: string;
  name: string;
  actionLabel: string;
  visualType: 'tree' | 'hole' | 'briar' | 'gap' | 'barrier';
  description: string;
  xpReward: number;
}

export interface EnemyDef {
  id: string;
  slotIndex: 1 | 2 | 3;
  name: string;
  enemyClass: string;
  difficultyLabel: 'Scout' | 'Elite' | 'Guardian';
  requiredCells: number;
  xpReward: number;
  visualType: string;
  lore: string;
}

export interface LocationDef {
  index: 0 | 1 | 2 | 3;
  levelNumber: 1 | 2 | 3 | 4;
  name: string;
  subtitle: string;
  atmosphere: string;
  imageSrc: string;
  skyTop: string;
  skyBottom: string;
  horizonColor: string;
  groundColor: string;
  accentColor: string;
  storyBeat: string;
  questTitle: string;
  questDescription: string;
  questCompletionText: string;
  obstacles: [ObstacleDef, ObstacleDef, ObstacleDef, ObstacleDef, ObstacleDef];
  enemies: [EnemyDef, EnemyDef, EnemyDef];
}

export interface LockedChest {
  id: string;
  locationIndex: 0 | 1 | 2 | 3;
  locationName: string;
  tier: 1 | 2 | 3 | 4;
  unlocked: boolean;
  unlockedWeaponId: string | null;
  obtainedAt: number;
}

export interface XpMatrixRow {
  fromLevel: 1 | 2 | 3 | 4;
  toLevel: 2 | 3 | 4 | 5;
  totalXpRequired: number;
  stepXpTarget: number;
  requiredSteps: number;
  obstacleXpTarget: number;
  obstaclesRequired: number;
  enemyXpTarget: number;
  enemiesRequired: number;
}

export type TrailNodeType = 'obstacle' | 'enemy';

export type TrailRhythmKind =
  | 'scenic_stretch'
  | 'landmark'
  | 'close_follow'
  | 'bridge_crossing'
  | 'climax';

export interface TrailNode {
  nodeIndex: number; // 0..7 per location (5 obstacles + 3 enemies interleaved)
  type: TrailNodeType;
  obstacleSlot?: number; // 0..4
  enemySlot?: 1 | 2 | 3;
  enemyVisualType?: string;
  enemyVariantName?: string;
  enemyVariantClass?: string;
  enemyVariantLore?: string;
  droppedWeaponId?: string | null;
  startT?: number;
  stopT?: number;
  targetT?: number;
  landingT?: number;
  rhythmKind?: TrailRhythmKind;
}

export interface LocationProgress {
  locationIndex: 0 | 1 | 2 | 3;
  nodeCursor: number; // 0..8 (8 = all 8 nodes completed)
  obstaclesCleared: number; // 0..5
  enemiesDefeated: number; // 0..3
  bypassedEnemyNodeIndices?: number[]; // Enemies slipped past undetected via Shadow Veil (re-engageable anytime)
  chestSpawned: boolean;
  questCompleted: boolean;
  nodes: TrailNode[];
}

export interface HidingState {
  enemyId: string;
  startedAt: number;
  elapsedSec: number;
  maxDurationSec: number; // 60
  minConcealmentSec: number; // 15
  cellsRecovered: number;
  recoveryDisabled: boolean; // anti-exploit: second retreat on same encounter yields 0 cells
  detected: boolean;
}

export interface BattleOutcomeSummary {
  victory: boolean;
  enemyName: string;
  enemyClass: string;
  requiredCells: number;
  cellsBefore: number;
  cellsAfter: number;
  xpAwarded: number;
  powerBefore: number;
  powerAfter: number;
  levelBefore: number;
  levelAfter: number;
  chestDroppedId: string | null;
  normalWeaponDroppedId: string | null;
  triggeredLevelUp: boolean;
}

export interface PendingLevelUpSummary {
  fromLevel: number;
  toLevel: number;
  fromStage: number;
  toStage: number;
  powerGain: number;
  speedGain: number;
  newLocationName: string;
  completedLocationName: string;
  questCompletedTitle: string;
  isFinalMilestone: boolean;
}

export type OnboardingIntroPhase = 'journey_begins' | 'walking_power' | 'done';

export type OnboardingHintId =
  | 'xp'
  | 'energy_cells'
  | 'obstacle'
  | 'battle'
  | 'stamina'
  | 'shadow_veil';

export interface OnboardingState {
  introPhase: OnboardingIntroPhase;
  introSkipped: boolean;
  seenHints: OnboardingHintId[];
  activeHintId: OnboardingHintId | null;
}

export interface GameState {
  version: number;
  runSeed: number;
  started: boolean;
  scene: GameScene;
  journeyAutoState: JourneyAutoState;
  activeTab: NavTab;
  walkingMinimalMode: boolean;
  soundEnabled: boolean;
  weatherPreviewMode?: WeatherPreviewMode;

  // Character & Attributes
  selectedCharacterId: CharacterId | null;
  level: 1 | 2 | 3 | 4 | 5;
  highestLevelReached: 1 | 2 | 3 | 4 | 5;
  growthStage: 1 | 2 | 3 | 4 | 5;
  power: number; // starts 3, float retained internally
  speed: number; // starts 3, maintained on defeat
  staminaCapacity: number; // fixed 100
  currentStamina: number; // starts 100

  // Walking & Economy
  totalSteps: number;
  sensorSteps: number;
  simulatedSteps: number;
  energyStepProgress: number; // 0..99 partial steps toward next Energy Cell
  xpStepProgress: number; // 0..49 partial steps toward next XP
  energyCells: number; // 0..20
  xp: number; // current XP toward next level (carryover preserved)

  // Ability state
  abilityActiveUntil: number | null;
  abilityCooldownUntil: number | null;

  // Location & Progression
  currentLocationIndex: 0 | 1 | 2 | 3;
  locationProgress: [LocationProgress, LocationProgress, LocationProgress, LocationProgress];
  activeEncounterEnemySlot: 1 | 2 | 3 | null;
  activeEncounterRetreatedOnce: boolean;
  activeStealthVantage?: boolean;
  activeBypassedNodeIndex?: number | null;
  activeObstacleSlot: number | null;

  // Sub-states
  hidingState: HidingState | null;
  restStartedAt: number | null;
  lastRestTickAt: number | null;
  pendingChestId: string | null;
  lastBattleSummary: BattleOutcomeSummary | null;
  pendingLevelUp: PendingLevelUpSummary | null;
  lastEventMessage: string | null;
  seenEncounterKeys?: string[];
  onboarding?: OnboardingState;

  // Inventory
  ownedWeaponIds: string[];
  equippedWeaponId: string | null;
  chests: LockedChest[];
}
