import { sampleCatmullRom } from '../../game3d/PhysicsAndMovement';
import { StuntScoringSystem } from '../../game3d/StuntScoringSystem';
import { WindAbilitySystem } from '../../game3d/WindAbilitySystem';
import { Vec3 } from '../../types/carnival';
import {
  FreePlayHudState,
  PlaygroundBalloonDef,
  PlaygroundCreatureDef,
  PlaygroundDiscoverySave,
  PlaygroundMushroomDef,
  PlaygroundToyDef,
  PlaygroundTreasureDef,
  PlaygroundWindmillDef,
  PlaygroundZoneId,
} from '../../types/modes';
import { DiscoveryRepository, discoveryRepository } from './DiscoveryRepository';
import {
  getPlaygroundZone,
  PLAYGROUND_BALLOONS,
  PLAYGROUND_CREATURES,
  PLAYGROUND_MUSHROOMS,
  PLAYGROUND_PLATFORMS,
  PLAYGROUND_SLIDES,
  PLAYGROUND_TOYS,
  PLAYGROUND_TREASURES,
  PLAYGROUND_WINDMILLS,
  PLAYGROUND_ZONES,
} from './PlaygroundWorld';

export interface FreePlayInput {
  moveX: number;
  moveZ: number;
  cameraYaw: number;
  jumpPressed: boolean;
  gustPressed: boolean;
  windJumpPressed: boolean;
  pullHeld: boolean;
  stuntPressed: boolean;
}

export interface BalloonState {
  def: PlaygroundBalloonDef;
  pos: Vec3;
  poppedTimer: number; // >0 while waiting to respawn
}

export interface WindmillState {
  def: PlaygroundWindmillDef;
  angle: number;
  spinSpeed: number;
}

export interface ToyState {
  def: PlaygroundToyDef;
  pos: Vec3;
  vel: Vec3;
  rotY: number;
}

export interface MushroomState {
  def: PlaygroundMushroomDef;
  squashTimer: number;
}

export type FreePlayEvent =
  | { type: 'jump' }
  | { type: 'wind_jump'; pos: Vec3 }
  | { type: 'gust_blast'; pos: Vec3 }
  | { type: 'mushroom_bounce'; pos: Vec3 }
  | { type: 'balloon_pop'; pos: Vec3 }
  | { type: 'windmill_spin'; pos: Vec3 }
  | { type: 'chime'; noteHz: number; pos: Vec3 }
  | { type: 'slide_start'; pos: Vec3 }
  | { type: 'stunt'; pos: Vec3; label: string }
  | { type: 'discover_zone'; zoneId: PlaygroundZoneId; name: string }
  | { type: 'discover_creature'; creature: PlaygroundCreatureDef }
  | { type: 'collect_treasure'; treasure: PlaygroundTreasureDef }
  | { type: 'respawn'; pos: Vec3 };

export class FreePlaySimulation {
  readonly windAbilities = new WindAbilitySystem();
  readonly stunts = new StuntScoringSystem();
  readonly repo: DiscoveryRepository;

  playerPos: Vec3;
  playerVel: Vec3 = { x: 0, y: 0, z: 0 };
  playerYaw = Math.PI;
  grounded = false;
  coyoteTimer = 0;
  stuntTimer = 0;
  stuntKind: 'none' | 'flip' | 'corkscrew' = 'none';
  runCycle = 0;
  elapsed = 0;

  slidingId: string | null = null;
  slideT = 0;
  slideCooldown = 0;

  currentZone: PlaygroundZoneId | null = null;
  lastDiscoveryToast = 'Explore Bounce Beach, Pinwheel Park & Secret Cloud Village!';
  toastTimer = 4.0;
  interactionHint: string | null = null;

  discoverySave: PlaygroundDiscoverySave;
  mushrooms: MushroomState[];
  balloons: BalloonState[];
  windmills: WindmillState[];
  toys: ToyState[];
  events: FreePlayEvent[] = [];

  constructor(
    startZone: PlaygroundZoneId = 'bounce_beach',
    repo: DiscoveryRepository = discoveryRepository
  ) {
    this.repo = repo;
    const zone = getPlaygroundZone(startZone);
    this.playerPos = { ...zone.spawnPos };
    this.currentZone = zone.id;
    this.discoverySave = repo.markZoneDiscovered(zone.id).save;

    this.mushrooms = PLAYGROUND_MUSHROOMS.map((def) => ({ def, squashTimer: 0 }));
    this.balloons = PLAYGROUND_BALLOONS.map((def) => ({
      def,
      pos: { ...def.pos },
      poppedTimer: 0,
    }));
    this.windmills = PLAYGROUND_WINDMILLS.map((def) => ({
      def,
      angle: 0,
      spinSpeed: 0.7,
    }));
    this.toys = PLAYGROUND_TOYS.map((def) => ({
      def,
      pos: { ...def.pos },
      vel: { x: 0, y: 0, z: 0 },
      rotY: 0,
    }));
  }

  teleportToZone(zoneId: PlaygroundZoneId): void {
    const zone = getPlaygroundZone(zoneId);
    this.playerPos = { ...zone.spawnPos };
    this.playerVel = { x: 0, y: 0, z: 0 };
    this.slidingId = null;
    this.windAbilities.refreshWindJump();
    const res = this.repo.markZoneDiscovered(zoneId);
    this.discoverySave = res.save;
    this.currentZone = zoneId;
    this.lastDiscoveryToast = `Welcome to ${zone.name}!`;
    this.toastTimer = 3.2;
  }

  step(dtRaw: number, input: FreePlayInput): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.events.length = 0;
    this.elapsed += dt;
    this.interactionHint = null;

    this.stunts.update(dt);
    this.windAbilities.update(dt, this.grounded);

    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) this.lastDiscoveryToast = '';
    }
    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.slideCooldown > 0) this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    if (this.stuntTimer > 0) {
      this.stuntTimer = Math.max(0, this.stuntTimer - dt);
      if (this.stuntTimer === 0) this.stuntKind = 'none';
    }

    // Update mushrooms, balloons, windmills
    for (const m of this.mushrooms) {
      if (m.squashTimer > 0) m.squashTimer = Math.max(0, m.squashTimer - dt);
    }

    for (const b of this.balloons) {
      if (b.poppedTimer > 0) {
        b.poppedTimer = Math.max(0, b.poppedTimer - dt);
      } else {
        b.pos.y = b.def.pos.y + Math.sin(this.elapsed * 2.0 + b.def.pos.x) * 0.35;
      }
    }

    for (const wm of this.windmills) {
      wm.spinSpeed += (0.8 - wm.spinSpeed) * Math.min(1, dt * 0.45);
      wm.angle += wm.spinSpeed * dt;
    }

    // Wind Pull & Gust Blast
    this.windAbilities.setPullActive(input.pullHeld);
    if (input.pullHeld) {
      this.applyWindPull(dt);
    }
    if (input.gustPressed && this.windAbilities.triggerGustBlast()) {
      this.applyGustBlast();
    }

    // Movement vs Cloud Slide
    if (this.slidingId) {
      this.stepSlide(dt, input);
    } else {
      this.stepNormalMovement(dt, input);
    }

    this.stepToys(dt);
    this.checkPlaygroundInteractions();
  }

  private stepSlide(dt: number, input: FreePlayInput): void {
    const slide = PLAYGROUND_SLIDES.find((s) => s.id === this.slidingId);
    if (!slide) {
      this.slidingId = null;
      return;
    }

    this.slideT += (14.5 * dt) / 22;
    const sample = sampleCatmullRom(slide.points, Math.min(1, this.slideT));
    this.playerPos = { x: sample.pos.x, y: sample.pos.y + 0.35, z: sample.pos.z };
    this.playerYaw = Math.atan2(sample.tangent.x, sample.tangent.z);
    this.playerVel = {
      x: sample.tangent.x * 14,
      y: sample.tangent.y * 14,
      z: sample.tangent.z * 14,
    };
    this.grounded = false;
    this.windAbilities.refreshWindJump();

    if (input.jumpPressed || this.slideT >= 1.0) {
      this.slidingId = null;
      this.slideCooldown = 0.85;
      this.playerVel.y = input.jumpPressed ? 12.0 : 6.0;
      this.events.push({ type: 'jump' });
    }
  }

  private stepNormalMovement(dt: number, input: FreePlayInput): void {
    const maxSpeed = 10.8;
    const accel = this.grounded ? 52 : 28;
    const friction = this.grounded ? 14 : 2.3;

    const sinY = Math.sin(input.cameraYaw);
    const cosY = Math.cos(input.cameraYaw);
    const dirX = input.moveX * cosY - input.moveZ * sinY;
    const dirZ = -input.moveX * sinY - input.moveZ * cosY;
    const mag = Math.hypot(dirX, dirZ);

    if (mag > 0.05) {
      const nx = dirX / mag;
      const nz = dirZ / mag;
      const clampedMag = Math.min(1, mag);
      this.playerVel.x += (nx * maxSpeed * clampedMag - this.playerVel.x) * Math.min(1, accel * dt * 0.25);
      this.playerVel.z += (nz * maxSpeed * clampedMag - this.playerVel.z) * Math.min(1, accel * dt * 0.25);

      const targetYaw = Math.atan2(nx, nz);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 14);
      if (this.grounded) this.runCycle += dt * 11 * clampedMag;
    } else if (this.grounded) {
      const damp = Math.max(0, 1 - friction * dt);
      this.playerVel.x *= damp;
      this.playerVel.z *= damp;
    }

    if (input.jumpPressed && (this.grounded || this.coyoteTimer > 0)) {
      this.playerVel.y = 12.5;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.events.push({ type: 'jump' });
    }

    if (input.windJumpPressed && this.windAbilities.triggerWindJump()) {
      this.playerVel.y = 15.0;
      this.grounded = false;
      this.stuntTimer = 0.36;
      this.stuntKind = 'corkscrew';
      const s = this.stunts.registerStunt('Playground Gust Hop', 100);
      this.events.push({ type: 'wind_jump', pos: { ...this.playerPos } });
      this.events.push({ type: 'stunt', pos: { ...this.playerPos }, label: s.label });
    }

    if (input.stuntPressed && !this.grounded && this.stuntTimer <= 0) {
      this.stuntTimer = 0.5;
      this.stuntKind = 'flip';
      const s = this.stunts.registerStunt('Cloud Flip', 120);
      this.events.push({ type: 'stunt', pos: { ...this.playerPos }, label: s.label });
    }

    this.playerVel.y -= 25.5 * dt;
    this.playerVel.y = Math.max(-30, this.playerVel.y);

    const prevY = this.playerPos.y;
    const wasGrounded = this.grounded;
    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.y += this.playerVel.y * dt;
    this.playerPos.z += this.playerVel.z * dt;

    this.grounded = false;
    const playerRadius = 0.55;

    for (const plat of PLAYGROUND_PLATFORMS) {
      const topY = plat.pos.y;
      let inside = false;
      if (plat.shape === 'cylinder') {
        inside =
          Math.hypot(this.playerPos.x - plat.pos.x, this.playerPos.z - plat.pos.z) <=
          plat.size.x + playerRadius * 0.45;
      } else {
        inside =
          Math.abs(this.playerPos.x - plat.pos.x) <= plat.size.x * 0.5 + playerRadius * 0.45 &&
          Math.abs(this.playerPos.z - plat.pos.z) <= plat.size.z * 0.5 + playerRadius * 0.45;
      }

      if (inside && prevY >= topY - 0.6 && this.playerPos.y <= topY + 0.18 && this.playerVel.y <= 0) {
        this.playerPos.y = topY;
        this.playerVel.y = 0;
        this.grounded = true;
      }
    }

    if (wasGrounded && !this.grounded && this.playerVel.y <= 0) {
      this.coyoteTimer = 0.15;
    }

    // Gentle fall respawn to nearest zone
    if (this.playerPos.y < -14) {
      const z = getPlaygroundZone(this.currentZone ?? 'bounce_beach');
      this.playerPos = { ...z.spawnPos };
      this.playerVel = { x: 0, y: 0, z: 0 };
      this.windAbilities.refreshWindJump();
      this.events.push({ type: 'respawn', pos: { ...this.playerPos } });
    }
  }

  private applyGustBlast(): void {
    const fx = Math.sin(this.playerYaw);
    const fz = Math.cos(this.playerYaw);
    this.events.push({ type: 'gust_blast', pos: { ...this.playerPos } });

    for (const wm of this.windmills) {
      const d = Math.hypot(wm.def.pos.x - this.playerPos.x, wm.def.pos.z - this.playerPos.z);
      if (d < 12) {
        wm.spinSpeed = 10.5;
        this.discoverySave = this.repo.incrementCounter('windmillsSpun');
        this.events.push({ type: 'windmill_spin', pos: { ...wm.def.pos } });
      }
    }

    for (const b of this.balloons) {
      if (b.poppedTimer > 0) continue;
      const d = Math.hypot(
        b.pos.x - this.playerPos.x,
        b.pos.y - this.playerPos.y,
        b.pos.z - this.playerPos.z
      );
      if (d < 8.5) {
        b.poppedTimer = 3.5;
        this.discoverySave = this.repo.incrementCounter('balloonsPopped');
        this.events.push({ type: 'balloon_pop', pos: { ...b.pos } });
      }
    }

    for (const toy of this.toys) {
      const d = Math.hypot(
        toy.pos.x - this.playerPos.x,
        toy.pos.y - this.playerPos.y,
        toy.pos.z - this.playerPos.z
      );
      if (d < 10.5) {
        if (toy.def.kind === 'chime_bell') {
          this.events.push({ type: 'chime', noteHz: toy.def.noteHz ?? 523.25, pos: { ...toy.pos } });
        } else {
          toy.vel.x += fx * 15.0;
          toy.vel.y = Math.max(toy.vel.y, 5.5);
          toy.vel.z += fz * 15.0;
        }
      }
    }
  }

  private applyWindPull(dt: number): void {
    const fx = Math.sin(this.playerYaw);
    const fz = Math.cos(this.playerYaw);
    const targetX = this.playerPos.x + fx * 2.3;
    const targetY = this.playerPos.y + 1.0;
    const targetZ = this.playerPos.z + fz * 2.3;

    for (const toy of this.toys) {
      if (toy.def.kind === 'chime_bell') continue;
      const dx = targetX - toy.pos.x;
      const dy = targetY - toy.pos.y;
      const dz = targetZ - toy.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 16 && dist > 0.4) {
        toy.vel.x += ((dx / dist) * 12 - toy.vel.x) * Math.min(1, dt * 6);
        toy.vel.y += ((dy / dist) * 12 - toy.vel.y) * Math.min(1, dt * 6);
        toy.vel.z += ((dz / dist) * 12 - toy.vel.z) * Math.min(1, dt * 6);
      }
    }
  }

  private stepToys(dt: number): void {
    for (const toy of this.toys) {
      if (toy.def.kind === 'chime_bell') continue;
      const dx = toy.pos.x - this.playerPos.x;
      const dy = toy.pos.y - (this.playerPos.y + 0.7);
      const dz = toy.pos.z - this.playerPos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < toy.def.radius + 0.65 && dist > 0.01) {
        const horiz = Math.hypot(dx, dz) || 1;
        toy.vel.x += (dx / horiz) * 9.0 * dt * 12;
        toy.vel.z += (dz / horiz) * 9.0 * dt * 12;
      }

      toy.vel.y -= 20 * dt;
      toy.vel.x *= Math.max(0, 1 - 1.5 * dt);
      toy.vel.z *= Math.max(0, 1 - 1.5 * dt);
      toy.pos.x += toy.vel.x * dt;
      toy.pos.y += toy.vel.y * dt;
      toy.pos.z += toy.vel.z * dt;
      toy.rotY += Math.hypot(toy.vel.x, toy.vel.z) * dt * 0.8;

      for (const plat of PLAYGROUND_PLATFORMS) {
        const topY = plat.pos.y + toy.def.radius * 0.9;
        const inside =
          plat.shape === 'cylinder'
            ? Math.hypot(toy.pos.x - plat.pos.x, toy.pos.z - plat.pos.z) <= plat.size.x
            : Math.abs(toy.pos.x - plat.pos.x) <= plat.size.x * 0.5 &&
              Math.abs(toy.pos.z - plat.pos.z) <= plat.size.z * 0.5;
        if (inside && toy.pos.y <= topY && toy.pos.y >= plat.pos.y - 1.5 && toy.vel.y <= 0) {
          toy.pos.y = topY;
          toy.vel.y = toy.def.kind === 'beach_ball' && toy.vel.y < -2.5 ? -toy.vel.y * 0.65 : 0;
        }
      }

      if (toy.pos.y < -14) {
        toy.pos = { ...toy.def.pos };
        toy.vel = { x: 0, y: 0, z: 0 };
      }
    }
  }

  private checkPlaygroundInteractions(): void {
    // Zone detection
    let detectedZone: PlaygroundZoneId | null = null;
    for (const z of PLAYGROUND_ZONES) {
      const d = Math.hypot(this.playerPos.x - z.center.x, this.playerPos.z - z.center.z);
      if (d <= z.radius) {
        detectedZone = z.id;
        break;
      }
    }
    if (detectedZone) {
      this.currentZone = detectedZone;
      const res = this.repo.markZoneDiscovered(detectedZone);
      this.discoverySave = res.save;
      if (res.isNew) {
        const zoneDef = getPlaygroundZone(detectedZone);
        this.lastDiscoveryToast = `Discovered ${zoneDef.name}!`;
        this.toastTimer = 3.8;
        this.events.push({ type: 'discover_zone', zoneId: detectedZone, name: zoneDef.name });
      }
    }

    // Giant Mushrooms
    for (const m of this.mushrooms) {
      const d = Math.hypot(this.playerPos.x - m.def.pos.x, this.playerPos.z - m.def.pos.z);
      const dy = Math.abs(this.playerPos.y - m.def.pos.y);
      if (d < m.def.radius + 0.5 && dy < 1.6 && this.playerVel.y <= 3.0) {
        this.playerVel.y = m.def.impulseY;
        this.grounded = false;
        m.squashTimer = 0.35;
        this.windAbilities.refreshWindJump();
        this.discoverySave = this.repo.incrementCounter('mushroomBounces');
        this.stunts.registerStunt('Mushroom Boing!', 110);
        this.events.push({ type: 'mushroom_bounce', pos: { ...m.def.pos } });
      }
    }

    // Balloons (touch to pop + bounce)
    for (const b of this.balloons) {
      if (b.poppedTimer > 0) continue;
      const d = Math.hypot(
        this.playerPos.x - b.pos.x,
        this.playerPos.y + 0.6 - b.pos.y,
        this.playerPos.z - b.pos.z
      );
      if (d < b.def.radius + 0.85) {
        b.poppedTimer = 3.5;
        this.playerVel.y = 11.5;
        this.grounded = false;
        this.discoverySave = this.repo.incrementCounter('balloonsPopped');
        this.events.push({ type: 'balloon_pop', pos: { ...b.pos } });
      }
    }

    // Cloud Slide Entry
    if (!this.slidingId && this.slideCooldown <= 0) {
      for (const slide of PLAYGROUND_SLIDES) {
        const start = slide.points[0];
        if (
          Math.hypot(
            this.playerPos.x - start.x,
            this.playerPos.y - start.y,
            this.playerPos.z - start.z
          ) < 2.8
        ) {
          this.slidingId = slide.id;
          this.slideT = 0.02;
          this.discoverySave = this.repo.incrementCounter('slidesRidden');
          this.events.push({ type: 'slide_start', pos: { ...start } });
          break;
        }
      }
    }

    // Sky Creatures Discovery
    for (const cr of PLAYGROUND_CREATURES) {
      const d = Math.hypot(
        this.playerPos.x - cr.pos.x,
        this.playerPos.y - cr.pos.y,
        this.playerPos.z - cr.pos.z
      );
      if (d < 4.5) {
        this.interactionHint = `${cr.name} (${cr.species}): "${cr.greeting}"`;
        const res = this.repo.markCreatureDiscovered(cr.id);
        this.discoverySave = res.save;
        if (res.isNew) {
          this.lastDiscoveryToast = `Met ${cr.name} the ${cr.species}!`;
          this.toastTimer = 4.0;
          this.events.push({ type: 'discover_creature', creature: cr });
        }
      }
    }

    // Optional Cloud Treasures
    for (const tr of PLAYGROUND_TREASURES) {
      if (this.discoverySave.collectedTreasures.includes(tr.id)) continue;
      const d = Math.hypot(
        this.playerPos.x - tr.pos.x,
        this.playerPos.y + 0.7 - tr.pos.y,
        this.playerPos.z - tr.pos.z
      );
      if (d < 2.1) {
        const res = this.repo.markTreasureCollected(tr.id);
        this.discoverySave = res.save;
        if (res.isNew) {
          this.lastDiscoveryToast = `Found ${tr.name}!`;
          this.toastTimer = 3.5;
          this.events.push({ type: 'collect_treasure', treasure: tr });
        }
      }
    }
  }

  getHudSnapshot(): FreePlayHudState {
    const zDef = getPlaygroundZone(this.currentZone ?? 'bounce_beach');
    return {
      currentZone: this.currentZone,
      currentZoneName: zDef.name,
      discoveredZones: this.discoverySave.discoveredZones,
      discoveredCreatures: this.discoverySave.discoveredCreatures,
      totalCreatures: PLAYGROUND_CREATURES.length,
      collectedTreasures: this.discoverySave.collectedTreasures,
      totalTreasures: PLAYGROUND_TREASURES.length,
      windJumpReady: this.windAbilities.state.windJumpReady,
      pullActive: this.windAbilities.state.pullActive,
      isSliding: this.slidingId !== null,
      stuntCombo: this.stunts.getSnapshot().combo,
      lastDiscoveryToast: this.lastDiscoveryToast,
      interactionHint: this.interactionHint,
    };
  }
}
