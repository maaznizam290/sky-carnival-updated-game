import * as THREE from 'three';
import { ActivityDef, CarnivalStructureDef } from '../types/carnival';
import { sampleCatmullRom } from './PhysicsAndMovement';

export interface BuiltWorld {
  root: THREE.Group;
  platformGroups: Map<string, THREE.Group>;
  movingPlatformGroups: Map<string, THREE.Group>;
  pinwheelRotors: Map<string, { rotor: THREE.Group; glowRing: THREE.Mesh }>;
  propGroups: Map<string, THREE.Group>;
  balloonGroups: Map<string, THREE.Group>;
  ringGroups: Map<string, THREE.Group>;
  collectibleGroups: Map<string, THREE.Group>;
  sweeperRotors: Map<string, THREE.Group>;
  crosswindArrows: Array<{ group: THREE.Group; basePos: THREE.Vector3; dir: THREE.Vector3; phase: number }>;
  fragileGroups: Map<string, { group: THREE.Group; mat: THREE.MeshStandardMaterial; baseColor: THREE.Color }>;
  bumperGroups: Map<string, THREE.Group>;
  ferrisWheels: THREE.Group[];
  clouds: THREE.Group[];
  particles: ParticlePool;
  dispose: () => void;
}

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  x: number;
  y: number;
  z: number;
  colorHex: number;
}

export class ParticlePool {
  readonly mesh: THREE.InstancedMesh;
  private readonly slots: ParticleSlot[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly tempColor = new THREE.Color();
  private cursor = 0;

  constructor(count = 140) {
    const geo = new THREE.OctahedronGeometry(0.22, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < count; i++) {
      this.slots.push({
        active: false,
        life: 0,
        maxLife: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        x: 0,
        y: -999,
        z: 0,
        colorHex: 0x38bdf8,
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.tempColor.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emitBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed = 7,
    dirX = 0,
    dirZ = 0
  ): void {
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.slots.length;
      const slot = this.slots[idx];
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.5;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.45 + Math.random() * 0.35;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(angle) * speed * (0.4 + Math.random() * 0.6) + dirX;
      slot.vy = 2.5 + Math.random() * speed * 0.7;
      slot.vz = Math.sin(angle) * speed * (0.4 + Math.random() * 0.6) + dirZ;
      slot.scale = 0.7 + Math.random() * 0.7;
      slot.colorHex = colorHex;
      this.mesh.setColorAt(idx, this.tempColor.setHex(colorHex));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      dirty = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      s.vy -= 10 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const shrink = 1 - s.life / s.maxLife;
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.rotation.set(s.life * 6, s.life * 4, 0);
      this.dummy.scale.setScalar(Math.max(0.01, s.scale * shrink));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

function createStripedCanvasTexture(c1: string, c2: string, stripes = 6): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const w = 128 / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.fillRect(i * w, 0, w + 1, 128);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildStructure(def: CarnivalStructureDef): { group: THREE.Group; ferrisWheel?: THREE.Group } {
  const group = new THREE.Group();
  const s = def.scale ?? 1;
  group.position.set(def.pos.x, def.pos.y, def.pos.z);
  group.rotation.y = def.rotY ?? 0;
  group.scale.setScalar(s);

  if (def.kind === 'tent') {
    const stripeTex = createStripedCanvasTexture('#ef4444', '#ffffff', 8);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 2.4, 12),
      new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.6 })
    );
    roof.position.y = 3.2;
    roof.castShadow = true;

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(2.3, 2.4, 2.0, 12),
      new THREE.MeshStandardMaterial({ color: '#fff7ed', roughness: 0.65 })
    );
    body.position.y = 1.0;
    body.castShadow = true;

    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.5, 0.08),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.45 })
    );
    flag.position.set(0.45, 4.6, 0);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6),
      new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.4, roughness: 0.3 })
    );
    pole.position.y = 4.4;

    group.add(body, roof, pole, flag);
    return { group };
  }

  if (def.kind === 'ferris_wheel') {
    const standMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4, metalness: 0.25 });
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 10, 8), standMat);
    legL.position.set(-2.2, 4.5, 0);
    legL.rotation.z = -0.22;
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 10, 8), standMat);
    legR.position.set(2.2, 4.5, 0);
    legR.rotation.z = 0.22;
    group.add(legL, legR);

    const wheel = new THREE.Group();
    wheel.position.set(0, 8.8, 0);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(5.8, 0.22, 8, 28),
      new THREE.MeshStandardMaterial({ color: '#ec4899', emissive: '#db2777', emissiveIntensity: 0.25, roughness: 0.35 })
    );
    wheel.add(rim);

    const gondolaColors = ['#facc15', '#38bdf8', '#4ade80', '#f97316', '#a855f7', '#fb7185'];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 11.4, 6), standMat);
      spoke.rotation.z = a;
      wheel.add(spoke);

      const pod = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.85, 0.9),
        new THREE.MeshStandardMaterial({ color: gondolaColors[i], roughness: 0.4 })
      );
      pod.position.set(Math.cos(a) * 5.8, Math.sin(a) * 5.8, 0);
      wheel.add(pod);
    }
    group.add(wheel);
    return { group, ferrisWheel: wheel };
  }

  // Finish Carnival Crown Gate Arch
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#fffbeb', roughness: 0.4 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    emissive: '#f59e0b',
    emissiveIntensity: 0.3,
    roughness: 0.3,
    metalness: 0.45,
  });
  const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 5.2, 10), pillarMat);
  pL.position.set(-3.2, 2.6, 0);
  const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 5.2, 10), pillarMat);
  pR.position.set(3.2, 2.6, 0);

  const arch = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.45, 10, 24, Math.PI), trimMat);
  arch.position.set(0, 5.0, 0);

  const starTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), trimMat);
  starTop.position.set(0, 8.6, 0);

  group.add(pL, pR, arch, starTop);
  return { group };
}

export function buildCarnivalWorld(activity: ActivityDef): BuiltWorld {
  const root = new THREE.Group();
  const platformGroups = new Map<string, THREE.Group>();
  const movingPlatformGroups = new Map<string, THREE.Group>();
  const pinwheelRotors = new Map<string, { rotor: THREE.Group; glowRing: THREE.Mesh }>();
  const propGroups = new Map<string, THREE.Group>();
  const balloonGroups = new Map<string, THREE.Group>();
  const ringGroups = new Map<string, THREE.Group>();
  const collectibleGroups = new Map<string, THREE.Group>();
  const sweeperRotors = new Map<string, THREE.Group>();
  const crosswindArrows: Array<{ group: THREE.Group; basePos: THREE.Vector3; dir: THREE.Vector3; phase: number }> = [];
  const fragileGroups = new Map<string, { group: THREE.Group; mat: THREE.MeshStandardMaterial; baseColor: THREE.Color }>();
  const bumperGroups = new Map<string, THREE.Group>();
  const ferrisWheels: THREE.Group[] = [];
  const clouds: THREE.Group[] = [];

  // 1. Static / Unlockable Islands & Bridges
  for (const p of activity.platforms) {
    const g = new THREE.Group();
    g.position.set(p.pos.x, p.pos.y, p.pos.z);

    const topMat = new THREE.MeshStandardMaterial({ color: p.topColor, roughness: 0.65, metalness: 0.04 });
    const trimMat = new THREE.MeshStandardMaterial({ color: p.trimColor ?? '#fde047', roughness: 0.45 });
    const rockMat = new THREE.MeshStandardMaterial({
      color: p.rockColor ?? '#8b5a3c',
      roughness: 0.85,
      flatShading: true,
    });

    if (p.shape === 'cylinder') {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(p.size.x, p.size.x * 0.96, 0.55, 22), topMat);
      cap.position.y = -0.275;
      cap.receiveShadow = true;

      const rim = new THREE.Mesh(new THREE.TorusGeometry(p.size.x * 0.98, 0.22, 8, 28), trimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -0.15;

      const rock = new THREE.Mesh(
        new THREE.ConeGeometry(p.size.x * 0.92, p.size.y * 1.4, 9),
        rockMat
      );
      rock.rotation.x = Math.PI;
      rock.position.y = -0.55 - p.size.y * 0.7;

      g.add(cap, rim, rock);
    } else {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(p.size.x, 0.5, p.size.z), topMat);
      cap.position.y = -0.25;
      cap.receiveShadow = true;

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(p.size.x * 0.92, Math.max(0.6, p.size.y - 0.5), p.size.z * 0.92),
        rockMat
      );
      body.position.y = -0.5 - Math.max(0.6, p.size.y - 0.5) * 0.5;

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(p.size.x + 0.25, 0.22, p.size.z + 0.25),
        trimMat
      );
      trim.position.y = -0.35;

      g.add(cap, body, trim);
    }

    if (p.isCheckpoint) {
      const flagPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 })
      );
      flagPole.position.set(p.shape === 'cylinder' ? -p.size.x * 0.65 : -p.size.x * 0.38, 1.2, 0);
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.45, 0.08),
        new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#f59e0b', emissiveIntensity: 0.25 })
      );
      flag.position.set(0.4, 0.8, 0);
      flagPole.add(flag);
      g.add(flagPole);
    }

    root.add(g);
    platformGroups.set(p.id, g);
  }

  // 2. Moving Platforms
  for (const mp of activity.movingPlatforms) {
    const g = new THREE.Group();
    g.position.set(mp.startPos.x, mp.startPos.y, mp.startPos.z);
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(mp.size.x, mp.size.y, mp.size.z),
      new THREE.MeshStandardMaterial({ color: mp.color, roughness: 0.45 })
    );
    deck.receiveShadow = true;
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(mp.size.x + 0.25, 0.25, mp.size.z + 0.25),
      new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.35 })
    );
    edge.position.y = mp.size.y * 0.4;
    const thruster = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.35, 0.7, 10),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 0.6 })
    );
    thruster.position.y = -mp.size.y * 0.65;
    g.add(deck, edge, thruster);
    root.add(g);
    movingPlatformGroups.set(mp.id, g);
  }

  // 3. Bounce Pads (Carnival Trampolines)
  for (const pad of activity.bouncePads) {
    const g = new THREE.Group();
    g.position.set(pad.pos.x, pad.pos.y, pad.pos.z);
    const frame = new THREE.Mesh(
      new THREE.CylinderGeometry(pad.radius, pad.radius * 1.1, 0.35, 18),
      new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.35, metalness: 0.25 })
    );
    frame.position.y = 0.175;
    const matMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(pad.radius * 0.85, pad.radius * 0.85, 0.15, 18),
      new THREE.MeshStandardMaterial({
        color: pad.color,
        emissive: pad.color,
        emissiveIntensity: 0.25,
        roughness: 0.4,
      })
    );
    matMesh.position.y = 0.38;
    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 0.6, 8),
      new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fef08a', emissiveIntensity: 0.5 })
    );
    arrow.position.y = 0.85;
    g.add(frame, matMesh, arrow);
    root.add(g);
  }

  // 4. Wind Launchers
  for (const wl of activity.windLaunchers) {
    const g = new THREE.Group();
    g.position.set(wl.pos.x, wl.pos.y, wl.pos.z);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(wl.radius, wl.radius * 1.15, 0.38, 16),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35, metalness: 0.2 })
    );
    base.position.y = 0.19;
    const swirl1 = new THREE.Mesh(
      new THREE.TorusGeometry(wl.radius * 0.72, 0.1, 8, 20),
      new THREE.MeshStandardMaterial({ color: '#67e8f9', emissive: '#22d3ee', emissiveIntensity: 0.8 })
    );
    swirl1.rotation.x = Math.PI / 2;
    swirl1.position.y = 0.7;
    const swirl2 = swirl1.clone();
    swirl2.scale.setScalar(0.75);
    swirl2.position.y = 1.35;
    g.add(base, swirl1, swirl2);
    root.add(g);
  }

  // 5. Giant Interactive Pinwheels
  for (const pw of activity.pinwheels) {
    const g = new THREE.Group();
    g.position.set(pw.pos.x, pw.pos.y, pw.pos.z);

    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.45, 3.8, 10),
      new THREE.MeshStandardMaterial({ color: '#fff7ed', roughness: 0.5 })
    );
    tower.position.y = 1.9;
    tower.castShadow = true;
    g.add(tower);

    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.12, 8, 22),
      new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#f59e0b',
        emissiveIntensity: 0.25,
      })
    );
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.15;
    g.add(glowRing);

    const rotor = new THREE.Group();
    rotor.position.set(0, 3.6, 0.38);
    const hub = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#fde047', roughness: 0.3, metalness: 0.3 })
    );
    rotor.add(hub);

    const sailColors = [pw.color, '#38bdf8', '#facc15', '#4ade80'];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const bladeGroup = new THREE.Group();
      bladeGroup.rotation.z = a;
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(pw.radius * 0.95, 0.14, 0.08),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })
      );
      arm.position.x = pw.radius * 0.48;
      const sail = new THREE.Mesh(
        new THREE.BoxGeometry(pw.radius * 0.72, 0.75, 0.06),
        new THREE.MeshStandardMaterial({ color: sailColors[i], roughness: 0.45 })
      );
      sail.position.set(pw.radius * 0.62, 0.35, 0.04);
      bladeGroup.add(arm, sail);
      rotor.add(bladeGroup);
    }

    g.add(rotor);
    root.add(g);
    pinwheelRotors.set(pw.id, { rotor, glowRing });
  }

  // 6. Giant Bouncy Balloons
  for (const b of activity.balloons) {
    const g = new THREE.Group();
    g.position.set(b.pos.x, b.pos.y, b.pos.z);

    const tex = createStripedCanvasTexture(b.color, b.stripeColor, 8);
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(b.radius, 20, 16),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28, metalness: 0.05 })
    );
    sphere.castShadow = true;

    const knot = new THREE.Mesh(
      new THREE.ConeGeometry(0.35, 0.45, 8),
      new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.4 })
    );
    knot.position.y = -b.radius - 0.15;

    const basket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.35, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.8 })
    );
    basket.position.y = -b.radius - 1.25;

    g.add(sphere, knot, basket);
    root.add(g);
    balloonGroups.set(b.id, g);
  }

  // 7. Movable Physics Props + Target Switch Pads
  for (const prop of activity.props) {
    const g = new THREE.Group();
    g.position.set(prop.pos.x, prop.pos.y, prop.pos.z);

    if (prop.kind === 'beach_ball') {
      const tex = createStripedCanvasTexture(prop.color, '#ffffff', 6);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(prop.radius, 18, 14),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, metalness: 0.05 })
      );
      ball.castShadow = true;
      g.add(ball);
    } else {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(prop.radius * 1.75, prop.radius * 1.75, prop.radius * 1.75),
        new THREE.MeshStandardMaterial({ color: prop.color, roughness: 0.45 })
      );
      box.castShadow = true;
      const starBadge = new THREE.Mesh(
        new THREE.OctahedronGeometry(prop.radius * 0.55, 0),
        new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 0.4 })
      );
      starBadge.position.y = prop.radius * 0.95;
      g.add(box, starBadge);
    }

    root.add(g);
    propGroups.set(prop.id, g);

    if (prop.targetPadPos) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.75, 1.9, 0.24, 16),
        new THREE.MeshStandardMaterial({
          color: '#c084fc',
          emissive: '#a855f7',
          emissiveIntensity: 0.55,
          roughness: 0.35,
        })
      );
      pad.position.set(prop.targetPadPos.x, prop.targetPadPos.y + 0.12, prop.targetPadPos.z);
      root.add(pad);
    }
  }

  // 8. Cloud Surf Tracks (Glowing Sky Coaster Rails)
  for (const track of activity.surfTracks) {
    const curvePts: THREE.Vector3[] = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const sample = sampleCatmullRom(track.points, i / steps);
      curvePts.push(new THREE.Vector3(sample.pos.x, sample.pos.y, sample.pos.z));
    }
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const tubeGeo = new THREE.TubeGeometry(curve, 52, 0.34, 10, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: track.color,
      emissive: track.color,
      emissiveIntensity: 0.5,
      roughness: 0.25,
      metalness: 0.2,
    });
    const rail = new THREE.Mesh(tubeGeo, tubeMat);
    root.add(rail);

    // Entry gate beacon at start of surf rail
    const entry = new THREE.Mesh(
      new THREE.TorusGeometry(1.65, 0.16, 8, 24),
      new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#38bdf8',
        emissiveIntensity: 0.7,
      })
    );
    entry.position.set(track.points[0].x, track.points[0].y + 0.9, track.points[0].z);
    root.add(entry);
  }

  // 9. Floating Sky Rings
  for (const ring of activity.rings) {
    const g = new THREE.Group();
    g.position.set(ring.pos.x, ring.pos.y, ring.pos.z);
    g.rotation.y = ring.rotY;
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(ring.radius, 0.24, 10, 28),
      new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#f59e0b',
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.45,
      })
    );
    g.add(torus);
    root.add(g);
    ringGroups.set(ring.id, g);
  }

  // 10. Collectibles (Tokens, Stars, Secret Gems)
  for (const col of activity.collectibles) {
    const g = new THREE.Group();
    g.position.set(col.pos.x, col.pos.y, col.pos.z);

    if (col.kind === 'token') {
      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.14, 14),
        new THREE.MeshStandardMaterial({
          color: '#fbbf24',
          emissive: '#f59e0b',
          emissiveIntensity: 0.4,
          roughness: 0.25,
          metalness: 0.55,
        })
      );
      coin.rotation.x = Math.PI / 2;
      g.add(coin);
    } else if (col.kind === 'star') {
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.72, 0),
        new THREE.MeshStandardMaterial({
          color: '#fde047',
          emissive: '#facc15',
          emissiveIntensity: 0.65,
          roughness: 0.2,
          metalness: 0.45,
        })
      );
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.9, 0.08, 6, 18),
        new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fef08a', emissiveIntensity: 0.5 })
      );
      g.add(core, halo);
    } else {
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.85, 0),
        new THREE.MeshStandardMaterial({
          color: '#e879f9',
          emissive: '#c026d3',
          emissiveIntensity: 0.75,
          roughness: 0.15,
          metalness: 0.5,
        })
      );
      gem.scale.set(0.85, 1.35, 0.85);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.1, 0.08, 8, 20),
        new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#facc15', emissiveIntensity: 0.6 })
      );
      ring.rotation.x = Math.PI / 2;
      g.add(gem, ring);
    }

    root.add(g);
    collectibleGroups.set(col.id, g);
  }

  // 11. Carnival Structures (Ferris Wheels, Tents, Finish Gate)
  for (const st of activity.structures) {
    const built = buildStructure(st);
    root.add(built.group);
    if (built.ferrisWheel) {
      ferrisWheels.push(built.ferrisWheel);
    }
  }

  // 11.5 Spinning Sweeper Beam Obstacles (Composite Pedestal + Rotating Striped Arm(s) + Caps)
  for (const sw of activity.sweepers ?? []) {
    const g = new THREE.Group();
    g.position.set(sw.pos.x, sw.pos.y, sw.pos.z);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.95, 0.45, 14),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.4 })
    );
    base.position.y = 0.225;
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.52, 0.8, 12),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.35, metalness: 0.35 })
    );
    hub.position.y = 0.72;
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 12, 10),
      new THREE.MeshStandardMaterial({
        color: sw.color,
        emissive: sw.color,
        emissiveIntensity: 0.35,
        roughness: 0.3,
      })
    );
    crown.position.y = 1.2;
    g.add(base, hub, crown);

    const rotor = new THREE.Group();
    rotor.position.y = 0.85;
    const stripeTex = createStripedCanvasTexture(sw.color, '#ffffff', 8);
    const barMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.35, metalness: 0.1 });
    const capMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.4,
      roughness: 0.3,
    });

    const addBar = (rotY: number) => {
      const armGroup = new THREE.Group();
      armGroup.rotation.y = rotY;
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, sw.armLength * 2, 12),
        barMat
      );
      bar.rotation.z = Math.PI / 2;
      bar.castShadow = true;
      const capL = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), capMat);
      capL.position.x = -sw.armLength;
      const capR = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), capMat);
      capR.position.x = sw.armLength;
      armGroup.add(bar, capL, capR);
      rotor.add(armGroup);
    };

    addBar(0);
    if (sw.doubleBar) {
      addBar(Math.PI / 2);
    }

    g.add(rotor);
    root.add(g);
    sweeperRotors.set(sw.id, rotor);
  }

  // 11.6 Crosswind Gust Zones (Wind Blower Cone + Animated Directional Chevrons)
  for (const cw of activity.crosswinds ?? []) {
    const g = new THREE.Group();
    g.position.set(cw.pos.x, cw.pos.y, cw.pos.z);

    const dir = new THREE.Vector3(cw.force.x, cw.force.y, cw.force.z);
    if (dir.lengthSq() < 0.001) dir.set(1, 0, 0);
    dir.normalize();

    const zoneColor = cw.color ?? '#38bdf8';
    const fanPost = new THREE.Group();
    const fanOffsetX = -dir.x * (cw.size.x * 0.5 + 1.1);
    const fanOffsetZ = -dir.z * (cw.size.z * 0.5 + 1.1);
    fanPost.position.set(fanOffsetX, 0.8, fanOffsetZ);
    fanPost.lookAt(fanOffsetX + dir.x, 0.8, fanOffsetZ + dir.z);

    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.7, 1.3, 14),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.5 })
    );
    housing.rotation.x = Math.PI / 2;
    const nozzle = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.14, 8, 20),
      new THREE.MeshStandardMaterial({
        color: zoneColor,
        emissive: zoneColor,
        emissiveIntensity: 0.65,
      })
    );
    nozzle.position.z = 0.65;
    fanPost.add(housing, nozzle);
    g.add(fanPost);

    // 3 animated floating wind chevrons inside the zone
    for (let i = 0; i < 3; i++) {
      const arrowGroup = new THREE.Group();
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.85, 8),
        new THREE.MeshStandardMaterial({
          color: '#e0f2fe',
          emissive: zoneColor,
          emissiveIntensity: 0.7,
          transparent: true,
          opacity: 0.85,
        })
      );
      cone.rotation.x = Math.PI / 2;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.06, 6, 14),
        new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.55 })
      );
      arrowGroup.add(cone, ring);

      const basePos = new THREE.Vector3(
        ((i - 1) * 0.28) * cw.size.x * 0.35,
        1.15 + (i % 2) * 0.45,
        ((i - 1) * 0.25) * cw.size.z * 0.45
      );
      arrowGroup.position.copy(basePos);
      arrowGroup.lookAt(basePos.x + dir.x, basePos.y + dir.y, basePos.z + dir.z);
      g.add(arrowGroup);
      crosswindArrows.push({
        group: arrowGroup,
        basePos,
        dir: dir.clone(),
        phase: i * 2.1,
      });
    }

    root.add(g);
  }

  // 11.7 Fragile Cloud Stepping Platforms
  for (const fp of activity.fragilePlatforms ?? []) {
    const g = new THREE.Group();
    g.position.set(fp.pos.x, fp.pos.y, fp.pos.z);

    const baseColor = new THREE.Color(fp.color);
    const mat = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.55,
      metalness: 0.05,
    });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(fp.size.x, 0.46, fp.size.z), mat);
    slab.position.y = -0.23;
    slab.receiveShadow = true;

    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(fp.size.x + 0.18, 0.16, fp.size.z + 0.18),
      new THREE.MeshStandardMaterial({ color: '#fde047', roughness: 0.4 })
    );
    rim.position.y = -0.34;

    const puffMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), puffMat);
      puff.position.set(
        (i % 2 === 0 ? -1 : 1) * fp.size.x * 0.32,
        -0.55,
        (i < 2 ? -1 : 1) * fp.size.z * 0.32
      );
      g.add(puff);
    }

    g.add(slab, rim);
    root.add(g);
    fragileGroups.set(fp.id, { group: g, mat, baseColor });
  }

  // 11.8 Orbiting Bumper Orbs (Composite Striped Sphere + Glowing Belt + Crown)
  for (const bmp of activity.bumpers ?? []) {
    const g = new THREE.Group();
    g.position.set(bmp.center.x + bmp.orbitRadiusX, bmp.center.y, bmp.center.z);

    const tex = createStripedCanvasTexture(bmp.color, '#ffffff', 6);
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(bmp.orbRadius, 18, 14),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.15 })
    );
    body.castShadow = true;
    const belt = new THREE.Mesh(
      new THREE.TorusGeometry(bmp.orbRadius * 1.03, 0.12, 8, 22),
      new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#f59e0b',
        emissiveIntensity: 0.55,
        roughness: 0.25,
      })
    );
    belt.rotation.x = Math.PI / 2;
    const spikeTop = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.6, 8),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.3, metalness: 0.4 })
    );
    spikeTop.position.y = bmp.orbRadius + 0.25;
    g.add(body, belt, spikeTop);
    root.add(g);
    bumperGroups.set(bmp.id, g);
  }

  // 12. Drifting Ambient Sky Clouds
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.9,
    metalness: 0.0,
  });
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1.8 + (p % 2) * 0.7, 10, 8), cloudMat);
      puff.position.set((p - 1) * 1.9, (p % 2) * 0.45, ((p * 7) % 3) - 1);
      puff.scale.set(1.2, 0.75, 1.0);
      cg.add(puff);
    }
    const side = i % 2 === 0 ? -1 : 1;
    cg.position.set(
      side * (24 + ((i * 13) % 28)),
      -4 + ((i * 7) % 24),
      -i * 11 + 12
    );
    root.add(cg);
    clouds.push(cg);
  }

  // 13. Pre-allocated Particle Pool
  const particles = new ParticlePool(140);
  root.add(particles.mesh);

  const dispose = () => {
    const textures = new Set<THREE.Texture>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && typeof m.dispose === 'function') {
            if ('map' in m && m.map instanceof THREE.Texture) {
              textures.add(m.map);
            }
            m.dispose();
          }
        }
      }
    });
    textures.forEach((t) => t.dispose());
  };

  return {
    root,
    platformGroups,
    movingPlatformGroups,
    pinwheelRotors,
    propGroups,
    balloonGroups,
    ringGroups,
    collectibleGroups,
    sweeperRotors,
    crosswindArrows,
    fragileGroups,
    bumperGroups,
    ferrisWheels,
    clouds,
    particles,
    dispose,
  };
}
