import * as THREE from 'three';
import {
  AnchorRuntime,
  BuildableObject,
  BuildToolType,
  CloudBridge,
  ConstructedBouncePad,
  PlacementPreviewState,
  RopeLadder,
} from '../types/carnival';
import { BuildModeController } from './BuildModeController';

interface AnchorVisual {
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
}

interface ConstructedVisual {
  id: string;
  tool: BuildToolType;
  group: THREE.Group;
  parts: THREE.Object3D[];
}

function disposeGroupResources(group: THREE.Object3D): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && typeof m.dispose === 'function') {
          m.dispose();
        }
      }
    }
  });
}

export class BuilderRenderer {
  readonly root = new THREE.Group();
  readonly anchorHitMeshes: THREE.Mesh[] = [];

  private readonly anchorVisuals = new Map<string, AnchorVisual>();
  private readonly constructedVisuals = new Map<string, ConstructedVisual>();
  private readonly previewGroup = new THREE.Group();
  private lastPreviewSig = '';

  constructor(anchors: AnchorRuntime[]) {
    this.root.add(this.previewGroup);
    this.buildAnchorMarkers(anchors);
  }

  private buildAnchorMarkers(anchors: AnchorRuntime[]): void {
    for (const anchor of anchors) {
      const group = new THREE.Group();
      group.position.set(anchor.def.pos.x, anchor.def.pos.y, anchor.def.pos.z);

      const isBounce = anchor.def.type === 'bounce_socket';
      const baseColor = isBounce ? '#f59e0b' : anchor.def.compatibleTools.includes('rope_ladder') ? '#a855f7' : '#38bdf8';

      const ringMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.2,
        transparent: true,
        opacity: 0.85,
      });
      const ringMesh = new THREE.Mesh(
        new THREE.TorusGeometry(isBounce ? 1.25 : 0.78, 0.09, 8, 24),
        ringMat
      );
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.position.y = 0.06;
      group.add(ringMesh);

      const beaconMat = new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: baseColor,
        emissiveIntensity: 0.65,
        roughness: 0.22,
        metalness: 0.25,
        transparent: true,
        opacity: 0.9,
      });
      const beaconMesh = new THREE.Mesh(
        isBounce ? new THREE.CylinderGeometry(0.65, 0.85, 0.16, 16) : new THREE.OctahedronGeometry(0.32, 0),
        beaconMat
      );
      beaconMesh.position.y = isBounce ? 0.1 : 0.65;
      group.add(beaconMesh);

      // Generous invisible raycast cylinder so mobile touch & mouse picking never miss
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.45, 1.9, 10),
        new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      hitMesh.position.y = 0.85;
      hitMesh.userData.anchorId = anchor.def.id;
      group.add(hitMesh);

      this.root.add(group);
      this.anchorHitMeshes.push(hitMesh);
      this.anchorVisuals.set(anchor.def.id, { group, ringMesh, beaconMesh, hitMesh });
    }
  }

  sync(controller: BuildModeController, elapsedSeconds: number): void {
    const active = controller.isActive();
    const selectedTool = controller.getSelectedTool();
    const preview = controller.getPreview();

    // 1. Update anchor beacon highlights
    for (const anchor of controller.anchors) {
      const vis = this.anchorVisuals.get(anchor.def.id);
      if (!vis) continue;

      const occupied = anchor.occupiedByObjectId !== null;
      const isSelected =
        preview !== null &&
        (preview.startAnchorId === anchor.def.id ||
          preview.endAnchorId === anchor.def.id ||
          preview.targetAnchorId === anchor.def.id);
      const compatible =
        !occupied &&
        selectedTool !== null &&
        anchor.def.compatibleTools.includes(selectedTool);

      const ringMat = vis.ringMesh.material as THREE.MeshStandardMaterial;
      const beaconMat = vis.beaconMesh.material as THREE.MeshStandardMaterial;

      if (occupied) {
        vis.beaconMesh.visible = false;
        ringMat.opacity = 0.22;
        ringMat.emissiveIntensity = 0.1;
      } else if (active && selectedTool) {
        vis.beaconMesh.visible = true;
        if (isSelected) {
          ringMat.color.set('#fde047');
          ringMat.emissive.set('#22c55e');
          ringMat.emissiveIntensity = 1.1;
          ringMat.opacity = 1.0;
          beaconMat.emissive.set('#22c55e');
          beaconMat.emissiveIntensity = 1.1;
          beaconMat.opacity = 1.0;
          vis.beaconMesh.scale.setScalar(1.25 + Math.sin(elapsedSeconds * 7) * 0.12);
        } else if (compatible) {
          const pulse = 1.05 + Math.sin(elapsedSeconds * 5 + anchor.def.pos.z) * 0.12;
          ringMat.color.set('#38bdf8');
          ringMat.emissive.set('#22d3ee');
          ringMat.emissiveIntensity = 0.85;
          ringMat.opacity = 0.95;
          beaconMat.emissive.set('#38bdf8');
          beaconMat.emissiveIntensity = 0.85;
          beaconMat.opacity = 0.95;
          vis.beaconMesh.scale.setScalar(pulse);
        } else {
          ringMat.color.set('#64748b');
          ringMat.emissive.set('#334155');
          ringMat.emissiveIntensity = 0.1;
          ringMat.opacity = 0.25;
          beaconMat.opacity = 0.22;
          vis.beaconMesh.scale.setScalar(0.75);
        }
      } else {
        // Passive exploration glow so players discover build spots naturally
        vis.beaconMesh.visible = true;
        ringMat.color.set('#fbbf24');
        ringMat.emissive.set('#38bdf8');
        ringMat.emissiveIntensity = 0.45;
        ringMat.opacity = 0.7;
        beaconMat.emissive.set('#38bdf8');
        beaconMat.emissiveIntensity = 0.5;
        beaconMat.opacity = 0.78;
        vis.beaconMesh.scale.setScalar(0.95 + Math.sin(elapsedSeconds * 3) * 0.08);
      }

      if (anchor.def.type !== 'bounce_socket') {
        vis.beaconMesh.rotation.y = elapsedSeconds * 1.8;
        vis.beaconMesh.position.y = 0.65 + Math.sin(elapsedSeconds * 3.2) * 0.1;
      }
    }

    // 2. Sync placement preview hologram (green = valid, red = invalid)
    const sig =
      active && preview
        ? `${preview.tool}|${preview.valid}|${preview.startAnchorId}|${preview.endAnchorId}|${preview.targetAnchorId}|${preview.rotY.toFixed(3)}|${preview.trajectoryPoints.length}`
        : '';

    if (sig !== this.lastPreviewSig) {
      this.lastPreviewSig = sig;
      this.rebuildPreview(active ? preview : null);
    }

    // 3. Sync constructed 3D objects & assembly/bounce animations
    const activeIds = new Set<string>();
    for (const obj of controller.constructedObjects) {
      activeIds.add(obj.id);
      let vis = this.constructedVisuals.get(obj.id);
      if (!vis) {
        vis = this.createConstructedVisual(obj);
        this.constructedVisuals.set(obj.id, vis);
        this.root.add(vis.group);
      }
      this.updateConstructedAnimation(vis, obj, elapsedSeconds);
    }

    for (const [id, vis] of this.constructedVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.root.remove(vis.group);
        disposeGroupResources(vis.group);
        this.constructedVisuals.delete(id);
      }
    }
  }

  private rebuildPreview(preview: PlacementPreviewState | null): void {
    while (this.previewGroup.children.length > 0) {
      const child = this.previewGroup.children[0];
      this.previewGroup.remove(child);
      disposeGroupResources(child);
    }
    if (!preview || !preview.previewObject) return;

    const colorHex = preview.valid ? '#22c55e' : '#ef4444';
    const previewMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.52,
      roughness: 0.3,
    });

    const obj = preview.previewObject;
    if (obj.tool === 'cloud_bridge') {
      for (const seg of obj.segments) {
        const segGroup = new THREE.Group();
        segGroup.position.set(seg.center.x, seg.center.y, seg.center.z);
        segGroup.rotation.order = 'YXZ';
        segGroup.rotation.y = seg.yaw;
        segGroup.rotation.x = -seg.pitch;

        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(seg.width, 0.24, seg.length),
          previewMat.clone()
        );
        segGroup.add(deck);
        this.previewGroup.add(segGroup);
      }
    } else if (obj.tool === 'rope_ladder') {
      const ladGroup = new THREE.Group();
      const midX = (obj.bottomPos.x + obj.topPos.x) * 0.5;
      const midY = (obj.bottomPos.y + obj.topPos.y) * 0.5;
      const midZ = (obj.bottomPos.z + obj.topPos.z) * 0.5;
      const spanLen = Math.hypot(
        obj.topPos.x - obj.bottomPos.x,
        obj.topPos.y - obj.bottomPos.y,
        obj.topPos.z - obj.bottomPos.z
      );

      for (const side of [-0.45, 0.45]) {
        const rail = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, spanLen, 8),
          previewMat.clone()
        );
        const rx = Math.cos(obj.yaw) * side;
        const rz = -Math.sin(obj.yaw) * side;
        rail.position.set(midX + rx, midY, midZ + rz);
        rail.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          new THREE.Vector3(
            obj.topPos.x - obj.bottomPos.x,
            obj.topPos.y - obj.bottomPos.y,
            obj.topPos.z - obj.bottomPos.z
          ).normalize()
        );
        ladGroup.add(rail);
      }

      for (const r of obj.rungs) {
        const rung = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 1.0, 8),
          previewMat.clone()
        );
        rung.position.set(r.pos.x, r.pos.y, r.pos.z);
        rung.rotation.z = Math.PI / 2;
        rung.rotation.y = obj.yaw;
        ladGroup.add(rung);
      }
      this.previewGroup.add(ladGroup);
    } else if (obj.tool === 'bounce_pad') {
      const padGroup = new THREE.Group();
      padGroup.position.set(obj.pos.x, obj.pos.y, obj.pos.z);
      padGroup.rotation.y = obj.rotY;

      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(obj.radius * 0.88, obj.radius * 0.95, 0.34, 20),
        previewMat.clone()
      );
      disc.position.y = 0.2;
      padGroup.add(disc);

      // Directional forward chevron
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.5, 1.15, 4),
        previewMat.clone()
      );
      arrow.rotation.x = Math.PI / 2;
      arrow.position.set(0, 0.55, 0.65);
      padGroup.add(arrow);
      this.previewGroup.add(padGroup);

      // Trajectory dots along sampled ballistic arc
      for (let i = 0; i < preview.trajectoryPoints.length; i += 2) {
        const pt = preview.trajectoryPoints[i];
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 8, 8),
          previewMat.clone()
        );
        dot.position.set(pt.x, pt.y, pt.z);
        this.previewGroup.add(dot);
      }

      // Landing ring indicator
      if (preview.landingPoint) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.85, 1.35, 24),
          new THREE.MeshBasicMaterial({
            color: '#22c55e',
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.88,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(
          preview.landingPoint.x,
          preview.landingPoint.y + 0.08,
          preview.landingPoint.z
        );
        this.previewGroup.add(ring);
      }
    }

    previewMat.dispose();
  }

  private createConstructedVisual(obj: BuildableObject): ConstructedVisual {
    if (obj.tool === 'cloud_bridge') return this.createBridgeVisual(obj);
    if (obj.tool === 'rope_ladder') return this.createLadderVisual(obj);
    return this.createBouncePadVisual(obj);
  }

  private createBridgeVisual(bridge: CloudBridge): ConstructedVisual {
    const group = new THREE.Group();
    const parts: THREE.Object3D[] = [];

    const plankMatA = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      roughness: 0.55,
      metalness: 0.05,
    });
    const plankMatB = new THREE.MeshStandardMaterial({
      color: '#fb923c',
      roughness: 0.55,
      metalness: 0.05,
    });
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#bae6fd',
      emissiveIntensity: 0.18,
      roughness: 0.85,
      metalness: 0.0,
    });
    const ropeMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      roughness: 0.4,
      metalness: 0.1,
    });

    for (const seg of bridge.segments) {
      const segGroup = new THREE.Group();
      segGroup.position.set(seg.center.x, seg.center.y, seg.center.z);
      segGroup.rotation.order = 'YXZ';
      segGroup.rotation.y = seg.yaw;
      segGroup.rotation.x = -seg.pitch;

      // Primary plank deck
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(seg.width, 0.24, seg.length),
        seg.index % 2 === 0 ? plankMatA.clone() : plankMatB.clone()
      );
      deck.castShadow = true;
      deck.receiveShadow = true;
      segGroup.add(deck);

      // Soft cloud cushion support underneath
      const puffCenter = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), cloudMat.clone());
      puffCenter.scale.set(1.6, 0.55, 0.9);
      puffCenter.position.set(0, -0.32, 0);
      segGroup.add(puffCenter);

      // Side railing posts + top rail
      if (bridge.hasRailings) {
        for (const side of [-1.42, 1.42]) {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.07, 0.78, 8),
            plankMatA.clone()
          );
          post.position.set(side, 0.42, 0);
          segGroup.add(post);

          const rail = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 0.08, seg.length + 0.06),
            ropeMat.clone()
          );
          rail.position.set(side, 0.78, 0);
          segGroup.add(rail);
        }
      }

      group.add(segGroup);
      parts.push(segGroup);
    }

    plankMatA.dispose();
    plankMatB.dispose();
    cloudMat.dispose();
    ropeMat.dispose();

    return { id: bridge.id, tool: 'cloud_bridge', group, parts };
  }

  private createLadderVisual(ladder: RopeLadder): ConstructedVisual {
    const group = new THREE.Group();
    const parts: THREE.Object3D[] = [];

    const ropeMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      roughness: 0.75,
      metalness: 0.05,
    });
    const rungMat = new THREE.MeshStandardMaterial({
      color: '#ec4899',
      roughness: 0.42,
      metalness: 0.1,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      roughness: 0.35,
      metalness: 0.2,
    });

    const spanVec = new THREE.Vector3(
      ladder.topPos.x - ladder.bottomPos.x,
      ladder.topPos.y - ladder.bottomPos.y,
      ladder.topPos.z - ladder.bottomPos.z
    );
    const spanLen = spanVec.length();
    const dirNorm = spanVec.clone().normalize();
    const midX = (ladder.bottomPos.x + ladder.topPos.x) * 0.5;
    const midY = (ladder.bottomPos.y + ladder.topPos.y) * 0.5;
    const midZ = (ladder.bottomPos.z + ladder.topPos.z) * 0.5;

    for (const side of [-0.46, 0.46]) {
      const rx = Math.cos(ladder.yaw) * side;
      const rz = -Math.sin(ladder.yaw) * side;

      const rope = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.065, spanLen, 8),
        ropeMat.clone()
      );
      rope.position.set(midX + rx, midY, midZ + rz);
      rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirNorm);
      rope.castShadow = true;
      group.add(rope);

      // Knot caps at anchor attachments
      for (const endPos of [ladder.bottomPos, ladder.topPos]) {
        const knot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), capMat.clone());
        knot.position.set(endPos.x + rx, endPos.y + 0.08, endPos.z + rz);
        group.add(knot);
      }
    }

    for (const r of ladder.rungs) {
      const rungGroup = new THREE.Group();
      rungGroup.position.set(r.pos.x, r.pos.y, r.pos.z);
      rungGroup.rotation.y = ladder.yaw;

      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.065, 1.04, 10),
        rungMat.clone()
      );
      bar.rotation.z = Math.PI / 2;
      bar.castShadow = true;
      rungGroup.add(bar);

      group.add(rungGroup);
      parts.push(rungGroup);
    }

    ropeMat.dispose();
    rungMat.dispose();
    capMat.dispose();

    return { id: ladder.id, tool: 'rope_ladder', group, parts };
  }

  private createBouncePadVisual(pad: ConstructedBouncePad): ConstructedVisual {
    const group = new THREE.Group();
    group.position.set(pad.pos.x, pad.pos.y, pad.pos.z);
    group.rotation.y = pad.rotY;

    const rimMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.4,
      metalness: 0.35,
    });
    const cushionMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.1,
    });
    const arrowMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.3,
    });

    const body = new THREE.Group();

    const baseRing = new THREE.Mesh(
      new THREE.CylinderGeometry(pad.radius * 0.92, pad.radius, 0.22, 22),
      rimMat
    );
    baseRing.position.y = 0.11;
    baseRing.castShadow = true;
    body.add(baseRing);

    const springPad = new THREE.Mesh(
      new THREE.CylinderGeometry(pad.radius * 0.78, pad.radius * 0.84, 0.2, 20),
      cushionMat
    );
    springPad.position.y = 0.28;
    body.add(springPad);

    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 4), arrowMat);
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, 0.46, 0.55);
    body.add(arrow);

    group.add(body);
    return { id: pad.id, tool: 'bounce_pad', group, parts: [body] };
  }

  private updateConstructedAnimation(
    vis: ConstructedVisual,
    obj: BuildableObject,
    _elapsedSeconds: number
  ): void {
    const prog = obj.buildAnimProgress;
    if (obj.tool === 'cloud_bridge' || obj.tool === 'rope_ladder') {
      const count = vis.parts.length;
      for (let i = 0; i < count; i++) {
        const threshold = i / Math.max(1, count);
        const local = Math.max(0, Math.min(1, (prog - threshold * 0.75) / 0.25));
        vis.parts[i].visible = local > 0.02;
        vis.parts[i].scale.setScalar(0.35 + local * 0.65);
      }
    } else if (obj.tool === 'bounce_pad') {
      const pop = 0.25 + prog * 0.75;
      let squashY = 1;
      let squashXZ = 1;
      if (obj.bounceSquashTimer > 0) {
        const wave = Math.sin((obj.bounceSquashTimer / 0.35) * Math.PI);
        squashY = 1 + wave * 0.45;
        squashXZ = 1 - wave * 0.18;
      }
      vis.group.scale.set(pop * squashXZ, pop * squashY, pop * squashXZ);
    }
  }

  dispose(): void {
    disposeGroupResources(this.root);
    this.anchorVisuals.clear();
    this.constructedVisuals.clear();
    this.anchorHitMeshes.length = 0;
  }
}
