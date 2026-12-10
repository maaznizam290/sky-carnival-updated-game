import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { audioManager } from '../../audio/AudioManager';
import { probeSoftwareGl } from '../../game3d/CarnivalEngine';
import { buildHeroRig, HeroRigHandles } from '../../game3d/CharacterRig';
import { CompanionId, HatId, SkinId, Vec3 } from '../../types/carnival';
import {
  WorkshopDesign,
  WorkshopHudState,
  WorkshopModePhase,
  WorkshopObject,
  WorkshopTemplateDef,
  WorkshopToolType,
} from '../../types/modes';
import { ConstructionManager } from './ConstructionManager';
import { getWorkshopTemplate, getWorkshopToolMeta } from './IslandTemplates';
import { WorkshopSimulation } from './WorkshopSimulation';

export interface WorkshopEngineCallbacks {
  onHudUpdate: (hud: WorkshopHudState) => void;
  onObjectsChanged: (objects: WorkshopObject[]) => void;
}

function createSkyDome(topColor: string, horizonColor: string): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.6, horizonColor);
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(260, 20, 14),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false })
  );
}

function buildWorkshopObjectMesh(obj: WorkshopObject, isGhost = false, ghostValid = true): THREE.Group {
  const group = new THREE.Group();
  const meta = getWorkshopToolMeta(obj.tool);
  const len = obj.length ?? meta.defaultLength;
  const h = obj.height ?? meta.defaultHeight;

  const makeMat = (hex: string, roughness = 0.45, emissiveHex?: string) => {
    if (isGhost) {
      return new THREE.MeshStandardMaterial({
        color: ghostValid ? '#22c55e' : '#ef4444',
        emissive: ghostValid ? '#16a34a' : '#dc2626',
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.48,
        roughness: 0.3,
      });
    }
    return new THREE.MeshStandardMaterial({
      color: hex,
      roughness,
      metalness: 0.08,
      emissive: emissiveHex ?? '#000000',
      emissiveIntensity: emissiveHex ? 0.35 : 0,
    });
  };

  if (obj.tool === 'wooden_platform') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(len, h, 4.8), makeMat('#d97706', 0.65));
    deck.position.y = h * 0.5;
    deck.castShadow = !isGhost;
    deck.receiveShadow = !isGhost;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(len + 0.16, 0.14, 4.96), makeMat('#fbbf24', 0.45));
    trim.position.y = h - 0.06;
    group.add(deck, trim);
  } else if (obj.tool === 'wooden_ramp') {
    const slopeLen = Math.hypot(len, h);
    const angle = Math.atan2(h, len);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, slopeLen), makeMat('#ea580c', 0.6));
    ramp.position.set(0, h * 0.5, 0);
    ramp.rotation.x = -angle;
    ramp.castShadow = !isGhost;
    ramp.receiveShadow = !isGhost;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(2.8, h * 0.88, 0.35), makeMat('#78350f', 0.75));
    strut.position.set(0, h * 0.44, len * 0.38);
    group.add(ramp, strut);
  } else if (obj.tool === 'cloud_bridge') {
    const plankCount = 7;
    const plankMat = makeMat('#f8fafc', 0.55);
    const railMat = makeMat('#38bdf8', 0.35, '#0ea5e9');
    for (let i = 0; i < plankCount; i++) {
      const z = ((i / (plankCount - 1)) - 0.5) * (len - 0.7);
      const plank = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, len / plankCount - 0.16), plankMat);
      plank.position.set(0, 0.16, z);
      plank.castShadow = !isGhost;
      plank.receiveShadow = !isGhost;
      group.add(plank);
    }
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, len), railMat);
    railL.position.set(-1.55, 0.9, 0);
    const railR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, len), railMat);
    railR.position.set(1.55, 0.9, 0);
    group.add(railL, railR);
  } else if (obj.tool === 'rope_ladder') {
    const ropeMat = makeMat('#92400e', 0.75);
    const rungMat = makeMat('#fbbf24', 0.55);
    const sideL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, h, 8), ropeMat);
    sideL.position.set(-0.55, h * 0.5, 0);
    const sideR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, h, 8), ropeMat);
    sideR.position.set(0.55, h * 0.5, 0);
    group.add(sideL, sideR);
    const rungs = Math.max(4, Math.floor(h / 0.75));
    for (let i = 0; i < rungs; i++) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.2, 8), rungMat);
      rung.rotation.z = Math.PI / 2;
      rung.position.set(0, 0.5 + (i / rungs) * (h - 0.7), 0);
      group.add(rung);
    }
  } else if (obj.tool === 'bounce_pad') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.65, 0.35, 16), makeMat('#334155', 0.5));
    base.position.y = 0.18;
    const cushion = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.25, 0.25, 16),
      makeMat('#22c55e', 0.3, '#16a34a')
    );
    cushion.position.y = 0.45;
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.75, 4), makeMat('#facc15', 0.3, '#eab308'));
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, 0.65, 0.9);
    group.add(base, cushion, arrow);
  } else if (obj.tool === 'floating_tower') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.0, h, 10), makeMat('#6366f1', 0.55));
    base.position.y = h * 0.5;
    base.castShadow = !isGhost;
    base.receiveShadow = !isGhost;
    const topDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.9, 0.45, 12), makeMat('#fde047', 0.4));
    topDeck.position.y = h - 0.2;
    topDeck.receiveShadow = !isGhost;
    group.add(base, topDeck);
  } else if (obj.tool === 'wind_launcher') {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.1, 0.7, 10), makeMat('#0f172a', 0.5));
    ped.position.y = 0.35;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.18, 10, 22),
      makeMat('#06b6d4', 0.25, '#22d3ee')
    );
    ring.position.y = 1.6;
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 8), makeMat('#fde047', 0.3, '#eab308'));
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, 1.6, 0.7);
    group.add(ped, ring, arrow);
  } else if (obj.tool === 'sky_zipline') {
    const postMat = makeMat('#ec4899', 0.4);
    const wireMat = makeMat('#facc15', 0.3, '#eab308');
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, h, 8), postMat);
    p1.position.set(0, h * 0.5, -len * 0.5);
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, h, 8), postMat);
    p2.position.set(0, h * 0.5, len * 0.5);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 8), wireMat);
    cable.rotation.x = Math.PI / 2;
    cable.position.set(0, h - 0.15, 0);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 0.35), makeMat('#38bdf8', 0.3));
    handle.position.set(0, h - 0.35, -len * 0.45);
    group.add(p1, p2, cable, handle);
  }

  group.position.set(obj.pos.x, obj.pos.y, obj.pos.z);
  group.rotation.y = obj.rotY;
  group.scale.setScalar(obj.scale);
  return group;
}

export class WorkshopEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: WorkshopEngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;
  private template: WorkshopTemplateDef;
  private design: WorkshopDesign;
  readonly construction: ConstructionManager;
  private simulation: WorkshopSimulation;

  private islandGroup = new THREE.Group();
  private islandRayTargets: THREE.Object3D[] = [];
  private objectMeshes = new Map<string, THREE.Group>();
  private ghostGroup: THREE.Group | null = null;
  private selectionRing: THREE.Mesh;
  private hero: HeroRigHandles;

  private phase: WorkshopModePhase = 'edit';
  private dirty = false;
  private statusBanner = 'Tap or click an island to place a SkyBuilder piece!';

  // Editor Orbit Camera
  private orbitTarget = new THREE.Vector3(0, 1.5, -4);
  private orbitYaw = 0.35;
  private orbitPitch = 0.62;
  private orbitDist = 30;
  private draggingOrbit = false;
  private pointerDownPos = { x: 0, y: 0 };
  private lastPointer = { x: 0, y: 0 };

  // Test Mode Inputs
  private keys = new Set<string>();
  private stickX = 0;
  private stickZ = 0;
  private testCamYaw = 0;
  private actionQueue = { jump: false, windJump: false, stunt: false, gust: false, interact: false };

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private hudEmitAccum = 0;
  private paused = false;
  private disposed = false;
  private contextLost = false;
  private resizeObserver: ResizeObserver;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly camDesired = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    design: WorkshopDesign,
    skinId: SkinId,
    hatId: HatId,
    companionId: CompanionId,
    startInTestMode: boolean,
    callbacks: WorkshopEngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.design = { ...design, objects: design.objects.map((o) => ({ ...o, pos: { ...o.pos } })) };
    this.template = getWorkshopTemplate(design.templateId);
    this.construction = new ConstructionManager(this.design.objects);
    this.simulation = new WorkshopSimulation(this.template);
    this.isSoftwareGl = probeSoftwareGl();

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
    this.scene.background = new THREE.Color(this.template.skyHorizon);
    this.scene.fog = new THREE.FogExp2(this.template.fogColor, 0.0052);
    this.camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 420);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#e0f2fe', '#94a3b8', 0.85);
    const sun = new THREE.DirectionalLight('#fffbeb', 1.65);
    sun.position.set(22, 38, 18);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 110;
    sun.shadow.camera.left = -45;
    sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 45;
    sun.shadow.camera.bottom = -45;
    this.scene.add(hemi, sun, createSkyDome(this.template.skyTop, this.template.skyHorizon));

    // Ground build grid reference plane
    const grid = new THREE.GridHelper(96, 48, '#38bdf8', '#93c5fd');
    grid.position.y = -0.02;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.22;
    this.scene.add(grid);

    // Selection highlight ring
    this.selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(2.0, 2.35, 32),
      new THREE.MeshBasicMaterial({
        color: '#facc15',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    this.scene.add(this.islandGroup);
    this.buildIslandMeshes();

    this.hero = buildHeroRig(skinId, hatId, companionId);
    this.hero.root.visible = startInTestMode;
    this.scene.add(this.hero.root);

    this.syncObjectMeshes();
    this.construction.setCursor({ ...this.template.spawnPos });
    this.rebuildGhostPreview();

    if (startInTestMode) {
      this.setPhase('test');
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.emitHud();
    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  private buildIslandMeshes(): void {
    this.islandRayTargets = [];
    for (const plat of this.template.platforms) {
      const group = new THREE.Group();
      const topMat = new THREE.MeshStandardMaterial({ color: plat.topColor, roughness: 0.58 });
      const rockMat = new THREE.MeshStandardMaterial({ color: plat.rockColor, roughness: 0.78 });
      const trimMat = new THREE.MeshStandardMaterial({ color: plat.trimColor, roughness: 0.42 });

      if (plat.shape === 'cylinder') {
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(plat.size.x, plat.size.x * 0.92, 0.65, 22),
          topMat
        );
        cap.position.y = -0.32;
        cap.receiveShadow = true;
        cap.userData = { isIslandGround: true, topY: plat.pos.y };
        this.islandRayTargets.push(cap);

        const under = new THREE.Mesh(
          new THREE.ConeGeometry(plat.size.x * 0.88, plat.size.y, 12),
          rockMat
        );
        under.rotation.x = Math.PI;
        under.position.y = -0.65 - plat.size.y * 0.5;

        const trim = new THREE.Mesh(
          new THREE.TorusGeometry(plat.size.x * 0.96, 0.16, 8, 28),
          trimMat
        );
        trim.rotation.x = Math.PI / 2;
        trim.position.y = -0.05;
        group.add(cap, under, trim);
      } else {
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(plat.size.x, 0.7, plat.size.z),
          topMat
        );
        cap.position.y = -0.35;
        cap.receiveShadow = true;
        cap.userData = { isIslandGround: true, topY: plat.pos.y };
        this.islandRayTargets.push(cap);

        const under = new THREE.Mesh(
          new THREE.BoxGeometry(plat.size.x * 0.86, plat.size.y, plat.size.z * 0.86),
          rockMat
        );
        under.position.y = -0.7 - plat.size.y * 0.5;
        group.add(cap, under);
      }

      group.position.set(plat.pos.x, plat.pos.y, plat.pos.z);
      this.islandGroup.add(group);
    }
  }

  private syncObjectMeshes(): void {
    const objs = this.construction.getObjects();
    const aliveIds = new Set(objs.map((o) => o.id));

    for (const [id, mesh] of this.objectMeshes) {
      if (!aliveIds.has(id)) {
        this.scene.remove(mesh);
        this.disposeObject3D(mesh);
        this.objectMeshes.delete(id);
      }
    }

    for (const obj of objs) {
      let group = this.objectMeshes.get(obj.id);
      if (!group) {
        group = buildWorkshopObjectMesh(obj, false);
        group.traverse((child) => {
          child.userData.workshopObjectId = obj.id;
        });
        this.scene.add(group);
        this.objectMeshes.set(obj.id, group);
      } else {
        group.position.set(obj.pos.x, obj.pos.y, obj.pos.z);
        group.rotation.y = obj.rotY;
        group.scale.setScalar(obj.scale);
      }
    }

    const sel = this.construction.getSelectedObject();
    if (sel && this.phase === 'edit') {
      this.selectionRing.visible = true;
      this.selectionRing.position.set(sel.pos.x, sel.pos.y + 0.08, sel.pos.z);
    } else {
      this.selectionRing.visible = false;
    }
  }

  private rebuildGhostPreview(): void {
    if (this.ghostGroup) {
      this.scene.remove(this.ghostGroup);
      this.disposeObject3D(this.ghostGroup);
      this.ghostGroup = null;
    }
    if (this.phase !== 'edit') return;

    const check = this.construction.validatePlacement(
      this.construction.selectedTool,
      this.construction.cursorPos
    );
    const previewObj: WorkshopObject = {
      id: 'ghost_preview',
      tool: this.construction.selectedTool,
      pos: { ...this.construction.cursorPos },
      rotY: this.construction.cursorRotY,
      scale: 1,
    };
    this.ghostGroup = buildWorkshopObjectMesh(previewObj, true, check.valid);
    this.scene.add(this.ghostGroup);
  }

  // ---------------- Public Workshop Controls ----------------

  selectTool(tool: WorkshopToolType): void {
    audioManager.playClick();
    this.construction.selectTool(tool);
    this.statusBanner = `Selected ${getWorkshopToolMeta(tool).label}. Click an island or tap Place!`;
    this.rebuildGhostPreview();
    this.emitHud();
  }

  placeAtCursor(): void {
    const res = this.construction.placeObject();
    this.statusBanner = res.reason;
    if (res.ok) {
      audioManager.playBuild();
      this.markDirty();
      this.syncObjectMeshes();
    }
    this.rebuildGhostPreview();
    this.emitHud();
  }

  rotateSelected(deltaRad: number): void {
    audioManager.playClick();
    this.construction.rotateSelected(deltaRad);
    if (this.construction.getSelectedObject()) {
      this.markDirty();
      this.syncObjectMeshes();
    } else {
      this.rebuildGhostPreview();
    }
    this.emitHud();
  }

  moveSelected(dx: number, dy: number, dz: number): void {
    if (this.construction.getSelectedObject()) {
      const res = this.construction.moveSelected(dx, dy, dz);
      this.statusBanner = res.reason;
      if (res.ok) {
        audioManager.playClick();
        this.markDirty();
        this.syncObjectMeshes();
      }
    } else {
      const c = this.construction.cursorPos;
      this.construction.setCursor({ x: c.x + dx, y: c.y + dy, z: c.z + dz }, true);
      this.rebuildGhostPreview();
    }
    this.emitHud();
  }

  duplicateSelected(): void {
    const res = this.construction.duplicateSelected();
    this.statusBanner = res.reason;
    if (res.ok) {
      audioManager.playBuild();
      this.markDirty();
      this.syncObjectMeshes();
      this.rebuildGhostPreview();
    }
    this.emitHud();
  }

  deleteSelected(): void {
    const removed = this.construction.deleteSelected();
    if (removed) {
      audioManager.playDismantle();
      this.statusBanner = `Removed ${getWorkshopToolMeta(removed.tool).label}`;
      this.markDirty();
      this.syncObjectMeshes();
      this.rebuildGhostPreview();
      this.emitHud();
    }
  }

  undo(): void {
    if (this.construction.undo()) {
      audioManager.playDismantle();
      this.statusBanner = 'Undid last change';
      this.markDirty();
      this.syncObjectMeshes();
      this.rebuildGhostPreview();
      this.emitHud();
    }
  }

  redo(): void {
    if (this.construction.redo()) {
      audioManager.playBuild();
      this.statusBanner = 'Redid change';
      this.markDirty();
      this.syncObjectMeshes();
      this.rebuildGhostPreview();
      this.emitHud();
    }
  }

  resetAll(): void {
    audioManager.playDismantle();
    this.construction.clearAll();
    this.statusBanner = 'Cleared custom objects';
    this.markDirty();
    this.syncObjectMeshes();
    this.rebuildGhostPreview();
    this.emitHud();
  }

  setPhase(next: WorkshopModePhase): void {
    audioManager.playClick();
    this.phase = next;
    if (next === 'test') {
      this.simulation.resetToSpawn();
      this.hero.root.visible = true;
      this.selectionRing.visible = false;
      if (this.ghostGroup) this.ghostGroup.visible = false;
      this.statusBanner = 'Test Mode active! Run, climb, bounce & ride ziplines!';
    } else {
      this.hero.root.visible = false;
      if (this.ghostGroup) this.ghostGroup.visible = true;
      this.syncObjectMeshes();
      this.rebuildGhostPreview();
      this.statusBanner = 'Edit Mode: Click island to place or click object to adjust.';
    }
    this.emitHud();
  }

  setJoystick(x: number, z: number): void {
    this.stickX = x;
    this.stickZ = z;
  }

  triggerTestAction(action: 'jump' | 'windJump' | 'stunt' | 'interact'): void {
    this.actionQueue[action] = true;
  }

  getDesignSnapshot(): WorkshopDesign {
    return {
      ...this.design,
      objects: this.construction.getObjects().map((o) => ({ ...o, pos: { ...o.pos } })),
      lastModified: Date.now(),
    };
  }

  markSaved(name?: string): void {
    if (name) this.design.name = name;
    this.dirty = false;
    this.statusBanner = `Saved "${this.design.name}" offline!`;
    this.emitHud();
  }

  setPaused(p: boolean): void {
    this.paused = p;
  }

  private markDirty(): void {
    this.dirty = true;
    this.callbacks.onObjectsChanged(this.construction.getObjects());
  }

  // ---------------- Pointer & Keyboard ----------------

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (this.phase === 'test') {
      if (e.code === 'Space') this.actionQueue.jump = true;
      if (e.code === 'KeyK') this.actionQueue.windJump = true;
      if (e.code === 'KeyF') this.actionQueue.stunt = true;
      if (e.code === 'KeyE') this.actionQueue.interact = true;
    } else {
      if (e.code === 'KeyQ') this.rotateSelected(-Math.PI / 8);
      if (e.code === 'KeyE') this.rotateSelected(Math.PI / 8);
      if (e.code === 'Backspace' || e.code === 'Delete') this.deleteSelected();
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') this.undo();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    this.draggingOrbit = true;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointer = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.draggingOrbit) {
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      if (this.phase === 'edit') {
        this.orbitYaw -= dx * 0.007;
        this.orbitPitch = Math.max(0.22, Math.min(1.32, this.orbitPitch + dy * 0.006));
      } else {
        this.testCamYaw -= dx * 0.006;
      }
    } else if (this.phase === 'edit') {
      this.updateCursorFromPointer(e.clientX, e.clientY);
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    this.draggingOrbit = false;
    if (this.phase === 'edit' && moved < 7) {
      this.handleEditorTap(e.clientX, e.clientY);
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'edit') return;
    this.orbitDist = Math.max(12, Math.min(58, this.orbitDist + e.deltaY * 0.02));
  };

  private updateCursorFromPointer(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const hits = this.raycaster.intersectObjects(this.islandRayTargets, false);
    if (hits.length > 0) {
      const pt = hits[0].point;
      this.construction.setCursor({ x: pt.x, y: pt.y, z: pt.z }, true);
      this.rebuildGhostPreview();
    }
  }

  private handleEditorTap(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // First check existing placed objects to select them
    const objRoots = Array.from(this.objectMeshes.values());
    const objHits = this.raycaster.intersectObjects(objRoots, true);
    if (objHits.length > 0) {
      const hitId = objHits[0].object.userData.workshopObjectId as string | undefined;
      if (hitId) {
        audioManager.playClick();
        this.construction.selectObject(hitId);
        const sel = this.construction.getSelectedObject();
        if (sel) {
          this.statusBanner = `Selected ${getWorkshopToolMeta(sel.tool).label} — Rotate, Move, Duplicate or Delete`;
        }
        this.syncObjectMeshes();
        this.emitHud();
        return;
      }
    }

    // Otherwise raycast island surface & place directly
    const groundHits = this.raycaster.intersectObjects(this.islandRayTargets, false);
    if (groundHits.length > 0) {
      const pt = groundHits[0].point;
      this.construction.setCursor({ x: pt.x, y: pt.y, z: pt.z }, true);
      this.placeAtCursor();
      return;
    }

    // Fallback: intersect y=0 sky plane so players can also build bridges/platforms in open sky
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(plane, hitPt)) {
      this.construction.setCursor({ x: hitPt.x, y: 0, z: hitPt.z }, true);
      this.placeAtCursor();
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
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
      if (this.phase === 'edit') {
        this.stepEditCamera(dt);
      } else {
        this.stepTestMode(dt);
      }
      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  };

  private stepEditCamera(dt: number): void {
    // Allow WASD panning in editor mode
    let panX = 0;
    let panZ = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) panX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) panX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) panZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) panZ -= 1;

    if (panX !== 0 || panZ !== 0) {
      const sinY = Math.sin(this.orbitYaw);
      const cosY = Math.cos(this.orbitYaw);
      this.orbitTarget.x += (panX * cosY - panZ * sinY) * 16 * dt;
      this.orbitTarget.z += (-panX * sinY - panZ * cosY) * 16 * dt;
    }

    const horiz = Math.cos(this.orbitPitch) * this.orbitDist;
    const vert = Math.sin(this.orbitPitch) * this.orbitDist;
    this.camDesired.set(
      this.orbitTarget.x + Math.sin(this.orbitYaw) * horiz,
      this.orbitTarget.y + vert,
      this.orbitTarget.z + Math.cos(this.orbitYaw) * horiz
    );
    this.camera.position.lerp(this.camDesired, Math.min(1, dt * 10));
    this.camera.lookAt(this.orbitTarget);
  }

  private stepTestMode(dt: number): void {
    let moveX = this.stickX;
    let moveZ = this.stickZ;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;

    this.simulation.step(
      dt,
      {
        moveX: Math.max(-1, Math.min(1, moveX)),
        moveZ: Math.max(-1, Math.min(1, moveZ)),
        cameraYaw: this.testCamYaw,
        jumpPressed: this.actionQueue.jump,
        gustPressed: this.actionQueue.gust,
        windJumpPressed: this.actionQueue.windJump,
        stuntPressed: this.actionQueue.stunt,
        interactPressed: this.actionQueue.interact,
      },
      this.construction.getObjects()
    );
    this.actionQueue = { jump: false, windJump: false, stunt: false, gust: false, interact: false };

    for (const ev of this.simulation.events) {
      if (ev.type === 'jump') audioManager.playJump();
      else if (ev.type === 'wind_jump') audioManager.playWindJump();
      else if (ev.type === 'bounce') audioManager.playBounce();
      else if (ev.type === 'zipline_start') audioManager.playRing();
      else if (ev.type === 'climb_start') audioManager.playClimb();
      else if (ev.type === 'stunt') audioManager.playStunt();
    }

    const p = this.simulation.playerPos;
    this.hero.root.position.set(p.x, p.y, p.z);
    this.hero.root.rotation.y = this.simulation.playerYaw;

    const swing = this.simulation.grounded
      ? Math.sin(this.simulation.runCycle) * 0.55
      : this.simulation.climbingObjectId
        ? Math.sin(this.simulation.climbCycle) * 0.65
        : 0.25;
    this.hero.leftLeg.rotation.x = swing;
    this.hero.rightLeg.rotation.x = -swing;
    this.hero.leftArm.rotation.x = -swing * 0.85;
    this.hero.rightArm.rotation.x = swing * 0.85;
    this.hero.bodyPivot.rotation.x =
      this.simulation.stuntTimer > 0 && this.simulation.stuntKind === 'flip'
        ? (this.simulation.stuntTimer / 0.5) * Math.PI * 2
        : 0;
    this.hero.cloudboard.visible = false;
    if (this.hero.hatPropeller) this.hero.hatPropeller.rotation.y += dt * 10;

    // 3rd person chase camera
    this.camDesired.set(
      p.x + Math.sin(this.testCamYaw) * 10.5,
      p.y + 4.8,
      p.z + Math.cos(this.testCamYaw) * 10.5
    );
    this.camera.position.lerp(this.camDesired, Math.min(1, dt * 8));
    this.lookTarget.set(p.x, p.y + 1.4, p.z);
    this.camera.lookAt(this.lookTarget);
  }

  private emitHud(): void {
    const check = this.construction.validatePlacement(
      this.construction.selectedTool,
      this.construction.cursorPos
    );
    this.callbacks.onHudUpdate({
      designId: this.design.id,
      designName: this.design.name,
      templateId: this.design.templateId,
      phase: this.phase,
      selectedTool: this.construction.selectedTool,
      selectedObjectId: this.construction.selectedObjectId,
      objectCount: this.construction.getObjects().length,
      maxObjects: this.construction.maxObjects,
      canUndo: this.construction.canUndo(),
      canRedo: this.construction.canRedo(),
      previewValid: check.valid,
      previewReason: check.reason,
      dirty: this.dirty,
      statusBanner: this.statusBanner,
      isClimbing: this.simulation.climbingObjectId !== null,
      isZiplining: this.simulation.ziplineObjectId !== null,
      windJumpReady: this.simulation.windAbilities.state.windJumpReady,
    });
  }

  private disposeObject3D(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material;
      if (Array.isArray(mat)) {
        mat.forEach((x) => {
          if ('map' in x && x.map) (x.map as THREE.Texture).dispose();
          x.dispose();
        });
      } else if (mat) {
        if ('map' in mat && mat.map) (mat.map as THREE.Texture).dispose();
        mat.dispose();
      }
    });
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
    dom.removeEventListener('wheel', this.onWheel);
    this.disposeObject3D(this.scene);
    this.envRT.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
