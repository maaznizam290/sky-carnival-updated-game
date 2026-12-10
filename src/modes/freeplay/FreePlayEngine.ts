import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { audioManager } from '../../audio/AudioManager';
import { probeSoftwareGl } from '../../game3d/CarnivalEngine';
import { buildHeroRig, HeroRigHandles } from '../../game3d/CharacterRig';
import { sampleCatmullRom } from '../../game3d/PhysicsAndMovement';
import { ParticlePool } from '../../game3d/WorldBuilder';
import { CompanionId, HatId, SkinId } from '../../types/carnival';
import { FreePlayHudState, PlaygroundZoneId } from '../../types/modes';
import { FreePlaySimulation } from './FreePlaySimulation';
import {
  PLAYGROUND_CREATURES,
  PLAYGROUND_PLATFORMS,
  PLAYGROUND_SLIDES,
  PLAYGROUND_TREASURES,
} from './PlaygroundWorld';

export interface FreePlayEngineCallbacks {
  onHudUpdate: (hud: FreePlayHudState) => void;
}

function createSkyDome(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.58, '#bae6fd');
    grad.addColorStop(1, '#fef9c3');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(320, 20, 14),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false })
  );
}

export class FreePlayEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: FreePlayEngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;

  private simulation: FreePlaySimulation;
  private hero: HeroRigHandles;
  private particles: ParticlePool;

  private mushroomGroups = new Map<string, THREE.Group>();
  private balloonGroups = new Map<string, THREE.Group>();
  private windmillRotors = new Map<string, THREE.Group>();
  private toyGroups = new Map<string, THREE.Group>();
  private creatureGroups = new Map<string, THREE.Group>();
  private treasureGroups = new Map<string, THREE.Group>();

  private keys = new Set<string>();
  private stickX = 0;
  private stickZ = 0;
  private pullHeld = false;
  private cameraYaw = 0;
  private draggingLook = false;
  private lastPointerX = 0;
  private actionQueue = { jump: false, windJump: false, gust: false, stunt: false };

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private hudEmitAccum = 0;
  private paused = false;
  private disposed = false;
  private contextLost = false;
  private resizeObserver: ResizeObserver;

  private readonly camDesired = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    startZone: PlaygroundZoneId,
    skinId: SkinId,
    hatId: HatId,
    companionId: CompanionId,
    callbacks: FreePlayEngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = probeSoftwareGl();
    this.simulation = new FreePlaySimulation(startZone);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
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
    this.scene.background = new THREE.Color('#bae6fd');
    this.scene.fog = new THREE.FogExp2('#dff2ff', 0.0048);
    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 440);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#e0f2fe', '#94a3b8', 0.9);
    const sun = new THREE.DirectionalLight('#fffbeb', 1.65);
    sun.position.set(32, 46, 24);
    this.scene.add(hemi, sun, createSkyDome());

    this.particles = new ParticlePool(160);
    this.scene.add(this.particles.mesh);

    this.buildPlaygroundScenery();

    this.hero = buildHeroRig(skinId, hatId, companionId);
    this.scene.add(this.hero.root);

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.callbacks.onHudUpdate(this.simulation.getHudSnapshot());
    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  private buildPlaygroundScenery(): void {
    // 1. Islands & Bridges
    for (const plat of PLAYGROUND_PLATFORMS) {
      const g = new THREE.Group();
      const topMat = new THREE.MeshStandardMaterial({ color: plat.topColor, roughness: 0.56 });
      const rockMat = new THREE.MeshStandardMaterial({
        color: plat.rockColor ?? '#92400e',
        roughness: 0.78,
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: plat.trimColor ?? '#fde047',
        roughness: 0.42,
      });

      if (plat.shape === 'cylinder') {
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(plat.size.x, plat.size.x * 0.92, 0.7, 24),
          topMat
        );
        cap.position.y = -0.35;
        const under = new THREE.Mesh(
          new THREE.ConeGeometry(plat.size.x * 0.88, plat.size.y, 12),
          rockMat
        );
        under.rotation.x = Math.PI;
        under.position.y = -0.7 - plat.size.y * 0.5;
        const trim = new THREE.Mesh(
          new THREE.TorusGeometry(plat.size.x * 0.96, 0.16, 8, 28),
          trimMat
        );
        trim.rotation.x = Math.PI / 2;
        trim.position.y = -0.05;
        g.add(cap, under, trim);
      } else {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(plat.size.x, 0.7, plat.size.z), topMat);
        cap.position.y = -0.35;
        const under = new THREE.Mesh(
          new THREE.BoxGeometry(plat.size.x * 0.88, plat.size.y, plat.size.z * 0.88),
          rockMat
        );
        under.position.y = -0.7 - plat.size.y * 0.5;
        g.add(cap, under);
      }
      g.position.set(plat.pos.x, plat.pos.y, plat.pos.z);
      this.scene.add(g);
    }

    // Bounce Beach Lagoon Pool Disc
    const pool = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.2, 0.12, 24),
      new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#0891b2',
        emissiveIntensity: 0.25,
        roughness: 0.15,
        metalness: 0.1,
      })
    );
    pool.position.set(-18, 0.08, 16);
    this.scene.add(pool);

    // Secret Cloud Village Cottages & Hidden Crystal Cave Arch
    const cottagePositions = [
      { x: 32, y: 3.5, z: 4, color: '#fb7185' },
      { x: 25, y: 3.5, z: -10, color: '#38bdf8' },
      { x: 35, y: 3.5, z: 2, color: '#facc15' },
    ];
    for (const c of cottagePositions) {
      const house = new THREE.Group();
      const walls = new THREE.Mesh(
        new THREE.CylinderGeometry(1.7, 1.8, 2.4, 8),
        new THREE.MeshStandardMaterial({ color: '#fffbeb', roughness: 0.65 })
      );
      walls.position.y = 1.2;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(2.3, 1.8, 8),
        new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.45 })
      );
      roof.position.y = 3.2;
      house.add(walls, roof);
      house.position.set(c.x, c.y, c.z);
      this.scene.add(house);
    }

    // Crystal Cave Arch on cave ledge
    const caveArch = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.95, 10, 18, Math.PI),
      new THREE.MeshStandardMaterial({
        color: '#6d28d9',
        emissive: '#4c1d95',
        emissiveIntensity: 0.35,
        roughness: 0.45,
      })
    );
    caveArch.position.set(41, 6.2, -12);
    caveArch.rotation.y = Math.PI / 4;
    this.scene.add(caveArch);

    // Cloud Slide Visual Track
    for (const slide of PLAYGROUND_SLIDES) {
      const mat = new THREE.MeshStandardMaterial({
        color: slide.color,
        emissive: '#0891b2',
        emissiveIntensity: 0.25,
        roughness: 0.25,
      });
      for (let i = 0; i <= 26; i++) {
        const s = sampleCatmullRom(slide.points, i / 26);
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.35, 12), mat);
        seg.position.set(s.pos.x, s.pos.y, s.pos.z);
        this.scene.add(seg);
      }
    }

    // Giant Bouncy Mushrooms
    for (const m of this.simulation.mushrooms) {
      const g = new THREE.Group();
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.65, 1.3, 10),
        new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.6 })
      );
      stem.position.y = 0.3;
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(m.def.radius, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshStandardMaterial({ color: m.def.capColor, roughness: 0.35 })
      );
      cap.position.y = 0.4;
      g.add(stem, cap);
      g.position.set(m.def.pos.x, m.def.pos.y, m.def.pos.z);
      this.scene.add(g);
      this.mushroomGroups.set(m.def.id, g);
    }

    // Inflatable Balloons
    for (const b of this.simulation.balloons) {
      const g = new THREE.Group();
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(b.def.radius, 16, 12),
        new THREE.MeshStandardMaterial({ color: b.def.color, roughness: 0.28 })
      );
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(b.def.radius * 0.96, 0.12, 8, 20),
        new THREE.MeshStandardMaterial({ color: b.def.stripeColor, roughness: 0.35 })
      );
      band.rotation.x = Math.PI / 2;
      g.add(orb, band);
      g.position.set(b.pos.x, b.pos.y, b.pos.z);
      this.scene.add(g);
      this.balloonGroups.set(b.def.id, g);
    }

    // Spinning Windmills
    for (const wm of this.simulation.windmills) {
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.8, 4.6, 10),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 })
      );
      tower.position.set(wm.def.pos.x, wm.def.pos.y + 2.3, wm.def.pos.z);
      this.scene.add(tower);

      const rotor = new THREE.Group();
      rotor.position.set(wm.def.pos.x, wm.def.pos.y + 4.2, wm.def.pos.z + 0.55);
      const bladeMat = new THREE.MeshStandardMaterial({ color: wm.def.color, roughness: 0.35 });
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(wm.def.bladeLength, 0.65, 0.14),
          bladeMat
        );
        blade.rotation.z = (i * Math.PI) / 2;
        rotor.add(blade);
      }
      this.scene.add(rotor);
      this.windmillRotors.set(wm.def.id, rotor);
    }

    // Toys (Beach Balls, Star Cubes, Wind Chime Bells)
    for (const t of this.simulation.toys) {
      const g = new THREE.Group();
      if (t.def.kind === 'beach_ball') {
        g.add(
          new THREE.Mesh(
            new THREE.SphereGeometry(t.def.radius, 14, 12),
            new THREE.MeshStandardMaterial({ color: t.def.color, roughness: 0.3 })
          )
        );
      } else if (t.def.kind === 'star_cube') {
        g.add(
          new THREE.Mesh(
            new THREE.BoxGeometry(t.def.radius * 1.6, t.def.radius * 1.6, t.def.radius * 1.6),
            new THREE.MeshStandardMaterial({
              color: t.def.color,
              emissive: '#ca8a04',
              emissiveIntensity: 0.25,
              roughness: 0.35,
            })
          )
        );
      } else {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.12, 2.2, 8),
          new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.7 })
        );
        const bell = new THREE.Mesh(
          new THREE.ConeGeometry(0.55, 0.9, 12),
          new THREE.MeshStandardMaterial({
            color: t.def.color,
            emissive: t.def.color,
            emissiveIntensity: 0.35,
            metalness: 0.4,
            roughness: 0.25,
          })
        );
        bell.position.y = 0.85;
        g.add(post, bell);
      }
      g.position.set(t.pos.x, t.pos.y, t.pos.z);
      this.scene.add(g);
      this.toyGroups.set(t.def.id, g);
    }

    // Sky Creatures
    for (const cr of PLAYGROUND_CREATURES) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.65, 14, 12),
        new THREE.MeshStandardMaterial({ color: cr.color, roughness: 0.4 })
      );
      body.position.y = 0.65;
      const crown = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({
          color: cr.accentColor,
          emissive: cr.accentColor,
          emissiveIntensity: 0.45,
        })
      );
      crown.position.y = 1.45;
      g.add(body, crown);
      g.position.set(cr.pos.x, cr.pos.y, cr.pos.z);
      this.scene.add(g);
      this.creatureGroups.set(cr.id, g);
    }

    // Optional Treasures
    for (const tr of PLAYGROUND_TREASURES) {
      const g = new THREE.Group();
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55, 0),
        new THREE.MeshStandardMaterial({
          color: '#f472b6',
          emissive: '#ec4899',
          emissiveIntensity: 0.6,
          roughness: 0.2,
        })
      );
      g.add(gem);
      g.position.set(tr.pos.x, tr.pos.y, tr.pos.z);
      g.visible = !this.simulation.discoverySave.collectedTreasures.includes(tr.id);
      this.scene.add(g);
      this.treasureGroups.set(tr.id, g);
    }
  }

  teleportToZone(zoneId: PlaygroundZoneId): void {
    audioManager.playRing();
    this.simulation.teleportToZone(zoneId);
    this.callbacks.onHudUpdate(this.simulation.getHudSnapshot());
  }

  setJoystick(x: number, z: number): void {
    this.stickX = x;
    this.stickZ = z;
  }

  setPullHeld(held: boolean): void {
    this.pullHeld = held;
  }

  triggerAction(action: 'jump' | 'windJump' | 'gust' | 'stunt'): void {
    this.actionQueue[action] = true;
  }

  setPaused(p: boolean): void {
    this.paused = p;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (e.code === 'Space') this.actionQueue.jump = true;
    if (e.code === 'KeyK') this.actionQueue.windJump = true;
    if (e.code === 'KeyJ') this.actionQueue.gust = true;
    if (e.code === 'KeyF') this.actionQueue.stunt = true;
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    this.draggingLook = true;
    this.lastPointerX = e.clientX;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.draggingLook) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.cameraYaw -= dx * 0.0065;
  };

  private onPointerUp = () => {
    this.draggingLook = false;
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    dom.addEventListener('webglcontextrestored', () => {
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
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.callbacks.onHudUpdate(this.simulation.getHudSnapshot());
    }
  };

  private stepFrame(dt: number): void {
    let moveX = this.stickX;
    let moveZ = this.stickZ;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;

    this.simulation.step(dt, {
      moveX: Math.max(-1, Math.min(1, moveX)),
      moveZ: Math.max(-1, Math.min(1, moveZ)),
      cameraYaw: this.cameraYaw,
      jumpPressed: this.actionQueue.jump,
      gustPressed: this.actionQueue.gust,
      windJumpPressed: this.actionQueue.windJump,
      pullHeld: this.pullHeld || this.keys.has('KeyR'),
      stuntPressed: this.actionQueue.stunt,
    });
    this.actionQueue = { jump: false, windJump: false, gust: false, stunt: false };

    for (const ev of this.simulation.events) {
      if (ev.type === 'jump') audioManager.playJump();
      else if (ev.type === 'wind_jump') {
        audioManager.playWindJump();
        this.particles.emitBurst(ev.pos.x, ev.pos.y, ev.pos.z, 12, 0x38bdf8, 6);
      } else if (ev.type === 'gust_blast') audioManager.playGustBlast();
      else if (ev.type === 'mushroom_bounce') {
        audioManager.playBounce();
        this.particles.emitBurst(ev.pos.x, ev.pos.y + 0.6, ev.pos.z, 10, 0xf472b6, 6);
      } else if (ev.type === 'balloon_pop') {
        audioManager.playPinwheel();
        this.particles.emitBurst(ev.pos.x, ev.pos.y, ev.pos.z, 16, 0xfacc15, 8);
      } else if (ev.type === 'windmill_spin' || ev.type === 'chime') audioManager.playRing();
      else if (ev.type === 'discover_zone' || ev.type === 'discover_creature' || ev.type === 'collect_treasure') {
        audioManager.playStar();
      }
    }

    this.particles.update(dt);

    // Sync Hero
    const p = this.simulation.playerPos;
    this.hero.root.position.set(p.x, p.y, p.z);
    this.hero.root.rotation.y = this.simulation.playerYaw;
    const swing = this.simulation.grounded ? Math.sin(this.simulation.runCycle) * 0.55 : 0.25;
    this.hero.leftLeg.rotation.x = swing;
    this.hero.rightLeg.rotation.x = -swing;
    this.hero.leftArm.rotation.x = -swing * 0.85;
    this.hero.rightArm.rotation.x = swing * 0.85;
    this.hero.bodyPivot.rotation.x =
      this.simulation.stuntTimer > 0 && this.simulation.stuntKind === 'flip'
        ? (this.simulation.stuntTimer / 0.5) * Math.PI * 2
        : 0;
    if (this.hero.hatPropeller) this.hero.hatPropeller.rotation.y += dt * 10;

    // Sync Balloons, Mushrooms, Windmills, Toys, Creatures, Treasures
    for (const m of this.simulation.mushrooms) {
      const g = this.mushroomGroups.get(m.def.id);
      if (g) {
        const sq = m.squashTimer > 0 ? 1 + Math.sin(m.squashTimer * 25) * 0.22 : 1;
        g.scale.set(sq, 2 - sq, sq);
      }
    }
    for (const b of this.simulation.balloons) {
      const g = this.balloonGroups.get(b.def.id);
      if (g) {
        g.visible = b.poppedTimer <= 0;
        g.position.set(b.pos.x, b.pos.y, b.pos.z);
      }
    }
    for (const wm of this.simulation.windmills) {
      const r = this.windmillRotors.get(wm.def.id);
      if (r) r.rotation.z = wm.angle;
    }
    for (const t of this.simulation.toys) {
      const g = this.toyGroups.get(t.def.id);
      if (g) {
        g.position.set(t.pos.x, t.pos.y, t.pos.z);
        g.rotation.y = t.rotY;
      }
    }
    for (const cr of PLAYGROUND_CREATURES) {
      const g = this.creatureGroups.get(cr.id);
      if (g) {
        g.position.y = cr.pos.y + Math.abs(Math.sin(this.simulation.elapsed * 2.5 + cr.pos.x)) * 0.35;
        g.rotation.y += dt * 0.9;
      }
    }
    for (const tr of PLAYGROUND_TREASURES) {
      const g = this.treasureGroups.get(tr.id);
      if (g) {
        g.visible = !this.simulation.discoverySave.collectedTreasures.includes(tr.id);
        g.rotation.y += dt * 1.8;
      }
    }

    // 3rd person camera
    this.camDesired.set(
      p.x + Math.sin(this.cameraYaw) * 11.2,
      p.y + 5.0,
      p.z + Math.cos(this.cameraYaw) * 11.2
    );
    this.camera.position.lerp(this.camDesired, Math.min(1, dt * 8));
    this.lookTarget.set(p.x, p.y + 1.4, p.z);
    this.camera.lookAt(this.lookTarget);
  }

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    this.scene.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else if (mat) mat.dispose();
    });
    this.envRT.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
