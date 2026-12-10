import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { audioManager } from '../audio/AudioManager';
import { BuilderRenderer } from '../skybuilder/BuilderRenderer';
import { constructionRepository } from '../skybuilder/ConstructionRepository';
import {
  ActivityDef,
  ActivityResult,
  BuildToolType,
  CompanionId,
  GameMode,
  GhostFrame,
  HatId,
  HudSnapshot,
  SkinId,
} from '../types/carnival';
import { buildGhostMesh, buildHeroRig, HeroRigHandles } from './CharacterRig';
import { CarnivalSimulation, PlayerInput } from './PhysicsAndMovement';
import { buildCarnivalWorld, BuiltWorld } from './WorldBuilder';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onComplete: (result: ActivityResult) => void;
}

export interface EngineActionQueue {
  jump: boolean;
  gust: boolean;
  windJump: boolean;
  stunt: boolean;
  interact: boolean;
}

export function probeSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);
  } catch {
    return false;
  }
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
  const geo = new THREE.SphereGeometry(280, 20, 14);
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false });
  return new THREE.Mesh(geo, mat);
}

export class CarnivalEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;
  private sunLight: THREE.DirectionalLight;
  private skyDome: THREE.Mesh;

  private simulation: CarnivalSimulation;
  private world: BuiltWorld;
  private builderRenderer: BuilderRenderer;
  private hero: HeroRigHandles;
  private ghostMesh: THREE.Group | null = null;
  private prevBestTimeSeconds: number | null;

  private rafId: number | null = null;
  private timerId: number | null = null;
  private paused = false;
  private disposed = false;
  private contextLost = false;
  private lastFrameMs = 0;
  private hudEmitAccum = 0;
  private completionEmitted = false;

  // Input state
  private keys = new Set<string>();
  private stickX = 0;
  private stickZ = 0;
  private pullHeldButton = false;
  private cameraYaw = 0;
  private cameraSensitivity = 1.0;
  private draggingLook = false;
  private lastPointerX = 0;
  private pointerDownPos = { x: 0, y: 0 };
  private actionQueue: EngineActionQueue = {
    jump: false,
    gust: false,
    windJump: false,
    stunt: false,
    interact: false,
  };

  // Pre-allocated camera, raycast & math helpers (zero GC in render loop)
  private readonly camTarget = new THREE.Vector3();
  private readonly camDesired = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    activity: ActivityDef,
    mode: GameMode,
    skinId: SkinId,
    hatId: HatId,
    companionId: CompanionId,
    ghostRun: GhostFrame[],
    prevBestTimeSeconds: number | null,
    cameraSensitivity: number,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.prevBestTimeSeconds = prevBestTimeSeconds;
    this.cameraSensitivity = cameraSensitivity;
    this.isSoftwareGl = probeSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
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
    this.scene.background = new THREE.Color(activity.skyHorizon);
    this.scene.fog = new THREE.FogExp2(activity.fogColor, 0.0055);

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 450);

    // PMREM Studio + Sky Environment for PBR materials
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Sky Dome
    this.skyDome = createSkyDome(activity.skyTop, activity.skyHorizon);
    this.scene.add(this.skyDome);

    // 3-Point Sky Lighting
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x9a6b4c, 0.72);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.75);
    this.sunLight.position.set(18, 32, 16);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 90;
      const d = 24;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Build Simulation, World, BuilderRenderer, Hero, and Ghost
    const initialSandboxObjects =
      mode === 'free_build' ? constructionRepository.loadSandbox(activity.id) : [];
    this.simulation = new CarnivalSimulation(activity, mode, ghostRun, initialSandboxObjects);
    this.world = buildCarnivalWorld(activity);
    this.scene.add(this.world.root);

    this.builderRenderer = new BuilderRenderer(this.simulation.builder.anchors);
    this.scene.add(this.builderRenderer.root);

    this.hero = buildHeroRig(skinId, hatId, companionId);
    this.scene.add(this.hero.root);

    if (mode === 'wind_rush' && ghostRun.length > 0) {
      this.ghostMesh = buildGhostMesh();
      this.scene.add(this.ghostMesh);
    }

    // Initial camera placement behind player
    this.camera.position.set(
      this.simulation.playerPos.x,
      this.simulation.playerPos.y + 5.5,
      this.simulation.playerPos.z + 10.5
    );
    this.camera.lookAt(
      this.simulation.playerPos.x,
      this.simulation.playerPos.y + 1.5,
      this.simulation.playerPos.z - 4
    );

    // Events
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastFrameMs = performance.now();
    this.callbacks.onHudUpdate(this.simulation.getHudSnapshot());
    this.scheduleNextTick();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) {
      this.lastFrameMs = performance.now();
    }
  }

  setJoystick(x: number, z: number): void {
    this.stickX = Math.max(-1, Math.min(1, x));
    this.stickZ = Math.max(-1, Math.min(1, z));
  }

  setPullHeld(held: boolean): void {
    this.pullHeldButton = held;
  }

  triggerAction(action: keyof EngineActionQueue): void {
    this.actionQueue[action] = true;
  }

  teleportToCheckpoint(index: number): void {
    const plat = this.simulation.activity.platforms[index];
    if (!plat) return;
    this.simulation.playerPos = { x: plat.pos.x, y: plat.pos.y + 1.2, z: plat.pos.z };
    this.simulation.playerVel = { x: 0, y: 0, z: 0 };
    this.simulation.surfingTrackId = null;
    this.simulation.checkpointPos = { ...this.simulation.playerPos };
    this.world.particles.emitBurst(
      this.simulation.playerPos.x,
      this.simulation.playerPos.y + 1,
      this.simulation.playerPos.z,
      18,
      0x38bdf8,
      6
    );
  }

  // ---------------- SkyBuilder API ----------------

  toggleBuildMode(): void {
    if (this.simulation.builder.isActive()) {
      this.simulation.builder.exitBuildMode();
    } else {
      this.simulation.builder.enterBuildMode();
      this.simulation.builder.refreshPreview(
        this.simulation.activity.platforms,
        this.simulation.unlockedIds
      );
      if (!this.simulation.builder.getPreview()?.startAnchorId &&
          !this.simulation.builder.getPreview()?.targetAnchorId) {
        this.simulation.autoSelectNearestAnchor();
      }
    }
    audioManager.playClick();
    this.emitHudNow();
  }

  exitBuildMode(): void {
    this.simulation.builder.exitBuildMode();
    audioManager.playClick();
    this.emitHudNow();
  }

  selectBuildTool(tool: BuildToolType): void {
    this.simulation.selectBuildTool(tool);
    audioManager.playClick();
    this.emitHudNow();
  }

  autoSelectNearestAnchor(): void {
    this.simulation.autoSelectNearestAnchor();
    audioManager.playClick();
    this.emitHudNow();
  }

  rotateBouncePad(deltaRad: number): void {
    this.simulation.rotateBouncePad(deltaRad);
    audioManager.playClick();
    this.emitHudNow();
  }

  confirmBuild(): void {
    const built = this.simulation.confirmBuild();
    if (built) {
      this.persistSandboxIfNeeded();
      audioManager.playBuild();
      this.processSimulationEvents();
    }
    this.emitHudNow();
  }

  undoLastBuild(): void {
    const removed = this.simulation.undoLastBuild();
    if (removed) {
      this.persistSandboxIfNeeded();
      audioManager.playDismantle();
      this.processSimulationEvents();
    }
    this.emitHudNow();
  }

  dismantleNearest(): void {
    const nearId = this.simulation.builder.findNearestDismantleId(this.simulation.playerPos);
    if (!nearId) return;
    const removed = this.simulation.dismantleObject(nearId);
    if (removed) {
      this.persistSandboxIfNeeded();
      audioManager.playDismantle();
      this.processSimulationEvents();
    }
    this.emitHudNow();
  }

  resetSandbox(): void {
    this.simulation.resetSandbox();
    if (this.simulation.mode === 'free_build') {
      constructionRepository.clearSandbox(this.simulation.activity.id);
    }
    audioManager.playDismantle();
    this.emitHudNow();
  }

  private persistSandboxIfNeeded(): void {
    if (this.simulation.mode === 'free_build') {
      constructionRepository.saveSandbox(
        this.simulation.activity.id,
        this.simulation.builder.constructedObjects
      );
    }
  }

  private emitHudNow(): void {
    this.callbacks.onHudUpdate(this.simulation.getHudSnapshot());
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.keys.has(e.code)) return;
    this.keys.add(e.code);

    if (e.code === 'Space') this.actionQueue.jump = true;
    if (e.code === 'KeyJ') this.actionQueue.gust = true;
    if (e.code === 'KeyK' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.actionQueue.windJump = true;
    }
    if (e.code === 'KeyF') this.actionQueue.stunt = true;
    if (e.code === 'KeyE') this.actionQueue.interact = true;

    if (e.code === 'KeyB') this.toggleBuildMode();
    if (e.code === 'Digit1') this.selectBuildTool('cloud_bridge');
    if (e.code === 'Digit2') this.selectBuildTool('rope_ladder');
    if (e.code === 'Digit3') this.selectBuildTool('bounce_pad');
    if (e.code === 'KeyZ') this.rotateBouncePad(-0.22);
    if (e.code === 'KeyX') this.rotateBouncePad(0.22);
    if (e.code === 'Enter' && this.simulation.builder.isActive()) this.confirmBuild();
    if (e.code === 'Backspace' && this.simulation.builder.isActive()) this.undoLastBuild();
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleWindowBlur = (): void => {
    this.keys.clear();
    this.stickX = 0;
    this.stickZ = 0;
    this.pullHeldButton = false;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.draggingLook = true;
    this.lastPointerX = e.clientX;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.draggingLook) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.cameraYaw -= dx * 0.0055 * this.cameraSensitivity;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const travel = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (this.draggingLook && travel < 8 && this.simulation.builder.isActive()) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNdc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObjects(this.builderRenderer.anchorHitMeshes, false);
      if (hits.length > 0) {
        const anchorId = hits[0].object.userData.anchorId as string | undefined;
        if (anchorId && this.simulation.selectAnchor(anchorId)) {
          audioManager.playClick();
          this.emitHudNow();
        }
      }
    }
    this.draggingLook = false;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.lastFrameMs = performance.now();
  };

  private buildInput(dt: number): PlayerInput {
    let moveX = this.stickX;
    let moveZ = this.stickZ;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;

    if (this.keys.has('KeyQ')) this.cameraYaw += 1.9 * dt * this.cameraSensitivity;
    if (this.keys.has('KeyC')) this.cameraYaw -= 1.9 * dt * this.cameraSensitivity;

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const input: PlayerInput = {
      moveX,
      moveZ,
      cameraYaw: this.cameraYaw,
      jumpPressed: this.actionQueue.jump,
      gustPressed: this.actionQueue.gust,
      windJumpPressed: this.actionQueue.windJump,
      pullHeld: this.pullHeldButton || this.keys.has('KeyL') || this.keys.has('KeyR'),
      stuntPressed: this.actionQueue.stunt,
      interactPressed: this.actionQueue.interact,
    };

    this.actionQueue.jump = false;
    this.actionQueue.gust = false;
    this.actionQueue.windJump = false;
    this.actionQueue.stunt = false;
    this.actionQueue.interact = false;

    return input;
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.rafId = window.requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(fn: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (sync) {
        gl.flush();
        const check = () => {
          if (this.disposed) {
            gl.deleteSync(sync);
            return;
          }
          const status = gl.clientWaitSync(sync, 0, 0);
          if (status === gl.TIMEOUT_EXPIRED) {
            this.timerId = window.setTimeout(check, 16);
          } else {
            gl.deleteSync(sync);
            this.timerId = window.setTimeout(fn, 80);
          }
        };
        this.timerId = window.setTimeout(check, 80);
        return;
      }
    }
    this.timerId = window.setTimeout(fn, 80);
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.008, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;

    if (!this.paused && !this.contextLost) {
      const input = this.buildInput(dt);
      this.simulation.step(dt, input);
      this.processSimulationEvents();
      this.syncSceneToSimulation(dt);
      this.world.particles.update(dt);

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.callbacks.onHudUpdate(this.simulation.getHudSnapshot());
      }

      if (this.simulation.finishReached && !this.completionEmitted) {
        this.completionEmitted = true;
        audioManager.playComplete();
        const result = this.simulation.buildResult(this.prevBestTimeSeconds);
        this.callbacks.onHudUpdate(this.simulation.getHudSnapshot());
        this.callbacks.onComplete(result);
      }

      this.renderer.render(this.scene, this.camera);
    }

    this.scheduleNextTick();
  }

  private processSimulationEvents(): void {
    for (const ev of this.simulation.events) {
      switch (ev.type) {
        case 'jump':
          audioManager.playJump();
          break;
        case 'wind_jump':
          audioManager.playWindJump();
          this.world.particles.emitBurst(ev.pos.x, ev.pos.y + 0.5, ev.pos.z, 16, 0x38bdf8, 8);
          break;
        case 'gust_blast':
          audioManager.playGustBlast();
          this.world.particles.emitBurst(
            ev.pos.x + Math.sin(ev.yaw) * 1.4,
            ev.pos.y + 1.0,
            ev.pos.z + Math.cos(ev.yaw) * 1.4,
            18,
            0x67e8f9,
            10,
            Math.sin(ev.yaw) * 6,
            Math.cos(ev.yaw) * 6
          );
          break;
        case 'wind_pull':
          if (Math.random() < 0.25) audioManager.playWindPull();
          break;
        case 'bounce':
          audioManager.playBounce();
          this.world.particles.emitBurst(ev.pos.x, ev.pos.y + 0.6, ev.pos.z, 16, 0xf43f5e, 8);
          break;
        case 'pinwheel':
          audioManager.playPinwheel();
          if (ev.completed) {
            this.world.particles.emitBurst(ev.pos.x, ev.pos.y + 3.0, ev.pos.z, 22, 0xfde047, 9);
          }
          break;
        case 'ring':
          audioManager.playRing();
          this.world.particles.emitBurst(ev.pos.x, ev.pos.y, ev.pos.z, 18, 0xfacc15, 9);
          break;
        case 'stunt':
          audioManager.playStunt();
          break;
        case 'collect':
          if (ev.kind === 'token') {
            audioManager.playToken();
            this.world.particles.emitBurst(ev.pos.x, ev.pos.y, ev.pos.z, 10, 0xfbbf24, 6);
          } else {
            audioManager.playStar();
            this.world.particles.emitBurst(
              ev.pos.x,
              ev.pos.y,
              ev.pos.z,
              20,
              ev.kind === 'secret_gem' ? 0xe879f9 : 0xfde047,
              9
            );
          }
          break;
        case 'unlock':
          audioManager.playUnlock();
          this.world.particles.emitBurst(ev.pos.x, ev.pos.y + 1.2, ev.pos.z, 24, 0xc084fc, 10);
          break;
        case 'build':
          audioManager.playBuild();
          this.world.particles.emitBurst(ev.pos.x, ev.pos.y + 0.6, ev.pos.z, 26, 0x22c55e, 10);
          break;
        case 'dismantle':
          audioManager.playDismantle();
          this.world.particles.emitBurst(ev.pos.x, ev.pos.y + 0.6, ev.pos.z, 16, 0x38bdf8, 8);
          break;
        case 'climb_start':
          audioManager.playClimb();
          break;
        case 'surf_start':
          audioManager.playRing();
          break;
        case 'hazard_hit':
          audioManager.playBounce();
          this.world.particles.emitBurst(ev.pos.x, ev.pos.y + 0.8, ev.pos.z, 20, 0xef4444, 9);
          break;
        case 'fragile_break':
          audioManager.playDismantle();
          this.world.particles.emitBurst(ev.pos.x, ev.pos.y, ev.pos.z, 14, 0xfef08a, 6);
          break;
        case 'respawn':
          audioManager.playWindJump();
          this.world.particles.emitBurst(ev.pos.x, ev.pos.y + 0.6, ev.pos.z, 18, 0x38bdf8, 7);
          break;
        case 'finish':
          this.world.particles.emitBurst(
            this.simulation.playerPos.x,
            this.simulation.playerPos.y + 2,
            this.simulation.playerPos.z,
            35,
            0xfde047,
            11
          );
          break;
      }
    }
    this.simulation.events.length = 0;
  }

  private syncSceneToSimulation(dt: number): void {
    const sim = this.simulation;
    const t = sim.elapsedSeconds;

    // 1. Hero position & orientation
    this.hero.root.position.set(sim.playerPos.x, sim.playerPos.y, sim.playerPos.z);
    this.hero.root.rotation.y = sim.playerYaw;

    // Squash & stretch + Stunt spin
    if (sim.stuntTimer > 0) {
      const progress = 1 - sim.stuntTimer / 0.55;
      if (sim.stuntKind === 'flip') {
        this.hero.bodyPivot.rotation.x = progress * Math.PI * 2;
        this.hero.bodyPivot.rotation.y = 0;
      } else {
        this.hero.bodyPivot.rotation.x = 0;
        this.hero.bodyPivot.rotation.y = progress * Math.PI * 2;
      }
    } else {
      this.hero.bodyPivot.rotation.x = 0;
      this.hero.bodyPivot.rotation.y = 0;
    }

    if (sim.landSquashTimer > 0) {
      const s = 1 - (sim.landSquashTimer / 0.16) * 0.2;
      this.hero.bodyPivot.scale.set(1.12, s, 1.12);
    } else {
      this.hero.bodyPivot.scale.set(1, 1, 1);
    }

    // Limb run / surf / climb animation
    const speed = Math.hypot(sim.playerVel.x, sim.playerVel.z);
    if (sim.climbingLadderId) {
      this.hero.cloudboard.visible = false;
      this.hero.shadowDisc.visible = false;
      const climbSwing = Math.sin(sim.climbCycle) * 0.85;
      this.hero.leftLeg.rotation.x = climbSwing;
      this.hero.rightLeg.rotation.x = -climbSwing;
      this.hero.leftArm.rotation.x = -1.25 - climbSwing * 0.7;
      this.hero.rightArm.rotation.x = -1.25 + climbSwing * 0.7;
      this.hero.leftArm.rotation.z = 0.08;
      this.hero.rightArm.rotation.z = -0.08;
    } else if (sim.surfingTrackId) {
      this.hero.cloudboard.visible = true;
      this.hero.shadowDisc.visible = true;
      this.hero.leftLeg.rotation.x = -0.25;
      this.hero.rightLeg.rotation.x = 0.25;
      this.hero.leftArm.rotation.z = 0.55;
      this.hero.rightArm.rotation.z = -0.55;
    } else {
      this.hero.cloudboard.visible = false;
      this.hero.shadowDisc.visible = true;
      const swing = sim.grounded && speed > 0.6 ? Math.sin(sim.runCycle) * 0.75 : 0;
      this.hero.leftLeg.rotation.x = swing;
      this.hero.rightLeg.rotation.x = -swing;
      this.hero.leftArm.rotation.x = -swing * 0.8;
      this.hero.leftArm.rotation.z = 0.12;
      this.hero.rightArm.rotation.z = -0.15;
      this.hero.rightArm.rotation.x =
        sim.windAbilities.state.gustFlashTimer > 0
          ? -1.45
          : sim.windAbilities.state.pullActive
            ? -1.1
            : swing * 0.75;
    }

    // Gust Glove Aura Rings
    const gustMat = this.hero.gustAuraRing.material as THREE.MeshBasicMaterial;
    if (sim.windAbilities.state.gustFlashTimer > 0) {
      const r = 1 - sim.windAbilities.state.gustFlashTimer / 0.28;
      gustMat.opacity = 0.85 * (1 - r);
      this.hero.gustAuraRing.scale.setScalar(0.8 + r * 2.1);
      this.hero.gustAuraRing.position.z = 1.0 + r * 2.8;
    } else {
      gustMat.opacity = 0;
    }

    const pullMat = this.hero.pullAuraRing.material as THREE.MeshBasicMaterial;
    if (sim.windAbilities.state.pullActive) {
      pullMat.opacity = 0.55 + Math.sin(t * 14) * 0.2;
      this.hero.pullAuraRing.rotation.z = t * 6;
    } else {
      pullMat.opacity = 0;
    }

    // Hat animations
    if (this.hero.hatPropeller) {
      this.hero.hatPropeller.rotation.y += (sim.grounded ? 6 : 16) * dt;
    }
    if (this.hero.hatHalo) {
      this.hero.hatHalo.rotation.y += 2.5 * dt;
      this.hero.hatHalo.position.y = 0.62 + Math.sin(t * 3.5) * 0.05;
    }

    // Companion float
    this.hero.companionGroup.position.y = 1.55 + Math.sin(t * 3.6) * 0.16;
    this.hero.companionGroup.rotation.y = t * 1.4;
    this.hero.gustCrystal.rotation.y = t * 3.2;

    // 2. Platforms, Moving Platforms, Pinwheels, Balloons, Props, Rings, Collectibles
    for (const p of sim.platforms) {
      const g = this.world.platformGroups.get(p.def.id);
      if (g) {
        g.position.set(p.pos.x, p.pos.y, p.pos.z);
        g.visible = p.unlockProgress > 0.02;
      }
    }

    for (const mp of sim.movingPlatforms) {
      const g = this.world.movingPlatformGroups.get(mp.def.id);
      if (g) g.position.set(mp.pos.x, mp.pos.y, mp.pos.z);
    }

    for (const pw of sim.pinwheels) {
      const item = this.world.pinwheelRotors.get(pw.def.id);
      if (item) {
        item.rotor.rotation.z = pw.angle;
        const mat = item.glowRing.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = pw.activated ? 1.2 : 0.25 + pw.charge * 0.7;
      }
    }

    for (const b of sim.balloons) {
      const g = this.world.balloonGroups.get(b.def.id);
      if (g) {
        g.position.set(b.pos.x, b.pos.y, b.pos.z);
        if (b.squashTimer > 0) {
          const sq = 1 - Math.sin((b.squashTimer / 0.35) * Math.PI) * 0.24;
          g.scale.set(1 / sq, sq, 1 / sq);
        } else {
          g.scale.set(1, 1, 1);
        }
      }
    }

    for (const prop of sim.props) {
      const g = this.world.propGroups.get(prop.def.id);
      if (g) {
        g.position.set(prop.pos.x, prop.pos.y, prop.pos.z);
        g.rotation.y = prop.rotY;
      }
    }

    for (const ring of sim.rings) {
      const g = this.world.ringGroups.get(ring.def.id);
      if (g) {
        g.visible = !ring.cleared;
        g.rotation.z = t * 1.4;
      }
    }

    for (const col of sim.collectibles) {
      const g = this.world.collectibleGroups.get(col.def.id);
      if (g) {
        g.visible = !col.collected;
        g.position.set(col.pos.x, col.pos.y + Math.sin(t * 3 + col.pos.x) * 0.16, col.pos.z);
        g.rotation.y = t * 2.4;
      }
    }

    for (const fw of this.world.ferrisWheels) {
      fw.rotation.z += 0.35 * dt;
    }

    for (const sw of sim.sweepers) {
      const rotor = this.world.sweeperRotors.get(sw.def.id);
      if (rotor) {
        rotor.rotation.y = -sw.angle;
      }
    }

    for (const arrow of this.world.crosswindArrows) {
      const offset = ((t * 2.4 + arrow.phase) % 2.4) - 1.2;
      arrow.group.position.set(
        arrow.basePos.x + arrow.dir.x * offset,
        arrow.basePos.y + arrow.dir.y * offset,
        arrow.basePos.z + arrow.dir.z * offset
      );
    }

    for (const fp of sim.fragilePlatforms) {
      const entry = this.world.fragileGroups.get(fp.def.id);
      if (!entry) continue;
      if (fp.state === 'broken') {
        entry.group.visible = false;
      } else if (fp.state === 'shaking') {
        entry.group.visible = true;
        entry.group.position.set(
          fp.def.pos.x + Math.sin(t * 48) * 0.14,
          fp.def.pos.y - 0.06,
          fp.def.pos.z + Math.cos(t * 42) * 0.14
        );
        entry.mat.color.setHex(Math.floor(t * 14) % 2 === 0 ? 0xf97316 : 0xef4444);
      } else {
        entry.group.visible = true;
        entry.group.position.set(fp.def.pos.x, fp.def.pos.y, fp.def.pos.z);
        entry.mat.color.copy(entry.baseColor);
      }
    }

    for (const bmp of sim.bumpers) {
      const g = this.world.bumperGroups.get(bmp.def.id);
      if (g) {
        g.position.set(bmp.pos.x, bmp.pos.y, bmp.pos.z);
        g.rotation.y = -bmp.angle * 1.8;
        if (bmp.squashTimer > 0) {
          const sq = 1 + Math.sin((bmp.squashTimer / 0.3) * Math.PI) * 0.28;
          g.scale.set(sq, 1 / sq, sq);
        } else {
          g.scale.set(1, 1, 1);
        }
      }
    }

    for (let i = 0; i < this.world.clouds.length; i++) {
      const c = this.world.clouds[i];
      c.position.x += Math.sin(t * 0.15 + i) * 0.35 * dt;
    }

    // 2.5 SkyBuilder anchors, previews, and constructed 3D meshes
    this.builderRenderer.sync(sim.builder, t);

    // 3. Wind Rush Ghost Racer
    if (this.ghostMesh) {
      const gf = sim.sampleGhostAt(sim.elapsedSeconds);
      if (gf) {
        this.ghostMesh.visible = true;
        this.ghostMesh.position.set(gf.x, gf.y, gf.z);
        this.ghostMesh.rotation.y = gf.yaw;
      } else {
        this.ghostMesh.visible = false;
      }
    }

    // 4. Third-Person Damped Camera + Sun Shadow Anchor
    const camDist = sim.surfingTrackId ? 10.5 : 11.8;
    const camHeight = sim.surfingTrackId ? 4.6 : 5.4;
    const desiredFov = sim.surfingTrackId ? 68 : 58;
    if (Math.abs(this.camera.fov - desiredFov) > 0.2) {
      this.camera.fov += (desiredFov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
    }

    this.camTarget.set(sim.playerPos.x, sim.playerPos.y + 1.5, sim.playerPos.z);
    this.camDesired.set(
      sim.playerPos.x + Math.sin(this.cameraYaw) * camDist,
      sim.playerPos.y + camHeight,
      sim.playerPos.z + Math.cos(this.cameraYaw) * camDist
    );

    const camAlpha = Math.min(1, dt * 7.5);
    this.camera.position.lerp(this.camDesired, camAlpha);
    this.lookTarget.lerp(this.camTarget, Math.min(1, dt * 10));
    this.camera.lookAt(this.lookTarget.x, this.lookTarget.y, this.lookTarget.z - 2.0);

    // Move sky dome & sun shadow frustum smoothly with player
    this.skyDome.position.copy(this.camera.position);
    this.sunLight.position.set(
      sim.playerPos.x + 18,
      sim.playerPos.y + 32,
      sim.playerPos.z + 16
    );
    this.sunLight.target.position.set(sim.playerPos.x, sim.playerPos.y, sim.playerPos.z);
    this.sunLight.target.updateMatrixWorld();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    if (this.timerId !== null) window.clearTimeout(this.timerId);

    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.world.dispose();
    this.builderRenderer.dispose();
    this.envRT.dispose();

    // Dispose hero, skyDome, and ghost meshes
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && typeof m.dispose === 'function') {
            if ('map' in m && m.map instanceof THREE.Texture) {
              m.map.dispose();
            }
            m.dispose();
          }
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
