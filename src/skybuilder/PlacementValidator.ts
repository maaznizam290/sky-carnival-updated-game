import {
  AnchorRuntime,
  BridgeSegment,
  CloudBridge,
  ConstructedBouncePad,
  IslandPlatformDef,
  LadderRung,
  PlacementPreviewState,
  RopeLadder,
  Vec3,
} from '../types/carnival';

export const DEFAULT_BOUNCE_IMPULSE_Y = 19.0;
export const DEFAULT_BOUNCE_FORWARD = 14.5;
export const WORLD_GRAVITY = 26.0;

function isPointInsideIslandSolid(
  pt: Vec3,
  platforms: IslandPlatformDef[],
  unlockedIds: Set<string>
): boolean {
  for (const p of platforms) {
    if (p.unlockedById && !unlockedIds.has(p.unlockedById)) continue;
    const topY = p.pos.y - 0.35;
    const bottomY = p.pos.y - p.size.y;
    if (pt.y > topY || pt.y < bottomY) continue;
    if (p.shape === 'cylinder') {
      if (Math.hypot(pt.x - p.pos.x, pt.z - p.pos.z) < p.size.x * 0.92) {
        return true;
      }
    } else {
      if (
        Math.abs(pt.x - p.pos.x) < p.size.x * 0.46 &&
        Math.abs(pt.z - p.pos.z) < p.size.z * 0.46
      ) {
        return true;
      }
    }
  }
  return false;
}

export function sampleBounceTrajectory(
  origin: Vec3,
  rotY: number,
  impulseY: number,
  forwardImpulse: number,
  platforms: IslandPlatformDef[],
  unlockedIds: Set<string>
): { points: Vec3[]; landingPoint: Vec3 | null; hitObstacleEarly: boolean } {
  const vx = Math.sin(rotY) * forwardImpulse;
  const vz = Math.cos(rotY) * forwardImpulse;
  let x = origin.x;
  let y = origin.y + 0.4;
  let z = origin.z;
  let vy = impulseY;

  const points: Vec3[] = [{ x, y, z }];
  const dt = 0.06;
  let landingPoint: Vec3 | null = null;
  let hitObstacleEarly = false;

  for (let i = 1; i <= 48; i++) {
    const prevY = y;
    x += vx * dt;
    y += vy * dt;
    z += vz * dt;
    vy -= WORLD_GRAVITY * dt;
    points.push({ x, y, z });

    // Early wall hit check
    if (i > 1 && i < 8 && isPointInsideIslandSolid({ x, y, z }, platforms, unlockedIds)) {
      hitObstacleEarly = true;
      break;
    }

    // Check landing onto top surface of any platform once descending (or past launch origin)
    if (vy <= 0 && i >= 6) {
      for (const p of platforms) {
        if (p.unlockedById && !unlockedIds.has(p.unlockedById)) continue;
        const topY = p.pos.y;
        let insideXZ = false;
        if (p.shape === 'cylinder') {
          insideXZ = Math.hypot(x - p.pos.x, z - p.pos.z) <= p.size.x + 0.4;
        } else {
          insideXZ =
            Math.abs(x - p.pos.x) <= p.size.x * 0.5 + 0.4 &&
            Math.abs(z - p.pos.z) <= p.size.z * 0.5 + 0.4;
        }
        if (insideXZ && prevY >= topY - 0.5 && y <= topY + 0.35) {
          landingPoint = { x, y: topY + 0.05, z };
          points[points.length - 1] = { ...landingPoint };
          return { points, landingPoint, hitObstacleEarly };
        }
      }
    }

    if (y < origin.y - 14) break;
  }

  return { points, landingPoint, hitObstacleEarly };
}

export class PlacementValidator {
  validateCloudBridge(
    startAnchor: AnchorRuntime | null,
    endAnchor: AnchorRuntime | null,
    platforms: IslandPlatformDef[],
    unlockedIds: Set<string>,
    idFactory: () => string
  ): PlacementPreviewState {
    const base: PlacementPreviewState = {
      tool: 'cloud_bridge',
      valid: false,
      reason: 'Select a glowing Bridge Start anchor.',
      startAnchorId: startAnchor?.def.id ?? null,
      endAnchorId: endAnchor?.def.id ?? null,
      targetAnchorId: null,
      rotY: 0,
      previewObject: null,
      trajectoryPoints: [],
      landingPoint: null,
    };

    if (!startAnchor) return base;
    if (!startAnchor.def.compatibleTools.includes('cloud_bridge')) {
      return { ...base, reason: 'That anchor does not support a Cloud Bridge.' };
    }
    if (startAnchor.occupiedByObjectId) {
      return { ...base, reason: 'This anchor already has an object attached.' };
    }
    if (!endAnchor) {
      return { ...base, reason: 'Now select a matching Bridge Destination anchor.' };
    }
    if (startAnchor.def.id === endAnchor.def.id) {
      return { ...base, reason: 'Pick two different anchors to span a gap.' };
    }
    if (!endAnchor.def.compatibleTools.includes('cloud_bridge')) {
      return { ...base, reason: 'Incompatible destination anchor for Cloud Bridge.' };
    }
    if (endAnchor.occupiedByObjectId) {
      return { ...base, reason: 'Destination anchor is already occupied.' };
    }

    const a = startAnchor.def.pos;
    const b = endAnchor.def.pos;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const horiz = Math.hypot(dx, dz);
    const totalLen = Math.hypot(dx, dy, dz);
    const maxSpan = Math.min(startAnchor.def.maxSpanOrHeight, endAnchor.def.maxSpanOrHeight);

    if (totalLen < 2.5) {
      return { ...base, reason: 'Anchors are too close together for a bridge.' };
    }
    if (totalLen > maxSpan) {
      return {
        ...base,
        reason: `Bridge span too wide (${totalLen.toFixed(1)}m > ${maxSpan}m max).`,
      };
    }

    const angleDeg = (Math.atan2(Math.abs(dy), Math.max(0.01, horiz)) * 180) / Math.PI;
    if (angleDeg > 28) {
      return {
        ...base,
        reason: 'Bridge angle too steep! Use a Rope Ladder for vertical climbs.',
      };
    }

    // Check intermediate points against solid island interiors
    for (const t of [0.25, 0.5, 0.75]) {
      const sample: Vec3 = {
        x: a.x + dx * t,
        y: a.y + dy * t,
        z: a.z + dz * t,
      };
      if (isPointInsideIslandSolid(sample, platforms, unlockedIds)) {
        return {
          ...base,
          reason: 'Bridge path passes through a solid island!',
        };
      }
    }

    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(dy, horiz);
    const segCount = Math.max(3, Math.ceil(totalLen / 1.8));
    const segLen = totalLen / segCount + 0.14; // slight overlap avoids any gap
    const segments: BridgeSegment[] = [];

    for (let i = 0; i < segCount; i++) {
      const t = (i + 0.5) / segCount;
      segments.push({
        index: i,
        center: {
          x: a.x + dx * t,
          y: a.y + dy * t,
          z: a.z + dz * t,
        },
        length: segLen,
        width: 3.0,
        yaw,
        pitch,
      });
    }

    const bridge: CloudBridge = {
      id: idFactory(),
      tool: 'cloud_bridge',
      startAnchorId: startAnchor.def.id,
      endAnchorId: endAnchor.def.id,
      startPos: { ...a },
      endPos: { ...b },
      segments,
      yaw,
      length: totalLen,
      hasRailings: true,
      buildAnimProgress: 1,
    };

    return {
      ...base,
      valid: true,
      reason: `Valid Cloud Bridge (${totalLen.toFixed(1)}m)! Confirm to build.`,
      previewObject: bridge,
    };
  }

  validateRopeLadder(
    firstAnchor: AnchorRuntime | null,
    secondAnchor: AnchorRuntime | null,
    idFactory: () => string
  ): PlacementPreviewState {
    const base: PlacementPreviewState = {
      tool: 'rope_ladder',
      valid: false,
      reason: 'Select a glowing Ladder Bottom or Top anchor.',
      startAnchorId: firstAnchor?.def.id ?? null,
      endAnchorId: secondAnchor?.def.id ?? null,
      targetAnchorId: null,
      rotY: 0,
      previewObject: null,
      trajectoryPoints: [],
      landingPoint: null,
    };

    if (!firstAnchor) return base;
    if (!firstAnchor.def.compatibleTools.includes('rope_ladder')) {
      return { ...base, reason: 'That anchor does not support a Rope Ladder.' };
    }
    if (firstAnchor.occupiedByObjectId) {
      return { ...base, reason: 'This ladder anchor is already in use.' };
    }
    if (!secondAnchor) {
      return { ...base, reason: 'Now select the matching upper or lower Ladder anchor.' };
    }
    if (firstAnchor.def.id === secondAnchor.def.id) {
      return { ...base, reason: 'Select two different anchors to attach the ladder.' };
    }
    if (!secondAnchor.def.compatibleTools.includes('rope_ladder')) {
      return { ...base, reason: 'Incompatible endpoint for Rope Ladder.' };
    }
    if (secondAnchor.occupiedByObjectId) {
      return { ...base, reason: 'Second ladder anchor is already occupied.' };
    }

    const bottom =
      firstAnchor.def.pos.y <= secondAnchor.def.pos.y ? firstAnchor : secondAnchor;
    const top = firstAnchor.def.pos.y <= secondAnchor.def.pos.y ? secondAnchor : firstAnchor;

    const dy = top.def.pos.y - bottom.def.pos.y;
    const horiz = Math.hypot(
      top.def.pos.x - bottom.def.pos.x,
      top.def.pos.z - bottom.def.pos.z
    );
    const maxHeight = Math.min(bottom.def.maxSpanOrHeight, top.def.maxSpanOrHeight);

    if (dy < 2.2) {
      return {
        ...base,
        reason: 'Platforms are too level for a ladder—try a Cloud Bridge!',
      };
    }
    if (dy > maxHeight) {
      return {
        ...base,
        reason: `Climb too tall (${dy.toFixed(1)}m > ${maxHeight}m max).`,
      };
    }
    if (horiz > 6.0) {
      return {
        ...base,
        reason: `Anchors too far apart horizontally (${horiz.toFixed(1)}m).`,
      };
    }

    const yaw = Math.atan2(
      top.def.pos.x - bottom.def.pos.x,
      top.def.pos.z - bottom.def.pos.z
    );
    const rungCount = Math.max(4, Math.floor(dy / 0.65));
    const rungs: LadderRung[] = [];
    for (let i = 0; i < rungCount; i++) {
      const t = (i + 0.5) / rungCount;
      rungs.push({
        index: i,
        pos: {
          x: bottom.def.pos.x + (top.def.pos.x - bottom.def.pos.x) * t,
          y: bottom.def.pos.y + dy * t,
          z: bottom.def.pos.z + (top.def.pos.z - bottom.def.pos.z) * t,
        },
      });
    }

    const ladder: RopeLadder = {
      id: idFactory(),
      tool: 'rope_ladder',
      bottomAnchorId: bottom.def.id,
      topAnchorId: top.def.id,
      bottomPos: { ...bottom.def.pos },
      topPos: { ...top.def.pos },
      height: dy,
      yaw,
      rungs,
      buildAnimProgress: 1,
    };

    return {
      ...base,
      valid: true,
      reason: `Valid Rope Ladder (${dy.toFixed(1)}m climb)! Confirm to attach.`,
      previewObject: ladder,
    };
  }

  validateBouncePad(
    socketAnchor: AnchorRuntime | null,
    rotY: number,
    platforms: IslandPlatformDef[],
    unlockedIds: Set<string>,
    idFactory: () => string
  ): PlacementPreviewState {
    const base: PlacementPreviewState = {
      tool: 'bounce_pad',
      valid: false,
      reason: 'Select a Bounce Pad Socket on a platform.',
      startAnchorId: null,
      endAnchorId: null,
      targetAnchorId: socketAnchor?.def.id ?? null,
      rotY,
      previewObject: null,
      trajectoryPoints: [],
      landingPoint: null,
    };

    if (!socketAnchor) return base;
    if (!socketAnchor.def.compatibleTools.includes('bounce_pad')) {
      return { ...base, reason: 'That anchor cannot hold a Bounce Pad.' };
    }
    if (socketAnchor.occupiedByObjectId) {
      return { ...base, reason: 'This Bounce Pad socket is already occupied.' };
    }

    const impulseY = DEFAULT_BOUNCE_IMPULSE_Y;
    const forwardImpulse = DEFAULT_BOUNCE_FORWARD;
    const sim = sampleBounceTrajectory(
      socketAnchor.def.pos,
      rotY,
      impulseY,
      forwardImpulse,
      platforms,
      unlockedIds
    );

    const pad: ConstructedBouncePad = {
      id: idFactory(),
      tool: 'bounce_pad',
      anchorId: socketAnchor.def.id,
      pos: { ...socketAnchor.def.pos },
      rotY,
      radius: 2.1,
      impulseY,
      forwardImpulse,
      buildAnimProgress: 1,
      bounceSquashTimer: 0,
      predictedLanding: sim.landingPoint,
    };

    if (sim.hitObstacleEarly) {
      return {
        ...base,
        valid: false,
        reason: 'Launch path blocked! Rotate the Bounce Pad away from obstacles.',
        previewObject: pad,
        trajectoryPoints: sim.points,
        landingPoint: null,
      };
    }

    if (!sim.landingPoint) {
      return {
        ...base,
        valid: false,
        reason: 'No landing island in trajectory! Rotate the Bounce Pad toward an island.',
        previewObject: pad,
        trajectoryPoints: sim.points,
        landingPoint: null,
      };
    }

    return {
      ...base,
      valid: true,
      reason: 'Landing locked! Confirm to place Bounce Pad.',
      previewObject: pad,
      trajectoryPoints: sim.points,
      landingPoint: sim.landingPoint,
    };
  }
}
