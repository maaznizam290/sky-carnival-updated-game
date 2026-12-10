import { GameMode, GhostFrame, Vec3 } from './carnival';

// ---------------- Free Build: SkyBuilder Workshop Types ----------------

export type WorkshopTemplateId =
  | 'archipelago_starter'
  | 'twin_cliffs'
  | 'sky_arena'
  | 'empty_workshop';

export type WorkshopToolType =
  | 'cloud_bridge'
  | 'rope_ladder'
  | 'bounce_pad'
  | 'wooden_platform'
  | 'wooden_ramp'
  | 'floating_tower'
  | 'wind_launcher'
  | 'sky_zipline';

export interface WorkshopIslandPlatform {
  id: string;
  shape: 'cylinder' | 'box';
  pos: Vec3;
  size: Vec3;
  topColor: string;
  trimColor: string;
  rockColor: string;
}

export interface WorkshopTemplateDef {
  id: WorkshopTemplateId;
  name: string;
  subtitle: string;
  description: string;
  accentColor: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  spawnPos: Vec3;
  platforms: WorkshopIslandPlatform[];
  starterObjects: WorkshopObject[];
}

export interface WorkshopObject {
  id: string;
  tool: WorkshopToolType;
  pos: Vec3;
  rotY: number;
  scale: number;
  // Optional span/length/height tuning
  length?: number;
  height?: number;
  color?: string;
}

export interface WorkshopDesign {
  id: string;
  name: string;
  templateId: WorkshopTemplateId;
  objects: WorkshopObject[];
  lastModified: number;
  createdAt: number;
}

export type WorkshopModePhase = 'edit' | 'test';

export interface WorkshopHudState {
  designId: string;
  designName: string;
  templateId: WorkshopTemplateId;
  phase: WorkshopModePhase;
  selectedTool: WorkshopToolType;
  selectedObjectId: string | null;
  objectCount: number;
  maxObjects: number;
  canUndo: boolean;
  canRedo: boolean;
  previewValid: boolean;
  previewReason: string;
  dirty: boolean;
  statusBanner: string;
  isClimbing: boolean;
  isZiplining: boolean;
  windJumpReady: boolean;
}

// ---------------- Wind Rush: Cloudboard Grand Prix Types ----------------

export type RaceCourseId = 'pinwheel_sprint' | 'balloon_rapids' | 'storm_circuit';

export type RaceMedal = 'none' | 'bronze' | 'silver' | 'gold';

export interface RaceTrackSegment {
  id: string;
  start: Vec3;
  end: Vec3;
  width: number;
  color: string;
  curbColor: string;
  isShortcut?: boolean;
}

export interface RaceCheckpointDef {
  id: string;
  index: number;
  pos: Vec3;
  yaw: number;
  radius: number;
  isFinish?: boolean;
}

export interface RaceBoostRingDef {
  id: string;
  pos: Vec3;
  yaw: number;
  radius: number;
  boostSpeed: number;
}

export interface RaceWindTunnelDef {
  id: string;
  start: Vec3;
  end: Vec3;
  radius: number;
  boostForce: number;
}

export interface RaceObstacleDef {
  id: string;
  kind: 'pinwheel_gate' | 'floating_balloon' | 'rotating_sweeper' | 'dynamic_barrier';
  pos: Vec3;
  radius: number;
  color: string;
  stripeColor?: string;
  speed?: number;
  phase?: number;
  sweepLength?: number;
}

export interface RaceRampDef {
  id: string;
  pos: Vec3;
  yaw: number;
  width: number;
  length: number;
  height: number;
}

export interface RaceCourseDef {
  id: RaceCourseId;
  order: number;
  name: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  subtitle: string;
  description: string;
  accentColor: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  goldTime: number;
  silverTime: number;
  bronzeTime: number;
  spawnPos: Vec3;
  spawnYaw: number;
  segments: RaceTrackSegment[];
  checkpoints: RaceCheckpointDef[];
  boostRings: RaceBoostRingDef[];
  windTunnels: RaceWindTunnelDef[];
  obstacles: RaceObstacleDef[];
  ramps: RaceRampDef[];
}

export interface RaceCourseStats {
  courseId: RaceCourseId;
  bestTimeSeconds: number | null;
  bestMedal: RaceMedal;
  racesCompleted: number;
  bestTopSpeed: number;
  lastPlayedAt: number | null;
}

export interface RaceResult {
  courseId: RaceCourseId;
  finishTimeSeconds: number;
  medal: RaceMedal;
  isNewBest: boolean;
  beatGhost: boolean;
  topSpeedKmh: number;
  stuntsLanded: number;
  boostsHit: number;
  ghostRun: GhostFrame[];
}

export interface WindRushHudState {
  courseId: RaceCourseId;
  countdownSeconds: number; // >0 before GO!
  raceStarted: boolean;
  finished: boolean;
  elapsedSeconds: number;
  speedKmh: number;
  checkpointsPassed: number;
  checkpointsTotal: number;
  gustBoostCooldownRatio: number; // 0..1 (1 = ready)
  gustBoostActive: boolean;
  driftCharge: number; // 0..1
  grounded: boolean;
  inWindTunnel: boolean;
  hasGhost: boolean;
  ghostDeltaSeconds: number | null;
  currentPaceMedal: RaceMedal;
  lastCallout: string;
  stuntsLanded: number;
}

// ---------------- Free Play: Sky Playground Types ----------------

export type PlaygroundZoneId = 'bounce_beach' | 'pinwheel_park' | 'secret_cloud_village';

export interface PlaygroundZoneDef {
  id: PlaygroundZoneId;
  name: string;
  subtitle: string;
  description: string;
  accentColor: string;
  center: Vec3;
  radius: number;
  spawnPos: Vec3;
  highlights: string[];
}

export interface PlaygroundMushroomDef {
  id: string;
  zone: PlaygroundZoneId;
  pos: Vec3;
  radius: number;
  capColor: string;
  impulseY: number;
}

export interface PlaygroundBalloonDef {
  id: string;
  zone: PlaygroundZoneId;
  pos: Vec3;
  radius: number;
  color: string;
  stripeColor: string;
}

export interface PlaygroundWindmillDef {
  id: string;
  zone: PlaygroundZoneId;
  pos: Vec3;
  bladeLength: number;
  color: string;
}

export interface PlaygroundToyDef {
  id: string;
  zone: PlaygroundZoneId;
  kind: 'beach_ball' | 'star_cube' | 'chime_bell';
  pos: Vec3;
  radius: number;
  color: string;
  noteHz?: number;
}

export interface PlaygroundCreatureDef {
  id: string;
  name: string;
  species: string;
  zone: PlaygroundZoneId;
  pos: Vec3;
  color: string;
  accentColor: string;
  greeting: string;
}

export interface PlaygroundTreasureDef {
  id: string;
  name: string;
  zone: PlaygroundZoneId;
  pos: Vec3;
}

export interface PlaygroundSlideDef {
  id: string;
  zone: PlaygroundZoneId;
  points: Vec3[];
  color: string;
}

export interface PlaygroundDiscoverySave {
  discoveredZones: PlaygroundZoneId[];
  discoveredCreatures: string[];
  collectedTreasures: string[];
  mushroomBounces: number;
  balloonsPopped: number;
  windmillsSpun: number;
  slidesRidden: number;
}

export interface FreePlayHudState {
  currentZone: PlaygroundZoneId | null;
  currentZoneName: string;
  discoveredZones: PlaygroundZoneId[];
  discoveredCreatures: string[];
  totalCreatures: number;
  collectedTreasures: string[];
  totalTreasures: number;
  windJumpReady: boolean;
  pullActive: boolean;
  isSliding: boolean;
  stuntCombo: number;
  lastDiscoveryToast: string;
  interactionHint: string | null;
}

// ---------------- Shared Mode Navigation ----------------

export interface ModeDescriptor {
  id: GameMode;
  label: string;
  title: string;
  tagline: string;
}
