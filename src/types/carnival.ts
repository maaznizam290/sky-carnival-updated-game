export type ActivityId =
  | 'welcome_carnival'
  | 'pinwheel_playground'
  | 'cloudboard_coast'
  | 'bubble_trouble'
  | 'great_sky_carnival'
  | `level_${number}`;

export type GameMode = 'adventure' | 'wind_rush' | 'free_play' | 'free_build';

export type SkinId = 'sky_breeze' | 'carnival_berry' | 'sunburst_gold' | 'starlight_violet';
export type HatId = 'none' | 'propeller_cap' | 'carnival_crown' | 'pilot_goggles' | 'cloud_halo';
export type CompanionId = 'pufflet' | 'pinwheel_sprite' | 'balloon_pup' | 'starling';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

// ---------------- SkyBuilder Construction Types ----------------

export type BuildToolType = 'cloud_bridge' | 'rope_ladder' | 'bounce_pad';

export type AnchorType =
  | 'bridge_start'
  | 'bridge_dest'
  | 'ladder_bottom'
  | 'ladder_top'
  | 'buildable_ground'
  | 'bounce_socket';

export interface AnchorPointDef {
  id: string;
  pos: Vec3;
  type: AnchorType;
  compatibleTools: BuildToolType[];
  maxSpanOrHeight: number;
  levelId: ActivityId;
  defaultRotY?: number;
  label?: string;
}

export interface AnchorRuntime {
  def: AnchorPointDef;
  occupiedByObjectId: string | null;
}

export interface ConstructionAllowance {
  cloud_bridge: number;
  rope_ladder: number;
  bounce_pad: number;
}

export interface BridgeSegment {
  index: number;
  center: Vec3;
  length: number;
  width: number;
  yaw: number;
  pitch: number;
}

export interface CloudBridge {
  id: string;
  tool: 'cloud_bridge';
  startAnchorId: string;
  endAnchorId: string;
  startPos: Vec3;
  endPos: Vec3;
  segments: BridgeSegment[];
  yaw: number;
  length: number;
  hasRailings: boolean;
  buildAnimProgress: number;
}

export interface LadderRung {
  index: number;
  pos: Vec3;
}

export interface RopeLadder {
  id: string;
  tool: 'rope_ladder';
  bottomAnchorId: string;
  topAnchorId: string;
  bottomPos: Vec3;
  topPos: Vec3;
  height: number;
  yaw: number;
  rungs: LadderRung[];
  buildAnimProgress: number;
}

export interface ConstructedBouncePad {
  id: string;
  tool: 'bounce_pad';
  anchorId: string;
  pos: Vec3;
  rotY: number;
  radius: number;
  impulseY: number;
  forwardImpulse: number;
  buildAnimProgress: number;
  bounceSquashTimer: number;
  predictedLanding: Vec3 | null;
}

export type BuildableObject = CloudBridge | RopeLadder | ConstructedBouncePad;

export interface PlacementPreviewState {
  tool: BuildToolType;
  valid: boolean;
  reason: string;
  startAnchorId: string | null;
  endAnchorId: string | null;
  targetAnchorId: string | null;
  rotY: number;
  previewObject: BuildableObject | null;
  trajectoryPoints: Vec3[];
  landingPoint: Vec3 | null;
}

export interface BuildModeHudState {
  active: boolean;
  selectedTool: BuildToolType | null;
  allowance: ConstructionAllowance;
  used: ConstructionAllowance;
  previewValid: boolean;
  previewReason: string;
  selectedStartAnchorId: string | null;
  selectedEndAnchorId: string | null;
  selectedTargetAnchorId: string | null;
  canConfirm: boolean;
  canUndo: boolean;
  constructedCount: number;
  nearDismantleId: string | null;
  tipText: string;
}

// ---------------- Existing Carnival World Types ----------------

export interface IslandPlatformDef {
  id: string;
  shape: 'cylinder' | 'box';
  pos: Vec3;
  /** For cylinder: x = radius, z = radius; for box: full width/depth */
  size: Vec3;
  topColor: string;
  trimColor?: string;
  rockColor?: string;
  hasCarnivalTent?: boolean;
  hasArch?: boolean;
  isCheckpoint?: boolean;
  unlockedById?: string;
  retractedOffset?: Vec3;
}

export interface MovingPlatformDef {
  id: string;
  size: Vec3;
  startPos: Vec3;
  endPos: Vec3;
  speed: number;
  phase?: number;
  color: string;
}

export interface BouncePadDef {
  id: string;
  pos: Vec3;
  radius: number;
  impulseY: number;
  color: string;
}

export interface WindLauncherDef {
  id: string;
  pos: Vec3;
  radius: number;
  launchVel: Vec3;
  label?: string;
}

export interface PinwheelDef {
  id: string;
  pos: Vec3;
  radius: number;
  activatesId: string;
  color: string;
}

export interface BalloonDef {
  id: string;
  pos: Vec3;
  radius: number;
  bounceY: number;
  color: string;
  stripeColor: string;
  bobAmp?: number;
  bobSpeed?: number;
}

export interface MovablePropDef {
  id: string;
  kind: 'beach_ball' | 'star_crate' | 'cushion_block';
  pos: Vec3;
  radius: number;
  color: string;
  lightweight: boolean;
  targetPadPos?: Vec3;
  unlocksId?: string;
}

export interface RingDef {
  id: string;
  pos: Vec3;
  radius: number;
  rotY: number;
  boostVel?: Vec3;
  isSecret?: boolean;
}

export interface CloudSurfTrackDef {
  id: string;
  points: Vec3[];
  speed: number;
  color: string;
}

export interface CollectibleDef {
  id: string;
  kind: 'token' | 'star' | 'secret_gem';
  pos: Vec3;
  unlockedById?: string;
}

export interface CarnivalStructureDef {
  id: string;
  kind: 'ferris_wheel' | 'tent' | 'flag_pole' | 'gate';
  pos: Vec3;
  rotY?: number;
  scale?: number;
  unlockedById?: string;
}

export interface SweeperObstacleDef {
  id: string;
  pos: Vec3;
  armLength: number;
  speed: number;
  doubleBar?: boolean;
  phase?: number;
  color: string;
}

export interface CrosswindZoneDef {
  id: string;
  pos: Vec3;
  size: Vec3;
  force: Vec3;
  color?: string;
}

export interface FragilePlatformDef {
  id: string;
  pos: Vec3;
  size: Vec3;
  breakDelay: number;
  respawnDelay: number;
  color: string;
}

export interface BumperOrbDef {
  id: string;
  center: Vec3;
  orbitRadiusX: number;
  orbitRadiusZ: number;
  speed: number;
  phase?: number;
  orbRadius: number;
  color: string;
}

export interface ActivityDef {
  id: ActivityId;
  order: number;
  worldIndex?: number;
  worldName?: string;
  difficultyRating?: number;
  title: string;
  subtitle: string;
  description: string;
  badgeIcon: string;
  accentColor: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  spawnPos: Vec3;
  finishPos: Vec3;
  parTimeSeconds: number;
  starThresholds: [number, number, number];
  unlockRequirementStars: number;
  featuredAbilities: string[];
  constructionAllowance: ConstructionAllowance;
  builderTip: string;
  anchors: AnchorPointDef[];
  platforms: IslandPlatformDef[];
  movingPlatforms: MovingPlatformDef[];
  bouncePads: BouncePadDef[];
  windLaunchers: WindLauncherDef[];
  pinwheels: PinwheelDef[];
  balloons: BalloonDef[];
  props: MovablePropDef[];
  rings: RingDef[];
  surfTracks: CloudSurfTrackDef[];
  collectibles: CollectibleDef[];
  structures: CarnivalStructureDef[];
  sweepers?: SweeperObstacleDef[];
  crosswinds?: CrosswindZoneDef[];
  fragilePlatforms?: FragilePlatformDef[];
  bumpers?: BumperOrbDef[];
}

export interface SkinDef {
  id: SkinId;
  name: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  gloveGlow: string;
  unlockCostTokens: number;
}

export interface HatDef {
  id: HatId;
  name: string;
  description: string;
  color: string;
  accentColor: string;
  unlockCostTokens: number;
}

export interface CompanionDef {
  id: CompanionId;
  name: string;
  description: string;
  bodyColor: string;
  accentColor: string;
  unlockCostTokens: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardTokens: number;
}

export interface GhostFrame {
  t: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface ActivityProgress {
  completed: boolean;
  stars: number; // 0..3
  bestScore: number;
  bestTimeSeconds: number | null;
  secretFound: boolean;
  ghostRun: GhostFrame[];
}

export interface GameSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
  cameraSensitivity: number;
  graphicsQuality: 'auto' | 'high' | 'balanced';
}

export interface SaveData {
  version: number;
  tokens: number;
  totalStuntPoints: number;
  highestCombo: number;
  bestStuntChain: number;
  equippedSkin: SkinId;
  equippedHat: HatId;
  equippedCompanion: CompanionId;
  unlockedSkins: SkinId[];
  unlockedHats: HatId[];
  unlockedCompanions: CompanionId[];
  unlockedTools: BuildToolType[];
  unlockedAchievements: string[];
  activities: Record<ActivityId, ActivityProgress>;
  settings: GameSettings;
}

export interface HudSnapshot {
  activityId: ActivityId;
  mode: GameMode;
  elapsedSeconds: number;
  score: number;
  tokensCollected: number;
  tokensTotal: number;
  starsCollected: number;
  starsTotal: number;
  ringsCleared: number;
  ringsTotal: number;
  secretFound: boolean;
  stuntCombo: number;
  stuntPoints: number;
  lastStuntLabel: string;
  windJumpReady: boolean;
  gustCooldownRatio: number;
  pullActive: boolean;
  isSurfing: boolean;
  isClimbing: boolean;
  canInteractHint: string | null;
  checkpointIndex: number;
  ghostDeltaSeconds: number | null;
  hasGhost: boolean;
  finishReached: boolean;
  buildHud: BuildModeHudState;
}

export interface ActivityResult {
  activityId: ActivityId;
  mode: GameMode;
  elapsedSeconds: number;
  score: number;
  starsEarned: number;
  tokensEarned: number;
  stuntScore: number;
  maxCombo: number;
  secretFound: boolean;
  beatPersonalBest: boolean;
  beatGhost: boolean;
  ghostRun: GhostFrame[];
}
