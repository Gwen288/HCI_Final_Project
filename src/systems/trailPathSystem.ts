import { ObstacleDef, TrailNode, TrailNodeType, TrailRhythmKind } from '../types/game';

/**
 * Trailbound Geographical Path-Following, Terrain & Camera System
 * ----------------------------------------------------------------
 * One unified coordinate & spline system shared by:
 *   1. Character walking along curves, bridges, stairs, ledges, and courtyards
 *   2. Obstacle, enemy, cover, chest, and campfire placement strictly inside walkable widths
 *   3. Jump trajectories & landing spots locked onto the continuing path spline
 *   4. Arc-length & terrain-paced journey intervals across all 16 connected zones
 */

export type TrailMovementState =
  | 'idle'
  | 'walking'
  | 'turning'
  | 'approaching_obstacle'
  | 'interacting'
  | 'encounter_transition'
  | 'retreating'
  | 'journey_complete';

export type ForegroundParallaxTheme = 'forest' | 'cavern' | 'ruins' | 'highlands';

export type TrailTerrainType = 'trail' | 'bridge' | 'stairs' | 'ledge' | 'courtyard';

export interface TrailRoutePoint {
  xPct: number;
  bottomPct: number;
  scale: number;
  /** Half-width of the walkable surface at this point in % of 16:9 canvas width. */
  halfWidthPct?: number;
  /** Geographical surface type for footing, stride cadence & obstacle sizing. */
  terrain?: TrailTerrainType;
}

export interface EnvironmentSectionDef {
  sectionIndex: 0 | 1 | 2 | 3;
  id: string;
  name: string;
  subtitle: string;
  imageSrc: string;
  tStart: number;
  tEnd: number;
  localTStart: number;
  localTEnd: number;
  waypoints: TrailRoutePoint[];
  baseCameraZoom: number;
  screenAnchorX: number;
  screenAnchorY: number;
  aheadOffsetT: number;
  foregroundTheme: ForegroundParallaxTheme;
}

export interface TrailRouteConfig {
  regionName: string;
  waypoints: TrailRoutePoint[];
  baseCameraZoom: number;
  screenAnchorX: number;
  screenAnchorY: number;
  aheadOffsetT: number;
}

export interface TrailSample {
  t: number;
  localT: number;
  xPct: number;
  bottomPct: number;
  scale: number;
  halfWidthPct: number;
  terrain: TrailTerrainType;
  tangentDx: number;
  tangentDy: number;
  facing: 'right' | 'left';
  /** Subtle upward/sideways posture tilt (-6..6 deg) matching slope climb & bends. */
  slopeTiltDeg: number;
  sectionIndex: 0 | 1 | 2 | 3;
  sectionId: string;
  sectionName: string;
  sectionImageSrc: string;
  sectionZoom: number;
  sectionScreenAnchorX: number;
  sectionScreenAnchorY: number;
}

export interface TrailCameraState {
  worldWidthPx: number;
  worldHeightPx: number;
  offsetX: number;
  offsetY: number;
  zoom: number;
  /** Normalized horizontal camera pan ratio (0..1) for parallax layers. */
  panProgressX: number;
  /** Normalized vertical camera pan ratio (0..1) for parallax layers. */
  panProgressY: number;
}

export interface ObstacleInteractionPose {
  dxPct: number;
  jumpPx: number;
  rotateDeg: number;
  weaponAngleDelta: number;
  stridePhase: number;
  impactBurst: boolean;
}

const REGION_0_ENTRANCE_ART =
  '/src/assets/images/wilds_entrance_redesign.jpg';
const REGION_0_BRIDGE_ART =
  '/src/assets/images/wilds_stream_bridge_redesign.jpg';
const REGION_0_CLEARING_ART =
  '/src/assets/images/wilds_clearing_shrine_redesign.jpg';

const REGION_1_ENTRANCE_ART =
  '/src/assets/images/crystal_hollow_path_redesign.jpg';
const REGION_1_BRIDGE_ART =
  '/src/assets/images/crystal_bridge_sanctuary_redesign.jpg';

const REGION_2_ENTRANCE_ART =
  '/src/assets/images/ruins_entrance_redesign.jpg';
const REGION_2_COURTYARD_ART =
  '/src/assets/images/ruins_courtyard_redesign.jpg';
const REGION_2_ARCHWAY_ART =
  '/src/assets/images/ruins_sanctuary_arch_redesign.jpg';

const REGION_3_ENTRANCE_ART =
  '/src/assets/images/highlands_ridge_descent_redesign.jpg';
const REGION_3_PASS_ART =
  '/src/assets/images/highlands_waterfall_pass_redesign.jpg';
const REGION_3_SANCTUARY_ART =
  '/src/assets/images/highlands_waterfall_viewpoint_redesign.jpg';

const REGION_0_BRIDGE_WAYPOINTS: TrailRoutePoint[] = [
  { xPct: 24.5, bottomPct: 3.5, scale: 1.0, halfWidthPct: 8.5, terrain: 'trail' },
  { xPct: 33.0, bottomPct: 10.0, scale: 0.93, halfWidthPct: 7.8, terrain: 'trail' },
  { xPct: 42.5, bottomPct: 16.5, scale: 0.87, halfWidthPct: 7.0, terrain: 'trail' },
  { xPct: 48.0, bottomPct: 22.5, scale: 0.81, halfWidthPct: 5.5, terrain: 'trail' },
  { xPct: 50.5, bottomPct: 26.8, scale: 0.77, halfWidthPct: 3.8, terrain: 'bridge' },
  { xPct: 57.5, bottomPct: 32.5, scale: 0.73, halfWidthPct: 3.6, terrain: 'bridge' },
  { xPct: 64.5, bottomPct: 37.5, scale: 0.69, halfWidthPct: 3.4, terrain: 'bridge' },
  { xPct: 71.5, bottomPct: 41.5, scale: 0.65, halfWidthPct: 3.6, terrain: 'bridge' },
  { xPct: 75.0, bottomPct: 44.5, scale: 0.62, halfWidthPct: 4.0, terrain: 'trail' },
  { xPct: 75.5, bottomPct: 48.0, scale: 0.59, halfWidthPct: 3.8, terrain: 'trail' },
  { xPct: 79.5, bottomPct: 54.0, scale: 0.57, halfWidthPct: 3.4, terrain: 'trail' },
  { xPct: 83.0, bottomPct: 59.5, scale: 0.55, halfWidthPct: 3.0, terrain: 'trail' },
];

const REGION_1_ENTRANCE_WAYPOINTS: TrailRoutePoint[] = [
  { xPct: 48.5, bottomPct: 4.0, scale: 1.0, halfWidthPct: 9.5, terrain: 'ledge' },
  { xPct: 50.0, bottomPct: 12.0, scale: 0.92, halfWidthPct: 8.5, terrain: 'ledge' },
  { xPct: 51.8, bottomPct: 20.0, scale: 0.84, halfWidthPct: 7.4, terrain: 'ledge' },
  { xPct: 54.0, bottomPct: 28.0, scale: 0.77, halfWidthPct: 6.4, terrain: 'ledge' },
  { xPct: 56.0, bottomPct: 35.0, scale: 0.71, halfWidthPct: 5.4, terrain: 'ledge' },
  { xPct: 58.5, bottomPct: 42.0, scale: 0.65, halfWidthPct: 4.4, terrain: 'ledge' },
  { xPct: 61.4, bottomPct: 48.0, scale: 0.6, halfWidthPct: 3.6, terrain: 'ledge' },
  { xPct: 64.2, bottomPct: 53.0, scale: 0.56, halfWidthPct: 3.1, terrain: 'ledge' },
  { xPct: 66.2, bottomPct: 56.5, scale: 0.54, halfWidthPct: 2.8, terrain: 'ledge' },
];

const REGION_1_BRIDGE_WAYPOINTS: TrailRoutePoint[] = [
  { xPct: 15.5, bottomPct: 4.0, scale: 1.0, halfWidthPct: 6.8, terrain: 'stairs' },
  { xPct: 18.5, bottomPct: 11.5, scale: 0.94, halfWidthPct: 6.4, terrain: 'stairs' },
  { xPct: 21.5, bottomPct: 19.0, scale: 0.88, halfWidthPct: 6.0, terrain: 'courtyard' },
  { xPct: 26.0, bottomPct: 26.5, scale: 0.82, halfWidthPct: 5.5, terrain: 'courtyard' },
  { xPct: 33.5, bottomPct: 34.0, scale: 0.77, halfWidthPct: 4.8, terrain: 'courtyard' },
  { xPct: 40.5, bottomPct: 38.6, scale: 0.73, halfWidthPct: 3.4, terrain: 'bridge' },
  { xPct: 47.5, bottomPct: 42.2, scale: 0.7, halfWidthPct: 3.0, terrain: 'bridge' },
  { xPct: 55.5, bottomPct: 45.6, scale: 0.67, halfWidthPct: 2.8, terrain: 'bridge' },
  { xPct: 64.0, bottomPct: 48.8, scale: 0.64, halfWidthPct: 2.8, terrain: 'bridge' },
  { xPct: 70.5, bottomPct: 51.2, scale: 0.61, halfWidthPct: 3.2, terrain: 'bridge' },
  { xPct: 76.5, bottomPct: 53.5, scale: 0.58, halfWidthPct: 4.0, terrain: 'courtyard' },
  { xPct: 82.5, bottomPct: 57.5, scale: 0.55, halfWidthPct: 3.4, terrain: 'courtyard' },
];

const REGION_2_COURTYARD_WAYPOINTS: TrailRoutePoint[] = [
  { xPct: 34.5, bottomPct: 3.5, scale: 1.0, halfWidthPct: 8.5, terrain: 'courtyard' },
  { xPct: 35.0, bottomPct: 12.0, scale: 0.93, halfWidthPct: 7.8, terrain: 'courtyard' },
  { xPct: 36.0, bottomPct: 21.0, scale: 0.86, halfWidthPct: 7.0, terrain: 'courtyard' },
  { xPct: 37.5, bottomPct: 30.0, scale: 0.8, halfWidthPct: 6.2, terrain: 'courtyard' },
  { xPct: 42.0, bottomPct: 38.0, scale: 0.74, halfWidthPct: 5.2, terrain: 'courtyard' },
  { xPct: 52.0, bottomPct: 45.8, scale: 0.69, halfWidthPct: 3.8, terrain: 'bridge' },
  { xPct: 60.0, bottomPct: 50.2, scale: 0.65, halfWidthPct: 3.4, terrain: 'bridge' },
  { xPct: 68.0, bottomPct: 54.5, scale: 0.61, halfWidthPct: 3.2, terrain: 'bridge' },
  { xPct: 75.5, bottomPct: 58.2, scale: 0.58, halfWidthPct: 3.2, terrain: 'bridge' },
  { xPct: 80.5, bottomPct: 60.0, scale: 0.55, halfWidthPct: 4.0, terrain: 'courtyard' },
];

const REGION_3_PASS_WAYPOINTS: TrailRoutePoint[] = [
  { xPct: 26.5, bottomPct: 3.5, scale: 1.0, halfWidthPct: 8.5, terrain: 'trail' },
  { xPct: 30.5, bottomPct: 12.0, scale: 0.93, halfWidthPct: 7.8, terrain: 'trail' },
  { xPct: 34.0, bottomPct: 21.0, scale: 0.86, halfWidthPct: 7.0, terrain: 'trail' },
  { xPct: 36.5, bottomPct: 30.0, scale: 0.8, halfWidthPct: 5.8, terrain: 'trail' },
  { xPct: 46.5, bottomPct: 38.0, scale: 0.74, halfWidthPct: 4.8, terrain: 'trail' },
  { xPct: 56.0, bottomPct: 43.0, scale: 0.69, halfWidthPct: 3.6, terrain: 'bridge' },
  { xPct: 65.0, bottomPct: 47.0, scale: 0.65, halfWidthPct: 3.4, terrain: 'bridge' },
  { xPct: 74.5, bottomPct: 51.0, scale: 0.61, halfWidthPct: 3.4, terrain: 'bridge' },
  { xPct: 79.5, bottomPct: 55.5, scale: 0.58, halfWidthPct: 3.8, terrain: 'trail' },
  { xPct: 84.0, bottomPct: 59.5, scale: 0.55, halfWidthPct: 3.2, terrain: 'trail' },
];

export const REGION_SECTIONS: Record<
  0 | 1 | 2 | 3,
  [
    EnvironmentSectionDef,
    EnvironmentSectionDef,
    EnvironmentSectionDef,
    EnvironmentSectionDef,
  ]
> = {
  // =========================================================================
  // REALM I — Whispering Mossvale (Whispering Wilds)
  // =========================================================================
  0: [
    {
      sectionIndex: 0,
      id: 'wilds_entrance',
      name: 'Forest Entrance',
      subtitle: 'Sunlit Woodland Gate',
      imageSrc: REGION_0_ENTRANCE_ART,
      tStart: 0.0,
      tEnd: 0.25,
      localTStart: 0.0,
      localTEnd: 1.0,
      waypoints: [
        { xPct: 54.5, bottomPct: 3.5, scale: 1.0, halfWidthPct: 9.5, terrain: 'trail' },
        { xPct: 54.5, bottomPct: 10.0, scale: 0.93, halfWidthPct: 8.6, terrain: 'trail' },
        { xPct: 49.0, bottomPct: 17.0, scale: 0.86, halfWidthPct: 7.4, terrain: 'trail' },
        { xPct: 41.5, bottomPct: 23.5, scale: 0.79, halfWidthPct: 6.2, terrain: 'trail' },
        { xPct: 42.5, bottomPct: 29.5, scale: 0.73, halfWidthPct: 5.2, terrain: 'trail' },
        { xPct: 51.0, bottomPct: 35.0, scale: 0.67, halfWidthPct: 4.4, terrain: 'trail' },
        { xPct: 59.0, bottomPct: 40.5, scale: 0.62, halfWidthPct: 3.6, terrain: 'trail' },
        { xPct: 54.0, bottomPct: 44.5, scale: 0.58, halfWidthPct: 3.2, terrain: 'trail' },
        { xPct: 49.0, bottomPct: 47.5, scale: 0.55, halfWidthPct: 3.0, terrain: 'trail' },
      ],
      baseCameraZoom: 1.0,
      screenAnchorX: 0.45,
      screenAnchorY: 0.76,
      aheadOffsetT: 0.046,
      foregroundTheme: 'forest',
    },
    {
      sectionIndex: 1,
      id: 'wilds_woodland_trail',
      name: 'Narrow Woodland Trail',
      subtitle: 'Creekbank Dirt Path',
      imageSrc: REGION_0_BRIDGE_ART,
      tStart: 0.25,
      tEnd: 0.5,
      localTStart: 0.0,
      localTEnd: 0.35,
      waypoints: REGION_0_BRIDGE_WAYPOINTS,
      baseCameraZoom: 1.0,
      screenAnchorX: 0.42,
      screenAnchorY: 0.77,
      aheadOffsetT: 0.044,
      foregroundTheme: 'forest',
    },
    {
      sectionIndex: 2,
      id: 'wilds_stream_bridge',
      name: 'Wooden Stream Bridge',
      subtitle: 'Sparkling Brook Crossing',
      imageSrc: REGION_0_BRIDGE_ART,
      tStart: 0.5,
      tEnd: 0.75,
      localTStart: 0.35,
      localTEnd: 1.0,
      waypoints: REGION_0_BRIDGE_WAYPOINTS,
      baseCameraZoom: 1.0,
      screenAnchorX: 0.44,
      screenAnchorY: 0.76,
      aheadOffsetT: 0.044,
      foregroundTheme: 'forest',
    },
    {
      sectionIndex: 3,
      id: 'wilds_clearing_shrine',
      name: 'Open Clearing & Glade',
      subtitle: 'Mossvale Waystone Arch',
      imageSrc: REGION_0_CLEARING_ART,
      tStart: 0.75,
      tEnd: 1.0,
      localTStart: 0.0,
      localTEnd: 1.0,
      waypoints: [
        { xPct: 45.0, bottomPct: 3.5, scale: 1.0, halfWidthPct: 9.0, terrain: 'trail' },
        { xPct: 53.5, bottomPct: 10.0, scale: 0.93, halfWidthPct: 8.2, terrain: 'trail' },
        { xPct: 63.0, bottomPct: 16.5, scale: 0.85, halfWidthPct: 6.8, terrain: 'trail' },
        { xPct: 58.5, bottomPct: 22.5, scale: 0.78, halfWidthPct: 5.8, terrain: 'trail' },
        { xPct: 48.0, bottomPct: 27.5, scale: 0.72, halfWidthPct: 5.0, terrain: 'trail' },
        { xPct: 49.0, bottomPct: 32.0, scale: 0.67, halfWidthPct: 4.5, terrain: 'trail' },
        { xPct: 57.5, bottomPct: 36.5, scale: 0.62, halfWidthPct: 4.0, terrain: 'stairs' },
        { xPct: 59.5, bottomPct: 41.0, scale: 0.58, halfWidthPct: 3.8, terrain: 'stairs' },
        { xPct: 60.0, bottomPct: 45.5, scale: 0.55, halfWidthPct: 3.5, terrain: 'stairs' },
      ],
      baseCameraZoom: 1.0,
      screenAnchorX: 0.45,
      screenAnchorY: 0.76,
      aheadOffsetT: 0.042,
      foregroundTheme: 'forest',
    },
  ],

  // =========================================================================
  // REALM II — Sunken Lantern Marsh (Mossbridge / Crystal Hollow)
  // =========================================================================
  1: [
    {
      sectionIndex: 0,
      id: 'cavern_entrance',
      name: 'Crystal Hollow Entrance',
      subtitle: 'Carved Stream Bank',
      imageSrc: REGION_1_ENTRANCE_ART,
      tStart: 0.0,
      tEnd: 0.25,
      localTStart: 0.0,
      localTEnd: 0.48,
      waypoints: REGION_1_ENTRANCE_WAYPOINTS,
      baseCameraZoom: 1.0,
      screenAnchorX: 0.47,
      screenAnchorY: 0.77,
      aheadOffsetT: 0.045,
      foregroundTheme: 'cavern',
    },
    {
      sectionIndex: 1,
      id: 'cavern_damp_ledge',
      name: 'Damp Crystal Ledge',
      subtitle: 'Luminous Underground Bank',
      imageSrc: REGION_1_ENTRANCE_ART,
      tStart: 0.25,
      tEnd: 0.5,
      localTStart: 0.48,
      localTEnd: 1.0,
      waypoints: REGION_1_ENTRANCE_WAYPOINTS,
      baseCameraZoom: 1.0,
      screenAnchorX: 0.46,
      screenAnchorY: 0.76,
      aheadOffsetT: 0.044,
      foregroundTheme: 'cavern',
    },
    {
      sectionIndex: 2,
      id: 'cavern_stone_bridge',
      name: 'Ancient Stone Bridge',
      subtitle: 'Spanning the Glowing Stream',
      imageSrc: REGION_1_BRIDGE_ART,
      tStart: 0.5,
      tEnd: 0.75,
      localTStart: 0.0,
      localTEnd: 0.72,
      waypoints: REGION_1_BRIDGE_WAYPOINTS,
      baseCameraZoom: 1.0,
      screenAnchorX: 0.42,
      screenAnchorY: 0.76,
      aheadOffsetT: 0.042,
      foregroundTheme: 'cavern',
    },
    {
      sectionIndex: 3,
      id: 'cavern_misty_ruins',
      name: 'Misty Cavern Ruins',
      subtitle: 'Golden Exit Archway',
      imageSrc: REGION_1_BRIDGE_ART,
      tStart: 0.75,
      tEnd: 1.0,
      localTStart: 0.72,
      localTEnd: 1.0,
      waypoints: REGION_1_BRIDGE_WAYPOINTS,
      baseCameraZoom: 1.0,
      screenAnchorX: 0.44,
      screenAnchorY: 0.76,
      aheadOffsetT: 0.042,
      foregroundTheme: 'cavern',
    },
  ],

  // =========================================================================
  // REALM III — Windcarved Sandstone Ridge (Emberfall Ruins)
  // =========================================================================
  2: [
    {
      sectionIndex: 0,
      id: 'ruins_entrance',
      name: 'Ruined Entrance',
      subtitle: 'Sunlit Aqueduct Plaza',
      imageSrc: REGION_2_ENTRANCE_ART,
      tStart: 0.0,
      tEnd: 0.25,
      localTStart: 0.0,
      localTEnd: 1.0,
      waypoints: [
        { xPct: 52.5, bottomPct: 3.5, scale: 1.0, halfWidthPct: 9.5, terrain: 'courtyard' },
        { xPct: 50.0, bottomPct: 11.0, scale: 0.93, halfWidthPct: 8.6, terrain: 'courtyard' },
        { xPct: 46.0, bottomPct: 19.0, scale: 0.86, halfWidthPct: 7.5, terrain: 'courtyard' },
        { xPct: 40.0, bottomPct: 27.0, scale: 0.79, halfWidthPct: 6.2, terrain: 'courtyard' },
        { xPct: 37.5, bottomPct: 34.0, scale: 0.73, halfWidthPct: 5.2, terrain: 'courtyard' },
        { xPct: 41.0, bottomPct: 39.5, scale: 0.68, halfWidthPct: 4.5, terrain: 'courtyard' },
        { xPct: 51.0, bottomPct: 44.5, scale: 0.63, halfWidthPct: 4.0, terrain: 'courtyard' },
        { xPct: 62.0, bottomPct: 49.0, scale: 0.58, halfWidthPct: 3.5, terrain: 'courtyard' },
        { xPct: 63.5, bottomPct: 53.0, scale: 0.55, halfWidthPct: 3.2, terrain: 'courtyard' },
      ],
      baseCameraZoom: 1.24,
      screenAnchorX: 0.44,
      screenAnchorY: 0.77,
      aheadOffsetT: 0.046,
      foregroundTheme: 'ruins',
    },
    {
      sectionIndex: 1,
      id: 'ruins_broken_road',
      name: 'Broken Stone Road',
      subtitle: 'Fallen Column Causeway',
      imageSrc: REGION_2_COURTYARD_ART,
      tStart: 0.25,
      tEnd: 0.5,
      localTStart: 0.0,
      localTEnd: 0.48,
      waypoints: REGION_2_COURTYARD_WAYPOINTS,
      baseCameraZoom: 1.26,
      screenAnchorX: 0.44,
      screenAnchorY: 0.77,
      aheadOffsetT: 0.044,
      foregroundTheme: 'ruins',
    },
    {
      sectionIndex: 2,
      id: 'ruins_collapsed_courtyard',
      name: 'Collapsed Courtyard',
      subtitle: 'Ancient Viaduct Crossing',
      imageSrc: REGION_2_COURTYARD_ART,
      tStart: 0.5,
      tEnd: 0.75,
      localTStart: 0.48,
      localTEnd: 1.0,
      waypoints: REGION_2_COURTYARD_WAYPOINTS,
      baseCameraZoom: 1.34,
      screenAnchorX: 0.44,
      screenAnchorY: 0.77,
      aheadOffsetT: 0.044,
      foregroundTheme: 'ruins',
    },
    {
      sectionIndex: 3,
      id: 'ruins_stone_archway',
      name: 'Sunset Stone Archway',
      subtitle: 'Canyon Overlook Gate',
      imageSrc: REGION_2_ARCHWAY_ART,
      tStart: 0.75,
      tEnd: 1.0,
      localTStart: 0.0,
      localTEnd: 1.0,
      waypoints: [
        { xPct: 55.0, bottomPct: 3.5, scale: 1.0, halfWidthPct: 9.0, terrain: 'courtyard' },
        { xPct: 58.0, bottomPct: 11.0, scale: 0.93, halfWidthPct: 8.0, terrain: 'courtyard' },
        { xPct: 57.0, bottomPct: 18.5, scale: 0.86, halfWidthPct: 6.8, terrain: 'courtyard' },
        { xPct: 50.5, bottomPct: 25.5, scale: 0.79, halfWidthPct: 5.8, terrain: 'courtyard' },
        { xPct: 49.5, bottomPct: 32.0, scale: 0.73, halfWidthPct: 5.2, terrain: 'courtyard' },
        { xPct: 57.5, bottomPct: 37.5, scale: 0.67, halfWidthPct: 4.5, terrain: 'stairs' },
        { xPct: 62.0, bottomPct: 43.0, scale: 0.61, halfWidthPct: 4.0, terrain: 'stairs' },
        { xPct: 64.5, bottomPct: 48.0, scale: 0.56, halfWidthPct: 3.6, terrain: 'stairs' },
      ],
      baseCameraZoom: 1.4,
      screenAnchorX: 0.45,
      screenAnchorY: 0.76,
      aheadOffsetT: 0.042,
      foregroundTheme: 'ruins',
    },
  ],

  // =========================================================================
  // REALM IV — Starfall Summit (Moonveil Highlands)
  // =========================================================================
  3: [
    {
      sectionIndex: 0,
      id: 'highlands_entrance',
      name: 'Highland Cliff Entrance',
      subtitle: 'Cobblestone Cloud Overlook',
      imageSrc: REGION_3_ENTRANCE_ART,
      tStart: 0.0,
      tEnd: 0.25,
      localTStart: 0.0,
      localTEnd: 1.0,
      waypoints: [
        { xPct: 51.5, bottomPct: 3.5, scale: 1.0, halfWidthPct: 9.0, terrain: 'trail' },
        { xPct: 51.5, bottomPct: 12.0, scale: 0.93, halfWidthPct: 8.2, terrain: 'trail' },
        { xPct: 52.0, bottomPct: 20.0, scale: 0.86, halfWidthPct: 7.4, terrain: 'stairs' },
        { xPct: 50.0, bottomPct: 28.0, scale: 0.79, halfWidthPct: 6.4, terrain: 'stairs' },
        { xPct: 44.0, bottomPct: 35.0, scale: 0.73, halfWidthPct: 5.2, terrain: 'stairs' },
        { xPct: 39.0, bottomPct: 41.0, scale: 0.68, halfWidthPct: 4.2, terrain: 'trail' },
        { xPct: 46.5, bottomPct: 44.5, scale: 0.63, halfWidthPct: 3.8, terrain: 'trail' },
        { xPct: 58.0, bottomPct: 47.0, scale: 0.59, halfWidthPct: 3.4, terrain: 'trail' },
        { xPct: 58.0, bottomPct: 52.0, scale: 0.55, halfWidthPct: 3.0, terrain: 'trail' },
      ],
      baseCameraZoom: 1.32,
      screenAnchorX: 0.44,
      screenAnchorY: 0.77,
      aheadOffsetT: 0.046,
      foregroundTheme: 'highlands',
    },
    {
      sectionIndex: 1,
      id: 'highlands_grassy_trail',
      name: 'Grassy Highland Trail',
      subtitle: 'Monolith Descent Pass',
      imageSrc: REGION_3_PASS_ART,
      tStart: 0.25,
      tEnd: 0.5,
      localTStart: 0.0,
      localTEnd: 0.48,
      waypoints: REGION_3_PASS_WAYPOINTS,
      baseCameraZoom: 1.32,
      screenAnchorX: 0.42,
      screenAnchorY: 0.77,
      aheadOffsetT: 0.044,
      foregroundTheme: 'highlands',
    },
    {
      sectionIndex: 2,
      id: 'highlands_misty_pass',
      name: 'Misty Mountain Pass',
      subtitle: 'Waterfall Gorge Bridge',
      imageSrc: REGION_3_PASS_ART,
      tStart: 0.5,
      tEnd: 0.75,
      localTStart: 0.48,
      localTEnd: 1.0,
      waypoints: REGION_3_PASS_WAYPOINTS,
      baseCameraZoom: 1.34,
      screenAnchorX: 0.44,
      screenAnchorY: 0.76,
      aheadOffsetT: 0.042,
      foregroundTheme: 'highlands',
    },
    {
      sectionIndex: 3,
      id: 'highlands_crown_sanctuary',
      name: 'Crown Sanctuary Summit',
      subtitle: 'Waterfall Overlook Terrace',
      imageSrc: REGION_3_SANCTUARY_ART,
      tStart: 0.75,
      tEnd: 1.0,
      localTStart: 0.0,
      localTEnd: 1.0,
      waypoints: [
        { xPct: 54.0, bottomPct: 3.5, scale: 1.0, halfWidthPct: 8.8, terrain: 'stairs' },
        { xPct: 50.5, bottomPct: 10.5, scale: 0.93, halfWidthPct: 8.0, terrain: 'stairs' },
        { xPct: 38.5, bottomPct: 17.5, scale: 0.86, halfWidthPct: 7.0, terrain: 'trail' },
        { xPct: 31.0, bottomPct: 25.0, scale: 0.79, halfWidthPct: 6.0, terrain: 'trail' },
        { xPct: 26.0, bottomPct: 33.0, scale: 0.73, halfWidthPct: 5.2, terrain: 'trail' },
        { xPct: 29.0, bottomPct: 41.0, scale: 0.67, halfWidthPct: 4.5, terrain: 'trail' },
        { xPct: 34.0, bottomPct: 49.0, scale: 0.61, halfWidthPct: 4.2, terrain: 'courtyard' },
        { xPct: 42.5, bottomPct: 56.0, scale: 0.56, halfWidthPct: 4.5, terrain: 'courtyard' },
      ],
      baseCameraZoom: 1.34,
      screenAnchorX: 0.42,
      screenAnchorY: 0.77,
      aheadOffsetT: 0.042,
      foregroundTheme: 'highlands',
    },
  ],
};

// Backwards-compatible summary route map referencing each region's entrance configuration
export const REGION_TRAIL_ROUTES: Record<0 | 1 | 2 | 3, TrailRouteConfig> = {
  0: {
    regionName: 'Whispering Mossvale',
    waypoints: REGION_SECTIONS[0][0].waypoints,
    baseCameraZoom: REGION_SECTIONS[0][0].baseCameraZoom,
    screenAnchorX: REGION_SECTIONS[0][0].screenAnchorX,
    screenAnchorY: REGION_SECTIONS[0][0].screenAnchorY,
    aheadOffsetT: REGION_SECTIONS[0][0].aheadOffsetT,
  },
  1: {
    regionName: 'Sunken Lantern Marsh',
    waypoints: REGION_SECTIONS[1][0].waypoints,
    baseCameraZoom: REGION_SECTIONS[1][0].baseCameraZoom,
    screenAnchorX: REGION_SECTIONS[1][0].screenAnchorX,
    screenAnchorY: REGION_SECTIONS[1][0].screenAnchorY,
    aheadOffsetT: REGION_SECTIONS[1][0].aheadOffsetT,
  },
  2: {
    regionName: 'Windcarved Sandstone Ridge',
    waypoints: REGION_SECTIONS[2][0].waypoints,
    baseCameraZoom: REGION_SECTIONS[2][0].baseCameraZoom,
    screenAnchorX: REGION_SECTIONS[2][0].screenAnchorX,
    screenAnchorY: REGION_SECTIONS[2][0].screenAnchorY,
    aheadOffsetT: REGION_SECTIONS[2][0].aheadOffsetT,
  },
  3: {
    regionName: 'Starfall Summit',
    waypoints: REGION_SECTIONS[3][0].waypoints,
    baseCameraZoom: REGION_SECTIONS[3][0].baseCameraZoom,
    screenAnchorX: REGION_SECTIONS[3][0].screenAnchorX,
    screenAnchorY: REGION_SECTIONS[3][0].screenAnchorY,
    aheadOffsetT: REGION_SECTIONS[3][0].aheadOffsetT,
  },
};

export function getSectionAtGlobalT(
  locationIndex: 0 | 1 | 2 | 3,
  globalT: number
): EnvironmentSectionDef {
  const sections = REGION_SECTIONS[locationIndex];
  const clamped = Math.max(0, Math.min(1, globalT));
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    if (clamped < s.tEnd || i === sections.length - 1) {
      return s;
    }
  }
  return sections[0];
}

export function getSectionForNodeCursor(
  locationIndex: 0 | 1 | 2 | 3,
  nodeCursor: number,
  totalNodes = 8,
  nodes?: ReadonlyArray<TrailNode>
): EnvironmentSectionDef {
  const node = nodes && nodeCursor >= 0 && nodeCursor < nodes.length ? nodes[nodeCursor] : undefined;
  const t = node?.targetT ?? node?.stopT ?? nodeCursorToPathT(nodeCursor, totalNodes, nodes);
  return getSectionAtGlobalT(locationIndex, t);
}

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

function sampleRawPoint(
  pts: TrailRoutePoint[],
  t: number
): {
  xPct: number;
  bottomPct: number;
  scale: number;
  halfWidthPct: number;
  terrain: TrailTerrainType;
} {
  const clamped = Math.max(0, Math.min(1, t));
  const segCount = pts.length - 1;
  const scaled = clamped * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;

  const p0 = pts[Math.max(0, idx - 1)];
  const p1 = pts[idx];
  const p2 = pts[Math.min(segCount, idx + 1)];
  const p3 = pts[Math.min(segCount, idx + 2)];

  const hw1 = p1.halfWidthPct ?? 5.5;
  const hw2 = p2.halfWidthPct ?? 5.5;
  const halfWidthPct = Math.max(2.6, hw1 + (hw2 - hw1) * localT);
  const terrain =
    localT < 0.5 ? p1.terrain ?? 'trail' : p2.terrain ?? p1.terrain ?? 'trail';

  // Clamp Catmull-Rom against overshoot on tight curves and narrow bridges so the hero stays on the walkable path
  const rawX = catmullRom(p0.xPct, p1.xPct, p2.xPct, p3.xPct, localT);
  const minX = Math.min(p1.xPct, p2.xPct) - halfWidthPct * 0.35;
  const maxX = Math.max(p1.xPct, p2.xPct) + halfWidthPct * 0.35;
  const xPct = Math.max(minX, Math.min(maxX, rawX));

  const rawBottom = catmullRom(p0.bottomPct, p1.bottomPct, p2.bottomPct, p3.bottomPct, localT);
  const minBottom = Math.min(p1.bottomPct, p2.bottomPct) - 1.0;
  const maxBottom = Math.max(p1.bottomPct, p2.bottomPct) + 1.0;
  const bottomPct = Math.max(minBottom, Math.min(maxBottom, rawBottom));

  return {
    xPct,
    bottomPct,
    scale: Math.max(0.54, catmullRom(p0.scale, p1.scale, p2.scale, p3.scale, localT)),
    halfWidthPct,
    terrain,
  };
}

/**
 * Samples the exact position, walkable corridor half-width, terrain type, perspective scale,
 * tangent direction, facing, and slope lean at normalized global trail progress `t` (0..1).
 */
export function sampleRouteAt(
  locationIndex: 0 | 1 | 2 | 3,
  t: number
): TrailSample {
  const clampedT = Math.max(0, Math.min(1, t));
  const section = getSectionAtGlobalT(locationIndex, clampedT);
  const sectionSpan = Math.max(0.001, section.tEnd - section.tStart);
  const sectionProgress = Math.max(0, Math.min(1, (clampedT - section.tStart) / sectionSpan));
  const localT =
    section.localTStart + (section.localTEnd - section.localTStart) * sectionProgress;

  const current = sampleRawPoint(section.waypoints, localT);

  const eps = 0.02;
  const prev = sampleRawPoint(section.waypoints, Math.max(0, localT - eps));
  const next = sampleRawPoint(section.waypoints, Math.min(1, localT + eps));

  const tangentDx = next.xPct - prev.xPct;
  const tangentDy = next.bottomPct - prev.bottomPct;

  const facing: 'right' | 'left' = tangentDx < -0.18 ? 'left' : 'right';
  const len = Math.hypot(tangentDx, tangentDy) || 1;
  // Derive lean smoothly from actual route tangent & incline without sudden terrain-boundary jumps
  const inclineRatio = tangentDy / len;
  const slopeTiltDeg = Math.max(
    -5.5,
    Math.min(5.5, (tangentDx / len) * 3.2 + inclineRatio * 1.4)
  );

  return {
    t: clampedT,
    localT,
    xPct: current.xPct,
    bottomPct: current.bottomPct,
    scale: current.scale,
    halfWidthPct: current.halfWidthPct,
    terrain: current.terrain,
    tangentDx,
    tangentDy,
    facing,
    slopeTiltDeg,
    sectionIndex: section.sectionIndex,
    sectionId: section.id,
    sectionName: section.name,
    sectionImageSrc: section.imageSrc,
    sectionZoom: section.baseCameraZoom,
    sectionScreenAnchorX: section.screenAnchorX,
    sectionScreenAnchorY: section.screenAnchorY,
  };
}

/**
 * Samples slightly ahead along the SAME active section so camera look-ahead leads into bends
 * without jumping across section artwork boundaries.
 */
export function sampleSectionLookAhead(
  locationIndex: 0 | 1 | 2 | 3,
  globalT: number,
  aheadDelta = 0.045
): TrailSample {
  const section = getSectionAtGlobalT(locationIndex, globalT);
  const clampedSameSectionT = Math.min(section.tEnd - 0.004, globalT + aheadDelta);
  return sampleRouteAt(locationIndex, clampedSameSectionT);
}

/**
 * Unified Geographical Node & Leg Mapping across 4 connected sections:
 *   NODE_CURSOR_T_TABLE[k]      = start/entry `t` for leg k (entering Sections 0,1,2,3 at 0.012, 0.254, 0.504, 0.754!)
 *   LEG_STOP_T_TABLE[k]         = where the hero halts on the path before node k
 *   ENCOUNTER_TARGET_T_TABLE[k] = exact path `t` where obstacle/enemy k stands
 *   OBSTACLE_LANDING_T_TABLE[k] = landing `t` for obstacle k inside the SAME section as stop/target
 */
const NODE_CURSOR_T_TABLE = [
  0.012, 0.155, 0.254, 0.402, 0.504, 0.754, 0.868, 0.936, 0.99,
] as const;

const LEG_STOP_T_TABLE = [
  0.105, 0.205, 0.352, 0.448, 0.695, 0.832, 0.901, 0.962,
] as const;

const ENCOUNTER_TARGET_T_TABLE = [
  0.132, 0.228, 0.378, 0.472, 0.72, 0.85, 0.919, 0.978,
] as const;

const OBSTACLE_LANDING_T_TABLE = [
  0.155, 0.244, 0.402, 0.492, 0.744, 0.868, 0.936, 0.99,
] as const;

const SECTION_ENTRY_T_TABLE = [0.012, 0.254, 0.504, 0.754] as const;

export function getSectionEntryT(sectionIndex: 0 | 1 | 2 | 3): number {
  return SECTION_ENTRY_T_TABLE[sectionIndex];
}

export function nodeCursorToPathT(
  nodeCursor: number,
  totalNodes = 8,
  nodes?: TrailNode[]
): number {
  if (nodes && nodes.length > 0) {
    if (nodeCursor >= nodes.length) return 0.99;
    const idx = Math.max(0, Math.min(nodes.length - 1, Math.round(nodeCursor)));
    const customStart = nodes[idx]?.startT;
    if (typeof customStart === 'number' && Number.isFinite(customStart)) {
      return customStart;
    }
  }
  if (totalNodes === 8) {
    const idx = Math.max(0, Math.min(8, Math.round(nodeCursor)));
    return NODE_CURSOR_T_TABLE[idx];
  }
  const clamped = Math.max(0, Math.min(totalNodes, nodeCursor));
  return 0.012 + (clamped / totalNodes) * 0.978;
}

export function getLegStopT(
  nodeCursor: number,
  totalNodes = 8,
  nodes?: TrailNode[]
): number {
  if (nodes && nodes.length > 0) {
    const idx = Math.max(0, Math.min(nodes.length - 1, Math.round(nodeCursor)));
    const customStop = nodes[idx]?.stopT;
    if (typeof customStop === 'number' && Number.isFinite(customStop)) {
      return customStop;
    }
  }
  if (totalNodes === 8) {
    const idx = Math.max(0, Math.min(7, Math.round(nodeCursor)));
    return LEG_STOP_T_TABLE[idx];
  }
  return nodeCursorToPathT(Math.min(totalNodes, nodeCursor + 1), totalNodes);
}

export function getEngagementTargetT(
  locationIndex: 0 | 1 | 2 | 3,
  nodeCursor: number,
  nodes?: TrailNode[]
): number {
  if (nodes && nodes.length > 0) {
    const idx = Math.max(0, Math.min(nodes.length - 1, Math.round(nodeCursor)));
    const customTarget = nodes[idx]?.targetT;
    if (typeof customTarget === 'number' && Number.isFinite(customTarget)) {
      const stopT = getLegStopT(idx, nodes.length, nodes);
      const section = getSectionAtGlobalT(locationIndex, stopT);
      return Math.min(section.tEnd - 0.006, Math.max(stopT + 0.008, customTarget));
    }
  }
  const idx = Math.max(0, Math.min(7, Math.round(nodeCursor)));
  const heroStopT = LEG_STOP_T_TABLE[idx];
  const section = getSectionAtGlobalT(locationIndex, heroStopT);
  return Math.min(section.tEnd - 0.006, ENCOUNTER_TARGET_T_TABLE[idx]);
}

export function getObstacleLandingT(nodeCursor: number, nodes?: TrailNode[]): number {
  if (nodes && nodes.length > 0) {
    const idx = Math.max(0, Math.min(nodes.length - 1, Math.round(nodeCursor)));
    const customLanding = nodes[idx]?.landingT;
    if (typeof customLanding === 'number' && Number.isFinite(customLanding)) {
      return customLanding;
    }
  }
  const idx = Math.max(0, Math.min(7, Math.round(nodeCursor)));
  return OBSTACLE_LANDING_T_TABLE[idx];
}

export function getNextTrailTargetT(
  nodeCursor: number,
  totalNodes = 8,
  nodes?: TrailNode[]
): number {
  return nodeCursorToPathT(Math.min(totalNodes, nodeCursor + 1), totalNodes, nodes);
}

/**
 * Lightweight local deterministic PRNG for geographical node distribution.
 */
function pathRng(seed: number): () => number {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const REGION_SECTION_LAYOUT_POOLS: Record<
  0 | 1 | 2 | 3,
  readonly [number, number, number, number][]
> = {
  // Whispering Wilds: exact 2 + 2 + 1 obstacle distribution across the 3 progressions
  0: [
    [2, 2, 1, 3],
    [2, 3, 1, 2],
    [3, 2, 1, 2],
    [2, 1, 2, 3],
  ],
  // Crystal Hollow / Mossbridge: keep stone bridge sec 2 light (1-2 nodes), richer shores & cathedral
  1: [
    [2, 2, 1, 3],
    [1, 3, 1, 3],
    [2, 3, 1, 2],
    [1, 2, 2, 3],
  ],
  // Emberfall Ruins: open courtyards + multi-step climbs
  2: [
    [1, 2, 2, 3],
    [2, 2, 2, 2],
    [2, 1, 2, 3],
    [1, 3, 2, 2],
  ],
  // Moonveil Highlands: sweeping alpine passes + summit climb
  3: [
    [1, 2, 2, 3],
    [1, 3, 1, 3],
    [2, 1, 2, 3],
    [1, 2, 3, 2],
  ],
};

export interface NodePathPlacement {
  startT: number;
  stopT: number;
  targetT: number;
  landingT: number;
  rhythmKind: TrailRhythmKind;
}

/**
 * Generates varied, non-overlapping geographical path coordinates across all 4 sections
 * of a region so encounters vary rhythmically (longer scenic stretches vs closer threats)
 * while staying strictly inside calibrated walkable widths & same-section transitions.
 */
export function getRegionSectionCounts(
  runSeed: number,
  locationIndex: 0 | 1 | 2 | 3
): readonly [number, number, number, number] {
  const rng = pathRng((runSeed ^ ((locationIndex + 1) * 0x9e3779b1)) >>> 0);
  const pool = REGION_SECTION_LAYOUT_POOLS[locationIndex];
  return pool[Math.floor(rng() * pool.length)];
}

export function computeVariedLocationTrailCoordinates(
  runSeed: number,
  locationIndex: 0 | 1 | 2 | 3,
  sequence: ReadonlyArray<{ type: TrailNodeType; enemySlot?: 1 | 2 | 3 }>
): NodePathPlacement[] {
  const rng = pathRng((runSeed ^ ((locationIndex + 1) * 0x9e3779b1)) >>> 0);
  const pool = REGION_SECTION_LAYOUT_POOLS[locationIndex];
  const counts = pool[Math.floor(rng() * pool.length)];

  const placements: NodePathPlacement[] = [];
  let globalNodeIdx = 0;

  for (let secIdx = 0 as 0 | 1 | 2 | 3; secIdx < 4; secIdx = (secIdx + 1) as 0 | 1 | 2 | 3) {
    const count = counts[secIdx];
    const secStart = SECTION_ENTRY_T_TABLE[secIdx];
    const secEnd = secIdx === 3 ? 0.99 : (secIdx + 1) * 0.25 - 0.008;
    const totalBudget = secEnd - secStart;

    const minWalk = 0.036;
    const engageGap =
      locationIndex === 0
        ? count === 1
          ? 0.032
          : count === 2
          ? 0.028
          : 0.022
        : count === 1
        ? 0.022
        : 0.018;
    const landGap = count === 1 ? 0.018 : 0.014;
    const minSlotSpan = minWalk + engageGap + landGap;
    const extraBudget = Math.max(0, totalBudget - count * minSlotSpan);

    // Create varied non-uniform leg weights (creates genuine contrast between scenic stretches & tighter follows)
    const rawWeights = Array.from({ length: count }, (_, idx) => {
      const nodeMeta = sequence[globalNodeIdx + idx];
      const prevMeta = globalNodeIdx + idx > 0 ? sequence[globalNodeIdx + idx - 1] : null;
      const baseJitter = 0.35 + rng() * 1.45;
      // Give final Shrine Guardian / solo scenic legs a touch more dramatic approach
      if (count === 1) return 1.0;
      if (nodeMeta?.enemySlot === 3) return baseJitter * 1.15;
      // Ensure extra breathing room when transitioning between an obstacle and an enemy
      if (prevMeta && nodeMeta && prevMeta.type !== nodeMeta.type) {
        return Math.max(0.65, baseJitter) * 1.12;
      }
      return baseJitter;
    });
    const weightSum = rawWeights.reduce((acc, w) => acc + w, 0) || 1;

    let cursorStart: number = secStart;
    for (let i = 0; i < count; i++) {
      const nodeIdx = globalNodeIdx;
      const isVeryLast = nodeIdx === sequence.length - 1;
      const share = (rawWeights[i] / weightSum) * extraBudget;
      const walkSpan = minWalk + share;

      let candidateStop = Number((cursorStart + walkSpan).toFixed(4));
      const candidateTarget = Number((candidateStop + engageGap).toFixed(4));
      let candidateLanding = isVeryLast
        ? 0.99
        : Number((candidateTarget + landGap).toFixed(4));

      // Keep every stop/target/landing strictly inside this connected section
      const maxTarget = secEnd - (isVeryLast ? 0.012 : landGap + 0.002);
      const boundedTarget = Math.min(maxTarget, Math.max(cursorStart + 0.028, candidateTarget));
      candidateStop = Math.min(boundedTarget - 0.014, candidateStop);
      candidateStop = Math.max(cursorStart + 0.018, candidateStop);

      if (!isVeryLast) {
        candidateLanding = Math.min(secEnd, Math.max(boundedTarget + 0.008, candidateLanding));
      }

      const stopSample = sampleRouteAt(locationIndex, candidateStop);
      const targetSample = sampleRouteAt(locationIndex, boundedTarget);

      let rhythmKind: TrailRhythmKind = 'landmark';
      if (isVeryLast) rhythmKind = 'climax';
      else if (targetSample.terrain === 'bridge') rhythmKind = 'bridge_crossing';
      else if (candidateStop - cursorStart >= 0.095) rhythmKind = 'scenic_stretch';
      else if (candidateStop - cursorStart <= 0.056) rhythmKind = 'close_follow';

      // Verify same-section invariant defensively
      const finalStart = Number(cursorStart.toFixed(4));
      const finalStop = Number(
        (stopSample.sectionIndex === secIdx ? candidateStop : secStart + 0.02).toFixed(4)
      );
      const finalTarget = Number(boundedTarget.toFixed(4));
      const finalLanding = Number(candidateLanding.toFixed(4));

      placements.push({
        startT: finalStart,
        stopT: finalStop,
        targetT: finalTarget,
        landingT: finalLanding,
        rhythmKind,
      });

      cursorStart = finalLanding;
      globalNodeIdx += 1;
    }
  }

  return placements;
}

export interface ObstacleFootprint {
  widthPx: number;
  heightPx: number;
  angleDeg: number;
  spansPathRatio: number;
}

interface RegionObstacleProfile {
  widthScale: number;
  heightScale: number;
  minWidthRatio: number;
  maxWidthRatio: number;
}

const REGION_OBSTACLE_PROFILES: Record<0 | 1 | 2 | 3, RegionObstacleProfile> = {
  // Region 0 (Whispering Wilds): reference baseline proportions
  0: { widthScale: 1.0, heightScale: 1.0, minWidthRatio: 0.35, maxWidthRatio: 0.56 },
  // Region 1 (Mossbridge): tighter bridge & stair clearance so obstacles stay inside railings
  1: { widthScale: 0.9, heightScale: 0.96, minWidthRatio: 0.28, maxWidthRatio: 0.48 },
  // Region 2 (Emberfall Ruins): cap wide courtyard stretch while keeping ruined boulders imposing
  2: { widthScale: 0.88, heightScale: 1.04, minWidthRatio: 0.32, maxWidthRatio: 0.5 },
  // Region 3 (Moonveil Highlands): balanced for narrow mountain passes and crystal stairs
  3: { widthScale: 0.92, heightScale: 0.98, minWidthRatio: 0.29, maxWidthRatio: 0.48 },
};

/**
 * Computes path-blocking obstacle dimensions and local spline orientation calibrated
 * per region so logs, briars, and boulders fit each environment's pattern art,
 * span the walkable path without overhanging narrow bridges/ledges, and align with slopes.
 */
export function computeObstacleFootprint(
  sample: Pick<TrailSample, 'halfWidthPct' | 'scale' | 'terrain' | 'tangentDx' | 'tangentDy' | 'slopeTiltDeg'>,
  visualType: 'tree' | 'briar' | 'barrier' | 'hole' | 'gap',
  worldWidthPx: number,
  worldHeightPx: number,
  locationIndex: 0 | 1 | 2 | 3 = 0
): ObstacleFootprint {
  const profile = REGION_OBSTACLE_PROFILES[locationIndex];
  const pathWidthPx = ((sample.halfWidthPct * 2) / 100) * worldWidthPx;
  const unscaledPathW = pathWidthPx / Math.max(0.55, sample.scale);
  const isBridge = sample.terrain === 'bridge';

  const baseSpanRatio =
    visualType === 'tree'
      ? isBridge
        ? 0.92
        : 1.12
      : visualType === 'briar'
      ? isBridge
        ? 0.9
        : 1.04
      : isBridge
      ? 0.86
      : 0.92;

  const spanRatio = baseSpanRatio * profile.widthScale;
  const minWidthPx = isBridge ? unscaledPathW * 0.78 : worldHeightPx * profile.minWidthRatio;
  const maxWidthPx = isBridge ? unscaledPathW * 0.96 : worldHeightPx * profile.maxWidthRatio;

  const rawWidthPx = Math.max(minWidthPx, unscaledPathW * spanRatio);
  const widthPx = Math.max(Math.ceil(minWidthPx), Math.round(Math.min(maxWidthPx, rawWidthPx)));
  const baseHeightFactor =
    visualType === 'tree' ? 0.23 : visualType === 'briar' ? 0.24 : 0.26;
  const heightPx = Math.round(worldHeightPx * baseHeightFactor * profile.heightScale);

  const safeDx = Math.abs(sample.tangentDx) < 0.08 ? (sample.tangentDx < 0 ? -0.08 : 0.08) : sample.tangentDx;
  const pathAngleDeg = Math.atan2(-sample.tangentDy, safeDx) * (180 / Math.PI);

  const rawAngle =
    visualType === 'barrier' || visualType === 'hole'
      ? sample.slopeTiltDeg * 0.75
      : sample.slopeTiltDeg * 1.15 + pathAngleDeg * 0.14;
  const maxTilt = visualType === 'barrier' || visualType === 'hole' ? 8 : 14;
  const angleDeg = Number(Math.max(-maxTilt, Math.min(maxTilt, rawAngle)).toFixed(2));

  return {
    widthPx,
    heightPx,
    angleDeg,
    spansPathRatio: spanRatio,
  };
}

export type ObstacleVisibilityStage =
  | 'off_section'
  | 'distant'
  | 'approaching'
  | 'interaction_ready';

export interface ObstacleVisibilityEval {
  stage: ObstacleVisibilityStage;
  legProgress: number;
  atmosphericMistRatio: number;
  foregroundScrimRatio: number;
  shouldRender: boolean;
}

/**
 * Evaluates natural 3-stage geographical emergence for an obstacle already placed at `targetT`:
 *   Stage 1 ('distant'): visible further up the route from the moment hero enters the section (no sudden pop-in)
 *   Stage 2 ('approaching'): steadily nears foreground as camera follows hero along spline
 *   Stage 3 ('interaction_ready'): hero reaches standoff distance `stopT`
 */
export function evaluateObstacleVisibilityStage(params: {
  heroT: number;
  startT: number;
  stopT: number;
  targetT: number;
  heroSectionIndex: number;
  targetSectionIndex: number;
  scene: 'JOURNEY' | 'OBSTACLE' | string;
}): ObstacleVisibilityEval {
  const { heroT, startT, stopT, targetT, heroSectionIndex, targetSectionIndex, scene } =
    params;

  if (scene === 'OBSTACLE') {
    return {
      stage: 'interaction_ready',
      legProgress: 1,
      atmosphericMistRatio: 0,
      foregroundScrimRatio: 0,
      shouldRender: true,
    };
  }

  if (heroSectionIndex !== targetSectionIndex || targetT <= heroT - 0.004) {
    return {
      stage: 'off_section',
      legProgress: 0,
      atmosphericMistRatio: 0.45,
      foregroundScrimRatio: 0.35,
      shouldRender: false,
    };
  }

  const span = Math.max(0.001, stopT - startT);
  const legProgress = Math.max(0, Math.min(1, (heroT - startT) / span));

  if (legProgress >= 0.985 || heroT >= stopT - 0.002) {
    return {
      stage: 'interaction_ready',
      legProgress: 1,
      atmosphericMistRatio: 0,
      foregroundScrimRatio: 0,
      shouldRender: true,
    };
  }

  if (legProgress >= 0.46) {
    const t = (legProgress - 0.46) / 0.525;
    return {
      stage: 'approaching',
      legProgress,
      atmosphericMistRatio: Number((0.18 * (1 - t)).toFixed(3)),
      foregroundScrimRatio: Number((0.12 * (1 - t)).toFixed(3)),
      shouldRender: true,
    };
  }

  const distT = legProgress / 0.46;
  return {
    stage: 'distant',
    legProgress,
    atmosphericMistRatio: Number((0.36 - distT * 0.18).toFixed(3)),
    foregroundScrimRatio: Number((0.22 - distT * 0.1).toFixed(3)),
    shouldRender: true,
  };
}

/**
 * Computes the target path progress `t` for an obstacle, enemy, chest, or campfire
 * positioned cleanly ahead of the hero inside the SAME connected environment section.
 */
export function getAheadTargetT(
  locationIndex: 0 | 1 | 2 | 3,
  heroT: number
): number {
  const section = getSectionAtGlobalT(locationIndex, heroT);
  return Math.min(section.tEnd - 0.006, heroT + section.aheadOffsetT);
}

/**
 * Single-source-of-truth corridor boundary helper: clamps any world X coordinate
 * strictly inside the calibrated walkable surface width (`±halfWidthPct * marginRatio`).
 */
export function clampToWalkableCorridor(
  sample: Pick<TrailSample, 'xPct' | 'halfWidthPct' | 'terrain'>,
  targetX: number,
  marginRatio = 0.85
): number {
  const effectiveRatio = sample.terrain === 'bridge' ? Math.min(marginRatio, 0.55) : marginRatio;
  const maxOffset = Math.max(0.8, sample.halfWidthPct * effectiveRatio);
  const clampedToCorridor = Math.max(
    sample.xPct - maxOffset,
    Math.min(sample.xPct + maxOffset, targetX)
  );
  return Math.max(5, Math.min(95, clampedToCorridor));
}

export function isPointInsideWalkableCorridor(
  sample: Pick<TrailSample, 'xPct' | 'halfWidthPct'>,
  targetX: number,
  marginRatio = 1.0
): boolean {
  return Math.abs(targetX - sample.xPct) <= sample.halfWidthPct * marginRatio + 0.001;
}

/**
 * Samples the hero's exact curved-path position during obstacle traversal
 * (approach -> takeoff -> jump/strike over obstacle -> landing strictly ON the path beyond
 * inside the same environment section).
 */
export function sampleObstacleTraversalAt(
  locationIndex: 0 | 1 | 2 | 3,
  nodeCursor: number,
  heroAdvanceRatio: number,
  lateralArcPct = 0,
  nodes?: TrailNode[]
): TrailSample & { boundedX: number } {
  const stopT = getLegStopT(nodeCursor, 8, nodes);
  const targetT = getEngagementTargetT(locationIndex, nodeCursor, nodes);
  const landingT = getObstacleLandingT(nodeCursor, nodes);

  let t: number;
  if (heroAdvanceRatio <= 1.0) {
    t = stopT + (targetT - stopT) * Math.max(0, heroAdvanceRatio);
  } else {
    const postU = Math.max(0, Math.min(1.06, (heroAdvanceRatio - 1.0) / 0.86));
    t = targetT + (landingT - targetT) * postU;
  }

  const sample = sampleRouteAt(locationIndex, Math.min(0.992, Math.max(0, t)));
  const maxSafeSideOffset = sample.halfWidthPct * 0.55;
  const boundedLateral = Math.max(
    -maxSafeSideOffset,
    Math.min(maxSafeSideOffset, lateralArcPct)
  );

  return {
    ...sample,
    boundedX: clampToWalkableCorridor(sample, sample.xPct + boundedLateral, 0.65),
  };
}

export interface EngagementPositions {
  heroX: number;
  heroBottom: number;
  heroScale: number;
  targetX: number;
  targetBottom: number;
  targetScale: number;
}

/**
 * Positions hero and engaged object/enemy strictly inside the calibrated walkable corridor
 * (`±halfWidthPct * 0.42`) without ever pushing either sprite onto surrounding grass, trees,
 * water, or bridge rails.
 */
export function computeEngagementPositions(
  heroSample: TrailSample,
  aheadSample: TrailSample,
  activeSeparationFactor = 1
): EngagementPositions {
  const rawDx = aheadSample.xPct - heroSample.xPct;
  const rawDy = Math.abs(aheadSample.bottomPct - heroSample.bottomPct);
  const absDx = Math.abs(rawDx);

  // If horizontal or depth separation already reads cleanly, stand directly on the centerline
  if (absDx >= 8.5 || rawDy >= 6.5 || activeSeparationFactor <= 0) {
    return {
      heroX: heroSample.xPct,
      heroBottom: heroSample.bottomPct,
      heroScale: heroSample.scale,
      targetX: aheadSample.xPct,
      targetBottom: aheadSample.bottomPct,
      targetScale: aheadSample.scale,
    };
  }

  // Otherwise apply only a gentle inner-curb lane offset bounded strictly within each road half-width
  const heroMaxShift = Math.max(0, (heroSample.halfWidthPct - 2.6) * 0.45);
  const targetMaxShift = Math.max(0, (aheadSample.halfWidthPct - 2.6) * 0.45);
  const spreadDir = rawDx < 0 ? -1 : 1;
  const shiftHero = Math.min(heroMaxShift, 2.4 * activeSeparationFactor);
  const shiftTarget = Math.min(targetMaxShift, 2.4 * activeSeparationFactor);

  return {
    heroX: clampToWalkableCorridor(heroSample, heroSample.xPct - spreadDir * shiftHero, 0.45),
    heroBottom: heroSample.bottomPct,
    heroScale: heroSample.scale,
    targetX: clampToWalkableCorridor(aheadSample, aheadSample.xPct + spreadDir * shiftTarget, 0.45),
    targetBottom: aheadSample.bottomPct,
    targetScale: aheadSample.scale,
  };
}

export interface HidingWorldPlacement {
  heroStartX: number;
  heroStartBottom: number;
  heroStartScale: number;
  coverX: number;
  coverBottom: number;
  coverScale: number;
  behindCoverX: number;
  behindCoverBottom: number;
  coverMaxLateralOffset: number;
  enemyFarX: number;
  enemyFarBottom: number;
  enemyMidX: number;
  enemyMidBottom: number;
  enemyNearCoverX: number;
  enemyNearCoverBottom: number;
}

/**
 * Anchors the single hiding cover object, behind-cover crouching spot, and enemy patrol path
 * strictly along calibrated walkable trail coordinates inside the active environment section.
 */
export function computeHidingWorldPlacement(
  locationIndex: 0 | 1 | 2 | 3,
  heroPathT: number
): HidingWorldPlacement {
  const section = getSectionAtGlobalT(locationIndex, heroPathT);
  const clampSecT = (t: number) =>
    Math.max(section.tStart + 0.012, Math.min(section.tEnd - 0.012, t));

  const heroPt = sampleRouteAt(locationIndex, clampSecT(heroPathT));

  // Pick a solid non-bridge trail shoulder near hero for the single cover prop
  const candidateCoverTs = [
    clampSecT(heroPathT - 0.016),
    clampSecT(heroPathT + 0.018),
    clampSecT(heroPathT - 0.036),
    clampSecT(heroPathT + 0.038),
    clampSecT(heroPathT - 0.075),
    clampSecT(heroPathT + 0.075),
  ];
  let coverPt = sampleRouteAt(locationIndex, candidateCoverTs[0]);
  for (const ct of candidateCoverTs) {
    const s = sampleRouteAt(locationIndex, ct);
    const betterGround = coverPt.terrain === 'bridge' && s.terrain !== 'bridge';
    const widerSameGround =
      (coverPt.terrain !== 'bridge' || s.terrain === 'bridge') &&
      s.halfWidthPct > coverPt.halfWidthPct + 0.4;
    if (betterGround || widerSameGround) {
      coverPt = s;
    }
  }

  // Place cover along the walkable path shoulder (never overhanging bridge railings into water)
  const shoulderRatio = coverPt.terrain === 'bridge' ? 0.35 : 0.65;
  const shoulderOffset = Math.min(coverPt.halfWidthPct * shoulderRatio, 3.8);
  const coverX = Math.max(
    12,
    Math.min(76, clampToWalkableCorridor(coverPt, coverPt.xPct - shoulderOffset, 0.82))
  );
  const coverBottom = Math.max(3.5, Math.min(54, coverPt.bottomPct + 0.4));

  const behindCoverX = Math.max(
    9.5,
    Math.min(coverX - 0.8, clampToWalkableCorridor(coverPt, coverX - 1.0, 0.92))
  );
  const behindCoverBottom = Math.max(4, Math.min(56, coverBottom + 0.6));

  const enemyFarPt = sampleRouteAt(locationIndex, clampSecT(coverPt.t + 0.088));
  const enemyMidPt = sampleRouteAt(locationIndex, clampSecT(coverPt.t + 0.048));
  const enemyNearPt = sampleRouteAt(locationIndex, clampSecT(coverPt.t + 0.022));

  const minClearGap = 5.4;
  const enemyNearCoverX = Math.max(
    coverX + minClearGap,
    Math.min(84, enemyNearPt.xPct + Math.min(enemyNearPt.halfWidthPct * 0.3, 1.8))
  );
  const enemyMidX = Math.max(enemyNearCoverX + 3.8, Math.min(88, enemyMidPt.xPct));
  const enemyFarX = Math.max(enemyMidX + 4.0, Math.min(92, enemyFarPt.xPct));

  return {
    heroStartX: Math.max(10, Math.min(88, heroPt.xPct)),
    heroStartBottom: Math.max(3.5, Math.min(56, heroPt.bottomPct)),
    heroStartScale: heroPt.scale,
    coverX,
    coverBottom,
    coverScale: coverPt.scale,
    behindCoverX,
    behindCoverBottom,
    coverMaxLateralOffset: coverPt.halfWidthPct,
    enemyFarX,
    enemyFarBottom: Math.max(3.5, Math.min(57, enemyFarPt.bottomPct)),
    enemyMidX,
    enemyMidBottom: Math.max(3.5, Math.min(57, enemyMidPt.bottomPct)),
    enemyNearCoverX,
    enemyNearCoverBottom: Math.max(3.5, Math.min(57, enemyNearPt.bottomPct)),
  };
}

export interface CampfireWorldPlacement {
  campX: number;
  campBottom: number;
  campScale: number;
  terrain: TrailTerrainType;
  halfWidthPct: number;
}

/**
 * Places the campfire + chair resting area on a coherent, non-bridge walkable trail shoulder or clearing
 * within the current environment section so neither campfire nor chair floats over water or foliage.
 */
export function computeCampfireWorldPlacement(
  locationIndex: 0 | 1 | 2 | 3,
  heroPathT: number,
  aheadSample: TrailSample
): CampfireWorldPlacement {
  const section = getSectionAtGlobalT(locationIndex, heroPathT);
  const clampSecT = (t: number) =>
    Math.max(section.tStart + 0.015, Math.min(section.tEnd - 0.015, t));

  let best = aheadSample;
  if (best.terrain === 'bridge' || best.halfWidthPct < 4.5) {
    const probes = [
      -0.04, 0.04, -0.08, 0.08, -0.12, 0.12, -0.16, 0.16, -0.2, 0.2,
    ];
    for (const dt of probes) {
      const candidate = sampleRouteAt(locationIndex, clampSecT(aheadSample.t + dt));
      if (candidate.terrain !== 'bridge' && candidate.halfWidthPct >= 4.4) {
        best = candidate;
        break;
      }
      const candidateSolidOverBridge =
        best.terrain === 'bridge' &&
        candidate.terrain !== 'bridge' &&
        candidate.halfWidthPct >= 2.8;
      const widerSameClass =
        (candidate.terrain !== 'bridge' || best.terrain === 'bridge') &&
        candidate.halfWidthPct > best.halfWidthPct &&
        !(best.terrain !== 'bridge' && candidate.terrain === 'bridge');
      if (candidateSolidOverBridge || widerSameClass) {
        best = candidate;
      }
    }
  }

  return {
    campX: Math.max(18, Math.min(82, clampToWalkableCorridor(best, best.xPct, 0.5))),
    campBottom: Math.max(3.5, Math.min(56, best.bottomPct)),
    campScale: best.scale,
    terrain: best.terrain,
    halfWidthPct: best.halfWidthPct,
  };
}

/**
 * Computes the real geographical arc-length (% of 16:9 canvas weighted for perspective depth)
 * and terrain-aware exploration pacing for a leg `[startT -> endT]`.
 */
export interface ArcLengthLut {
  locationIndex: 0 | 1 | 2 | 3;
  startT: number;
  endT: number;
  tValues: number[];
  cumDist: number[];
  totalArcLengthPct: number;
}

/**
 * Builds an arc-length lookup table between `startT` and `endT` so walking
 * at constant normalized fraction `u` produces constant world ground velocity
 * across straight paths, tight curves, bridges, stairs, and slopes.
 */
export function buildArcLengthLut(
  locationIndex: 0 | 1 | 2 | 3,
  startT: number,
  endT: number,
  segments = 64
): ArcLengthLut {
  const safeStart = Math.max(0, Math.min(1, startT));
  const safeEnd = Math.max(safeStart, Math.min(1, endT));
  const count = Math.max(8, segments);
  const tValues: number[] = new Array(count + 1);
  const cumDist: number[] = new Array(count + 1);

  tValues[0] = safeStart;
  cumDist[0] = 0;
  let prev = sampleRouteAt(locationIndex, safeStart);
  let total = 0;

  for (let i = 1; i <= count; i++) {
    const t = safeStart + ((safeEnd - safeStart) * i) / count;
    const cur = sampleRouteAt(locationIndex, t);
    const avgScale = Math.max(0.55, (cur.scale + prev.scale) * 0.5);
    const dx = (cur.xPct - prev.xPct) / avgScale;
    const dy = ((cur.bottomPct - prev.bottomPct) * 1.25) / avgScale;
    total += Math.hypot(dx, dy);
    tValues[i] = t;
    cumDist[i] = total;
    prev = cur;
  }

  return {
    locationIndex,
    startT: safeStart,
    endT: safeEnd,
    tValues,
    cumDist,
    totalArcLengthPct: total,
  };
}

/**
 * Maps a normalized arc-length fraction `u` (0..1) to the exact spline parameter `t`
 * so ground speed remains uniform regardless of waypoint spacing or curvature.
 */
export function mapArcFractionToPathT(lut: ArcLengthLut, arcFraction: number): number {
  const u = Math.max(0, Math.min(1, arcFraction));
  if (u <= 0) return lut.startT;
  if (u >= 1) return lut.endT;
  if (lut.totalArcLengthPct <= 0.0001) {
    return lut.startT + (lut.endT - lut.startT) * u;
  }

  const targetDist = u * lut.totalArcLengthPct;
  let lo = 0;
  let hi = lut.cumDist.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (lut.cumDist[mid] <= targetDist) lo = mid;
    else hi = mid;
  }

  const d0 = lut.cumDist[lo];
  const d1 = lut.cumDist[hi];
  const segSpan = Math.max(1e-6, d1 - d0);
  const alpha = (targetDist - d0) / segSpan;
  return lut.tValues[lo] + (lut.tValues[hi] - lut.tValues[lo]) * alpha;
}

/**
 * Smooth trapezoidal cruise curve: gentle 4% start/stop ramp with strictly
 * constant velocity across the middle 92% of the walk.
 */
export function computeUniformCruiseFraction(rawProgress: number): number {
  const r = Math.max(0, Math.min(1, rawProgress));
  const ramp = 0.04;
  const cruiseSpan = 1 - ramp; // total normalized area = 1 - ramp
  if (r < ramp) {
    return (0.5 * (r * r) / ramp) / cruiseSpan;
  }
  if (r <= 1 - ramp) {
    return (r - 0.5 * ramp) / cruiseSpan;
  }
  const rem = 1 - r;
  return 1 - (0.5 * (rem * rem) / ramp) / cruiseSpan;
}

export function computeLegWalkPacing(
  locationIndex: 0 | 1 | 2 | 3,
  startT: number,
  endT: number,
  speed: number,
  _nodeCursor: number
): {
  arcLengthPct: number;
  walkDurationMs: number;
  strideCycles: number;
  strideFrequencyHz: number;
} {
  const lut = buildArcLengthLut(locationIndex, startT, endT, 48);
  const arcLengthPct = lut.totalArcLengthPct;

  const clampedSpeed = Math.max(3, Math.min(20, speed));
  const speedNorm = (clampedSpeed - 3) / 17;
  // Consistent world velocity (world-% per second) independent of terrain type
  const worldSpeedPctPerSec = 4.2 + speedNorm * 2.1;

  const rawDurationMs = (arcLengthPct / worldSpeedPctPerSec) * 1000;
  const walkDurationMs = Math.round(Math.max(5000, Math.min(10800, rawDurationMs)));

  // Lock stride cycles directly to arc-length distance so feet never slide
  const strideWorldPct = 2.35;
  const strideCycles = Math.max(6, Number((arcLengthPct / strideWorldPct).toFixed(2)));
  const strideFrequencyHz = strideCycles / (walkDurationMs / 1000);

  return {
    arcLengthPct,
    walkDurationMs,
    strideCycles,
    strideFrequencyHz,
  };
}

/**
 * Computes the locked 16:9 world dimensions & pixel translation so the camera
 * smoothly tracks the character across both portrait mobile and wide desktop
 * viewports while guaranteeing zero exposed borders around the 16:9 artwork.
 */
export function computeTrailCamera(
  locationIndex: 0 | 1 | 2 | 3,
  focusSample: Pick<TrailSample, 'xPct' | 'bottomPct'> &
    Partial<Pick<TrailSample, 'sectionIndex'>>,
  viewportWidth: number,
  viewportHeight: number,
  extraZoom = 1
): TrailCameraState {
  const safeW = Math.max(240, viewportWidth);
  const safeH = Math.max(180, viewportHeight);
  const sectionIdx = focusSample.sectionIndex ?? 0;
  const section = REGION_SECTIONS[locationIndex][sectionIdx];
  const worldAspect = 16 / 9;

  // Minimum 16:9 box that completely covers the outer viewport
  const baseWorldWidth =
    safeW / safeH >= worldAspect ? safeW : safeH * worldAspect;
  const baseWorldHeight = baseWorldWidth / worldAspect;

  const zoom = Math.max(1, section.baseCameraZoom * extraZoom);
  const worldWidthPx = baseWorldWidth * zoom;
  const worldHeightPx = baseWorldHeight * zoom;

  // Focus slightly above the character's feet so head, weapon, and scenery ahead remain framed
  const targetXRatio = focusSample.xPct / 100;
  const targetYRatio = Math.max(
    0.08,
    Math.min(0.96, 1 - (focusSample.bottomPct + 9) / 100)
  );

  const desiredLeft = section.screenAnchorX * safeW - targetXRatio * worldWidthPx;
  const desiredTop = section.screenAnchorY * safeH - targetYRatio * worldHeightPx;

  // Clamp strictly inside [safeW - worldWidthPx, 0] and [safeH - worldHeightPx, 0]
  const minLeft = safeW - worldWidthPx;
  const minTop = safeH - worldHeightPx;

  const offsetX = Math.min(0, Math.max(minLeft, desiredLeft));
  const offsetY = Math.min(0, Math.max(minTop, desiredTop));

  const panRangeX = Math.abs(minLeft);
  const panRangeY = Math.abs(minTop);

  return {
    worldWidthPx,
    worldHeightPx,
    offsetX,
    offsetY,
    zoom,
    panProgressX: panRangeX > 1 ? Math.abs(offsetX) / panRangeX : 0.5,
    panProgressY: panRangeY > 1 ? Math.abs(offsetY) / panRangeY : 0.5,
  };
}

/**
 * Produces distinct, readable obstacle-clearing movement choreography
 * matched to the obstacle type.
 */
export function evaluateObstacleInteraction(
  visualType: ObstacleDef['visualType'],
  progress: number
): ObstacleInteractionPose {
  const p = Math.max(0, Math.min(1, progress));

  if (visualType === 'tree' || visualType === 'gap') {
    const jumpArc = Math.sin(p * Math.PI);
    return {
      dxPct: p * 6.5,
      jumpPx: jumpArc * 34,
      rotateDeg: Math.sin(p * Math.PI * 1.15) * 9,
      weaponAngleDelta: -18 * jumpArc,
      stridePhase: Math.sin(p * Math.PI * 2),
      impactBurst: p > 0.72,
    };
  }

  if (visualType === 'hole') {
    const dodgeBell = Math.sin(p * Math.PI);
    return {
      dxPct: p * 5.2,
      jumpPx: dodgeBell * 12,
      rotateDeg: dodgeBell * -7,
      weaponAngleDelta: -10 * dodgeBell,
      stridePhase: Math.sin(p * Math.PI * 3),
      impactBurst: p > 0.78,
    };
  }

  const lunge = p < 0.42 ? (p / 0.42) * 5.5 : 5.5 * (1 - (p - 0.42) / 0.58);
  const swingPhase =
    p < 0.28
      ? -(p / 0.28) * 32
      : p < 0.6
      ? -32 + ((p - 0.28) / 0.32) * 86
      : 54 * (1 - (p - 0.6) / 0.4);

  return {
    dxPct: lunge,
    jumpPx: p > 0.28 && p < 0.58 ? 6 : 0,
    rotateDeg: p > 0.28 && p < 0.6 ? 7 : 0,
    weaponAngleDelta: swingPhase,
    stridePhase: p < 0.3 ? Math.sin(p * Math.PI * 4) : 0.2,
    impactBurst: p >= 0.4 && p <= 0.72,
  };
}

/**
 * Couples character Speed (`state.speed`) cleanly to visual trail traversal tempo
 * without altering game step counts, XP, or Energy Cell awards.
 */
export function getVisualGaitForSpeed(speed: number): {
  walkDurationMs: number;
  strideFrequencyHz: number;
} {
  const clamped = Math.max(3, Math.min(20, speed));
  const normalized = (clamped - 3) / 17;
  return {
    walkDurationMs: Math.round(7600 - normalized * 2400),
    strideFrequencyHz: 1.75 + normalized * 0.85,
  };
}

export interface Level1ProgressionObstacle {
  id: string;
  targetT: number;
  visualType: ObstacleDef['visualType'];
  nodeIndex: number | null;
  lateralOffsetFactor: number;
}

const LEVEL1_FALLBACK_VISUALS: readonly ObstacleDef['visualType'][] = [
  'tree',
  'hole',
  'briar',
  'gap',
  'barrier',
];

/**
 * Returns the exact gameplay obstacles belonging to each of Level 1's 3 environment progressions:
 * - Progression 1 (sec 0): 2 obstacles
 * - Progression 2 (sec 1 + sec 2): 2 obstacles
 * - Progression 3 (sec 3): 1 obstacle
 * Total: 5 obstacles across the Forest location, already seated on the path from load.
 */
export function buildLevel1ProgressionObstacles(
  _runSeed: number,
  progressionIndex: 0 | 1 | 2,
  nodes: ReadonlyArray<TrailNode> = [],
  obstacleVisuals: ReadonlyArray<ObstacleDef['visualType']> = LEVEL1_FALLBACK_VISUALS
): Level1ProgressionObstacle[] {
  const tStart = progressionIndex === 0 ? 0 : progressionIndex === 1 ? 0.25 : 0.75;
  const tEnd = progressionIndex === 0 ? 0.25 : progressionIndex === 1 ? 0.75 : 1.01;
  const result: Level1ProgressionObstacle[] = [];

  for (const n of nodes) {
    if (n.type !== 'obstacle' || n.targetT === undefined) continue;
    if (n.targetT >= tStart && n.targetT < tEnd) {
      const slot = n.obstacleSlot ?? 0;
      const vt = obstacleVisuals[slot] ?? LEVEL1_FALLBACK_VISUALS[slot % LEVEL1_FALLBACK_VISUALS.length];
      result.push({
        id: `l1_prog${progressionIndex}_node_${n.nodeIndex}`,
        targetT: n.targetT,
        visualType: vt,
        nodeIndex: n.nodeIndex,
        lateralOffsetFactor: 0,
      });
    }
  }

  return result.sort((a, b) => a.targetT - b.targetT);
}
