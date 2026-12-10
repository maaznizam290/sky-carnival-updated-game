import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { audioManager } from '../../audio/AudioManager';
import { probeSoftwareGl } from '../../game3d/CarnivalEngine';
import { buildGhostMesh, buildHeroRig, HeroRigHandles } from '../../game3d/CharacterRig';
import { CompanionId, HatId, SkinId } from '../../types/carnival';
import { RaceCourseDef, RaceResult, WindRushHudState } from '../../types/modes';
import { ghostReplayManager } from './GhostReplayManager';
import { raceResultsRepository } from './RaceResultsRepository';
import { WindRushSimulation } from './WindRushSimulation';

export interface WindRushEngineCallbacks {
  onHudUpdate: (hud: WindRushHudState) => void;
  onFinish: (result: RaceResult) => void;
}

function createSkyDome(topColor: string, horizonColor: string): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.58, horizonColor);
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(380, 20, 14),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false })
  );
}

export class WindRushEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: WindRushEngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;

  private simulation: WindRushSimulation;
  private hero: HeroRigHandles;
  private ghostMesh: THREE.Group;

  private obstacleGroups = new Map<string, THREE.Group>();
  private checkpointRings = new Map<number, THREE.Mesh>();
  private boostRingMeshes: THREE.Mesh[] = [];

  private keys = new Set<string>();
  private touchSteer = 0;
  private touchAccel = false;
  private touchBrake = false;
  private actionQueue = { jump: false, stunt: false, gustBoost: false };

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private hudEmitAccum = 0;
  private paused = false;
  private disposed = false;
  private contextLost = false;
  private finishEmitted = false;
  private resizeObserver: ResizeObserver;

  private readonly camDesired = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    course: RaceCourseDef,
    skinId: SkinId,
    hatId: HatId,
    companionId: CompanionId,
    callbacks: WindRushEngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = probeSoftwareGl();

    const ghostData = ghostReplayManager.loadGhost(course.id);
    const stats = raceResultsRepository.getCourseStats(course.id);
    this.simulation = new WindRushSimulation(
      course,
      ghostData.frames,
      stats.bestTimeSeconds
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(course.skyHorizon);
    this.scene.fog = new THREE.FogExp2(course.fogColor, 0.0042);
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 520);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#e0f2fe', '#64748b', 0.9);
    const sun = new THREE.DirectionalLight('#fffbeb', 1.65);
    sun.position.set(28, 45, 22);
    this.scene.add(hemi, sun, createSkyDome(course.skyTop, course.skyHorizon));

    this.buildCourseVisuals(course);

    this.hero = buildHeroRig(skinId, hatId, companionId);
    this.hero.cloudboard.visible = true;
    this.scene.add(this.hero.root);

    this.ghostMesh = buildGhostMesh();
    this.scene.add(this.ghostMesh);

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.callbacks.onHudUpdate(this.simulation.getHudSnapshot());
    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  private buildCourseVisuals(course: RaceCourseDef): void {
    // Track segments
    for (const seg of course.segments) {
      const dx = seg.end.x - seg.start.x;
      const dy = seg.end.y - seg.start.y;
      const dz = seg.end.z - seg.start.z;
      const horizLen = Math.hypot(dx, dz);
      const totalLen = Math.hypot(dx, dy, dz);
      const yaw = Math.atan2(dx, dz);
      const pitch = Math.atan2(dy, horizLen);

      const group = new THREE.Group();
      group.position.set(
        (seg.start.x + seg.end.x) * 0.5,
        (seg.start.y + seg.end.y) * 0.5,
        (seg.start.z + seg.end.z) * 0.5
      );
      group.rotation.order = 'YXZ';
      group.rotation.y = yaw;
      group.rotation.x = -pitch;

      const deckMat = new THREE.MeshStandardMaterial({
        color: seg.color,
        roughness: 0.42,
        emissive: seg.isShortcut ? '#0891b2' : '#000000',
        emissiveIntensity: seg.isShortcut ? 0.25 : 0,
      });
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(seg.width, 0.45, totalLen + 1.5),
        deckMat
      );
      deck.position.y = -0.22;
      deck.receiveShadow = true;
      group.add(deck);

      const curbMat = new THREE.MeshStandardMaterial({
        color: seg.curbColor,
        roughness: 0.35,
        emissive: seg.curbColor,
        emissiveIntensity: 0.2,
      });
      const curbL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, totalLen + 1.5), curbMat);
      curbL.position.set(-seg.width * 0.5, 0.08, 0);
      const curbR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, totalLen + 1.5), curbMat);
      curbR.position.set(seg.width * 0.5, 0.08, 0);
      group.add(curbL, curbR);

      // Center speed chevron stripes
      const stripeCount = Math.max(2, Math.floor(totalLen / 9));
      const stripeMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
      for (let i = 0; i < stripeCount; i++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 1.8), stripeMat);
        stripe.position.set(0, 0.03, ((i / stripeCount) - 0.45) * totalLen);
        group.add(stripe);
      }

      this.scene.add(group);
    }

    // Stunt Ramps
    const rampMat = new THREE.MeshStandardMaterial({
      color: '#f97316',
      emissive: '#ea580c',
      emissiveIntensity: 0.25,
      roughness: 0.35,
    });
    for (const r of course.ramps) {
      const slopeLen = Math.hypot(r.length, r.height);
      const pitch = Math.atan2(r.height, r.length);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.28, slopeLen), rampMat);
      mesh.position.set(r.pos.x, r.pos.y + r.height * 0.5, r.pos.z);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = r.yaw;
      mesh.rotation.x = -pitch;
      this.scene.add(mesh);
    }

    // Checkpoints + Finish Arch
    for (const cp of course.checkpoints) {
      const isFin = Boolean(cp.isFinish);
      const mat = new THREE.MeshStandardMaterial({
        color: isFin ? '#facc15' : '#22d3ee',
        emissive: isFin ? '#eab308' : '#06b6d4',
        emissiveIntensity: isFin ? 0.6 : 0.3,
        roughness: 0.3,
      });
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(isFin ? 5.6 : 4.8, isFin ? 0.45 : 0.28, 10, 28, Math.PI),
        mat
      );
      arch.position.set(cp.pos.x, cp.pos.y, cp.pos.z);
      arch.rotation.y = cp.yaw;
      this.scene.add(arch);
      this.checkpointRings.set(cp.index, arch);
    }

    // Boost Rings
    for (const br of course.boostRings) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(br.radius, 0.24, 10, 24),
        new THREE.MeshStandardMaterial({
          color: '#fde047',
          emissive: '#f59e0b',
          emissiveIntensity: 0.75,
          roughness: 0.2,
        })
      );
      ring.position.set(br.pos.x, br.pos.y, br.pos.z);
      ring.rotation.y = br.yaw;
      this.scene.add(ring);
      this.boostRingMeshes.push(ring);
    }

    // Wind Tunnels
    for (const wt of course.windTunnels) {
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const u = i / (steps - 1);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(wt.radius * 0.85, 0.14, 8, 22),
          new THREE.MeshBasicMaterial({
            color: '#67e8f9',
            transparent: true,
            opacity: 0.55,
          })
        );
        ring.position.set(
          wt.start.x + (wt.end.x - wt.start.x) * u,
          wt.start.y + (wt.end.y - wt.start.y) * u + 0.8,
          wt.start.z + (wt.end.z - wt.start.z) * u
        );
        ring.rotation.y = Math.atan2(wt.end.x - wt.start.x, wt.end.z - wt.start.z);
        this.scene.add(ring);
      }
    }

    // Obstacles
    for (const obs of course.obstacles) {
      const g = new THREE.Group();
      g.position.set(obs.pos.x, obs.pos.y, obs.pos.z);
      if (obs.kind === 'floating_balloon') {
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(obs.radius, 18, 14),
          new THREE.MeshStandardMaterial({ color: obs.color, roughness: 0.3 })
        );
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(obs.radius * 0.96, 0.14, 8, 22),
          new THREE.MeshStandardMaterial({ color: obs.stripeColor ?? '#ffffff', roughness: 0.35 })
        );
        band.rotation.x = Math.PI / 2;
        g.add(sphere, band);
      } else if (obs.kind === 'pinwheel_gate') {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.25, 0.35, 8, 8),
          new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 })
        );
        pole.position.y = -3.5;
        const rotor = new THREE.Group();
        rotor.name = 'rotor';
        const bladeMat = new THREE.MeshStandardMaterial({ color: obs.color, roughness: 0.35 });
        for (let i = 0; i < 4; i++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.75, 0.16), bladeMat);
          blade.rotation.z = (i * Math.PI) / 2;
          rotor.add(blade);
        }
        g.add(pole, rotor);
      } else if (obs.kind === 'rotating_sweeper') {
        const hub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.7, 0.85, 1.4, 12),
          new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 })
        );
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(obs.sweepLength ?? 4.4, 0.45, 0.45),
          new THREE.MeshStandardMaterial({
            color: obs.color,
            emissive: obs.color,
            emissiveIntensity: 0.45,
            roughness: 0.3,
          })
        );
        bar.name = 'sweeperBar';
        g.add(hub, bar);
      }
      this.scene.add(g);
      this.obstacleGroups.set(obs.id, g);
    }
  }

  // ---------------- Public Input Hooks ----------------

  setTouchSteer(steer: number): void {
    this.touchSteer = steer;
  }

  setTouchAccel(held: boolean): void {
    this.touchAccel = held;
  }

  setTouchBrake(held: boolean): void {
    this.touchBrake = held;
  }

  triggerAction(action: 'jump' | 'stunt' | 'gustBoost'): void {
    this.actionQueue[action] = true;
  }

  setPaused(p: boolean): void {
    this.paused = p;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (e.code === 'Space') this.actionQueue.jump = true;
    if (e.code === 'KeyF') this.actionQueue.stunt = true;
    if (e.code === 'KeyJ' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.actionQueue.gustBoost = true;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
    });
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;

    if (!this.paused && !this.contextLost) {
      this.stepFrame(dt);
      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.callbacks.onHudUpdate(this.simulation.getHudSnapshot());
    }
  };

  private stepFrame(dt: number): void {
    let steer = this.touchSteer;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;
    const accelerate =
      this.touchAccel || this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const brake = this.touchBrake || this.keys.has('KeyS') || this.keys.has('ArrowDown');

    this.simulation.step(dt, {
      steer: Math.max(-1, Math.min(1, steer)),
      accelerate,
      brake,
      jumpPressed: this.actionQueue.jump,
      stuntPressed: this.actionQueue.stunt,
      gustBoostPressed: this.actionQueue.gustBoost,
    });
    this.actionQueue = { jump: false, stunt: false, gustBoost: false };

    for (const ev of this.simulation.events) {
      if (ev.type === 'race_go') audioManager.playUnlock();
      else if (ev.type === 'checkpoint') {
        if (ev.isFinish) audioManager.playComplete();
        else audioManager.playRing();
      } else if (ev.type === 'boost_ring') audioManager.playRing();
      else if (ev.type === 'gust_boost') audioManager.playWindJump();
      else if (ev.type === 'jump') audioManager.playJump();
      else if (ev.type === 'stunt') audioManager.playStunt();
      else if (ev.type === 'bounce') audioManager.playBounce();
      else if (ev.type === 'finish' && !this.finishEmitted) {
        this.finishEmitted = true;
        this.callbacks.onHudUpdate(this.simulation.getHudSnapshot());
        this.callbacks.onFinish(ev.result);
      }
    }

    // Update Hero Visuals
    const p = this.simulation.playerPos;
    this.hero.root.position.set(p.x, p.y + 0.16, p.z);
    this.hero.root.rotation.y = this.simulation.playerYaw;
    this.hero.bodyPivot.rotation.z = this.simulation.boardRoll;
    this.hero.bodyPivot.rotation.x =
      this.simulation.stuntTimer > 0 ? (this.simulation.stuntTimer / 0.48) * Math.PI * 2 : 0;
    if (this.hero.hatPropeller) this.hero.hatPropeller.rotation.y += dt * 16;

    // Update Ghost Visual
    const gFrame = this.simulation.sampleGhostAt(this.simulation.timer.elapsedSeconds);
    if (gFrame && this.simulation.timer.started) {
      this.ghostMesh.visible = true;
      this.ghostMesh.position.set(gFrame.x, gFrame.y, gFrame.z);
      this.ghostMesh.rotation.y = gFrame.yaw;
    } else {
      this.ghostMesh.visible = false;
    }

    // Update animated obstacles & boost rings
    for (const obs of this.simulation.course.obstacles) {
      const g = this.obstacleGroups.get(obs.id);
      if (!g) continue;
      const ang = this.simulation.obstacleAngles.get(obs.id) ?? 0;
      if (obs.kind === 'floating_balloon') {
        g.position.y = obs.pos.y + Math.sin(this.simulation.timer.elapsedSeconds * 2.2 + (obs.phase ?? 0)) * 0.45;
      } else if (obs.kind === 'pinwheel_gate') {
        const rotor = g.getObjectByName('rotor');
        if (rotor) rotor.rotation.z = ang;
      } else if (obs.kind === 'rotating_sweeper') {
        const bar = g.getObjectByName('sweeperBar');
        if (bar) bar.rotation.y = -ang;
      }
    }
    for (const r of this.boostRingMeshes) {
      r.rotation.z += dt * 1.8;
    }

    // Highlight active checkpoint arch
    const activeCpIdx = this.simulation.checkpoints.getPassedCount();
    for (const [idx, mesh] of this.checkpointRings) {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (idx < activeCpIdx) {
        mat.emissiveIntensity = 0.08;
        mat.opacity = 0.4;
      } else if (idx === activeCpIdx) {
        mat.emissiveIntensity = 0.85;
      }
    }

    // Dynamic Chase Camera + Speed FOV surge
    const speedRatio = Math.min(1, Math.max(0, this.simulation.forwardSpeed / 40));
    const targetFov = 60 + speedRatio * 16;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();

    const fx = Math.sin(this.simulation.playerYaw);
    const fz = Math.cos(this.simulation.playerYaw);
    this.camDesired.set(p.x - fx * 9.5, p.y + 4.4, p.z - fz * 9.5);
    this.camera.position.lerp(this.camDesired, Math.min(1, dt * 9));
    this.lookTarget.set(p.x + fx * 6, p.y + 1.5, p.z + fz * 6);
    this.camera.lookAt(this.lookTarget);
  }

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.scene.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else if (mat) mat.dispose();
    });
    this.envRT.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
