import {
  ActivityDef,
  ActivityResult,
  BalloonDef,
  BouncePadDef,
  BuildableObject,
  BuildToolType,
  BumperOrbDef,
  CloudBridge,
  CloudSurfTrackDef,
  CollectibleDef,
  ConstructedBouncePad,
  CrosswindZoneDef,
  FragilePlatformDef,
  GameMode,
  GhostFrame,
  HudSnapshot,
  IslandPlatformDef,
  MovablePropDef,
  MovingPlatformDef,
  PinwheelDef,
  RingDef,
  RopeLadder,
  SweeperObstacleDef,
  Vec3,
  WindLauncherDef,
} from '../types/carnival';
import { BuildModeController } from '../skybuilder/BuildModeController';
import { StuntScoringSystem } from './StuntScoringSystem';
import { WindAbilitySystem } from './WindAbilitySystem';

export interface PlayerInput {
  moveX: number; // -1..1 right
  moveZ: number; // -1..1 forward (positive = forward)
  cameraYaw: number;
  jumpPressed: boolean;
  gustPressed: boolean;
  windJumpPressed: boolean;
  pullHeld: boolean;
  stuntPressed: boolean;
  interactPressed: boolean;
}

export interface MovingPlatformRuntime {
  def: MovingPlatformDef;
  pos: Vec3;
  prevPos: Vec3;
  time: number;
}

export interface PinwheelRuntime {
  def: PinwheelDef;
  charge: number; // 0..1
  spinSpeed: number;
  angle: number;
  activated: boolean;
}

export interface PropRuntime {
  def: MovablePropDef;
  pos: Vec3;
  vel: Vec3;
  rotY: number;
  lockedOnPad: boolean;
}

export interface BalloonRuntime {
  def: BalloonDef;
  pos: Vec3;
  squashTimer: number;
}

export interface RingRuntime {
  def: RingDef;
  cleared: boolean;
}

export interface CollectibleRuntime {
  def: CollectibleDef;
  pos: Vec3;
  collected: boolean;
}

export interface PlatformRuntime {
  def: IslandPlatformDef;
  pos: Vec3;
  unlockProgress: number; // 0..1
}

export interface SweeperRuntime {
  def: SweeperObstacleDef;
  angle: number;
}

export interface FragilePlatformRuntime {
  def: FragilePlatformDef;
  state: 'solid' | 'shaking' | 'broken';
  timer: number;
}

export interface BumperRuntime {
  def: BumperOrbDef;
  pos: Vec3;
  angle: number;
  squashTimer: number;
}

export type SimulationEvent =
  | { type: 'jump' }
  | { type: 'wind_jump'; pos: Vec3 }
  | { type: 'gust_blast'; pos: Vec3; yaw: number }
  | { type: 'wind_pull'; pos: Vec3 }
  | { type: 'bounce'; pos: Vec3 }
  | { type: 'pinwheel'; pos: Vec3; completed: boolean }
  | { type: 'ring'; pos: Vec3 }
  | { type: 'stunt'; pos: Vec3; label: string }
  | { type: 'collect'; kind: 'token' | 'star' | 'secret_gem'; pos: Vec3 }
  | { type: 'unlock'; id: string; pos: Vec3 }
  | { type: 'build'; tool: BuildToolType; pos: Vec3 }
  | { type: 'dismantle'; pos: Vec3 }
  | { type: 'climb_start' }
  | { type: 'surf_start' }
  | { type: 'hazard_hit'; pos: Vec3 }
  | { type: 'fragile_break'; pos: Vec3 }
  | { type: 'respawn'; pos: Vec3 }
  | { type: 'finish' };

export function sampleCatmullRom(points: Vec3[], tRaw: number): { pos: Vec3; tangent: Vec3 } {
  const n = points.length;
  if (n === 0) return { pos: { x: 0, y: 0, z: 0 }, tangent: { x: 0, y: 0, z: -1 } };
  if (n === 1) return { pos: { ...points[0] }, tangent: { x: 0, y: 0, z: -1 } };

  const t = Math.max(0, Math.min(1, tRaw));
  const scaled = t * (n - 1);
  const idx = Math.min(n - 2, Math.floor(scaled));
  const u = scaled - idx;

  const p0 = points[Math.max(0, idx - 1)];
  const p1 = points[idx];
  const p2 = points[Math.min(n - 1, idx + 1)];
  const p3 = points[Math.min(n - 1, idx + 2)];

  const u2 = u * u;
  const u3 = u2 * u;

  const interp = (a: number, b: number, c: number, d: number) =>
    0.5 *
    (2 * b +
      (-a + c) * u +
      (2 * a - 5 * b + 4 * c - d) * u2 +
      (-a + 3 * b - 3 * c + d) * u3);

  const deriv = (a: number, b: number, c: number, d: number) =>
    0.5 *
    ((-a + c) +
      2 * (2 * a - 5 * b + 4 * c - d) * u +
      3 * (-a + 3 * b - 3 * c + d) * u2);

  const pos = {
    x: interp(p0.x, p1.x, p2.x, p3.x),
    y: interp(p0.y, p1.y, p2.y, p3.y),
    z: interp(p0.z, p1.z, p2.z, p3.z),
  };

  const tx = deriv(p0.x, p1.x, p2.x, p3.x);
  const ty = deriv(p0.y, p1.y, p2.y, p3.y);
  const tz = deriv(p0.z, p1.z, p2.z, p3.z);
  const len = Math.hypot(tx, ty, tz) || 1;

  return {
    pos,
    tangent: { x: tx / len, y: ty / len, z: tz / len },
  };
}

export class CarnivalSimulation {
  readonly activity: ActivityDef;
  readonly mode: GameMode;
  readonly windAbilities = new WindAbilitySystem();
  readonly stunts = new StuntScoringSystem();
  readonly builder: BuildModeController;

  playerPos: Vec3;
  playerVel: Vec3 = { x: 0, y: 0, z: 0 };
  playerYaw = Math.PI; // Facing -Z
  grounded = false;
  coyoteTimer = 0;
  stuntTimer = 0;
  stuntKind: 'none' | 'flip' | 'corkscrew' = 'none';
  landSquashTimer = 0;
  runCycle = 0;
  climbCycle = 0;

  surfingTrackId: string | null = null;
  surfT = 0;
  surfCooldown = 0;

  climbingLadderId: string | null = null;
  climbT = 0;
  climbCooldown = 0;
  bounceFlightTimer = 0;
  hazardInvulnTimer = 0;

  checkpointPos: Vec3;
  checkpointIndex = 0;

  elapsedSeconds = 0;
  baseScore = 0;
  tokensCollected = 0;
  starsCollected = 0;
  secretFound = false;
  finishReached = false;

  unlockedIds = new Set<string>();
  platforms: PlatformRuntime[] = [];
  movingPlatforms: MovingPlatformRuntime[] = [];
  pinwheels: PinwheelRuntime[] = [];
  props: PropRuntime[] = [];
  balloons: BalloonRuntime[] = [];
  rings: RingRuntime[] = [];
  collectibles: CollectibleRuntime[] = [];
  sweepers: SweeperRuntime[] = [];
  crosswinds: CrosswindZoneDef[] = [];
  fragilePlatforms: FragilePlatformRuntime[] = [];
  bumpers: BumperRuntime[] = [];

  ghostReference: GhostFrame[] = [];
  ghostSampleTimer = 0;
  recordedGhost: GhostFrame[] = [];
  events: SimulationEvent[] = [];

  private canInteractHint: string | null = null;

  constructor(
    activity: ActivityDef,
    mode: GameMode,
    ghostReference: GhostFrame[] = [],
    initialSandboxObjects: BuildableObject[] = []
  ) {
    this.activity = activity;
    this.mode = mode;
    this.ghostReference = ghostReference;
    this.playerPos = { ...activity.spawnPos };
    this.checkpointPos = { ...activity.spawnPos };
    this.builder = new BuildModeController(activity, mode, initialSandboxObjects);

    this.platforms = activity.platforms.map((def) => {
      const startUnlocked = !def.unlockedById;
      const offset =
        !startUnlocked && def.retractedOffset ? def.retractedOffset : { x: 0, y: 0, z: 0 };
      return {
        def,
        pos: {
          x: def.pos.x + offset.x,
          y: def.pos.y + offset.y,
          z: def.pos.z + offset.z,
        },
        unlockProgress: startUnlocked ? 1 : 0,
      };
    });

    this.movingPlatforms = activity.movingPlatforms.map((def) => ({
      def,
      pos: { ...def.startPos },
      prevPos: { ...def.startPos },
      time: def.phase ?? 0,
    }));

    this.pinwheels = activity.pinwheels.map((def) => ({
      def,
      charge: 0,
      spinSpeed: 0.4,
      angle: 0,
      activated: false,
    }));

    this.props = activity.props.map((def) => ({
      def,
      pos: { ...def.pos },
      vel: { x: 0, y: 0, z: 0 },
      rotY: 0,
      lockedOnPad: false,
    }));

    this.balloons = activity.balloons.map((def) => ({
      def,
      pos: { ...def.pos },
      squashTimer: 0,
    }));

    this.rings = activity.rings.map((def) => ({
      def,
      cleared: false,
    }));

    this.collectibles = activity.collectibles.map((def) => ({
      def,
      pos: { ...def.pos },
      collected: false,
    }));

    this.sweepers = (activity.sweepers ?? []).map((def) => ({
      def,
      angle: def.phase ?? 0,
    }));

    this.crosswinds = activity.crosswinds ?? [];

    this.fragilePlatforms = (activity.fragilePlatforms ?? []).map((def) => ({
      def,
      state: 'solid',
      timer: 0,
    }));

    this.bumpers = (activity.bumpers ?? []).map((def) => {
      const a = def.phase ?? 0;
      return {
        def,
        angle: a,
        pos: {
          x: def.center.x + Math.cos(a) * def.orbitRadiusX,
          y: def.center.y,
          z: def.center.z + Math.sin(a) * def.orbitRadiusZ,
        },
        squashTimer: 0,
      };
    });
  }

  // ---------------- SkyBuilder Controls ----------------

  selectBuildTool(tool: BuildToolType): void {
    this.builder.selectTool(tool, this.activity.platforms, this.unlockedIds, this.playerPos);
  }

  selectAnchor(anchorId: string): boolean {
    return this.builder.selectAnchor(anchorId, this.activity.platforms, this.unlockedIds);
  }

  autoSelectNearestAnchor(): boolean {
    return this.builder.autoSelectNearestCompatibleAnchor(
      this.playerPos,
      this.activity.platforms,
      this.unlockedIds
    );
  }

  rotateBouncePad(deltaRad: number): void {
    this.builder.rotateBouncePad(deltaRad, this.activity.platforms, this.unlockedIds);
  }

  confirmBuild(): BuildableObject | null {
    const built = this.builder.confirmBuild(this.activity.platforms, this.unlockedIds);
    if (!built) return null;

    let pos: Vec3;
    if (built.tool === 'cloud_bridge') {
      pos = {
        x: (built.startPos.x + built.endPos.x) * 0.5,
        y: (built.startPos.y + built.endPos.y) * 0.5,
        z: (built.startPos.z + built.endPos.z) * 0.5,
      };
    } else if (built.tool === 'rope_ladder') {
      pos = {
        x: (built.bottomPos.x + built.topPos.x) * 0.5,
        y: (built.bottomPos.y + built.topPos.y) * 0.5,
        z: (built.bottomPos.z + built.topPos.z) * 0.5,
      };
    } else {
      pos = { ...built.pos };
    }

    this.baseScore += 120;
    this.events.push({ type: 'build', tool: built.tool, pos });
    return built;
  }

  dismantleObject(objectId: string): BuildableObject | null {
    const removed = this.builder.dismantle(objectId);
    if (!removed) return null;
    if (this.climbingLadderId === removed.id) {
      this.climbingLadderId = null;
      this.climbCooldown = 0.4;
    }
    const pos =
      removed.tool === 'cloud_bridge'
        ? removed.startPos
        : removed.tool === 'rope_ladder'
          ? removed.bottomPos
          : removed.pos;
    this.events.push({ type: 'dismantle', pos: { ...pos } });
    return removed;
  }

  undoLastBuild(): BuildableObject | null {
    const removed = this.builder.undoLast();
    if (!removed) return null;
    if (this.climbingLadderId === removed.id) {
      this.climbingLadderId = null;
      this.climbCooldown = 0.4;
    }
    const pos =
      removed.tool === 'cloud_bridge'
        ? removed.startPos
        : removed.tool === 'rope_ladder'
          ? removed.bottomPos
          : removed.pos;
    this.events.push({ type: 'dismantle', pos: { ...pos } });
    return removed;
  }

  resetSandbox(): void {
    this.builder.resetAll();
    this.climbingLadderId = null;
    this.events.push({ type: 'dismantle', pos: { ...this.playerPos } });
  }

  // ---------------- Simulation Step ----------------

  step(dtRaw: number, input: PlayerInput): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.events.length = 0;

    if (
      this.finishReached &&
      this.mode !== 'free_play' &&
      this.mode !== 'free_build'
    ) {
      return;
    }

    this.elapsedSeconds += dt;
    this.stunts.update(dt);
    this.windAbilities.update(dt, this.grounded);
    this.builder.stepAnimations(dt);

    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.stuntTimer > 0) {
      this.stuntTimer = Math.max(0, this.stuntTimer - dt);
      if (this.stuntTimer === 0) this.stuntKind = 'none';
    }
    if (this.landSquashTimer > 0) this.landSquashTimer = Math.max(0, this.landSquashTimer - dt);
    if (this.surfCooldown > 0) this.surfCooldown = Math.max(0, this.surfCooldown - dt);
    if (this.climbCooldown > 0) this.climbCooldown = Math.max(0, this.climbCooldown - dt);
    if (this.bounceFlightTimer > 0) this.bounceFlightTimer = Math.max(0, this.bounceFlightTimer - dt);
    if (this.hazardInvulnTimer > 0) this.hazardInvulnTimer = Math.max(0, this.hazardInvulnTimer - dt);

    // Update unlocked platforms / bridges
    for (const plat of this.platforms) {
      if (plat.def.unlockedById && this.unlockedIds.has(plat.def.unlockedById)) {
        plat.unlockProgress = Math.min(1, plat.unlockProgress + dt * 2.2);
      }
      const off = plat.def.retractedOffset ?? { x: 0, y: 0, z: 0 };
      const inv = 1 - plat.unlockProgress;
      plat.pos.x = plat.def.pos.x + off.x * inv;
      plat.pos.y = plat.def.pos.y + off.y * inv;
      plat.pos.z = plat.def.pos.z + off.z * inv;
    }

    // Update moving platforms
    for (const mp of this.movingPlatforms) {
      mp.prevPos.x = mp.pos.x;
      mp.prevPos.y = mp.pos.y;
      mp.prevPos.z = mp.pos.z;
      mp.time += dt * mp.def.speed;
      const alpha = 0.5 - 0.5 * Math.cos(mp.time);
      mp.pos.x = mp.def.startPos.x + (mp.def.endPos.x - mp.def.startPos.x) * alpha;
      mp.pos.y = mp.def.startPos.y + (mp.def.endPos.y - mp.def.startPos.y) * alpha;
      mp.pos.z = mp.def.startPos.z + (mp.def.endPos.z - mp.def.startPos.z) * alpha;
    }

    // Update fragile cloud platforms
    for (const fp of this.fragilePlatforms) {
      if (fp.state === 'shaking') {
        fp.timer -= dt;
        if (fp.timer <= 0) {
          fp.state = 'broken';
          fp.timer = fp.def.respawnDelay;
          this.events.push({ type: 'fragile_break', pos: { ...fp.def.pos } });
        }
      } else if (fp.state === 'broken') {
        fp.timer -= dt;
        if (fp.timer <= 0) {
          fp.state = 'solid';
          fp.timer = 0;
        }
      }
    }

    // Update spinning sweepers & orbiting bumper orbs
    for (const sw of this.sweepers) {
      sw.angle += sw.def.speed * dt;
    }

    for (const bmp of this.bumpers) {
      bmp.angle += bmp.def.speed * dt;
      bmp.pos.x = bmp.def.center.x + Math.cos(bmp.angle) * bmp.def.orbitRadiusX;
      bmp.pos.y = bmp.def.center.y;
      bmp.pos.z = bmp.def.center.z + Math.sin(bmp.angle) * bmp.def.orbitRadiusZ;
      if (bmp.squashTimer > 0) bmp.squashTimer = Math.max(0, bmp.squashTimer - dt);
    }

    // Update balloons gentle bob
    for (const b of this.balloons) {
      const amp = b.def.bobAmp ?? 0.4;
      const spd = b.def.bobSpeed ?? 1.8;
      b.pos.y = b.def.pos.y + Math.sin(this.elapsedSeconds * spd) * amp;
      if (b.squashTimer > 0) b.squashTimer = Math.max(0, b.squashTimer - dt);
    }

    // Update pinwheels
    for (const pw of this.pinwheels) {
      if (!pw.activated && pw.charge > 0) {
        pw.charge = Math.max(0, pw.charge - dt * 0.08);
      }
      const targetSpeed = pw.activated ? 7.5 : 0.4 + pw.charge * 6.0;
      pw.spinSpeed += (targetSpeed - pw.spinSpeed) * Math.min(1, dt * 5);
      pw.angle += pw.spinSpeed * dt;
    }

    // Update Wind Pull state
    this.windAbilities.setPullActive(input.pullHeld);
    if (input.pullHeld) {
      this.applyWindPull(dt);
    }

    // Update Gust Blast
    if (input.gustPressed && this.windAbilities.triggerGustBlast()) {
      this.applyGustBlast();
    }

    // Update player movement (Cloud Surf vs Ladder Climb vs Normal 3D Platforming)
    if (this.surfingTrackId) {
      this.stepCloudSurf(dt, input);
    } else if (this.climbingLadderId) {
      this.stepLadderClimb(dt, input);
    } else {
      this.stepNormalMovement(dt, input);
    }

    // Update movable props physics
    this.stepProps(dt);

    // Check bounce pads, wind launchers, rings, collectibles, finish
    this.checkWorldInteractions(input);

    // Record ghost run every 0.12s
    this.ghostSampleTimer += dt;
    if (this.ghostSampleTimer >= 0.12) {
      this.ghostSampleTimer = 0;
      this.recordedGhost.push({
        t: Number(this.elapsedSeconds.toFixed(2)),
        x: Number(this.playerPos.x.toFixed(2)),
        y: Number(this.playerPos.y.toFixed(2)),
        z: Number(this.playerPos.z.toFixed(2)),
        yaw: Number(this.playerYaw.toFixed(2)),
      });
    }
  }

  private stepLadderClimb(dt: number, input: PlayerInput): void {
    const obj = this.builder.constructedObjects.find(
      (o): o is RopeLadder => o.tool === 'rope_ladder' && o.id === this.climbingLadderId
    );
    if (!obj) {
      this.climbingLadderId = null;
      return;
    }

    const climbSpeed = 5.2;
    const h = Math.max(2.0, obj.height);
    const dir = input.moveZ;
    this.climbT += (dir * climbSpeed * dt) / h;
    if (Math.abs(dir) > 0.1) {
      this.climbCycle += dt * 10 * Math.abs(dir);
    }

    const sinY = Math.sin(obj.yaw);
    const cosY = Math.cos(obj.yaw);

    // Reach Top -> step cleanly onto upper platform
    if (this.climbT >= 1.0) {
      this.climbingLadderId = null;
      this.climbCooldown = 0.65;
      this.playerPos = {
        x: obj.topPos.x + sinY * 1.15,
        y: obj.topPos.y + 0.12,
        z: obj.topPos.z + cosY * 1.15,
      };
      this.playerVel = { x: sinY * 2.5, y: 0, z: cosY * 2.5 };
      this.grounded = true;
      const s = this.stunts.registerStunt('Cliff Climber', 130);
      this.events.push({ type: 'stunt', pos: { ...this.playerPos }, label: s.label });
      return;
    }

    // Reach Bottom -> exit cleanly onto lower platform
    if (this.climbT <= 0.0 && dir < -0.1) {
      this.climbingLadderId = null;
      this.climbCooldown = 0.65;
      this.playerPos = {
        x: obj.bottomPos.x - sinY * 1.05,
        y: obj.bottomPos.y + 0.08,
        z: obj.bottomPos.z - cosY * 1.05,
      };
      this.playerVel = { x: 0, y: 0, z: 0 };
      this.grounded = true;
      return;
    }

    // Jump off ladder anytime
    if (input.jumpPressed) {
      this.climbingLadderId = null;
      this.climbCooldown = 0.55;
      this.playerVel = { x: -sinY * 4.5, y: 11.2, z: -cosY * 4.5 };
      this.grounded = false;
      this.events.push({ type: 'jump' });
      return;
    }

    this.climbT = Math.max(0.02, Math.min(0.99, this.climbT));
    this.playerPos = {
      x: obj.bottomPos.x + (obj.topPos.x - obj.bottomPos.x) * this.climbT - sinY * 0.42,
      y: obj.bottomPos.y + (obj.topPos.y - obj.bottomPos.y) * this.climbT - 0.5,
      z: obj.bottomPos.z + (obj.topPos.z - obj.bottomPos.z) * this.climbT - cosY * 0.42,
    };
    this.playerYaw = obj.yaw;
    this.playerVel = { x: 0, y: 0, z: 0 };
    this.grounded = false;
    this.windAbilities.refreshWindJump();
  }

  private stepCloudSurf(dt: number, input: PlayerInput): void {
    const track = this.activity.surfTracks.find((t) => t.id === this.surfingTrackId);
    if (!track) {
      this.surfingTrackId = null;
      return;
    }

    let approxLen = 0;
    for (let i = 1; i < track.points.length; i++) {
      const a = track.points[i - 1];
      const b = track.points[i];
      approxLen += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    }
    approxLen = Math.max(10, approxLen);

    this.surfT += (track.speed * dt) / approxLen;
    const sample = sampleCatmullRom(track.points, Math.min(1, this.surfT));

    this.playerPos.x = sample.pos.x;
    this.playerPos.y = sample.pos.y + 0.55;
    this.playerPos.z = sample.pos.z;
    this.playerYaw = Math.atan2(sample.tangent.x, sample.tangent.z);
    this.playerVel.x = sample.tangent.x * track.speed;
    this.playerVel.y = sample.tangent.y * track.speed;
    this.playerVel.z = sample.tangent.z * track.speed;
    this.grounded = false;
    this.windAbilities.refreshWindJump();

    if (input.stuntPressed && this.stuntTimer <= 0) {
      this.triggerStunt('Cloud Surf Flip', 140, 'corkscrew');
    }

    if (input.jumpPressed || this.surfT >= 1) {
      this.surfingTrackId = null;
      this.surfCooldown = 0.65;
      if (input.jumpPressed) {
        this.playerVel.y = Math.max(12.2, this.playerVel.y + 8.5);
        this.events.push({ type: 'jump' });
      } else {
        this.playerVel.y = Math.max(8.5, this.playerVel.y + 4.0);
        const s = this.stunts.registerStunt('Surf Dismount', 150);
        this.events.push({ type: 'stunt', pos: { ...this.playerPos }, label: s.label });
      }
    }
  }

  private stepNormalMovement(dt: number, input: PlayerInput): void {
    const maxSpeed = 10.2;
    const accel = this.grounded ? 52 : 28;
    const friction = this.grounded ? 14 : 2.5;

    const sinY = Math.sin(input.cameraYaw);
    const cosY = Math.cos(input.cameraYaw);
    const dirX = input.moveX * cosY - input.moveZ * sinY;
    const dirZ = -input.moveX * sinY - input.moveZ * cosY;
    const mag = Math.hypot(dirX, dirZ);

    if (mag > 0.05) {
      this.bounceFlightTimer = 0;
      const nx = dirX / mag;
      const nz = dirZ / mag;
      const clampedMag = Math.min(1, mag);
      const targetVx = nx * maxSpeed * clampedMag;
      const targetVz = nz * maxSpeed * clampedMag;

      this.playerVel.x += (targetVx - this.playerVel.x) * Math.min(1, accel * dt * 0.25);
      this.playerVel.z += (targetVz - this.playerVel.z) * Math.min(1, accel * dt * 0.25);

      const targetYaw = Math.atan2(nx, nz);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 14);
      if (this.grounded) {
        this.runCycle += dt * 11 * clampedMag;
      }
    } else if (this.grounded || this.bounceFlightTimer <= 0) {
      const damp = Math.max(0, 1 - friction * dt);
      this.playerVel.x *= damp;
      this.playerVel.z *= damp;
    }

    // Jump (with coyote time)
    if (input.jumpPressed && (this.grounded || this.coyoteTimer > 0)) {
      this.playerVel.y = 12.2;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.events.push({ type: 'jump' });
    }

    // Wind Jump (upward Gust Glove burst)
    if (input.windJumpPressed && this.windAbilities.triggerWindJump()) {
      this.playerVel.y = 14.8;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.stuntTimer = 0.35;
      this.stuntKind = 'corkscrew';
      const res = this.stunts.registerStunt('Wind Jump', 100);
      this.events.push({ type: 'wind_jump', pos: { ...this.playerPos } });
      this.events.push({ type: 'stunt', pos: { ...this.playerPos }, label: res.label });
    }

    // Mid-air stunt flip
    if (input.stuntPressed && !this.grounded && this.stuntTimer <= 0) {
      this.triggerStunt('Sky Flip', 120, 'flip');
    }

    // Gravity & Crosswind Zones
    for (const cw of this.crosswinds) {
      const halfW = cw.size.x * 0.5;
      const halfD = cw.size.z * 0.5;
      if (
        Math.abs(this.playerPos.x - cw.pos.x) <= halfW &&
        this.playerPos.y >= cw.pos.y - 0.4 &&
        this.playerPos.y <= cw.pos.y + cw.size.y &&
        Math.abs(this.playerPos.z - cw.pos.z) <= halfD
      ) {
        this.playerVel.x += cw.force.x * dt;
        this.playerVel.y += cw.force.y * dt;
        this.playerVel.z += cw.force.z * dt;
        this.canInteractHint = 'Crosswind Gust! Steer against the breeze!';
      }
    }

    this.playerVel.y -= 26.0 * dt;
    this.playerVel.y = Math.max(-32, this.playerVel.y);

    const prevY = this.playerPos.y;
    const wasGrounded = this.grounded;

    // Integrate position
    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.y += this.playerVel.y * dt;
    this.playerPos.z += this.playerVel.z * dt;

    // Resolve platform collisions
    this.grounded = false;
    const playerRadius = 0.55;

    for (const plat of this.platforms) {
      if (plat.unlockProgress < 0.85) continue;
      const topY = plat.pos.y;
      const bottomY = plat.pos.y - plat.def.size.y;

      let insideXZ = false;
      if (plat.def.shape === 'cylinder') {
        const dx = this.playerPos.x - plat.pos.x;
        const dz = this.playerPos.z - plat.pos.z;
        insideXZ = Math.hypot(dx, dz) <= plat.def.size.x + playerRadius * 0.45;
      } else {
        const halfW = plat.def.size.x * 0.5 + playerRadius * 0.45;
        const halfD = plat.def.size.z * 0.5 + playerRadius * 0.45;
        insideXZ =
          Math.abs(this.playerPos.x - plat.pos.x) <= halfW &&
          Math.abs(this.playerPos.z - plat.pos.z) <= halfD;
      }

      if (
        insideXZ &&
        prevY >= topY - 0.55 &&
        this.playerPos.y <= topY + 0.14 &&
        this.playerVel.y <= 0
      ) {
        this.playerPos.y = topY;
        this.playerVel.y = 0;
        this.grounded = true;
        if (plat.def.isCheckpoint) {
          this.updateCheckpoint(plat.def.id, { x: plat.pos.x, y: topY + 0.8, z: plat.pos.z });
        }
      } else if (insideXZ && this.playerPos.y < topY - 0.3 && this.playerPos.y > bottomY - 1.2) {
        if (plat.def.shape === 'cylinder') {
          const dx = this.playerPos.x - plat.pos.x;
          const dz = this.playerPos.z - plat.pos.z;
          const dist = Math.hypot(dx, dz) || 1;
          const pushR = plat.def.size.x + playerRadius * 0.5;
          if (dist < pushR) {
            this.playerPos.x = plat.pos.x + (dx / dist) * pushR;
            this.playerPos.z = plat.pos.z + (dz / dist) * pushR;
          }
        }
      }
    }

    // Resolve walkable collisions on constructed Cloud Bridges (continuous sloped deck)
    for (const obj of this.builder.constructedObjects) {
      if (obj.tool !== 'cloud_bridge' || obj.buildAnimProgress < 0.55) continue;
      this.resolveCloudBridgeCollision(obj, prevY);
    }

    // Moving platforms carry + collision
    for (const mp of this.movingPlatforms) {
      const topY = mp.pos.y + mp.def.size.y * 0.5;
      const halfW = mp.def.size.x * 0.5 + playerRadius * 0.45;
      const halfD = mp.def.size.z * 0.5 + playerRadius * 0.45;
      const insideXZ =
        Math.abs(this.playerPos.x - mp.pos.x) <= halfW &&
        Math.abs(this.playerPos.z - mp.pos.z) <= halfD;

      if (
        insideXZ &&
        prevY >= topY - 0.65 &&
        this.playerPos.y <= topY + 0.2 &&
        this.playerVel.y <= 0
      ) {
        this.playerPos.y = topY;
        this.playerVel.y = 0;
        this.grounded = true;
        this.playerPos.x += mp.pos.x - mp.prevPos.x;
        this.playerPos.y += mp.pos.y - mp.prevPos.y;
        this.playerPos.z += mp.pos.z - mp.prevPos.z;
      }
    }

    // Fragile cloud stepping platforms
    for (const fp of this.fragilePlatforms) {
      if (fp.state === 'broken') continue;
      const topY = fp.def.pos.y;
      const halfW = fp.def.size.x * 0.5 + playerRadius * 0.45;
      const halfD = fp.def.size.z * 0.5 + playerRadius * 0.45;
      const insideXZ =
        Math.abs(this.playerPos.x - fp.def.pos.x) <= halfW &&
        Math.abs(this.playerPos.z - fp.def.pos.z) <= halfD;
      if (
        insideXZ &&
        prevY >= topY - 0.55 &&
        this.playerPos.y <= topY + 0.16 &&
        this.playerVel.y <= 0
      ) {
        this.playerPos.y = topY;
        this.playerVel.y = 0;
        this.grounded = true;
        if (fp.state === 'solid') {
          fp.state = 'shaking';
          fp.timer = fp.def.breakDelay;
        }
      }
    }

    if (wasGrounded && !this.grounded && this.playerVel.y <= 0) {
      this.coyoteTimer = 0.15;
    }
    if (!wasGrounded && this.grounded) {
      this.landSquashTimer = 0.16;
      this.bounceFlightTimer = 0;
    }

    // Check Constructed Rope Ladder entry
    if (this.climbCooldown <= 0) {
      for (const obj of this.builder.constructedObjects) {
        if (obj.tool !== 'rope_ladder' || obj.buildAnimProgress < 0.55) continue;
        const dBot = Math.hypot(
          this.playerPos.x - obj.bottomPos.x,
          this.playerPos.y - obj.bottomPos.y,
          this.playerPos.z - obj.bottomPos.z
        );
        const dTop = Math.hypot(
          this.playerPos.x - obj.topPos.x,
          this.playerPos.y - obj.topPos.y,
          this.playerPos.z - obj.topPos.z
        );
        if (dBot < 1.85 && (input.moveZ > 0.15 || input.interactPressed)) {
          this.climbingLadderId = obj.id;
          this.climbT = 0.08;
          this.events.push({ type: 'climb_start' });
          break;
        }
        if (dTop < 1.85 && (input.moveZ < -0.15 || input.interactPressed)) {
          this.climbingLadderId = obj.id;
          this.climbT = 0.92;
          this.events.push({ type: 'climb_start' });
          break;
        }
      }
    }

    // Check Cloud Surf track entry
    if (this.surfCooldown <= 0) {
      for (const track of this.activity.surfTracks) {
        const startPt = track.points[0];
        const distStart = Math.hypot(
          this.playerPos.x - startPt.x,
          this.playerPos.y - startPt.y,
          this.playerPos.z - startPt.z
        );
        if (distStart < 3.0) {
          this.surfingTrackId = track.id;
          this.surfT = 0.02;
          this.events.push({ type: 'surf_start' });
          const res = this.stunts.registerStunt('Cloud Surf', 130);
          this.events.push({ type: 'stunt', pos: { ...this.playerPos }, label: res.label });
          break;
        }
      }
    }

    // Friendly fall safety respawn back to last checkpoint
    if (this.playerPos.y < -14) {
      this.playerPos = { ...this.checkpointPos };
      this.playerVel = { x: 0, y: 0, z: 0 };
      this.windAbilities.refreshWindJump();
      this.events.push({ type: 'respawn', pos: { ...this.playerPos } });
    }
  }

  private resolveCloudBridgeCollision(bridge: CloudBridge, prevY: number): void {
    const bdx = bridge.endPos.x - bridge.startPos.x;
    const bdz = bridge.endPos.z - bridge.startPos.z;
    const horizLen = Math.hypot(bdx, bdz);
    if (horizLen < 0.1) return;

    const fx = bdx / horizLen;
    const fz = bdz / horizLen;
    const rx = fz;
    const rz = -fx;

    const px = this.playerPos.x - bridge.startPos.x;
    const pz = this.playerPos.z - bridge.startPos.z;

    const along = px * fx + pz * fz;
    const lat = Math.abs(px * rx + pz * rz);

    if (along < -0.55 || along > horizLen + 0.55 || lat > 1.75) return;

    const t = Math.max(0, Math.min(1, along / horizLen));
    const deckY = bridge.startPos.y + (bridge.endPos.y - bridge.startPos.y) * t + 0.12;

    if (prevY >= deckY - 0.75 && this.playerPos.y <= deckY + 0.25 && this.playerVel.y <= 0) {
      this.playerPos.y = deckY;
      this.playerVel.y = 0;
      this.grounded = true;
    }
  }

  private triggerStunt(label: string, points: number, kind: 'flip' | 'corkscrew'): void {
    this.stuntTimer = 0.52;
    this.stuntKind = kind;
    const res = this.stunts.registerStunt(label, points);
    this.events.push({ type: 'stunt', pos: { ...this.playerPos }, label: res.label });
  }

  private applyGustBlast(): void {
    const fx = Math.sin(this.playerYaw);
    const fz = Math.cos(this.playerYaw);
    this.events.push({ type: 'gust_blast', pos: { ...this.playerPos }, yaw: this.playerYaw });

    for (const pw of this.pinwheels) {
      const dx = pw.def.pos.x - this.playerPos.x;
      const dy = pw.def.pos.y + 1.5 - this.playerPos.y;
      const dz = pw.def.pos.z - this.playerPos.z;
      const dist = Math.hypot(dx, dy, dz);
      const dot = dist > 0.01 ? (dx * fx + dz * fz) / Math.hypot(dx, dz || 1) : 1;
      if (dist < 11.5 && (dot > 0.25 || dist < 4.2)) {
        pw.charge = Math.min(1, pw.charge + 0.55);
        pw.spinSpeed = Math.max(pw.spinSpeed, 9.5);
        const wasActivated = pw.activated;
        if (pw.charge >= 1 && !pw.activated) {
          pw.activated = true;
          this.unlockedIds.add(pw.def.activatesId);
          this.baseScore += 200;
          const res = this.stunts.registerStunt('Pinwheel Power', 160);
          this.events.push({ type: 'stunt', pos: { ...pw.def.pos }, label: res.label });
          this.events.push({ type: 'unlock', id: pw.def.activatesId, pos: { ...pw.def.pos } });
        }
        this.events.push({
          type: 'pinwheel',
          pos: { ...pw.def.pos },
          completed: !wasActivated && pw.activated,
        });
      }
    }

    for (const prop of this.props) {
      if (prop.lockedOnPad) continue;
      const dx = prop.pos.x - this.playerPos.x;
      const dy = prop.pos.y - this.playerPos.y;
      const dz = prop.pos.z - this.playerPos.z;
      const dist = Math.hypot(dx, dy, dz);
      const horizDist = Math.hypot(dx, dz) || 1;
      const dot = (dx * fx + dz * fz) / horizDist;
      if (dist < 10.5 && (dot > 0.2 || dist < 3.6)) {
        const power = prop.def.lightweight ? 14.5 : 9.5;
        prop.vel.x += fx * power;
        prop.vel.y = Math.max(prop.vel.y, 4.5);
        prop.vel.z += fz * power;
        const res = this.stunts.registerStunt('Gust Smash', 75);
        this.events.push({ type: 'stunt', pos: { ...prop.pos }, label: res.label });
      }
    }
  }

  private applyWindPull(dt: number): void {
    const fx = Math.sin(this.playerYaw);
    const fz = Math.cos(this.playerYaw);
    const holdX = this.playerPos.x + fx * 2.2;
    const holdY = this.playerPos.y + 1.0;
    const holdZ = this.playerPos.z + fz * 2.2;

    this.events.push({ type: 'wind_pull', pos: { ...this.playerPos } });

    for (const prop of this.props) {
      if (!prop.def.lightweight || prop.lockedOnPad) continue;
      const dx = holdX - prop.pos.x;
      const dy = holdY - prop.pos.y;
      const dz = holdZ - prop.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 16.0 && dist > 0.35) {
        const pullSpeed = 12.0;
        prop.vel.x += ((dx / dist) * pullSpeed - prop.vel.x) * Math.min(1, dt * 6.5);
        prop.vel.y += ((dy / dist) * pullSpeed - prop.vel.y) * Math.min(1, dt * 6.5);
        prop.vel.z += ((dz / dist) * pullSpeed - prop.vel.z) * Math.min(1, dt * 6.5);
      }
    }

    for (const col of this.collectibles) {
      if (col.collected || col.def.kind !== 'token') continue;
      const dx = this.playerPos.x - col.pos.x;
      const dy = this.playerPos.y + 1.0 - col.pos.y;
      const dz = this.playerPos.z - col.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 10.5 && dist > 0.2) {
        col.pos.x += (dx / dist) * 14 * dt;
        col.pos.y += (dy / dist) * 14 * dt;
        col.pos.z += (dz / dist) * 14 * dt;
      }
    }
  }

  private stepProps(dt: number): void {
    for (const prop of this.props) {
      if (prop.lockedOnPad && prop.def.targetPadPos) {
        prop.pos.x += (prop.def.targetPadPos.x - prop.pos.x) * Math.min(1, dt * 8);
        prop.pos.y +=
          (prop.def.targetPadPos.y + prop.def.radius * 0.9 - prop.pos.y) * Math.min(1, dt * 8);
        prop.pos.z += (prop.def.targetPadPos.z - prop.pos.z) * Math.min(1, dt * 8);
        continue;
      }

      const pdx = prop.pos.x - this.playerPos.x;
      const pdz = prop.pos.z - this.playerPos.z;
      const pdy = prop.pos.y - (this.playerPos.y + 0.8);
      const pdist = Math.hypot(pdx, pdy, pdz);
      const minSep = prop.def.radius + 0.6;
      if (pdist < minSep && pdist > 0.001) {
        const horiz = Math.hypot(pdx, pdz) || 1;
        prop.vel.x += (pdx / horiz) * 7.5 * dt * 12;
        prop.vel.z += (pdz / horiz) * 7.5 * dt * 12;
      }

      prop.vel.y -= 22 * dt;
      prop.vel.x *= Math.max(0, 1 - 1.8 * dt);
      prop.vel.z *= Math.max(0, 1 - 1.8 * dt);

      prop.pos.x += prop.vel.x * dt;
      prop.pos.y += prop.vel.y * dt;
      prop.pos.z += prop.vel.z * dt;
      prop.rotY += Math.hypot(prop.vel.x, prop.vel.z) * dt * 0.6;

      for (const plat of this.platforms) {
        if (plat.unlockProgress < 0.85) continue;
        const topY = plat.pos.y + prop.def.radius * 0.92;
        let inside = false;
        if (plat.def.shape === 'cylinder') {
          inside =
            Math.hypot(prop.pos.x - plat.pos.x, prop.pos.z - plat.pos.z) <= plat.def.size.x;
        } else {
          inside =
            Math.abs(prop.pos.x - plat.pos.x) <= plat.def.size.x * 0.5 &&
            Math.abs(prop.pos.z - plat.pos.z) <= plat.def.size.z * 0.5;
        }
        if (inside && prop.pos.y <= topY && prop.pos.y >= plat.pos.y - 1.5 && prop.vel.y <= 0) {
          prop.pos.y = topY;
          if (prop.def.kind === 'beach_ball' && prop.vel.y < -3) {
            prop.vel.y = -prop.vel.y * 0.55;
          } else {
            prop.vel.y = 0;
          }
        }
      }

      if (prop.def.targetPadPos && prop.def.unlocksId) {
        const distPad = Math.hypot(
          prop.pos.x - prop.def.targetPadPos.x,
          prop.pos.y - (prop.def.targetPadPos.y + prop.def.radius),
          prop.pos.z - prop.def.targetPadPos.z
        );
        if (distPad < 2.8) {
          prop.lockedOnPad = true;
          prop.vel = { x: 0, y: 0, z: 0 };
          this.unlockedIds.add(prop.def.unlocksId);
          this.baseScore += 250;
          const res = this.stunts.registerStunt('Secret Switch', 180);
          this.events.push({
            type: 'unlock',
            id: prop.def.unlocksId,
            pos: { ...prop.def.targetPadPos },
          });
          this.events.push({ type: 'stunt', pos: { ...prop.def.targetPadPos }, label: res.label });
        }
      }

      if (prop.pos.y < -14) {
        prop.pos = { ...prop.def.pos };
        prop.vel = { x: 0, y: 0, z: 0 };
      }
    }
  }

  private checkWorldInteractions(input: PlayerInput): void {
    this.canInteractHint = null;

    // Built-in Bounce Pads
    for (const pad of this.activity.bouncePads) {
      const dx = this.playerPos.x - pad.pos.x;
      const dy = this.playerPos.y - pad.pos.y;
      const dz = this.playerPos.z - pad.pos.z;
      if (Math.hypot(dx, dz) < pad.radius + 0.45 && Math.abs(dy) < 1.35 && this.playerVel.y <= 3.0) {
        this.playerVel.y = pad.impulseY;
        this.grounded = false;
        this.windAbilities.refreshWindJump();
        const res = this.stunts.registerStunt('Spring Bounce', 110);
        this.events.push({ type: 'bounce', pos: { ...pad.pos } });
        this.events.push({ type: 'stunt', pos: { ...pad.pos }, label: res.label });
      }
    }

    // Player-Constructed Bounce Pads (directed ballistic launch matching trajectory preview!)
    for (const obj of this.builder.constructedObjects) {
      if (obj.tool !== 'bounce_pad' || obj.buildAnimProgress < 0.7) continue;
      const pad: ConstructedBouncePad = obj;
      const dx = this.playerPos.x - pad.pos.x;
      const dy = this.playerPos.y - pad.pos.y;
      const dz = this.playerPos.z - pad.pos.z;
      if (
        Math.hypot(dx, dz) < pad.radius + 0.45 &&
        Math.abs(dy) < 1.45 &&
        this.playerVel.y <= 3.5
      ) {
        this.playerPos.x = pad.pos.x;
        this.playerPos.y = pad.pos.y + 0.4;
        this.playerPos.z = pad.pos.z;
        this.playerVel.x = Math.sin(pad.rotY) * pad.forwardImpulse;
        this.playerVel.y = pad.impulseY;
        this.playerVel.z = Math.cos(pad.rotY) * pad.forwardImpulse;
        this.playerYaw = pad.rotY;
        this.grounded = false;
        this.bounceFlightTimer = 2.4;
        pad.bounceSquashTimer = 0.35;
        this.windAbilities.refreshWindJump();
        const res = this.stunts.registerStunt('Sky Pad Launch', 160);
        this.events.push({ type: 'bounce', pos: { ...pad.pos } });
        this.events.push({ type: 'stunt', pos: { ...pad.pos }, label: res.label });
      }
    }

    // Constructed Rope Ladder proximity hint
    if (!this.climbingLadderId) {
      for (const obj of this.builder.constructedObjects) {
        if (obj.tool !== 'rope_ladder') continue;
        const dBot = Math.hypot(
          this.playerPos.x - obj.bottomPos.x,
          this.playerPos.y - obj.bottomPos.y,
          this.playerPos.z - obj.bottomPos.z
        );
        const dTop = Math.hypot(
          this.playerPos.x - obj.topPos.x,
          this.playerPos.y - obj.topPos.y,
          this.playerPos.z - obj.topPos.z
        );
        if (dBot < 2.2 || dTop < 2.2) {
          this.canInteractHint = 'Move into Rope Ladder or press E to Climb!';
        }
      }
    }

    // Giant Bouncy Balloons
    for (const b of this.balloons) {
      const dx = this.playerPos.x - b.pos.x;
      const dy = this.playerPos.y + 0.6 - b.pos.y;
      const dz = this.playerPos.z - b.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < b.def.radius + 0.85 && this.playerVel.y < 5.0) {
        this.playerVel.y = b.def.bounceY;
        if (Math.hypot(dx, dz) > 0.2) {
          this.playerVel.x += (dx / Math.hypot(dx, dz)) * 3.5;
          this.playerVel.z += (dz / Math.hypot(dx, dz)) * 3.5;
        }
        this.grounded = false;
        b.squashTimer = 0.35;
        this.windAbilities.refreshWindJump();
        const res = this.stunts.registerStunt('Balloon Bounce', 140);
        this.events.push({ type: 'bounce', pos: { ...b.pos } });
        this.events.push({ type: 'stunt', pos: { ...b.pos }, label: res.label });
      }
    }

    // Wind Launchers
    for (const wl of this.activity.windLaunchers) {
      const dx = this.playerPos.x - wl.pos.x;
      const dy = this.playerPos.y - wl.pos.y;
      const dz = this.playerPos.z - wl.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < wl.radius + 1.2 && Math.abs(dy) < 1.6) {
        this.canInteractHint = wl.label ?? 'Wind Launcher';
        if (dist < wl.radius + 0.3 || input.interactPressed) {
          this.playerVel.x = wl.launchVel.x;
          this.playerVel.y = wl.launchVel.y;
          this.playerVel.z = wl.launchVel.z;
          this.grounded = false;
          this.windAbilities.refreshWindJump();
          const res = this.stunts.registerStunt('Wind Cannon', 150);
          this.events.push({ type: 'wind_jump', pos: { ...wl.pos } });
          this.events.push({ type: 'stunt', pos: { ...wl.pos }, label: res.label });
        }
      }
    }

    // Pinwheel hints
    for (const pw of this.pinwheels) {
      if (!pw.activated) {
        const dist = Math.hypot(this.playerPos.x - pw.def.pos.x, this.playerPos.z - pw.def.pos.z);
        if (dist < 6.5) {
          this.canInteractHint = 'Use Gust Blast to spin Pinwheel!';
          if (input.interactPressed) {
            pw.charge = Math.min(1, pw.charge + 0.55);
            if (pw.charge >= 1) {
              pw.activated = true;
              this.unlockedIds.add(pw.def.activatesId);
              this.events.push({
                type: 'unlock',
                id: pw.def.activatesId,
                pos: { ...pw.def.pos },
              });
            }
            this.events.push({
              type: 'pinwheel',
              pos: { ...pw.def.pos },
              completed: pw.activated,
            });
          }
        }
      }
    }

    // Floating Rings
    for (const ring of this.rings) {
      if (ring.cleared) continue;
      const dx = this.playerPos.x - ring.def.pos.x;
      const dy = this.playerPos.y + 0.7 - ring.def.pos.y;
      const dz = this.playerPos.z - ring.def.pos.z;
      if (Math.hypot(dx, dy, dz) <= ring.def.radius + 0.9) {
        ring.cleared = true;
        this.baseScore += 180;
        this.windAbilities.refreshWindJump();
        if (ring.def.boostVel && !this.surfingTrackId) {
          this.playerVel.x = ring.def.boostVel.x;
          this.playerVel.y = Math.max(this.playerVel.y, ring.def.boostVel.y);
          this.playerVel.z = ring.def.boostVel.z;
        }
        const res = this.stunts.registerStunt('Sky Ring', 180);
        this.events.push({ type: 'ring', pos: { ...ring.def.pos } });
        this.events.push({ type: 'stunt', pos: { ...ring.def.pos }, label: res.label });
      }
    }

    // Collectibles
    for (const col of this.collectibles) {
      if (col.collected) continue;
      const dx = this.playerPos.x - col.pos.x;
      const dy = this.playerPos.y + 0.8 - col.pos.y;
      const dz = this.playerPos.z - col.pos.z;
      if (Math.hypot(dx, dy, dz) < 1.85) {
        col.collected = true;
        if (col.def.kind === 'token') {
          this.tokensCollected += 1;
          this.baseScore += 60;
        } else if (col.def.kind === 'star') {
          this.starsCollected += 1;
          this.baseScore += 260;
        } else if (col.def.kind === 'secret_gem') {
          this.secretFound = true;
          this.baseScore += 500;
        }
        this.events.push({ type: 'collect', kind: col.def.kind, pos: { ...col.pos } });
      }
    }

    // Spinning Sweeper Beam Obstacles
    if (this.hazardInvulnTimer <= 0 && !this.surfingTrackId && !this.climbingLadderId) {
      for (const sw of this.sweepers) {
        const barY = sw.def.pos.y + 0.85;
        if (Math.abs(this.playerPos.y + 0.55 - barY) > 0.68) continue;

        const barAngles = sw.def.doubleBar ? [sw.angle, sw.angle + Math.PI / 2] : [sw.angle];
        const rx = this.playerPos.x - sw.def.pos.x;
        const rz = this.playerPos.z - sw.def.pos.z;

        let hit = false;
        let pushX = 0;
        let pushZ = 0;

        for (const ang of barAngles) {
          const ax = Math.cos(ang);
          const az = Math.sin(ang);
          const proj = Math.max(-sw.def.armLength, Math.min(sw.def.armLength, rx * ax + rz * az));
          const cx = ax * proj;
          const cz = az * proj;
          const dx = rx - cx;
          const dz = rz - cz;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.68) {
            hit = true;
            // Combine radial outward + tangential sweep impulse
            const tangDir = sw.def.speed >= 0 ? 1 : -1;
            const tx = -az * proj * tangDir;
            const tz = ax * proj * tangDir;
            const baseNx = dist > 0.01 ? dx / dist : -az * tangDir;
            const baseNz = dist > 0.01 ? dz / dist : ax * tangDir;
            const tMag = Math.hypot(tx, tz) || 1;
            pushX = baseNx * 8.5 + (tx / tMag) * 6.5;
            pushZ = baseNz * 8.5 + (tz / tMag) * 6.5;
            break;
          }
        }

        if (hit) {
          this.playerVel.x = pushX;
          this.playerVel.y = 8.2;
          this.playerVel.z = pushZ;
          this.grounded = false;
          this.bounceFlightTimer = 0.4;
          this.hazardInvulnTimer = 0.65;
          this.events.push({ type: 'hazard_hit', pos: { ...this.playerPos } });
          break;
        }
      }
    }

    // Orbiting Bumper Orb Obstacles
    if (this.hazardInvulnTimer <= 0 && !this.surfingTrackId && !this.climbingLadderId) {
      for (const bmp of this.bumpers) {
        const dx = this.playerPos.x - bmp.pos.x;
        const dy = this.playerPos.y + 0.65 - bmp.pos.y;
        const dz = this.playerPos.z - bmp.pos.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < bmp.def.orbRadius + 0.62) {
          const hDist = Math.hypot(dx, dz) || 1;
          this.playerVel.x = (dx / hDist) * 12.5;
          this.playerVel.y = 9.0;
          this.playerVel.z = (dz / hDist) * 12.5;
          this.grounded = false;
          this.bounceFlightTimer = 0.4;
          this.hazardInvulnTimer = 0.6;
          bmp.squashTimer = 0.3;
          this.events.push({ type: 'hazard_hit', pos: { ...bmp.pos } });
          break;
        }
      }
    }

    // Finish Crown Arch
    if (!this.finishReached) {
      const f = this.activity.finishPos;
      const horizFinish = Math.hypot(this.playerPos.x - f.x, this.playerPos.z - f.z);
      const vertFinish = Math.abs(this.playerPos.y - f.y);
      if (horizFinish < 4.6 && vertFinish < 4.2) {
        this.finishReached = true;
        this.baseScore += 450;
        this.events.push({ type: 'finish' });
      }
    }
  }

  private updateCheckpoint(platformId: string, pos: Vec3): void {
    const idx = this.activity.platforms.findIndex((p) => p.id === platformId);
    if (idx > this.checkpointIndex) {
      this.checkpointIndex = idx;
      this.checkpointPos = { ...pos };
    }
  }

  sampleGhostAt(timeSeconds: number): GhostFrame | null {
    if (this.ghostReference.length === 0) return null;
    const frames = this.ghostReference;
    if (timeSeconds <= frames[0].t) return frames[0];
    const last = frames[frames.length - 1];
    if (timeSeconds >= last.t) return last;

    for (let i = 1; i < frames.length; i++) {
      if (frames[i].t >= timeSeconds) {
        const a = frames[i - 1];
        const b = frames[i];
        const span = Math.max(0.001, b.t - a.t);
        const u = (timeSeconds - a.t) / span;
        return {
          t: timeSeconds,
          x: a.x + (b.x - a.x) * u,
          y: a.y + (b.y - a.y) * u,
          z: a.z + (b.z - a.z) * u,
          yaw: a.yaw + (b.yaw - a.yaw) * u,
        };
      }
    }
    return last;
  }

  getHudSnapshot(): HudSnapshot {
    const stuntSnap = this.stunts.getSnapshot();
    const tokensTotal = this.collectibles.filter((c) => c.def.kind === 'token').length;
    const starsTotal = this.collectibles.filter((c) => c.def.kind === 'star').length;
    const ringsCleared = this.rings.filter((r) => r.cleared).length;

    let ghostDeltaSeconds: number | null = null;
    if (this.mode === 'wind_rush' && this.ghostReference.length > 0) {
      const lastGhostT = this.ghostReference[this.ghostReference.length - 1].t;
      ghostDeltaSeconds = Number((this.elapsedSeconds - lastGhostT).toFixed(1));
    }

    return {
      activityId: this.activity.id,
      mode: this.mode,
      elapsedSeconds: this.elapsedSeconds,
      score: this.baseScore + stuntSnap.totalStuntPoints,
      tokensCollected: this.tokensCollected,
      tokensTotal,
      starsCollected: this.starsCollected,
      starsTotal,
      ringsCleared,
      ringsTotal: this.rings.length,
      secretFound: this.secretFound,
      stuntCombo: stuntSnap.combo,
      stuntPoints: stuntSnap.totalStuntPoints,
      lastStuntLabel: stuntSnap.lastLabel,
      windJumpReady: this.windAbilities.state.windJumpReady,
      gustCooldownRatio: this.windAbilities.getGustCooldownRatio(),
      pullActive: this.windAbilities.state.pullActive,
      isSurfing: this.surfingTrackId !== null,
      isClimbing: this.climbingLadderId !== null,
      canInteractHint: this.canInteractHint,
      checkpointIndex: this.checkpointIndex,
      ghostDeltaSeconds,
      hasGhost: this.ghostReference.length > 0,
      finishReached: this.finishReached,
      buildHud: this.builder.getHudState(this.playerPos),
    };
  }

  buildResult(prevBestTimeSeconds: number | null): ActivityResult {
    const stuntSnap = this.stunts.getSnapshot();
    const timeBonus = Math.max(
      0,
      Math.round((this.activity.parTimeSeconds - this.elapsedSeconds) * 12)
    );
    const totalScore = this.baseScore + stuntSnap.totalStuntPoints + timeBonus;

    let starsEarned = 1;
    if (totalScore >= this.activity.starThresholds[1] || this.starsCollected >= 2) starsEarned = 2;
    if (
      totalScore >= this.activity.starThresholds[2] ||
      (this.starsCollected >= 3 && this.secretFound)
    ) {
      starsEarned = 3;
    }

    const tokensEarned =
      this.tokensCollected +
      this.starsCollected * 3 +
      (this.secretFound ? 6 : 0) +
      starsEarned * 2;

    const beatPersonalBest =
      prevBestTimeSeconds === null || this.elapsedSeconds < prevBestTimeSeconds;
    const ghostEnd =
      this.ghostReference.length > 0
        ? this.ghostReference[this.ghostReference.length - 1].t
        : null;
    const beatGhost = ghostEnd !== null && this.elapsedSeconds < ghostEnd;

    return {
      activityId: this.activity.id,
      mode: this.mode,
      elapsedSeconds: Number(this.elapsedSeconds.toFixed(2)),
      score: totalScore,
      starsEarned,
      tokensEarned,
      stuntScore: stuntSnap.totalStuntPoints,
      maxCombo: stuntSnap.maxCombo,
      secretFound: this.secretFound,
      beatPersonalBest,
      beatGhost,
      ghostRun: this.recordedGhost,
    };
  }
}
