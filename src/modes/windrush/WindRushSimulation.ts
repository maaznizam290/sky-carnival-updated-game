import { GhostFrame, Vec3 } from '../../types/carnival';
import {
  RaceCourseDef,
  RaceResult,
  WindRushHudState,
} from '../../types/modes';
import { CheckpointManager } from './CheckpointManager';
import { evaluateRaceMedal } from './RaceTracks';
import { RaceTimer } from './RaceTimer';

export interface WindRushInput {
  steer: number; // -1 left .. +1 right
  accelerate: boolean;
  brake: boolean;
  jumpPressed: boolean;
  stuntPressed: boolean;
  gustBoostPressed: boolean;
}

export type WindRushEvent =
  | { type: 'countdown_tick' }
  | { type: 'race_go' }
  | { type: 'checkpoint'; isFinish: boolean }
  | { type: 'boost_ring'; pos: Vec3 }
  | { type: 'gust_boost'; pos: Vec3 }
  | { type: 'jump' }
  | { type: 'stunt'; label: string }
  | { type: 'bounce'; pos: Vec3 }
  | { type: 'respawn'; pos: Vec3 }
  | { type: 'finish'; result: RaceResult };

export class WindRushSimulation {
  readonly course: RaceCourseDef;
  readonly checkpoints: CheckpointManager;
  readonly timer: RaceTimer;

  playerPos: Vec3;
  playerVel: Vec3 = { x: 0, y: 0, z: 0 };
  playerYaw: number;
  forwardSpeed = 0;
  boardRoll = 0;
  grounded = true;

  gustBoostTimer = 0;
  gustBoostCooldown = 0;
  ringBoostTimer = 0;
  driftCharge = 0;
  wasHardCarving = false;

  stuntTimer = 0;
  pendingLandingBoost = false;
  stuntsLanded = 0;
  boostsHit = 0;
  topSpeedKmh = 0;
  inWindTunnel = false;
  lastCallout = 'Get Ready!';

  clearedRingCooldowns = new Map<string, number>();
  obstacleAngles = new Map<string, number>();

  readonly ghostReference: GhostFrame[];
  readonly hasGhost: boolean;
  readonly prevBestTime: number | null;
  ghostSampleTimer = 0;
  recordedGhost: GhostFrame[] = [];
  events: WindRushEvent[] = [];

  constructor(
    course: RaceCourseDef,
    ghostReference: GhostFrame[] = [],
    prevBestTime: number | null = null,
    countdownSeconds = 2.4
  ) {
    this.course = course;
    this.checkpoints = new CheckpointManager(course);
    this.timer = new RaceTimer(countdownSeconds);
    this.playerPos = { ...course.spawnPos };
    this.playerYaw = course.spawnYaw;
    this.ghostReference = ghostReference;
    this.hasGhost = ghostReference.length > 0;
    this.prevBestTime = prevBestTime;

    for (const obs of course.obstacles) {
      this.obstacleAngles.set(obs.id, obs.phase ?? 0);
    }
  }

  step(dtRaw: number, input: WindRushInput): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.events.length = 0;

    // Spin dynamic obstacles continuously
    for (const obs of this.course.obstacles) {
      const prev = this.obstacleAngles.get(obs.id) ?? 0;
      const spd = obs.speed ?? 2.0;
      this.obstacleAngles.set(obs.id, prev + spd * dt);
    }

    for (const [id, cd] of this.clearedRingCooldowns) {
      const next = cd - dt;
      if (next <= 0) this.clearedRingCooldowns.delete(id);
      else this.clearedRingCooldowns.set(id, next);
    }

    const timerTick = this.timer.step(dt);
    if (timerTick.justStarted) {
      this.lastCallout = 'GO!';
      this.forwardSpeed = 16;
      this.events.push({ type: 'race_go' });
    }

    if (!this.timer.started || this.timer.finished) {
      return;
    }

    if (this.gustBoostCooldown > 0) this.gustBoostCooldown = Math.max(0, this.gustBoostCooldown - dt);
    if (this.gustBoostTimer > 0) this.gustBoostTimer = Math.max(0, this.gustBoostTimer - dt);
    if (this.ringBoostTimer > 0) this.ringBoostTimer = Math.max(0, this.ringBoostTimer - dt);

    // Gust Boost Activation
    if (input.gustBoostPressed && this.gustBoostCooldown <= 0) {
      this.gustBoostTimer = 1.45;
      this.gustBoostCooldown = 4.2;
      this.forwardSpeed = Math.max(this.forwardSpeed + 12, 36);
      this.boostsHit += 1;
      this.lastCallout = 'GUST BOOST!';
      this.events.push({ type: 'gust_boost', pos: { ...this.playerPos } });
    }

    // Steering + Drift Carving
    const steerMag = Math.max(-1, Math.min(1, input.steer));
    const turnRate = this.grounded ? 2.15 : 1.35;
    this.playerYaw -= steerMag * turnRate * dt;
    this.boardRoll += (-steerMag * 0.42 - this.boardRoll) * Math.min(1, dt * 10);

    const carvingHard = this.grounded && Math.abs(steerMag) > 0.65 && this.forwardSpeed > 18;
    if (carvingHard) {
      this.driftCharge = Math.min(1, this.driftCharge + dt * 0.9);
      this.wasHardCarving = true;
    } else {
      if (this.wasHardCarving && this.driftCharge >= 0.72) {
        this.ringBoostTimer = Math.max(this.ringBoostTimer, 0.85);
        this.forwardSpeed = Math.max(this.forwardSpeed + 7.5, 34);
        this.lastCallout = 'DRIFT TURBO!';
        this.events.push({ type: 'gust_boost', pos: { ...this.playerPos } });
      }
      this.wasHardCarving = false;
      this.driftCharge = Math.max(0, this.driftCharge - dt * 1.4);
    }

    // Speed & Acceleration
    const boosting = this.gustBoostTimer > 0 || this.ringBoostTimer > 0 || this.inWindTunnel;
    const baseMax = boosting ? 42 : 28.5;
    if (input.accelerate) {
      const accelRate = boosting ? 42 : 24;
      this.forwardSpeed = Math.min(baseMax, this.forwardSpeed + accelRate * dt);
    } else if (input.brake) {
      this.forwardSpeed = Math.max(-6, this.forwardSpeed - 34 * dt);
    } else {
      // Gentle automatic wind glide so younger players keep flowing
      const cruiseTarget = 14;
      if (this.forwardSpeed > cruiseTarget) {
        this.forwardSpeed = Math.max(cruiseTarget, this.forwardSpeed - 10 * dt);
      } else {
        this.forwardSpeed = Math.min(cruiseTarget, this.forwardSpeed + 12 * dt);
      }
    }

    // Jump & Mid-Air Stunt
    if (input.jumpPressed && this.grounded) {
      this.playerVel.y = 13.5;
      this.grounded = false;
      this.events.push({ type: 'jump' });
    }

    if (input.stuntPressed && !this.grounded && this.stuntTimer <= 0) {
      this.stuntTimer = 0.48;
      this.pendingLandingBoost = true;
      this.stuntsLanded += 1;
      this.lastCallout = 'SKYBOARD FLIP!';
      this.events.push({ type: 'stunt', label: 'Skyboard Flip!' });
    }

    if (this.stuntTimer > 0) {
      this.stuntTimer = Math.max(0, this.stuntTimer - dt);
    }

    const fx = Math.sin(this.playerYaw);
    const fz = Math.cos(this.playerYaw);
    this.playerVel.x = fx * this.forwardSpeed;
    this.playerVel.z = fz * this.forwardSpeed;
    this.playerVel.y -= 26.5 * dt;
    this.playerVel.y = Math.max(-32, this.playerVel.y);

    const prevY = this.playerPos.y;
    const wasGrounded = this.grounded;
    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.y += this.playerVel.y * dt;
    this.playerPos.z += this.playerVel.z * dt;

    // Resolve Track Surface + Stunt Ramps
    this.grounded = false;
    let bestTrackY: number | null = null;
    let nearestDistToTrack = Infinity;
    let nearestTrackPt: Vec3 | null = null;
    let nearestHalfWidth = 5;

    for (const seg of this.course.segments) {
      const sdx = seg.end.x - seg.start.x;
      const sdz = seg.end.z - seg.start.z;
      const lenSq = sdx * sdx + sdz * sdz;
      if (lenSq < 0.01) continue;
      const tRaw =
        ((this.playerPos.x - seg.start.x) * sdx + (this.playerPos.z - seg.start.z) * sdz) / lenSq;
      const t = Math.max(0, Math.min(1, tRaw));
      const projX = seg.start.x + sdx * t;
      const projY = seg.start.y + (seg.end.y - seg.start.y) * t;
      const projZ = seg.start.z + sdz * t;
      const dist = Math.hypot(this.playerPos.x - projX, this.playerPos.z - projZ);
      const halfW = seg.width * 0.5 + 0.5;

      if (dist < nearestDistToTrack) {
        nearestDistToTrack = dist;
        nearestTrackPt = { x: projX, y: projY, z: projZ };
        nearestHalfWidth = halfW;
      }

      if (dist <= halfW && (bestTrackY === null || projY > bestTrackY)) {
        bestTrackY = projY;
      }
    }

    // Gentle curb containment near track edges (keeps high-speed racing fluid)
    if (nearestTrackPt && nearestDistToTrack > nearestHalfWidth && nearestDistToTrack < nearestHalfWidth + 1.4 && Math.abs(this.playerPos.y - nearestTrackPt.y) < 1.8) {
      const nx = (this.playerPos.x - nearestTrackPt.x) / nearestDistToTrack;
      const nz = (this.playerPos.z - nearestTrackPt.z) / nearestDistToTrack;
      this.playerPos.x = nearestTrackPt.x + nx * (nearestHalfWidth - 0.15);
      this.playerPos.z = nearestTrackPt.z + nz * (nearestHalfWidth - 0.15);
      bestTrackY = nearestTrackPt.y;
    }

    // Stunt Ramps
    for (const ramp of this.course.ramps) {
      const sinR = Math.sin(ramp.yaw);
      const cosR = Math.cos(ramp.yaw);
      const dx = this.playerPos.x - ramp.pos.x;
      const dz = this.playerPos.z - ramp.pos.z;
      const localRight = dx * cosR - dz * sinR;
      const localFwd = dx * sinR + dz * cosR;
      if (Math.abs(localRight) <= ramp.width * 0.5 + 0.4 && Math.abs(localFwd) <= ramp.length * 0.5 + 0.4) {
        const u = Math.max(0, Math.min(1, (localFwd + ramp.length * 0.5) / ramp.length));
        const rampY = ramp.pos.y + u * ramp.height;
        if (prevY >= rampY - 0.8 && this.playerPos.y <= rampY + 0.5 && this.playerVel.y <= 6) {
          this.playerPos.y = rampY;
          this.playerVel.y = u > 0.85 ? 12.8 : 0;
          this.grounded = u <= 0.85;
          if (u > 0.85) {
            this.forwardSpeed = Math.max(this.forwardSpeed, 30);
            this.lastCallout = 'RAMP LAUNCH!';
          }
        }
      }
    }

    if (
      bestTrackY !== null &&
      prevY >= bestTrackY - 0.8 &&
      this.playerPos.y <= bestTrackY + 0.35 &&
      this.playerVel.y <= 0
    ) {
      this.playerPos.y = bestTrackY;
      this.playerVel.y = 0;
      this.grounded = true;
    }

    if (!wasGrounded && this.grounded && this.pendingLandingBoost) {
      this.pendingLandingBoost = false;
      this.ringBoostTimer = Math.max(this.ringBoostTimer, 0.9);
      this.forwardSpeed = Math.min(40, this.forwardSpeed + 8);
      this.lastCallout = 'LANDING TURBO!';
    }

    // Boost Rings
    for (const ring of this.course.boostRings) {
      if (this.clearedRingCooldowns.has(ring.id)) continue;
      const d = Math.hypot(
        this.playerPos.x - ring.pos.x,
        this.playerPos.y + 0.8 - ring.pos.y,
        this.playerPos.z - ring.pos.z
      );
      if (d <= ring.radius + 1.2) {
        this.clearedRingCooldowns.set(ring.id, 1.5);
        this.ringBoostTimer = 1.25;
        this.forwardSpeed = Math.max(this.forwardSpeed, ring.boostSpeed);
        this.boostsHit += 1;
        this.lastCallout = 'BOOST RING!';
        this.events.push({ type: 'boost_ring', pos: { ...ring.pos } });
      }
    }

    // Wind Tunnels
    this.inWindTunnel = false;
    for (const wt of this.course.windTunnels) {
      const wdx = wt.end.x - wt.start.x;
      const wdy = wt.end.y - wt.start.y;
      const wdz = wt.end.z - wt.start.z;
      const lenSq = wdx * wdx + wdy * wdy + wdz * wdz;
      const t =
        ((this.playerPos.x - wt.start.x) * wdx +
          (this.playerPos.y - wt.start.y) * wdy +
          (this.playerPos.z - wt.start.z) * wdz) /
        Math.max(1, lenSq);
      if (t >= 0 && t <= 1) {
        const px = wt.start.x + wdx * t;
        const py = wt.start.y + wdy * t;
        const pz = wt.start.z + wdz * t;
        if (Math.hypot(this.playerPos.x - px, this.playerPos.y - py, this.playerPos.z - pz) <= wt.radius) {
          this.inWindTunnel = true;
          this.forwardSpeed = Math.max(this.forwardSpeed, wt.boostForce);
          this.playerVel.y = Math.max(this.playerVel.y, 1.8);
        }
      }
    }

    // Obstacles (Floating Balloons & Rotating Sweepers)
    for (const obs of this.course.obstacles) {
      if (obs.kind === 'floating_balloon') {
        const d = Math.hypot(
          this.playerPos.x - obs.pos.x,
          this.playerPos.y + 0.5 - obs.pos.y,
          this.playerPos.z - obs.pos.z
        );
        if (d < obs.radius + 0.9) {
          this.playerVel.y = 12.5;
          this.grounded = false;
          this.forwardSpeed = Math.max(12, this.forwardSpeed * 0.8);
          this.lastCallout = 'BALLOON BOUNCE!';
          this.events.push({ type: 'bounce', pos: { ...obs.pos } });
        }
      } else if (obs.kind === 'rotating_sweeper') {
        const angle = this.obstacleAngles.get(obs.id) ?? 0;
        const armLen = obs.sweepLength ?? 4.2;
        const tipX = obs.pos.x + Math.cos(angle) * (armLen * 0.5);
        const tipZ = obs.pos.z + Math.sin(angle) * (armLen * 0.5);
        const oppX = obs.pos.x - Math.cos(angle) * (armLen * 0.5);
        const oppZ = obs.pos.z - Math.sin(angle) * (armLen * 0.5);
        const dy = Math.abs(this.playerPos.y - obs.pos.y);
        const hitBar =
          dy < 1.3 &&
          (Math.hypot(this.playerPos.x - tipX, this.playerPos.z - tipZ) < 1.5 ||
            Math.hypot(this.playerPos.x - oppX, this.playerPos.z - oppZ) < 1.5 ||
            Math.hypot(this.playerPos.x - obs.pos.x, this.playerPos.z - obs.pos.z) < 1.3);
        if (hitBar) {
          this.forwardSpeed = Math.max(8, this.forwardSpeed * 0.55);
          this.playerVel.y = 7.5;
          this.grounded = false;
          this.lastCallout = 'SWEEPER HIT!';
          this.events.push({ type: 'bounce', pos: { ...this.playerPos } });
        }
      }
    }

    const speedKmh = Math.round(Math.abs(this.forwardSpeed) * 3.2);
    if (speedKmh > this.topSpeedKmh) this.topSpeedKmh = speedKmh;

    // Off-track respawn to last checkpoint
    if (this.playerPos.y < -14) {
      this.playerPos = { ...this.checkpoints.lastPassedPos };
      this.playerYaw = this.checkpoints.lastPassedYaw;
      this.playerVel = { x: 0, y: 0, z: 0 };
      this.forwardSpeed = 14;
      this.grounded = true;
      this.lastCallout = 'BACK ON TRACK!';
      this.events.push({ type: 'respawn', pos: { ...this.playerPos } });
    }

    // Record ghost frame
    this.ghostSampleTimer += dt;
    if (this.ghostSampleTimer >= 0.12) {
      this.ghostSampleTimer = 0;
      this.recordedGhost.push({
        t: Number(this.timer.elapsedSeconds.toFixed(2)),
        x: Number(this.playerPos.x.toFixed(2)),
        y: Number(this.playerPos.y.toFixed(2)),
        z: Number(this.playerPos.z.toFixed(2)),
        yaw: Number(this.playerYaw.toFixed(2)),
      });
    }

    // Checkpoints & Finish Gate
    const cpRes = this.checkpoints.update(this.playerPos);
    if (cpRes.passedCheckpoint) {
      if (cpRes.justFinished) {
        const finishTimeSeconds = this.timer.finish();
        const medal = evaluateRaceMedal(this.course, finishTimeSeconds);
        const isNewBest = this.prevBestTime === null || finishTimeSeconds < this.prevBestTime;
        const lastGhostT =
          this.ghostReference.length > 0
            ? this.ghostReference[this.ghostReference.length - 1].t
            : null;
        const beatGhost = lastGhostT !== null ? finishTimeSeconds < lastGhostT : false;

        this.recordedGhost.push({
          t: finishTimeSeconds,
          x: Number(this.playerPos.x.toFixed(2)),
          y: Number(this.playerPos.y.toFixed(2)),
          z: Number(this.playerPos.z.toFixed(2)),
          yaw: Number(this.playerYaw.toFixed(2)),
        });

        const result: RaceResult = {
          courseId: this.course.id,
          finishTimeSeconds,
          medal,
          isNewBest,
          beatGhost,
          topSpeedKmh: this.topSpeedKmh,
          stuntsLanded: this.stuntsLanded,
          boostsHit: this.boostsHit,
          ghostRun: this.recordedGhost,
        };
        this.events.push({ type: 'checkpoint', isFinish: true });
        this.events.push({ type: 'finish', result });
      } else {
        this.lastCallout = `CHECKPOINT ${this.checkpoints.getPassedCount()}/${this.checkpoints.getTotalCount()}`;
        this.events.push({ type: 'checkpoint', isFinish: false });
      }
    }
  }

  sampleGhostAt(t: number): GhostFrame | null {
    if (this.ghostReference.length === 0) return null;
    const frames = this.ghostReference;
    if (t <= frames[0].t) return frames[0];
    const last = frames[frames.length - 1];
    if (t >= last.t) return last;
    for (let i = 1; i < frames.length; i++) {
      if (frames[i].t >= t) {
        const a = frames[i - 1];
        const b = frames[i];
        const u = (t - a.t) / Math.max(0.001, b.t - a.t);
        return {
          t,
          x: a.x + (b.x - a.x) * u,
          y: a.y + (b.y - a.y) * u,
          z: a.z + (b.z - a.z) * u,
          yaw: a.yaw + (b.yaw - a.yaw) * u,
        };
      }
    }
    return last;
  }

  getHudSnapshot(): WindRushHudState {
    const ghostEndT =
      this.ghostReference.length > 0
        ? this.ghostReference[this.ghostReference.length - 1].t
        : null;
    const ghostDeltaSeconds =
      this.timer.started && ghostEndT !== null
        ? Number((this.timer.elapsedSeconds - ghostEndT).toFixed(1))
        : null;

    return {
      courseId: this.course.id,
      countdownSeconds: this.timer.countdownSeconds,
      raceStarted: this.timer.started,
      finished: this.timer.finished,
      elapsedSeconds: this.timer.elapsedSeconds,
      speedKmh: Math.round(Math.abs(this.forwardSpeed) * 3.2),
      checkpointsPassed: this.checkpoints.getPassedCount(),
      checkpointsTotal: this.checkpoints.getTotalCount(),
      gustBoostCooldownRatio: Math.max(0, Math.min(1, 1 - this.gustBoostCooldown / 4.2)),
      gustBoostActive: this.gustBoostTimer > 0 || this.ringBoostTimer > 0,
      driftCharge: this.driftCharge,
      grounded: this.grounded,
      inWindTunnel: this.inWindTunnel,
      hasGhost: this.hasGhost,
      ghostDeltaSeconds,
      currentPaceMedal: evaluateRaceMedal(this.course, this.timer.elapsedSeconds),
      lastCallout: this.lastCallout,
      stuntsLanded: this.stuntsLanded,
    };
  }
}
