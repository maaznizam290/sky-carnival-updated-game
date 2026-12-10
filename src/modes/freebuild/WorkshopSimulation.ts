import { StuntScoringSystem } from '../../game3d/StuntScoringSystem';
import { WindAbilitySystem } from '../../game3d/WindAbilitySystem';
import { Vec3 } from '../../types/carnival';
import { WorkshopObject, WorkshopTemplateDef } from '../../types/modes';
import { getWorkshopToolMeta } from './IslandTemplates';

export interface WorkshopPlayerInput {
  moveX: number;
  moveZ: number;
  cameraYaw: number;
  jumpPressed: boolean;
  gustPressed: boolean;
  windJumpPressed: boolean;
  stuntPressed: boolean;
  interactPressed: boolean;
}

export type WorkshopSimEvent =
  | { type: 'jump' }
  | { type: 'wind_jump'; pos: Vec3 }
  | { type: 'bounce'; pos: Vec3 }
  | { type: 'zipline_start'; pos: Vec3 }
  | { type: 'climb_start' }
  | { type: 'stunt'; pos: Vec3; label: string }
  | { type: 'respawn'; pos: Vec3 };

export class WorkshopSimulation {
  readonly template: WorkshopTemplateDef;
  readonly windAbilities = new WindAbilitySystem();
  readonly stunts = new StuntScoringSystem();

  playerPos: Vec3;
  playerVel: Vec3 = { x: 0, y: 0, z: 0 };
  playerYaw = Math.PI;
  grounded = false;
  coyoteTimer = 0;
  stuntTimer = 0;
  stuntKind: 'none' | 'flip' | 'corkscrew' = 'none';
  runCycle = 0;
  climbCycle = 0;

  climbingObjectId: string | null = null;
  climbT = 0;
  climbCooldown = 0;

  ziplineObjectId: string | null = null;
  ziplineT = 0;
  ziplineCooldown = 0;

  launchFlightTimer = 0;
  events: WorkshopSimEvent[] = [];

  constructor(template: WorkshopTemplateDef) {
    this.template = template;
    this.playerPos = { ...template.spawnPos };
  }

  resetToSpawn(): void {
    this.playerPos = { ...this.template.spawnPos };
    this.playerVel = { x: 0, y: 0, z: 0 };
    this.playerYaw = Math.PI;
    this.grounded = false;
    this.climbingObjectId = null;
    this.ziplineObjectId = null;
    this.launchFlightTimer = 0;
    this.windAbilities.refreshWindJump();
  }

  step(dtRaw: number, input: WorkshopPlayerInput, objects: WorkshopObject[]): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.events.length = 0;

    this.stunts.update(dt);
    this.windAbilities.update(dt, this.grounded);

    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.climbCooldown > 0) this.climbCooldown = Math.max(0, this.climbCooldown - dt);
    if (this.ziplineCooldown > 0) this.ziplineCooldown = Math.max(0, this.ziplineCooldown - dt);
    if (this.launchFlightTimer > 0) this.launchFlightTimer = Math.max(0, this.launchFlightTimer - dt);
    if (this.stuntTimer > 0) {
      this.stuntTimer = Math.max(0, this.stuntTimer - dt);
      if (this.stuntTimer === 0) this.stuntKind = 'none';
    }

    if (this.ziplineObjectId) {
      this.stepZipline(dt, input, objects);
      return;
    }

    if (this.climbingObjectId) {
      this.stepLadderClimb(dt, input, objects);
      return;
    }

    // Horizontal movement
    const maxSpeed = 10.6;
    const accel = this.grounded ? 52 : 28;
    const friction = this.grounded ? 14 : 2.2;

    const sinY = Math.sin(input.cameraYaw);
    const cosY = Math.cos(input.cameraYaw);
    const dirX = input.moveX * cosY - input.moveZ * sinY;
    const dirZ = -input.moveX * sinY - input.moveZ * cosY;
    const mag = Math.hypot(dirX, dirZ);

    if (mag > 0.05) {
      this.launchFlightTimer = 0;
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
      if (this.grounded) {
        this.runCycle += dt * 11 * clampedMag;
      }
    } else if (this.grounded || this.launchFlightTimer <= 0) {
      const damp = Math.max(0, 1 - friction * dt);
      this.playerVel.x *= damp;
      this.playerVel.z *= damp;
    }

    if (input.jumpPressed && (this.grounded || this.coyoteTimer > 0)) {
      this.playerVel.y = 12.6;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.events.push({ type: 'jump' });
    }

    if (input.windJumpPressed && this.windAbilities.triggerWindJump()) {
      this.playerVel.y = 15.0;
      this.grounded = false;
      this.stuntTimer = 0.36;
      this.stuntKind = 'corkscrew';
      const s = this.stunts.registerStunt('Wind Jump', 100);
      this.events.push({ type: 'wind_jump', pos: { ...this.playerPos } });
      this.events.push({ type: 'stunt', pos: { ...this.playerPos }, label: s.label });
    }

    if (input.stuntPressed && !this.grounded && this.stuntTimer <= 0) {
      this.stuntTimer = 0.5;
      this.stuntKind = 'flip';
      const s = this.stunts.registerStunt('Workshop Flip', 120);
      this.events.push({ type: 'stunt', pos: { ...this.playerPos }, label: s.label });
    }

    this.playerVel.y -= 26.0 * dt;
    this.playerVel.y = Math.max(-32, this.playerVel.y);

    const prevY = this.playerPos.y;
    const wasGrounded = this.grounded;

    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.y += this.playerVel.y * dt;
    this.playerPos.z += this.playerVel.z * dt;

    this.grounded = false;
    const playerRadius = 0.52;

    // 1. Base Island Platforms
    for (const plat of this.template.platforms) {
      const topY = plat.pos.y;
      let insideXZ = false;
      if (plat.shape === 'cylinder') {
        insideXZ =
          Math.hypot(this.playerPos.x - plat.pos.x, this.playerPos.z - plat.pos.z) <=
          plat.size.x + playerRadius * 0.45;
      } else {
        insideXZ =
          Math.abs(this.playerPos.x - plat.pos.x) <= plat.size.x * 0.5 + playerRadius * 0.45 &&
          Math.abs(this.playerPos.z - plat.pos.z) <= plat.size.z * 0.5 + playerRadius * 0.45;
      }

      if (insideXZ && prevY >= topY - 0.55 && this.playerPos.y <= topY + 0.16 && this.playerVel.y <= 0) {
        this.playerPos.y = topY;
        this.playerVel.y = 0;
        this.grounded = true;
      }
    }

    // 2. Constructed Workshop Objects
    for (const obj of objects) {
      const meta = getWorkshopToolMeta(obj.tool);
      const len = obj.length ?? meta.defaultLength;
      const h = obj.height ?? meta.defaultHeight;
      const sinR = Math.sin(obj.rotY);
      const cosR = Math.cos(obj.rotY);

      const dx = this.playerPos.x - obj.pos.x;
      const dz = this.playerPos.z - obj.pos.z;
      // Local coordinates rotated into object space
      const localRight = dx * cosR - dz * sinR;
      const localForward = dx * sinR + dz * cosR;

      if (obj.tool === 'wooden_platform') {
        const halfW = len * 0.5 + 0.35;
        const halfD = 2.4 + 0.35;
        const topY = obj.pos.y + h;
        if (
          Math.abs(localRight) <= halfW &&
          Math.abs(localForward) <= halfD &&
          prevY >= topY - 0.6 &&
          this.playerPos.y <= topY + 0.22 &&
          this.playerVel.y <= 0
        ) {
          this.playerPos.y = topY;
          this.playerVel.y = 0;
          this.grounded = true;
        }
      } else if (obj.tool === 'floating_tower') {
        const halfW = len * 0.5 + 0.3;
        const topY = obj.pos.y + h;
        if (
          Math.hypot(dx, dz) <= halfW &&
          prevY >= topY - 0.7 &&
          this.playerPos.y <= topY + 0.25 &&
          this.playerVel.y <= 0
        ) {
          this.playerPos.y = topY;
          this.playerVel.y = 0;
          this.grounded = true;
        }
      } else if (obj.tool === 'cloud_bridge') {
        const halfLen = len * 0.5 + 0.4;
        const halfW = 1.75;
        const topY = obj.pos.y + 0.35;
        if (
          Math.abs(localForward) <= halfLen &&
          Math.abs(localRight) <= halfW &&
          prevY >= topY - 0.7 &&
          this.playerPos.y <= topY + 0.25 &&
          this.playerVel.y <= 0
        ) {
          this.playerPos.y = topY;
          this.playerVel.y = 0;
          this.grounded = true;
        }
      } else if (obj.tool === 'wooden_ramp') {
        const halfLen = len * 0.5 + 0.45;
        const halfW = 1.85;
        if (Math.abs(localForward) <= halfLen && Math.abs(localRight) <= halfW) {
          const t = Math.max(0, Math.min(1, (localForward + len * 0.5) / len));
          const rampY = obj.pos.y + t * h;
          if (prevY >= rampY - 0.85 && this.playerPos.y <= rampY + 0.42 && this.playerVel.y <= 3.5) {
            this.playerPos.y = rampY;
            this.playerVel.y = Math.min(0, this.playerVel.y);
            this.grounded = true;
          }
        }
      } else if (obj.tool === 'bounce_pad') {
        const dist = Math.hypot(dx, dz);
        const dy = this.playerPos.y - obj.pos.y;
        if (dist < 1.75 && Math.abs(dy) < 1.4 && this.playerVel.y <= 3.5) {
          this.playerPos.x = obj.pos.x;
          this.playerPos.y = obj.pos.y + 0.55;
          this.playerPos.z = obj.pos.z;
          this.playerVel.x = sinR * 9.5;
          this.playerVel.y = 18.2;
          this.playerVel.z = cosR * 9.5;
          this.playerYaw = obj.rotY;
          this.grounded = false;
          this.launchFlightTimer = 2.0;
          this.windAbilities.refreshWindJump();
          const s = this.stunts.registerStunt('Workshop Bounce', 140);
          this.events.push({ type: 'bounce', pos: { ...obj.pos } });
          this.events.push({ type: 'stunt', pos: { ...obj.pos }, label: s.label });
        }
      } else if (obj.tool === 'wind_launcher') {
        const dist = Math.hypot(dx, dz);
        const dy = this.playerPos.y - (obj.pos.y + 1.1);
        if (dist < 1.8 && Math.abs(dy) < 1.9 && this.launchFlightTimer < 1.8) {
          this.playerVel.x = sinR * 19.5;
          this.playerVel.y = 14.5;
          this.playerVel.z = cosR * 19.5;
          this.playerYaw = obj.rotY;
          this.grounded = false;
          this.launchFlightTimer = 2.2;
          this.windAbilities.refreshWindJump();
          const s = this.stunts.registerStunt('Wind Catapult', 170);
          this.events.push({ type: 'wind_jump', pos: { ...obj.pos } });
          this.events.push({ type: 'stunt', pos: { ...obj.pos }, label: s.label });
        }
      } else if (obj.tool === 'rope_ladder' && this.climbCooldown <= 0) {
        const dBot = Math.hypot(dx, this.playerPos.y - obj.pos.y, dz);
        const dTop = Math.hypot(dx, this.playerPos.y - (obj.pos.y + h), dz);
        if (dBot < 1.9 && (input.moveZ > 0.1 || input.interactPressed)) {
          this.climbingObjectId = obj.id;
          this.climbT = 0.08;
          this.events.push({ type: 'climb_start' });
          break;
        }
        if (dTop < 1.9 && (input.moveZ < -0.1 || input.interactPressed)) {
          this.climbingObjectId = obj.id;
          this.climbT = 0.92;
          this.events.push({ type: 'climb_start' });
          break;
        }
      } else if (obj.tool === 'sky_zipline' && this.ziplineCooldown <= 0) {
        const startX = obj.pos.x - sinR * (len * 0.5);
        const startZ = obj.pos.z - cosR * (len * 0.5);
        const startY = obj.pos.y + h;
        const dStart = Math.hypot(
          this.playerPos.x - startX,
          this.playerPos.y + 1.0 - startY,
          this.playerPos.z - startZ
        );
        if (dStart < 2.4) {
          this.ziplineObjectId = obj.id;
          this.ziplineT = 0.02;
          this.grounded = false;
          const s = this.stunts.registerStunt('Sky Zipline!', 150);
          this.events.push({ type: 'zipline_start', pos: { ...this.playerPos } });
          this.events.push({ type: 'stunt', pos: { ...this.playerPos }, label: s.label });
          break;
        }
      }
    }

    if (wasGrounded && !this.grounded && this.playerVel.y <= 0) {
      this.coyoteTimer = 0.15;
    }

    // Friendly respawn
    if (this.playerPos.y < -16) {
      this.resetToSpawn();
      this.events.push({ type: 'respawn', pos: { ...this.playerPos } });
    }
  }

  private stepLadderClimb(dt: number, input: WorkshopPlayerInput, objects: WorkshopObject[]): void {
    const obj = objects.find((o) => o.id === this.climbingObjectId && o.tool === 'rope_ladder');
    if (!obj) {
      this.climbingObjectId = null;
      return;
    }
    const h = obj.height ?? 6.0;
    const sinR = Math.sin(obj.rotY);
    const cosR = Math.cos(obj.rotY);
    this.climbT += (input.moveZ * 5.4 * dt) / Math.max(2, h);
    if (Math.abs(input.moveZ) > 0.1) {
      this.climbCycle += dt * 10 * Math.abs(input.moveZ);
    }

    if (this.climbT >= 1.0) {
      this.climbingObjectId = null;
      this.climbCooldown = 0.6;
      this.playerPos = {
        x: obj.pos.x + sinR * 1.1,
        y: obj.pos.y + h + 0.15,
        z: obj.pos.z + cosR * 1.1,
      };
      this.playerVel = { x: sinR * 2.5, y: 0, z: cosR * 2.5 };
      this.grounded = true;
      return;
    }

    if (this.climbT <= 0.0 && input.moveZ < -0.1) {
      this.climbingObjectId = null;
      this.climbCooldown = 0.6;
      this.playerPos = {
        x: obj.pos.x - sinR * 1.0,
        y: obj.pos.y + 0.1,
        z: obj.pos.z - cosR * 1.0,
      };
      this.playerVel = { x: 0, y: 0, z: 0 };
      this.grounded = true;
      return;
    }

    if (input.jumpPressed) {
      this.climbingObjectId = null;
      this.climbCooldown = 0.5;
      this.playerVel = { x: -sinR * 4.5, y: 11.4, z: -cosR * 4.5 };
      this.grounded = false;
      this.events.push({ type: 'jump' });
      return;
    }

    this.climbT = Math.max(0.02, Math.min(0.99, this.climbT));
    this.playerPos = {
      x: obj.pos.x - sinR * 0.42,
      y: obj.pos.y + h * this.climbT - 0.5,
      z: obj.pos.z - cosR * 0.42,
    };
    this.playerYaw = obj.rotY;
    this.playerVel = { x: 0, y: 0, z: 0 };
    this.grounded = false;
    this.windAbilities.refreshWindJump();
  }

  private stepZipline(dt: number, input: WorkshopPlayerInput, objects: WorkshopObject[]): void {
    const obj = objects.find((o) => o.id === this.ziplineObjectId && o.tool === 'sky_zipline');
    if (!obj) {
      this.ziplineObjectId = null;
      return;
    }
    const len = obj.length ?? 13.0;
    const h = obj.height ?? 3.2;
    const sinR = Math.sin(obj.rotY);
    const cosR = Math.cos(obj.rotY);

    const speed = 13.5;
    this.ziplineT += (speed * dt) / Math.max(4, len);

    const along = (this.ziplineT - 0.5) * len;
    this.playerPos = {
      x: obj.pos.x + sinR * along,
      y: obj.pos.y + h - 1.55,
      z: obj.pos.z + cosR * along,
    };
    this.playerYaw = obj.rotY;
    this.playerVel = { x: sinR * speed, y: 0, z: cosR * speed };
    this.grounded = false;
    this.windAbilities.refreshWindJump();

    if (input.jumpPressed || this.ziplineT >= 1.0) {
      this.ziplineObjectId = null;
      this.ziplineCooldown = 0.7;
      this.playerVel.y = input.jumpPressed ? 11.5 : 5.5;
      this.launchFlightTimer = 1.2;
      this.events.push({ type: 'jump' });
    }
  }
}
